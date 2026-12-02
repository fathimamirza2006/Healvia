import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import Session
from werkzeug.security import check_password_hash

from backend.healvia_api.auth import seed_configured_admin
from backend.healvia_api.database import build_session_factory
from backend.healvia_api.main import create_app
from backend.healvia_api.models import Base, User


class FastApiFoundationTests(unittest.TestCase):
    def test_health_is_available_without_database(self):
        with TestClient(create_app(database_url="")) as client:
            response = client.get("/healthz")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_readiness_reports_missing_database_configuration(self):
        with TestClient(create_app(database_url="")) as client:
            response = client.get("/readyz")

        self.assertEqual(response.status_code, 503)
        self.assertIn("HEALVIA_DATABASE_URL", response.json()["detail"])

    def test_readiness_checks_database_connection(self):
        with TestClient(create_app(database_url="sqlite+pysqlite:///:memory:")) as client:
            response = client.get("/readyz")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ready"})

    def test_configured_admin_is_seeded_once_with_a_password_hash(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        Base.metadata.create_all(engine)
        session_factory = build_session_factory(engine)
        with patch.dict(
            os.environ,
            {
                "ADMIN_EMAIL": "owner@example.com",
                "ADMIN_PASSWORD": "safe-test-password",
            },
        ):
            seed_configured_admin(session_factory)
            seed_configured_admin(session_factory)

        with Session(engine) as db:
            admins = db.query(User).filter(User.role == "admin").all()
        engine.dispose()
        self.assertEqual(len(admins), 1)
        self.assertTrue(check_password_hash(admins[0].password_hash, "safe-test-password"))
        self.assertNotEqual(admins[0].password_hash, "safe-test-password")

    def test_initial_migration_creates_the_model_schema(self):
        with tempfile.TemporaryDirectory() as directory:
            database_path = Path(directory) / "migration-test.sqlite"
            database_url = f"sqlite+pysqlite:///{database_path.as_posix()}"
            with patch.dict(os.environ, {"HEALVIA_DATABASE_URL": database_url}):
                command.upgrade(Config("alembic.ini"), "head")
                command.check(Config("alembic.ini"))

            engine = create_engine(database_url)
            try:
                tables = set(inspect(engine).get_table_names())
            finally:
                engine.dispose()

        self.assertEqual(tables - {"alembic_version"}, set(Base.metadata.tables))


class FastApiAuthenticationTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        database_path = Path(self.temporary_directory.name) / "auth-test.sqlite"
        database_url = f"sqlite+pysqlite:///{database_path.as_posix()}"
        engine = create_engine(database_url)
        Base.metadata.create_all(engine)
        engine.dispose()
        self.environment = patch.dict(
            os.environ,
            {
                "APP_ENV": "test",
                "ADMIN_EMAIL": "",
                "DEMO_MODE": "false",
                "HEALVIA_ADMIN_EMAIL": "",
                "SECRET_KEY": "test-only-signing-key",
            },
        )
        self.environment.start()
        self.client_context = TestClient(create_app(database_url=database_url))
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.environment.stop()
        self.temporary_directory.cleanup()

    def test_patient_registration_creates_a_session_and_login_works(self):
        response = self.client.post(
            "/api/auth/register",
            json={
                "name": "Test Patient",
                "email": "PATIENT@example.com",
                "password": "secure-test-password",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["email"], "patient@example.com")
        self.assertEqual(self.client.get("/api/me").json()["user"]["role"], "patient")

        self.client.post("/api/auth/logout")
        login = self.client.post(
            "/api/auth/login",
            json={
                "email": "patient@example.com",
                "password": "secure-test-password",
                "role": "patient",
            },
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["id"], response.json()["user"]["id"])

    def test_pharmacy_registration_waits_for_admin_approval(self):
        registration = self.client.post(
            "/api/auth/register",
            json={
                "name": "Test Pharmacy",
                "email": "pharmacy@example.com",
                "password": "secure-test-password",
                "role": "pharmacy",
            },
        )
        login = self.client.post(
            "/api/auth/login",
            json={
                "email": "pharmacy@example.com",
                "password": "secure-test-password",
            },
        )

        self.assertTrue(registration.json()["pending"])
        self.assertEqual(login.status_code, 403)
        self.assertIn("waiting for Admin approval", login.json()["message"])

    def test_registration_rejects_admin_and_duplicate_accounts(self):
        admin = self.client.post(
            "/api/auth/register",
            json={
                "name": "Unauthorized Admin",
                "email": "admin@example.com",
                "password": "secure-test-password",
                "role": "admin",
            },
        )
        self.assertEqual(admin.status_code, 403)

        account = {
            "name": "Test Patient",
            "email": "duplicate@example.com",
            "password": "secure-test-password",
        }
        self.assertEqual(self.client.post("/api/auth/register", json=account).status_code, 200)
        duplicate = dict(account, email="DUPLICATE@example.com")
        self.assertEqual(self.client.post("/api/auth/register", json=duplicate).status_code, 409)


class FastApiTriageTests(unittest.TestCase):
    def setUp(self):
        self.client_context = TestClient(create_app(database_url=""))
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)

    def assess(self, details):
        return self.client.post(
            "/api/triage",
            json={"symptoms": [], "details": details},
        )

    def test_emergency_red_flag_is_urgent(self):
        response = self.assess("I can't breathe")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["level"], "urgent")

    def test_selected_regional_language_is_used_for_triage_guidance(self):
        response = self.client.post(
            "/api/triage",
            json={
                "symptoms": [],
                "details": "मुझे सीने में दर्द है",
                "language": "Hindi",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["level"], "urgent")
        self.assertEqual(response.json()["language"], "Hindi")
        self.assertIn("तत्काल", response.json()["urgency"])

    def test_demo_ml_endpoint_returns_only_labeled_demo_output(self):
        response = self.client.post(
            "/api/triage/demo-ml",
            json={"text": "stomach pain nausea vomiting"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["demo_only"])
        self.assertEqual(response.json()["prediction"], "demo_group_2")
        self.assertNotIn("level", response.json())
        self.assertNotIn("urgency", response.json())

    def test_demo_ml_endpoint_rejects_blank_text(self):
        response = self.client.post(
            "/api/triage/demo-ml",
            json={"text": "   "},
        )

        self.assertEqual(response.status_code, 422)

    def test_consultation_symptom_is_not_presented_as_urgent(self):
        response = self.assess("I have a fever")

        self.assertEqual(response.json()["level"], "consultation")
        self.assertEqual(
            response.json()["urgency"],
            "Medical Consultation Recommended",
        )

    def test_low_symptom_returns_demo_no_urgent_care_guidance(self):
        response = self.assess("I have a headache")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["level"], "low")
        self.assertEqual(response.json()["urgency"], "No Urgent Care Required")
        self.assertIn("demo prototype", response.json()["message"])

    def test_negated_red_flag_does_not_trigger_urgent_level(self):
        response = self.assess("I am not breathless and have no chest pain")

        self.assertEqual(response.json()["level"], "uncertain")
        self.assertTrue(response.json()["needs_review"])

    def test_unknown_symptoms_return_the_safe_unable_to_assess_result(self):
        response = self.assess("I have a new symptom I do not recognize")

        self.assertEqual(response.json()["level"], "uncertain")
        self.assertEqual(
            response.json()["urgency"],
            "Unable to Assess",
        )
        self.assertTrue(response.json()["needs_review"])
        self.assertIn(
            "cannot rule out a serious condition",
            response.json()["message"],
        )


if __name__ == "__main__":
    unittest.main()
