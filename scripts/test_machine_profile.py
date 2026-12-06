"""Tests for scripts/machine_profile.py. Run: python -m unittest discover -s scripts -p "test_*.py" """

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import machine_profile as mp  # noqa: E402

REPO = Path(__file__).resolve().parent.parent
BASE = """relive-machine-profile=1
name=test-machine
kind=fictional
smbios.2.manufacturer=Example, Inc.
esrt.1.class=bdf987b6-5cc1-4422-bd4c-12ad62083a9a
esrt.1.type=1
esrt.1.version=10
esrt.1.lowest=5
esrt.1.last_attempt_version=10
esrt.1.last_attempt_status=0
"""


def rejects(test, text, fragment):
    with test.assertRaises(mp.ProfileError) as caught:
        mp.parse(text)
    test.assertIn(fragment, str(caught.exception))


class MachineProfileTest(unittest.TestCase):
    def test_all_repository_profiles_are_valid(self):
        profiles = sorted((REPO / "machines").glob("*.profile"))
        self.assertGreaterEqual(len(profiles), 3)
        for path in profiles:
            values, _ = mp.parse(path.read_text(encoding="ascii"))
            self.assertEqual(values["name"], path.stem, path.name)

    def test_twin_values_match_the_recorded_h3_values(self):
        values, esrt = mp.parse((REPO / "machines/twin-z690-gaming-x-ddr4.profile").read_text(encoding="ascii"))
        self.assertEqual(values["smbios.2.product"], "Z690 GAMING X DDR4")
        self.assertEqual(values["smbios.0.version"], "F31b")
        self.assertEqual([e["type"] for e in esrt], [1, 2, 2, 2])
        self.assertEqual(esrt[0]["class"], "00000000-0000-0000-0000-000000000000")
        self.assertEqual(esrt[2]["version"], 19073533)

    def test_fictional_pair_differs_only_in_board_version(self):
        a, _ = mp.parse((REPO / "machines/fictional-board-a.profile").read_text(encoding="ascii"))
        b, _ = mp.parse((REPO / "machines/fictional-board-a-rev11.profile").read_text(encoding="ascii"))
        differing = {k for k in a.keys() | b.keys() if a.get(k) != b.get(k)}
        self.assertEqual(differing, {"name", "note", "smbios.2.version"})

    def test_firmware_fail_closed_fixture_is_rejected_by_the_host_too(self):
        text = (REPO / "machines/tests/malformed-lowest-above-version.txt").read_text(encoding="ascii")
        rejects(self, text, "lowest is above version")

    def test_qemu_args_double_commas(self):
        values, _ = mp.parse(BASE)
        self.assertEqual(mp.qemu_args(values), ["-smbios", "type=2,manufacturer=Example,, Inc."])

    def test_flags_default_to_zero_and_normalized_round_trips(self):
        values, esrt = mp.parse(BASE)
        self.assertEqual(esrt[0]["flags"], 0)
        text = mp.normalized(values, esrt)
        again, esrt_again = mp.parse(text)
        self.assertEqual(esrt_again, esrt)
        self.assertEqual(mp.normalized(again, esrt_again), text)
        self.assertIn("esrt.1.flags=0\n", text)

    def test_per_unit_identifiers_are_rejected(self):
        for key in ("smbios.1.serial", "smbios.1.uuid", "smbios.2.asset", "smbios.1.sku", "nic.mac"):
            rejects(self, BASE + f"{key}=X\n", "per-unit identifiers")

    def test_structural_errors_are_rejected(self):
        rejects(self, BASE.replace("relive-machine-profile=1\n", ""), "expected 'relive-machine-profile=1' first")
        rejects(self, BASE + "kind=twin\n", "duplicate key")
        rejects(self, BASE + "smbios.2.colour=red\n", "unknown SMBIOS field")
        rejects(self, BASE + "smbios.0.date=2025-05-16\n", "MM/DD/YYYY")
        rejects(self, BASE + "smbios.0.release=1.300\n", "major.minor")
        rejects(self, BASE + "note=" + "x" * 65 + "\n", "longer than")
        rejects(self, BASE + "note=café\n", "printable ASCII")
        rejects(self, BASE + "note= padded\n", "surrounding spaces")
        rejects(self, BASE.replace("kind=fictional", "kind=twin"), "needs 'source'")

    def test_esrt_errors_are_rejected(self):
        rejects(self, BASE.replace("esrt.1.", "esrt.2."), "without gaps")
        rejects(self, BASE.replace("esrt.1.type=1", "esrt.1.type=4"), "firmware type")
        rejects(self, BASE.replace("esrt.1.lowest=5", "esrt.1.lowest=11"), "lowest is above version")
        rejects(self, BASE.replace("bdf987b6", "BDF987B6"), "lower-case GUID")
        rejects(self, BASE.replace("esrt.1.version=10", "esrt.1.version=4294967296"), "32-bit")
        rejects(self, BASE.replace("esrt.1.last_attempt_status=0\n", ""), "missing last_attempt_status")
        second = "".join(line.replace("esrt.1.", "esrt.2.") + "\n" for line in BASE.splitlines() if line.startswith("esrt.1."))
        rejects(self, BASE + second, "classes must be unique")


if __name__ == "__main__":
    unittest.main()
