#!/usr/bin/env python3
"""Build the answer disc for the unattended Windows install on any host (PROCESS W2, D-0006).

The cross-platform successor of scripts/make_answer_media.sh: the same template, the same
generated-password rule and the same disc layout (ISO 9660 + Joliet, volume RELIVE_ANSWER,
Autounattend.xml in the root), written by scripts/iso9660.py instead of xorriso.

    python scripts/make_answer_media.py OUTDIR [--skip-hardware-check]

Writes OUTDIR/password.txt (outside Git, never printed), OUTDIR/answer/Autounattend.xml and
OUTDIR/answer.iso. --skip-hardware-check adds two windowsPE RunSynchronous commands that set
Setup's LabConfig values BypassTPMCheck and BypassSecureBootCheck: a recorded deviation for
platforms without a TPM or Secure Boot (D-0006 item 6; source record S-0017).
"""
import argparse
import hashlib
import os
import secrets
import string
import sys
import xml.dom.minidom
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import iso9660  # noqa: E402

REPO = Path(__file__).resolve().parent.parent
TEMPLATE = REPO / "windows" / "Autounattend.template.xml"
ANCHOR = "      <UserData>\n"
LABCONFIG = """      <!-- D-0006 item 6, recorded deviation: skip Setup's TPM and Secure Boot checks on a platform
           that has neither (WHPX cannot run the SMM firmware; QEMU 11.1 has no TPM). S-0017. -->
      <RunSynchronous>
        <RunSynchronousCommand wcm:action="add">
          <Order>1</Order>
          <Path>reg add HKLM\\SYSTEM\\Setup\\LabConfig /v BypassTPMCheck /t REG_DWORD /d 1 /f</Path>
        </RunSynchronousCommand>
        <RunSynchronousCommand wcm:action="add">
          <Order>2</Order>
          <Path>reg add HKLM\\SYSTEM\\Setup\\LabConfig /v BypassSecureBootCheck /t REG_DWORD /d 1 /f</Path>
        </RunSynchronousCommand>
      </RunSynchronous>
"""


def render(template, password, skip_hardware_check=False):
    if template.count("@@PASSWORD@@") != 1:
        raise ValueError("template must contain the password placeholder exactly once")
    text = template.replace("\r\n", "\n")
    if skip_hardware_check:
        if text.count(ANCHOR) != 1:
            raise ValueError("template must contain the UserData anchor exactly once")
        text = text.replace(ANCHOR, LABCONFIG + ANCHOR)
    text = text.replace("@@PASSWORD@@", password)
    xml.dom.minidom.parseString(text.encode("utf-8"))  # well-formed, or raise
    return text


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("outdir")
    ap.add_argument("--skip-hardware-check", action="store_true")
    args = ap.parse_args(argv)
    out = Path(args.outdir)
    if out.exists():
        raise SystemExit(f"OUTDIR exists: {out}")
    (out / "answer").mkdir(parents=True)
    alphabet = string.ascii_letters + string.digits
    password = "Rl-" + "".join(secrets.choice(alphabet) for _ in range(20))
    pw = out / "password.txt"
    pw.write_text(password + "\n", encoding="ascii")
    if os.name != "nt":
        os.chmod(pw, 0o600)
    template = TEMPLATE.read_text(encoding="utf-8")
    text = render(template, password, args.skip_hardware_check)
    answer = out / "answer" / "Autounattend.xml"
    with open(answer, "w", encoding="utf-8", newline="\r\n") as f:
        f.write(text)
    iso9660.write(out / "answer.iso", "RELIVE_ANSWER", [answer])
    digest = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()
    print(f"template sha256={digest(TEMPLATE)} skip_hardware_check={'yes' if args.skip_hardware_check else 'no'}")
    print(f"answer.iso sha256={digest(out / 'answer.iso')} (covers the generated password; the password is not printed)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
