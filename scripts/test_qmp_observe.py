"""Tests for scripts/qmp_observe.py decisions (no QMP socket is opened)."""
import unittest

import qmp_observe


class ResumeTests(unittest.TestCase):
    def test_resumes_only_a_paused_vm_when_asked(self):
        self.assertTrue(qmp_observe.should_resume({"running": False, "status": "paused"}, True))
        self.assertFalse(qmp_observe.should_resume({"running": False, "status": "paused"}, False))
        self.assertFalse(qmp_observe.should_resume({"running": True, "status": "running"}, True))
        self.assertFalse(qmp_observe.should_resume({"running": False, "status": "guest-panicked"}, True))



class KeySequenceTests(unittest.TestCase):
    def test_parses_combinations_and_rejects_bad_items(self):
        self.assertEqual(qmp_observe.key_sequence("110:meta_l+x,113:u, 116:r"),
                         [(110.0, ["meta_l", "x"]), (113.0, ["u"]), (116.0, ["r"])])
        for bad in ("110:", "110:a+", "110:a b", "110:a;b"):
            with self.assertRaises(ValueError):
                qmp_observe.key_sequence(bad)


class StopTests(unittest.TestCase):
    def test_stops_only_when_asked_and_shut_down(self):
        self.assertTrue(qmp_observe.should_stop({"status": "shutdown"}, True))
        self.assertFalse(qmp_observe.should_stop({"status": "shutdown"}, False))
        self.assertFalse(qmp_observe.should_stop({"status": "paused"}, True))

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
