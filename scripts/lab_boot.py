#!/usr/bin/env python3
"""Boot a recorded VM disk on the native lab platform (D-0006, PROCESS N2).

A cross-platform port of scripts/boot_disk.sh. The lab profile (lab/lab.json) gives the QEMU
binaries, the accelerator order and the lab volume. --base, --vars, --code and the "{lab}"
placeholder in extra QEMU arguments refer to paths inside that volume; "{media}" stands for
the host's media directory from the profile.

- The recorded base disk is never written. QEMU boots a fresh qcow2 overlay over it, and the
  base hash is checked before and after the run. The base and the vars template get the
  read-only attribute before the run (W3.0), and the overlay's backing file is checked against
  the base, so a wrong or missing backing file stops the run before QEMU starts.
- The firmware variables are a fresh copy of --vars; --vars-sha256 pins the template.
- QEMU has no network device.
- QMP goes over TCP on 127.0.0.1, and scripts/qmp_observe.py records status and a screenshot
  every --interval seconds. No key input is sent, unless --send-key-at is given.
- At the end of the window, QEMU is asked to quit over QMP and is killed if it does not.

    python scripts/lab_boot.py RUN --base REL --base-sha256 HEX --vars REL --code REL --duration S
        [--interval 15] [--machine q35] [--mem 2048] [--cpu MODEL] [--disk-if virtio]
        [--disk-bootindex N] [--accel auto|whpx|kvm|tcg] [--accel-opts K=V,...] [--smp N]
        [--vars-sha256 HEX] [--send-key-at S [--key QCODE]] [--probe-registers-from S] [--key-times 2,3,4]

--accel-opts appends accelerator properties, for example `kernel-irqchip=on` for WHPX, which in
QEMU 11.1 reads kernel-irqchip from the accelerator and not from -machine (see the WHPX review in
I-0002). --probe-registers-from asks the observer for read-only HMP `info registers -a` at each
sample from that second on.
        [-- extra QEMU args with {lab} and {media}]

The work directory is <lab>/runs/RUN and must not exist yet. Refuses to run inside WSL
(D-0006 item 1).
"""
import argparse
import hashlib
import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lab  # noqa: E402

REPO = lab.REPO


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 22), b""):
            h.update(block)
    return h.hexdigest()


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def posix(path):
    return Path(path).as_posix()


def disk_args(disk_if, overlay, bootindex=None):
    """QEMU arguments for the overlay disk, as boot_disk.sh builds them."""
    if bootindex is not None:
        devices = {"virtio": "virtio-blk-pci,drive=osdisk", "ide": "ide-hd,drive=osdisk,bus=ide.0"}
        if disk_if not in devices:
            raise ValueError("--disk-bootindex needs --disk-if virtio or ide")
        return ["-drive", f"if=none,id=osdisk,format=qcow2,file={posix(overlay)}",
                "-device", f"{devices[disk_if]},bootindex={bootindex}"]
    return ["-drive", f"if={disk_if},format=qcow2,file={posix(overlay)}"]


def accel_arg(accel, opts=None):
    """The -accel value: the accelerator name, then any comma-separated properties."""
    return f"{accel},{opts}" if opts else accel


def smp_args(n):
    """-smp N for n virtual processors; nothing for None, which leaves QEMU's default of one."""
    return [] if n is None else ["-smp", str(n)]


def protect_readonly(*paths):
    """Clear the write permission of recorded inputs (on Windows, set the read-only attribute)."""
    for path in paths:
        os.chmod(path, 0o444)


def image_info(qemu_img, path):
    """qemu-img info of an image, as a dict."""
    out = subprocess.run([qemu_img, "info", "--output=json", posix(path)], check=True,
                         capture_output=True, text=True).stdout
    return json.loads(out)


def backing_ok(info, base):
    """True if the overlay described by info names base as its backing file."""
    backing = info.get("backing-filename")
    return bool(backing) and Path(backing).resolve() == Path(base).resolve()


