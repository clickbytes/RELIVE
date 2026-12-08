// RELIVE prototype: the simulation engine (pure, no DOM). It mutates the state it is given.
// Same seed + same events = same run. Every change of a setting and every event goes to the journal.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const V = isNode ? require('./vocab.js') : root.RELIVE_VOCAB;
  const HW = isNode ? require('./hardware.js') : root.RELIVE_HW;
  const { CATALOG } = HW;

  // Share of each hour spent at low, medium and high load.
  const PROFILES = {
    idle: { low: 0.9, mid: 0.1, high: 0 },
    home: { low: 0.6, mid: 0.3, high: 0.1 },
    gaming: { low: 0.3, mid: 0.3, high: 0.4 },
    sustained: { low: 0, mid: 0.05, high: 0.95 },
    off: null,
  };
  const SUSTAINED_RUN_HOURS = 168; // a run of high load without a real pause, from one week
  const START = Date.UTC(2026, 0, 1);

  function dateOf(state, t) { return new Date(START + (t == null ? state.t : t) * 3600e3).toISOString().slice(0, 10); }

  function init(build, opts = {}) {
    const err = HW.buildErrors(build);
    if (err.length) throw new Error('invalid build: ' + err[0].msg);
    const cpu = CATALOG.cpu[build.cpu], gpu = CATALOG.gpu[build.gpu];
    const s = {
      v: 1, seed: opts.seed == null ? 1 : opts.seed, draws: 0,
      t: 0, build: JSON.parse(JSON.stringify(build)),
      profile: opts.profile || 'home', ambient: opts.ambient == null ? 24 : opts.ambient, powered: true,
      settings: { mult: cpu.mult, vcore: cpu.vcore, power: cpu.power, gpuPower: gpu.power, dramProfile: 'vendor', dramV: 1.35 },
      stock: { mult: cpu.mult, vcore: cpu.vcore, power: cpu.power, gpuPower: gpu.power, dramV: 1.35 },
      changed: {}, // key -> { from, to, onH }
      parts: {
        gpu: { hours: 0, low: 0, mid: 0, high: 0, missing: 0, curRunH: 0, longestH: 0, runs: 0, vramHot: 0, fanHours: 0, fanDrift: 0, sensorOk: true, away: false },
        cpu: { hours: 0, hot: 0, shutdowns: 0, throttleH: 0, onH: 0 },
        ram: build.ram.map((id) => (id ? { hours: 0, manualH: 0 } : null)),
        board: { biosUpdates: 0, cmosResets: 0, hardShutdowns: 0, recoveries: 0, version: 1 },
        disk: build.disk.map(() => ({ hours: 0, writtenTB: 0 })),
        psu: { hours: 0 },
      },
      resets: [], owners: 1, repairs: [], journal: [], schedule: [], fired: 0,
    };
    if (opts.preset) preset(s, opts.preset);
    log(s, 'built and started: ' + [CATALOG.board[build.board].name, cpu.name, gpu.name].join(' · '));
    return s;
  }

  // History from before the simulation starts, as plain counters.
  function preset(s, p) {
    const g = s.parts.gpu;
    if (p.gpu) Object.assign(g, p.gpu);
    if (p.cpu) Object.assign(s.parts.cpu, p.cpu);
    if (p.board) Object.assign(s.parts.board, p.board);
    (p.ram || []).forEach((r, i) => { if (r && s.parts.ram[i]) Object.assign(s.parts.ram[i], r); });
    (p.disk || []).forEach((d, i) => { if (d && s.parts.disk[i]) Object.assign(s.parts.disk[i], d); });
    if (p.psu) Object.assign(s.parts.psu, p.psu);
    if (p.owners) s.owners = p.owners;
    if (p.repairs) s.repairs = p.repairs.slice();
    if (p.resets) s.resets = p.resets.slice();
    if (p.journal) p.journal.forEach((j) => s.journal.push({ t: j[0], text: j[1] }));
  }

  function log(s, text) { s.journal.push({ t: s.t, text }); }

  function rnd(s) { // deterministic: replays the seeded generator to the number of draws made
    if (!s._g || s._gSeed !== s.seed || s._gN > s.draws) { s._g = V.rng(s.seed); s._gSeed = s.seed; s._gN = 0; }
    while (s._gN < s.draws) { s._g(); s._gN++; }
    s.draws++; s._gN++;
    return s._g();
  }

  function temps(s) {
    const p = PROFILES[s.profile] || { low: 1, mid: 0, high: 0 };
    const st = s.settings, k = s.stock, gpu = CATALOG.gpu[s.build.gpu];
    const vram = s.ambient + 28 + p.high * (38 + 20 * ((st.gpuPower - k.gpuPower) / (k.gpuPower || 1))) + p.mid * 6;
    const cpu = s.ambient + 28 + p.high * (18 * (st.power / k.power) + 2 * (st.mult - k.mult) + 80 * (st.vcore - k.vcore)) + p.mid * 6;
    return { vram: gpu.power ? vram : null, cpu };
  }

  // Advance by dh hours (dh <= 6 so events are not skipped).
  function step(s, dh) {
    const p = PROFILES[s.profile];
    s.t += dh;
    if (!s.powered || !p) { // off: calendar runs, counters do not
      if (s.parts.gpu.curRunH >= SUSTAINED_RUN_HOURS) endRun(s);
      return s;
    }
    const g = s.parts.gpu, c = s.parts.cpu, T = temps(s);
    const hasGpu = s.build.gpu !== 'none';
    if (hasGpu) {
      g.hours += dh;
      if (g.sensorOk) { g.low += dh * p.low; g.mid += dh * p.mid; g.high += dh * p.high; } else g.missing += dh;
      if (T.vram > 95 && g.sensorOk) g.vramHot += dh;
      g.fanHours += dh;
      if (s.profile === 'sustained') g.curRunH += dh; else if (g.curRunH) endRun(s);
      if (g.curRunH > g.longestH) g.longestH = g.curRunH;
      if (p.high > 0.5) g.fanDrift = Math.min(12, g.fanDrift + dh * 0.0006);
    }
    c.hours += dh; c.onH += dh;
    if (T.cpu > 95) c.hot += dh;
    if (T.cpu >= 100) {
      c.throttleH += dh;
      if (rnd(s) < 0.02 * dh) { c.shutdowns++; log(s, 'processor reached its thermal limit: emergency shutdown'); }
    }
    s.parts.ram.forEach((r) => { if (r) { r.hours += dh; if (s.settings.dramProfile === 'manual') r.manualH += dh; } });
    const rate = { idle: 0.02, home: 0.15, gaming: 0.5, sustained: 1.2 }[s.profile];
    s.parts.disk.forEach((d) => { d.hours += dh; d.writtenTB += rate * dh / 24 * 0.1; });
    s.parts.psu.hours += dh;
    return s;
  }
  function endRun(s) {
    const g = s.parts.gpu;
    if (g.curRunH >= SUSTAINED_RUN_HOURS) g.runs++;
    g.curRunH = 0;
  }

  function setting(s, key, value, label, unit) {
    const old = s.settings[key];
    if (old === value) return;
    s.settings[key] = value;
    const onH = s.parts.cpu.onH;
    s.changed[key] = value === s.stock[key] ? undefined : { from: s.stock[key], to: value, onH, date: dateOf(s) };
    log(s, `${label}: ${old}${unit} → ${value}${unit}`);
  }

  // Events: an object with a type. Unknown types throw.
  function apply(s, ev) {
    const P = s.parts;
    switch (ev.type) {
      case 'workload': {
        if (!(ev.profile in PROFILES)) throw new Error('unknown workload ' + ev.profile);
        s.profile = ev.profile; log(s, 'workload: ' + ev.profile); break;
      }
      case 'ambient': s.ambient = ev.c; log(s, `room temperature ${ev.c}°C`); break;
      case 'power': s.powered = !!ev.on; log(s, ev.on ? 'powered on' : 'powered off'); break;
      case 'set': {
        const opt = HW.setupOptions(s.build);
        if (!opt.relive) throw new Error('this board has no RELIVE: settings are not logged');
        if (['mult', 'vcore', 'power', 'dramV', 'dramProfile', 'gpuPower'].indexOf(ev.key) < 0) throw new Error('unknown setting ' + ev.key);
        if (['mult', 'vcore', 'power'].includes(ev.key) && !opt.overclock) throw new Error('this processor is locked');
        const L = { mult: ['cpu multiplier', '×'], vcore: ['cpu voltage', ' V'], power: ['cpu power limit', ' W'], dramV: ['dram voltage', ' V'], dramProfile: ['memory profile', ''], gpuPower: ['gpu power limit', ' W'] }[ev.key];
        setting(s, ev.key, ev.value, L[0], L[1]);
        break;
      }
      case 'powerLoss': {
        P.board.hardShutdowns++; P.gpu.missing += 6; s.powered = false;
        log(s, 'power lost: hard shutdown, last 6 h of counters not saved'); break;
      }
      case 'sensorFail': P[ev.part].sensorOk = false; log(s, ev.part + ' sensor stopped answering'); break;
      case 'sensorRepair': P[ev.part].sensorOk = true; log(s, ev.part + ' sensor answers again'); break;
      case 'repair': {
        if (ev.what === 'fan') { P.gpu.fanDrift = 0; }
        s.repairs.push({ date: dateOf(s), what: ev.what }); log(s, 'repair: ' + ev.what); break;
      }
      case 'sell': s.owners++; log(s, `sold: owner ${s.owners}`); break;
      case 'resetCounters': {
        const g = P.gpu;
        Object.assign(g, { hours: 0, low: 0, mid: 0, high: 0, missing: 0, curRunH: 0, longestH: 0, runs: 0, vramHot: 0, fanHours: 0 });
        Object.assign(P.cpu, { hours: 0, hot: 0, shutdowns: 0, throttleH: 0 });
        P.ram.forEach((r) => { if (r) { r.hours = 0; r.manualH = 0; } });
        s.resets.push({ date: dateOf(s) }); log(s, 'counters reset (the reset itself is recorded)'); break;
      }
      case 'gpuAway': P.gpu.away = !!ev.away; log(s, ev.away ? 'gpu moved to a computer without RELIVE' : 'gpu back in a RELIVE computer'); break;
      case 'swapRam': {
        const prev = s.build.ram[ev.slot];
        s.build.ram[ev.slot] = ev.id; P.ram[ev.slot] = ev.id ? { hours: 0, manualH: 0 } : null;
        const e = HW.buildErrors(s.build); if (e.length) { s.build.ram[ev.slot] = prev; P.ram[ev.slot] = prev ? { hours: 0, manualH: 0 } : null; throw new Error(e[0].msg); }
        log(s, `memory slot ${HW.SLOT_NAMES[ev.slot]}: ${ev.id ? CATALOG.ram[ev.id].name : 'removed'}`); break;
      }
      case 'biosUpdate': {
        if (!CATALOG.board[s.build.board].relive) throw new Error('this board has no RELIVE update path');
        P.board.biosUpdates++; P.board.version++; log(s, `bios updated to version ${P.board.version} (confirmed)`); break;
      }
      case 'biosRecovery': P.board.recoveries++; log(s, 'bios update failed: independent recovery restored the previous version'); break;
      case 'cmosReset': P.board.cmosResets++; Object.keys(s.stock).forEach((k) => { s.settings[k] = s.stock[k]; }); s.settings.dramProfile = 'vendor'; s.changed = {}; log(s, 'cmos reset: settings back to stock'); break;
      default: throw new Error('unknown event ' + ev.type);
    }
    return s;
  }

  // Run hours forward, firing scheduled events at their time. Scheduled times are hours from the start.
  function advance(s, hours, onEvent) {
    let left = hours;
    while (left > 1e-9) {
      const next = s.schedule[s.fired];
      let dh = Math.min(left, 6);
      if (next && next.t > s.t) dh = Math.min(dh, next.t - s.t);
      step(s, dh); left -= dh;
      while (s.schedule[s.fired] && s.schedule[s.fired].t <= s.t + 1e-9) {
        const e = s.schedule[s.fired++];
        apply(s, e.ev); if (onEvent) onEvent(e);
      }
    }
    return s;
  }

  const clone = (s) => { const c = JSON.parse(JSON.stringify(s, (k, v) => (k[0] === '_' ? undefined : v))); return c; };

  const api = { PROFILES, SUSTAINED_RUN_HOURS, init, step, apply, advance, temps, dateOf, clone, log };
  if (isNode) module.exports = api; else root.RELIVE_SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
