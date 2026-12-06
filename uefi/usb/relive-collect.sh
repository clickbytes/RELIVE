#!/bin/sh
# RELIVE I-0004 H5 read-only collection under D-0004.
# Reads firmware tables through sysfs. Writes only to the RELIVE partition of a
# USB-attached stick that carries \relive\RELIVE.TAG, then reboots.
# Whitelist only: no serial numbers, UUIDs, MAC addresses or asset tags are read.

OUT=/tmp/relive-h5.txt

for m in xhci_pci xhci_hcd usb_storage uas nls_cp437 nls_ascii fat vfat efivarfs; do
  modprobe "$m" 2>/dev/null
done

# Accept a partition only if it sits on a USB-attached disk and carries the tag file.
is_usb_part() {
  case "$(readlink -f "/sys/class/block/$(basename "$1")" 2>/dev/null)" in
    */usb*) return 0 ;;
  esac
  return 1
}

has_tag() {
  mkdir -p /mnt/probe
  if mount -t vfat -o ro "$1" /mnt/probe 2>/dev/null; then
    if [ -f /mnt/probe/relive/RELIVE.TAG ]; then
      umount /mnt/probe
      return 0
    fi
    umount /mnt/probe
  fi
  return 1
}

dev=""
n=0
while [ "$n" -lt 30 ] && [ -z "$dev" ]; do
  cands=""
  [ -e /dev/disk/by-label/RELIVE ] && cands="$(readlink -f /dev/disk/by-label/RELIVE)"
  for p in /sys/class/block/sd*[0-9]; do
    [ -e "$p" ] && cands="$cands /dev/$(basename "$p")"
  done
  for c in $cands; do
    if is_usb_part "$c" && has_tag "$c"; then
      dev="$c"
      break
    fi
  done
  [ -z "$dev" ] && sleep 1
  n=$((n + 1))
done

{
  echo "RELIVE-H5 version=1"
  echo "kernel=$(uname -r)"
  echo "rtc_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "stick=${dev:-not-found}"
  echo "efi_fw_platform_size=$(cat /sys/firmware/efi/fw_platform_size 2>/dev/null)"
  E=/sys/firmware/efi/esrt
  echo "esrt_fw_resource_count=$(cat $E/fw_resource_count 2>/dev/null)"
  echo "esrt_fw_resource_count_max=$(cat $E/fw_resource_count_max 2>/dev/null)"
  echo "esrt_fw_resource_version=$(cat $E/fw_resource_version 2>/dev/null)"
  for e in $E/entries/entry*; do
    [ -d "$e" ] || continue
    line="esrt $(basename "$e")"
    for f in fw_class fw_type fw_version lowest_supported_fw_version capsule_flags last_attempt_version last_attempt_status; do
      line="$line $f=$(cat "$e/$f" 2>/dev/null)"
    done
    echo "$line"
  done
  for f in bios_vendor bios_version bios_date bios_release board_vendor board_name board_version sys_vendor product_name product_version product_family chassis_type; do
    echo "dmi $f=$(cat /sys/class/dmi/id/$f 2>/dev/null)"
  done
  EV=/sys/firmware/efi/efivars
  grep -q " $EV efivarfs " /proc/mounts || mount -t efivarfs -o ro none "$EV" 2>/dev/null
  if grep -q " $EV efivarfs " /proc/mounts; then echo "efivarfs=mounted"; else echo "efivarfs=not-mounted"; fi
  # Global-variable GUID only; Boot#### contents (device paths) are not read.
  # The installer busybox has no od or hexdump; base64 keeps the bytes exactly
  # (4 attribute bytes, then the value).
  G=8be4df61-93ca-11d2-aa0d-00e098032b8c
  for v in SecureBoot BootCurrent BootOrder BootNext; do
    if [ -e "$EV/$v-$G" ]; then
      echo "var $v base64=$(base64 < "$EV/$v-$G" 2>/dev/null | tr -d '\n')"
    else
      echo "var $v absent"
    fi
  done
} > "$OUT" 2>&1

if [ -n "$dev" ]; then
  mkdir -p /mnt/relive
  if mount -t vfat -o rw "$dev" /mnt/relive; then
    mkdir -p /mnt/relive/relive/logs
    cp "$OUT" /mnt/relive/relive/logs/h5-linux.txt
    rm -f /mnt/relive/relive/MODE-DEBIAN
    sync
    umount /mnt/relive
  fi
fi

sync
sleep 3
reboot -f
