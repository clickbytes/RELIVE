#!/usr/bin/env python3
"""Unattended Windows install run on the native lab platform (D-0006; PROCESS W2.c).

The native successor of scripts/install_windows.sh. The machine is the A-48 configuration:
q35 with SMM, the Microsoft-keyed Secure Boot firmware, 4096 MiB, 2 vCPUs, -cpu Haswell,
no network, no TPM device (QEMU 11.1 for Windows has none), the Windows ISO and the answer
disc as read-only CDs, -boot order=d, and a new writable qcow2 disk on the lab volume.

- QMP goes over TCP. One port is used by the observer (screenshots, status) and a second
  port is left free for the operator (the ACPI power button or QMP quit); both are printed.
- One `ret` at --key-at seconds answers the firmware's "press any key to boot from CD" prompt.
  Later reboots under -boot order=d show the prompt again; with no key the firmware boots the disk.
- Disk size is appended to progress.tsv every minute, with wall-clock time.
- The window is --max seconds (the D-0003 bound of 12 h is 43200). The run ends when QEMU exits.

    python scripts/lab_install.py RUN --iso PATH --iso-sha256 HEX --answer PATH --max S
        [--interval 60] [--key-at 5] [--accel tcg|whpx|auto] [--smp 2] [--plain-firmware] [--accel-opts K=V] [--low-priority] [--key-times 2,3,4]

--smp N gives the guest N virtual processors. Under TCG each one is a host thread, so more of them
use more host cores (A-49 used 2 of 16 logical processors). --low-priority starts QEMU with the
below-normal priority class on Windows, so that the host stays responsive.
"""
import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lab  # noqa: E402
import lab_boot  # noqa: E402

FW = "media/firmware/ubuntu-ovmf-2024.02-2ubuntu0.10"
CODE = f"{FW}/OVMF_CODE_4M.ms.fd"
VARS = f"{FW}/OVMF_VARS_4M.ms.fd"
PLAIN_CODE = f"{FW}/OVMF_CODE_4M.fd"
PLAIN_VARS = f"{FW}/OVMF_VARS_4M.fd"
DISK_GIB = 64


