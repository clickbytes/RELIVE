// RELIVE prototype: the machine shown in the window (pure, no DOM).
// Phases: off, post, postfail, menu, os, bios, flash, recovery, service.
// The engine (sim/) holds the hardware's life; the BIOS shell (bios.js) holds Setup, the lifetime
// report and RELIVE Firmware Update; an update runs as a job in time (sim/flash.js) and restarts
// the machine like a real one: POST into the new firmware, self-test, or independent recovery.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const HW = need('RELIVE_HW', '../sim/hardware.js'), SIM = need('RELIVE_SIM', '../sim/engine.js'), FL = need('RELIVE_FLASH', '../sim/flash.js'), F = need('RELIVE_FW', '../sim/firmware.js'), NET = need('RELIVE_NET', '../sim/net.js'), SH = need('RELIVE_SHELF', '../sim/shelf.js'), BIOS = need('RELIVE_BIOS', './bios.js');
  const { CATALOG } = HW;

  const POST_MS = 3200, MENU_COUNTDOWN_MS = 6000, RECOVERY_MS = 4000, HIST_MAX = 64;

  function create(opts) {
    const sim = SIM.init(opts.build, opts);
    sim.schedule = (opts.schedule || []).slice();
    // The world of a scenario: firmware facts, the network outside, boot settings, keys pressed during POST.
    SH.configure(F.ensure(sim), opts.fw || {}); Object.assign(NET.ensure(sim), opts.net || {}); Object.assign(BIOS.bootOf(sim), opts.boot || {});
    const m = { sim, phase: 'off', ms: 0, tab: 'live', scroll: 0, menuIdx: 0, countdown: MENU_COUNTDOWN_MS, hist: [], notes: [], queued: (opts.keys || []).slice(), post: null, lastKey: '',
      name: opts.name || 'custom build', noAuto: !!opts.noAuto, bios: null, job: null, lastJob: null, afterPost: null, restart: false, exit: null };
    powerCycle(m);
    return m;
  }

  const countdownMs = (m) => BIOS.bootOf(m.sim).countdown * 1000;

  // Power on or restart. An interrupted board switch is recovered before anything else runs.
  function powerCycle(m) {
    m.sim.powered = true;
    m.post = HW.post(m.sim.build);
    m.ms = 0; m.menuIdx = 0; m.scroll = 0; m.restart = false; m.exit = null;
    if (m.job && m.job.needsRecovery) { m.phase = 'recovery'; return m; }
    if (m.afterPost !== 'flash' && m.afterPost !== 'result') m.bios = null; // unsaved changes are lost at a restart
    m.phase = 'post'; m.countdown = countdownMs(m);
    return m;
  }
  function powerOff(m) { interrupt(m); m.sim.powered = false; m.phase = 'off'; return m; }
  function interrupt(m) {
    if (m.job && !m.job.done && !m.job.needsRecovery) FL.interrupt(m.job, m.sim);
    if (m.job && m.job.done) { finishJob(m); m.afterPost = 'result'; } // the next start shows what happened
    if (m.bios) m.bios.check = null;
  }
  const relive = (m) => CATALOG.board[m.sim.build.board].relive;

  function menuItems(m) {
    const items = [{ key: 'Enter', label: 'Boot the operating system: ' + BIOS.bootOf(m.sim).first, go: 'os' }];
    if (relive(m)) {
      items.push({ key: 'F11', label: 'RELIVE Life: the lifetime report', go: 'life' });
      items.push({ key: 'F12', label: 'RELIVE Firmware Update: devices and updates', go: 'update' });
    }
    items.push({ key: 'DEL', label: 'BIOS Setup: EZ and Advanced mode', go: 'setup' });
    return items;
  }

  function sample(m) {
    const T = SIM.temps(m.sim), p = SIM.PROFILES[m.sim.profile];
    m.hist.push({ t: m.sim.t, vram: T.vram, cpu: T.cpu, load: p ? p.high + 0.5 * p.mid : 0, on: m.sim.powered });
    if (m.hist.length > HIST_MAX) m.hist.shift();
  }

  function enter(m, go) {
    m.countdown = -1;
    if (go === 'os') { m.phase = 'os'; return; }
    m.phase = 'bios'; BIOS.init(m, go === 'setup' ? null : go); m.bios.entry = go === 'setup' ? 'ez' : go;
  }

  // The job is over: show its result in Firmware Update.
  function finishJob(m) {
    const job = m.job; if (!job) return;
    m.lastJob = job; m.job = null;
    m.resultLines = job.items.map((i) => `${i.pkg.name}: ${i.outcome}. ${i.why}`);
  }
  function showResult(m) {
    m.phase = 'bios'; BIOS.init(m, 'update'); m.bios.entry = 'update';
    const ok = m.lastJob && m.lastJob.items.every((i) => i.outcome === 'applied');
    m.bios.dialog = { title: ok ? 'Firmware update finished' : 'Firmware update did not finish', tone: ok ? 'ok' : 'warn', lines: m.resultLines || [], buttons: [{ label: 'OK', run: () => {} }], sel: 0 };
  }

  // Things the BIOS asked for (save and restart, exit) take effect here.
  function settle(m) {
    if (m.restart) { powerCycle(m); return; }
    if (m.exit) { const w = m.exit; m.exit = null; m.bios = null; if (w === 'os') m.phase = 'os'; else { m.phase = 'menu'; m.countdown = -1; } }
  }

  // Real time passing: POST, countdown, update checks, update jobs, recovery. Simulation time is advanced by the page.
  function tick(m, dtMs) {
    if (!m.sim.powered && m.phase !== 'off') { interrupt(m); m.phase = 'off'; return m; }
    if (m.sim.powered && m.phase === 'off') { powerCycle(m); return m; } // power came back
    if (m.phase === 'post') {
      m.ms += dtMs;
      if (m.ms >= POST_MS) {
        if (!m.post.ok) { m.phase = 'postfail'; return m; }
        if (m.afterPost === 'flash') { m.afterPost = null; FL.resume(m.job); m.phase = 'flash'; return m; }
        if (m.afterPost === 'result') { m.afterPost = null; showResult(m); return m; }
        if (BIOS.bootOf(m.sim).fast && !m.queued.length && !m.noAuto) { m.phase = 'os'; return m; }
        m.phase = 'menu'; m.countdown = m.noAuto ? -1 : countdownMs(m); flush(m);
      }
    } else if (m.phase === 'menu' && m.countdown > 0) {
      m.countdown -= dtMs;
      if (m.countdown <= 0) m.phase = 'os';
    } else if (m.phase === 'bios') {
      BIOS.tick(m, dtMs); settle(m);
    } else if (m.phase === 'flash') {
      const e = FL.advance(m.job, m.sim, dtMs);
      if (e === 'powerLoss') { SIM.apply(m.sim, { type: 'powerLoss' }); interrupt(m); m.phase = 'off'; }
      else if (e === 'restart') { m.afterPost = 'flash'; powerCycle(m); }
      else if (e === 'done') { const rolled = m.job.items.some((i) => i.target === 'board' && i.outcome === 'rolled back'); finishJob(m); if (rolled) { m.afterPost = 'result'; powerCycle(m); } else showResult(m); }
    } else if (m.phase === 'recovery') {
      m.ms += dtMs;
      if (m.ms >= RECOVERY_MS) {
        const r = FL.recover(m.job, m.sim); finishJob(m);
        if (r === 'service') { m.phase = 'service'; SIM.log(m.sim, 'independent recovery failed: service required'); }
        else { m.afterPost = 'result'; powerCycle(m); }
      }
    }
    return m;
  }
  // Keys pressed during POST are applied when the menu appears.
  function flush(m) { const q = m.queued.splice(0); q.forEach((k) => key(m, k)); }

  function key(m, k) {
    m.lastKey = k;
    if (m.phase === 'off' || m.phase === 'flash' || m.phase === 'recovery') return m; // do not switch off: nothing to press
    if (m.phase === 'post') { if (['F11', 'F12', 'Delete', 'Enter'].includes(k)) m.queued.push(k); return m; }
    if (m.phase === 'postfail' || m.phase === 'service') { if (k === 'r' || k === 'Enter') { m.job = null; powerCycle(m); } return m; }
    if (m.phase === 'menu') {
      const go = { F11: 'life', F12: 'update', Delete: 'setup' }[k];
      if (k === 'ArrowDown' || k === 'ArrowUp') { m.countdown = -1; const n = menuItems(m).length; m.menuIdx = (m.menuIdx + (k === 'ArrowDown' ? 1 : n - 1)) % n; return m; }
      if (k === 'Enter') { enter(m, menuItems(m)[m.menuIdx].go); return m; }
      if (go && menuItems(m).some((i) => i.go === go)) enter(m, go);
      else if (k === 'r') powerCycle(m);
      return m;
    }
    if (m.phase === 'os') { if (k === 'r') powerCycle(m); return m; }
    if (m.phase === 'bios') { BIOS.key(m, k); settle(m); }
    return m;
  }
  // A click in the window, from the renderer's regions.
  function click(m, target) {
    if (!target) return m;
    if (target.startsWith('menu:')) { if (m.phase !== 'menu') return m; m.menuIdx = +target.slice(5); return key(m, 'Enter'); }
    if (m.phase === 'bios') { BIOS.click(m, target); settle(m); return m; }
    return key(m, target);
  }

  function hints(m) {
    if (m.phase === 'bios') return BIOS.hints(m);
    return ({ off: [], post: [['F11', 'Life'], ['F12', 'Update'], ['DEL', 'Setup']], postfail: [['R', 'Restart']], service: [['R', 'Restart']],
      menu: [['↑↓', 'Select'], ['Enter', 'Go'], ['R', 'Restart']], os: [['R', 'Restart']], flash: [], recovery: [] })[m.phase] || [];
  }

  const api = { create, tick, key, click, powerCycle, powerOff, sample, menuItems, hints, relive, LIFE_TABS: BIOS.LIFE_TABS, POST_MS, MENU_COUNTDOWN_MS, RECOVERY_MS };
  if (isNode) module.exports = api; else root.RELIVE_MACHINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
