#!/bin/sh
# Build the file tree for the RELIVE I-0004 USB stick (D-0004 read-only scope).
# Usage: scripts/stage_usb.sh STAGE_DIR   (STAGE_DIR must not exist)
# Inputs (override with environment variables):
#   RELIVE_TOOLS  default $HOME/relive-tools
#   SHELL_EFI     UEFI Shell built from the same EDK II revision as the RELIVE images
#   INVENTORY_EFI ReliveInventory.efi
#   DEBIAN_ISO    signature-verified Debian netinst ISO
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
STAGE=${1:?usage: stage_usb.sh STAGE_DIR}
TOOLS=${RELIVE_TOOLS:-$HOME/relive-tools}
SHELL_EFI=${SHELL_EFI:-$TOOLS/edk2/Build/Shell/RELEASE_GCC5/X64/ShellPkg/Application/Shell/Shell/OUTPUT/Shell.efi}
INVENTORY_EFI=${INVENTORY_EFI:-$TOOLS/edk2/Build/RelivePkg/DEBUG_GCC5/X64/ReliveInventory.efi}
DEBIAN_ISO=${DEBIAN_ISO:-$TOOLS/media/debian-13.8.0/debian-13.8.0-amd64-netinst.iso}

test ! -e "$STAGE"
for f in "$SHELL_EFI" "$INVENTORY_EFI" "$DEBIAN_ISO"; do test -f "$f"; done

mkdir -p "$STAGE/EFI/BOOT" "$STAGE/relive/logs" "$STAGE/debian"
cp "$SHELL_EFI" "$STAGE/EFI/BOOT/BOOTX64.EFI"
cp "$REPO/uefi/usb/startup.nsh" "$STAGE/EFI/BOOT/startup.nsh"
cp "$REPO/uefi/usb/startup.nsh" "$STAGE/startup.nsh"
cp "$REPO/uefi/usb/run.nsh" "$STAGE/relive/run.nsh"
cp "$INVENTORY_EFI" "$STAGE/relive/ReliveInventory.efi"
printf 'RELIVE I-0004 USB stick, D-0004 read-only scope\r\n' > "$STAGE/relive/RELIVE.TAG"
printf 'log folder\r\n' > "$STAGE/relive/logs/README.txt"
# Present: the first boot runs H4 and then H5. The Linux side deletes it after H5.
printf 'run H5 after H4 on the next boot\r\n' > "$STAGE/relive/MODE-DEBIAN"

xorriso -osirrox on -indev "$DEBIAN_ISO" \
  -extract /install.amd/vmlinuz "$STAGE/debian/vmlinuz.efi" \
  -extract /install.amd/initrd.gz "$STAGE/debian/initrd.gz" >/dev/null 2>&1
chmod u+w "$STAGE/debian/vmlinuz.efi" "$STAGE/debian/initrd.gz"
# Strip carriage returns: busybox sh and the preseed parser need LF line endings.
TMP=$(mktemp -d)
tr -d '\r' < "$REPO/uefi/usb/preseed.cfg" > "$TMP/preseed.cfg"
tr -d '\r' < "$REPO/uefi/usb/relive-collect.sh" > "$TMP/relive-collect.sh"
python3 "$REPO/scripts/make_newc_cpio.py" "$STAGE/debian/relive.cpio.gz" \
  "$TMP/preseed.cfg:preseed.cfg" \
  "$TMP/relive-collect.sh:relive-collect.sh:0755"
rm -rf "$TMP"

(cd "$STAGE" && find . -type f ! -name SHA256SUMS ! -path './relive/logs/*' | sort | xargs sha256sum > SHA256SUMS)
cat "$STAGE/SHA256SUMS"
