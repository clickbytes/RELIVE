"""Tests for scripts/lab_boot.py (D-0006 native runner): command construction only, no QEMU."""
import os
import shutil
import tempfile
import unittest
from pathlib import Path

import lab_boot


class CommandTests(unittest.TestCase):
    def test_disk_args(self):
        self.assertEqual(lab_boot.disk_args("virtio", Path("I:/runs/x/overlay.qcow2")),
                         ["-drive", "if=virtio,format=qcow2,file=I:/runs/x/overlay.qcow2"])
        self.assertEqual(lab_boot.disk_args("ide", Path("I:/runs/x/overlay.qcow2")),
                         ["-drive", "if=ide,format=qcow2,file=I:/runs/x/overlay.qcow2"])
        self.assertEqual(lab_boot.disk_args("virtio", Path("/lab/runs/x/overlay.qcow2"), 1),
                         ["-drive", "if=none,id=osdisk,format=qcow2,file=/lab/runs/x/overlay.qcow2",
                          "-device", "virtio-blk-pci,drive=osdisk,bootindex=1"])
        self.assertEqual(lab_boot.disk_args("ide", Path("/lab/runs/x/overlay.qcow2"), 1),
                         ["-drive", "if=none,id=osdisk,format=qcow2,file=/lab/runs/x/overlay.qcow2",
                          "-device", "ide-hd,drive=osdisk,bus=ide.0,bootindex=1"])
        with self.assertRaises(ValueError):
            lab_boot.disk_args("scsi", Path("o.qcow2"), 1)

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


class BaseDiskTests(unittest.TestCase):
    def test_smp_args(self):
        self.assertEqual(lab_boot.smp_args(None), [])
        self.assertEqual(lab_boot.smp_args(2), ["-smp", "2"])

    def test_backing_ok_accepts_only_the_base(self):
        base = Path(tempfile.gettempdir()) / "w3-base.qcow2"
        other = Path(tempfile.gettempdir()) / "w3-other.qcow2"
        self.assertTrue(lab_boot.backing_ok({"backing-filename": str(base)}, base))
        self.assertFalse(lab_boot.backing_ok({"backing-filename": str(other)}, base))
        self.assertFalse(lab_boot.backing_ok({}, base))
        self.assertFalse(lab_boot.backing_ok({"backing-filename": ""}, base))

    def test_protect_readonly_clears_write_permission(self):
        tmp = tempfile.mkdtemp()
        try:
            path = os.path.join(tmp, "base.qcow2")
            Path(path).write_bytes(b"x")
            lab_boot.protect_readonly(path)
            self.assertFalse(os.access(path, os.W_OK))
            self.assertTrue(os.access(path, os.R_OK))
        finally:
            os.chmod(os.path.join(tmp, "base.qcow2"), 0o666)
            shutil.rmtree(tmp)


class ColdRestartTests(unittest.TestCase):
    def test_with_serial_replaces_only_the_serial_file(self):
        cmd = ["qemu", "-serial", "file:/lab/runs/x/serial.log", "-m", "2048"]
        self.assertEqual(lab_boot.with_serial(cmd, Path("/lab/runs/x/serial-1.log")),
                         ["qemu", "-serial", "file:/lab/runs/x/serial-1.log", "-m", "2048"])
        self.assertEqual(cmd[2], "file:/lab/runs/x/serial.log")

    def test_shutdown_reason_reads_the_last_shutdown_event(self):
        tmp = tempfile.mkdtemp()
        try:
            log = Path(tmp) / "qmp.jsonl"
            self.assertIsNone(lab_boot.shutdown_reason(log))
            lines = ['{"event": "RESET", "data": {"reason": "guest-reset"}}',
                     'not json',
                     '{"event": "SHUTDOWN", "data": {"guest": true, "reason": "guest-reset"}}']
            log.write_text(chr(10).join(lines) + chr(10), encoding="utf-8")
            self.assertEqual(lab_boot.shutdown_reason(log), "guest-reset")
        finally:
            shutil.rmtree(tmp)


