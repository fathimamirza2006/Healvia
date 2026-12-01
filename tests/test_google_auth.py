import os
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

_test_directory = tempfile.TemporaryDirectory()
os.environ["DATABASE_PATH"] = os.path.join(_test_directory.name, "google-auth-import.db")
os.environ["DEMO_MODE"] = "false"

import app as healvia_app
from authlib.integrations.base_client.errors import OAuthError
from werkzeug.security import generate_password_hash


class GoogleAuthTests(unittest.TestCase):
    def setUp(self):
        self.database_directory = tempfile.TemporaryDirectory()
        self.database_path = os.path.join(self.database_directory.name, "healvia.db")
        self.database_patch = patch.object(healvia_app, "DATABASE", self.database_path)
        self.database_patch.start()
        self.demo_patch = patch.object(healvia_app, "DEMO_MODE", False)
        self.demo_patch.start()
        self.was_testing = healvia_app.app.config.get("TESTING")
        healvia_app.app.config["TESTING"] = True
        healvia_app.init_v2_database()
        healvia_app.init_reports()
        self.client = healvia_app.app.test_client()
        self.google_client = healvia_app.oauth.create_client("google")

    def tearDown(self):
        healvia_app.app.config["TESTING"] = self.was_testing
        self.demo_patch.stop()
        self.database_patch.stop()
        self.database_directory.cleanup()

    def callback_with_user(self, userinfo, requested_role=None):
        if requested_role:
            with self.client.session_transaction() as session:
                session["google_requested_role"] = requested_role
        with patch.object(healvia_app, "GOOGLE_CLIENT_ID", "test-client-id"), \
                patch.object(healvia_app, "GOOGLE_CLIENT_SECRET", "test-client-secret"), \
                patch.object(self.google_client, "authorize_access_token",
                             return_value={"userinfo": userinfo}):
            return self.client.get("/auth/google/callback")

    def create_user(self, email, role="patient", status="Active"):
        conn = sqlite3.connect(self.database_path)
        cur = conn.execute(
            """INSERT INTO users(name,email,phone,password_hash,role,status,created_at)
               VALUES(?,?,?,?,?,?,?)""",
            ("Existing User", email, "", generate_password_hash("password123"),
             role, status, "2026-01-01T00:00:00"),
        )
        conn.commit()
        user_id = cur.lastrowid
        conn.close()
        return user_id

    def report_facility_as(self, user_id, key="node/12345"):
        with self.client.session_transaction() as session:
            session["user_id"] = user_id
        return self.client.post("/api/facility/report", json={
            "key": key,
            "name": "Community Hospital",
        })

    def test_facility_reports_wait_for_admin_review_before_global_hiding(self):
        first_user = self.create_user("reporter1@example.com")
        second_user = self.create_user("reporter2@example.com")
        third_user = self.create_user("reporter3@example.com")
        admin_id = self.create_user("owner@example.com", role="admin")

        first_report = self.report_facility_as(first_user)
        self.assertIn("remains visible", first_report.get_json()["message"])
        self.assertNotIn("node/12345", healvia_app.reported_closed())
        facility = {
            "type": "node",
            "id": 12345,
            "key": "node/12345",
            "tags": {"amenity": "hospital", "name": "Community Hospital"},
        }
        self.assertEqual(len(healvia_app.filter_reviewed_facilities([facility.copy()])), 1)

        duplicate_report = self.report_facility_as(first_user)
        self.assertFalse(duplicate_report.get_json()["review_requested"])
        self.assertNotIn("node/12345", healvia_app.reported_closed())

        second_report = self.report_facility_as(second_user)
        self.assertTrue(second_report.get_json()["review_requested"])
        self.assertNotIn("node/12345", healvia_app.reported_closed())

        conn = sqlite3.connect(self.database_path)
        notification_count = conn.execute(
            "SELECT COUNT(*) FROM notifications WHERE type='Facility report' AND target_role='admin'"
        ).fetchone()[0]
        conn.close()
        self.assertEqual(notification_count, 1)

        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            with self.client.session_transaction() as session:
                session["user_id"] = admin_id
            queue = self.client.get("/api/admin/facility-reports").get_json()
            self.assertEqual(len(queue["pending"]), 1)
            self.assertEqual(queue["pending"][0]["report_count"], 2)

            hidden = self.client.patch("/api/admin/facility-reports", json={
                "key": "node/12345",
                "action": "hide",
            })
            self.assertEqual(hidden.status_code, 200)
            self.assertIn("node/12345", healvia_app.reported_closed())
            self.assertEqual(healvia_app.filter_reviewed_facilities([facility.copy()]), [])

            queue = self.client.get("/api/admin/facility-reports").get_json()
            self.assertEqual(len(queue["hidden"]), 1)

            restored = self.client.patch("/api/admin/facility-reports", json={
                "key": "node/12345",
                "action": "restore",
            })
            self.assertEqual(restored.status_code, 200)
            self.assertNotIn("node/12345", healvia_app.reported_closed())
            self.assertEqual(len(healvia_app.filter_reviewed_facilities([facility.copy()])), 1)

        self.report_facility_as(third_user)
        fourth_user = self.create_user("reporter4@example.com")
        reopened = self.report_facility_as(fourth_user)
        self.assertTrue(reopened.get_json()["review_requested"])

    def test_existing_two_report_hides_are_migrated_to_admin_review(self):
        conn = sqlite3.connect(self.database_path)
        conn.executemany(
            "INSERT INTO facility_reports(osm_key,name,reporter,created_at) VALUES(?,?,?,?)",
            [
                ("way/98765", "Old Community Clinic", "user:1", "2026-01-01T10:00:00"),
                ("way/98765", "Old Community Clinic", "user:2", "2026-01-01T11:00:00"),
            ],
        )
        conn.commit()
        conn.close()

        healvia_app.init_reports()

        self.assertNotIn("way/98765", healvia_app.reported_closed())
        conn = sqlite3.connect(self.database_path)
        status = conn.execute(
            "SELECT status FROM facility_reviews WHERE osm_key=?",
            ("way/98765",),
        ).fetchone()[0]
        notification = conn.execute(
            "SELECT target_role FROM notifications WHERE type='Facility report'"
        ).fetchone()[0]
        conn.close()
        self.assertEqual(status, "pending")
        self.assertEqual(notification, "admin")

    def test_facility_report_review_requires_admin(self):
        patient_id = self.create_user("patient-review@example.com")
        with self.client.session_transaction() as session:
            session["user_id"] = patient_id

        response = self.client.get("/api/admin/facility-reports")

        self.assertEqual(response.status_code, 403)

    def test_google_login_requires_oauth_credentials(self):
        with patch.object(healvia_app, "GOOGLE_CLIENT_ID", ""), \
                patch.object(healvia_app, "GOOGLE_CLIENT_SECRET", ""):
            response = self.client.get("/auth/google")

        self.assertEqual(response.status_code, 302)
        self.assertIn("google_error=not_configured", response.location)

    def test_homepage_requires_account_type_before_google_sign_in(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'id="googleLoginLink"', response.data)
        self.assertNotIn(b'class="google-btn" href="/auth/google"', response.data)
        self.assertIn(b"Authorized Admins", response.data)
        self.assertIn(b"hvAddAdminAuthorization", response.data)

    def test_google_login_remembers_selected_account_type(self):
        with patch.object(healvia_app, "GOOGLE_CLIENT_ID", "test-client-id"), \
                patch.object(healvia_app, "GOOGLE_CLIENT_SECRET", "test-client-secret"), \
                patch.object(self.google_client, "authorize_redirect",
                             return_value=healvia_app.redirect("https://accounts.google.com/authorize")):
            response = self.client.get("/auth/google?role=pharmacy")

        self.assertEqual(response.status_code, 302)
        with self.client.session_transaction() as session:
            self.assertEqual(session["google_requested_role"], "pharmacy")

    def test_google_login_uses_configured_callback_url(self):
        with patch.object(healvia_app, "GOOGLE_CLIENT_ID", "test-client-id"), \
                patch.object(healvia_app, "GOOGLE_CLIENT_SECRET", "test-client-secret"), \
                patch.object(healvia_app, "GOOGLE_REDIRECT_URI", ""), \
                patch.object(self.google_client, "authorize_redirect",
                             return_value=healvia_app.redirect("https://accounts.google.com/authorize")) as authorize:
            response = self.client.get("/auth/google")

        self.assertEqual(response.status_code, 302)
        authorize.assert_called_once_with("http://localhost/auth/google/callback")

    def test_verified_google_user_is_created_as_patient_and_signed_in(self):
        response = self.callback_with_user({
            "email": "new.patient@example.com",
            "email_verified": True,
            "name": "New Patient",
        })

        self.assertEqual(response.status_code, 302)
        self.assertIn("google_auth=success", response.location)
        user = self.client.get("/api/me").get_json()["user"]
        self.assertEqual(user["email"], "new.patient@example.com")
        self.assertEqual(user["role"], "patient")

    def test_google_signup_uses_selected_non_admin_role_and_requires_approval(self):
        response = self.callback_with_user({
            "email": "new.pharmacy@example.com",
            "email_verified": True,
            "name": "New Pharmacy",
        }, requested_role="pharmacy")

        self.assertIn("google_error=account_pending", response.location)
        conn = sqlite3.connect(self.database_path)
        row = conn.execute(
            "SELECT role,status FROM users WHERE email=?",
            ("new.pharmacy@example.com",),
        ).fetchone()
        conn.close()
        self.assertEqual(row, ("pharmacy", "Pending"))

    def test_matching_verified_email_keeps_existing_role(self):
        user_id = self.create_user("pharmacy@example.com", role="pharmacy")
        response = self.callback_with_user({
            "email": "PHARMACY@example.com",
            "email_verified": True,
            "name": "Google Name",
        })

        self.assertIn("google_auth=success", response.location)
        user = self.client.get("/api/me").get_json()["user"]
        self.assertEqual(user["id"], user_id)
        self.assertEqual(user["role"], "pharmacy")

    def test_google_sign_in_rejects_a_selected_role_that_does_not_match_account(self):
        self.create_user("patient@example.com", role="patient")
        response = self.callback_with_user({
            "email": "patient@example.com",
            "email_verified": True,
            "name": "Patient",
        }, requested_role="hospital")

        self.assertIn("google_error=role_mismatch", response.location)
        self.assertIsNone(self.client.get("/api/me").get_json()["user"])

    def test_only_designated_google_email_can_become_admin(self):
        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            response = self.callback_with_user({
                "email": "other@example.com",
                "email_verified": True,
                "name": "Other User",
            }, requested_role="admin")

        self.assertIn("google_error=admin_not_authorized", response.location)
        conn = sqlite3.connect(self.database_path)
        row = conn.execute(
            "SELECT role FROM users WHERE email=?",
            ("other@example.com",),
        ).fetchone()
        conn.close()
        self.assertIsNone(row)

    def test_designated_google_email_is_promoted_to_admin(self):
        user_id = self.create_user("owner@example.com", role="patient")
        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            response = self.callback_with_user({
                "email": "OWNER@example.com",
                "email_verified": True,
                "name": "Owner",
            }, requested_role="admin")
            user = self.client.get("/api/me").get_json()["user"]

        self.assertIn("google_auth=success", response.location)
        self.assertEqual(user["id"], user_id)
        self.assertEqual(user["role"], "admin")

    def test_designated_google_email_can_create_the_admin_account(self):
        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            response = self.callback_with_user({
                "email": "owner@example.com",
                "email_verified": True,
                "name": "Owner",
            }, requested_role="admin")
            user = self.client.get("/api/me").get_json()["user"]

        self.assertIn("google_auth=success", response.location)
        self.assertEqual(user["role"], "admin")

    def test_admin_can_authorize_a_new_verified_google_admin_account(self):
        admin_id = self.create_user("owner@example.com", role="admin")
        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            with self.client.session_transaction() as session:
                session["user_id"] = admin_id
            response = self.client.post("/api/admin/authorizations", json={
                "email": " New.Admin@Example.com ",
            })

            self.assertEqual(response.status_code, 200)
            google_response = self.callback_with_user({
                "email": "new.admin@example.com",
                "email_verified": True,
                "name": "New Admin",
            }, requested_role="admin")

        self.assertIn("google_auth=success", google_response.location)
        user = self.client.get("/api/me").get_json()["user"]
        self.assertEqual(user["email"], "new.admin@example.com")
        self.assertEqual(user["role"], "admin")

    def test_revoking_admin_authorization_restores_pending_business_role(self):
        admin_id = self.create_user("owner@example.com", role="admin")
        self.create_user("hospital.admin@example.com", role="hospital", status="Pending")
        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            with self.client.session_transaction() as session:
                session["user_id"] = admin_id
            authorized = self.client.post("/api/admin/authorizations", json={
                "email": "hospital.admin@example.com",
            })
            self.assertEqual(authorized.status_code, 200)

            google_response = self.callback_with_user({
                "email": "hospital.admin@example.com",
                "email_verified": True,
                "name": "Hospital Admin",
            }, requested_role="admin")
            self.assertIn("google_auth=success", google_response.location)

            with self.client.session_transaction() as session:
                session["user_id"] = admin_id
            revoked = self.client.delete(
                "/api/admin/authorizations/hospital.admin%40example.com"
            )

        self.assertEqual(revoked.status_code, 200)
        conn = sqlite3.connect(self.database_path)
        row = conn.execute(
            "SELECT role,status FROM users WHERE email=?",
            ("hospital.admin@example.com",),
        ).fetchone()
        conn.close()
        self.assertEqual(row, ("hospital", "Pending"))

    def test_existing_unlisted_admin_cannot_use_google_admin_login(self):
        self.create_user("unlisted.admin@example.com", role="admin")
        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", "owner@example.com"):
            response = self.callback_with_user({
                "email": "unlisted.admin@example.com",
                "email_verified": True,
                "name": "Unlisted Admin",
            }, requested_role="admin")

        self.assertIn("google_error=admin_not_authorized", response.location)
        self.assertIsNone(self.client.get("/api/me").get_json()["user"])

    def test_non_admin_cannot_manage_admin_authorizations(self):
        patient_id = self.create_user("patient@example.com")
        with self.client.session_transaction() as session:
            session["user_id"] = patient_id

        response = self.client.post("/api/admin/authorizations", json={
            "email": "attacker@example.com",
        })

        self.assertEqual(response.status_code, 403)

    def test_password_login_cannot_self_assign_admin(self):
        self.create_user("regular@example.com", role="patient")
        response = self.client.post("/api/auth/login", json={
            "email": "regular@example.com",
            "password": "password123",
            "role": "admin",
        })

        self.assertEqual(response.status_code, 403)
        self.assertIsNone(self.client.get("/api/me").get_json()["user"])

    def test_admin_registration_is_rejected(self):
        response = self.client.post("/api/auth/register", json={
            "name": "New Admin",
            "email": "new.admin@example.com",
            "password": "password123",
            "role": "admin",
        })

        self.assertEqual(response.status_code, 403)
        conn = sqlite3.connect(self.database_path)
        row = conn.execute(
            "SELECT role FROM users WHERE email=?",
            ("new.admin@example.com",),
        ).fetchone()
        conn.close()
        self.assertIsNone(row)

    def test_unverified_google_email_is_rejected(self):
        response = self.callback_with_user({
            "email": "unverified@example.com",
            "email_verified": False,
            "name": "Unverified",
        })

        self.assertIn("google_error=email_unverified", response.location)
        self.assertIsNone(self.client.get("/api/me").get_json()["user"])

    def test_pending_account_cannot_use_google_sign_in(self):
        self.create_user("pending@example.com", role="hospital", status="Pending")
        response = self.callback_with_user({
            "email": "pending@example.com",
            "email_verified": True,
            "name": "Pending Hospital",
        })

        self.assertIn("google_error=account_unavailable", response.location)
        self.assertIsNone(self.client.get("/api/me").get_json()["user"])

    def test_provider_authorization_error_returns_to_home(self):
        with patch.object(healvia_app, "GOOGLE_CLIENT_ID", "test-client-id"), \
                patch.object(healvia_app, "GOOGLE_CLIENT_SECRET", "test-client-secret"), \
                patch.object(self.google_client, "authorize_access_token",
                             side_effect=OAuthError(error="access_denied")):
            response = self.client.get("/auth/google/callback")

        self.assertIn("google_error=authorization_failed", response.location)


if __name__ == "__main__":
    unittest.main()
