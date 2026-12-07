"""Tests for scripts/qmp_observe.py decisions (no QMP socket is opened)."""
import unittest

import qmp_observe


class ResumeTests(unittest.TestCase):
    def test_resumes_only_a_paused_vm_when_asked(self):
        self.assertTrue(qmp_observe.should_resume({"running": False, "status": "paused"}, True))
        self.assertFalse(qmp_observe.should_resume({"running": False, "status": "paused"}, False))
        self.assertFalse(qmp_observe.should_resume({"running": True, "status": "running"}, True))
        self.assertFalse(qmp_observe.should_resume({"running": False, "status": "guest-panicked"}, True))


if __name__ == "__main__":
    unittest.main()


class PasswordKeyTests(unittest.TestCase):
    def test_capitals_hold_shift_and_lowercase_digits_and_dash_map_to_qcodes(self):
        self.assertEqual(qmp_observe.password_key_steps("Rl-a1"),
                         [["shift", "r"], ["l"], ["minus"], ["a"], ["1"]])

    def test_other_characters_are_refused(self):
        with self.assertRaises(ValueError):
            qmp_observe.password_key_steps("ab c")
        with self.assertRaises(ValueError):
            qmp_observe.password_key_steps("x!")
