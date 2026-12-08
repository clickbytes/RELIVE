// RELIVE prototype: the board view, an SVG of the computer. Parts carry a RELIVE mark and a state colour.
(function (root) {
  'use strict';
  const { h } = root.RELIVE_DOM, HW = root.RELIVE_HW, P = root.RELIVE_PROBES;
  const { CATALOG, SLOT_NAMES } = HW;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a || {})) if (v != null && v !== false) e.setAttribute(k, v); kids.flat().forEach((c) => c && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };

  // Which probe rows belong to which drawn part.
  function groups(rows) {
    const g = { CPU: [], GPU: [], BOARD: [], DISK: [], PSU: [], RAM0: [], RAM1: [], RAM2: [], RAM3: [] };
    rows.forEach((r) => {
      if (r.part === 'RAM') { const i = HW.SLOT_NAMES.findIndex((n) => r.label === 'ram ' + n); if (i >= 0) g['RAM' + i].push(r); }
      else if (g[r.part]) g[r.part].push(r);
    });
    return g;
  }
  const tone = (rows, relive) => {
    if (relive === false) return 'unk';
    if (rows.some((r) => r.state === '!!')) return 'warn';
    if (rows.length && rows.every((r) => r.state === '--')) return 'unk';
    return 'ok';
  };
  const COL = { ok: 'var(--acc)', warn: 'var(--warn)', unk: 'var(--dim)' };

  function part(id, x, y, w, hgt, label, sub, t, relive, S, dashed) {
    const g = el('g', { class: 'part', tabindex: 0, role: 'button', 'aria-label': `${label}: ${sub}. ${relive === false ? 'No RELIVE.' : relive ? 'RELIVE.' : ''}` });
    g.append(el('title', {}, `${label} · ${sub}`));
    g.append(el('rect', { class: 'hit', x, y, width: w, height: hgt, rx: 6, fill: 'var(--panel2)', stroke: COL[t], 'stroke-width': S.focus === id ? 3 : 1.6, 'stroke-dasharray': dashed ? '4 3' : null }));
    g.append(el('text', { x: x + 6, y: y + 14, fill: 'var(--text)', 'font-size': 10.5, 'font-weight': 600 }, label));
    if (sub) g.append(el('text', { x: x + 6, y: y + hgt - 6, fill: 'var(--dim)', 'font-size': 9 }, sub));
    if (relive != null) g.append(el('circle', { cx: x + w - 9, cy: y + 9, r: 4, fill: relive ? COL.ok : 'none', stroke: relive ? COL.ok : COL.unk, 'stroke-width': 1.2 }));
    const act = () => { S.focus = S.focus === id ? null : id; S.tab = 'overview'; S.emit(); };
    g.onclick = act; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } };
    return g;
  }

  function render(S) {
    const s = S.machine.sim, b = s.build, rows = P.evaluate(s), g = groups(rows), board = CATALOG.board[b.board];
    const svg = el('svg', { viewBox: '0 0 280 400', role: 'group', 'aria-label': 'The computer: board, processor, memory slots, graphics card, drive' });
    svg.append(el('rect', { x: 2, y: 2, width: 276, height: 396, rx: 14, fill: 'var(--bg)', stroke: 'var(--line)', 'stroke-width': 1.5 }));
    svg.append(el('text', { x: 14, y: 22, fill: 'var(--dim)', 'font-size': 10 }, `${board.name} · socket ${board.socket} · ${board.mem}`));
    const cpu = CATALOG.cpu[b.cpu];
    svg.append(part('CPU', 24, 40, 96, 80, 'CPU', cpu.name.replace('Fictional Core ', ''), tone(g.CPU, board.relive), S, !board.relive));
    SLOT_NAMES.forEach((n, i) => {
      const id = b.ram[i], m = id && CATALOG.ram[id], rows2 = g['RAM' + i];
      svg.append(part('RAM' + i, 140 + i * 32, 40, 28, 132, n, m ? `${m.gb}G` : 'empty', m ? tone(rows2, m.relive) : 'unk', m ? m.relive : null, S, !m || !m.relive));
    });
    const gpu = CATALOG.gpu[b.gpu];
    svg.append(part('GPU', 24, 196, 232, 66, 'Graphics', gpu.name, b.gpu === 'none' ? 'unk' : tone(g.GPU, gpu.relive), S, b.gpu === 'none' || !gpu.relive));
    svg.append(part('DISK', 24, 276, 110, 44, 'Drive', CATALOG.disk[b.disk[0]].name.split(' ').slice(0, 2).join(' '), tone(g.DISK, null), null, S));
    svg.append(part('PSU', 146, 276, 110, 44, 'Power', CATALOG.psu[b.psu].telemetry ? 'telemetry' : 'no telemetry', CATALOG.psu[b.psu].telemetry ? tone(g.PSU, null) : 'unk', null, S, !CATALOG.psu[b.psu].telemetry));
    svg.append(part('BOARD', 24, 336, 232, 44, 'Board firmware', `${board.firmware} · v${s.parts.board.version}`, tone(g.BOARD, board.relive), S, !board.relive));
    return svg;
  }

  function detail(S) {
    const f = S.focus; if (!f) return null;
    const rows = P.evaluate(S.machine.sim), g = groups(rows)[f] || [];
    return h('div', { class: 'note' }, h('b', {}, f.startsWith('RAM') ? 'Memory ' + SLOT_NAMES[+f.slice(3)] : f), ': ', g.length ? g.map((r) => `${r.label} ${r.state}`).join(' · ') : 'no probe for this part: unknown, not zero.');
  }

  root.RELIVE_BOARD = { render, detail, groups };
})(window);
