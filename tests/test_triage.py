import os
import tempfile
import unittest


_test_directory = tempfile.TemporaryDirectory()
os.environ["DATABASE_PATH"] = os.path.join(_test_directory.name, "triage-test.db")

from app import app


class TriageSafetyTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def assess(self, details):
        return self.client.post(
            "/api/triage",
            json={"symptoms": [], "details": details},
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
