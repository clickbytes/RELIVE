// RELIVE prototype: the views of the owner app (overview, hardware, scenarios, simulation and the world around the computer).
(function (root) {
  'use strict';
  const { h, icon } = root.RELIVE_DOM, { S, SPEEDS } = root.RELIVE_STORE;
  const V = root.RELIVE_VOCAB, HW = root.RELIVE_HW, SIM = root.RELIVE_SIM, P = root.RELIVE_PROBES, M = root.RELIVE_MACHINE, SC = root.RELIVE_SCENARIOS, EV = root.RELIVE_EVIDENCE, F = root.RELIVE_FW, NET = root.RELIVE_NET;
  const { CATALOG, SLOT_NAMES } = HW;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, a, ...k) => { const e = document.createElementNS(NS, tag); for (const [x, y] of Object.entries(a || {})) e.setAttribute(x, y); k.flat().forEach((c) => c && e.append(c)); return e; };

  const evChips = (area) => h('span', { class: 'row', style: 'gap:4px' }, EV.for(area).map((l) => h('span', { class: 'chip ev ' + l, title: EV.LABELS[l] }, l)));
  const card = (title, body, area, ico) => h('section', { class: 'card' }, h('header', {}, ico ? icon(ico) : null, h('h2', {}, title), area ? evChips(area) : null), h('div', { class: 'body stack' }, body));
  const pill = (st) => h('span', { class: 'pill ' + (st === 'OK' ? 'ok' : st === '!!' ? 'warn' : 'unk') }, st);
  const note = (text, kind) => h('div', { class: 'note ' + (kind || '') }, text);
  const btn = (label, onclick, o = {}) => h('button', { type: 'button', class: 'btn ' + (o.cls || ''), disabled: o.disabled, title: o.title, onclick }, o.icon ? icon(o.icon) : null, label);

  // ---- ring
  function ring(frac, label) {
    const r = 46, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0));
    return svg('svg', { class: 'ring', viewBox: '0 0 110 110', role: 'img', 'aria-label': label },
      svg('circle', { cx: 55, cy: 55, r, fill: 'none', stroke: 'var(--line)', 'stroke-width': 9 }),
      svg('circle', { cx: 55, cy: 55, r, fill: 'none', stroke: 'var(--acc)', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-dasharray': `${c * f} ${c}`, transform: 'rotate(-90 55 55)' }),
      (() => { const t = svg('text', { x: 55, y: 58, 'text-anchor': 'middle', fill: 'var(--text)', 'font-size': 22, 'font-weight': 700 }); t.textContent = frac == null ? 'n/a' : Math.round(f * 100) + '%'; return t; })(),
      (() => { const t = svg('text', { x: 55, y: 75, 'text-anchor': 'middle', fill: 'var(--dim)', 'font-size': 9.5 }); t.textContent = 'probes with data'; return t; })());
  }
  function spark(vals, lo, hi, color) {
    const w = 300, hh = 46, pts = vals.map((v, i) => (v == null ? null : [i * (w / Math.max(1, vals.length - 1)), hh - 3 - (hh - 6) * Math.max(0, Math.min(1, (v - lo) / (hi - lo)))]));
    const d = pts.map((p, i) => (p ? (i && pts[i - 1] ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) : '')).join('');
    return svg('svg', { viewBox: `0 0 ${w} ${hh}`, width: '100%', height: hh, role: 'img', 'aria-label': 'temperature history' }, svg('path', { d: d || 'M0 0', fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  }

  // ---- overview
  function overview() {
    const m = S.machine, s = m.sim, sm = P.summary(s), rows = sm.rows.filter((r) => !r.skip);
    const flagged = rows.filter((r) => r.state === '!!'), unk = rows.filter((r) => r.state === '--');
    const hist = m.hist, vr = hist.map((x) => (x.on ? x.vram : null)), cp = hist.map((x) => (x.on ? x.cpu : null));
    const out = [];
    out.push(card('Lifetime summary', [
      h('div', { class: 'ringwrap' }, ring(sm.coverage, 'coverage'),
        h('div', { class: 'kpis', style: 'flex:1;min-width:220px' },
          kpi(V.fmt(s.parts.cpu.onH) + ' h', 'powered'), kpi(String(sm.flags), 'worth a look'), kpi(sm.timeCoverage == null ? 'n/a' : Math.round(sm.timeCoverage * 100) + '%', 'gpu time covered'), kpi(String(s.owners), 'owners (no names)'))),
      h('div', { class: 'row' }, h('span', { class: 'chip' }, icon('clock'), SIM.dateOf(s) + ' · day ' + Math.floor(s.t / 24)), h('span', { class: 'chip ' + (s.powered ? 'ok' : 'bad') }, s.powered ? 'on' : 'off'),
        h('span', { class: 'chip' }, s.profile + ' load'), h('span', { class: 'chip' }, icon('thermo'), s.ambient + '°C room'))], 'overview', 'shield'));
    if (S.focus) out.push(card('Selected part', h('ul', { class: 'list' }, (RELIVE_BOARD.groups(P.evaluate(s))[S.focus] || []).map(rowLi)), 'overview', 'info'));
    out.push(card(`Worth a look (${flagged.length})`, flagged.length ? h('ul', { class: 'list' }, flagged.map(rowLi)) : note('Nothing stands out. A good report is a boring one.', 'ok'), 'overview', 'warn'));
    out.push(card(`Unknown, not guessed (${unk.length})`, unk.length ? h('ul', { class: 'list' }, unk.map(rowLi)) : note('Every probe returned data.'), 'overview', 'info'));
    out.push(card('Temperatures now', [h('div', {}, h('span', { class: 'muted' }, 'GPU memory'), spark(vr, 20, 110, 'var(--warn)')), h('div', {}, h('span', { class: 'muted' }, 'CPU'), spark(cp, 20, 110, 'var(--info)'))], 'overview', 'thermo'));
    return h('div', { class: 'stack' }, out);
  }
  const kpi = (b, t) => h('div', { class: 'kpi' }, h('b', {}, b), h('span', {}, t));
  const rowLi = (r) => h('li', {}, h('span', { class: 'lab' }, r.label), h('span', { class: 'val' }, r.result, h('span', { class: 'muted' }, ' · ' + r.source)), pill(r.state));

  // ---- hardware (builder; replaced by the visual builder in a later step)
  const opts = (cat, none) => [...(none ? [[null, none]] : []), ...Object.entries(cat).map(([id, p]) => [id, p.name])];
  function field(label, options, current, onchange, relive) {
    const sel = h('select', { 'aria-label': label, onchange: (e) => onchange(e.target.value || null) }, options.map(([v, t]) => h('option', { value: v || '', selected: v === current }, t)));
    return h('label', { class: 'field' }, h('span', { class: 'row', style: 'gap:6px' }, label, relive == null ? null : h('span', { class: 'chip ' + (relive ? 'ok' : '') }, relive ? 'RELIVE' : 'no RELIVE')), sel);
  }
  function hardware() {
    const d = S.draft, errs = HW.buildErrors(d), set = (k, v) => { d[k] = v; S.emit(); };
    const f = [field('Board', opts(CATALOG.board), d.board, (v) => set('board', v), CATALOG.board[d.board] && CATALOG.board[d.board].relive),
      field('Processor', opts(CATALOG.cpu), d.cpu, (v) => set('cpu', v))];
    SLOT_NAMES.forEach((n, i) => f.push(field('Memory ' + n, opts(CATALOG.ram, 'empty'), d.ram[i], (v) => { d.ram[i] = v; S.emit(); }, d.ram[i] ? CATALOG.ram[d.ram[i]].relive : null)));
    f.push(field('Graphics', opts(CATALOG.gpu), d.gpu, (v) => set('gpu', v), CATALOG.gpu[d.gpu].power ? CATALOG.gpu[d.gpu].relive : null), field('Drive', opts(CATALOG.disk), d.disk[0], (v) => { d.disk = [v]; S.emit(); }), field('Power supply', opts(CATALOG.psu), d.psu, (v) => set('psu', v)));
    const p = errs.length ? null : HW.post(d);
    return card('Build a computer', [h('div', { class: 'fields' }, f),
      h('div', { class: 'row' }, btn('Build and power on', () => S.start(JSON.parse(JSON.stringify(d)), { seed: 1, profile: 'home', ambient: 24 }, 'custom build', null), { cls: 'primary', disabled: errs.length > 0, icon: 'play' }),
        btn('Copy a link to this build', shareLink, { icon: 'link' }), btn('Default build', () => { S.draft = HW.defaultBuild(); S.emit(); })),
      errs.map((e) => note('✗ ' + e.msg, 'bad')),
      p ? note(p.ok ? `✓ It would start: ${V.fmt(p.memoryMB)} MB at ${p.memorySpeed} MT/s, ${p.reliveParts.length} RELIVE source(s).` : `⚠ It assembles, but POST would stop: ${p.reason}.`, p.ok ? 'ok' : 'warn') : null,
      p && p.warnings ? p.warnings.map((w) => note('⚠ ' + w, 'warn')) : null,
      note('A part without RELIVE has no lifetime counters: its numbers are unknown, not zero. A link carries the parts only, never any history.')], 'hardware', 'board');
  }
  function shareLink() {
    history.replaceState(null, '', '#b=' + btoa(JSON.stringify(S.draft)));
    (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => { S.flash = 'Link copied.'; S.emit(); }, () => { S.flash = 'The link is in the address bar.'; S.emit(); });
  }

  // ---- scenarios
  function scenarios() {
    return h('div', { class: 'stack' }, h('div', { class: 'scn' }, SC.SCENARIOS.map((s) => h('section', { class: 'card' }, h('div', { class: 'body' },
      h('div', { class: 'row between' }, h('h3', {}, `${s.id} · ${s.name}`), S.scenario === s.id ? h('span', { class: 'chip ok' }, 'loaded') : null),
      h('p', {}, s.blurb), h('p', { class: 'ok' }, icon('info'), ' ', s.watch), s.tryIt ? h('p', {}, h('b', {}, 'Try: '), s.tryIt) : null,
      btn(S.scenario === s.id ? 'Restart' : 'Load and power on', () => S.start(s.build, { ...s.opts, schedule: s.schedule }, s.name, s.id), { cls: S.scenario === s.id ? '' : 'primary', icon: 'play' }))))),
      note('A scenario sets the hardware, its past, and events that happen while it runs. Loading one replaces the current computer.'));
  }

  // ---- simulation
  const EVENTS = [
    ['Power loss', { type: 'powerLoss' }, 'bolt'], ['Heat wave 35°C', { type: 'ambient', c: 35 }, 'thermo'], ['Cool room 22°C', { type: 'ambient', c: 22 }, 'thermo'],
    ['GPU sensor fails', { type: 'sensorFail', part: 'gpu' }, 'warn'], ['GPU sensor repaired', { type: 'sensorRepair', part: 'gpu' }, 'check'], ['Replace the GPU fan', { type: 'repair', what: 'fan' }, 'wrench'],
    ['Sell the computer', { type: 'sell' }, 'tag'], ['Seller resets counters', { type: 'resetCounters' }, 'cross'], ['Move GPU to a PC without RELIVE', { type: 'gpuAway', away: true }, 'gpu'], ['Move GPU back', { type: 'gpuAway', away: false }, 'gpu'],
  ];
  function simulation() {
    const s = S.machine.sim;
    return h('div', { class: 'stack' },
      card('Time', [h('div', { class: 'row' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'Speed' }, SPEEDS.map(([l, v]) => h('button', { type: 'button', 'aria-pressed': S.speed === v, onclick: () => S.setSpeed(v) }, l))),
        btn(s.powered ? 'Power off' : 'Power on', () => S.power(!s.powered), { icon: 'bolt' })),
        h('div', { class: 'row' }, h('label', { class: 'field' }, 'Workload', h('select', { onchange: (e) => S.fire({ type: 'workload', profile: e.target.value }) }, Object.keys(SIM.PROFILES).map((p) => h('option', { value: p, selected: p === s.profile }, p === 'off' ? 'off (powered, idle)' : p)))),
          h('label', { class: 'field', style: 'flex:1;min-width:180px' }, `Room temperature: ${s.ambient}°C`, h('input', { type: 'range', min: 10, max: 45, value: s.ambient, 'aria-label': 'Room temperature', oninput: (e) => S.fire({ type: 'ambient', c: +e.target.value }) })),
          h('label', { class: 'field' }, h('input', { type: 'checkbox', checked: !S.noAuto, onchange: (e) => { S.noAuto = !e.target.checked; S.machine.noAuto = S.noAuto; } }), ' boot menu counts down to the OS'))], 'simulation', 'clock'),
      card('Events', h('div', { class: 'row' }, EVENTS.map(([l, ev, ic]) => btn(l, () => S.fire(ev), { icon: ic, cls: 'sm' }))), 'simulation', 'bolt'),
      ...world(),
      card('Journal', h('pre', { class: 'log', 'aria-live': 'polite' }, s.journal.slice(-14).map((e) => `${SIM.dateOf(s, e.t)}  ${e.text}`).join('\n')), 'simulation', 'list'));
  }

  // ---- the world around the computer: what the BIOS finds when it looks (network, files, platform). Nothing here is a BIOS setting.
  const STAGES = [['', 'no'], ['read', 'while reading the file'], ['download', 'while downloading'], ['verify', 'while verifying'], ['copy', 'while writing the candidate (B-04)'], ['switch', 'while switching the active image (B-05)'], ['selftest', 'before the self-test confirms (B-05)']];
  function world() {
    const s = S.machine.sim, fw = F.ensure(s), n = NET.ensure(s), act = (fn) => () => { if (S.guard()) return; fn(); S.emit(); };
    const tog = (label, on, fn, title) => h('label', { class: 'row', style: 'gap:6px', title }, h('input', { type: 'checkbox', checked: on, onchange: act(() => fn(!on)) }), label);
    return [
      card('Network outside the computer', [h('div', { class: 'row' }, tog('Cable plugged in', n.cable, (v) => { n.cable = v; }), tog('Router gives addresses (DHCP)', n.dhcpUp, (v) => { n.dhcpUp = v; }), tog('Names resolve (DNS)', n.dnsUp, (v) => { n.dnsUp = v; }),
        h('label', { class: 'field' }, 'Link speed', h('select', { 'aria-label': 'Link speed', onchange: (e) => { n.speedMBs = +e.target.value; S.emit(); } }, [[2, 'slow (2 MB/s)'], [8, 'home (8 MB/s)'], [40, 'fast (40 MB/s)']].map(([v, t]) => h('option', { value: v, selected: v === n.speedMBs }, t))))),
        h('div', { class: 'row' }, Object.keys(n.mirrors).map((k) => tog(`${F.SOURCES[k].label} answers`, n.mirrors[k], (v) => { n.mirrors[k] = v; }))),
        note('The firmware network stack is a BIOS setting (Advanced › Network Stack, off by default). These are the facts it meets when it is on.')], 'simulation', 'link'),
      card('Package files on this disk', [h('div', { class: 'row' }, Object.entries(F.PACKAGES).map(([id, p]) => tog(p.name, fw.localFiles.includes(id), (v) => { fw.localFiles = v ? [...fw.localFiles, id] : fw.localFiles.filter((x) => x !== id); }, p.notes))),
        note('F12 › Check for updates finds these without a network. Altered, damaged and faulty files are here to be refused or to fail.')], 'packages', 'box'),
      card('Platform and operating system', [h('div', { class: 'row' }, tog('The platform reports its exact board revision', fw.revKnown, (v) => { fw.revKnown = v; }), tog('The disk is encrypted by the OS', fw.settings.diskEncryption, (v) => { fw.settings.diskEncryption = v; }),
        tog('The board has no working independent recovery', fw.noRecovery, (v) => { fw.noRecovery = v; }), btn('The OS queues a firmware update', act(() => F.queueOsCapsule(s)), { cls: 'sm', icon: 'warn' })),
        h('label', { class: 'field' }, 'Rehearse a power loss during the next update', h('select', { 'aria-label': 'Power loss during the update', onchange: (e) => { fw.inject = e.target.value ? { stage: e.target.value } : null; S.emit(); } }, STAGES.map(([v, t]) => h('option', { value: v, selected: (fw.inject ? fw.inject.stage : '') === v }, t)))),
        note('A rehearsal in the model, not a recorded run: the power fails once, at that moment of the first item. The power button and "Power loss" above work at any moment too.')], 'firmware', 'shield'),
      root.RELIVE_VIEWS.profileCard ? root.RELIVE_VIEWS.profileCard(fw) : null,
    ];
  }

  const TABS = [['overview', 'Overview', 'shield', overview], ['hardware', 'Hardware', 'board', hardware], ['scenarios', 'Scenarios', 'list', scenarios], ['simulation', 'Simulation', 'clock', simulation]];
  root.RELIVE_VIEWS = { TABS, replace(id, fn) { const t = TABS.find((x) => x[0] === id); if (t) t[3] = fn; }, register(id, label, ico, fn, after) { const at = after ? TABS.findIndex((t) => t[0] === after) + 1 : TABS.length; TABS.splice(at, 0, [id, label, ico, fn]); } };
})(window);
