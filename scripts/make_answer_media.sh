#!/bin/bash
# Build the answer disc for the unattended Windows install (PROCESS W1.b, W2).
# Renders windows/Autounattend.template.xml with a password generated here and writes:
#   OUTDIR/password.txt          the generated password (mode 600, outside Git, never printed)
#   OUTDIR/answer/Autounattend.xml
#   OUTDIR/answer.iso            ISO 9660 + Joliet, volume RELIVE_ANSWER: read-only removable
#                                media for Windows Setup's implicit answer-file search (S-0014)
# Usage: scripts/make_answer_media.sh OUTDIR
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
O=${1:?usage: make_answer_media.sh OUTDIR}
T=$REPO/windows/Autounattend.template.xml
test ! -e "$O" || { echo "OUTDIR exists: $O"; exit 1; }
umask 077
mkdir -p "$O/answer"
python3 -c 'import secrets, string; a = string.ascii_letters + string.digits; print("Rl-" + "".join(secrets.choice(a) for _ in range(20)))' > "$O/password.txt"
python3 - "$T" "$O/answer/Autounattend.xml" "$O/password.txt" <<'EOF'
import sys
import xml.dom.minidom
template = open(sys.argv[1], encoding="utf-8").read()
assert template.count("@@PASSWORD@@") == 1, "template must contain the placeholder exactly once"
password = open(sys.argv[3], encoding="ascii").read().strip()
rendered = template.replace("@@PASSWORD@@", password)
xml.dom.minidom.parseString(rendered.encode("utf-8"))  # well-formed, or raise
with open(sys.argv[2], "w", encoding="utf-8", newline="\r\n") as out:
    out.write(rendered)
EOF
xorriso -as mkisofs -quiet -o "$O/answer.iso" -V RELIVE_ANSWER -J -r "$O/answer"
echo "template sha256=$(sha256sum < "$T" | cut -c1-64)"
echo "answer.iso sha256=$(sha256sum < "$O/answer.iso" | cut -c1-64) (covers the generated password; the password is not printed)"
