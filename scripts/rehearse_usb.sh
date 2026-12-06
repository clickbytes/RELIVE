#!/bin/bash
# Rehearse the RELIVE I-0004 USB stick in QEMU/OVMF before it is written (H2).
# Stages the files, writes them into a GPT disk image with the stick's layout
# (one 4 GiB FAT32 "RELIVE" partition, Basic Data), boots it, then reads the logs back.
#
# Usage: scripts/rehearse_usb.sh WORKDIR usb|sata [plain|secboot [PROFILE]]
#   usb : boot 1 runs H4 and H5; boot 2 must run only the H4 repeat (MODE-DEBIAN gone)
#   sata: the same tagged disk on AHCI; the Linux side must find no USB stick and write nothing
#   plain  : OVMF_CODE_4M.fd (no Secure Boot support)
#   secboot: OVMF_CODE_4M.secboot.fd with an empty variable store (Secure Boot off)
#   PROFILE: a RELIVE machine profile (D-0005); its SMBIOS values become QEMU -smbios options
# Needs qemu-system-x86_64, OVMF in /usr/share/OVMF, sgdisk, mkfs.fat and mtools.
# FAT_TOOLS_ROOT may name a directory holding usr/sbin/mkfs.fat and usr/bin/mcopy
# (for example packages unpacked with dpkg -x, without installing them).
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd)
T=${1:?usage: rehearse_usb.sh WORKDIR usb|sata [plain|secboot]}
BUS=${2:?usage: rehearse_usb.sh WORKDIR usb|sata [plain|secboot]}
FW=${3:-plain}
PROFILE=${4:-}
if [ -n "${FAT_TOOLS_ROOT:-}" ]; then PATH=$FAT_TOOLS_ROOT/usr/sbin:$FAT_TOOLS_ROOT/usr/bin:$PATH; fi
export PATH MTOOLS_SKIP_CHECK=1

test ! -e "$T" || { echo "WORKDIR exists: $T"; exit 1; }
PROFILE_ARGS=()
if [ -n "$PROFILE" ]; then
  ARGS_TEXT=$(python3 "$REPO/scripts/machine_profile.py" qemu-args "$PROFILE") || { echo "invalid profile: $PROFILE"; exit 1; }
  [ -n "$ARGS_TEXT" ] && mapfile -t PROFILE_ARGS <<< "$ARGS_TEXT"
fi
mkdir -p "$T"
sh "$REPO/scripts/stage_usb.sh" "$T/stage" > "$T/stage-sums.txt" || { echo "stage failed"; exit 1; }

IMG=$T/stick.img
truncate -s 4300M "$IMG"
sgdisk -o -n 1:2048:+4G -t 1:0700 -c 1:RELIVE "$IMG" >/dev/null
mkfs.fat -F 32 -n RELIVE --offset 2048 "$IMG" $((4 * 1024 * 1024)) >/dev/null 2>&1
mcopy -i "$IMG@@1M" -s -Q "$T/stage/"* ::/

case $FW in
  plain)   CODE=/usr/share/OVMF/OVMF_CODE_4M.fd; MACHINE="-machine q35" ;;
  secboot) CODE=/usr/share/OVMF/OVMF_CODE_4M.secboot.fd
           MACHINE="-machine q35,smm=on -global driver=cfi.pflash01,property=secure,value=on" ;;
  *) echo "unknown firmware variant: $FW"; exit 1 ;;
esac
cp /usr/share/OVMF/OVMF_VARS_4M.fd "$T/vars.fd"
case $BUS in
  usb)  DEV="-device qemu-xhci,id=xhci -device usb-storage,bus=xhci.0,drive=stick,removable=on" ;;
  sata) DEV="-device ide-hd,bus=ide.0,drive=stick" ;;
  *) echo "unknown bus: $BUS"; exit 1 ;;
esac

echo "rehearsal workdir=$T bus=$BUS firmware=$FW code=$CODE profile=${PROFILE:-none}"
for arg in "${PROFILE_ARGS[@]}"; do echo "profile arg: $arg"; done
qemu-system-x86_64 --version | head -1
boot() {
  start=$(date +%s)
  # -no-reboot turns the Linux side's reboot into a QEMU exit.
  # shellcheck disable=SC2086
  timeout "$2" qemu-system-x86_64 $MACHINE -m 2048 -cpu Haswell -display none -monitor none \
    -net none -no-reboot -serial file:"$T/serial-$1.log" \
    -drive if=pflash,format=raw,readonly=on,file="$CODE" \
    -drive if=pflash,format=raw,file="$T/vars.fd" \
    -drive if=none,id=stick,format=raw,file="$IMG" $DEV "${PROFILE_ARGS[@]}" 2>&1 | grep -v "TCG doesn't support" > "$T/qemu-stderr-$1.txt"
  echo "--- boot $1: qemu ended after $(( $(date +%s) - start )) s $(cat "$T/qemu-stderr-$1.txt")"
  tr -d '\033' < "$T/serial-$1.log" | grep -a -E "RELIVE|EFI stub|starting Boot" | cut -c1-110
}
boot 1 240
[ "$BUS" = usb ] && boot 2 60

echo "--- files in \\relive and \\relive\\logs:"
mdir -i "$IMG@@1M" -b ::/relive ::/relive/logs | sort
for f in h4-inventory.txt h4-inventory-repeat.txt h5-linux.txt; do
  echo "=== $f"; mtype -i "$IMG@@1M" ::/relive/logs/$f 2>&1 | tr -d '\r' | grep -v "^PCI index"
done
echo "=== decoded variables (attributes, then value)"
mtype -i "$IMG@@1M" ::/relive/logs/h5-linux.txt 2>/dev/null | tr -d '\r' |
  sed -n 's/^var \([A-Za-z]*\) base64=\(.*\)$/\1 \2/p' |
  while read -r name b64; do echo "$name: $(printf %s "$b64" | base64 -d | od -An -tx1 | tr -s ' ')"; done
echo "=== sha256 of logs (absent file: hash of empty input)"
for f in h4-inventory.txt h4-inventory-repeat.txt h5-linux.txt; do
  mtype -i "$IMG@@1M" ::/relive/logs/$f 2>/dev/null | sha256sum | sed "s/-\$/$f/"
done
