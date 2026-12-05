# Emulated alpha execution record

## Environment (2026-12-05)

- Host: WSL Ubuntu 24.04 on Windows; QEMU package `qemu-system-x86` 1:8.2.2+ds-0ubuntu1.20; OVMF package `2024.02-2ubuntu0.10`.
- EDK II source: `https://github.com/tianocore/edk2.git`, tag `edk2-stable202411`, revision `0f3867fa6ef0553e26c42f7d71ff6bdb98429742`. Source read level: FMP and ESRT structure headers plus build files; this is a build source, not a result of a firmware test.
- OVMF code: `/usr/share/OVMF/OVMF_CODE_4M.fd`, SHA-256 `ad23261d43116abc3747d59a7837fbf578c9586a8993f4eeba064cd07eccb083`.
- Initial OVMF variables: `/usr/share/OVMF/OVMF_VARS_4M.fd`, SHA-256 `5d2ac383371b408398accee7ec27c8c09ea5b74a0de0ceea6513388b15be5d1e`. Copy before each run; never write the package original.

Baseline boot command, before any RELIVE image was built:

```sh
cp /usr/share/OVMF/OVMF_VARS_4M.fd ~/relive-tools/baseline/vars.fd
timeout 15s qemu-system-x86_64 -machine q35 -m 256M -display none -monitor none -net none \
  -serial file:$HOME/relive-tools/baseline/serial.log \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
  -drive if=pflash,format=raw,file=$HOME/relive-tools/baseline/vars.fd
```

Observed: serial log contained OVMF BDS loading the internal shell, `UEFI Interactive Shell v2.2`, and a `Shell>` prompt. QEMU was intentionally stopped by the 15-second timeout; this establishes a baseline shell boot, not completion of any RELIVE case. The baseline serial file remains in the local WSL tool directory.

## Alpha 0.2

Predictions and falsifiers are fixed in [I-0002](../iterations/I-0002.md). A-01 through A-03 are required to close the gate.

### A-01: no network

```sh
cp /usr/share/OVMF/OVMF_VARS_4M.fd ~/relive-tools/a01/vars.fd
timeout 20s qemu-system-x86_64 -machine q35 -m 256M -display none -monitor none -net none \
  -serial file:$HOME/relive-tools/a01/serial.log \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
  -drive if=pflash,format=raw,file=$HOME/relive-tools/a01/vars.fd \
  -drive format=raw,file=fat:rw:$HOME/relive-tools/a01/esp
```

ESP `startup.nsh` launches `ReliveInventory.efi`, then exits the shell script. Serial log: [A-01](../iterations/logs/A-01.serial.log). Observed five PCI functions, FMP count zero, ESRT absent; reader returned to shell and script exited. The boot manager then opened its UI because no OS target was configured. No network device was added.

### A-02: PCI device without update resource

Same command and ESP, with `-device edu` added and a fresh variables copy at `~/relive-tools/a02/vars.fd`. Serial log: [A-02](../iterations/logs/A-02.serial.log). QEMU EDU appeared as PCI `1234:11E8`, revision `10`, subsystem `1AF4:1100`; FMP zero, ESRT absent, update unknown. This is a PCI fixture without a firmware update provider.

### A-03: deliberately exposed FMP protocol

Fresh variables at `~/relive-tools/a03/vars.fd`; same offline QEMU command, ESP containing both EFI images, and `startup.nsh` loading `ReliveReadOnlyFmp.efi` before `ReliveInventory.efi`. Serial log: [A-03](../iterations/logs/A-03.serial.log). Reader observed one FMP descriptor (version 1, attributes zero), FMP descriptor version 3, and ESRT absent. `ReliveReadOnlyFmp.efi` is a software UEFI protocol fixture that refuses update calls. It is not bound to the EDU PCI function and publishes no ESRT. Thus FMP enumeration distinguishes A-03 from A-02, but the plan's stronger PCI-attached/readable-resource and ESRT behavior remains unverified.

Observed hashes: inventory app `f73fbff1dc7746a5616dd9ed442c8679016eada23e940f3b281d5405cf1da777`; FMP fixture `29e71b8f85285bc6a16ec406802fcbdf37f9dbdc1dbdbaba8b92b3c2c31a1669`.

The 0.2 gate remains open because no normal OS handoff was configured and the FMP provider was not a PCI-linked device or ESRT publisher. A-04 through A-06 were not run. 0.3 has not started.

## Alpha 0.3

Not started. The 0.2 gate must close first; no Q-0002 iteration or update fixture is represented as executed.
