# Interface mockups

[`mockups.html`](mockups.html) is a design sketch of how the owner could meet RELIVE: a boot splash, a maintenance screen, identity, finding and reviewing a package, approval, the restart, and the three possible endings (confirmed, recovered, service required), plus the refusal for a board whose revision is unknown. Open it in a browser; no network is needed. Use the arrow keys to move between screens.

**What this is.** A proposal to react to, written from [BIOS update design](../BIOS_UPDATE.md) ([D-0002](../../decisions/D-0002.md)). The board, versions and package are fictional. Each screen says who acts on it and what is undecided or unproven.

**What this is not.** Evidence. No screen has been built, and nothing in it runs on firmware. The look follows [DESIGN_GUIDELINES](../DESIGN_GUIDELINES.md): the banner palette and English labels.

**Form.** The mockups assume a separate UEFI application, started from the boot menu or a key, like the read-only inventory in `uefi/`. That form can be built and tried in a VM now. A menu entry inside a manufacturer's own setup program would need the manufacturer's cooperation, which is an adoption question and not an engineering one.

**Principles shown.** Normal boot never waits for the network. Unknown fields read "unknown". An unknown or unsupported board is read-only. Only the owner approves. The platform's own update engine writes, and RELIVE never writes to the flash chip itself. A failed recovery is shown as "service required", never as success.
