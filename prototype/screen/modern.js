// RELIVE prototype: the firmware window drawn like a modern UEFI (graphics, not a text grid).
// It draws the same machine state as screens.js, returns clickable regions, and has no DOM.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const V = need('RELIVE_VOCAB', '../sim/vocab.js'), HW = need('RELIVE_HW', '../sim/hardware.js'), SIM = need('RELIVE_SIM', '../sim/engine.js'), P = need('RELIVE_PROBES', '../sim/probes.js'), M = need('RELIVE_MACHINE', './machine.js');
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
    ({ off, post, postfail, menu, os, life, setup, maint, service }[m.phase])(g, m);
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
      const t = label ? `${k}  ${label}` : k; g.ctx.font = `600 12px ${SANS}`; const w = g.ctx.measureText(t).width + 20;
      g.box(x, y, w, 26, { r: 13, fill: C.card2, stroke: C.line }); g.text(t, x + 10, y + 18, { size: 12, weight: 600, color: C.dim }); g.hit(x, y, w, 26, k === 'Esc' ? 'Escape' : k === 'R' ? 'r' : k); x += w + 8;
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

  function life(g, m) {
    const sm = P.summary(m.sim), s = m.sim, board = CATALOG.board[s.build.board];
    g.bg(); topbar(g, m, 'RELIVE Life', `${m.name} · ${board.name} · day ${Math.floor(s.t / 24)}`);
    M.LIFE_TABS.forEach(([k, label, id], i) => { const y = 80 + i * 40, sel = m.tab === id; g.box(18, y, 150, 34, { r: 10, fill: sel ? C.card2 : 'transparent', stroke: sel ? acc() : null }); g.text(label, 34, y + 22, { size: 14.5, weight: sel ? 600 : 400, color: sel ? C.text : C.dim }); g.text(k, 152, y + 22, { size: 11, color: '#58737f', align: 'right' }); g.hit(18, y, 150, 34, k); });
    g.box(18, 372, 150, 110, { fill: C.card }); g.ring(93, 410, 28, sm.coverage || 0, acc(), sm.coverage == null ? 'n/a' : Math.round(sm.coverage * 100) + '%'); g.text('coverage', 93, 452, { size: 11, color: C.dim, align: 'center' }); g.text(`${sm.flags} worth a look`, 93, 472, { size: 11.5, color: sm.flags ? C.warn : C.ok, align: 'center' });
    const x0 = 188, w0 = W - x0 - 20; g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(x0, 72, w0, 410); g.ctx.clip();
    ({ live, probes: tabProbes, ram: tabRam, timeline: tabTimeline, privacy: tabPrivacy, verify: tabVerify, help: tabHelp })[m.tab](g, m, sm, x0, w0); g.ctx.restore();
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

  function setup(g, m) {
    const board = CATALOG.board[m.sim.build.board], items = M.setupItems(m);
    g.bg('#0d1822', '#070d13'); topbar(g, m, 'Setup', `Hypothetica UEFI 2.7 · ${board.firmware}`);
    if (!items.length) { g.box(48, 110, W - 96, 150, { fill: C.card }); g.text('Advanced settings are not offered on this board.', 72, 160, { size: 20 }); g.text('It has no RELIVE: changes would not be recorded, so none are allowed here.', 72, 192, { size: 14, color: C.dim }); hints(g, m); return; }
    g.text('Tweaker', 48, 104, { size: 26, weight: 300 }); g.text('SETTING', 72, 140, { size: 11, weight: 700, color: C.dim }); g.text('VALUE', 420, 140, { size: 11, weight: 700, color: C.dim }); g.text('STOCK', 700, 140, { size: 11, weight: 700, color: C.dim });
    items.forEach((it, i) => {
      const y = 152 + i * 44, sel = i === m.setupIdx; g.box(48, y, W - 96, 38, { r: 10, fill: sel ? C.card2 : C.card, stroke: sel ? acc() : null, lw: 2 });
      if (it.action) { g.text(it.label, 72, y + 25, { size: 14.5, color: sel ? acc() : C.text, weight: 600 }); g.hit(48, y, W - 96, 38, 'setup:' + i); return; }
      const val = it.options ? it.value : `${it.value.toFixed(it.dec)}${it.unit}`, stock = it.options ? it.stock : `${(+it.stock).toFixed(it.dec)}${it.unit}`, changed = !it.locked && String(it.value) !== String(it.stock);
      g.text(it.label, 72, y + 25, { size: 14.5 }); if (sel && !it.locked) g.text('◀', 396, y + 25, { size: 13, color: acc() });
      g.pill(it.locked ? 'locked' : val, 420, y + 7, { size: 13, color: it.locked ? C.dim : changed ? C.warn : C.text, stroke: changed ? C.warn : null }); g.text(stock, 700, y + 25, { size: 13, color: C.dim }); g.hit(48, y, W - 96, 38, 'setup:' + i);
    });
    const yy = 152 + items.length * 44 + 14;
    g.text('Every change is written to the RELIVE log with its date (see Timeline).', 48, yy, { size: 13, color: C.ok });
    g.text(CATALOG.cpu[m.sim.build.cpu].unlocked ? 'Overclocking is allowed: RELIVE only records it, it never forbids it.' : 'This processor is locked: it cannot be overclocked.', 48, yy + 22, { size: 13, color: C.dim });
    hints(g, m);
  }

  function maint(g, m) {
    const md = m.model, board = CATALOG.board[m.sim.build.board];
    g.bg(); topbar(g, m, 'RELIVE Maintenance', `BIOS update (simulated) · ${board.name} · v${md.devices.find((d) => d.id === 'board').version} · ${md.phase}`);
    g.box(24, 78, 330, 400, { fill: C.card });
    M.STEPS.forEach((st, i) => { const n = i + 1, done = md.step > n || md.phase === 'booted' || (n === 7 && md.pending), cur = md.step === n || (n === 1 && md.mode === 'maintenance' && md.step === 0), y = 112 + i * 48, col = done ? C.ok : cur ? acc() : '#3f5864';
      if (i < M.STEPS.length - 1) { g.ctx.fillStyle = C.line; g.ctx.fillRect(48, y + 12, 2, 36); } g.ctx.fillStyle = done ? C.ok : cur ? acc() : C.card2; g.ctx.beginPath(); g.ctx.arc(49, y, 11, 0, 7); g.ctx.fill(); g.ctx.strokeStyle = col; g.ctx.lineWidth = 2; g.ctx.stroke();
      g.text(done ? '✓' : String(n), 49, y + 5, { size: 12, weight: 700, color: done || cur ? '#06281c' : C.dim, align: 'center' }); g.text(g.fit(st, 250, { size: 14 }), 72, y + 5, { size: 14, color: done ? C.ok : cur ? C.text : C.dim, weight: cur ? 600 : 400 }); });
    g.box(372, 78, W - 396, 250, { fill: C.card }); title(g, 'Log', 390, 102);
    md.log.slice(-8).forEach((l, i) => g.text(g.fit(l, W - 440, { size: 13, mono: true }), 390, 130 + i * 24, { size: 13, mono: true, color: /REJECT|fail|required/i.test(l) ? C.warn : C.text }));
    const a = M.nextAction(m), f = M.failures(m);
    g.box(372, 342, W - 396, 136, { fill: C.card }); let bx = 390;
    if (a) { const t = a.label; g.ctx.font = `600 15px ${SANS}`; const bw = g.ctx.measureText(t).width + 40; g.box(bx, 366, bw, 40, { r: 20, fill: acc() }); g.text(t, bx + 20, 392, { size: 15, weight: 600, color: '#06281c' }); g.hit(bx, 366, bw, 40, 'Enter'); } else g.text('No further action here.', bx, 392, { size: 14, color: C.dim });
    let fy = 424; f.forEach(([k, l]) => { const t = `${k}  ${l}`; g.ctx.font = `600 12px ${SANS}`; const bw = g.ctx.measureText(t).width + 20; if (bx + bw > W - 30) { bx = 390; fy += 34; } g.box(bx, fy, bw, 26, { r: 13, fill: 'transparent', stroke: C.warn }); g.text(t, bx + 10, fy + 18, { size: 12, weight: 600, color: C.warn }); g.hit(bx, fy, bw, 26, k); bx += bw + 8; });
    (m.notes || []).slice(-1).forEach((n) => g.text(g.fit(n, W - 440, { size: 13 }), 390, 462, { size: 13, color: C.ok }));
    if (md.phase === 'recovery_required') g.text('No POST or failed confirmation: independent recovery is a separate mechanism.', 390, 316, { size: 13, color: C.bad });
    hints(g, m);
  }

  function service(g, m) {
    g.bg('#2a0f12', '#0a0405'); g.box(W / 2 - 320, 150, 640, 230, { fill: 'rgba(255,123,114,0.07)', stroke: C.bad, r: 18 });
    g.text('Service required', W / 2, 220, { size: 32, weight: 600, color: C.bad, align: 'center' }); g.text('The candidate BIOS failed and independent recovery failed too.', W / 2, 262, { size: 16, align: 'center' });
    g.text('A real computer would need a repair. The model never shows a fictional success here.', W / 2, 292, { size: 14, color: C.dim, align: 'center' }); g.text('Press R to restart the simulation of this machine.', W / 2, 340, { size: 13, color: C.dim, align: 'center' });
    hints(g, m);
  }

  // A click on the canvas: which key does it mean? ("menu:i" and "setup:i" select an entry first.)
  function keyAt(hits, x, y) { for (let i = hits.length - 1; i >= 0; i--) { const q = hits[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return q.key; } return null; }
  function click(m, key) {
    if (!key) return m;
    if (key.startsWith('menu:')) { const i = +key.slice(5); m.menuIdx = i; m.countdown = -1; return M.key(m, 'Enter'); }
    if (key.startsWith('setup:')) { const i = +key.slice(6); if (m.setupIdx === i) return M.key(m, 'Enter'); m.setupIdx = i; return m; }
    return M.key(m, key);
  }
  const cycleAccent = () => { state.accent = ORDER[(ORDER.indexOf(state.accent) + 1) % ORDER.length]; return state.accent; };

  const api = { draw, keyAt, click, cycleAccent, state, W, H, ACCENTS };
  if (isNode) module.exports = api; else root.RELIVE_MODERN = api;
})(typeof window !== 'undefined' ? window : globalThis);
