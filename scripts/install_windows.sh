#!/bin/bash
# Unattended Windows install run (PROCESS W2, D-0003). The A-29 configuration is kept unchanged:
#   q35 with SMM, 4096 MiB, 2 vCPUs, -cpu Haswell, TCG, no network
#   Microsoft-keyed OVMF with Secure Boot, a fresh variable copy, software TPM 2.0 (swtpm)
#   the Windows ISO read-only on the first optical drive, -boot order=d, one QMP `ret` at 5 s
# Added: the answer disc (second optical drive) and a new 64 GiB qcow2 disk (AHCI port 2).
# QMP observation: a screenshot every INTERVAL seconds for at most MAX seconds. A second QMP socket
# (control.sock) lets the operator press the ACPI power button: when the preregistered stop rule is
# met, send {"execute":"system_powerdown"} there. Disk-size progress goes to progress.tsv every minute.
#
# Usage: scripts/install_windows.sh WORKDIR ISO ISO_SHA256 ANSWER_ISO MAX_SECONDS
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
USAGE="usage: install_windows.sh WORKDIR ISO ISO_SHA256 ANSWER_ISO MAX_SECONDS"
W=${1:?$USAGE}; ISO=${2:?$USAGE}; ISO_SUM=${3:?$USAGE}; ANSWER=${4:?$USAGE}; MAX=${5:?$USAGE}
INTERVAL=${INTERVAL:-60}
CODE=/usr/share/OVMF/OVMF_CODE_4M.ms.fd
VARS_T=/usr/share/OVMF/OVMF_VARS_4M.ms.fd
sum() { sha256sum < "$1" | cut -c1-64; }

test ! -e "$W" || { echo "WORKDIR exists: $W"; exit 1; }
iso_before=$(sum "$ISO")
[ "$iso_before" = "$ISO_SUM" ] || { echo "ISO hash mismatch: $iso_before"; exit 1; }
mkdir -p "$W/tpm" "$W/captures"
cp "$VARS_T" "$W/vars.fd"
qemu-img create -q -f qcow2 "$W/windows.qcow2" 64G || exit 1
echo "started $(date -u +%FT%TZ) workdir=$W max=${MAX}s interval=${INTERVAL}s"
echo "iso $ISO sha256=$iso_before"
echo "answer $ANSWER sha256=$(sum "$ANSWER")"
echo "code $CODE sha256=$(sum "$CODE") vars template sha256=$(sum "$VARS_T")"
qemu-system-x86_64 --version | head -1; swtpm --version | head -1

swtpm socket --tpmstate dir="$W/tpm" --ctrl type=unixio,path="$W/swtpm-sock" --tpm2 \
  --log level=20,file="$W/swtpm.log" --pid file="$W/swtpm.pid" --daemon || exit 1
start=$(date +%s)
timeout $((MAX + 900)) qemu-system-x86_64 -machine q35,smm=on -m 4096 -smp 2 -cpu Haswell \
  -display none -monitor none -net none \
  -qmp unix:"$W/qmp.sock",server=on,wait=off -qmp unix:"$W/control.sock",server=on,wait=off \
  -serial file:"$W/serial.log" -global driver=cfi.pflash01,property=secure,value=on \
  -drive if=pflash,format=raw,readonly=on,file="$CODE" \
  -drive if=pflash,format=raw,file="$W/vars.fd" \
  -chardev socket,id=chrtpm,path="$W/swtpm-sock" -tpmdev emulator,id=tpm0,chardev=chrtpm \
  -device tpm-tis,tpmdev=tpm0 \
  -drive file="$ISO",media=cdrom,format=raw,readonly=on \
  -drive file="$ANSWER",media=cdrom,format=raw,readonly=on \
  -drive file="$W/windows.qcow2",format=qcow2,if=ide,index=2 \
  -boot order=d > "$W/qemu-output.txt" 2>&1 &
qpid=$!
trap 'kill "$qpid" 2>/dev/null; kill "$(cat "$W/swtpm.pid" 2>/dev/null)" 2>/dev/null' EXIT
( while kill -0 "$qpid" 2>/dev/null; do
    printf '%s\t%s\n' $(( $(date +%s) - start )) "$(stat -c %s "$W/windows.qcow2")" >> "$W/progress.tsv"
    sleep 60
  done ) &
for _ in $(seq 1 100); do [ -S "$W/qmp.sock" ] && break; sleep 0.1; done
python3 "$REPO/scripts/qmp_observe.py" --socket "$W/qmp.sock" --output "$W/captures" \
  --duration "$MAX" --interval "$INTERVAL" --send-key-at 5 --key ret > "$W/observer.txt" 2>&1
echo "observer rc=$? after $(( $(date +%s) - start )) s"
# The window is over (or QEMU exited): ask for an orderly shutdown, then wait up to 15 minutes.
if kill -0 "$qpid" 2>/dev/null; then
  python3 - "$W/control.sock" <<'EOF'
import json, socket, sys
s = socket.socket(socket.AF_UNIX); s.connect(sys.argv[1]); f = s.makefile("rwb", buffering=0)
f.readline(); f.write(b'{"execute":"qmp_capabilities"}\n'); f.readline()
f.write(b'{"execute":"system_powerdown"}\n'); print("system_powerdown:", f.readline().decode().strip())
EOF
fi
wait "$qpid"; qrc=$?
trap - EXIT
kill "$(cat "$W/swtpm.pid" 2>/dev/null)" 2>/dev/null
echo "qemu rc=$qrc ended after $(( $(date +%s) - start )) s; output: $(tr '\n' ' ' < "$W/qemu-output.txt")"
echo "ended $(date -u +%FT%TZ)"
echo "iso sha256 after=$(sum "$ISO")"
echo "vars sha256=$(sum "$W/vars.fd") serial sha256=$(sum "$W/serial.log") qmp sha256=$(sum "$W/captures/qmp.jsonl")"
echo "windows.qcow2 bytes=$(stat -c %s "$W/windows.qcow2") sha256=$(sum "$W/windows.qcow2")"
(cd "$W/captures" && sha256sum screen-*.ppm > ../captures-sha256.txt)
echo "screenshots: $(wc -l < "$W/captures-sha256.txt") (hashes in captures-sha256.txt)"
