#!/bin/bash
# Build one RelivePkg UEFI module (default: the read-only inventory) at the pinned EDK II revision.
# Usage: scripts/build_inventory.sh [MODULE] [DEBUG|RELEASE]
#   MODULE defaults to ReliveInventory; EDK2 defaults to $HOME/relive-tools/edk2 and must contain
#   RelivePkg -> this repo's uefi/. Output: Build/RelivePkg/<TARGET>_GCC5/X64/<MODULE>.efi
set -eu
MODULE=${1:-ReliveInventory}
TARGET=${2:-DEBUG}
EDK2=${EDK2:-$HOME/relive-tools/edk2}
PINNED=0f3867fa6ef0553e26c42f7d71ff6bdb98429742
cd "$EDK2"
REV=$(git -c safe.directory='*' rev-parse HEAD)
[ "$REV" = "$PINNED" ] || { echo "EDK II is at $REV, expected $PINNED"; exit 1; }
[ -f "RelivePkg/$MODULE.inf" ] || { echo "RelivePkg/$MODULE.inf not found in $EDK2"; exit 1; }
export WORKSPACE=$EDK2
# edksetup.sh is not written for errexit or nounset and reads the caller's positional parameters.
edk_setup() { . ./edksetup.sh > /dev/null; }
set +eu; edk_setup; set -eu
command -v build > /dev/null || { echo "EDK II build tool not found after edksetup.sh"; exit 1; }
LOG=Build/RelivePkg-$MODULE-$TARGET.log
mkdir -p Build
build -p RelivePkg/RelivePkg.dsc -m "RelivePkg/$MODULE.inf" -a X64 -t GCC5 -b "$TARGET" > "$LOG" 2>&1 || { tail -20 "$LOG"; exit 1; }
grep -i -E "warning" "$LOG" | sort -u || true
OUT=Build/RelivePkg/${TARGET}_GCC5/X64/$MODULE.efi
ls -la "$OUT"
sha256sum "$OUT" "RelivePkg/$MODULE.c" "RelivePkg/$MODULE.inf"
