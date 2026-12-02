import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from werkzeug.security import generate_password_hash

from backend.healvia_api.main import create_app
from backend.healvia_api.models import (
    Appointment,
    Base,
    FacilityReview,
    MedicineInventory,
    Notification,
    Order,
    Pharmacy,
    SmsLog,
    SupportTicket,
    User,
)


class HealthcareApiTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        database_path = Path(self.temporary_directory.name) / "healthcare-test.sqlite"
        self.database_url = f"sqlite+pysqlite:///{database_path.as_posix()}"
        self.engine = create_engine(self.database_url)
        Base.metadata.create_all(self.engine)
        self.environment = patch.dict(
            os.environ,
            {
                "APP_ENV": "test",
                "ADMIN_EMAIL": "",
                "HEALVIA_ADMIN_EMAIL": "admin@example.com",
                "HEALVIA_AUTO_SMS_ENABLED": "false",
                "DEMO_MODE": "false",
                "SECRET_KEY": "test-only-signing-key",
            },
        )
        self.environment.start()
        with Session(self.engine) as db:
            self.patient = self._add_user(db, "patient@example.com", "patient")
            self.admin = self._add_user(db, "admin@example.com", "admin")
            self.pharmacy = Pharmacy(
                name="Village Pharmacy",
                owner_name="Pharmacy Owner",
                phone="9876543210",
                address="Main Road",
                latitude=12.9,
                longitude=77.6,
                created_at="2026-01-01T00:00:00",
            )
            self.other_pharmacy = Pharmacy(
                name="Other Pharmacy",
                created_at="2026-01-01T00:00:00",
            )
            db.add_all([self.pharmacy, self.other_pharmacy])
            db.flush()
            self.pharmacy_user = self._add_user(
                db, "pharmacy@example.com", "pharmacy", ref_id=self.pharmacy.id
            )
            self.other_pharmacy_user = self._add_user(
                db,
                "other-pharmacy@example.com",
                "pharmacy",
                ref_id=self.other_pharmacy.id,
            )
            self.inventory = MedicineInventory(
                pharmacy_id=self.pharmacy.id,
                medicine_name="Paracetamol",
                available=1,
                quantity=3,
                updated_at="2026-01-01T00:00:00",
            )
            self.hidden_facility = FacilityReview(
                osm_key="node/22",
                name="Closed Clinic",
                status="hidden",
                reviewed_report_count=2,
                reported_at="2026-01-01T00:00:00",
            )
            db.add_all([self.inventory, self.hidden_facility])
            db.commit()
            self.patient_id = self.patient.id
            self.admin_id = self.admin.id
            self.pharmacy_id = self.pharmacy.id
            self.other_pharmacy_id = self.other_pharmacy.id
            self.pharmacy_user_id = self.pharmacy_user.id
            self.other_pharmacy_user_id = self.other_pharmacy_user.id
        self.client_context = TestClient(create_app(database_url=self.database_url))
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.environment.stop()
        self.engine.dispose()
        self.temporary_directory.cleanup()

    @staticmethod
    def _add_user(db, email, role, ref_id=None):
        user = User(
            name=email.split("@", 1)[0].title(),
            email=email,
            phone="9876543210",
            password_hash=generate_password_hash("password-123"),
            role=role,
            org_name="Village Pharmacy" if role == "pharmacy" else None,
            ref_id=ref_id,
            status="Active",
            created_at="2026-01-01T00:00:00",
        )
        db.add(user)
        db.flush()
        return user

    def _login(self, email, role):
        return self.client.post(
            "/api/auth/login",
            json={"email": email, "password": "password-123", "role": role},
        )

    def test_patient_can_search_stock_book_and_order_with_stock_decrement(self):
        self.assertEqual(self._login("patient@example.com", "patient").status_code, 200)

        search = self.client.get("/api/pharmacy/search?medicine=paracetamol&lat=12.9&lng=77.6")
        self.assertEqual(search.status_code, 200)
        self.assertEqual(search.json()["pharmacies"][0]["distance_km"], 0.0)

        appointment = self.client.post(
            "/api/appointments",
            json={
                "doctor_name": "Dr. Rao",
                "hospital": "Village Hospital",
                "date": "2026-12-10",
                "time": "10:00",
                "reason": "Consultation",
            },
        )
        self.assertEqual(appointment.status_code, 200)
        self.assertEqual(appointment.json()["appointment"]["status"], "Pending")
        self.assertEqual(self.client.get("/api/appointments").json()["appointments"][0]["patient_id"], self.patient_id)

        with patch.dict(os.environ, {"HEALVIA_AUTO_SMS_ENABLED": "true"}):
            with patch(
                "backend.healvia_api.integrations._deliver_sms",
                return_value=("sent", "Provider accepted test."),
            ) as deliver:
                order = self.client.post(
                    "/api/orders",
                    json={
                        "pharmacy_id": self.pharmacy_id,
                        "medicine": "Paracetamol",
                        "quantity": 3,
                    },
                )
                deliver.assert_called_once()
        self.assertEqual(order.status_code, 200)
        self.assertEqual(order.json()["order"]["total"], 0)
        order_id = order.json()["order"]["id"]
        self.assertEqual(self.client.post(
            "/api/orders",
            json={
                "pharmacy_id": self.pharmacy_id,
                "medicine": "Paracetamol",
                "quantity": 1,
            },
        ).status_code, 409)

        with Session(self.engine) as db:
            inventory = db.scalar(
                select(MedicineInventory).where(
                    MedicineInventory.pharmacy_id == self.pharmacy_id
                )
            )
            self.assertEqual(inventory.quantity, 0)
            self.assertEqual(inventory.available, 0)
            self.assertEqual(len(db.scalars(select(Notification)).all()), 2)
            self.assertEqual(len(db.scalars(select(SmsLog)).all()), 1)

        self.client.post("/api/auth/logout")
        self._login("pharmacy@example.com", "pharmacy")
        cancelled = self.client.patch(
            f"/api/orders/{order_id}/status",
            json={"status": "Cancelled"},
        )
        self.assertEqual(cancelled.status_code, 200)
        with Session(self.engine) as db:
            inventory = db.scalar(
                select(MedicineInventory).where(
                    MedicineInventory.pharmacy_id == self.pharmacy_id
                )
            )
            self.assertEqual(inventory.quantity, 3)
            self.assertEqual(inventory.available, 1)

    def test_pharmacy_can_only_manage_its_own_stock_and_orders(self):
        self._login("pharmacy@example.com", "pharmacy")
        forbidden = self.client.post(
            "/api/pharmacy/inventory",
            json={
                "pharmacy_id": self.other_pharmacy_id,
                "medicine_name": "Aspirin",
                "available": True,
                "quantity": 5,
            },
        )
        self.assertEqual(forbidden.status_code, 403)

        allowed = self.client.post(
            "/api/pharmacy/inventory",
            json={
                "pharmacy_id": self.pharmacy_id,
                "medicine_name": "Aspirin",
                "available": True,
                "quantity": 5,
            },
        )
        self.assertEqual(allowed.status_code, 200)

    def test_hospital_cannot_change_another_hospitals_appointment(self):
        with Session(self.engine) as db:
            appointment = Appointment(
                patient_id=self.patient_id,
                patient_name="Patient",
                doctor_name="Dr. Rao",
                hospital="Hospital A",
                date="2026-12-10",
                status="Pending",
                created_at="2026-01-01T00:00:00",
            )
            db.add(appointment)
            db.commit()
            appointment_id = appointment.id
            hospital_user = self._add_user(db, "hospital@example.com", "hospital")
            hospital_user.org_name = "Hospital B"
            db.commit()

        self._login("hospital@example.com", "hospital")
        response = self.client.patch(
            f"/api/appointments/{appointment_id}/status",
            json={"status": "Confirmed"},
        )
        self.assertEqual(response.status_code, 403)

    def test_nearby_hides_admin_reviewed_closed_facilities(self):
        response_data = {
            "elements": [
                {
                    "type": "node",
                    "id": 22,
                    "lat": 12.91,
                    "lon": 77.61,
                    "tags": {"amenity": "clinic", "name": "Closed Clinic"},
                },
                {
                    "type": "way",
                    "id": 23,
                    "center": {"lat": 12.92, "lon": 77.62},
                    "tags": {"amenity": "doctors", "name": "Open Doctor"},
                },
            ]
        }

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            @staticmethod
            def read():
                return json.dumps(response_data).encode()

        with patch(
            "backend.healvia_api.healthcare.urllib.request.urlopen",
            return_value=FakeResponse(),
        ):
            response = self.client.get("/api/nearby?lat=12.9&lng=77.6&radius=5000")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)
        self.assertEqual(response.json()["elements"][0]["tags"]["amenity"], "clinic")
        self.assertEqual(response.json()["elements"][0]["distance_km"], 3.1)

    def test_admin_approval_creates_the_pharmacy_record(self):
        with Session(self.engine) as db:
            pending = self._add_user(
                db,
                "pending-pharmacy@example.com",
                "pharmacy",
            )
            pending.status = "Pending"
            pending.org_name = "New Drug Store"
            db.commit()
            pending_id = pending.id

        self.assertEqual(self._login("admin@example.com", "admin").status_code, 200)
        response = self.client.patch(f"/api/users/{pending_id}/approve")

        self.assertEqual(response.status_code, 200)
        with Session(self.engine) as db:
            account = db.get(User, pending_id)
            pharmacy = db.get(Pharmacy, account.ref_id)
            self.assertEqual(account.status, "Active")
            self.assertEqual(pharmacy.name, "New Drug Store")

    def test_facility_reports_need_two_users_and_admin_review(self):
        self._login("patient@example.com", "patient")
        first = self.client.post(
            "/api/facility/report",
            json={"osm_key": "node/55", "name": "Community Clinic"},
        )
        self.assertEqual(first.status_code, 200)
        self.assertFalse(first.json()["review_pending"])
        duplicate = self.client.post(
            "/api/facility/report",
            json={"osm_key": "node/55", "name": "Community Clinic"},
        )
        self.assertEqual(duplicate.status_code, 409)

        with Session(self.engine) as db:
            second = self._add_user(db, "second-patient@example.com", "patient")
            second_email = second.email
            db.commit()
        self.client.post("/api/auth/logout")
        self._login(second_email, "patient")
        second_report = self.client.post(
            "/api/facility/report",
            json={"osm_key": "node/55", "name": "Community Clinic"},
        )
        self.assertTrue(second_report.json()["review_pending"])

        self.client.post("/api/auth/logout")
        self._login("admin@example.com", "admin")
        pending = self.client.get("/api/admin/facility-reports")
        self.assertEqual(pending.status_code, 200)
        self.assertEqual(pending.json()["reports"][0]["report_count"], 2)
        reviewed = self.client.patch(
            "/api/admin/facility-reports",
            json={"osm_key": "node/55", "status": "hidden"},
        )
        self.assertEqual(reviewed.status_code, 200)

    def test_triage_review_requires_consent_and_qualified_clinician_attestation(self):
        self._login("patient@example.com", "patient")
        endpoint = "/api/triage/reviews"
        without_consent = self.client.post(
            endpoint,
            json={"symptom_text": "new unknown symptom", "consent": False},
        )
        self.assertEqual(without_consent.status_code, 400)

        recognized = self.client.post(
            endpoint,
            json={"symptom_text": "fever", "consent": True},
        )
        self.assertEqual(recognized.status_code, 409)

        submitted = self.client.post(
            endpoint,
            json={
                "symptom_text": "a symptom not in the current vocabulary",
                "language": "English",
                "consent": True,
            },
        )
        self.assertEqual(submitted.status_code, 200)
        self.assertEqual(submitted.json()["status"], "pending")
        self.assertEqual(self.client.get("/api/admin/triage/reviews").status_code, 403)

        self.client.post("/api/auth/logout")
        self._login("admin@example.com", "admin")
        queue = self.client.get("/api/admin/triage/reviews")
        self.assertEqual(queue.status_code, 200)
        review = queue.json()["reviews"][0]
        self.assertEqual(review["symptom_text"], "a symptom not in the current vocabulary")
        self.assertIsNone(review["label"])

        not_attested = self.client.patch(
            f"/api/admin/triage/reviews/{review['id']}",
            json={"label": "consultation", "clinician_reviewed": False},
        )
        self.assertEqual(not_attested.status_code, 400)
        reviewed = self.client.patch(
            f"/api/admin/triage/reviews/{review['id']}",
            json={"label": "consultation", "clinician_reviewed": True},
        )
        self.assertEqual(reviewed.status_code, 200)
        self.assertEqual(reviewed.json()["status"], "reviewed")


class IntegrationApiTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        database_path = Path(self.temporary_directory.name) / "integration-test.sqlite"
        self.database_url = f"sqlite+pysqlite:///{database_path.as_posix()}"
        self.engine = create_engine(self.database_url)
        Base.metadata.create_all(self.engine)
        self.environment = patch.dict(
            os.environ,
            {
                "APP_ENV": "test",
                "ADMIN_EMAIL": "",
                "HEALVIA_ADMIN_EMAIL": "admin@example.com",
                "DEMO_MODE": "false",
                "SECRET_KEY": "test-only-signing-key",
                "GOOGLE_CLIENT_ID": "",
                "GOOGLE_CLIENT_SECRET": "",
                "GEMINI_API_KEY": "",
                "HEALVIA_SUPPORT_AI_ENABLED": "false",
                "SMS_PROVIDER": "auto",
                "FAST2SMS_API_KEY": "",
                "TWILIO_ACCOUNT_SID": "",
                "TWILIO_AUTH_TOKEN": "",
                "TWILIO_FROM": "",
            },
        )
        self.environment.start()
        with Session(self.engine) as db:
            HealthcareApiTests._add_user(db, "admin@example.com", "admin")
            HealthcareApiTests._add_user(db, "patient@example.com", "patient")
            db.commit()
        self.client_context = TestClient(create_app(database_url=self.database_url))
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.environment.stop()
        self.engine.dispose()
        self.temporary_directory.cleanup()

    def _login(self, email, role):
        return self.client.post(
            "/api/auth/login",
            json={"email": email, "password": "password-123", "role": role},
        )

    def test_google_sign_in_reports_missing_credentials(self):
        response = self.client.get(
            "/api/auth/google?role=patient",
            follow_redirects=False,
        )
        self.assertEqual(response.status_code, 307)
        self.assertIn("google_error=not_configured", response.headers["location"])

    def test_voice_and_sms_are_disabled_without_credentials(self):
        self.assertEqual(self.client.get("/api/voice/config").json()["enabled"], False)
        self.assertEqual(
            self.client.post(
                "/api/transcribe",
                data={"consent": "false", "language": "English"},
                files={"audio": ("voice.webm", b"audio", "audio/webm")},
            ).status_code,
            400,
        )
        self._login("admin@example.com", "admin")
        status = self.client.get("/api/admin/sms")
        self.assertEqual(status.status_code, 200)
        self.assertFalse(status.json()["configured"])
        test = self.client.post("/api/admin/sms/test", json={"to": "9876543210"})
        self.assertEqual(test.status_code, 200)
        self.assertEqual(test.json()["status"], "demo")

    def test_support_assistant_requires_consent_and_redirects_medical_questions(self):
        self._login("patient@example.com", "patient")
        missing_consent = self.client.post(
            "/api/support/assistant",
            json={"question": "How can I find clinics?", "language": "English"},
        )
        self.assertEqual(missing_consent.status_code, 400)
        medical = self.client.post(
            "/api/support/assistant",
            json={
                "question": "I have a fever",
                "language": "English",
                "consent": True,
            },
        )
        self.assertEqual(medical.status_code, 200)
        self.assertTrue(medical.json()["ticket_created"])
        self.assertIn("not sent to the AI provider", medical.json()["answer"])
        with Session(self.engine) as db:
            ticket = db.scalar(select(SupportTicket))
            self.assertNotIn("fever", ticket.message.lower())


if __name__ == "__main__":
    unittest.main()