class InstallCommandTests(unittest.TestCase):
    def test_install_command_has_secure_boot_smm_no_network_and_two_qmp_ports(self):
        import lab_install
        cmd = lab_install.build_install_command("qemu", "tcg", 5001, 5002, Path("/lab/runs/w"),
                                                Path("/lab/fw/CODE.ms.fd"), Path("C:/m/w.iso"), Path("/tmp/a.iso"))
        self.assertEqual(cmd[:3], ["qemu", "-accel", "tcg"])
        self.assertIn("q35,smm=on", cmd)
        self.assertIn("driver=cfi.pflash01,property=secure,value=on", cmd)
        self.assertEqual(cmd[cmd.index("-net") + 1], "none")
        self.assertEqual(cmd[cmd.index("-boot") + 1], "order=d")
        qmps = [cmd[i + 1] for i, a in enumerate(cmd) if a == "-qmp"]
        self.assertEqual(qmps, ["tcp:127.0.0.1:5001,server=on,wait=off", "tcp:127.0.0.1:5002,server=on,wait=off"])
        self.assertIn("file=C:/m/w.iso,media=cdrom,format=raw,readonly=on", cmd)
        self.assertIn("file=/lab/runs/w/windows.qcow2,format=qcow2,if=ide,index=2", cmd)
        self.assertNotIn("tpm-tis", " ".join(cmd))
        self.assertEqual(cmd[cmd.index("-smp") + 1], "2")
        more = lab_install.build_install_command("qemu", "tcg", 5001, 5002, Path("/lab/runs/w"),
                                                 Path("/lab/fw/CODE.ms.fd"), Path("C:/m/w.iso"), Path("/tmp/a.iso"), smp=8)
        self.assertEqual(more[more.index("-smp") + 1], "8")
        self.assertEqual(lab_boot.accel_arg("whpx"), "whpx")
        self.assertEqual(lab_boot.accel_arg("whpx", "kernel-irqchip=on"), "whpx,kernel-irqchip=on")
        irq = lab_install.build_install_command("qemu", lab_boot.accel_arg("whpx", "kernel-irqchip=on"), 5001, 5002,
                                                Path("/lab/runs/w"), Path("/lab/fw/CODE.fd"), Path("C:/m/w.iso"),
                                                Path("/tmp/a.iso"), smp=2, plain=True)
        self.assertEqual(irq[irq.index("-accel") + 1], "whpx,kernel-irqchip=on")
        plain = lab_install.build_install_command("qemu", "whpx", 5001, 5002, Path("/lab/runs/w"),
                                                  Path("/lab/fw/CODE.fd"), Path("C:/m/w.iso"), Path("/tmp/a.iso"), smp=1, plain=True)
        self.assertEqual(plain[plain.index("-machine") + 1], "q35")
        self.assertNotIn("property=secure,value=on", " ".join(plain))
        self.assertEqual(plain[plain.index("-smp") + 1], "1")



class RestartWantedTests(unittest.TestCase):
    def test_restart_only_for_reset_reasons(self):
        self.assertTrue(lab_boot.restart_wanted("guest-reset"))
        self.assertTrue(lab_boot.restart_wanted("host-qmp-system-reset"))
        self.assertFalse(lab_boot.restart_wanted("guest-shutdown"))
        self.assertFalse(lab_boot.restart_wanted(None))
        self.assertEqual(lab_boot.COLD_RESTART_ACTION, ["-action", "reboot=shutdown,shutdown=pause"])


class RunResultTests(unittest.TestCase):
    def test_every_leg_must_pass(self):
        self.assertTrue(lab_boot.run_ok([0], True))
        self.assertTrue(lab_boot.run_ok([0, 0], True))
        self.assertFalse(lab_boot.run_ok([0, None], True))
        self.assertFalse(lab_boot.run_ok([0, "timeout"], True))
        self.assertFalse(lab_boot.run_ok([0], False))
        self.assertFalse(lab_boot.run_ok([], True))

    def test_screenshot_labels_name_the_leg(self):
        self.assertEqual(lab_boot.screenshot_label(Path("/r/x/captures/screen-03.ppm")), "screen-03")
        self.assertEqual(lab_boot.screenshot_label(Path("/r/x/captures-1/screen-03.ppm")), "captures-1/screen-03")

if __name__ == "__main__":
    unittest.main()
