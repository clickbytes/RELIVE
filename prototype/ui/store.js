// RELIVE prototype: the application state shared by the window, the board view and the owner app.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const HW = need('RELIVE_HW', '../sim/hardware.js'), SIM = need('RELIVE_SIM', '../sim/engine.js'), M = need('RELIVE_MACHINE', '../screen/machine.js'), TL = need('RELIVE_TIMELINE', '../sim/timeline.js'), SC = need('RELIVE_SCENARIOS', '../sim/scenarios.js'), F = need('RELIVE_FW', '../sim/firmware.js'), SH = need('RELIVE_SHELF', '../sim/shelf.js');

  const SPEEDS = [['pause', 0], ['1 h/s', 1], ['1 day/s', 24], ['1 week/s', 168]];
  const S = { machine: null, tl: null, speed: 1, tab: 'overview', draft: null, scenario: null, noAuto: true, flash: '', live: null, viewT: null, focus: null, listeners: [], theme: 'dark' };

  S.on = (fn) => { S.listeners.push(fn); };
  S.emit = () => S.listeners.forEach((f) => f());
  S.viewing = () => S.live != null;

  S.start = function (build, opts, name, scenario) {
    S.machine = M.create({ build, ...opts, name, noAuto: S.noAuto });
    const sc = scenario && SC.byId(scenario); S.fwUi = null; S.repUi = null; S.guideStep = 0;
    if (sc) { SH.configure(F.ensure(S.machine.sim), sc.fw || {}); if (sc.ui && sc.ui.fw) S.fwUi = Object.assign({ source: 'local', picked: [], failure: 'none', consent: false, result: null }, sc.ui.fw); }
    S.tl = TL.create(S.machine.sim); S.live = null; S.viewT = null;
    S.scenario = scenario || null; S.draft = JSON.parse(JSON.stringify(build)); S.flash = ''; S.focus = null; if (sc && sc.ui && sc.ui.tab) S.tab = sc.ui.tab;
    S.emit();
  };

  // Real time passing. The simulation only moves when we are looking at the present.
  S.tick = function (dtMs) {
    const m = S.machine;
    if (!S.viewing() && S.speed > 0) { SIM.advance(m.sim, S.speed * dtMs / 1000); TL.record(S.tl, m.sim); }
    M.tick(m, dtMs);
  };

  // Look at the past: the live state is kept aside, the window shows a copy at hour t.
  S.scrub = function (t) {
    if (t >= TL.span(S.tl) - 1e-9 && !S.viewing()) return;
    if (!S.viewing()) { S.live = S.machine.sim; S.speedBefore = S.speed; }
    if (t >= TL.span(S.tl) - 1e-9) return S.backToNow();
    S.machine.sim = TL.at(S.tl, t); S.viewT = t; S.machine.hist = []; S.emit();
  };
  S.backToNow = function () { if (!S.viewing()) return; S.machine.sim = S.live; S.live = null; S.viewT = null; S.machine.hist = []; S.emit(); };
  // Make the past the present: everything after it is dropped (a fork of this computer's life).
  S.continueHere = function () {
    if (!S.viewing()) return; const t = S.machine.sim.t;
    TL.truncate(S.tl, t); TL.record(S.tl, S.machine.sim, true); S.live = null; S.viewT = null; S.flash = `Continuing from ${SIM.dateOf(S.machine.sim)}: the later life of this computer was dropped.`; S.emit();
  };

  S.guard = function () { if (S.viewing()) { S.flash = 'You are looking at the past. Go back to now, or continue from here, to act.'; S.emit(); return true; } return false; };
  S.key = function (k) { if (S.guard()) return; M.key(S.machine, k); S.emit(); };
  S.fire = function (ev) {
    if (S.guard()) return;
    try { SIM.apply(S.machine.sim, ev); S.flash = ''; } catch (e) { S.flash = e.message; }
    S.emit();
  };
  S.power = function (on) {
    if (S.guard()) return;
    if (on) { SIM.apply(S.machine.sim, { type: 'power', on: true }); M.powerCycle(S.machine); } else { M.powerOff(S.machine); SIM.apply(S.machine.sim, { type: 'power', on: false }); }
    S.emit();
  };
  S.setSpeed = (v) => { S.speed = v; S.emit(); };

  const api = { S, SPEEDS };
  if (isNode) module.exports = api; else root.RELIVE_STORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
