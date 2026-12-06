"""Tests for scripts/iso9660.py and scripts/make_answer_media.py (no Windows Setup involved)."""
import datetime
import struct
import tempfile
import unittest
import xml.dom.minidom
from pathlib import Path

import iso9660
import make_answer_media

WHEN = datetime.datetime(2026, 12, 6, 12, 0, 0, tzinfo=datetime.timezone.utc)


class IsoTests(unittest.TestCase):
    def test_round_trip_and_layout(self):
        with tempfile.TemporaryDirectory() as d:
            src = Path(d) / "Autounattend.xml"
            src.write_bytes(b"<x/>" * 1000)
            iso = Path(d) / "a.iso"
            total = iso9660.write(iso, "RELIVE_ANSWER", [src], WHEN)
            img = iso.read_bytes()
            self.assertEqual(len(img), total * iso9660.SECTOR)
            pvd = img[16 * 2048:17 * 2048]
            self.assertEqual(pvd[:7], b"\x01CD001\x01")
            self.assertEqual(struct.unpack("<I", pvd[80:84])[0], total)
            self.assertEqual(struct.unpack(">I", pvd[84:88])[0], total)
            svd = img[17 * 2048:18 * 2048]
            self.assertEqual(svd[:6], b"\x02CD001")
            self.assertEqual(svd[88:91], b"%/E")
            self.assertEqual(img[18 * 2048:18 * 2048 + 7], b"\xffCD001\x01")
            r = iso9660.read(iso)
            self.assertEqual(r["volume"], "RELIVE_ANSWER")
            self.assertEqual(r["primary"], {"AUTOUNAT.XML": src.read_bytes()})
            self.assertEqual(r["joliet"], {"Autounattend.xml": src.read_bytes()})

    def test_level1_name(self):
        self.assertEqual(iso9660.level1_name("Autounattend.xml"), b"AUTOUNAT.XML;1")
        self.assertEqual(iso9660.level1_name("a-b.txt"), b"A_B.TXT;1")

    def test_reproducible_with_fixed_time(self):
        with tempfile.TemporaryDirectory() as d:
            src = Path(d) / "f.txt"
            src.write_text("x")
            iso9660.write(Path(d) / "1.iso", "V", [src], WHEN)
            iso9660.write(Path(d) / "2.iso", "V", [src], WHEN)
            self.assertEqual((Path(d) / "1.iso").read_bytes(), (Path(d) / "2.iso").read_bytes())


class RenderTests(unittest.TestCase):
    def setUp(self):
        self.template = make_answer_media.TEMPLATE.read_text(encoding="utf-8")

    def test_plain_render_has_no_labconfig(self):
        text = make_answer_media.render(self.template, "Rl-test")
        self.assertNotIn("LabConfig", text)
        self.assertIn("<Value>Rl-test</Value>", text)

    def test_skip_hardware_check_inserts_two_commands_in_windows_pe(self):
        text = make_answer_media.render(self.template, "Rl-test", skip_hardware_check=True)
        doc = xml.dom.minidom.parseString(text.encode("utf-8"))
        paths = [p.firstChild.data for p in doc.getElementsByTagName("Path")]
        self.assertEqual(paths, [r"reg add HKLM\SYSTEM\Setup\LabConfig /v BypassTPMCheck /t REG_DWORD /d 1 /f",
                                 r"reg add HKLM\SYSTEM\Setup\LabConfig /v BypassSecureBootCheck /t REG_DWORD /d 1 /f"])
        run = doc.getElementsByTagName("RunSynchronous")[0]
        component = run.parentNode
        self.assertEqual(component.getAttribute("name"), "Microsoft-Windows-Setup")
        self.assertEqual(component.parentNode.getAttribute("pass"), "windowsPE")

    def test_placeholder_required_once(self):
        with self.assertRaises(ValueError):
            make_answer_media.render(self.template.replace("@@PASSWORD@@", "x"), "Rl-test")


if __name__ == "__main__":
    unittest.main()
