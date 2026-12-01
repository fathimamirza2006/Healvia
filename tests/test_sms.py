import io
import os
import tempfile
import unittest
from urllib.error import HTTPError
from unittest.mock import patch

import app as healvia_app


class SmsTests(unittest.TestCase):
    def setUp(self):
        self.database_directory = tempfile.TemporaryDirectory()
        self.database_patch = patch.object(
            healvia_app, "DATABASE",
            os.path.join(self.database_directory.name, "sms.db"),
        )
        self.database_patch.start()
        self.demo_patch = patch.object(healvia_app, "DEMO_MODE", False)
        self.demo_patch.start()
        self.testing_was_enabled = healvia_app.app.config.get("TESTING")
        healvia_app.app.config["TESTING"] = True
        healvia_app.init_v2_database()
        healvia_app.init_reports()
        healvia_app.init_extra()
        self.client = healvia_app.app.test_client()

    def tearDown(self):
        healvia_app.app.config["TESTING"] = self.testing_was_enabled
        self.demo_patch.stop()
        self.database_patch.stop()
        self.database_directory.cleanup()

    def create_user(self, name, email, phone, role="patient"):
        conn = healvia_app.get_db()
        cursor = conn.execute(
            """INSERT INTO users(name,email,phone,password_hash,role,status,created_at)
               VALUES(?,?,?,?,?,?,?)""",
            (name, email, phone, "test-password", role, "Active", "2026-01-01T00:00:00"),
        )
        conn.commit()
        user_id = cursor.lastrowid
        conn.close()
        return user_id

    def login_as(self, user_id):
        with self.client.session_transaction() as session:
            session["user_id"] = user_id

    def test_explicit_provider_requires_its_credentials(self):
        with patch.dict(os.environ, {
            "SMS_PROVIDER": "twilio",
            "TWILIO_ACCOUNT_SID": "",
            "TWILIO_AUTH_TOKEN": "",
            "TWILIO_FROM": "",
        }):
            self.assertEqual(healvia_app.sms_provider(), "unconfigured")
            status, detail = healvia_app._deliver("+14155550123", "Test")

        self.assertEqual(status, "failed")
        self.assertIn("credentials are incomplete", detail)

    def test_fast2sms_delivery_uses_configured_api_key(self):
        class FakeResponse:
            def read(self):
                return b'{"return":true,"message":["SMS sent"]}'

        with patch.dict(os.environ, {
            "SMS_PROVIDER": "fast2sms",
            "FAST2SMS_API_KEY": "test-key",
        }):
            with patch.object(healvia_app._ur, "urlopen", return_value=FakeResponse()) as urlopen:
                status, detail = healvia_app._deliver("9876543210", "Test message")

        request = urlopen.call_args.args[0]
        self.assertEqual(status, "sent")
        self.assertIn("accepted", detail)
        self.assertEqual(request.get_header("Authorization"), "test-key")
        self.assertIn(b"numbers=9876543210", request.data)

    def test_twilio_api_error_includes_provider_reason(self):
        error = HTTPError(
            "https://api.twilio.com",
            400,
            "Bad Request",
            None,
            io.BytesIO(b'{"code":21608,"message":"The destination number is not verified."}'),
        )
        with patch.dict(os.environ, {
            "SMS_PROVIDER": "twilio",
            "TWILIO_ACCOUNT_SID": "ACtest",
            "TWILIO_AUTH_TOKEN": "test-token",
            "TWILIO_FROM": "+14155550100",
        }):
            with patch.object(healvia_app._ur, "urlopen", side_effect=error):
                status, detail = healvia_app._deliver("+14155550123", "Test message")

        self.assertEqual(status, "failed")
        self.assertIn("Twilio error 21608", detail)
        self.assertIn("destination number is not verified", detail)

    def test_twilio_help_webhook_returns_a_reply(self):
        with patch.object(healvia_app, "IS_PROD", False), patch.dict(
            os.environ, {"TWILIO_AUTH_TOKEN": ""}
        ):
            response = self.client.post(
                "/api/sms/incoming",
                data={"Body": "HELP"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"<Message>", response.data)
        self.assertIn(b"MED &lt;medicine&gt;", response.data)
        self.assertIn(b"call 108", response.data.lower())

    def test_second_facility_report_sends_admin_sms(self):
        admin_one = self.create_user("Admin One", "admin1@example.com", "9876543210", "admin")
        admin_two = self.create_user("Admin Two", "admin2@example.com", "9876543211", "admin")
        reporter_one = self.create_user("Reporter One", "reporter1@example.com", "9876543212")
        reporter_two = self.create_user("Reporter Two", "reporter2@example.com", "9876543213")

        with patch.object(healvia_app, "send_sms") as send_sms:
            self.login_as(reporter_one)
            first = self.client.post("/api/facility/report", json={
                "key": "way/123",
                "name": "Community Clinic",
            })
            self.assertFalse(first.get_json()["review_requested"])
            send_sms.assert_not_called()

            self.login_as(reporter_two)
            second = self.client.post("/api/facility/report", json={
                "key": "way/123",
                "name": "Community Clinic",
            })

        self.assertTrue(second.get_json()["review_requested"])
        self.assertEqual(
            {call.args[0] for call in send_sms.call_args_list},
            {"9876543210", "9876543211"},
        )
        self.assertTrue(all("two users" in call.args[1] for call in send_sms.call_args_list))

    def test_support_ticket_sends_sms_to_active_admin_profiles(self):
        self.create_user("Admin One", "admin1@example.com", "9876543210", "admin")
        self.create_user("Admin Two", "admin2@example.com", "9876543211", "admin")
        patient_id = self.create_user("Patient", "patient@example.com", "9876543212")
        self.login_as(patient_id)

        with patch.object(healvia_app, "send_sms") as send_sms:
            response = self.client.post("/api/support", json={
                "subject": "Need assistance",
                "message": "Please contact me.",
            })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {call.args[0] for call in send_sms.call_args_list},
            {"9876543210", "9876543211"},
        )
        self.assertTrue(all("New support ticket" in call.args[1] for call in send_sms.call_args_list))

    def test_order_status_change_sends_patient_sms_only_once(self):
        patient_id = self.create_user("Patient", "patient@example.com", "9876543212")
        pharmacy_id = self.create_user("Pharmacy", "pharmacy@example.com", "9876543210", "pharmacy")
        conn = healvia_app.get_db()
        cursor = conn.execute(
            """INSERT INTO orders(patient_name,patient_id,pharmacy_id,pharmacy_name,medicine,
               quantity,total,status,date,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)""",
            ("Patient", patient_id, 1, "Village Pharmacy", "Paracetamol", "1 Strip",
             0, "Processing", "2026-01-01", "2026-01-01T00:00:00"),
        )
        conn.commit()
        order_id = cursor.lastrowid
        conn.close()
        self.login_as(pharmacy_id)

        with patch.object(healvia_app, "send_sms") as send_sms:
            response = self.client.patch(
                f"/api/orders/{order_id}/status",
                json={"status": "Shipped"},
            )
            duplicate = self.client.patch(
                f"/api/orders/{order_id}/status",
                json={"status": "Shipped"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(duplicate.status_code, 200)
        send_sms.assert_called_once()
        self.assertEqual(send_sms.call_args.args[0], "9876543212")
        self.assertIn("shipped", send_sms.call_args.args[1])

    def test_appointment_status_change_does_not_send_duplicate_sms(self):
        patient_id = self.create_user("Patient", "patient@example.com", "9876543212")
        hospital_id = self.create_user("Hospital", "hospital@example.com", "9876543210", "hospital")
        conn = healvia_app.get_db()
        cursor = conn.execute(
            """INSERT INTO appointments(patient_id,patient_name,doctor_name,hospital,date,time,
               reason,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)""",
            (patient_id, "Patient", "Dr. Rao", "Village Hospital", "2026-01-02", "10:00",
             "Checkup", "Pending", "2026-01-01T00:00:00"),
        )
        conn.commit()
        appointment_id = cursor.lastrowid
        conn.close()
        self.login_as(hospital_id)

        with patch.object(healvia_app, "send_sms") as send_sms:
            response = self.client.patch(
                f"/api/appointments/{appointment_id}/status",
                json={"status": "Confirmed"},
            )
            duplicate = self.client.patch(
                f"/api/appointments/{appointment_id}/status",
                json={"status": "Confirmed"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(duplicate.status_code, 200)
        send_sms.assert_called_once()
        self.assertEqual(send_sms.call_args.args[0], "9876543212")
        self.assertIn("confirmed", send_sms.call_args.args[1])


if __name__ == "__main__":
    unittest.main()
