# 640x480 — RELIVE Life concept demo

Open [index.html](index.html) locally; no server or network is needed. It is a concept demo, not evidence: every company, product, number and event on its screens is hypothetical, and it reads nothing from the computer it runs on.

The screen is 640×480 pixels, an 80×30 text mode with an 8×16 cell, drawn pixel by pixel on a canvas. Glyphs come from the system's monospace font, thresholded to one bit; box and block characters are drawn exactly. No font file is bundled.

What it shows:

- a simulated boot of a hypothetical machine: splash, POST, then the RELIVE Life probes, as if F11 were pressed;
- a lifetime report per device, one probe per line, each with its source (FW, SPD, SMART, SENSOR, LOG) and a state: `OK`, `!!` (worth a look, not a verdict) or `--` (unknown, never guessed);
- three hypothetical devices: a well-kept graphics card, the same model after years of 24/7 load, and an overclocked processor with manually overclocked memory;
- a timeline, a privacy screen (what is recorded and what never is) and the checks a buyer could make.

The purpose of a workload, such as mining, AI training or rendering, is never claimed: the report shows the load profile and leaves the judgement to the reader ([LIFECYCLE](../../docs/LIFECYCLE.md)). Where a GPU worked is shown as conditions (intake air), never as a place.

Keys: F1 to F5, F9 and F10 switch screens (or click the bottom bar), 1 to 3 or the arrows choose a device, T changes the theme (firmware blue, amber, green phosphor), S toggles CRT scanlines, R reboots the demo. For screenshots, `index.html?screen=probes&device=2&theme=amber` opens a screen directly.

Tests: `node --test prototype/640x480/probes.test.js` exercises the pure probe model in `probes.js`, not the canvas or real hardware. Whether real devices can measure these counters, and how reliably, is the open question [Q-0005](../../questions/Q-0005.md).
