// RELIVE prototype: the page. Real time drives the simulation; nothing is read from the computer it runs on.
(function () {
  'use strict';
  const { $, h, icon } = RELIVE_DOM, { S, SPEEDS } = RELIVE_STORE, V = RELIVE_VIEWS;
  const HW = RELIVE_HW, SIM = RELIVE_SIM, M = RELIVE_MACHINE, SCR = RELIVE_SCREENS, SC = RELIVE_SCENARIOS, TL = RELIVE_TIMELINE, EV = RELIVE_EVIDENCE;
  const term = RELIVE_TERM.create($('screen'));

  // ---- window
  const KEYPAD = [['Esc', 'Escape'], ['Enter', 'Enter'], ['←', 'ArrowLeft'], ['↑', 'ArrowUp'], ['↓', 'ArrowDown'], ['→', 'ArrowRight'], ['DEL', 'Delete'],
    ['F1', 'F1'], ['F2', 'F2'], ['F3', 'F3'], ['F4', 'F4'], ['F5', 'F5'], ['F6', 'F6'], ['F7', 'F7'], ['F9', 'F9'], ['F10', 'F10'], ['F11', 'F11'], ['F12', 'F12'], ['R', 'r'], ['N', 'N'], ['C', 'C'], ['P', 'P'], ['X', 'X']];
  KEYPAD.forEach(([label, k]) => $('keys').append(h('button', { type: 'button', title: 'Send ' + label + ' to the window', onclick: () => { winKey(k); $('screen').focus(); } }, label)));
  const MO = RELIVE_MODERN; let hits = [];
  function winKey(k) {
    if (k === 't') { if (S.retro) term.cycleTheme(); else MO.cycleAccent(); return paintWindow(); }
    if (k === 's') { document.body.classList.toggle('crt'); return; }
    S.key(k);
  }
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.target.tagName === 'BUTTON' && !/^F\d+$/.test(e.key)) return;
    if (e.target.closest && e.target.closest('dialog')) return;
    let k = e.key; if (k.length === 1) k = 'ncpx'.includes(k.toLowerCase()) ? k.toUpperCase() : k.toLowerCase();
    if (!/^(F\d+|Enter|Escape|Delete|Arrow(Up|Down|Left|Right)|[a-zA-Z])$/.test(k)) return;
    e.preventDefault(); winKey(k);
  });
  $('screen').addEventListener('click', () => $('screen').focus());
  function paintWindow() {
    const cv = $('screen');
    if (S.retro) { if (cv.width !== 640) { cv.width = 640; cv.height = 480; } SCR.draw(term, S.machine); term.paint(); hits = []; }
    else { if (cv.width !== MO.W) { cv.width = MO.W; cv.height = MO.H; } hits = MO.draw(cv.getContext('2d'), S.machine, performance.now()); }
    $('led').className = 'led' + (S.machine.sim.powered && S.machine.phase !== 'off' ? ' on' : '');
  }
  $('screen').addEventListener('mousemove', (e) => { const cv = $('screen'), r = cv.getBoundingClientRect(); cv.style.cursor = !S.retro && MO.keyAt(hits, (e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height) ? 'pointer' : 'default'; });
  $('screen').addEventListener('click', (e) => {
    if (S.retro) return; const cv = $('screen'), r = cv.getBoundingClientRect(), k = MO.keyAt(hits, (e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height);
    if (k && !S.guard()) { MO.click(S.machine, k); S.emit(); }
  });
  $('retroBtn').onclick = () => { S.retro = !S.retro; document.body.classList.toggle('retro', S.retro); $('retroBtn').setAttribute('aria-pressed', String(S.retro)); paintWindow(); };

  // ---- owner app
  let lastTab = null;
  function renderTabs() {
    $('tabs').replaceChildren(...V.TABS.map(([id, label, ico]) => h('button', { type: 'button', role: 'tab', 'aria-selected': S.tab === id, onclick: () => { S.tab = id; S.emit(); } }, icon(ico), label)));
  }
  function renderPanel() {
    const t = V.TABS.find((x) => x[0] === S.tab) || V.TABS[0];
    $('panel').replaceChildren(t[3]()); lastTab = S.tab;
  }
  function renderBoard() {
    const b = $('board'); if (b.contains(document.activeElement) && document.activeElement !== document.body) return;
    b.replaceChildren(RELIVE_BOARD.render(S)); const d = RELIVE_BOARD.detail(S); if (d) b.append(d);
  }
  function renderTime() {
    const s = S.machine.sim, span = TL.span(S.tl), r = $('scrub');
    r.max = String(Math.max(1, Math.round(span))); if (!dragging) r.value = String(Math.round(S.viewing() ? s.t : span));
    $('clock').textContent = `${SIM.dateOf(s)} · day ${Math.floor(s.t / 24)} · ${s.powered ? 'on' : 'OFF'}`;
    const v = $('viewing'); v.replaceChildren();
    if (S.viewing()) v.append(h('span', { class: 'viewing' }, icon('back'), ' viewing the past'), h('button', { class: 'btn sm', type: 'button', onclick: S.backToNow }, 'Back to now'), h('button', { class: 'btn sm primary', type: 'button', onclick: S.continueHere }, icon('fork'), 'Continue from here'));
    [...document.querySelectorAll('#speeds button')].forEach((b, i) => b.setAttribute('aria-pressed', S.speed === SPEEDS[i][1]));
  }
  function renderAll() { renderTabs(); renderPanel(); renderBoard(); renderTime(); paintWindow(); toast(); }

  let dragging = false;
  $('speeds').replaceChildren(...SPEEDS.map(([l, v]) => h('button', { type: 'button', 'aria-pressed': S.speed === v, onclick: () => S.setSpeed(v) }, l)));
  const scrub = $('scrub');
  scrub.addEventListener('pointerdown', () => { dragging = true; }); window.addEventListener('pointerup', () => { dragging = false; });
  scrub.addEventListener('input', () => S.scrub(+scrub.value));

  let toastT = 0;
  function toast() {
    const t = $('toast'); if (!S.flash) { t.hidden = true; return; }
    t.hidden = false; t.textContent = S.flash; clearTimeout(toastT); const msg = S.flash; toastT = setTimeout(() => { if (S.flash === msg) { S.flash = ''; t.hidden = true; } }, 3500);
  }

  // ---- top bar
  $('themeBtn').onclick = () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'light' ? 'dark' : 'light'; };
  $('crtBtn').onclick = () => document.body.classList.toggle('crt');
  $('evBtn').onclick = () => $('evDialog').showModal();
  $('evDialog').append(h('h2', {}, 'What kind of evidence is this?'), h('p', { class: 'muted' }, 'Every card shows the labels of the project. Nothing in this prototype was measured on hardware.'),
    ...Object.entries(EV.LABELS).map(([k, t]) => h('p', {}, h('span', { class: 'chip ev ' + k }, k), ' ', t)), h('button', { class: 'btn', type: 'button', onclick: () => $('evDialog').close() }, 'Close'));

  S.on(renderAll);

  // ---- real time
  let last = performance.now(), acc = 0;
  setInterval(() => {
    const now = performance.now(), dt = Math.min(500, now - last); last = now;
    S.tick(dt);
    if (!S.viewing()) { acc += dt; if (acc >= 400) { acc = 0; M.sample(S.machine); } }
    paintWindow();
    refreshLive();
  }, 100);
  let live = 0;
  function refreshLive() {
    live++; if (live % 5) return; // every 500 ms
    renderTime();
    if (S.tab === 'overview') { renderPanel(); renderBoard(); }
    else if (S.tab === 'simulation') { const pre = document.querySelector('#panel pre.log'); if (pre) { const s = S.machine.sim; pre.textContent = s.journal.slice(-14).map((e) => `${SIM.dateOf(s, e.t)}  ${e.text}`).join('\n'); } }
    if (S.tab !== 'overview') renderBoard();
  }

  // ---- start: a link may carry a build; otherwise the first scenario
  const q = new URLSearchParams(location.search);
  let started = false;
  try { const m = /#b=([^&]+)/.exec(location.hash); if (m) { const b = JSON.parse(atob(m[1])); if (!HW.buildErrors(b).length) { S.start(b, { seed: 1, profile: 'home', ambient: 24 }, 'linked build', null); S.tab = 'hardware'; started = true; } } } catch (e) { /* a broken link falls back */ }
  if (!started) S.start(...(() => { const sc = SC.byId(q.get('scenario')) || SC.SCENARIOS[0]; return [sc.build, { ...sc.opts, schedule: sc.schedule }, sc.name, sc.id]; })());
  if (q.get('ui') === 'light') document.documentElement.dataset.theme = 'light';
  if (q.get('tab') && V.TABS.some((t) => t[0] === q.get('tab'))) S.tab = q.get('tab');
  if (q.get('speed')) S.speed = +q.get('speed');
  if (q.get('theme') && term.THEME_ORDER.includes(q.get('theme'))) term.theme = q.get('theme');
  if (q.get('accent') && MO.ACCENTS[q.get('accent')]) MO.state.accent = q.get('accent');
  if (q.get('retro')) { S.retro = true; document.body.classList.add('retro'); }
  if (q.get('post')) M.tick(S.machine, +q.get('post'));
  else if (q.get('key') || q.get('run')) M.tick(S.machine, M.POST_MS + 10);
  if (q.get('run')) { const n = 40, per = +q.get('run') / n; for (let i = 0; i < n; i++) { SIM.advance(S.machine.sim, per); TL.record(S.tl, S.machine.sim); M.sample(S.machine); } }
  (q.get('key') || '').split(',').filter(Boolean).forEach((k) => M.key(S.machine, k));
  renderAll();
})();