def build_command(qemu, accel, machine, mem, port, workdir, code, cpu=None, disks=(), extra=()):
    cmd = [qemu, "-accel", accel, "-machine", machine, "-m", str(mem),
           "-display", "none", "-monitor", "none", "-net", "none",
           "-qmp", f"tcp:127.0.0.1:{port},server=on,wait=off",
           "-serial", f"file:{posix(Path(workdir) / 'serial.log')}",
           "-drive", f"if=pflash,format=raw,readonly=on,file={posix(code)}",
           "-drive", f"if=pflash,format=raw,file={posix(Path(workdir) / 'vars.fd')}"]
    if cpu:
        cmd += ["-cpu", cpu]
    return cmd + list(disks) + list(extra)


COLD_RESTART_ACTION = ["-action", "reboot=shutdown,shutdown=pause"]


def restart_wanted(reason):
    """True if a QMP SHUTDOWN reason stands for a reset (guest or host), which a cold restart replaces."""
    return bool(reason) and "reset" in reason


def run_ok(leg_rcs, base_unchanged):
    """A run passes only if every started leg's observer ended with 0 and the base disk is unchanged."""
    return bool(leg_rcs) and all(rc == 0 for rc in leg_rcs) and base_unchanged


def screenshot_label(ppm):
    """`screen-NN` for the first leg, `captures-K/screen-NN` for a cold-restart leg (one list for all legs)."""
    ppm = Path(ppm)
    return ppm.stem if ppm.parent.name == "captures" else f"{ppm.parent.name}/{ppm.stem}"


def with_serial(cmd, path):
    """Return a copy of a QEMU command with its -serial file replaced (one log per cold-restart leg, A-77)."""
    cmd = list(cmd)
    i = cmd.index("-serial")
    cmd[i + 1] = f"file:{posix(path)}"
    return cmd


def shutdown_reason(qmplog):
    """The reason of the last QMP SHUTDOWN event in an observer log, or None."""
    reason = None
    if Path(qmplog).exists():
        for line in Path(qmplog).read_text(encoding="utf-8", errors="replace").splitlines():
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if row.get("event") == "SHUTDOWN":
                reason = row.get("data", {}).get("reason")
    return reason


def expand(args, root, media):
    """Replace {lab} with the lab volume root and {media} with the host's media directory."""
    root = posix(root).rstrip("/")
    media = posix(os.path.expanduser(media)).rstrip("/")
    return [a.replace("{lab}", root).replace("{media}", media) for a in args]


def choose_accel(qemu, host, requested):
    if requested != "auto":
        return requested
    _, listed = lab.qemu_info(qemu)
    for accel in host["accelerators"]:
        if accel in listed and (accel == "tcg" or lab.probe_accel(qemu, accel)):
            return accel
    raise SystemExit("no usable accelerator")


def wait_listening(port, proc, seconds=30):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            return False
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=1) as s:
                s.recv(4096)  # the QMP greeting; closing frees the server for the observer
            return True
        except OSError:
            time.sleep(0.2)
    return False


