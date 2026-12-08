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
  ];

  const api = { SCENARIOS, byId: (id) => SCENARIOS.find((s) => s.id === id) };
  if (isNode) module.exports = api; else root.RELIVE_SCENARIOS = api;
})(typeof window !== 'undefined' ? window : globalThis);
