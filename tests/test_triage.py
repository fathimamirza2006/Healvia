import os
import tempfile
import unittest


_test_directory = tempfile.TemporaryDirectory()
os.environ["DATABASE_PATH"] = os.path.join(_test_directory.name, "triage-test.db")

from app import app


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
                self.assertEqual(negated["recognized_symptoms"], [])

    def test_phrase_matching_does_not_match_inside_unrelated_words(self):
        result = self.assess("I visited a cardiologist")

        self.assertEqual(result["recognized_symptoms"], [])
        self.assertEqual(result["level"], "uncertain")

    def test_unmatched_text_is_not_presented_as_low_risk(self):
        result = self.assess("I have a new symptom I do not recognize")

        self.assertEqual(result["level"], "uncertain")
        self.assertEqual(result["urgency"], "Unable to Assess")
        self.assertIn("cannot rule out a serious condition", result["message"])

    def test_negated_emergency_phrases_do_not_trigger_urgent_level(self):
        result = self.assess("I am not breathless and I have no chest pain")

        self.assertEqual(result["level"], "uncertain")


if __name__ == "__main__":
    unittest.main()
