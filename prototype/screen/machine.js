// RELIVE prototype: the machine shown in the window (pure, no DOM).
// Phases: off, post, postfail, menu, os, life, setup, maint, service.
// The engine (sim/) holds the hardware's life; the model (model.js) holds the BIOS update workflow.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const HW = isNode ? require('../sim/hardware.js') : root.RELIVE_HW;
  const SIM = isNode ? require('../sim/engine.js') : root.RELIVE_SIM;
  const MODEL = isNode ? require('../model.js') : RELIVE; // model.js declares a global const RELIVE
  const { CATALOG } = HW;

  const POST_MS = 3200, MENU_COUNTDOWN_MS = 6000, HIST_MAX = 64;
  const LIFE_TABS = [['F1', 'Help', 'help'], ['F2', 'Live', 'live'], ['F3', 'Probes', 'probes'], ['F4', 'RAM', 'ram'],
    ['F5', 'History', 'timeline'], ['F6', 'Privacy', 'privacy'], ['F9', 'Verify', 'verify']];

  function create(opts) {
    const sim = SIM.init(opts.build, opts);
    sim.schedule = (opts.schedule || []).slice();
    const m = { sim, phase: 'off', ms: 0, tab: 'live', scroll: 0, setupIdx: 0, menuIdx: 0, countdown: MENU_COUNTDOWN_MS,
      hist: [], notes: [], queued: [], model: null, post: null, lastKey: '', name: opts.name || 'custom build', noAuto: !!opts.noAuto };
    powerCycle(m);
    return m;
  }

  function newModel(m) {
    const md = MODEL.initial(false);
    md.devices.find((d) => d.id === 'board').version = m.sim.parts.board.version;
    return md;
  }

  // Power on or restart: POST runs again, and the update model starts from its post phase.
  function powerCycle(m) {
    m.sim.powered = true;
    m.post = HW.post(m.sim.build);
    m.model = newModel(m);
    m.phase = 'post'; m.ms = 0; m.countdown = MENU_COUNTDOWN_MS; m.menuIdx = 0; m.scroll = 0;
    return m;
  }

  function powerOff(m) { m.sim.powered = false; m.phase = 'off'; return m; }
  const relive = (m) => CATALOG.board[m.sim.build.board].relive;

  function menuItems(m) {
    const items = [{ key: 'Enter', label: 'Boot the operating system', go: 'os' }];
    if (relive(m)) {
      items.push({ key: 'F11', label: 'RELIVE Life: the lifetime report', go: 'life' });
      items.push({ key: 'F12', label: 'RELIVE Maintenance: BIOS update', go: 'maint' });
    }
    items.push({ key: 'DEL', label: 'Setup', go: 'setup' });
    return items;
  }

  function sample(m) {
    const T = SIM.temps(m.sim), p = SIM.PROFILES[m.sim.profile];
    m.hist.push({ t: m.sim.t, vram: T.vram, cpu: T.cpu, load: p ? p.high + 0.5 * p.mid : 0, on: m.sim.powered });
    if (m.hist.length > HIST_MAX) m.hist.shift();
  }

  // Real time passing: POST animation and the boot countdown. Simulation time is advanced by the page.
  function tick(m, dtMs) {
    if (!m.sim.powered && m.phase !== 'off') { m.phase = 'off'; return m; }
    if (m.sim.powered && m.phase === 'off') { powerCycle(m); return m; } // power came back: POST again
    if (m.phase === 'post') {
      m.ms += dtMs;
      if (m.ms >= POST_MS) {
        if (m.post.ok) { m.phase = 'menu'; m.countdown = m.noAuto ? -1 : MENU_COUNTDOWN_MS; flush(m); } else m.phase = 'postfail';
      }
    } else if (m.phase === 'menu' && m.countdown > 0) {
      m.countdown -= dtMs;
      if (m.countdown <= 0) m.phase = 'os';
    }
    return m;
  }
  // Keys queued while POST runs are applied when the menu appears.
  function flush(m) { const q = m.queued.splice(0); q.forEach((k) => key(m, k)); }

  // ---- Setup
  function setupItems(m) {
    const o = HW.setupOptions(m.sim.build), cpu = CATALOG.cpu[m.sim.build.cpu], k = m.sim.stock, s = m.sim.settings;
    if (!o.relive) return [];
    const items = [];
    const num = (key, label, step, min, max, unit, dec, locked) => ({ key, label, step, min, max, unit, dec, locked, value: s[key], stock: k[key] });
    items.push(num('mult', 'CPU multiplier', 1, cpu.mult - 12, cpu.mult + 10, '×', 0, !cpu.unlocked));
    items.push(num('vcore', 'CPU core voltage', 0.01, +(k.vcore - 0.15).toFixed(2), +(k.vcore + 0.15).toFixed(2), ' V', 2, !cpu.unlocked));
    items.push(num('power', 'CPU power limit', 5, 35, 300, ' W', 0, !cpu.unlocked));
    items.push({ key: 'dramProfile', label: 'Memory profile', options: ['vendor', 'jedec', 'manual'], value: s.dramProfile, stock: 'vendor' });
    items.push(num('dramV', 'Memory voltage', 0.01, 1.1, 1.6, ' V', 2, false));
    if (m.sim.build.gpu !== 'none') items.push(num('gpuPower', 'Graphics power limit', 5, 100, 320, ' W', 0, !CATALOG.gpu[m.sim.build.gpu].relive));
    items.push({ key: 'defaults', label: 'Load defaults (clears CMOS)', action: true });
    return items;
  }
  function setupChange(m, dir) {
    const it = setupItems(m)[m.setupIdx];
    if (!it || it.locked) return;
    if (it.action) { if (dir === 0) SIM.apply(m.sim, { type: 'cmosReset' }); return; }
    if (it.options) {
      const i = (it.options.indexOf(it.value) + (dir || 1) + it.options.length) % it.options.length;
      SIM.apply(m.sim, { type: 'set', key: it.key, value: it.options[i] });
    } else if (dir) {
      const v = Math.min(it.max, Math.max(it.min, +(it.value + dir * it.step).toFixed(2)));
      if (v !== it.value) SIM.apply(m.sim, { type: 'set', key: it.key, value: v });
    }
  }

  // ---- Maintenance (the update workflow of model.js, shown in the window)
  const STEPS = ['Enter Maintenance', 'Discover devices', 'Report identity and capabilities', 'Find or import packages',
    'Verify compatibility and dependencies', 'Present plan and owner approval', 'Stage the update', 'Hand off to the OS'];
  function boardPackage(m) { return { id: 'board', revision: '2.0', version: m.model.devices.find((d) => d.id === 'board').version + 1, trusted: true }; }
  function send(m, ev) { m.model = MODEL.transition(m.model, ev); return m.model; }

  // The next action of the happy path, as { label, ev }, or null.
  function nextAction(m) {
    const md = m.model;
    if (md.phase === 'post' && md.mode === 'normal') return { label: 'Enter Maintenance', ev: { type: 'enter', mode: 'maintenance' } };
    if (md.phase === 'post' && md.mode === 'maintenance') return { label: 'Discover devices', ev: { type: 'discover' } };
    if (md.phase === 'ready' && md.mode === 'maintenance') {
      return ({
        2: { label: 'Report identity and capabilities', ev: { type: 'report' } },
        3: { label: 'Find packages (local)', ev: { type: 'scan', source: 'local' } },
        4: { label: 'Check compatibility', ev: { type: 'check' } },
        5: { label: 'Present the plan for the BIOS', ev: { type: 'plan', target: 'board' } },
        6: { label: 'Approve and stage (local package)', ev: { type: 'stage', source: 'local', approved: true, package: boardPackage(m) } },
      })[md.step] || null;
    }
    if (md.phase === 'recovery') return { label: 'Run local recovery (the active BIOS was kept)', ev: { type: 'recover' } };
    if (md.phase === 'ready' && md.mode === 'normal') return { label: 'Continue to the operating system', ev: { type: 'boot' } };
    if (md.phase === 'staged') return { label: 'Restart into the candidate BIOS', ev: { type: 'platform_restart', postOk: true } };
    if (md.phase === 'platform_confirm') return { label: 'Confirm the new BIOS', ev: { type: 'platform_confirm', selfTest: true } };
    if (md.phase === 'recovery_required') return { label: 'Run independent recovery', ev: { type: 'platform_recover', recoveryOk: true } };
    return null;
  }
  // Failures offered at each point, keyed by a letter.
  function failures(m) {
    const md = m.model;
    if (md.phase === 'staged') return [['N', 'restart: no POST', { type: 'platform_restart', postOk: false }], ['P', 'power loss', { type: 'power_loss' }]];
    if (md.phase === 'platform_confirm') return [['C', 'confirmation fails', { type: 'platform_confirm', selfTest: false }], ['P', 'power loss', { type: 'power_loss' }]];
    if (md.phase === 'recovery_required') return [['X', 'recovery fails', { type: 'platform_recover', recoveryOk: false }]];
    return [];
  }
  // After each model step: did the BIOS version change, was it recovered, is service needed?
  function afterModel(m, before) {
    const md = m.model, was = before.phase;
    if (md.phase === 'post' && was === 'platform_confirm') {
      SIM.apply(m.sim, { type: 'biosUpdate' }); powerCycle(m); m.notes.push('BIOS updated and confirmed; the machine restarted');
    } else if (md.phase === 'post' && was === 'recovery_required') {
      SIM.apply(m.sim, { type: 'biosRecovery' }); powerCycle(m); m.notes.push('Independent recovery restored the previous BIOS; the machine restarted');
    } else if (md.phase === 'recovery' && was === 'staged') {
      SIM.log(m.sim, 'power interrupted while an update was staged: the active BIOS was kept');
    } else if (md.phase === 'booted') {
      m.phase = 'os';
    } else if (md.phase === 'service_required') {
      SIM.log(m.sim, 'independent recovery failed: service required'); m.phase = 'service';
    }
  }
  function maintStep(m, ev) {
    const before = { phase: m.model.phase };
    send(m, ev); afterModel(m, before);
  }

  // ---- keys
  function key(m, k) {
    m.lastKey = k;
    if (m.phase === 'off') return m;
    if (m.phase === 'post') { if (['F11', 'F12', 'Delete', 'Enter'].includes(k)) m.queued.push(k); return m; }
    if (['postfail', 'service'].includes(m.phase)) { if (k === 'r' || k === 'Enter') powerCycle(m); return m; }
    if (m.phase === 'menu') {
      const go = { Enter: 'os', F11: 'life', F12: 'maint', Delete: 'setup' }[k];
      if (k === 'ArrowDown' || k === 'ArrowUp') { m.countdown = -1; const n = menuItems(m).length; m.menuIdx = (m.menuIdx + (k === 'ArrowDown' ? 1 : n - 1)) % n; return m; }
      if (k === 'Enter') { m.countdown = -1; enter(m, menuItems(m)[m.menuIdx].go); return m; }
      if (go && menuItems(m).some((i) => i.go === go)) { m.countdown = -1; enter(m, go); }
      else if (k === 'r') powerCycle(m);
      return m;
    }
    if (m.phase === 'os') { if (k === 'r') powerCycle(m); return m; }
    if (m.phase === 'life') {
      const tab = LIFE_TABS.find((t) => t[0] === k);
      if (tab) { m.tab = tab[2]; m.scroll = 0; }
      else if (k === 'Escape') { m.phase = 'menu'; m.countdown = -1; }
      else if (k === 'ArrowDown') m.scroll++;
      else if (k === 'ArrowUp') m.scroll = Math.max(0, m.scroll - 1);
      else if (k === 'r') powerCycle(m);
      return m;
    }
    if (m.phase === 'setup') {
      const n = setupItems(m).length;
      if (k === 'Escape') { m.phase = 'menu'; m.countdown = -1; }
      else if (n && k === 'ArrowDown') m.setupIdx = (m.setupIdx + 1) % n;
      else if (n && k === 'ArrowUp') m.setupIdx = (m.setupIdx + n - 1) % n;
      else if (n && k === 'ArrowRight') setupChange(m, 1);
      else if (n && k === 'ArrowLeft') setupChange(m, -1);
      else if (n && k === 'Enter') setupChange(m, 0);
      return m;
    }
    if (m.phase === 'maint') {
      const md = m.model;
      if (k === 'Escape') { if (['post', 'ready', 'recovery'].includes(md.phase)) { m.model = newModel(m); m.phase = 'menu'; m.countdown = -1; } return m; }
      if (k === 'Enter') { const a = nextAction(m); if (a) maintStep(m, a.ev); return m; }
      const f = failures(m).find((x) => x[0].toLowerCase() === String(k).toLowerCase());
      if (f) maintStep(m, f[2]);
      return m;
    }
    return m;
  }
  function enter(m, where) {
    m.phase = where; m.scroll = 0; m.setupIdx = 0;
    if (where === 'maint') { m.model = newModel(m); maintStep(m, { type: 'enter', mode: 'maintenance' }); }
    if (where === 'life') m.tab = 'live';
  }

  function hints(m) {
    const h = { off: [], post: [['F11', 'Life'], ['F12', 'Maint'], ['DEL', 'Setup']], postfail: [['R', 'Restart']], service: [['R', 'Restart']],
      menu: [['↑↓', 'Select'], ['Enter', 'Go'], ['R', 'Restart']], os: [['R', 'Restart']],
      life: [...LIFE_TABS.map((t) => [t[0], t[1]]), ['Esc', '']],
      setup: [['↑↓', 'Item'], ['←→', 'Change'], ['Enter', 'Apply'], ['Esc', 'Exit']],
      maint: [['Enter', 'Next'], ['Esc', 'Menu']] };
    return h[m.phase] || [];
  }

  const api = { create, tick, key, powerCycle, powerOff, sample, menuItems, setupItems, nextAction, failures, hints, relive,
    STEPS, LIFE_TABS, POST_MS, MENU_COUNTDOWN_MS };
  if (isNode) module.exports = api; else root.RELIVE_MACHINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
