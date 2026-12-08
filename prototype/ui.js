// RELIVE prototype: the page. One window (640x480 text screen) and one panel (build, scenarios,
// simulation, update). Real time drives the simulation; nothing is read from the computer it runs on.
(function () {
  'use strict';
  const V = RELIVE_VOCAB, HW = RELIVE_HW, SIM = RELIVE_SIM, M = RELIVE_MACHINE, S = RELIVE_SCREENS, SC = RELIVE_SCENARIOS;
  const { CATALOG, SLOT_NAMES } = HW;

  const $ = (id) => document.getElementById(id);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => e.append(c && c.nodeType ? c : document.createTextNode(c == null ? '' : String(c))));
    return e;
  }

  const SPEEDS = [['pause', 0], ['1 h / s', 1], ['1 day / s', 24], ['1 week / s', 168]];
  const state = { machine: null, speed: 1, tab: 'build', draft: null, scenario: null, hist: 0, noAuto: true, flash: '' };
  const term = RELIVE_TERM.create($('screen'));

  // ---- the machine
  function start(build, opts, name, scenario) {
    state.machine = M.create({ build, ...opts, name, noAuto: state.noAuto });
    state.scenario = scenario || null; state.draft = JSON.parse(JSON.stringify(build));
    state.flash = ''; renderAll();
  }
  function startScenario(sc) { start(sc.build, { ...sc.opts, schedule: sc.schedule }, sc.name, sc.id); }

  // ---- window input
  const KEYPAD = [['Esc', 'Escape'], ['Enter', 'Enter'], ['←', 'ArrowLeft'], ['↑', 'ArrowUp'], ['↓', 'ArrowDown'], ['→', 'ArrowRight'], ['DEL', 'Delete'],
    ['F1', 'F1'], ['F2', 'F2'], ['F3', 'F3'], ['F4', 'F4'], ['F5', 'F5'], ['F6', 'F6'], ['F9', 'F9'], ['F11', 'F11'], ['F12', 'F12'], ['R', 'r'], ['N', 'N'], ['C', 'C'], ['P', 'P'], ['X', 'X']];
  KEYPAD.forEach(([label, k]) => $('keys').append(h('button', { type: 'button', title: 'Send ' + label + ' to the window', onclick: () => { send(k); $('screen').focus(); } }, label)));
  function send(k) {
    if (k === 't') { term.cycleTheme(); document.body.style.background = ''; return paint(); }
    if (k === 's') { document.body.classList.toggle('crt'); return; }
    M.key(state.machine, k); paint(); refreshPanel();
  }
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.target.tagName === 'BUTTON' && !(e.key.startsWith('F') && e.key.length > 1)) return;
    let k = e.key;
    if (k.length === 1) k = k.toLowerCase() === 'n' || k.toLowerCase() === 'c' || k.toLowerCase() === 'p' || k.toLowerCase() === 'x' ? k.toUpperCase() : k.toLowerCase();
    if (!/^(F\d+|Enter|Escape|Delete|Arrow(Up|Down|Left|Right)|[a-zA-Z])$/.test(k)) return;
    e.preventDefault(); send(k);
  });
  $('screen').addEventListener('click', () => $('screen').focus());

  function paint() { S.draw(term, state.machine); term.paint(); }

  // ---- panel
  const TABS = [['build', 'Hardware'], ['scenarios', 'Scenarios'], ['sim', 'Simulation'], ['update', 'BIOS update']];
  function renderTabs() {
    $('tabs').replaceChildren(...TABS.map(([id, label]) => h('button', { type: 'button', role: 'tab', class: state.tab === id ? 'on' : '', 'aria-selected': state.tab === id, onclick: () => { state.tab = id; renderTabs(); renderPanel(); } }, label)));
  }
  const badge = (relive) => h('span', { class: 'badge ' + (relive ? 'yes' : 'no') }, relive ? 'RELIVE ✓' : 'no RELIVE');
  function select(label, key, options, current, onchange, reliveOf) {
    const sel = h('select', { 'aria-label': label, onchange: (e) => onchange(e.target.value || null) }, options.map(([v, text]) => h('option', { value: v || '', selected: v === current }, text)));
    const rv = reliveOf ? reliveOf(current) : null;
    return h('label', {}, label, rv == null ? '' : badge(rv), sel);
  }
  const opts = (cat, none) => [...(none ? [[null, none]] : []), ...Object.entries(cat).map(([id, p]) => [id, p.name])];

  function panelBuild() {
    const d = state.draft, errs = HW.buildErrors(d), out = h('div');
    const grid = h('div', { class: 'grid' });
    const set = (k, v) => { d[k] = v; renderPanel(); };
    grid.append(select('Board', 'board', opts(CATALOG.board), d.board, (v) => set('board', v), (id) => CATALOG.board[id] && CATALOG.board[id].relive));
    grid.append(select('Processor', 'cpu', opts(CATALOG.cpu), d.cpu, (v) => set('cpu', v), () => null));
    SLOT_NAMES.forEach((n, i) => grid.append(select('Memory ' + n, 'ram' + i, opts(CATALOG.ram, 'empty'), d.ram[i], (v) => { d.ram[i] = v; renderPanel(); }, (id) => (id ? CATALOG.ram[id].relive : null))));
    grid.append(select('Graphics', 'gpu', opts(CATALOG.gpu), d.gpu, (v) => set('gpu', v), (id) => CATALOG.gpu[id] && CATALOG.gpu[id].power ? CATALOG.gpu[id].relive : null));
    grid.append(select('Drive', 'disk', opts(CATALOG.disk), d.disk[0], (v) => { d.disk = [v]; renderPanel(); }, () => null));
    grid.append(select('Power supply', 'psu', opts(CATALOG.psu), d.psu, (v) => set('psu', v), () => null));
    out.append(grid);
    out.append(h('div', { class: 'row' },
      h('button', { type: 'button', disabled: errs.length > 0, onclick: () => start(JSON.parse(JSON.stringify(d)), { seed: 1, profile: 'home', ambient: 24 }, 'custom build', null) }, 'Build and power on'),
      h('button', { type: 'button', onclick: shareLink }, 'Copy a link to this build'),
      h('button', { type: 'button', onclick: () => { state.draft = HW.defaultBuild(); renderPanel(); } }, 'Reset to the default build')));
    errs.forEach((e) => out.append(h('p', { class: 'err' }, '✗ ' + e.msg)));
    if (!errs.length) {
      const p = HW.post(d);
      out.append(h('p', { class: p.ok ? 'yes' : 'warn' }, p.ok ? `✓ This build would start: ${V.fmt(p.memoryMB)} MB at ${p.memorySpeed} MT/s, ${p.reliveParts.length} RELIVE source(s).` : `⚠ It assembles, but POST would stop: ${p.reason}.`));
      (p.warnings || []).forEach((w) => out.append(h('p', { class: 'warn' }, '⚠ ' + w)));
    }
    out.append(h('p', { class: 'no' }, 'A part marked "no RELIVE" has no lifetime counters. Its numbers are unknown, not zero. Building a new computer starts a new life; the link keeps only the parts, not any history.'));
    return out;
  }
  function shareLink() {
    const code = btoa(JSON.stringify(state.draft));
    history.replaceState(null, '', '#b=' + code);
    const url = location.href;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => flash('Link copied.'), () => flash('Link is in the address bar.'));
  }
  function flash(t) { state.flash = t; renderPanel(); setTimeout(() => { state.flash = ''; if (state.tab === 'build') renderPanel(); }, 2500); }

  function panelScenarios() {
    const out = h('div');
    SC.SCENARIOS.forEach((s) => out.append(h('div', { class: 'card' },
      h('h3', {}, `${s.id} · ${s.name}`), h('p', {}, s.blurb), h('p', { class: 'yes' }, 'Watch: ' + s.watch), s.tryIt ? h('p', {}, 'Try: ' + s.tryIt) : '',
      h('button', { type: 'button', class: state.scenario === s.id ? 'on' : '', onclick: () => startScenario(s) }, state.scenario === s.id ? 'Restart this scenario' : 'Load and power on'))));
    out.append(h('p', { class: 'no' }, 'A scenario sets the hardware, its past, and events that happen while it runs. Loading one replaces the current computer.'));
    return out;
  }

  const EVENTS = [
    ['Power loss', { type: 'powerLoss' }, 'The computer loses power: the screen goes dark, the log notes a hard shutdown and the last hours of counters are lost.'],
    ['Heat wave (35°C)', { type: 'ambient', c: 35 }], ['Cool room (22°C)', { type: 'ambient', c: 22 }],
    ['GPU sensor fails', { type: 'sensorFail', part: 'gpu' }], ['GPU sensor repaired', { type: 'sensorRepair', part: 'gpu' }],
    ['Replace the GPU fan', { type: 'repair', what: 'fan' }],
    ['Sell the computer', { type: 'sell' }], ['Seller resets counters', { type: 'resetCounters' }],
    ['Move GPU to a PC without RELIVE', { type: 'gpuAway', away: true }], ['Move GPU back', { type: 'gpuAway', away: false }],
  ];
  function panelSim() {
    const m = state.machine, s = m.sim, out = h('div');
    out.append(h('p', {}, h('span', { class: 'clock', id: 'clock' }, '')));
    out.append(h('div', { class: 'row' }, 'Speed: ', SPEEDS.map(([l, v]) => h('button', { type: 'button', class: state.speed === v ? 'on' : '', onclick: () => { state.speed = v; renderPanel(); } }, l)),
      h('button', { type: 'button', onclick: () => { if (s.powered) { M.powerOff(m); SIM.apply(s, { type: 'power', on: false }); } else { SIM.apply(s, { type: 'power', on: true }); M.powerCycle(m); } paint(); renderPanel(); } }, s.powered ? 'Power off' : 'Power on')));
    out.append(h('div', { class: 'row' },
      h('label', {}, 'Workload ', h('select', { onchange: (e) => SIM.apply(s, { type: 'workload', profile: e.target.value }) },
        Object.keys(SIM.PROFILES).map((p) => h('option', { value: p, selected: p === s.profile }, p === 'off' ? 'off (idle, powered)' : p)))),
      h('label', {}, 'Room temperature ', h('input', { type: 'range', min: 10, max: 45, value: s.ambient, 'aria-label': 'Room temperature', oninput: (e) => { SIM.apply(s, { type: 'ambient', c: +e.target.value }); } })),
      h('label', {}, h('input', { type: 'checkbox', checked: !state.noAuto, onchange: (e) => { state.noAuto = !e.target.checked; m.noAuto = state.noAuto; } }), ' boot menu counts down to the OS')));
    out.append(h('div', { class: 'row' }, 'Events: ', EVENTS.map(([l, ev, tip]) => h('button', { type: 'button', title: tip || l, onclick: () => fire(ev) }, l))));
    out.append(h('pre', { id: 'journal', 'aria-label': 'Journal' }, ''));
    return out;
  }
  function fire(ev) {
    try { SIM.apply(state.machine.sim, ev); } catch (e) { state.flash = e.message; }
    paint(); refreshPanel();
  }

  function panelUpdate() {
    const m = state.machine, out = h('div');
    const board = CATALOG.board[m.sim.build.board];
    out.append(h('p', {}, `BIOS version ${m.sim.parts.board.version} · updates via RELIVE: ${m.sim.parts.board.biosUpdates} · recoveries: ${m.sim.parts.board.recoveries}`));
    if (!board.relive) { out.append(h('p', { class: 'warn' }, 'This board has no RELIVE: there is no maintenance path to demonstrate. Choose another board in the Hardware tab.')); return out; }
    out.append(h('p', { class: 'no' }, 'The same workflow as the classic page, inside the window: restart, press F12 at the boot menu, and step through it with Enter. Failures are offered at the points where they can happen.'));
    out.append(h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => { SIM.apply(m.sim, { type: 'power', on: true }); M.powerCycle(m); m.queued.push('F12'); paint(); renderPanel(); } }, 'Restart and open Maintenance (F12)')));
    const a = m.phase === 'maint' ? M.nextAction(m) : null, f = m.phase === 'maint' ? M.failures(m) : [];
    out.append(h('div', { class: 'row' },
      h('button', { type: 'button', disabled: !a, onclick: () => send('Enter') }, a ? 'Next: ' + a.label : 'Next step (open Maintenance first)'),
      f.map(([k, l]) => h('button', { type: 'button', onclick: () => send(k) }, `${k}: ${l}`))));
    out.append(h('pre', { id: 'mlog' }, ''));
    return out;
  }

  function renderPanel() {
    const p = $('panel'); p.replaceChildren({ build: panelBuild, scenarios: panelScenarios, sim: panelSim, update: panelUpdate }[state.tab]());
    if (state.flash) p.append(h('p', { class: 'warn' }, state.flash));
    refreshPanel();
  }
  // Live parts of the panel, refreshed without rebuilding its controls.
  function refreshPanel() {
    const m = state.machine, s = m.sim;
    const c = $('clock'); if (c) c.textContent = `${SIM.dateOf(s)} · day ${Math.floor(s.t / 24)} · ${V.fmt(s.parts.cpu.onH)} h powered · ${s.powered ? 'on' : 'OFF'}`;
    const j = $('journal'); if (j) { j.textContent = s.journal.slice(-14).map((e) => `${SIM.dateOf(s, e.t)}  ${e.text}`).join('\n'); }
    const l = $('mlog'); if (l) l.textContent = (m.model.log.slice(-8).join('\n') || 'No maintenance session yet.') + (m.notes.length ? '\n\n' + m.notes[m.notes.length - 1] : '');
  }
  function renderAll() { renderTabs(); renderPanel(); paint(); }

  // ---- real time
  let last = performance.now(), acc = 0, sampleAcc = 0, panelAcc = 0, fired = 0;
  setInterval(() => {
    const now = performance.now(), dt = Math.min(500, now - last); last = now;
    const m = state.machine;
    if (state.speed > 0) { // a computer that is off still ages on the calendar, and scheduled events still fire
      SIM.advance(m.sim, state.speed * dt / 1000, () => { fired++; });
    }
    M.tick(m, dt);
    sampleAcc += dt; if (sampleAcc >= 400) { sampleAcc = 0; if (state.speed > 0 || !m.hist.length) M.sample(m); }
    paint();
    panelAcc += dt; if (panelAcc >= 400) { panelAcc = 0; refreshPanel(); }
  }, 100);

  // ---- start: a link may carry a build; otherwise the first scenario
  try {
    const q = /#b=([^&]+)/.exec(location.hash);
    if (q) {
      const b = JSON.parse(atob(q[1]));
      if (!HW.buildErrors(b).length) { start(b, { seed: 1, profile: 'home', ambient: 24 }, 'linked build', null); state.tab = 'build'; renderAll(); return; }
    }
  } catch (e) { /* a broken link falls back to the first scenario */ }
  startScenario(SC.SCENARIOS[0]);
  state.tab = 'scenarios'; renderTabs(); renderPanel();

  // for screenshots and demos: ?tab=sim&key=F11,F3&speed=24&run=200&theme=amber
  const q = new URLSearchParams(location.search);
  if (q.get('tab')) { state.tab = q.get('tab'); renderTabs(); renderPanel(); }
  if (q.get('speed')) state.speed = +q.get('speed');
  if (q.get('theme') && term.THEME_ORDER.includes(q.get('theme'))) term.theme = q.get('theme');
  if (q.get('scenario') && SC.byId(q.get('scenario'))) startScenario(SC.byId(q.get('scenario')));
  if (q.get('post')) M.tick(state.machine, +q.get('post'));
  else if (q.get('key') || q.get('run')) { M.tick(state.machine, M.POST_MS + 10); }
  if (q.get('run')) { SIM.advance(state.machine.sim, +q.get('run')); for (let i = 0; i < 40; i++) { SIM.advance(state.machine.sim, +q.get('run') / 400); M.sample(state.machine); } }
  (q.get('key') || '').split(',').filter(Boolean).forEach((k) => M.key(state.machine, k));
  if (q.get('tab') || q.get('key') || q.get('run') || q.get('post')) { renderTabs(); renderPanel(); }
  paint();
})();
