#!/bin/bash
# Build the RELIVE W4 inventory disk (PROCESS W4, VM only) from the L2 disk: a copy of the L2 image
# (UEFI Shell, ReliveInventory.efi, tag) with uefi/w4/startup.nsh in place of the L2 script, so that
# the shell starts the installed Windows Boot Manager instead of GRUB. Nothing else changes.
# Usage: scripts/make_w4_disk.sh L2_IMAGE OUT_IMAGE   (OUT_IMAGE must not exist)
# Environment: FAT_TOOLS_ROOT as in make_l2_disk.sh (mtools).
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
L2=${1:?usage: make_w4_disk.sh L2_IMAGE OUT_IMAGE}
IMG=${2:?usage: make_w4_disk.sh L2_IMAGE OUT_IMAGE}
if [ -n "${FAT_TOOLS_ROOT:-}" ]; then PATH=$FAT_TOOLS_ROOT/usr/sbin:$FAT_TOOLS_ROOT/usr/bin:$PATH; fi
export PATH MTOOLS_SKIP_CHECK=1
test -f "$L2"
test ! -e "$IMG" || { echo "exists: $IMG"; exit 1; }
echo "l2 image sha256=$(sha256sum < "$L2" | cut -c1-64)"
cp "$L2" "$IMG"
mcopy -o -i "$IMG@@1M" "$REPO/uefi/w4/startup.nsh" ::/startup.nsh
mcopy -o -i "$IMG@@1M" "$REPO/uefi/w4/startup.nsh" ::/EFI/BOOT/startup.nsh
for f in /startup.nsh /EFI/BOOT/startup.nsh /EFI/BOOT/BOOTX64.EFI /relive/ReliveInventory.efi /relive/RELIVE-L2.TAG; do
  echo "$(mtype -i "$IMG@@1M" "::$f" | sha256sum | cut -c1-64)  $f"
done
echo "image sha256=$(sha256sum < "$IMG" | cut -c1-64)"
