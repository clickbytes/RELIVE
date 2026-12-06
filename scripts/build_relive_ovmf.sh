#!/bin/bash
# Build the RELIVE OVMF image for emulated machines (D-0005, PROCESS E3).
# It is stock OvmfPkgX64 at the pinned EDK II revision plus one driver,
# RelivePkg/ReliveMachineDxe.inf, added to the DXE firmware volume. The platform files
# are generated from the pinned OvmfPkgX64.dsc/.fdf by fixed substitutions, which
# this script checks. Nothing in the EDK II tree is modified except the generated
# directory ReliveOvmf/ and the Build/ReliveOvmfX64 output.
#
# Usage: scripts/build_relive_ovmf.sh [DEBUG|RELEASE]
#   EDK2 defaults to $HOME/relive-tools/edk2 and must contain RelivePkg -> this repo's uefi/.
set -eu
TARGET=${1:-DEBUG}
EDK2=${EDK2:-$HOME/relive-tools/edk2}
PINNED=0f3867fa6ef0553e26c42f7d71ff6bdb98429742
cd "$EDK2"
REV=$(git -c safe.directory='*' rev-parse HEAD)
[ "$REV" = "$PINNED" ] || { echo "EDK II is at $REV, expected $PINNED"; exit 1; }
[ -f RelivePkg/ReliveMachineDxe.inf ] || { echo "RelivePkg/ReliveMachineDxe.inf not found in $EDK2"; exit 1; }

G=ReliveOvmf
rm -rf "$G"; mkdir "$G"
# The EDK II platform files use CRLF line endings; the substitutions keep them.
sed -e 's|^\(  PLATFORM_NAME *=\)[^\r]*|\1 ReliveOvmfX64|' \
    -e 's|^\(  OUTPUT_DIRECTORY *=\)[^\r]*|\1 Build/ReliveOvmfX64|' \
    -e 's|^\(  FLASH_DEFINITION *=\)[^\r]*|\1 ReliveOvmf/ReliveOvmfX64.fdf|' \
    OvmfPkg/OvmfPkgX64.dsc > "$G/ReliveOvmfX64.dsc"
printf '\r\n[Components]\r\n  RelivePkg/ReliveMachineDxe.inf\r\n' >> "$G/ReliveOvmfX64.dsc"
sed -e 's|^\(INF  OvmfPkg/SmbiosPlatformDxe/SmbiosPlatformDxe.inf\r\?\)$|\1\nINF  RelivePkg/ReliveMachineDxe.inf\r|' \
    OvmfPkg/OvmfPkgX64.fdf > "$G/ReliveOvmfX64.fdf"

# Each substitution must have happened exactly once.
check() { n=$(grep -c "$2" "$1"); [ "$n" = "$3" ] || { echo "generation check failed: '$2' x$n in $1"; exit 1; }; }
check "$G/ReliveOvmfX64.dsc" '^  PLATFORM_NAME *= ReliveOvmfX64.\?$' 1
check "$G/ReliveOvmfX64.dsc" '^  OUTPUT_DIRECTORY *= Build/ReliveOvmfX64.\?$' 1
check "$G/ReliveOvmfX64.dsc" '^  FLASH_DEFINITION *= ReliveOvmf/ReliveOvmfX64.fdf.\?$' 1
check "$G/ReliveOvmfX64.dsc" 'RelivePkg/ReliveMachineDxe.inf' 1
check "$G/ReliveOvmfX64.fdf" '^INF  RelivePkg/ReliveMachineDxe.inf' 1
diff <(grep -v ReliveMachineDxe "$G/ReliveOvmfX64.fdf") OvmfPkg/OvmfPkgX64.fdf > /dev/null || { echo "fdf differs beyond the added line"; exit 1; }

export WORKSPACE=$EDK2
# edksetup.sh is not written for errexit or nounset, and it reads the positional
# parameters of whoever sources it: source it inside a function with no arguments.
edk_setup() { . ./edksetup.sh > /dev/null; }
set +eu; edk_setup; set -eu
command -v build > /dev/null || { echo "EDK II build tool not found after edksetup.sh"; exit 1; }
build -p "$G/ReliveOvmfX64.dsc" -a X64 -t GCC5 -b "$TARGET" -n "$(nproc)" > "$G/build.log" 2>&1 || { tail -20 "$G/build.log"; exit 1; }
FV=Build/ReliveOvmfX64/${TARGET}_GCC5/FV
ls -la "$FV"/OVMF_CODE.fd "$FV"/OVMF_VARS.fd
sha256sum "$FV"/OVMF_CODE.fd "$FV"/OVMF_VARS.fd "$G/ReliveOvmfX64.dsc" "$G/ReliveOvmfX64.fdf" \
  "Build/ReliveOvmfX64/${TARGET}_GCC5/X64/ReliveMachineDxe.efi"
