#!/bin/bash
# Build the RELIVE L2 inventory disk (PROCESS L2, VM only): a small GPT raw image with one FAT32
# partition holding the UEFI Shell as \EFI\BOOT\BOOTX64.EFI, uefi/l2/startup.nsh (in the root and
# next to the shell), \relive\ReliveInventory.efi and the tag file \relive\RELIVE-L2.TAG.
# It is attached read-only and ordered before the OS disk; see I-0002 (L2).
# Usage: scripts/make_l2_disk.sh OUT_IMAGE   (OUT_IMAGE must not exist)
# Environment: SHELL_EFI and INVENTORY_EFI as in stage_usb.sh; FAT_TOOLS_ROOT as in rehearse_usb.sh.
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
IMG=${1:?usage: make_l2_disk.sh OUT_IMAGE}
TOOLS=${TOOLS:-$HOME/relive-tools}
SHELL_EFI=${SHELL_EFI:-$TOOLS/edk2/Build/Shell/RELEASE_GCC5/X64/ShellPkg/Application/Shell/Shell/OUTPUT/Shell.efi}
INVENTORY_EFI=${INVENTORY_EFI:-$TOOLS/edk2/Build/RelivePkg/DEBUG_GCC5/X64/ReliveInventory.efi}
if [ -n "${FAT_TOOLS_ROOT:-}" ]; then PATH=$FAT_TOOLS_ROOT/usr/sbin:$FAT_TOOLS_ROOT/usr/bin:$PATH; fi
export PATH MTOOLS_SKIP_CHECK=1
test ! -e "$IMG" || { echo "exists: $IMG"; exit 1; }
for f in "$SHELL_EFI" "$INVENTORY_EFI" "$REPO/uefi/l2/startup.nsh"; do test -f "$f"; done
S=$(mktemp -d)
trap 'rm -rf "$S"' EXIT
mkdir -p "$S/EFI/BOOT" "$S/relive"
cp "$SHELL_EFI" "$S/EFI/BOOT/BOOTX64.EFI"
cp "$REPO/uefi/l2/startup.nsh" "$S/EFI/BOOT/startup.nsh"
cp "$REPO/uefi/l2/startup.nsh" "$S/startup.nsh"
cp "$INVENTORY_EFI" "$S/relive/ReliveInventory.efi"
printf 'RELIVE L2 inventory disk, VM only\r\n' > "$S/relive/RELIVE-L2.TAG"
truncate -s 72M "$IMG"
sgdisk -o -n 1:2048:+64M -t 1:0700 -c 1:RELIVE-L2 "$IMG" > /dev/null
mkfs.fat -F 32 -n RELIVE-L2 --offset 2048 "$IMG" $((64 * 1024)) > /dev/null 2>&1
mcopy -i "$IMG@@1M" -s -Q "$S/"* ::/
(cd "$S" && find . -type f | sort | xargs sha256sum)
echo "image sha256=$(sha256sum < "$IMG" | cut -c1-64) (not reproducible: FAT timestamps and the GPT GUIDs differ per build)"
