import os
import tempfile
import unittest
from unittest.mock import patch
from werkzeug.security import generate_password_hash


_test_directory = tempfile.TemporaryDirectory()
os.environ["DATABASE_PATH"] = os.path.join(_test_directory.name, "triage-test.db")

import app as healvia_app

app = healvia_app.app


class TriageSafetyTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def assess(self, details, language="English"):
        return self.client.post(
            "/api/triage",
            json={"symptoms": [], "details": details, "language": language},
        ).get_json()

    def test_heart_attack_and_breathless_wording_is_urgent(self):
        result = self.assess(
            "I am having an heart attacka and I am feeling breathless"
        )

        self.assertEqual(result["level"], "urgent")

    def test_common_emergency_synonyms_are_urgent(self):
        for details in ("I can't breathe", "I think I am having a stroke"):
            with self.subTest(details=details):
                self.assertEqual(self.assess(details)["level"], "urgent")

    def test_local_nlp_extracts_symptom_aliases(self):
        result = self.assess("I feel dizzy and I have been throwing up")

        self.assertEqual(
            result["analysis_method"],
            "local_multilingual_phrase_nlp",
        )
        self.assertEqual(
            result["recognized_symptoms"],
            ["vomiting", "dizziness"],
        )
        self.assertEqual(result["level"], "consultation")

    def test_mild_recognized_symptom_returns_no_urgent_care_demo_result(self):
        result = self.assess("I have a headache")

        self.assertEqual(result["level"], "low")
        self.assertEqual(result["urgency"], "No Urgent Care Required")
        self.assertFalse(result["needs_review"])
        self.assertIn("demo prototype", result["message"])

    def test_nausea_is_low_urgency_and_symptom_picker_terms_are_recognized(self):
        nausea = self.assess("I feel nauseous")
        self.assertEqual(nausea["level"], "low")
        self.assertEqual(nausea["recognized_symptoms"], ["nausea"])

        symptoms = (
            "Fever", "Headache", "Cough", "Cold", "Sore throat",
            "Runny nose", "Body pain", "Fatigue", "Dizziness", "Nausea",
            "Vomiting", "Stomach pain", "Diarrhea", "Chest pain",
            "Shortness of breath", "Back pain", "Joint pain", "Muscle pain",
            "Abdominal pain", "Loss of appetite", "Weakness", "Chills",
            "Skin rash", "Itching", "Eye pain", "Ear pain", "Tooth pain",
            "Constipation", "Burning urination", "Frequent urination",
            "Sneezing",
        )
        for symptom in symptoms:
            with self.subTest(symptom=symptom):
                result = self.assess(symptom)
                self.assertFalse(result["needs_review"])
                self.assertNotEqual(result["urgency"], "Unable to Assess")

    def test_low_symptom_with_severity_word_is_escalated_to_consultation(self):
        result = self.assess("I have a severe headache")

        self.assertEqual(result["level"], "consultation")
        self.assertEqual(result["urgency"], "Medical Consultation Recommended")

    def test_regional_mild_symptom_uses_localized_low_urgency_result(self):
        result = self.assess("मुझे सिरदर्द है", language="Hindi")

        self.assertEqual(result["level"], "low")
        self.assertIn("तत्काल चिकित्सा सहायता", result["urgency"])
        self.assertEqual(result["recognized_symptoms_display"], ["सिरदर्द"])

    def test_regional_language_symptoms_are_recognized_and_guidance_localized(self):
        examples = (
            ("Hindi", "मुझे सीने में दर्द है", "सीने में दर्द"),
            ("Kannada", "ನನಗೆ ಎದೆ ನೋವು ಇದೆ", "ಎದೆ ನೋವು"),
            ("Marathi", "मला छातीत दुखणे आहे", "छातीत दुखणे"),
            ("Tamil", "எனக்கு நெஞ்சு வலி உள்ளது", "நெஞ்சு வலி"),
            ("Telugu", "నాకు ఛాతి నొప్పి ఉంది", "ఛాతి నొప్పి"),
        )

        for language, details, expected_label in examples:
            with self.subTest(language=language):
                result = self.assess(details, language)
                self.assertEqual(result["level"], "urgent")
                self.assertEqual(result["language"], language)
                self.assertEqual(result["recognized_symptoms_display"], [expected_label])
                self.assertNotEqual(result["urgency"], "Urgent Care Required")

    def test_regional_language_consultation_and_negation(self):
        examples = (
            ("Hindi", "मुझे बुखार है", "मुझे बुखार नहीं है"),
            ("Kannada", "ನನಗೆ ಜ್ವರ ಇದೆ", "ನನಗೆ ಜ್ವರ ಇಲ್ಲ"),
            ("Marathi", "मला ताप आहे", "मला ताप नाही"),
            ("Tamil", "எனக்கு காய்ச்சல் உள்ளது", "எனக்கு காய்ச்சல் இல்லை"),
            ("Telugu", "నాకు జ్వరం ఉంది", "నాకు జ్వరం లేదు"),
        )

        for language, positive, negative in examples:
            with self.subTest(language=language):
                result = self.assess(positive, language)
                self.assertEqual(result["level"], "consultation")
                self.assertEqual(result["recognized_symptoms"], ["fever"])
                negated = self.assess(negative, language)
                self.assertEqual(negated["level"], "uncertain")
                self.assertTrue(negated["needs_review"])
                self.assertEqual(negated["recognized_symptoms"], [])

    def test_phrase_matching_does_not_match_inside_unrelated_words(self):
        result = self.assess("I visited a cardiologist")

        self.assertEqual(result["recognized_symptoms"], [])
        self.assertEqual(result["level"], "uncertain")
        self.assertEqual(result["urgency"], "Unable to Assess")
        self.assertTrue(result["needs_review"])

    def test_demo_ml_endpoint_runs_isolated_toy_classifier(self):
        response = self.client.post(
            "/api/triage/demo-ml",
            json={"text": "fever cough runny nose"},
        )
        result = response.get_json()

        self.assertEqual(response.status_code, 200)
        self.assertTrue(result["demo_only"])
        self.assertEqual(result["model"], "toy_multinomial_naive_bayes")
        self.assertEqual(result["prediction"], "demo_group_1")
        self.assertEqual(result["training_examples"], 9)
        self.assertIn("no medical meaning", result["disclaimer"])
        self.assertNotIn("urgency", result)

    def test_demo_ml_endpoint_rejects_empty_or_overlong_text(self):
        empty = self.client.post("/api/triage/demo-ml", json={"text": "  "})
        too_long = self.client.post(
            "/api/triage/demo-ml",
            json={"text": "x" * 1001},
        )

        self.assertEqual(empty.status_code, 400)
        self.assertEqual(too_long.status_code, 400)

    def test_unmatched_text_returns_unable_to_assess_and_requests_review(self):
        result = self.assess("I have a new symptom I do not recognize")

        self.assertEqual(result["level"], "uncertain")
        self.assertEqual(result["urgency"], "Unable to Assess")
        self.assertTrue(result["needs_review"])
        self.assertIn("cannot rule out a serious condition", result["message"])

    def test_negated_emergency_phrases_do_not_trigger_urgent_level(self):
        result = self.assess("I am not breathless and I have no chest pain")

        self.assertEqual(result["level"], "uncertain")
        self.assertTrue(result["needs_review"])

    def test_triage_review_requires_consent_and_only_accepts_unrecognized_text(self):
        without_consent = self.client.post(
            "/api/triage/reviews",
            json={"symptom_text": "new unknown symptom", "consent": False},
        )
        self.assertEqual(without_consent.status_code, 400)

        recognized = self.client.post(
            "/api/triage/reviews",
            json={"symptom_text": "fever", "consent": True},
        )
        self.assertEqual(recognized.status_code, 409)

        submitted = self.client.post(
            "/api/triage/reviews",
            json={
                "symptom_text": "a symptom not in the current vocabulary",
                "language": "English",
                "consent": True,
            },
        )
        self.assertEqual(submitted.status_code, 200)
        self.assertEqual(submitted.get_json()["status"], "pending")

    def test_flask_admin_review_queue_requires_clinician_attestation(self):
        submitted = self.client.post(
            "/api/triage/reviews",
            json={
                "symptom_text": "another symptom outside the vocabulary",
                "language": "English",
                "consent": True,
            },
        )
        review_id = submitted.get_json()["review_id"]
        email = "triage-admin@example.com"
        conn = healvia_app.get_db()
        cursor = conn.execute(
            "INSERT INTO users(name,email,phone,password_hash,role,status,created_at) "
            "VALUES(?,?,?,?,?,?,?)",
            (
                "Triage Admin",
                email,
                "",
                generate_password_hash("test-password"),
                "admin",
                "Active",
                "2026-01-01T00:00:00",
            ),
        )
        admin_id = cursor.lastrowid
        conn.commit()
        conn.close()

        with patch.object(healvia_app, "HEALVIA_ADMIN_EMAIL", email):
            with self.client.session_transaction() as session:
                session["user_id"] = admin_id
            queue = self.client.get("/api/admin/triage/reviews")
            self.assertEqual(queue.status_code, 200)
            self.assertTrue(
                any(item["id"] == review_id for item in queue.get_json()["reviews"])
            )
            blocked = self.client.patch(
                f"/api/admin/triage/reviews/{review_id}",
                json={"label": "low", "clinician_reviewed": False},
            )
            self.assertEqual(blocked.status_code, 400)
            saved = self.client.patch(
                f"/api/admin/triage/reviews/{review_id}",
                json={"label": "low", "clinician_reviewed": True},
            )
            self.assertEqual(saved.status_code, 200)
            self.assertEqual(saved.get_json()["label"], "low")


if __name__ == "__main__":
    unittest.main()
