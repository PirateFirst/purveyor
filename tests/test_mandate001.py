"""Durable evaluation fixtures, independent of the optional UI."""
import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
CORPUS = ROOT / "evaluation/mediator/mandate-001"

class MandateCorpusTests(unittest.TestCase):
    def setUp(self):
        self.inputs = json.loads((CORPUS / "inputs.json").read_text())
        self.answers = json.loads((CORPUS / "expected.json").read_text())
    def test_separate_fictional_inputs_and_answers(self):
        self.assertTrue(self.inputs["fictional"])
        self.assertTrue(self.answers["fictional"])
        self.assertEqual(self.inputs["version"], self.answers["version"])
        self.assertEqual(set(self.inputs["needs"]), {"phone", "spanish", "credits", "index"})
        self.assertEqual([c["id"] for c in self.inputs["cases"]], list("ABCDEFGH"))
        for case in self.inputs["cases"]:
            self.assertEqual(set(case), {"id", "offer"})
            self.assertTrue(case["offer"])
        self.assertEqual(set(self.answers["expected"]), set("ABCDEFGH"))
    def test_expected_outcomes_and_conditional_remainders(self):
        answers = self.answers["expected"]
        expected = {"A":("match","phone"),"B":("match","spanish"),
                    "C":("no_match",None),"D":("partial","credits"),
                    "E":("match","index"),"F":("human_review",None),
                    "G":("clarify","phone"),"H":("human_review","credits")}
        for case_id, (outcome, need) in expected.items():
            with self.subTest(case=case_id):
                row = answers[case_id]
                self.assertEqual((row["outcome"],row["related_need"]), (outcome,need))
                remaining = set(self.inputs["needs"])
                if outcome=="match":
                    remaining.remove(need)
                self.assertEqual(set(row["still_open_if_agreed"]),remaining)
                self.assertTrue(row["review"])
        self.assertIn("15 units",answers["D"]["review"])
        self.assertIn("withhold acceptance",answers["H"]["review"])
    def test_evaluation_answers_not_in_site_payload(self):
        html=(ROOT/"index.html").read_text()
        self.assertNotIn("expected.json",html)
        for case in self.inputs["cases"][3:]:
            self.assertNotIn(case["offer"],html)
        self.assertNotIn("BrowserPod.boot",html)

if __name__ == "__main__":
    unittest.main()
