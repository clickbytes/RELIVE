// RELIVE prototype: scenarios. A scenario is a hardware build, a history, a schedule of events and
// what to watch. Every name and number is hypothetical.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const HW = isNode ? require('./hardware.js') : root.RELIVE_HW;
  const base = HW.defaultBuild;
  const day = (d, h = 0) => d * 24 + h;

  const SCENARIOS = [
    {
      id: 'S1', name: 'Mixed memory',
      blurb: 'A1 and A2 are modern modules with RELIVE. B1 is an old module without it. B2 is empty.',
      watch: 'F4 Memory: B1 is unknown, not fine. F3 Probes: coverage is lower. POST warns about the mixed speed.',
      build: { ...base(), ram: ['mnemo16', 'mnemo16', 'generic8', null] },
      opts: { seed: 11, profile: 'home', ambient: 22, preset: { cpu: { hours: 1200, onH: 1200 }, gpu: { hours: 1200, low: 700, mid: 350, high: 150 }, ram: [{ hours: 1200 }, { hours: 1200 }] } },
      schedule: [{ t: day(3), ev: { type: 'workload', profile: 'gaming' } }, { t: day(5), ev: { type: 'workload', profile: 'home' } }],
    },
    {
      id: 'S2', name: 'A card under 24/7 load',
      blurb: 'The same graphics card as in a quiet home, after years of continuous work in a warm room.',
      watch: 'F3 Probes: the load profile, the temperature counter and the fan drift turn from OK to worth a look as the data comes in. F2 Live: the temperature climbs past 95°C.',
      tryIt: 'Switch the speed to 1 day / s and watch the counters; press F9 to see that the report is honest about its limits.',
      build: base(),
      opts: { seed: 21, profile: 'sustained', ambient: 31, preset: {
        gpu: { hours: 7000, low: 600, mid: 900, high: 5500, runs: 1, longestH: 6000, vramHot: 40, fanHours: 7000, fanDrift: 3.95 },
        cpu: { hours: 7000, onH: 7000 }, ram: [{ hours: 7000 }, { hours: 7000 }], owners: 2,
        journal: [[-24 * 330, 'made (Novagraph, hypothetical)'], [-24 * 300, 'owner 1: a rack of cards, running day and night']] } },
      schedule: [{ t: day(6), ev: { type: 'ambient', c: 33 } }],
    },
    {
      id: 'S3', name: 'Overclocking in Setup',
      blurb: 'A quiet gaming computer. You decide what to change in the firmware.',
      watch: 'F5 History and F3 Probes: every change appears with its date and the hours since. RELIVE records the change; it never forbids it.',
      tryIt: 'Press DEL at the boot menu, raise the CPU multiplier and power limit, leave Setup, run a week at 1 day / s.',
      build: base(),
      opts: { seed: 31, profile: 'gaming', ambient: 26, preset: { cpu: { hours: 800, onH: 800 }, gpu: { hours: 800, low: 300, mid: 300, high: 200 }, ram: [{ hours: 800 }, { hours: 800 }] } },
      schedule: [{ t: day(6), ev: { type: 'ambient', c: 33 } }],
    },
    {
      id: 'S4', name: 'Heat wave',
      blurb: 'An overclocked computer working hard while the room gets hot. Only conditions are recorded, never a place.',
      watch: 'F2 Live: the processor temperature crosses 100°C. F3 Probes: hours above 95°C and emergency shutdowns.',
      tryIt: 'Keep the speed at 1 day / s; after the wave, add cooling by choosing a cool room in the Simulation tab.',
      build: base(),
      opts: { seed: 41, profile: 'sustained', ambient: 24, preset: { cpu: { hours: 500, onH: 500 }, gpu: { hours: 500, low: 100, mid: 150, high: 250 }, ram: [{ hours: 500 }, { hours: 500 }] } },
      schedule: [{ t: 1, ev: { type: 'set', key: 'power', value: 241 } }, { t: 1, ev: { type: 'set', key: 'mult', value: 52 } }, { t: 1, ev: { type: 'set', key: 'vcore', value: 1.42 } },
        { t: day(3), ev: { type: 'ambient', c: 38 } }, { t: day(9), ev: { type: 'ambient', c: 22 } }],
    },
    {
      id: 'S5', name: 'Power loss',
      blurb: 'The computer loses power in the middle of work, then power returns.',
      watch: 'The window goes dark and POST starts again. F9 Verify: a hard shutdown is counted, and the last hours of counters are shown as missing, not hidden.',
      tryIt: 'Use the speed buttons to reach day 2.',
      build: base(),
      opts: { seed: 51, profile: 'home', ambient: 23, preset: { cpu: { hours: 300, onH: 300 }, gpu: { hours: 300, low: 200, mid: 80, high: 20 }, ram: [{ hours: 300 }, { hours: 300 }] } },
      schedule: [{ t: day(2), ev: { type: 'powerLoss' } }, { t: day(2, 4), ev: { type: 'power', on: true } }],
    },
    {
      id: 'S6', name: 'The seller resets the counters',
      blurb: 'A heavily used card is sold, and the seller clears its counters.',
      watch: 'F9 Verify: the reset is recorded with its date and the owner count rises; the hours restart but the reset itself cannot be hidden. F5 History tells the story.',
      tryIt: 'Compare F3 Probes before and after day 1.',
      build: base(),
      opts: { seed: 61, profile: 'idle', ambient: 24, preset: { gpu: { hours: 8000, low: 800, mid: 1100, high: 6100, runs: 2, longestH: 5000, vramHot: 380, fanHours: 8000, fanDrift: 6 },
        cpu: { hours: 8000, onH: 8000 }, ram: [{ hours: 8000 }, { hours: 8000 }], owners: 2,
        journal: [[-24 * 700, 'made (Novagraph, hypothetical)'], [-24 * 650, 'owner 1: a rack of cards, running day and night'], [-24 * 200, 'owner 2: bought used']] } },
      schedule: [{ t: day(1), ev: { type: 'sell' } }, { t: day(1, 1), ev: { type: 'resetCounters' } }],
    },
    {
      id: 'S7', name: 'A fan is replaced',
      blurb: 'The graphics card has a worn fan. Someone replaces it.',
      watch: 'F3 Probes: the fan line goes from worth a look to fine after the repair. F5 History: the repair is recorded with its date.',
      tryIt: 'A repair improves the report honestly: it is a dated entry, not an erased past.',
      build: base(),
      opts: { seed: 71, profile: 'home', ambient: 25, preset: { gpu: { hours: 6000, low: 1500, mid: 1500, high: 3000, fanHours: 6000, fanDrift: 6.5 }, cpu: { hours: 6000, onH: 6000 }, ram: [{ hours: 6000 }, { hours: 6000 }] } },
      schedule: [{ t: day(3), ev: { type: 'repair', what: 'fan' } }],
    },
    {
      id: 'S8', name: 'A sensor fails',
      blurb: 'The memory temperature sensor of the card stops answering, then is repaired.',
      watch: 'F3 Probes: the temperature line shows unknown, never 0°C. The missing hours are counted and the time coverage drops.',
      tryIt: 'Run to day 5 and look at the GPU time coverage in the header.',
      build: base(),
      opts: { seed: 81, profile: 'gaming', ambient: 24, preset: { gpu: { hours: 1000, low: 300, mid: 400, high: 300 }, cpu: { hours: 1000, onH: 1000 }, ram: [{ hours: 1000 }, { hours: 1000 }] } },
      schedule: [{ t: day(2), ev: { type: 'sensorFail', part: 'gpu' } }, { t: day(9), ev: { type: 'sensorRepair', part: 'gpu' } }],
    },
    {
      id: 'S9', name: 'The card moves to a PC without RELIVE',
      blurb: 'The card spends ten days in another computer whose board does not have RELIVE.',
      watch: 'F3 Probes: the settings that the board used to record show a gap, while the card\'s own counters keep running. The gap is named, not filled.',
      tryIt: 'Compare the power limit line on day 1, day 5 and day 13.',
      build: base(),
      opts: { seed: 91, profile: 'home', ambient: 24, preset: { gpu: { hours: 500, low: 300, mid: 150, high: 50 }, cpu: { hours: 500, onH: 500 }, ram: [{ hours: 500 }, { hours: 500 }] } },
      schedule: [{ t: day(2), ev: { type: 'gpuAway', away: true } }, { t: day(12), ev: { type: 'gpuAway', away: false } }],
    },
    {
      id: 'S10', name: 'An ordinary home computer',
      blurb: 'Evenings of games, days of light use, a normal room. The point of comparison.',
      watch: 'F3 Probes: nothing is worth a look. A good report is a boring one.',
      tryIt: 'Compare it with S2 and S4.',
      build: base(),
      opts: { seed: 101, profile: 'home', ambient: 22, preset: { cpu: { hours: 2400, onH: 2400 }, gpu: { hours: 2400, low: 1500, mid: 600, high: 300 }, ram: [{ hours: 2400 }, { hours: 2400 }],
        journal: [[-24 * 130, 'made (hypothetical vendors)'], [-24 * 120, 'owner 1: a family desktop']] } },
      schedule: [{ t: day(1), ev: { type: 'workload', profile: 'gaming' } }, { t: day(1, 4), ev: { type: 'workload', profile: 'home' } },
        { t: day(3), ev: { type: 'workload', profile: 'gaming' } }, { t: day(3, 4), ev: { type: 'workload', profile: 'home' } }],
    },
    {
      id: 'S11', name: 'A BIOS update, and the power fails',
      blurb: 'A BIOS update is staged, then the power fails. This is the first prototype\'s question, inside a simulated computer.',
      watch: 'F12 at the boot menu, then Enter step by step. At the staged point, press P: the active BIOS is kept and local recovery is offered. Try N (no POST) and X (recovery fails) in other runs.',
      tryIt: 'Then do it again and let it confirm: F9 Verify and the History tab show the update.',
      build: base(),
      opts: { seed: 111, profile: 'home', ambient: 23, preset: { cpu: { hours: 900, onH: 900 }, gpu: { hours: 900, low: 500, mid: 300, high: 100 }, ram: [{ hours: 900 }, { hours: 900 }] } },
      schedule: [],
    },
  ];

  const api = { SCENARIOS, byId: (id) => SCENARIOS.find((s) => s.id === id) };
  if (isNode) module.exports = api; else root.RELIVE_SCENARIOS = api;
})(typeof window !== 'undefined' ? window : globalThis);
