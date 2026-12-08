// RELIVE prototype: the firmware window drawn like a modern UEFI (graphics, not a text grid).
// It draws the same machine state as screens.js, returns clickable regions, and has no DOM.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const V = need('RELIVE_VOCAB', '../sim/vocab.js'), HW = need('RELIVE_HW', '../sim/hardware.js'), SIM = need('RELIVE_SIM', '../sim/engine.js'), P = need('RELIVE_PROBES', '../sim/probes.js'), M = need('RELIVE_MACHINE', './machine.js'), BIOS = need('RELIVE_BIOS', './bios.js'), F = need('RELIVE_FW', '../sim/firmware.js'), FL = need('RELIVE_FLASH', '../sim/flash.js'), NET = need('RELIVE_NET', '../sim/net.js');
  const { CATALOG, SLOT_NAMES } = HW, { fmt } = V;
  const W = 960, H = 540;
  const ACCENTS = { teal: '#5fe0b0', blue: '#6db4ff', amber: '#f0b865', violet: '#b79bff' };
  const ORDER = Object.keys(ACCENTS);
  const C = { bg0: '#070d13', bg1: '#0f1b25', card: '#15242f', card2: '#1c3140', line: '#2a4352', text: '#eef6f4', dim: '#8fb0ba', ok: '#5fe0b0', warn: '#f0b865', bad: '#ff7b72', info: '#7fc4ff' };
  const SANS = '"Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,Roboto,sans-serif', MONO = '"Cascadia Mono",Consolas,"SF Mono",monospace';
  const state = { accent: 'teal' };
  // The window is shown at about 0.7 of its drawing size: text is drawn larger so it stays readable.
  const sz = (n) => Math.max(13, (n || 16) * 1.14);
  const acc = () => ACCENTS[state.accent];
  const stateCol = (s) => (s === 'OK' ? C.ok : s === '!!' ? C.warn : C.dim);

  function draw(ctx, m, now) {
    const hits = [], g = mk(ctx, hits, now == null ? 0 : now);
    ctx.save(); ctx.clearRect(0, 0, W, H); ctx.textBaseline = 'alphabetic';
    ({ off, post, postfail, menu, os, bios, flash, recovery, service }[m.phase])(g, m);
    ctx.restore();
    return hits;
  }

  // ---- drawing helpers
  function mk(ctx, hits, now) {
    const g = { ctx, hits, now };
    g.rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
    g.box = (x, y, w, h, o = {}) => { g.rr(x, y, w, h, o.r == null ? 12 : o.r); if (o.fill !== null) { ctx.fillStyle = o.fill || C.card; ctx.fill(); } if (o.stroke) { ctx.lineWidth = o.lw || 1.5; ctx.strokeStyle = o.stroke; ctx.stroke(); } };
    g.text = (s, x, y, o = {}) => { ctx.font = `${o.weight || 400} ${sz(o.size)}px ${o.mono ? MONO : SANS}`; ctx.fillStyle = o.color || C.text; ctx.textAlign = o.align || 'left'; ctx.fillText(String(s), x, y); };
    g.fit = (s, w, o = {}) => { ctx.font = `${o.weight || 400} ${sz(o.size)}px ${o.mono ? MONO : SANS}`; s = String(s); if (ctx.measureText(s).width <= w) return s; while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
    g.pill = (s, x, y, o = {}) => { ctx.font = `600 ${sz(o.size || 12)}px ${SANS}`; const w = ctx.measureText(String(s)).width + 18, h = (o.size || 12) + 10; g.box(x, y, w, h, { r: h / 2, fill: o.fill || C.card2, stroke: o.stroke }); g.text(s, x + 9, y + h - 7, { size: o.size || 12, weight: 600, color: o.color || C.dim }); return w; };
    g.wrap = (str, x, y, w, lh, o = {}, max = 2) => { const words = String(str).split(' '); const lines = []; let cur = ''; ctx.font = `${o.weight || 400} ${sz(o.size)}px ${SANS}`; words.forEach((t) => { const tt = cur ? cur + ' ' + t : t; if (cur && ctx.measureText(tt).width > w) { lines.push(cur); cur = t; } else cur = tt; }); lines.push(cur); lines.slice(0, max).forEach((l, i) => g.text(l, x, y + i * lh, o)); return Math.min(max, lines.length); };
    g.hit = (x, y, w, h, key) => hits.push({ x, y, w, h, key });
    g.bg = (c0, c1) => { const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c0 || C.bg1); gr.addColorStop(1, c1 || C.bg0); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); };
    g.bar = (x, y, w, h, f, col) => { g.box(x, y, w, h, { r: h / 2, fill: C.line }); if (f > 0) g.box(x, y, Math.max(h, w * Math.min(1, f)), h, { r: h / 2, fill: col || acc() }); };
    g.logo = (x, y, s, col) => { ctx.save(); ctx.translate(x, y); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i - Math.PI / 6; ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); } ctx.closePath(); ctx.lineWidth = s / 6; ctx.strokeStyle = col || acc(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s / 3.2, 0, Math.PI * 2); ctx.fillStyle = col || acc(); ctx.fill(); ctx.restore(); };
    g.line = (vals, x, y, w, h, lo, hi, col) => {
      g.box(x, y, w, h, { r: 8, fill: C.bg0 }); const v = vals.slice(-80); if (v.length < 2) return; ctx.beginPath(); let pen = false;
      v.forEach((q, i) => { if (q == null) { pen = false; return; } const px = x + 6 + (w - 12) * i / (v.length - 1), py = y + h - 6 - (h - 12) * Math.max(0, Math.min(1, (q - lo) / (hi - lo))); if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; } });
      ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.stroke();
    };
    g.ring = (cx, cy, r, f, col, label, sub) => { ctx.lineWidth = 9; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); if (f > 0) { ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, f)); ctx.stroke(); ctx.lineCap = 'butt'; } g.text(label, cx, cy + 6, { size: 20, weight: 700, align: 'center' }); if (sub) g.text(sub, cx, cy + 22, { size: 10.5, color: C.dim, align: 'center' }); };
    return g;
  }

  function hints(g, m, y) {
    let x = 24; y = y == null ? H - 40 : y;
    M.hints(m).forEach(([k, label]) => {
      const t = label ? `${k}  ${label}` : k; g.ctx.font = `600 ${sz(12)}px ${SANS}`; const w = g.ctx.measureText(t).width + 20;
      g.box(x, y, w, 26, { r: 13, fill: C.card2, stroke: C.line }); g.text(t, x + 10, y + 18, { size: 12, weight: 600, color: C.dim }); g.hit(x, y, w, 26, { Esc: 'Escape', R: 'r', Space: ' ', '↑↓': 'ArrowDown', '←→': 'ArrowRight', '+/-': '+' }[k] || k); x += w + 8;
    });
  }
  function topbar(g, m, title, sub) {
    g.box(0, 0, W, 60, { r: 0, fill: 'rgba(255,255,255,0.03)' }); g.logo(38, 30, 14); g.text(title, 64, 28, { size: 19, weight: 600 }); g.text(sub || '', 64, 46, { size: 12, color: C.dim });
    g.pill('DEMO · hypothetical', W - 190, 18, { color: C.warn, stroke: C.warn, fill: 'transparent' });
    g.text(`${SIM.dateOf(m.sim)}`, W - 210, 36, { size: 14, color: C.dim, align: 'right', mono: true });
  }

  // ---- phases
  function off(g, m) {
    g.bg('#05090d', '#05090d');
    g.ctx.lineWidth = 3; g.ctx.strokeStyle = '#27404c'; g.ctx.beginPath(); g.ctx.arc(W / 2, H / 2 - 20, 26, -Math.PI * 0.35, Math.PI * 1.35); g.ctx.stroke(); g.ctx.beginPath(); g.ctx.moveTo(W / 2, H / 2 - 56); g.ctx.lineTo(W / 2, H / 2 - 28); g.ctx.stroke();
    g.text(m.sim.powered ? 'No signal' : 'Power off', W / 2, H / 2 + 40, { size: 22, color: '#58737f', align: 'center' });
    if (!m.sim.powered) g.text('Use the power button of the page', W / 2, H / 2 + 66, { size: 14, color: '#3f5864', align: 'center' });
  }

  function post(g, m) {
    const p = m.post, s = m.sim, b = s.build, board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu], gpu = CATALOG.gpu[b.gpu], f = Math.min(1, m.ms / M.POST_MS);
    g.bg('#0b141c', '#05090d');
    const glow = g.ctx.createRadialGradient(W / 2, 170, 10, W / 2, 170, 300); glow.addColorStop(0, 'rgba(95,224,176,0.16)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.ctx.fillStyle = glow; g.ctx.fillRect(0, 0, W, H);
    g.logo(W / 2, 140, 44); g.text('HYPOTHETICA', W / 2, 232, { size: 30, weight: 300, align: 'center', color: C.text }); g.text(`${board.name.replace('Hypothetica ', '')}`, W / 2, 256, { size: 14, color: C.dim, align: 'center' });
    const total = p.ok ? p.memoryMB : b.ram.reduce((a, id) => a + (id ? CATALOG.ram[id].gb * 1024 : 0), 0), mem = Math.floor(total * Math.min(1, f * 1.6));
    const steps = ['Initializing memory', 'Detecting storage', 'Detecting graphics', 'Starting the boot manager'], si = Math.min(3, Math.floor(f * 4));
    if (m.afterPost === 'flash') g.text(`Starting the new firmware v${m.sim.parts.board.version === (m.job && m.job.items[m.job.i] && m.job.items[m.job.i].from) ? m.job.items[m.job.i].pkg.ver : m.sim.parts.board.version}: self-test follows`, W / 2, 278, { size: 13, color: acc(), align: 'center' });
    if (m.afterPost === 'result') g.text('Starting after a firmware change: the result follows', W / 2, 278, { size: 13, color: C.warn, align: 'center' });
    g.bar(W / 2 - 170, 290, 340, 5, f); g.text(f >= 1 ? 'Ready' : steps[si] + '…', W / 2, 322, { size: 13, color: C.dim, align: 'center' });
    if (f < 1) for (let i = 0; i < 8; i++) { g.ctx.globalAlpha = 0.25 + 0.75 * (((g.now / 120 | 0) + i) % 8 === 0 ? 1 : 0.2); g.ctx.fillStyle = acc(); g.ctx.beginPath(); g.ctx.arc(W / 2 + Math.cos(i * 0.785) * 10, 354 + Math.sin(i * 0.785) * 10, 2.5, 0, 7); g.ctx.fill(); } g.ctx.globalAlpha = 1;
    const cards = [['Processor', cpu.name.replace('Fictional Core ', ''), `${(s.settings.mult / 10).toFixed(2)} GHz · ${cpu.cores} cores`], ['Memory', total ? `${fmt(mem)} MB${mem >= total && p.ok ? ' OK' : ''}` : 'none detected', p.ok && mem >= total ? `${p.memorySpeed} MT/s` : ''],
      ['Storage', CATALOG.disk[b.disk[0]].name, b.disk.length > 1 ? `+${b.disk.length - 1}` : ''], ['Graphics', b.gpu === 'none' ? (cpu.igpu ? 'processor graphics' : 'none detected') : gpu.name, '']];
    const shown = Math.floor(f * 5);
    cards.forEach(([k, v, sub], i) => { if (i >= shown) return; const x = 48 + i * 224; g.box(x, 392, 208, 74, { fill: 'rgba(255,255,255,0.045)', stroke: C.line }); g.text(k.toUpperCase(), x + 14, 414, { size: 10.5, weight: 700, color: C.dim }); g.text(g.fit(v, 182, { size: 15, weight: 600 }), x + 14, 436, { size: 15, weight: 600, color: (k === 'Memory' && !total) || (k === 'Graphics' && b.gpu === 'none' && !cpu.igpu) ? C.bad : C.text }); g.text(sub, x + 14, 456, { size: 12, color: C.dim }); });
    if (f >= 1) {
      let x = 48; (p.warnings || []).forEach((w) => { x += g.pill('⚠ ' + g.fit(w, 380, { size: 12 }), x, 478, { color: C.warn, stroke: C.warn, fill: 'transparent' }) + 8; });
      if (!p.ok) g.text('POST halted: ' + p.reason, W / 2, 500, { size: 15, color: C.bad, align: 'center' });
      else { const r = board.relive; g.text(r ? `RELIVE maintenance layer present · ${p.reliveParts.length} source(s)` : 'RELIVE maintenance layer: not present on this board', 48, 520, { size: 12.5, color: r ? C.ok : C.dim }); g.text(r ? 'DEL Setup   ·   F11 RELIVE Life   ·   F12 Maintenance' : 'DEL Setup', W - 48, 520, { size: 12.5, color: C.dim, align: 'right' }); }
    }
    g.text('simulated · nothing is read from this computer', 48, 20, { size: 11, color: '#3f5864' });
  }

  function postfail(g, m) {
    const p = m.post; g.bg('#2a0f12', '#0a0405');
    g.box(W / 2 - 300, 130, 600, 270, { fill: 'rgba(255,123,114,0.07)', stroke: C.bad, r: 18 });
    g.ctx.lineWidth = 4; g.ctx.strokeStyle = C.bad; g.ctx.beginPath(); g.ctx.moveTo(W / 2, 168); g.ctx.lineTo(W / 2 + 28, 218); g.ctx.lineTo(W / 2 - 28, 218); g.ctx.closePath(); g.ctx.stroke(); g.text('!', W / 2, 212, { size: 28, weight: 700, color: C.bad, align: 'center' });
    g.text(`POST failed · ${p.code}`, W / 2, 262, { size: 26, weight: 600, color: C.bad, align: 'center' }); g.text(p.reason, W / 2, 296, { size: 17, align: 'center' });
    if (p.beep) g.text(`Beep code: ${p.beep}`, W / 2, 326, { size: 15, color: C.warn, align: 'center' });
    g.text('The computer does not start. Fix the hardware and restart.', W / 2, 362, { size: 14, color: C.dim, align: 'center' }); g.text('A real computer would stay black; this window explains why.', W / 2, 384, { size: 12, color: '#6a8590', align: 'center' });
    hints(g, m);
  }

  function menu(g, m) {
    const items = M.menuItems(m), board = CATALOG.board[m.sim.build.board];
    g.bg(); topbar(g, m, 'Boot', `Hypothetica UEFI 2.7 · ${board.firmware} · v${m.sim.parts.board.version}`);
    g.text('Choose what to start', 48, 118, { size: 26, weight: 300 });
    const n = items.length, tw = Math.min(204, (W - 96 - (n - 1) * 14) / n), ICON = { Enter: '▶', F11: '◔', F12: '⚙', DEL: '☰' };
    items.forEach((it, i) => {
      const x = 48 + i * (tw + 14), y = 156, sel = i === m.menuIdx;
      g.box(x, y, tw, 190, { fill: sel ? C.card2 : C.card, stroke: sel ? acc() : C.line, lw: sel ? 2.5 : 1.2, r: 16 });
      g.text(ICON[it.key] || '●', x + 22, y + 66, { size: 38, color: sel ? acc() : C.dim }); g.pill(it.key, x + 20, y + 84, { color: sel ? acc() : C.dim });
      const nl = g.wrap(it.label.split(':')[0], x + 18, y + 128, tw - 32, 22, { size: 15, weight: 600 }, 2);
      if (it.label.includes(':')) g.text(g.fit(it.label.split(':').slice(1).join(':').trim(), tw - 32, { size: 12 }), x + 18, y + 128 + nl * 22 + 4, { size: 12, color: C.dim });
      g.hit(x, y, tw, 190, 'menu:' + i);
    });
    const y = 392;
    if (m.countdown > 0) { g.bar(48, y, W - 96, 5, m.countdown / M.MENU_COUNTDOWN_MS, C.warn); g.text(`Starting the operating system in ${Math.ceil(m.countdown / 1000)} s. Any menu key stops the countdown.`, 48, y + 28, { size: 13, color: C.warn }); }
    else g.text('Countdown stopped.', 48, y + 20, { size: 13, color: C.dim });
    g.text(board.relive ? 'RELIVE is optional: the normal boot never needs it or the network.' : 'This board has no RELIVE: only the normal boot and Setup are offered.', 48, y + 56, { size: 13, color: C.dim });
    hints(g, m);
  }

  function os(g, m) {
    const s = m.sim; g.bg('#16314a', '#0a1622');
    g.text(SIM.dateOf(s), W / 2, 130, { size: 20, color: C.dim, align: 'center' }); g.text('Hypothetica OS', W / 2, 188, { size: 44, weight: 300, align: 'center' });
    g.box(W / 2 - 150, 232, 300, 150, { fill: 'rgba(255,255,255,0.07)', stroke: 'rgba(255,255,255,0.14)', r: 18 });
    g.ctx.fillStyle = acc(); g.ctx.beginPath(); g.ctx.arc(W / 2, 276, 22, 0, 7); g.ctx.fill(); g.text('user', W / 2, 330, { size: 15, align: 'center' }); g.box(W / 2 - 110, 342, 220, 26, { r: 13, fill: 'rgba(0,0,0,0.3)' }); g.text('••••••••', W / 2 - 96, 360, { size: 14, color: C.dim });
    g.text(`Normal boot: offline, no RELIVE app, no network needed · BIOS v${s.parts.board.version} · ${fmt(m.post.memoryMB)} MB`, W / 2, 420, { size: 13, color: C.ok, align: 'center' });
    g.text('OS handoff, simulated. Press R to restart the machine.', W / 2, 444, { size: 12, color: C.dim, align: 'center' });
    hints(g, m);
  }

  const title = (g, t, x, y) => g.text(t.toUpperCase(), x, y, { size: 11, weight: 700, color: C.dim });

  function live(g, m, sm, x, w) {
    const s = m.sim, T = SIM.temps(s), h = m.hist;
    g.text(`workload ${s.profile} · room ${s.ambient}°C · ${s.powered ? 'on' : 'OFF'}`, x, 92, { size: 14, color: acc() });
    const ch = [['GPU memory', h.map((q) => (q.on ? q.vram : null)), 20, 110, T.vram, '°C', 95], ['CPU', h.map((q) => (q.on ? q.cpu : null)), 20, 110, T.cpu, '°C', 95], ['High load share', h.map((q) => (q.on ? q.load : null)), 0, 1, null, '', 0.7]], cw = (w - 28) / 3;
    ch.forEach(([k, vals, lo, hi, now, u, lim], i) => { const cx = x + i * (cw + 14); g.box(cx, 106, cw, 150, { fill: C.card }); title(g, k, cx + 14, 128); const hot = vals.some((q) => q != null && q > lim); g.text(now != null ? Math.round(now) + u : '', cx + cw - 14, 130, { size: 22, weight: 600, align: 'right', color: hot ? C.warn : C.text }); g.line(vals, cx + 12, 142, cw - 24, 100, lo, hi, hot ? C.warn : acc()); });
    g.box(x, 270, w, 206, { fill: C.card }); title(g, 'Recent events', x + 16, 292);
    s.journal.slice(-7).forEach((j, i) => { const y = 316 + i * 22; g.ctx.fillStyle = acc(); g.ctx.beginPath(); g.ctx.arc(x + 22, y - 5, 3, 0, 7); g.ctx.fill(); g.text(SIM.dateOf(s, j.t), x + 36, y, { size: 12, color: C.dim, mono: true }); g.text(g.fit(j.text, w - 170, { size: 13 }), x + 130, y, { size: 13 }); });
  }

  function tabProbes(g, m, sm, x, w) {
    const rows = sm.rows.filter((r) => !r.skip), room = 14, off = Math.min(m.scroll, Math.max(0, rows.length - room));
    g.box(x, 76, w, 398, { fill: C.card }); ['PROBE', 'SOURCE', 'RESULT', 'STATE'].forEach((t, i) => title(g, t, [x + 16, x + 190, x + 262, x + w - 70][i], 98));
    rows.slice(off, off + room).forEach((r, i) => { const y = 120 + i * 25; if (i % 2) g.box(x + 6, y - 17, w - 12, 25, { r: 6, fill: 'rgba(255,255,255,0.025)' }); g.text(r.label, x + 16, y, { size: 13.5 }); g.text(r.source, x + 190, y, { size: 12, color: C.dim, mono: true }); g.text(g.fit(r.result, w - 360, { size: 13.5 }), x + 262, y, { size: 13.5, color: r.state === '--' ? C.dim : C.text }); g.pill(r.state, x + w - 76, y - 15, { color: stateCol(r.state), stroke: stateCol(r.state), fill: 'transparent', size: 11 }); });
    if (rows.length > room) g.text(`↑ ↓  ${off + 1}–${Math.min(rows.length, off + room)} of ${rows.length}`, x + w - 16, 466, { size: 11.5, color: C.dim, align: 'right' });
  }

  function tabRam(g, m, sm, x, w) {
    const s = m.sim, cw = (w - 42) / 4; g.text('Memory slots. A module without RELIVE is unknown, not zero.', x, 94, { size: 14, color: acc() });
    SLOT_NAMES.forEach((name, i) => {
      const id = s.build.ram[i], md = id && CATALOG.ram[id], cx = x + i * (cw + 14); g.box(cx, 112, cw, 250, { fill: C.card, stroke: id ? (md.relive ? C.ok : C.warn) : C.line });
      g.text(name, cx + 16, 140, { size: 22, weight: 600 }); if (!id) { g.text('empty', cx + 16, 190, { size: 15, color: C.dim }); return; }
      g.text(g.fit(md.name.split(' ').slice(0, 2).join(' '), cw - 30, { size: 14 }), cx + 16, 172, { size: 14 }); g.text(`${md.gb} GB ${md.type}`, cx + 16, 196, { size: 13, color: C.dim }); g.text(`${md.mts} MT/s`, cx + 16, 216, { size: 13, color: C.dim });
      g.pill(md.relive ? 'RELIVE' : 'no RELIVE', cx + 16, 238, { color: md.relive ? C.ok : C.warn, stroke: md.relive ? C.ok : C.warn, fill: 'transparent' }); g.text(md.relive ? `${fmt(s.parts.ram[i].hours)} h` : 'hours: unknown', cx + 16, 292, { size: 18, weight: 600, color: md.relive ? C.text : C.dim }); g.text(md.ecc ? 'ECC' : 'no ECC', cx + 16, 316, { size: 12, color: C.dim });
    });
    g.text(`Running at ${m.post.memorySpeed || '?'} MT/s · profile ${s.settings.dramProfile} · ${s.settings.dramV} V`, x, 392, { size: 14 });
    (m.post.warnings || []).forEach((t, i) => g.text('⚠ ' + t, x, 418 + i * 22, { size: 13, color: C.warn }));
  }

  function tabTimeline(g, m, sm, x, w) {
    const s = m.sim, list = s.journal.slice(-14); g.text(`Device life, as recorded (owner ${s.owners})`, x, 94, { size: 14, color: acc() });
    g.box(x, 108, w, 366, { fill: C.card }); g.ctx.strokeStyle = C.line; g.ctx.lineWidth = 2; g.ctx.beginPath(); g.ctx.moveTo(x + 150, 124); g.ctx.lineTo(x + 150, 124 + (list.length - 1) * 24 + 4); g.ctx.stroke();
    list.forEach((j, i) => { const y = 132 + i * 24; g.text(SIM.dateOf(s, j.t), x + 16, y + 4, { size: 12, color: C.dim, mono: true }); g.ctx.fillStyle = i === list.length - 1 ? acc() : C.line; g.ctx.beginPath(); g.ctx.arc(x + 150, y, 5, 0, 7); g.ctx.fill(); g.text(g.fit(j.text, w - 200, { size: 13 }), x + 168, y + 4, { size: 13 }); });
  }

  function tabPrivacy(g, m, sm, x, w) {
    const keep = ['hours, load bands and temperatures, as totals', 'setting changes: what, when, for how long', 'repairs and updates, with dates', 'counter resets and missing intervals'], never = ['location or where the device was used', 'user names, accounts, e-mail addresses', 'serial numbers, network addresses', 'programs run, files, browsing'], cw = (w - 14) / 2;
    [[keep, 'Recorded', C.ok, '+'], [never, 'Never recorded', C.warn, '–']].forEach(([list, t, col, sign], k) => { const cx = x + k * (cw + 14); g.box(cx, 80, cw, 250, { fill: C.card, stroke: col }); g.text(t, cx + 18, 112, { size: 18, weight: 600, color: col }); list.forEach((l, i) => { g.text(sign, cx + 18, 150 + i * 42, { size: 16, color: col, weight: 700 }); g.text(g.fit(l, cw - 60, { size: 14 }), cx + 40, 150 + i * 42, { size: 14 }); }); });
    g.text("The report stays on the device. Export only with the owner's consent.", x, 366, { size: 15 }); g.text('A reset at resale is itself recorded as a reset, never hidden.', x, 392, { size: 15 });
    g.text(`checked now: ${V.forbiddenKeys(P.evaluate(m.sim)).length} personal fields in the live report`, x, 424, { size: 12.5, color: C.dim });
  }

  function tabVerify(g, m, sm, x, w) {
    const s = m.sim, gp = s.parts.gpu, b = s.parts.board;
    const rows = [['Signature', 'valid (simulated)', 'OK'], ['Counter resets', s.resets.length ? `${s.resets.length} recorded, last ${s.resets[s.resets.length - 1].date}` : 'none', s.resets.length ? '!!' : 'OK'], ['Missing intervals', gp.missing ? `${fmt(gp.missing)} h of gpu counters, shown as missing` : 'none', gp.missing ? '!!' : 'OK'],
      ['Hard shutdowns', `${b.hardShutdowns}`, b.hardShutdowns > 2 ? '!!' : 'OK'], ['Owners', `${s.owners} (no names)`, 'OK'], ['Repairs', s.repairs.length ? s.repairs.map((r) => `${r.what} ${r.date}`).join(', ') : 'none', 'OK']];
    g.text('What a buyer can check before paying', x, 94, { size: 14, color: acc() }); g.box(x, 108, w, 290, { fill: C.card });
    rows.forEach(([k, v, st], i) => { const y = 142 + i * 44; if (i) { g.ctx.fillStyle = C.line; g.ctx.fillRect(x + 14, y - 28, w - 28, 1); } g.text(k, x + 18, y, { size: 14, color: C.dim }); g.text(g.fit(v, w - 280, { size: 15 }), x + 190, y, { size: 15 }); g.pill(st, x + w - 70, y - 17, { color: stateCol(st), stroke: stateCol(st), fill: 'transparent' }); });
    g.text('A valid signature shows the record was not edited after the fact. It does not prove the sensors were accurate.', x, 428, { size: 12.5, color: C.dim });
  }

  function tabHelp(g, m, sm, x, w) {
    const l = [['F2 – F9', 'tabs of this report; Esc back to the boot menu'], ['↑ ↓', 'scroll the probes'], ['SOURCE', 'FW firmware · SPD memory module · SMART drive · SENSOR counter · LOG'], ['STATE', 'OK fine · !! worth a look, not a verdict · -- unknown'], ['--', 'a part without RELIVE is unknown: never zero, never guessed'], ['R', 'restart the machine'], ['T / S', 'accent colour / scanlines (page keys)']];
    g.box(x, 80, w, 300, { fill: C.card }); l.forEach(([k, v], i) => { g.pill(k, x + 18, 100 + i * 40, { color: acc() }); g.text(g.fit(v, w - 170, { size: 14 }), x + 130, 118 + i * 40, { size: 14 }); });
    g.text('The purpose of a workload (mining, AI training, rendering) cannot be measured:', x, 412, { size: 13.5, color: C.warn }); g.text('the report shows the load profile and leaves the judgement to the reader.', x, 434, { size: 13.5, color: C.warn });
  }

  function service(g, m) {
    g.bg('#2a0f12', '#0a0405'); g.box(W / 2 - 320, 150, 640, 230, { fill: 'rgba(255,123,114,0.07)', stroke: C.bad, r: 18 });
    g.text('Service required', W / 2, 220, { size: 32, weight: 600, color: C.bad, align: 'center' }); g.text('The candidate BIOS failed and independent recovery failed too.', W / 2, 262, { size: 16, align: 'center' });
    g.text('A real computer would need a repair. The model never shows a fictional success here.', W / 2, 292, { size: 14, color: C.dim, align: 'center' }); g.text('Press R to restart the simulation of this machine.', W / 2, 340, { size: 13, color: C.dim, align: 'center' });
    hints(g, m);
  }

  // ---- the BIOS: header, tabs, list with a help column, EZ dashboard, special pages, dialogs
  const TONE = () => ({ ok: C.ok, warn: C.warn, bad: C.bad, unk: C.dim, acc: acc(), '': C.text });
  function biosHeader(g, m, v) {
    const s = m.sim;
    g.box(0, 0, W, 54, { r: 0, fill: 'rgba(255,255,255,0.035)' }); g.logo(32, 27, 13);
    g.text('Hypothetica UEFI', 56, 25, { size: 17, weight: 600 }); g.text(v.page === 'life' ? 'RELIVE Life · ' + m.name : v.page === 'update' ? 'RELIVE Firmware Update' : v.mode === 'ez' ? 'EZ Mode' : 'Advanced Mode', 56, 43, { size: 11.5, color: v.page === 'life' || v.page === 'update' ? acc() : C.dim });
    const T = SIM.temps(s), d = SIM.dateOf(s), hh = String(Math.floor(s.t % 24)).padStart(2, '0'), mm = String(Math.floor((s.t * 60) % 60)).padStart(2, '0');
    g.text(`${d}  ${hh}:${mm}`, 330, 25, { size: 14, mono: true }); g.text(`CPU ${Math.round(T.cpu)}°C · BIOS v${s.parts.board.version}`, 330, 43, { size: 11.5, color: C.dim });
    let x = W - 20;
    const chip = (t, col) => { g.ctx.font = `600 ${sz(11)}px ${SANS}`; const w = g.ctx.measureText(t).width + 20; x -= w; g.box(x, 15, w, 24, { r: 12, fill: 'transparent', stroke: col }); g.text(t, x + 10, 32, { size: 11, weight: 600, color: col }); x -= 8; };
    chip('DEMO · hypothetical', C.warn);
    chip(v.net.text, v.net.level === 'ok' ? C.ok : v.net.level === 'bad' ? C.bad : C.dim);
    if (v.pending) chip(`${v.pending} change(s) · F10`, C.warn);
  }
  function biosTabs(g, v) {
    let x = 20;
    v.tabs.forEach((t) => { g.ctx.font = `${t.sel ? 600 : 400} ${sz(13.5)}px ${SANS}`; const w = g.ctx.measureText(t.label).width + 28; if (t.sel) g.box(x, 60, w, 30, { r: 15, fill: C.card2, stroke: acc() }); g.text(t.label, x + 14, 81, { size: 13.5, weight: t.sel ? 600 : 400, color: t.sel ? C.text : C.dim }); g.hit(x, 60, w, 30, 'tab:' + t.id); x += w + 6; });
  }
  function crumbs(g, v, y) { g.text(v.crumbs.join('  ›  '), 24, y, { size: 12, color: C.dim }); }
  function rowList(g, m, v, x, y, w, h) {
    const RH = 28, n = Math.floor(h / RH), rows = v.rows, tone = TONE();
    const pinned = v.page === 'log' ? Math.min(m.scroll, Math.max(0, rows.length - n)) : Math.max(0, Math.min(v.idx - n + 3, rows.length - n)); // scroll only as far as the selection needs
    rows.slice(pinned, pinned + n).forEach((r, k) => {
      const i = pinned + k, yy = y + k * RH, sel = i === v.idx && ['set', 'link', 'act', 'pkg', 'dev'].includes(r.kind);
      if (r.kind === 'head') { if (r.label) g.text(r.label.toUpperCase(), x + 4, yy + 22, { size: 10.5, weight: 700, color: C.dim }); return; }
      if (sel) g.box(x, yy + 1, w, RH - 2, { r: 8, fill: C.card2, stroke: acc() });
      else if (r.kind === 'dev') g.box(x, yy + 2, w, RH - 4, { r: 8, fill: 'rgba(255,255,255,0.03)' });
      const lw = r.kind === 'info' ? w * 0.42 : w * 0.55, bold = r.kind === 'dev' || r.kind === 'act';
      g.text(g.fit(r.label, lw - 16, { size: 13, weight: bold ? 600 : 400 }), x + 12, yy + 20, { size: 13, weight: bold ? 600 : 400, color: r.kind === 'act' ? (r.tone === 'unk' ? C.dim : acc()) : r.kind === 'pkg' ? C.dim : C.text });
      const vx = x + w - 12, col = tone[r.tone || ''] || C.text, val = r.kind === 'link' ? (r.value ? r.value + '  ›' : '›') : r.value || '';
      if (r.kind === 'set') { g.ctx.font = `600 ${sz(12)}px ${SANS}`; const pw = g.ctx.measureText(val).width + 20; g.box(vx - pw, yy + 6, pw, 20, { r: 10, fill: r.pending ? 'rgba(240,184,101,0.12)' : C.bg0, stroke: r.pending ? C.warn : C.line }); g.text(val, vx - pw + 10, yy + 20, { size: 12, weight: 600, color: r.locked ? C.dim : col }); }
      else g.text(g.fit(val, w - lw - 24, { size: 12.5 }), vx, yy + 20, { size: 12.5, color: r.kind === 'link' ? C.dim : col, align: 'right' });
      g.hit(x, yy + 2, w, RH - 4, 'row:' + i);
    });
    if (rows.length > n) { const f = pinned / Math.max(1, rows.length - n); g.box(x + w + 6, y, 3, h, { r: 2, fill: C.line }); g.box(x + w + 6, y + f * (h - 40), 3, 40, { r: 2, fill: C.dim }); }
  }
  function helpPanel(g, m, v, x, y, w, h) {
    g.box(x, y, w, h, { fill: C.card });
    const sel = v.rows[v.idx];
    g.text('HELP', x + 16, y + 24, { size: 10.5, weight: 700, color: C.dim });
    if (sel && sel.label) g.wrap(sel.label.trim(), x + 16, y + 48, w - 32, 20, { size: 14, weight: 600 }, 2);
    g.wrap(v.help || 'Select an item.', x + 16, y + 92, w - 32, 19, { size: 12.5, color: C.dim }, 10);
    if (v.page === 'update' && v.check) {
      const p = NET.progress(v.check), cur = v.check.steps[Math.min(v.check.i, v.check.steps.length - 1)];
      g.text(v.check.done ? 'CHECK FINISHED' : 'CHECKING', x + 16, y + h - 54, { size: 10.5, weight: 700, color: v.check.done ? C.ok : acc() });
      g.text(g.fit(v.check.done ? (v.check.netFailed ? 'network: ' + v.check.netFailed : 'all sources answered') : cur.label + '…', w - 32, { size: 12 }), x + 16, y + h - 34, { size: 12, color: v.check.netFailed ? C.warn : C.text });
      g.bar(x + 16, y + h - 22, w - 32, 5, p, v.check.netFailed ? C.warn : acc());
    } else if (v.page === 'update') g.text(`Plan: ${v.planSize} package(s)`, x + 16, y + h - 20, { size: 12.5, color: v.planSize ? acc() : C.dim });
  }
  function dialog(g, v) {
    const d = v.dialog; if (!d) return;
    g.ctx.fillStyle = 'rgba(3,7,10,0.62)'; g.ctx.fillRect(0, 0, W, H);
    const lines = d.lines || [], w = 600, lh = 21, wrapped = [];
    g.ctx.font = `400 ${sz(13)}px ${SANS}`;
    lines.forEach((l) => { const words = String(l).split(' '); let cur = ''; words.forEach((t) => { const tt = cur ? cur + ' ' + t : t; if (cur && g.ctx.measureText(tt).width > w - 48) { wrapped.push(cur); cur = t; } else cur = tt; }); wrapped.push(cur); });
    const show = wrapped.slice(0, 14), h = 112 + show.length * lh + (d.edit ? 50 : 0), x = (W - w) / 2, y = Math.max(40, (H - h) / 2), col = TONE()[d.tone || 'acc'] || acc();
    g.box(x, y, w, h, { fill: C.card, stroke: col, lw: 2, r: 16 }); g.box(x, y, w, 5, { r: 2, fill: col });
    g.text(d.title, x + 24, y + 38, { size: 18, weight: 600 });
    show.forEach((l, i) => g.text(l, x + 24, y + 68 + i * lh, { size: 13, color: /^⚠/.test(l) ? C.warn : C.text }));
    let by = y + 76 + show.length * lh;
    if (d.edit) { const st = BIOS.SETTINGS[d.edit.id]; const val = st.type === 'num' ? `${(+d.edit.value).toFixed(st.dec)}${st.unit}` : String(d.edit.value); g.box(x + 24, by - 6, 240, 36, { r: 10, fill: C.bg0, stroke: acc() }); g.text('◀  ' + val + '  ▶', x + 144, by + 17, { size: 16, weight: 600, align: 'center' }); g.hit(x + 24, by - 6, 60, 36, 'ArrowLeft'); g.hit(x + 204, by - 6, 60, 36, 'ArrowRight'); by += 50; }
    let bx = x + w - 24;
    d.buttons.slice().reverse().forEach((b, ri) => { const i = d.buttons.length - 1 - ri, sel = d.edit ? i === 0 : i === d.sel; g.ctx.font = `600 ${sz(13)}px ${SANS}`; const bw = g.ctx.measureText(b.label).width + 32; bx -= bw; g.box(bx, by, bw, 34, { r: 17, fill: sel ? (TONE()[b.tone] || acc()) : 'transparent', stroke: sel ? null : C.line }); g.text(b.label, bx + 16, by + 22, { size: 13, weight: 600, color: sel ? '#06281c' : C.text }); g.hit(bx, by, bw, 34, 'btn:' + i); bx -= 10; });
  }

  function bios(g, m) {
    const v = BIOS.view(m);
    g.bg('#0d1822', '#070d13'); biosHeader(g, m, v);
    if (v.page === 'ez') ezPage(g, m, v);
    else if (v.page === 'life') lifePage(g, m, v);
    else {
      if (v.mode === 'adv') biosTabs(g, v);
      crumbs(g, v, 112);
      if (v.page === 'monitor') { rowList(g, m, v, 20, 120, 470, 372); monitorCharts(g, m, 508, 120, 432, 372); }
      else { rowList(g, m, v, 20, 120, 600, 372); helpPanel(g, m, v, 640, 120, 300, 372); }
    }
    hints(g, m, H - 36);
    dialog(g, v);
  }
  function monitorCharts(g, m, x, y, w, h) {
    const T = SIM.temps(m.sim), hh = m.hist, ch = [['CPU', hh.map((q) => (q.on ? q.cpu : null)), T.cpu], ['GPU memory', hh.map((q) => (q.on ? q.vram : null)), T.vram], ['High load share', hh.map((q) => (q.on ? q.load * 100 : null)), null]];
    ch.forEach(([k, vals, now], i) => { const cy = y + i * (h / 3); g.box(x, cy, w, h / 3 - 10, { fill: C.card }); g.text(k.toUpperCase(), x + 14, cy + 22, { size: 10.5, weight: 700, color: C.dim }); if (now != null) g.text(Math.round(now) + '°C', x + w - 14, cy + 24, { size: 18, weight: 600, align: 'right', color: now > 95 ? C.warn : C.text }); g.line(vals, x + 12, cy + 32, w - 24, h / 3 - 52, i === 2 ? 0 : 20, i === 2 ? 100 : 110, now > 95 ? C.warn : acc()); });
  }
  function ezPage(g, m, v) {
    const s = m.sim, b = s.build, T = SIM.temps(s), idx = (re) => v.rows.findIndex((r) => re.test(r.label));
    const card = (x, y, w, h, title, i) => { const sel = i >= 0 && v.idx === i; g.box(x, y, w, h, { fill: sel ? C.card2 : C.card, stroke: sel ? acc() : C.line, lw: sel ? 2 : 1 }); g.text(title.toUpperCase(), x + 16, y + 24, { size: 10.5, weight: 700, color: C.dim }); if (i >= 0) g.hit(x, y, w, h, 'row:' + i); };
    card(20, 66, 440, 150, 'System', -1);
    [['BIOS', `v${s.parts.board.version} · ${CATALOG.board[b.board].firmware}`], ['Board', CATALOG.board[b.board].name], ['Processor', CATALOG.cpu[b.cpu].name], ['Memory', `${fmt(m.post.memoryMB || 0)} MB · ${m.post.memorySpeed || '?'} MT/s`]].forEach(([k, val], i) => { g.text(k, 36, 116 + i * 25, { size: 12.5, color: C.dim }); g.text(g.fit(val, 300, { size: 13 }), 140, 116 + i * 25, { size: 13 }); });
    card(476, 66, 464, 150, 'Temperatures', -1);
    g.ring(560, 150, 38, Math.min(1, T.cpu / 110), T.cpu > 95 ? C.warn : acc(), Math.round(T.cpu) + '°'); g.text('CPU', 560, 206, { size: 11.5, color: C.dim, align: 'center' });
    if (b.gpu !== 'none') { g.ring(680, 150, 38, Math.min(1, T.vram / 110), T.vram > 95 ? C.warn : acc(), Math.round(T.vram) + '°'); g.text('GPU memory', 680, 206, { size: 11.5, color: C.dim, align: 'center' }); }
    g.line(m.hist.map((q) => (q.on ? q.cpu : null)), 750, 96, 174, 100, 20, 110, acc());
    const bi = idx(/^Boot option/); card(20, 228, 300, 120, 'Boot priority', bi); g.text(B0(v, bi), 36, 290, { size: 17, weight: 600 }); g.text('Enter or +/- to change', 36, 318, { size: 11.5, color: C.dim });
    const fi = idx(/Firmware Update/); card(336, 228, 300, 120, 'RELIVE Firmware', fi);
    if (fi >= 0) { g.text(v.rows[fi].value, 352, 290, { size: 17, weight: 600, color: /available/.test(v.rows[fi].value) ? acc() : C.text }); g.text(v.net.text, 352, 318, { size: 11.5, color: v.net.level === 'ok' ? C.ok : C.dim }); } else g.text('not present on this board', 352, 290, { size: 14, color: C.dim });
    const li = idx(/^RELIVE Life/); card(652, 228, 288, 120, 'RELIVE Life', li);
    if (li >= 0) { g.text(v.rows[li].value, 668, 290, { size: 17, weight: 600, color: /^0 /.test(v.rows[li].value) ? C.ok : C.warn }); g.text(`${fmt(s.parts.cpu.onH)} h powered · ${s.owners} owner(s)`, 668, 318, { size: 11.5, color: C.dim }); }
    const ai = idx(/^Advanced Mode/), si = idx(/^Save & Exit/);
    [[ai, 'Advanced Mode (F7)', 20], [si, 'Save & Exit (F10)', 260]].forEach(([i, t, x]) => { const sel = v.idx === i; g.box(x, 364, 224, 44, { r: 22, fill: sel ? acc() : 'transparent', stroke: sel ? null : C.line }); g.text(t, x + 112, 392, { size: 14, weight: 600, align: 'center', color: sel ? '#06281c' : C.text }); g.hit(x, 364, 224, 44, 'row:' + i); });
    g.text(v.help || '', 500, 392, { size: 12, color: C.dim });
    g.text('Normal boot never needs RELIVE or the network.', 20, 440, { size: 12, color: C.dim });
  }
  const B0 = (v, i) => (i >= 0 ? v.rows[i].value : '');
  function lifePage(g, m, v) {
    const sm = P.summary(m.sim); let x = 20;
    BIOS.LIFE_TABS.forEach(([k, label, id]) => { const sel = m.tab === id; g.ctx.font = `${sel ? 600 : 400} ${sz(13)}px ${SANS}`; const w = g.ctx.measureText(label).width + 26; if (sel) g.box(x, 60, w, 30, { r: 15, fill: C.card2, stroke: acc() }); g.text(label, x + 13, 81, { size: 13, weight: sel ? 600 : 400, color: sel ? C.text : C.dim }); g.hit(x, 60, w, 30, 'life:' + id); x += w + 6; });
    g.text(`coverage ${sm.coverage == null ? 'n/a' : Math.round(sm.coverage * 100) + '%'} · ${sm.flags} worth a look`, W - 24, 81, { size: 12.5, color: sm.flags ? C.warn : C.ok, align: 'right' });
    g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(0, 96, W, 400); g.ctx.clip(); g.ctx.translate(0, 18);
    ({ live, probes: tabProbes, ram: tabRam, timeline: tabTimeline, privacy: tabPrivacy, verify: tabVerify, help: tabHelp })[m.tab](g, m, sm, 24, W - 48);
    g.ctx.restore();
  }

  function flash(g, m) {
    const job = m.job; g.bg('#0d1822', '#070d13');
    g.box(0, 0, W, 6, { r: 0, fill: C.warn });
    g.logo(40, 46, 14); g.text('Updating firmware', 66, 44, { size: 22, weight: 600 }); g.text('Do not switch the computer off. RELIVE writes nothing until you approved it; the platform engine does the writing.', 66, 66, { size: 12, color: C.dim });
    if (!job) return;
    const n = job.items.length, cur = FL.current(job), stage = FL.stageOf(job), p = FL.progress(job, m.sim);
    job.items.forEach((it, i) => {
      const y = 100 + i * 96, active = it === cur && !job.done, col = it.outcome === 'applied' ? C.ok : it.outcome ? C.warn : active ? acc() : C.dim;
      g.box(24, y, W - 48, 84, { fill: active ? C.card2 : C.card, stroke: active ? acc() : C.line });
      g.text(it.outcome === 'applied' ? '✓' : it.outcome ? '!' : active ? '●' : String(i + 1), 52, y + 34, { size: 18, weight: 700, color: col, align: 'center' });
      g.text(it.pkg.name, 80, y + 30, { size: 15, weight: 600 }); g.text(`${it.target} · v${it.from == null ? '?' : it.from} → v${it.pkg.ver} · ${F.SOURCES[it.source].label}`, 80, y + 50, { size: 12, color: C.dim });
      if (active) {
        const ss = it.stages, si = ss.indexOf(stage); let sx = 80;
        ss.forEach((st, k) => { const t = st[0].toUpperCase() + st.slice(1); g.ctx.font = `600 ${sz(10.5)}px ${SANS}`; const w = g.ctx.measureText(t).width + 16; g.box(sx, y + 58, w, 18, { r: 9, fill: k < si ? 'rgba(95,224,176,0.15)' : k === si ? acc() : 'transparent', stroke: k > si ? C.line : null }); g.text(t, sx + 8, y + 71, { size: 10.5, weight: 600, color: k === si ? '#06281c' : k < si ? C.ok : C.dim }); sx += w + 6; });
        g.text(FL.LABEL[stage] + '…', W - 48, y + 30, { size: 12.5, color: acc(), align: 'right' }); g.bar(W - 288, y + 42, 240, 6, p);
      } else if (it.outcome) g.text(g.fit(it.why, W - 360, { size: 12 }), W - 48, y + 30, { size: 12, color: col, align: 'right' });
    });
    const done = job.items.filter((i) => i.outcome).length + (job.done ? 0 : p);
    g.text('Overall', 24, H - 52, { size: 12, color: C.dim }); g.bar(90, H - 58, W - 114, 8, done / n);
  }
  function recovery(g, m) {
    const f = Math.min(1, m.ms / M.RECOVERY_MS); g.bg('#2a1d0a', '#0a0705');
    g.box(W / 2 - 300, 140, 600, 250, { fill: 'rgba(240,184,101,0.07)', stroke: C.warn, r: 18 });
    g.logo(W / 2, 196, 26, C.warn); g.text('Independent recovery', W / 2, 262, { size: 24, weight: 600, color: C.warn, align: 'center' });
    g.text('The power failed while the new firmware was not confirmed.', W / 2, 292, { size: 14, align: 'center' });
    g.text(F.ensure(m.sim).noRecovery ? 'Looking for a working recovery image…' : 'Restoring the previous image from the recovery copy…', W / 2, 316, { size: 13, color: C.dim, align: 'center' });
    g.bar(W / 2 - 200, 344, 400, 6, f, C.warn); g.text('A separate mechanism: it does not depend on RELIVE or on the failed image.', W / 2, 376, { size: 11.5, color: C.dim, align: 'center' });
  }

  // A click on the canvas: which key does it mean? ("menu:i" and "setup:i" select an entry first.)
  function keyAt(hits, x, y) { for (let i = hits.length - 1; i >= 0; i--) { const q = hits[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return q.key; } return null; }
  const click = (m, key) => M.click(m, key);
  const cycleAccent = () => { state.accent = ORDER[(ORDER.indexOf(state.accent) + 1) % ORDER.length]; return state.accent; };

  const api = { draw, keyAt, click, cycleAccent, state, W, H, ACCENTS };
  if (isNode) module.exports = api; else root.RELIVE_MODERN = api;
})(typeof window !== 'undefined' ? window : globalThis);
