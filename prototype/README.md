# RELIVE prototype: a simulated computer

Open [index.html](index.html) locally; no server or network is required. It is a concept to be revised, not evidence: every company, product, number and event is hypothetical, and nothing is read from the computer it runs on.

## What it is

One page with three zones and a time bar.

- **Computer (left):** an SVG of the board with the processor, four memory slots, the graphics card, the drive, the power supply and the board firmware. A part with RELIVE has a filled mark; a dashed outline means no RELIVE counters (unknown, not zero). Click a part to see its probes.
- **Firmware window (middle):** a 960×540 graphical screen in a monitor frame, drawn like a modern UEFI: a logo splash with a progress bar, a tile boot menu and a full **BIOS** (see below). It answers the mouse as well as the keys. The **Retro** button draws the same screens in the original 640×480 text mode (80×30 cells of 8×16 pixels). Without RAM POST stops with a beep code; mixed memory runs at the slowest module.
- **Owner app (right):** tabs for Overview, Hardware, Scenarios, Simulation, Report and Market. Everything about firmware happens in the window, like on a real computer; the owner app only changes the world around it.
- **Time bar:** speed (pause, 1 h/s, 1 day/s, 1 week/s) and a slider through the whole life of the computer. Drag it back to look at the past; "Continue from here" forks the computer from that moment, "Back to now" returns.
- **Evidence labels** on every card: `model` (this simulation), `spec` (shaped after a specification), `vm` (the shape of what the read-only QEMU inventory showed). Nothing is `physical`.

The BIOS in the window:

- **Entry:** DEL opens Setup in **EZ Mode** (system, temperatures, boot priority, RELIVE Firmware and RELIVE Life tiles); **F7** switches to **Advanced Mode**. F11 opens RELIVE Life and F12 RELIVE Firmware Update directly. Keys pressed during POST are kept.
- **Advanced Mode:** tabs Main (BIOS and board information, revision, system information with SMBIOS, PCI, FMP and ESRT), Tweaker (ratio, voltage, power, memory profile, graphics power, load defaults), Advanced (CPU, memory, PCI, storage, **Network Stack**, Trusted Computing, RELIVE sources and trust policy), Monitor (temperatures, fans, voltages, live charts), Boot (boot option, fast boot, countdown), Tool (RELIVE Firmware Update, RELIVE Life, event log) and Exit.
- **Changes wait for F10:** a changed value is amber until Save & Exit lists the changes and restarts the computer; leaving without saving asks first. Values are changed with +/- or an edit dialog; a locked setting says why. Every saved change is in the journal.
- **RELIVE Firmware Update:** the network status, F5 to check (the local disk, then link, DHCP, DNS and each enabled mirror, step by step in real time), every device with its version, RELIVE mark and status (up to date, update available, needs another update first, refused, read-only), each package with its source and every reason it is refused, a plan built with Space, and a review dialog with the order, the time, the TPM, Secure Boot and disk-encryption warnings and the owner's approval. The network stack is off by default: remote sources need Advanced › Network Stack and a save.
- **The update runs in time:** read or download, verify, write the candidate beside the active image, switch, restart into the new BIOS (POST), self-test. The power button works at every moment: before the switch the old image keeps running (B-04); during the switch or before the self-test confirms, the next start runs independent recovery (B-05), or ends in service required when there is none. A faulty build fails its self-test and is rolled back with a restart (B-06). An update queued by the operating system stops the plan before anything is written (B-07). The result is shown when the computer is back.

Tabs in detail:

