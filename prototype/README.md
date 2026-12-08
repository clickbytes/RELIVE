# RELIVE prototype: a simulated computer

Open [index.html](index.html) locally; no server or network is required. It is a concept to be revised, not evidence: every company, product, number and event is hypothetical, and nothing is read from the computer it runs on.

## What it is

One page: a 640×480 window, an 80×30 text mode with an 8×16 cell drawn pixel by pixel, and a panel under it.

- **Hardware tab:** build a computer: board, processor, four memory slots, graphics card, drive, power supply. Each part is marked with or without RELIVE counters. The builder refuses parts that do not fit (a processor on the wrong socket, DDR4 in a DDR5 board) and says why. A build can be shared as a link; the link holds the parts only, never any history.
- **Scenarios tab:** eleven ready-made computers with a past and events that happen while they run, and a note on what to watch: S1 mixed memory, S2 a card under 24/7 load, S3 overclocking in Setup, S4 a heat wave, S5 power loss, S6 the seller resets the counters, S7 a fan is replaced, S8 a sensor fails, S9 the card moves to a PC without RELIVE, S10 an ordinary home computer, S11 a BIOS update and a power failure.
- **Simulation tab:** real time drives the clock (pause, 1 hour per second, 1 day per second, 1 week per second). Change the workload and the room temperature, switch the power, or inject events: power loss, a failing sensor, a fan replacement, a sale, a counter reset by the seller, a graphics card moved to a computer without RELIVE.
- **BIOS update tab:** the update workflow of the first prototype, inside the window.

In the window the machine has a simulated POST and a boot menu. Without RAM it stops with a beep code; with mixed memory it runs at the slowest module's speed. The menu offers the normal boot (always, never needing RELIVE or a network), Setup (DEL; overclocking is recorded, never forbidden), **RELIVE Life** (F11) and **RELIVE Maintenance** (F12; only on boards that have RELIVE).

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
| `sim/` | `hardware.js` (parts, builder rules, POST), `engine.js` (clock, events, journal), `probes.js` (probes over the live state), `scenarios.js`, `vocab.js` (shared sources, states, seeded randomness) |
| `screen/` | `term.js` (the 640×480 text screen), `machine.js` (phases, keys, Setup, Maintenance), `screens.js` (what each phase draws) |
| `model.js` | The abstract BIOS update state machine of [I-0001](../iterations/I-0001.md) |
| `classic/` | The first page: the update workflow alone, without the simulated computer |

## Tests

`node --test "prototype/**/*.test.js"` runs the model, simulation, scenario and window tests; `node --test prototype/model.test.js` runs the update model alone. They exercise pure code, not the canvas or real hardware. Whether real devices can measure these counters, and how reliably, is the open question [Q-0005](../questions/Q-0005.md).

The model abstracts persistence across a simulated reset. Real flash layout, cryptographic trust, network traffic, actual self-tests, persistent power loss, dependency resolution, TPM and hardware I/O are not implemented. Independent recovery is a simulated input, not a demonstrated recovery mechanism.
