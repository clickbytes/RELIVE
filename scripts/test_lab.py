"""Tests for scripts/lab.py (D-0006 lab profile). Run: python -m unittest discover -s scripts -p "test_*.py"."""
import copy
import unittest

import lab


class ValidateTests(unittest.TestCase):
    def setUp(self):
        self.good = lab.load(lab.DEFAULT_PROFILE)

    def errors_after(self, change):
        p = copy.deepcopy(self.good)
        change(p)
        return lab.validate(p)

    def test_repository_profile_is_valid(self):
        self.assertEqual(lab.validate(self.good), [])

    def test_wrong_format(self):
        errors = self.errors_after(lambda p: p.update(format="relive-lab/2"))
        self.assertTrue(any("format" in e for e in errors))

    def test_per_unit_identifier_key_rejected(self):
        errors = self.errors_after(lambda p: p["media"].update(serial_number="x"))
        self.assertTrue(any("media.serial_number" in e for e in errors))
        errors = self.errors_after(lambda p: p["media"].update(MAC="x"))
        self.assertTrue(any("media.MAC" in e for e in errors))

    def test_word_containing_a_token_is_allowed(self):
        self.assertEqual(self.errors_after(lambda p: p.update(machines={})), [])

    def test_partitions_must_fit(self):
        errors = self.errors_after(lambda p: p["media"]["add"][0].update(size_gib=239))
        self.assertTrue(any("do not fit" in e for e in errors))

    def test_fat32_label_length(self):
        def change(p):
            p["media"]["add"][0].update(filesystem="FAT32")
        errors = self.errors_after(change)
        self.assertEqual(errors, [])  # RELIVE-LAB has 10 characters
        def longer(p):
            p["media"]["add"][0].update(filesystem="FAT32", label="RELIVE-LAB-XY")
            p["lab_volume_label"] = "RELIVE-LAB-XY"
        self.assertTrue(any("longer than 11" in e for e in self.errors_after(longer)))

    def test_duplicate_label(self):
        errors = self.errors_after(lambda p: p["media"]["add"][0].update(label="relive"))
        self.assertTrue(any("unique" in e for e in errors))

    def test_lab_label_must_be_added_partition(self):
        errors = self.errors_after(lambda p: p.update(lab_volume_label="RELIVE"))
        self.assertTrue(any("lab_volume_label" in e for e in errors))

    def test_layout_paths(self):
        for bad in ("/images", "C:/images", "../images", "relive/images", "Relive"):
            errors = self.errors_after(lambda p: p["layout"].update(images=bad))
            self.assertTrue(errors, bad)
        self.assertEqual(self.errors_after(lambda p: p["layout"].update(images="vm/images")), [])

    def test_unknown_accelerator_and_host(self):
        errors = self.errors_after(lambda p: p["hosts"]["windows"].update(accelerators=["whpx", "xyz"]))
        self.assertTrue(any("unknown ['xyz']" in e for e in errors))
        errors = self.errors_after(lambda p: p["hosts"].update(darwin=p["hosts"]["linux"]))
        self.assertTrue(any("hosts.darwin" in e for e in errors))

    def test_keep_numbers_unique(self):
        errors = self.errors_after(lambda p: p["media"]["keep"][1].update(number=1))
        self.assertTrue(any("repeats" in e for e in errors))


class HostTests(unittest.TestCase):
    def test_host_os(self):
        self.assertEqual(lab.host_os("win32"), "windows")
        self.assertEqual(lab.host_os("linux"), "linux")
        self.assertIsNone(lab.host_os("darwin"))

    def test_wsl(self):
        self.assertTrue(lab.is_wsl("6.18.40.1-microsoft-standard-WSL2"))
        self.assertFalse(lab.is_wsl("6.12.48-amd64"))

    def test_mount_point(self):
        mounts = "/dev/sda1 /boot/efi vfat rw 0 0\n/dev/sdb3 /media/lab\\040disk ntfs3 rw 0 0\n"
        self.assertEqual(lab.mount_point(mounts, "/dev/sdb3"), "/media/lab disk")
        self.assertIsNone(lab.mount_point(mounts, "/dev/sdc1"))


if __name__ == "__main__":
    unittest.main()