def qmp_quit(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=5) as s:
            f = s.makefile("rwb", buffering=0)
            f.readline()
            for cmd in ({"execute": "qmp_capabilities"}, {"execute": "quit"}):
                f.write((json.dumps(cmd) + "\r\n").encode())
                f.readline()
        return True
    except OSError:
        return False


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    extra = []
    if "--" in argv:
        i = argv.index("--")
        argv, extra = argv[:i], argv[i + 1:]
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("run")
    ap.add_argument("--profile", default=str(lab.DEFAULT_PROFILE))
    ap.add_argument("--base", required=True)
    ap.add_argument("--base-sha256", required=True)
    ap.add_argument("--vars", required=True)
    ap.add_argument("--code", required=True)
    ap.add_argument("--duration", type=int, required=True)
    ap.add_argument("--interval", type=int, default=15)
    ap.add_argument("--machine", default="q35")
    ap.add_argument("--mem", type=int, default=2048)
    ap.add_argument("--cpu")
    ap.add_argument("--disk-if", default="virtio")
    ap.add_argument("--disk-bootindex", type=int)
    ap.add_argument("--accel", default="auto", choices=["auto"] + sorted(lab.ACCELERATORS))
    ap.add_argument("--accel-opts", help="accelerator properties, e.g. kernel-irqchip=on")
    ap.add_argument("--smp", type=int, help="virtual processors (default: QEMU's one)")
    ap.add_argument("--vars-sha256", help="expected SHA-256 of the vars template")
    ap.add_argument("--probe-registers-from", type=float)
    ap.add_argument("--key-times", help="extra comma-separated seconds for further presses of --key")
    ap.add_argument("--type-file", help="observer types the first line of this file (A-61)")
    ap.add_argument("--type-at", type=float)
    ap.add_argument("--key-sequence", help="observer sends key combinations, e.g. 110:meta_l+x,113:u (A-78)")
    ap.add_argument("--reset-at", type=float, help="observer sends QMP system_reset at this second (A-67)")
    ap.add_argument("--powerdown-at", type=float, help="observer sends the ACPI power button at this second (A-65)")
    ap.add_argument("--resume-on-pause", action="store_true",
                    help="observer sends QMP cont whenever the VM is paused (A-60 diagnostic)")
    ap.add_argument("--cold-restarts", type=int, default=0,
                    help="turn every reset into a shutdown that pauses QEMU (-action reboot=shutdown,shutdown=pause), "
                         "then start QEMU again on the same overlay and vars, at most this many times (A-77, A-79)")
    ap.add_argument("--send-key-at", type=float)
    ap.add_argument("--key", default="ret")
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
    base, vars_src, code = root / args.base, root / args.vars, root / args.code
    before = sha256(base)
    if before != args.base_sha256:
        raise SystemExit(f"base disk hash mismatch: {before}")
    vars_before = sha256(vars_src)
    if args.vars_sha256 and vars_before != args.vars_sha256:
        raise SystemExit(f"vars template hash mismatch: {vars_before}")
    protect_readonly(base, vars_src)
    qemu = os.path.expanduser(host["qemu"])
    qemu_img = os.path.expanduser(host["qemu_img"])
    accel = choose_accel(qemu, host, args.accel)

    workdir.mkdir(parents=True)
    out = open(workdir / "run-output.txt", "w", encoding="utf-8", newline="\n")

    def say(line):
        print(line, flush=True)
        out.write(line + "\n")
        out.flush()

    overlay = workdir / "overlay.qcow2"
    subprocess.run([qemu_img, "create", "-q", "-f", "qcow2", "-b", posix(base.resolve()),
                    "-F", "qcow2", posix(overlay)], check=True)
    info = image_info(qemu_img, overlay)
    say(f"overlay {overlay.name}: format={info.get('format')} backing={info.get('backing-filename')} "
        f"({'the base disk' if backing_ok(info, base) else 'NOT THE BASE DISK'})")
    if not backing_ok(info, base):
        out.close()
        return 1
    shutil.copyfile(vars_src, workdir / "vars.fd")
    port = cmd_port = free_port()
    cmd = build_command(qemu, accel_arg(accel, args.accel_opts), args.machine, args.mem, port, workdir, code, args.cpu,
                        disk_args(args.disk_if, overlay, args.disk_bootindex),
                        smp_args(args.smp) + expand(extra, root, host["media_dir"])
                        + (COLD_RESTART_ACTION if args.cold_restarts else []))
    version, _ = lab.qemu_info(qemu)
    say(f"run={args.run} host={os_name} accel={accel_arg(accel, args.accel_opts)} duration={args.duration}s interval={args.interval}s "
        f"machine={args.machine} mem={args.mem} cpu={args.cpu or 'default'} smp={args.smp or 'default'} disk_if={args.disk_if} "
        f"disk_bootindex={args.disk_bootindex if args.disk_bootindex is not None else 'none'}")
    say(f"lab volume {profile['lab_volume_label']} at {posix(root)}; workdir runs/{args.run}")
    say(f"base disk {args.base} sha256={before}, read-only attribute set (opened only as the overlay's backing file)")
    say(f"vars source {args.vars} sha256={vars_before}, read-only attribute set")
    say(f"firmware code {args.code} sha256={sha256(code)}")
    say(f"qemu {version}")
    say("command: " + " ".join(cmd[1:]))

    start = time.time()
    say(f"started {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(start))}")
    leg_rcs = []
    for leg in range(args.cold_restarts + 1):
        remaining = args.duration - (time.time() - start)
        if leg and remaining < args.interval:
            break
        sfx = f"-{leg}" if leg else ""
        leg_cmd = cmd if not leg else with_serial(cmd, workdir / f"serial{sfx}.log")
        if leg:
            port = free_port()
            leg_cmd = [a.replace(f"tcp:127.0.0.1:{cmd_port}", f"tcp:127.0.0.1:{port}") for a in leg_cmd]
            say(f"cold restart {leg}: QEMU started again on the same overlay and vars, {round(remaining)} s left")
        with open(workdir / f"qemu-output{sfx}.txt", "w", encoding="utf-8") as qout:
            proc = subprocess.Popen(leg_cmd, stdout=qout, stderr=subprocess.STDOUT)
        leg_start = time.time()
        obs_rc = None
        try:
            if not wait_listening(port, proc):
                say("QMP did not come up")
            else:
                obs = [sys.executable, str(REPO / "scripts" / "qmp_observe.py"), "--tcp", f"127.0.0.1:{port}",
                       "--output", str(workdir / f"captures{sfx}"),
                       "--duration", str(max(args.interval, int(args.duration - (time.time() - start)))),
                       "--interval", str(args.interval)]
                if args.cold_restarts:
                    obs += ["--stop-on-shutdown"]
                if not leg:
                    if args.send_key_at is not None:
                        obs += ["--send-key-at", str(args.send_key_at), "--key", args.key]
                    if args.key_times:
                        obs += ["--send-key-times", args.key_times, "--key", args.key]
                    if args.probe_registers_from is not None:
                        obs += ["--probe-registers-from", str(args.probe_registers_from)]
                    if args.resume_on_pause:
                        obs += ["--resume-on-pause"]
                    if args.powerdown_at is not None:
                        obs += ["--powerdown-at", str(args.powerdown_at)]
                    if args.reset_at is not None:
                        obs += ["--reset-at", str(args.reset_at)]
                    if args.key_sequence:
                        obs += ["--key-sequence", args.key_sequence]
                    if args.type_file:
                        obs += ["--type-file", args.type_file, "--type-at", str(args.type_at), "--key", args.key]
                with open(workdir / f"observer{sfx}.txt", "w", encoding="utf-8") as oout:
                    try:
                        obs_rc = subprocess.run(obs, stdout=oout, stderr=subprocess.STDOUT,
                                                timeout=args.duration + 120).returncode
                    except subprocess.TimeoutExpired:
                        obs_rc = "timeout"
        finally:
            quit_sent = proc.poll() is None and qmp_quit(port)
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
                quit_sent = f"{quit_sent}, then killed"
        leg_rcs.append(obs_rc)
        qtext = (workdir / f"qemu-output{sfx}.txt").read_text(encoding="utf-8", errors="replace")
        qtext = " ".join(line for line in qtext.splitlines() if line.strip())
        reason = shutdown_reason(workdir / f"captures{sfx}" / "qmp.jsonl")
        say(f"leg {leg}: observer rc={obs_rc}; qemu rc={proc.returncode} after {round(time.time() - leg_start)} s "
            f"(run {round(time.time() - start)} s); quit over QMP={quit_sent}; shutdown reason={reason}; "
            f"qemu output: {qtext}")
        if leg == 0:
            say(f"observer rc={obs_rc}; qemu rc={proc.returncode} after {round(time.time() - start)} s (wall clock); "
                f"quit over QMP={quit_sent}; qemu output: {qtext}")
        if not (args.cold_restarts and restart_wanted(reason)):
            break
    after = sha256(base)
    say(f"base disk sha256 after={after} {'unchanged' if after == before else 'CHANGED'}")
    say(f"vars after sha256={sha256(workdir / 'vars.fd')}")
    serial = workdir / "serial.log"
    qmplog = workdir / "captures" / "qmp.jsonl"
    say(f"serial sha256={sha256(serial) if serial.exists() else 'missing'} "
        f"qmp log sha256={sha256(qmplog) if qmplog.exists() else 'missing'}")
    say("--- screenshots (sample, PPM sha256, wall-clock file time); a PNG copy is written next to each")
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for ppm in sorted(workdir.glob("captures*/screen-*.ppm")):
        if Image is not None:
            Image.open(ppm).save(ppm.with_suffix(".png"))
        stamp = time.strftime("%H:%M:%SZ", time.gmtime(ppm.stat().st_mtime))
        say(f"{screenshot_label(ppm)} {sha256(ppm)} {stamp}")
    out.close()
    return 0 if run_ok(leg_rcs, after == before) else 1


if __name__ == "__main__":
    sys.exit(main())
