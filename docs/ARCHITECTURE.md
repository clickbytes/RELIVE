# Architecture — proposal v0.1

![Proposed architecture](../assets/architecture.svg)

## BIOS First: platform self-update

The first target is the motherboard's own BIOS/UEFI, not an arbitrary peripheral. Keep the optional UEFI coordinator separate from the authorized platform update engine and persistent update status. The engine may use a supported FMP/capsule or documented OEM path. Activation and confirmation can span reset; a protected recovery path must not depend on the newly installed coordinator or successful POST. A/B is one candidate, not a universal requirement. Unknown platform identity or recovery capability means read-only. See [BIOS_UPDATE.md](BIOS_UPDATE.md) and [D-0002](../decisions/D-0002.md).

## Minimal vertical slice

1. Existing SEC/PEI/DXE initialize CPU, memory, PCI and console. RELIVE runs as an optional maintenance application late in DXE/BDS, after essential initialization and before OS handoff.
2. Enumerate supported devices and their firmware resources. Prefer UEFI FMP/ESRT where available; use explicitly supported device adapters where necessary. PCI vendor/device/subsystem IDs alone may not identify exact board revision.
3. Normal boot uses the last known local configuration without querying a network. Maintenance can import a local package or optionally fetch repository metadata through a supported UEFI network stack.
4. Match target hardware, firmware component, revision and compatibility constraints; verify trusted metadata, payload integrity, publisher authorization and local downgrade policy. Unknown compatibility means no write.
5. Present a plan; owner approves. Stage to a supported inactive slot or vendor-defined safe update path. Verify before activation; log outcome; reset only when needed. A device with no adequate recovery path is read-only in the initial profile.
6. Boot the unmodified OS through the usual boot manager. ExitBootServices ends ordinary UEFI boot services. Runtime device ownership, DMA, interrupts, power and process isolation remain OS responsibilities.

## Interfaces

Platform firmware identity is distinct from PCI peripheral identity. ESRT system firmware resources, FMP descriptors and SMBIOS may help identify a platform, but no single field guarantees exact board revision or a recoverable write. Reuse OEM-authorized engines; no generic raw SPI writer. Finish the open read-only I-0002 gate first. Peripheral adapters are later extensions.

Use existing FMP GetImageInfo, CheckImage and SetImage as candidates; not all devices expose FMP. NVMe firmware download/commit is a separate candidate adapter. MCTP/PLDM/SPDM are later candidates for standardized sideband management and attestation, not prerequisites. Avoid a new wire protocol unless a measured gap justifies it.

## Draft logical records (not wire format)

Device descriptor: component class, vendor, product, subsystem, revision or supported compatibility identifier, current version, supported update method, recovery capabilities. No globally unique serial needed for repository lookup.

Package manifest: schema version, target identifier/revision range, component, version, minimum allowed security version, dependencies, payload size/hash, signing key identifier, signature and repository metadata reference. The manifest must itself be authenticated. Use bounded parsing and explicit integer limits. Resolve dependencies before starting, reject cycles, and never assume multi-device atomicity.

The demo simplifies these fields to exact model/revision, version and boolean trust inputs. Production canonical encoding, signing and version semantics remain open.

## Compatibility

Legacy devices still use their current OS drivers and normal interfaces. Unsupported devices appear as unmanaged or unknown, never silently reported as up to date. UEFI drivers are not Linux kernel modules; Linux does not promise stable internal module ABI. Windows driver signing and WDDM remain separate. Existing class interfaces such as NVMe, USB HID and VirtIO are precedents, not a universal solution.

## Factory baseline (future conformance)

Every new conforming device must have locally available baseline operational support, through its firmware plus a documented class interface or a suitable embedded default driver. The host still needs a compatible class implementation; a UEFI Option ROM is not a full runtime OS driver. Do not promise full GPU acceleration or arbitrary OS compatibility. Explore embedded portable descriptors only after validating the update path.

## Repository model

Federated vendor/community/legacy/local mirrors; open client and server formats. Trust is established by publisher/owner policy, not by the hosting domain. Cache and export packages; preserve provenance and redistribution rights. A repository is optional infrastructure and can disappear without affecting existing local operation.

## Beyond PCs

Optional lifecycle and diagnostic profiles can serve electronics with sufficient sensing and persistent storage. Do not require all modules, an extra controller, blockchain, or a permanent global device identity.
