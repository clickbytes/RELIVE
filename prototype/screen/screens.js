// RELIVE prototype: draws the machine's current phase on a text screen (80x30). No DOM.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const V = isNode ? require('../sim/vocab.js') : root.RELIVE_VOCAB;
  const HW = isNode ? require('../sim/hardware.js') : root.RELIVE_HW;
  const SIM = isNode ? require('../sim/engine.js') : root.RELIVE_SIM;
  const P = isNode ? require('../sim/probes.js') : root.RELIVE_PROBES;
  const M = isNode ? require('./machine.js') : root.RELIVE_MACHINE;
  const BIOS = isNode ? require('./bios.js') : root.RELIVE_BIOS;
  const F = isNode ? require('../sim/firmware.js') : root.RELIVE_FW;
  const FL = isNode ? require('../sim/flash.js') : root.RELIVE_FLASH;
  const { CATALOG, SLOT_NAMES } = HW;
  const { fmt } = V;
  const stateColor = (s) => (s === 'OK' ? 'ok' : s === '!!' ? 'warn' : 'unk');
  const BARS = ' ▁▂▃▄▅▆▇█';

  function draw(T, m) {
    T.clear('bg', 'fg');
    const f = { off: off, post, postfail, menu, os, bios, flash, recovery, service }[m.phase];
    f(T, m);
    return T;
  }

  function hintBar(T, m) {
    T.fill(0, 29, 80, 1, 'barBg', ' ', 'barFg');
    let x = 1;
    M.hints(m).forEach(([k, label]) => {
      const sel = m.phase === 'bios' && BIOS.page(m) === 'life' && ((M.LIFE_TABS.find((t) => t[0] === k) || [])[2] === m.tab);
      T.put(x, 29, `${k} ${label}`, sel ? 'hi' : 'barFg', sel ? 'sel' : 'barBg'); x += k.length + label.length + 3;
    });
  }

  function off(T, m) {
    T.clear('bg', 'dim');
    T.center(14, m.sim.powered ? 'no signal' : 'power off', 'dim');
    if (!m.sim.powered) T.center(16, 'use the power button below the window', 'dim');
  }

  function post(T, m) {
    const p = m.post, sim = m.sim, b = sim.build;
    const board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu], gpu = CATALOG.gpu[b.gpu];
    const frac = Math.min(1, m.ms / M.POST_MS), lines = [];
    T.put(1, 0, `Hypothetica UEFI 2.7 · ${board.firmware}  v${sim.parts.board.version} (simulated)`, 'hi');
    T.put(1, 1, 'Copyright (C) 2026 Hypothetica Systems', 'fg');
    T.put(1, 2, '(a hypothetical vendor; no real firmware)', 'dim');
    T.box(60, 0, 19, 4, 'acc', true); T.put(62, 1, '░▒▓ HYPOTHETICA', 'acc'); T.put(62, 2, `    ${board.name.split(' ')[1]} ▓▒░`, 'acc');
    lines.push(['Board', board.name, 'hi']);
    lines.push(['Processor', `${cpu.name} @ ${(sim.settings.mult / 10).toFixed(2)} GHz, ${cpu.cores} cores`, 'hi']);
    const total = p.ok ? p.memoryMB : b.ram.reduce((s, id) => s + (id ? CATALOG.ram[id].gb * 1024 : 0), 0);
    const mem = Math.floor(total * Math.min(1, frac * 1.6));
    lines.push(['Memory', total ? `${fmt(mem)} MB${mem >= total ? ' OK' : ''}${p.ok && mem >= total ? ` · ${p.memorySpeed} MT/s` : ''}` : 'none detected', total ? 'hi' : 'bad']);
    b.ram.forEach((id, i) => { if (id) lines.push(['', `${SLOT_NAMES[i]}: ${CATALOG.ram[id].name}${CATALOG.ram[id].relive ? '' : '  (no RELIVE)'}`, CATALOG.ram[id].relive ? 'fg' : 'dim']); });
    b.disk.forEach((id, i) => lines.push([i ? '' : 'Storage', CATALOG.disk[id].name, 'hi']));
    lines.push(['Graphics', b.gpu === 'none' ? (cpu.igpu ? 'processor graphics' : 'none detected') : gpu.name, b.gpu === 'none' && !cpu.igpu ? 'bad' : 'hi']);
    lines.push(['Network', 'none (offline: normal boot never needs it)', 'fg']);
    const shown = Math.min(lines.length, Math.floor(frac * (lines.length + 2)));
    lines.slice(0, shown).forEach(([k, v, c], i) => { T.put(1, 5 + i, T.fit(k, 15) + (k ? ': ' : '  '), 'fg'); T.put(18, 5 + i, v, c); });
    const y = 6 + lines.length;
    if (frac >= 1 && p.ok) {
      p.warnings.forEach((w, i) => T.put(1, y + i, 'WARNING: ' + w, 'warn'));
      const r = CATALOG.board[b.board].relive;
      T.put(1, y + p.warnings.length + 1, r ? `RELIVE maintenance layer present · ${p.reliveParts.length} source(s): ${p.reliveParts.join(', ')}` : 'RELIVE maintenance layer: not present on this board', r ? 'ok' : 'dim');
      T.put(1, y + p.warnings.length + 3, r ? 'DEL Setup   F11 RELIVE Life   F12 RELIVE Firmware Update' : 'DEL Setup', 'fg');
    }
    if (frac >= 1 && !p.ok) { T.put(1, y + 1, 'POST halted: ' + p.reason, 'bad'); }
    T.put(1, 28, `${board.firmware} · POST 0xA2 · simulated, nothing is read from this computer`, 'dim');
  }

  function postfail(T, m) {
    const p = m.post;
    T.fill(0, 0, 80, 30, 'bg', ' ', 'fg');
    T.center(8, '▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄', 'bad');
    T.center(10, `POST FAILED: ${p.code}`, 'bad');
    T.center(12, p.reason, 'hi');
    if (p.beep) T.center(14, `beep code: ${p.beep}`, 'warn');
    T.center(17, 'The computer does not start. Fix the hardware and restart.', 'fg');
    T.center(19, 'In a real computer the screen would stay black; this window explains why.', 'dim');
    hintBar(T, m);
  }

  function menu(T, m) {
    const items = M.menuItems(m), board = CATALOG.board[m.sim.build.board];
    T.put(1, 0, `Hypothetica UEFI 2.7 · ${board.firmware}  v${m.sim.parts.board.version}`, 'hi');
    T.put(0, 1, '═'.repeat(80), 'dim');
    T.center(5, 'BOOT MENU', 'acc');
    T.box(18, 7, 44, items.length + 4, 'fg', true);
    items.forEach((it, i) => {
      const sel = i === m.menuIdx;
      T.put(20, 9 + i, T.fit(`${T.fit(it.key, 6)} ${it.label}`, 40), sel ? 'hi' : 'fg', sel ? 'sel' : undefined);
    });
    const y = 9 + items.length + 3;
    if (m.countdown > 0) T.center(y, `Booting the operating system in ${Math.ceil(m.countdown / 1000)} s. Any menu key stops the countdown.`, 'warn');
    else T.center(y, 'Countdown stopped.', 'dim');
    T.center(y + 2, board.relive ? 'RELIVE is optional: the normal boot above never needs it or the network.' : 'This board has no RELIVE: only the normal boot and Setup are offered.', 'dim');
    hintBar(T, m);
  }

  function os(T, m) {
    const s = m.sim;
    T.put(1, 1, 'Hypothetica OS (simulated) · boot complete', 'hi');
    T.put(1, 3, 'Normal boot: offline, no RELIVE app was run, no network was needed.', 'ok');
    T.put(1, 5, `bios version ${s.parts.board.version} · memory ${fmt(m.post.memoryMB)} MB · ${m.post.memorySpeed} MT/s`, 'fg');
    T.put(1, 7, `date ${SIM.dateOf(s)}   uptime ${fmt(s.parts.cpu.onH)} h`, 'fg');
    T.put(1, 10, 'hypothetica login: _', 'hi');
    T.put(1, 13, 'This is where the operating system would take over (OS handoff, simulated).', 'dim');
    T.put(1, 14, 'Press R to restart the machine and open the menu again.', 'dim');
    hintBar(T, m);
  }

  function lifeHeader(T, m, sm) {
    const s = m.sim, board = CATALOG.board[s.build.board];
    T.put(1, 0, 'RELIVE Life · ' + m.name, 'hi');
    T.put(1, 2, T.fit(board.name, 38), 'fg');
    T.put(40, 2, `${SIM.dateOf(s)} · day ${Math.floor(s.t / 24)}`, 'acc');
    const cov = sm.coverage == null ? 'n/a' : Math.round(sm.coverage * 100) + '%';
    T.put(1, 3, `probes ${sm.measured}/${sm.total} · coverage ${cov}` + (sm.timeCoverage == null ? '' : ` · gpu time ${Math.round(sm.timeCoverage * 100)}%`), 'fg');
    T.put(52, 3, `${sm.flags} worth a look`, sm.flags ? 'warn' : 'ok');
    T.put(54, 0, `DEMO · hypothetical`, 'warn');
    T.put(0, 1, '═'.repeat(80), 'dim'); T.put(0, 4, '─'.repeat(80), 'dim');
  }

  function life(T, m) {
    const sm = P.summary(m.sim);
    lifeHeader(T, m, sm);
    ({ live, probes: tabProbes, ram: tabRam, timeline: tabTimeline, privacy: tabPrivacy, verify: tabVerify, help: tabHelp })[m.tab](T, m, sm);
    hintBar(T, m);
  }

  function spark(vals, lo, hi, width) {
    const v = vals.slice(-width);
    return v.map((x) => (x == null ? ' ' : BARS[Math.max(1, Math.min(8, Math.ceil(8 * (x - lo) / (hi - lo))))])).join('');
  }
  function live(T, m, sm) {
    const s = m.sim, Tm = SIM.temps(s);
    T.put(1, 5, T.fit(`workload ${s.profile} · room ${s.ambient}°C · ${s.powered ? 'on' : 'OFF'}`, 50), 'acc');
    const h = m.hist, w = 64;
    const rows = [['GPU memory °C', h.map((x) => (x.on ? x.vram : null)), 20, 110, Tm.vram], ['CPU °C', h.map((x) => (x.on ? x.cpu : null)), 20, 110, Tm.cpu],
      ['load (high share)', h.map((x) => (x.on ? x.load : null)), 0, 1, null]];
    rows.forEach(([label, vals, lo, hi, now], i) => {
      const y = 7 + i * 3;
      T.put(1, y, label + (now != null ? `  now ${Math.round(now)}` : ''), 'fg');
      T.put(1, y + 1, '│', 'dim'); T.put(2, y + 1, spark(vals, lo, hi, w), vals.some((x) => x != null && x > (hi === 1 ? 0.7 : 95)) ? 'warn' : 'ok');
      T.put(66, y + 1, `${lo}…${hi}`, 'dim');
    });
    T.put(1, 16, 'RECENT EVENTS', 'acc');
    s.journal.slice(-9).forEach((j, i) => T.put(1, 17 + i, T.fit(`${SIM.dateOf(s, j.t)}  ${j.text}`, 78), 'fg'));
    T.put(1, 27, 'Time runs while you watch: use the panel below for speed and events.', 'dim');
  }

  function tabProbes(T, m, sm) {
    T.put(1, 5, T.fit('PROBE', 20) + T.fit('SOURCE', 8) + T.fit('RESULT', 42) + 'STATE', 'acc');
    const rows = sm.rows.filter((r) => !r.skip), room = 19;
    const off = Math.min(m.scroll, Math.max(0, rows.length - room));
    rows.slice(off, off + room).forEach((r, i) => {
      const y = 6 + i;
      T.put(1, y, T.fit(r.label, 20), 'fg'); T.put(21, y, T.fit(r.source, 8), 'dim');
      T.put(29, y, T.fit(r.result, 42), r.state === '--' ? 'unk' : 'hi'); T.put(71, y, `[ ${r.state} ]`, stateColor(r.state));
    });
    T.put(0, 26, '─'.repeat(80), 'dim');
    T.put(1, 27, '[ OK ] fine  [ !! ] worth a look, not a verdict  [ -- ] unknown, not guessed', 'fg');
    if (rows.length > room) T.put(70, 26, ' more ↑↓ ', 'dim');
  }

  function tabRam(T, m) {
    const s = m.sim;
    T.put(1, 5, 'Memory slots (a module without RELIVE is unknown, not zero):', 'acc');
    SLOT_NAMES.forEach((name, i) => {
      const x = 1 + i * 19, id = s.build.ram[i], md = id && CATALOG.ram[id];
      T.box(x, 7, 18, 11, id ? (md.relive ? 'ok' : 'warn') : 'dim');
      T.put(x + 2, 8, name, 'hi');
      if (!id) { T.put(x + 2, 10, 'empty', 'dim'); return; }
      T.put(x + 2, 10, T.fit(md.name.split(' ').slice(0, 2).join(' '), 14), 'fg');
      T.put(x + 2, 11, `${md.gb} GB ${md.type}`, 'fg'); T.put(x + 2, 12, `${md.mts} MT/s`, 'fg');
      T.put(x + 2, 14, md.relive ? 'RELIVE  yes' : 'RELIVE  no', md.relive ? 'ok' : 'warn');
      T.put(x + 2, 15, md.relive ? `${fmt(s.parts.ram[i].hours)} h` : 'hours: unknown', md.relive ? 'fg' : 'unk');
      T.put(x + 2, 16, md.ecc ? 'ECC' : 'no ECC', 'dim');
    });
    T.put(1, 19, `Running at ${m.post.memorySpeed || '?'} MT/s · profile: ${s.settings.dramProfile} · voltage ${s.settings.dramV} V`, 'fg');
    (m.post.warnings || []).forEach((w, i) => T.put(1, 21 + i, 'WARNING: ' + w, 'warn'));
    T.put(1, 26, 'Only modules with RELIVE data show hours and settings in the report.', 'dim');
  }

  function tabTimeline(T, m) {
    const s = m.sim; T.put(1, 5, `Device life, as recorded (owner ${s.owners}):`, 'acc');
    const list = s.journal.slice(-19);
    list.forEach((j, i) => { const y = 6 + i; T.put(1, y, SIM.dateOf(s, j.t), 'hi'); T.put(12, y, i === list.length - 1 ? '└─' : '├─', 'dim'); T.put(15, y, T.fit(j.text, 63), 'fg'); });
    T.put(1, 26, 'Owners are only "owner 1", "owner 2": never names, accounts or places.', 'dim');
  }

  function tabPrivacy(T, m) {
    const keep = ['hours, load bands and temperatures, as totals', 'setting changes: what, when, for how long', 'repairs and updates, with dates', 'counter resets and missing intervals'];
    const never = ['location or where the device was used', 'user names, accounts, e-mail addresses', 'serial numbers, network addresses', 'programs run, files, browsing'];
    T.put(2, 6, 'RECORDED', 'ok'); keep.forEach((x, i) => T.put(4, 8 + i, '+ ' + x, 'fg'));
    T.put(2, 14, 'NEVER RECORDED', 'warn'); never.forEach((x, i) => T.put(4, 16 + i, '- ' + x, 'fg'));
    T.put(2, 22, "The report stays on the device. Export only with the owner's consent.", 'hi');
    T.put(2, 23, 'A reset at resale is itself recorded as a reset, never hidden.', 'hi');
    T.put(2, 25, `checked now: ${V.forbiddenKeys(P.evaluate(m.sim)).length} personal fields in the live report`, 'dim');
  }

  function tabVerify(T, m) {
    const s = m.sim, g = s.parts.gpu, b = s.parts.board;
    const rows = [['signature', 'valid (simulated)', 'OK'],
      ['counter resets', s.resets.length ? `${s.resets.length} recorded, last ${s.resets[s.resets.length - 1].date}` : 'none', s.resets.length ? '!!' : 'OK'],
      ['missing intervals', g.missing ? `${fmt(g.missing)} h of gpu counters, shown as missing` : 'none', g.missing ? '!!' : 'OK'],
      ['hard shutdowns', `${b.hardShutdowns}`, b.hardShutdowns > 2 ? '!!' : 'OK'],
      ['owners', `${s.owners} (no names)`, 'OK'], ['repairs', s.repairs.length ? s.repairs.map((r) => `${r.what} ${r.date}`).join(', ') : 'none', 'OK']];
    T.put(1, 5, 'What a buyer can check before paying:', 'acc');
    rows.forEach(([k, v, st], i) => { T.put(3, 7 + i * 2, T.fit(k, 20), 'fg'); T.put(24, 7 + i * 2, T.fit(v, 44), 'hi'); T.put(71, 7 + i * 2, `[ ${st} ]`, stateColor(st)); });
    T.put(1, 21, 'A valid signature shows the record was not edited after the fact.', 'dim');
    T.put(1, 22, 'It does not prove the sensors were accurate.', 'dim');
  }

  function tabHelp(T) {
    const l = [['F2 to F9', 'tabs of this report; Esc back to the boot menu'], ['↑ ↓', 'scroll the probes'],
      ['SOURCE', 'FW firmware · SPD memory module · SMART drive · SENSOR counter · LOG'], ['STATE', 'OK fine · !! worth a look, not a verdict · -- unknown'],
      ['--', 'a part without RELIVE is unknown: never zero, never guessed'], ['R', 'restart the machine'], ['T / S', 'theme / CRT lines (page keys)']];
    l.forEach(([k, v], i) => { T.put(2, 6 + i * 2, T.fit(k, 12), 'hi'); T.put(15, 6 + i * 2, v, 'fg'); });
    T.put(2, 22, 'The purpose of a workload (mining, AI training, rendering) cannot be measured:', 'warn');
    T.put(2, 23, 'the report shows the load profile and leaves the judgement to the reader.', 'warn');
  }

  // ---- the BIOS, drawn from the same view as the modern window
  const TONE = { ok: 'ok', warn: 'warn', bad: 'bad', unk: 'unk', acc: 'acc', '': 'hi' };
  function bios(T, m) {
    const v = BIOS.view(m);
    if (v.page === 'life') { life(T, m); dialog(T, v); return; }
    T.put(1, 0, `Hypothetica UEFI · ${v.mode === 'ez' ? 'EZ Mode' : 'Advanced Mode'}`, 'hi');
    T.put(40, 0, T.fit(`${v.net.text}${v.pending ? ` · ${v.pending} change(s) F10` : ''}`, 39), v.pending ? 'warn' : v.net.level === 'ok' ? 'ok' : 'dim');
    T.put(0, 1, '═'.repeat(80), 'dim');
    if (v.mode === 'adv') { let x = 1; v.tabs.forEach((t) => { T.put(x, 2, ` ${t.label} `, t.sel ? 'hi' : 'fg', t.sel ? 'sel' : undefined); x += t.label.length + 3; }); }
    else T.put(1, 2, 'EZ Mode: the essentials. F7 opens every setting.', 'dim');
    T.put(1, 3, T.fit(v.crumbs.join(' > '), 54), 'acc'); T.put(0, 4, '─'.repeat(56), 'dim');
    for (let y = 2; y < 28; y++) if (y > 3) T.put(56, y, '│', 'dim');
    const room = 23, rows = v.rows, top = v.page === 'log' ? Math.min(m.scroll, Math.max(0, rows.length - room)) : Math.max(0, Math.min(v.idx - 11, rows.length - room));
    rows.slice(top, top + room).forEach((r, k) => {
      const i = top + k, y = 5 + k, sel = i === v.idx && r.kind !== 'info' && r.kind !== 'head', c = sel ? 'sel' : undefined;
      if (r.kind === 'head') { if (r.label) T.put(1, y, r.label.toUpperCase(), 'acc'); return; }
      const val = r.kind === 'link' ? (r.value ? r.value + ' >' : '>') : r.kind === 'set' ? `[${r.value}]` : r.value || '';
      const lw = Math.max(18, 54 - Math.min(val.length, 30));
      T.put(1, y, T.fit((r.kind === 'link' ? '> ' : r.kind === 'act' ? '* ' : '') + r.label, lw - 1), sel ? 'hi' : r.kind === 'pkg' ? 'dim' : 'fg', c);
      T.put(1 + lw, y, T.fit(val, 54 - lw), TONE[r.tone || ''] || 'hi', c);
    });
    if (rows.length > room) T.put(46, 28, ' more ↑↓ ', 'dim');
    T.put(58, 5, 'HELP', 'acc');
    const words = (v.help || 'Select an item.').split(' '), lines = []; let cur = '';
    words.forEach((w) => { if ((cur + ' ' + w).trim().length > 21) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); lines.push(cur);
    lines.slice(0, 16).forEach((l, i) => T.put(58, 7 + i, l, 'fg'));
    if (v.check) { const st = v.check.done ? (v.check.netFailed ? 'network failed' : 'check finished') : 'checking...'; T.put(58, 25, T.fit(st, 21), v.check.netFailed ? 'warn' : 'ok'); }
    if (v.page === 'update') T.put(58, 26, `plan: ${v.planSize} package(s)`, v.planSize ? 'acc' : 'dim');
    hintBar(T, m); dialog(T, v);
  }
  function dialog(T, v) {
    const d = v.dialog; if (!d) return;
    const lines = [];
    (d.lines || []).forEach((l) => { const ws = String(l).split(' '); let cur = ''; ws.forEach((w) => { if ((cur + ' ' + w).trim().length > 56) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); lines.push(cur); });
    const show = lines.slice(0, 14), h = show.length + (d.edit ? 8 : 6), y0 = Math.max(2, Math.floor((30 - h) / 2));
    T.fill(10, y0, 60, h, 'bg', ' ', 'fg'); T.box(10, y0, 60, h, TONE[d.tone || 'acc'] || 'acc', true);
    T.put(12, y0 + 1, T.fit(d.title, 56), 'hi');
    show.forEach((l, i) => T.put(12, y0 + 3 + i, l, /^⚠/.test(l) ? 'warn' : 'fg'));
    let by = y0 + 3 + show.length + 1;
    if (d.edit) { const st = BIOS.SETTINGS[d.edit.id]; T.put(12, by, `< ${st.type === 'num' ? (+d.edit.value).toFixed(st.dec) + st.unit : d.edit.value} >`, 'acc'); by += 2; }
    let x = 12; d.buttons.forEach((b, i) => { const sel = d.edit ? i === 0 : i === d.sel; T.put(x, by, `[ ${b.label} ]`, sel ? 'hi' : 'fg', sel ? 'sel' : undefined); x += b.label.length + 6; });
  }

  function flash(T, m) {
    const job = m.job;
    T.put(1, 0, 'RELIVE Firmware Update · applying', 'hi'); T.put(54, 0, 'DEMO · hypothetical', 'warn'); T.put(0, 1, '═'.repeat(80), 'dim');
    T.put(1, 2, 'Do not switch the computer off.', 'warn');
    if (!job) return;
    const cur = FL.current(job), stage = FL.stageOf(job), p = FL.progress(job, m.sim);
    job.items.forEach((it, i) => {
      const y = 4 + i * 4, active = it === cur && !job.done;
      T.put(1, y, `${it.outcome === 'applied' ? '[x]' : it.outcome ? '[!]' : active ? '[>]' : '[ ]'} ${it.pkg.name}`, it.outcome === 'applied' ? 'ok' : it.outcome ? 'warn' : active ? 'hi' : 'dim');
      T.put(5, y + 1, T.fit(`${it.target} · v${it.from == null ? '?' : it.from} -> v${it.pkg.ver} · ${F.SOURCES[it.source].label}`, 74), 'fg');
      if (active) { T.put(5, y + 2, it.stages.map((st) => (st === stage ? `[${st}]` : st)).join(' > '), 'acc'); T.put(5, y + 3, '█'.repeat(Math.round(p * 40)).padEnd(40, '░') + '  ' + FL.LABEL[stage], 'ok'); }
      else if (it.outcome) T.put(5, y + 2, T.fit(it.why, 74), it.outcome === 'applied' ? 'ok' : 'warn');
    });
    T.put(1, 27, 'Approved by the owner. The platform engine writes; RELIVE coordinates and records.', 'dim');
  }
  function recovery(T, m) {
    const f = Math.min(1, m.ms / M.RECOVERY_MS);
    T.center(9, 'INDEPENDENT RECOVERY', 'warn');
    T.center(11, 'The power failed while the new firmware was not confirmed.', 'hi');
    T.center(13, F.ensure(m.sim).noRecovery ? 'Looking for a working recovery image...' : 'Restoring the previous image from the recovery copy...', 'fg');
    T.center(15, '█'.repeat(Math.round(f * 40)).padEnd(40, '░'), 'warn');
    T.center(18, 'A separate mechanism: it does not depend on RELIVE or on the failed image.', 'dim');
  }

  function service(T, m) {
    T.center(9, 'SERVICE REQUIRED', 'bad');
    T.center(11, 'The new BIOS was interrupted and independent recovery failed too.', 'hi');
    T.center(13, 'In a real computer this is a repair job. The model never shows a fictional success here.', 'fg');
    T.center(16, 'Press R to restart the simulation of this machine.', 'dim');
    hintBar(T, m);
  }

  const api = { draw };
  if (isNode) module.exports = api; else root.RELIVE_SCREENS = api;
})(typeof window !== 'undefined' ? window : globalThis);
