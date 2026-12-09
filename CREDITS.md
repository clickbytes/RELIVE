# Credits

This project is in the public domain (CC0 1.0, see [`LICENSE`](LICENSE)). It stands on the work of others, listed here with the licence under which their material is used. Their material is **not** in the public domain: it keeps its own licence, and the files that hold it are marked in [`REUSE.toml`](REUSE.toml).

## Material held in this repository

| Who | What | Where in this repository | Licence |
|---|---|---|---|
| Microsoft; Debian project | Frames of the Windows 11 and Debian installers and desktops captured by the project from its own QEMU runs (79 PNG files) | `iterations/logs/*.png` | Not licensed for reuse: the interfaces, marks and wallpaper belong to Microsoft and the Debian project (`LicenseRef-screenshots-third-party-ui`, see [`REUSE.toml`](REUSE.toml)) |

## Works this project builds on (cited, not copied)

- Microsoft (year not stated), Windows 11 interface, marks and wallpaper shown in the frames under `iterations/logs/`; Microsoft Learn pages on unattended Windows Setup, https://learn.microsoft.com/en-us/windows-hardware/customize/desktop/unattend/ ([S-0014](sources/S-0014.md)), and the Microsoft Support page on installing Windows 11 on devices that do not meet the minimum requirements ([S-0017](sources/S-0017.md)).
- Debian project (year not stated), Debian 13 installer and desktop frames under `iterations/logs/`; the Debian guest of experiments A-19 to A-38.
- QEMU project (year not stated), QEMU, the emulator of every lab run; QEMU 11.1.0 WHPX source and issue reports, https://gitlab.com/qemu-project/qemu ([S-0018](sources/S-0018.md)).
- TianoCore, EDK II (year not stated), the interface the UEFI drivers in `uefi/` are written against; MdePkg headers at edk2-stable202411, https://github.com/tianocore/edk2 ([S-0016](sources/S-0016.md)).
- DMTF, DSP0134 SMBIOS Specification 3.10.0 (2026-07-30), https://www.dmtf.org/sites/default/files/standards/documents/DSP0134_3.10.0.pdf ([S-0015](sources/S-0015.md)).
- The prior-art and specification entry points S-0001 to S-0013 (UEFI Forum, Linux kernel, Microsoft, NVM Express, LVFS, DMTF, OASIS, NIST, The Update Framework, FreeBSD), listed with their URLs in [`sources/README.md`](sources/README.md); read or queued for reading, not copied into this repository.
