#!/bin/bash
# Ordinary boot of an installed VM disk, for the 0.2 boot evidence (PROCESS L1, L2, W3, W4).
# The recorded base disk is never written: QEMU boots a fresh qcow2 overlay over it, and the
# base hash is checked before and after the run. The firmware variables are a fresh copy of
# VARS_SRC. scripts/qmp_observe.py records QMP status and a screenshot every INTERVAL seconds;
# no key input is sent. QEMU has no network device.
#
# Usage: scripts/boot_disk.sh WORKDIR BASE_QCOW2 BASE_SHA256 VARS_SRC DURATION [extra QEMU args...]
# Environment (defaults in brackets): CODE [/usr/share/OVMF/OVMF_CODE_4M.fd], MACHINE [q35],
#   MEM [2048], DISK_IF [virtio], INTERVAL [15], DISK_BOOTINDEX [none]. With DISK_BOOTINDEX the
#   overlay is attached as a virtio-blk-pci device with that bootindex (DISK_IF must be virtio), so
#   that an extra disk can be ordered before it; without it the command line is unchanged.
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
USAGE="usage: boot_disk.sh WORKDIR BASE_QCOW2 BASE_SHA256 VARS_SRC DURATION [extra QEMU args...]"
W=${1:?$USAGE}; BASE=${2:?$USAGE}; BASE_SUM=${3:?$USAGE}; VARS_SRC=${4:?$USAGE}; DUR=${5:?$USAGE}
shift 5
CODE=${CODE:-/usr/share/OVMF/OVMF_CODE_4M.fd}
MACHINE=${MACHINE:-q35}; MEM=${MEM:-2048}; DISK_IF=${DISK_IF:-virtio}; INTERVAL=${INTERVAL:-15}
if [ -n "${DISK_BOOTINDEX:-}" ]; then
  [ "$DISK_IF" = virtio ] || { echo "DISK_BOOTINDEX needs DISK_IF=virtio"; exit 1; }
  DISK_ARGS=(-drive if=none,id=osdisk,format=qcow2,file="$W/overlay.qcow2" -device virtio-blk-pci,drive=osdisk,bootindex="$DISK_BOOTINDEX")
else
  DISK_ARGS=(-drive if="$DISK_IF",format=qcow2,file="$W/overlay.qcow2")
fi

sum() { sha256sum < "$1" | cut -c1-64; }
test ! -e "$W" || { echo "WORKDIR exists: $W"; exit 1; }
before=$(sum "$BASE")
[ "$before" = "$BASE_SUM" ] || { echo "base disk hash mismatch: $before"; exit 1; }
mkdir -p "$W"
qemu-img create -q -f qcow2 -b "$(readlink -f "$BASE")" -F qcow2 "$W/overlay.qcow2" || exit 1
cp "$VARS_SRC" "$W/vars.fd"

echo "workdir=$W duration=${DUR}s interval=${INTERVAL}s machine=$MACHINE mem=$MEM disk_if=$DISK_IF disk_bootindex=${DISK_BOOTINDEX:-none} extra=[$*]"
echo "base disk $BASE sha256=$before (opened only as the overlay's backing file)"
echo "vars source $VARS_SRC sha256=$(sum "$VARS_SRC")"
echo "firmware code $CODE sha256=$(sum "$CODE")"
qemu-system-x86_64 --version | head -1
start=$(date +%s)
timeout $((DUR + 60)) qemu-system-x86_64 -machine "$MACHINE" -m "$MEM" -display none -monitor none -net none \
  -qmp unix:"$W/qmp.sock",server=on,wait=off -serial file:"$W/serial.log" \
  -drive if=pflash,format=raw,readonly=on,file="$CODE" \
  -drive if=pflash,format=raw,file="$W/vars.fd" \
  "${DISK_ARGS[@]}" "$@" > "$W/qemu-output.txt" 2>&1 &
qpid=$!
for _ in $(seq 1 100); do [ -S "$W/qmp.sock" ] && break; sleep 0.1; done
python3 "$REPO/scripts/qmp_observe.py" --socket "$W/qmp.sock" --output "$W/captures" \
  --duration "$DUR" --interval "$INTERVAL"
obs=$?
kill "$qpid" 2>/dev/null; wait "$qpid" 2>/dev/null
echo "observer rc=$obs; qemu stopped after $(( $(date +%s) - start )) s; qemu output: $(tr '\n' ' ' < "$W/qemu-output.txt" | sed 's/ *$//')"

after=$(sum "$BASE")
echo "base disk sha256 after=$after $([ "$after" = "$BASE_SUM" ] && echo unchanged || echo CHANGED)"
echo "vars after sha256=$(sum "$W/vars.fd")"
echo "serial sha256=$(sum "$W/serial.log") qmp log sha256=$(sum "$W/captures/qmp.jsonl")"
echo "--- screenshots (sample, PPM sha256); a PNG copy is written next to each"
python3 - "$W/captures" <<'EOF'
import hashlib
import sys
from pathlib import Path
from PIL import Image
for ppm in sorted(Path(sys.argv[1]).glob("screen-*.ppm")):
    Image.open(ppm).save(ppm.with_suffix(".png"))
    print(ppm.stem, hashlib.sha256(ppm.read_bytes()).hexdigest())
EOF