- **Hardware:** parts as cards on a shelf. A card that does not fit says what else it would change, never silently. Below, an *ordinary twin*: the same computer on parts without RELIVE, after the same 2000 hours, to show the same life with less knowledge. A build can be shared as a link; the link holds the parts only.
- **Scenarios:** twenty-two ready-made computers. S1 to S11 are about the life of a computer (mixed memory, a card under 24/7 load, overclocking, a heat wave, power loss, the seller resets the counters, a fan replaced, a sensor fails, the card moves to a PC without RELIVE, an ordinary computer, a BIOS update and a power failure). S11 to S21 run in the window, starting at RELIVE Firmware Update, and S12 to S22 rehearse the update and report cases: wrong board revision (B-02), unknown revision (B-02a), altered, damaged or revoked packages (B-03), power loss while copying (B-04) and while switching images (B-05), a failed self-test (B-06), an update queued by the operating system (B-07), an old card without recovery, a plan across devices, a dependency cycle and a sale with a report. A guide card walks through each one.
- **Simulation:** time, workload, room temperature and events (power loss, sensor failure, repair, sale, counter reset), and the world the BIOS meets: the network outside (cable, DHCP, DNS, each mirror, link speed), the package files on the disk, the platform (does it report its exact revision, is the disk encrypted, is there a working independent recovery, one of two fictional board profiles from `machines/`), an update queued by the operating system, and a rehearsed power loss at a chosen moment of the next update.
- **Report:** odometer, load distribution, a typed timeline, and an export that needs consent. The export is signed with an invented demo key; verification catches a changed file, different hardware, counters reset after the export and an out-of-date snapshot.
- **Market:** the same computer listed without and with a RELIVE report, and a comparison with another computer on the same ten questions. Prices are invented examples and do not suggest that RELIVE changes what a computer is worth.

## Rules the simulation keeps

- A part without RELIVE is **unknown**, never zero and never guessed.
- A failed sensor shows unknown, not 0 °C; its hours become missing intervals.
- Every setting change, repair, sale, reset and BIOS update is in the journal with its date; a counter reset cannot be hidden.
- The purpose of a workload (mining, AI training, rendering) is never claimed; the report shows the load profile.
- No location, user name, serial number or network identity exists in any record.
- The same seed and the same events give the same run.

## Files

| Path | Contents |
|---|---|
| `index.html`, `ui/` | The page: board view (SVG), firmware window, owner app, time bar; `ui/app.css` is the design system |
| `sim/timeline.js`, `sim/evidence.js` | Time travel (snapshots, rewind, fork) and the evidence labels |
| `sim/net.js`, `sim/flash.js` | The firmware network check in time (link, DHCP, DNS, mirrors) and the update job in time (stages, restart, power loss, recovery, rollback) |
| `sim/firmware.js`, `sim/report.js`, `sim/shelf.js` | Firmware of four devices, packages, sources, catalog, device status, checks and plan; report, listings, comparison and signed export; parts shelf, ordinary twin and fictional profiles |
| `sim/` | `hardware.js` (parts, builder rules, POST), `engine.js` (clock, events, journal), `probes.js` (probes over the live state), `scenarios.js`, `vocab.js` (shared sources, states, seeded randomness) |
| `screen/` | `machine.js` (power, POST, boot menu, BIOS, update, recovery), `bios.js` (the BIOS: modes, tabs, settings, dialogs, Firmware Update; a view any renderer can draw), `modern.js` (the graphical window and its clickable regions), `term.js` and `screens.js` (the retro text-mode window) |
| `model.js` | The abstract BIOS update state machine of [I-0001](../iterations/I-0001.md), used by the classic page |
| `classic/` | The first page: the update workflow alone, without the simulated computer |

## Tests

`node --test "prototype/**/*.test.js"` runs the model, simulation, scenario and window tests; `node --test prototype/model.test.js` runs the update model alone. They exercise pure code, not the canvas or real hardware. Whether real devices can measure these counters, and how reliably, is the open question [Q-0005](../questions/Q-0005.md).

The model abstracts persistence across a simulated reset. Everything in the BIOS, in RELIVE Firmware Update and in the report is a model of the concept: nothing is flashed, the cases B-02 to B-07 are rehearsed and not run as experiments, and the signature uses an invented key. Real flash layout, cryptographic trust, network traffic (the network check is simulated), actual self-tests, persistent power loss, dependency resolution, TPM and hardware I/O are not implemented. Independent recovery is a simulated input, not a demonstrated recovery mechanism.