def build_install_command(qemu, accel, port, control_port, workdir, code, iso, answer, smp=2, plain=False):
    """plain=True: the plain firmware without SMM or Secure Boot (the only kind WHPX accepts)."""
    workdir = Path(workdir)
    secure = [] if plain else ["-global", "driver=cfi.pflash01,property=secure,value=on"]
    cmd = lab_boot.build_command(
        qemu, accel, "q35" if plain else "q35,smm=on", 4096, port, workdir, code, "Haswell",
        disks=["-drive", f"file={lab_boot.posix(workdir / 'windows.qcow2')},format=qcow2,if=ide,index=2"],
        extra=["-smp", str(smp), *secure,
               "-drive", f"file={lab_boot.posix(iso)},media=cdrom,format=raw,readonly=on",
               "-drive", f"file={lab_boot.posix(answer)},media=cdrom,format=raw,readonly=on",
               "-qmp", f"tcp:127.0.0.1:{control_port},server=on,wait=off",
               "-boot", "order=d"])
    return cmd


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("run")
    ap.add_argument("--profile", default=str(lab.DEFAULT_PROFILE))
    ap.add_argument("--iso", required=True)
    ap.add_argument("--iso-sha256", required=True)
    ap.add_argument("--answer", required=True)
    ap.add_argument("--max", type=int, required=True)
    ap.add_argument("--interval", type=int, default=60)
    ap.add_argument("--key-at", type=float, default=5)
    ap.add_argument("--accel", default="tcg", choices=["auto"] + sorted(lab.ACCELERATORS))
    ap.add_argument("--key-times", help="extra comma-separated seconds for further `ret` presses")
    ap.add_argument("--smp", type=int, default=2)
    ap.add_argument("--accel-opts", help="accelerator properties, e.g. kernel-irqchip=on")
    ap.add_argument("--plain-firmware", action="store_true",
                    help="plain OVMF without SMM or Secure Boot (needed for --accel whpx)")
    ap.add_argument("--low-priority", action="store_true")
    args = ap.parse_args(argv)

    profile = lab.load(args.profile)
    errors = lab.validate(profile)
    if errors:
        raise SystemExit("invalid lab profile: " + "; ".join(errors))
    os_name = lab.host_os()
    if os_name == "linux" and lab.is_wsl():
        raise SystemExit("refusing to run a VM inside WSL (D-0006 item 1)")
    host = profile["hosts"][os_name]
    root = lab.find_lab_root(profile["lab_volume_label"], os_name)
    if root is None:
        raise SystemExit(f"lab volume {profile['lab_volume_label']} is not mounted")
    workdir = root / profile["layout"]["runs"] / args.run
    if workdir.exists():
        raise SystemExit(f"work directory exists: {workdir}")
    iso, answer = Path(args.iso), Path(args.answer)
    iso_before = lab_boot.sha256(iso)
    if iso_before != args.iso_sha256:
        raise SystemExit(f"ISO hash mismatch: {iso_before}")
    qemu = os.path.expanduser(host["qemu"])
    qemu_img = os.path.expanduser(host["qemu_img"])
    accel = lab_boot.choose_accel(qemu, host, args.accel)
    code_rel, vars_rel = (PLAIN_CODE, PLAIN_VARS) if args.plain_firmware else (CODE, VARS)
    code, vars_src = root / code_rel, root / vars_rel

    workdir.mkdir(parents=True)
    out = open(workdir / "run-output.txt", "w", encoding="utf-8", newline="\n")

    def say(line):
        print(line, flush=True)
        out.write(line + "\n")
        out.flush()

    subprocess.run([qemu_img, "create", "-q", "-f", "qcow2", lab_boot.posix(workdir / "windows.qcow2"),
                    f"{DISK_GIB}G"], check=True)
    import shutil
    shutil.copyfile(vars_src, workdir / "vars.fd")
    port, control_port = lab_boot.free_port(), lab_boot.free_port()
    cmd = build_install_command(qemu, lab_boot.accel_arg(accel, args.accel_opts), port, control_port, workdir, code, iso, answer, args.smp, args.plain_firmware)
    version, _ = lab.qemu_info(qemu)
    say(f"run={args.run} host={os_name} accel={lab_boot.accel_arg(accel, args.accel_opts)} max={args.max}s interval={args.interval}s key_at={args.key_at}s smp={args.smp} low_priority={args.low_priority}")
    say(f"iso sha256={iso_before}")
    say(f"answer {answer.name} sha256={lab_boot.sha256(answer)}")
    say(f"code {code_rel} sha256={lab_boot.sha256(code)} vars template {vars_rel} sha256={lab_boot.sha256(vars_src)}")
    say(f"qemu {version}")
    say(f"observer qmp port={port}; operator qmp port={control_port} (127.0.0.1)")
    say("command: " + " ".join(cmd[1:]))
    start = time.time()
    say(f"started {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(start))}")
    with open(workdir / "qemu-output.txt", "w", encoding="utf-8") as qout:
        flags = subprocess.BELOW_NORMAL_PRIORITY_CLASS if args.low_priority and os.name == "nt" else 0
        proc = subprocess.Popen(cmd, stdout=qout, stderr=subprocess.STDOUT, creationflags=flags)
    obs = None
    try:
        if not lab_boot.wait_listening(port, proc):
            say("QMP did not come up")
        else:
            obs = subprocess.Popen(
                [sys.executable, str(lab.REPO / "scripts" / "qmp_observe.py"), "--tcp", f"127.0.0.1:{port}",
                 "--output", str(workdir / "captures"), "--duration", str(args.max),
                 "--interval", str(args.interval), "--send-key-at", str(args.key_at), "--key", "ret"]
                + (["--send-key-times", args.key_times] if args.key_times else []),
                stdout=open(workdir / "observer.txt", "w"), stderr=subprocess.STDOUT)
        disk = workdir / "windows.qcow2"
        with open(workdir / "progress.tsv", "w", encoding="utf-8", newline="\n") as prog:
            while proc.poll() is None and time.time() - start < args.max + 900:
                prog.write(f"{round(time.time() - start)}\t{disk.stat().st_size}\t"
                           f"{time.strftime('%H:%M:%SZ', time.gmtime())}\n")
                prog.flush()
                time.sleep(60)
    finally:
        if proc.poll() is None:
            say("window over; QEMU is still running, stopping it")
            lab_boot.qmp_quit(control_port)
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
        if obs is not None:
            try:
                obs.wait(timeout=30)
            except subprocess.TimeoutExpired:
                obs.kill()
    say(f"qemu rc={proc.returncode} ended after {round(time.time() - start)} s (wall clock)")
    say(f"ended {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}")
    iso_after = lab_boot.sha256(iso)
    say(f"iso sha256 after={iso_after} {'unchanged' if iso_after == iso_before else 'CHANGED'}")
    say(f"vars after sha256={lab_boot.sha256(workdir / 'vars.fd')}")
    disk = workdir / "windows.qcow2"
    say(f"windows.qcow2 bytes={disk.stat().st_size} sha256={lab_boot.sha256(disk)}")
    captures = sorted((workdir / "captures").glob("screen-*.ppm"))
    say(f"screenshots: {len(captures)} (hashes in captures-sha256.txt)")
    with open(workdir / "captures-sha256.txt", "w", encoding="utf-8", newline="\n") as f:
        for ppm in captures:
            f.write(f"{lab_boot.sha256(ppm)}  {ppm.name}  {time.strftime('%H:%M:%SZ', time.gmtime(ppm.stat().st_mtime))}\n")
    out.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
