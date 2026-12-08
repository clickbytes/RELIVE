// RELIVE prototype: time travel. The engine is deterministic, so a snapshot plus the same events
// gives the same future. Snapshots are plain copies of the state (pure, no DOM).
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const SIM = isNode ? require('./engine.js') : root.RELIVE_SIM;

  const EVERY_H = 12, MAX = 600;

  function create(sim) { const tl = { snaps: [], last: -Infinity }; record(tl, sim, true); return tl; }

  // Called after the simulation advanced: keep a snapshot every EVERY_H hours, thin the old ones if too many.
  function record(tl, sim, force) {
    if (!force && sim.t - tl.last < EVERY_H) return tl;
    tl.snaps.push({ t: sim.t, state: SIM.clone(sim) }); tl.last = sim.t;
    if (tl.snaps.length > MAX) tl.snaps = tl.snaps.filter((s, i) => i === 0 || i === tl.snaps.length - 1 || i % 2 === 0);
    return tl;
  }

  // A copy of the state at hour t (rounded down to what was recorded, then replayed forward).
  function at(tl, t) {
    let best = tl.snaps[0];
    for (const s of tl.snaps) if (s.t <= t + 1e-9) best = s; else break;
    const sim = SIM.clone(best.state);
    if (t > sim.t) SIM.advance(sim, t - sim.t);
    return sim;
  }

  // Continue from the past: later snapshots are dropped.
  function truncate(tl, t) { tl.snaps = tl.snaps.filter((s) => s.t <= t + 1e-9); tl.last = tl.snaps.length ? tl.snaps[tl.snaps.length - 1].t : -Infinity; return tl; }

  const span = (tl) => (tl.snaps.length ? tl.snaps[tl.snaps.length - 1].t : 0);

  const api = { create, record, at, truncate, span, EVERY_H, MAX };
  if (isNode) module.exports = api; else root.RELIVE_TIMELINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
