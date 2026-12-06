"""Tests for scripts/lab_boot.py (D-0006 native runner): command construction only, no QEMU."""
import unittest
from pathlib import Path

import lab_boot


class CommandTests(unittest.TestCase):
    def test_disk_args(self):
        self.assertEqual(lab_boot.disk_args("virtio", Path("I:/runs/x/overlay.qcow2")),
                         ["-drive", "if=virtio,format=qcow2,file=I:/runs/x/overlay.qcow2"])
        self.assertEqual(lab_boot.disk_args("virtio", Path("/lab/runs/x/overlay.qcow2"), 1),
                         ["-drive", "if=none,id=osdisk,format=qcow2,file=/lab/runs/x/overlay.qcow2",
                          "-device", "virtio-blk-pci,drive=osdisk,bootindex=1"])
        with self.assertRaises(ValueError):
            lab_boot.disk_args("ide", Path("o.qcow2"), 1)

    def test_build_command_is_offline_and_uses_fresh_vars(self):
        cmd = lab_boot.build_command("qemu", "whpx", "q35", 2048, 5555, Path("/lab/runs/x"),
                                     Path("/lab/fw/CODE.fd"), "Haswell", ["-drive", "d"], ["-smp", "2"])
        self.assertEqual(cmd[:3], ["qemu", "-accel", "whpx"])
        self.assertIn("-net", cmd)
        self.assertEqual(cmd[cmd.index("-net") + 1], "none")
        self.assertIn("tcp:127.0.0.1:5555,server=on,wait=off", cmd)
        self.assertIn("if=pflash,format=raw,readonly=on,file=/lab/fw/CODE.fd", cmd)
        self.assertIn("if=pflash,format=raw,file=/lab/runs/x/vars.fd", cmd)
        self.assertEqual(cmd[cmd.index("-cpu") + 1], "Haswell")
        self.assertEqual(cmd[-4:], ["-drive", "d", "-smp", "2"])

    def test_expand(self):
        self.assertEqual(lab_boot.expand(["file={lab}/media/l2/l2-disk.img,x", "file={media}/W/a.iso"],
                                         Path("I:/"), "C:/Temp/RELIVE-media"),
                         ["file=I:/media/l2/l2-disk.img,x", "file=C:/Temp/RELIVE-media/W/a.iso"])


if __name__ == "__main__":
    unittest.main()
