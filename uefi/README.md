# Read-only UEFI reference fixtures

`RelivePciFmpEsrt` attaches a fictional read-only FMP descriptor to QEMU EDU (`1234:11E8`) and publishes a mapped fictional ESRT resource. The ESRT class matches the FMP image type, the in-use attribute is reported, and ESRT memory comes from `EfiBootServicesData`. The fixture does not perform updates.

`ReliveMalformedFmp` reports a deliberately oversized image-info buffer (64 KiB + 1 byte) to exercise the reader's allocation bound. Its update methods are unsupported.

These EDK II applications are experimental alpha 0.2 inventory fixtures, not a release or compatibility claim. `ReliveInventory` enumerates PCI identity, FMP descriptors and ESRT independently. `ReliveReadOnlyFmp` is the earlier standalone protocol fixture. `RelivePciFmpEsrt` attaches a fictional, read-only FMP descriptor to QEMU EDU (`1234:11E8`) and publishes a mapped fictional ESRT resource. Its `GetImage`, `CheckImage`, `SetImage` and package update methods do not perform updates.

Build in the EDK II tree using `uefi/RelivePkg.dsc`, with `RelivePkg` available as the package directory:

```sh
build -p /path/to/RELIVE/uefi/RelivePkg.dsc \
  -m RelivePkg/RelivePciFmpEsrt.inf -a X64 -t GCC5
```

The recorded QEMU/OVMF command and observed result are in [EMULATED_ALPHA_RUNS.md](../docs/EMULATED_ALPHA_RUNS.md) and [I-0002](../iterations/I-0002.md). Use a copied OVMF variables image. The fixture is for virtual machines only. Normal Linux/Windows handoff is a separate alpha gate and was not demonstrated by A-07.
