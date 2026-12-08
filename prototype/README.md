# Theoretical prototype — BIOS First

Open [index.html](index.html) locally; no server or network is required. The BIOS update workflow described next is the [classic](classic/index.html) page; its model is `model.js` in this folder. Shared names, sources and states for the simulations are in `sim/vocab.js`; the live simulation is `sim/hardware.js` (parts catalogue, builder rules, simulated POST), `sim/engine.js` (clock, events, journal) and `sim/probes.js` (probes that read the live state). They are pure and tested with `node --test prototype/sim/sim.test.js`; the page that shows them arrives in the next steps. The default target is motherboard BIOS/UEFI. Normal boot can bypass maintenance. To try the main path, discover locally, select a local package, approve and stage, restart with POST OK, then confirm. Try no POST, failed confirmation and interrupted activation; independent recovery can succeed or fail. A failed recovery leaves service required, not a fictional successful boot. SSD and legacy GPU examples remain separate future-scope fixtures.

The model abstracts persistence across a simulated reset; the reset-demo button restores fictional factory fixtures. Real flash layout, cryptographic trust, network traffic, actual self-tests, persistent power loss, dependency resolution, TPM and hardware I/O are not implemented. Independent recovery is a simulated input, not a demonstrated recovery mechanism.

The [640x480](640x480/README.md) folder holds a separate concept demo of the lifetime report (RELIVE Life), with hypothetical data.

Run `node --test prototype/model.test.js`. Assertions exercise the pure model, not UEFI, browser UI or real hardware.
