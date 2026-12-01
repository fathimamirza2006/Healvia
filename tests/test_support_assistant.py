import json
import os
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import app as healvia_app


class SupportAssistantTests(unittest.TestCase):
    def setUp(self):
        self.rate_limit_patch = patch.object(healvia_app, "_HITS", {})
        self.rate_limit_patch.start()
        self.database_directory = tempfile.TemporaryDirectory()
        self.database_patch = patch.object(
            healvia_app, "DATABASE",
            os.path.join(self.database_directory.name, "support.db"),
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
        conn = healvia_app.get_db()
        cursor = conn.execute(
            """INSERT INTO users(name,email,phone,password_hash,role,status,created_at)
               VALUES(?,?,?,?,?,?,?)""",
            ("Test Patient", "support@example.com", "", "test-password",
             "patient", "Active", "2026-01-01T00:00:00"),
        )
        conn.commit()
        user_id = cursor.lastrowid
        conn.close()
        with self.client.session_transaction() as session:
            session["user_id"] = user_id

    def tearDown(self):
        healvia_app.app.config["TESTING"] = self.testing_was_enabled
        self.demo_patch.stop()
        self.database_patch.stop()
        self.database_directory.cleanup()
        self.rate_limit_patch.stop()

    def fake_client(self, response_text):
        models = SimpleNamespace(
            generate_content=Mock(return_value=SimpleNamespace(text=response_text))
        )
        return SimpleNamespace(models=models)

    def test_assistant_disabled_by_default_does_not_call_gemini(self):
        provider = self.fake_client('{"answer":"ok","needs_handoff":false}')
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", False), \
                patch.object(healvia_app, "gemini_client", provider):
            response = self.client.post("/api/support/assistant", json={
                "question": "How do I book an appointment?",
                "consent": True,
            })

        self.assertEqual(response.status_code, 503)
        provider.models.generate_content.assert_not_called()

    def test_supported_question_returns_answer_without_creating_ticket(self):
        provider = self.fake_client(json.dumps({
            "answer": "Choose a doctor, date, and time; the hospital confirms it.",
            "needs_handoff": False,
        }))
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", True), \
                patch.object(healvia_app, "gemini_client", provider):
            response = self.client.post("/api/support/assistant", json={
                "question": "How do I book an appointment?",
                "language": "English",
                "consent": True,
            })

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()["ticket_created"])
        self.assertIn("hospital confirms", response.get_json()["answer"])
        provider.models.generate_content.assert_called_once()
        self.assertIn(
            "only with facts supported by the help information",
            provider.models.generate_content.call_args.kwargs["contents"],
        )
        tickets = self.client.get("/api/support").get_json()["tickets"]
        self.assertEqual(tickets, [])

    def test_pharmacy_stock_help_is_not_misclassified_as_medical_advice(self):
        provider = self.fake_client(json.dumps({
            "answer": "Use Medicine Availability and call the pharmacy before travelling.",
            "needs_handoff": False,
        }))
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", True), \
                patch.object(healvia_app, "gemini_client", provider):
            response = self.client.post("/api/support/assistant", json={
                "question": "Which medicine is in stock at the pharmacy?",
                "language": "English",
                "consent": True,
            })

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()["ticket_created"])
        provider.models.generate_content.assert_called_once()

    def test_medical_question_is_not_sent_to_gemini_and_stores_no_symptoms(self):
        provider = self.fake_client('{"answer":"unsafe","needs_handoff":false}')
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", True), \
                patch.object(healvia_app, "gemini_client", provider), \
                patch.object(healvia_app, "notify"), \
                patch.object(healvia_app, "send_admin_sms"):
            response = self.client.post("/api/support/assistant", json={
                "question": "I have a fever and need medicine",
                "language": "English",
            })

        self.assertEqual(response.status_code, 200)
        self.assertIn("call 108", response.get_json()["answer"])
        self.assertTrue(response.get_json()["ticket_created"])
        provider.models.generate_content.assert_not_called()
        ticket = self.client.get("/api/support").get_json()["tickets"][0]
        self.assertNotIn("fever", ticket["message"].lower())

    def test_model_handoff_creates_admin_ticket(self):
        provider = self.fake_client(json.dumps({
            "answer": "This is outside the help information.",
            "needs_handoff": True,
        }))
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", True), \
                patch.object(healvia_app, "gemini_client", provider), \
                patch.object(healvia_app, "notify"), \
                patch.object(healvia_app, "send_admin_sms"):
            response = self.client.post("/api/support/assistant", json={
                "question": "How can I change a setting that is not covered?",
                "language": "English",
                "consent": True,
            })

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["ticket_created"])
        ticket = self.client.get("/api/support").get_json()["tickets"][0]
        self.assertEqual(ticket["status"], "Open")
        self.assertIn("not covered", ticket["message"])

    def test_medical_advice_in_model_response_is_escalated(self):
        provider = self.fake_client(json.dumps({
            "answer": "You should take medicine for the fever.",
            "needs_handoff": False,
        }))
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", True), \
                patch.object(healvia_app, "gemini_client", provider), \
                patch.object(healvia_app, "notify"), \
                patch.object(healvia_app, "send_admin_sms"):
            response = self.client.post("/api/support/assistant", json={
                "question": "How do I change a profile setting?",
                "language": "English",
                "consent": True,
            })

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["ticket_created"])
        self.assertNotIn("take medicine", response.get_json()["answer"].lower())

    def test_missing_privacy_consent_rejects_nonmedical_question(self):
        provider = self.fake_client('{"answer":"ok","needs_handoff":false}')
        with patch.object(healvia_app, "SUPPORT_AI_ENABLED", True), \
                patch.object(healvia_app, "gemini_client", provider):
            response = self.client.post("/api/support/assistant", json={
                "question": "How do I book an appointment?",
            })

        self.assertEqual(response.status_code, 400)
        provider.models.generate_content.assert_not_called()


if __name__ == "__main__":
    unittest.main()
