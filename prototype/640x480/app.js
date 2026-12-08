// 640x480 — RELIVE Life concept demo: an 80x30 text screen drawn pixel by pixel on a 640x480 canvas.
// Simulated boot (splash, POST, probes) of a hypothetical machine. No network, no real hardware.
(function () {
  'use strict';
  const M = window.RELIVE640;
  const COLS = 80, ROWS = 30, CW = 8, CH = 16, W = COLS * CW, H = ROWS * CH;

  // Colour roles per theme; the blue one uses the 16-colour VGA palette of a firmware setup screen.
  const THEMES = {
    blue: { bg: [0, 0, 170], fg: [170, 170, 170], hi: [255, 255, 255], dim: [85, 85, 255], ok: [85, 255, 85],
      warn: [255, 255, 85], unk: [170, 170, 170], barBg: [170, 170, 170], barFg: [0, 0, 0], sel: [0, 170, 170], acc: [85, 255, 255] },
    amber: { bg: [18, 10, 0], fg: [255, 176, 0], hi: [255, 224, 140], dim: [140, 92, 0], ok: [255, 200, 80],
      warn: [255, 96, 32], unk: [140, 92, 0], barBg: [255, 176, 0], barFg: [18, 10, 0], sel: [110, 70, 0], acc: [255, 224, 140] },
    green: { bg: [0, 14, 0], fg: [64, 255, 64], hi: [190, 255, 190], dim: [24, 140, 24], ok: [140, 255, 140],
      warn: [255, 255, 96], unk: [24, 140, 24], barBg: [64, 255, 64], barFg: [0, 14, 0], sel: [12, 84, 12], acc: [190, 255, 190] },
  };
  const THEME_ORDER = ['blue', 'amber', 'green'];

  // ---- glyphs: system monospace font thresholded to 1-bit 8x16; box and block characters drawn exactly
  const FONT = '14px Consolas, "Lucida Console", "DejaVu Sans Mono", "Courier New", monospace';
  const glyphs = new Map();
  const gcan = document.createElement('canvas'); gcan.width = CW; gcan.height = CH;
  const gctx = gcan.getContext('2d', { willReadFrequently: true });

  const BOX = { // [up, down, left, right]: 0 none, 1 single, 2 double
    '─': [0, 0, 1, 1], '│': [1, 1, 0, 0], '┌': [0, 1, 0, 1], '┐': [0, 1, 1, 0], '└': [1, 0, 0, 1], '┘': [1, 0, 1, 0],
    '├': [1, 1, 0, 1], '┤': [1, 1, 1, 0], '┬': [0, 1, 1, 1], '┴': [1, 0, 1, 1], '┼': [1, 1, 1, 1],
    '═': [0, 0, 2, 2], '║': [2, 2, 0, 0], '╔': [0, 2, 0, 2], '╗': [0, 2, 2, 0], '╚': [2, 0, 0, 2], '╝': [2, 0, 2, 0],
    '╟': [2, 2, 0, 1], '╢': [2, 2, 1, 0], '╤': [0, 1, 2, 2], '╧': [1, 0, 2, 2],
  };
  function boxMask([u, d, l, r]) {
    const m = new Uint8Array(CW * CH);
    const set = (x, y) => { if (x >= 0 && x < CW && y >= 0 && y < CH) m[y * CW + x] = 1; };
    const hline = (y, x0, x1) => { for (let x = x0; x <= x1; x++) set(x, y); };
    const vline = (x, y0, y1) => { for (let y = y0; y <= y1; y++) set(x, y); };
    const cx = 3, cy = 7; // single-line centre; double lines sit at cx-1/cx+2 and cy-2/cy+2
    const vx = (u === 2 || d === 2) ? [cx - 1, cx + 2] : [cx];
    const hy = (l === 2 || r === 2) ? [cy - 2, cy + 2] : [cy];
    const x0 = Math.min(...vx), x1 = Math.max(...vx), y0 = Math.min(...hy), y1 = Math.max(...hy);
    if (l) for (const y of (l === 2 ? [cy - 2, cy + 2] : [cy])) hline(y, 0, (u || d) ? (l === 2 && y === (d ? y0 : y1) ? x0 : x1) : x1);
    if (r) for (const y of (r === 2 ? [cy - 2, cy + 2] : [cy])) hline(y, (u || d) ? (r === 2 && y === (d ? y0 : y1) ? x1 : x0) : x0, CW - 1);
    if (u) for (const x of (u === 2 ? [cx - 1, cx + 2] : [cx])) vline(x, 0, (l || r) ? (u === 2 && x === (r ? x1 : x0) ? y0 : y1) : y1);
    if (d) for (const x of (d === 2 ? [cx - 1, cx + 2] : [cx])) vline(x, (l || r) ? (d === 2 && x === (r ? x1 : x0) ? y1 : y0) : y0, CH - 1);
    if (!l && !r) for (const x of vx) vline(x, 0, CH - 1);
    if (!u && !d) for (const y of hy) hline(y, 0, CW - 1);
    return m;
  }
  function blockMask(ch) {
    const m = new Uint8Array(CW * CH);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x;
      if (ch === '█') m[i] = 1;
      else if (ch === '▀') m[i] = y < 8 ? 1 : 0;
      else if (ch === '▄') m[i] = y >= 8 ? 1 : 0;
      else if (ch === '░') m[i] = (x % 4 === 0 && y % 2 === 0) || (x % 4 === 2 && y % 2 === 1) ? 1 : 0;
      else if (ch === '▒') m[i] = (x + y) % 2 === 0 ? 1 : 0;
      else if (ch === '▓') m[i] = (x % 4 === 0 && y % 2 === 0) || (x % 4 === 2 && y % 2 === 1) ? 0 : 1;
    }
    return m;
  }
  function glyph(ch) {
    let m = glyphs.get(ch);
    if (m) return m;
    if (BOX[ch]) m = boxMask(BOX[ch]);
    else if ('█▀▄░▒▓'.includes(ch)) m = blockMask(ch);
    else {
      gctx.clearRect(0, 0, CW, CH);
      gctx.fillStyle = '#fff'; gctx.font = FONT; gctx.textBaseline = 'alphabetic';
      const w = gctx.measureText(ch).width;
      gctx.fillText(ch, Math.round((CW - w) / 2), 12);
      const px = gctx.getImageData(0, 0, CW, CH).data;
      m = new Uint8Array(CW * CH);
      for (let i = 0; i < CW * CH; i++) m[i] = px[i * 4 + 3] >= 100 ? 1 : 0;
    }
    glyphs.set(ch, m);
    return m;
  }

  // ---- text buffer
  const chars = new Array(COLS * ROWS), fgs = new Array(COLS * ROWS), bgs = new Array(COLS * ROWS);
  function clear(bg = 'bg', fg = 'fg') { chars.fill(' '); fgs.fill(fg); bgs.fill(bg); }
  function put(x, y, text, fg = 'fg', bg) {
    const s = Array.from(String(text));
    for (let i = 0; i < s.length; i++) {
      const cx = x + i; if (cx < 0 || cx >= COLS || y < 0 || y >= ROWS) continue;
      const k = y * COLS + cx; chars[k] = s[i]; fgs[k] = fg; if (bg) bgs[k] = bg;
    }
  }
  function fill(x, y, w, h, bg, ch = ' ', fg = 'fg') {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (i < 0 || i >= COLS || j < 0 || j >= ROWS) continue;
      const k = j * COLS + i; chars[k] = ch; fgs[k] = fg; bgs[k] = bg;
    }
  }
  function box(x, y, w, h, fg = 'fg', double = false) {
    const [tl, tr, bl, br, hz, vt] = double ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│'];
    put(x, y, tl + hz.repeat(w - 2) + tr, fg);
    for (let j = 1; j < h - 1; j++) { put(x, y + j, vt, fg); put(x + w - 1, y + j, vt, fg); }
    put(x, y + h - 1, bl + hz.repeat(w - 2) + br, fg);
  }
  const fit = (s, n) => { const a = Array.from(String(s)); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join('') + ' '.repeat(n - a.length); };
  const center = (y, s, fg) => put(Math.floor((COLS - Array.from(s).length) / 2), y, s, fg);

  // ---- canvas
  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  let theme = 'blue';
  function paint() {
    const t = THEMES[theme], d = img.data;
    for (let cy = 0; cy < ROWS; cy++) for (let cx = 0; cx < COLS; cx++) {
      const k = cy * COLS + cx, m = glyph(chars[k]), f = t[fgs[k]] || t.fg, b = t[bgs[k]] || t.bg;
      for (let y = 0; y < CH; y++) {
        let p = ((cy * CH + y) * W + cx * CW) * 4;
        for (let x = 0; x < CW; x++, p += 4) {
          const c = m[y * CW + x] ? f : b;
          d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    document.body.style.background = `rgb(${t.bg.map((v) => Math.round(v * 0.35)).join(',')})`;
  }
  function fitScale() {
    const s = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
    canvas.style.width = `${W * s}px`; canvas.style.height = `${H * s}px`;
  }
  addEventListener('resize', fitScale);

  // ---- state
  const S = { phase: 'splash', t0: 0, tab: 'probes', device: 1, probeLines: [], memory: 0, timers: [] };
  const later = (ms, fn) => S.timers.push(setTimeout(fn, ms));
  function stopTimers() { S.timers.forEach(clearTimeout); S.timers = []; }

  const BIG = { // 5x7 digits for the splash logo
    '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    'x': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  };
  function drawSplash() {
    clear('bg', 'fg');
    const word = '640x480', x0 = Math.floor((COLS - word.length * 6 + 1) / 2);
    for (let r = 0; r < 7; r++) {
      let line = '';
      for (const c of word) line += BIG[c][r].replace(/#/g, '█').replace(/\./g, ' ') + ' ';
      put(x0, 7 + r, line, r < 3 ? 'hi' : 'acc');
    }
    center(16, 'R E L I V E   L I F E', 'hi');
    center(18, 'a lifetime report for hardware · concept demo', 'fg');
    center(19, 'every company, product and number on these screens is hypothetical', 'dim');
    center(24, '▒▒▒ press any key ▒▒▒', 'warn');
    center(28, 'RELIVE · a concept to be revised, not a product', 'dim');
  }
  function drawPost() {
    clear('bg', 'fg');
    const m = M.MACHINE;
    put(1, 0, m.firmware + '  (simulated)', 'hi');
    put(1, 1, `Copyright (C) 2026 ${m.vendor}`, 'fg');
    put(1, 2, '(a hypothetical vendor; no real firmware)', 'dim');
    box(60, 0, 19, 4, 'acc', true);
    put(62, 1, '░▒▓ HYPOTHETICA', 'acc'); put(62, 2, '    HX-690 ▓▒░', 'acc');
    const rows = [
      ['Board', m.board], ['Processor', m.cpu],
      ['Memory', `${M.fmt(S.memory)} MB ${S.memory >= m.memoryMB ? 'OK' : ''}`],
      ['Memory profile', m.memory], ['Storage', m.storage[0]], ['', m.storage[1]], ['Graphics', m.graphics],
      ['Network', 'none (offline: normal boot never needs it)'],
    ];
    const shown = Math.min(rows.length, Math.floor((Date.now() - S.t0) / 220));
    rows.slice(0, shown).forEach(([k, v], i) => { put(1, 5 + i, fit(k, 15) + (k ? ': ' : '  '), 'fg'); put(18, 5 + i, v, 'hi'); });
    if (shown >= rows.length) {
      put(1, 15, 'RELIVE maintenance layer present (concept demo)', 'ok');
      put(1, 17, 'Press DEL for Setup   F8 Boot menu   F11 RELIVE Life', 'fg');
    }
    if (S.f11) put(1, 19, 'F11 pressed: starting RELIVE Life probes ...', 'warn');
    put(1, 28, 'HX690.F12  ·  POST 0xA2  ·  simulated, nothing is read from this computer', 'dim');
  }
  function startPost() {
    stopTimers(); S.phase = 'post'; S.t0 = Date.now(); S.memory = 0; S.f11 = false;
    const tick = () => {
      if (S.phase !== 'post') return;
      S.memory = Math.min(M.MACHINE.memoryMB, S.memory + 1024);
      render();
      if (S.memory < M.MACHINE.memoryMB || Date.now() - S.t0 < 1900) later(45, tick);
      else { later(500, () => { S.f11 = true; render(); later(900, startProbing); }); }
    };
    tick();
  }
  function startProbing() {
    stopTimers(); S.phase = 'probing'; S.probeLines = [];
    const queue = [];
    M.DEVICES.forEach((d) => {
      queue.push([`device ${d.cls}: ${d.name}`, null]);
      M.evaluate(d).forEach((r) => queue.push([`  probe ${r.label} `, r.state]));
    });
    const step = () => {
      if (S.phase !== 'probing') return;
      S.probeLines.push(queue.shift()); render();
      if (queue.length) later(55, step); else later(700, () => { S.phase = 'app'; render(); });
    };
    step();
  }
  function stateColor(s) { return s === 'OK' ? 'ok' : s === '!!' ? 'warn' : 'unk'; }
  function drawProbing() {
    clear('bg', 'fg');
    put(1, 0, 'RELIVE Life · probing (simulated)', 'hi');
    put(1, 1, '─'.repeat(78), 'dim');
    const view = S.probeLines.slice(-25);
    view.forEach(([text, st], i) => {
      if (st === null) { put(1, 3 + i, text, 'acc'); return; }
      put(1, 3 + i, Array.from(text + '.'.repeat(66)).slice(0, 66).join(''), 'fg');
      put(68, 3 + i, `[ ${st} ]`, stateColor(st));
    });
  }

  const TABS = [['F1', 'Help', 'help'], ['F2', 'Device', 'device'], ['F3', 'Probes', 'probes'],
    ['F4', 'Timeline', 'timeline'], ['F5', 'Privacy', 'privacy'], ['F9', 'Verify', 'verify'], ['F10', 'Exit', 'exit']];
  function drawFrame() {
    clear('bg', 'fg');
    put(1, 0, '640x480 · RELIVE Life', 'hi');
    put(COLS - 25, 0, 'DEMO · hypothetical data', 'warn');
    put(0, 1, '═'.repeat(COLS), 'dim');
    fill(0, 29, COLS, 1, 'barBg', ' ', 'barFg');
    let x = 1;
    TABS.forEach(([k, label, id]) => {
      const sel = S.tab === id;
      put(x, 29, `${k} ${label}`, sel ? 'hi' : 'barFg', sel ? 'sel' : 'barBg');
      TAB_HIT.push([x, x + k.length + label.length + 1, id]);
      x += k.length + label.length + 3;
    });
  }
  const TAB_HIT = [];
  function drawApp() {
    TAB_HIT.length = 0;
    drawFrame();
    const d = M.DEVICES[S.device], sm = M.summary(d);
    put(1, 2, fit(`${fit(d.cls, 9)} ${d.name}`, 44), 'hi');
    put(1, 3, `made ${d.made} · ${d.note}`, 'dim');
    const cov = sm.coverage == null ? 'unknown' : `${Math.round(sm.coverage * 100)}%`;
    put(46, 2, `probes ${sm.measured}/${sm.total} · coverage ${cov}`, 'fg');
    put(46, 3, `${sm.flags} worth a look · device ${S.device + 1}/3`, sm.flags ? 'warn' : 'ok');
    put(0, 4, '─'.repeat(COLS), 'dim');
    ({ probes: tabProbes, device: tabDevice, timeline: tabTimeline, privacy: tabPrivacy, verify: tabVerify, help: tabHelp, exit: tabExit })[S.tab](d, sm);
  }
  function tabProbes(d, sm) {
    put(1, 5, fit('PROBE', 20) + fit('SOURCE', 8) + fit('RESULT', 42) + 'STATE', 'acc');
    sm.rows.forEach((r, i) => {
      put(1, 6 + i, fit(r.label, 20), 'fg'); put(21, 6 + i, fit(r.source, 8), 'dim');
      put(29, 6 + i, fit(r.result, 42), r.state === '--' ? 'unk' : 'hi');
      put(71, 6 + i, `[ ${r.state} ]`, stateColor(r.state));
    });
    put(0, 26, '─'.repeat(COLS), 'dim');
    put(1, 27, '[ OK ] fine  [ !! ] worth a look, not a verdict  [ -- ] unknown, not guessed', 'fg');
  }
  function tabDevice() {
    put(1, 5, 'Choose a device (1 to 3, or arrows):', 'acc');
    M.DEVICES.forEach((d, i) => {
      const sm = M.summary(d), y = 7 + i * 4, sel = i === S.device;
      box(2, y, 76, 4, sel ? 'hi' : 'dim');
      put(4, y + 1, `${i + 1}  ${fit(d.cls, 9)} ${d.name}`, sel ? 'hi' : 'fg');
      put(7, y + 2, `${d.note} · ${M.fmt(d.powerOnHours)} h · ${sm.flags} worth a look`, sm.flags ? 'warn' : 'ok');
    });
    put(1, 20, 'The same model of card can tell two very different stories (devices 1 and 2).', 'dim');
  }
  function tabTimeline(d) {
    put(1, 5, 'Device life, as recorded by the device itself:', 'acc');
    d.timeline.forEach(([when, what], i) => {
      const y = 7 + i * 2;
      put(3, y, when, 'hi'); put(12, y, i === d.timeline.length - 1 ? '└─' : '├─', 'dim'); put(15, y, what, 'fg');
      if (i < d.timeline.length - 1) put(12, y + 1, '│', 'dim');
    });
    put(1, 25, 'Owners appear only as "owner 1", "owner 2": never names, accounts or places.', 'dim');
  }
  function tabPrivacy() {
    const keep = ['hours, load bands and temperatures, as totals', 'setting changes: what, when, for how long',
      'repairs and updates, with dates', 'counter resets and missing intervals'];
    const never = ['location or where the device was used', 'user names, accounts, e-mail addresses',
      'serial numbers, network addresses', 'programs run, files, browsing'];
    put(2, 6, 'RECORDED', 'ok'); keep.forEach((s, i) => put(4, 8 + i, '+ ' + s, 'fg'));
    put(2, 14, 'NEVER RECORDED', 'warn'); never.forEach((s, i) => put(4, 16 + i, '- ' + s, 'fg'));
    put(2, 22, 'The report stays on the device. Export only with the owner\'s consent.', 'hi');
    put(2, 23, 'A reset at resale is itself recorded as a reset, never hidden.', 'hi');
    put(2, 25, `checked: ${M.forbiddenKeys(M.DEVICES).length} forbidden fields in the demo data`, 'dim');
  }
  function tabVerify(d) {
    const rows = [['signature', 'valid (simulated)', 'OK'], ['counter continuity', 'continuous since manufacture', 'OK'],
      ['missing intervals', d.missingHours ? `${M.fmt(d.missingHours)} h, shown as missing` : 'none', d.missingHours ? '!!' : 'OK'],
      ['counter resets', 'none', 'OK'], ['report age', 'read now, at boot', 'OK']];
    put(1, 5, 'What a buyer can check before paying:', 'acc');
    rows.forEach(([k, v, s], i) => { put(3, 7 + i * 2, fit(k, 22), 'fg'); put(26, 7 + i * 2, fit(v, 40), 'hi'); put(71, 7 + i * 2, `[ ${s} ]`, stateColor(s)); });
    put(1, 19, 'A valid signature shows the record was not edited after the fact.', 'dim');
    put(1, 20, 'It does not prove the sensors were accurate.', 'dim');
  }
  function tabHelp() {
    const lines = [['F1-F5, F9, F10', 'switch screens (or click the bottom bar)'], ['1 2 3 / arrows', 'choose a device'],
      ['T', 'theme: firmware blue, amber, green phosphor'], ['S', 'CRT scanlines on or off'], ['R', 'reboot the simulated machine'],
      ['SOURCE', 'FW firmware · SPD memory module · SMART drive'], ['', 'SENSOR on-device counter · LOG RELIVE maintenance log'],
      ['STATE', 'OK fine · !! worth a look, not a verdict · -- unknown']];
    lines.forEach(([k, v], i) => { put(2, 5 + i * 2, fit(k, 16), 'hi'); put(19, 5 + i * 2, v, 'fg'); });
    put(2, 22, 'Purpose of a workload (mining, AI training, rendering) cannot be measured:', 'warn');
    put(2, 23, 'the report shows the load profile and leaves the judgement to the reader.', 'warn');
  }
  function tabExit() {
    put(1, 8, 'Leaving RELIVE Life. The simulated machine would now continue', 'fg');
    put(1, 9, 'to its operating system, offline, exactly as it would without RELIVE.', 'fg');
    put(1, 12, 'R  reboot the demo      F3  back to the probes', 'hi');
  }

  function render() {
    if (S.phase === 'splash') drawSplash();
    else if (S.phase === 'post') drawPost();
    else if (S.phase === 'probing') drawProbing();
    else drawApp();
    paint();
  }

  const FKEYS = { F1: 'help', F2: 'device', F3: 'probes', F4: 'timeline', F5: 'privacy', F9: 'verify', F10: 'exit' };
  function key(k) {
    if (k === 't' || k === 'T') { theme = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]; render(); return true; }
    if (k === 's' || k === 'S') { document.body.classList.toggle('crt'); return true; }
    if (k === 'r' || k === 'R') { stopTimers(); S.phase = 'splash'; render(); return true; }
    if (S.phase === 'splash') { startPost(); return true; }
    if (S.phase === 'post' || S.phase === 'probing') { stopTimers(); S.phase = 'app'; render(); return true; }
    if (FKEYS[k]) { S.tab = FKEYS[k]; render(); return true; }
    if ('123'.includes(k) && k.length === 1) { S.device = Number(k) - 1; render(); return true; }
    if (k === 'ArrowDown' || k === 'ArrowRight') { S.device = (S.device + 1) % 3; render(); return true; }
    if (k === 'ArrowUp' || k === 'ArrowLeft') { S.device = (S.device + 2) % 3; render(); return true; }
    return false;
  }
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.altKey || e.metaKey) return; if (key(e.key)) e.preventDefault(); });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const cx = Math.floor(((e.clientX - r.left) / r.width) * COLS), cy = Math.floor(((e.clientY - r.top) / r.height) * ROWS);
    if (S.phase === 'app' && cy === 29) { const hit = TAB_HIT.find(([a, b]) => cx >= a && cx <= b); if (hit) { S.tab = hit[2]; render(); } return; }
    if (S.phase === 'app' && S.tab === 'device' && cy >= 7 && cy < 19) { S.device = Math.floor((cy - 7) / 4); render(); return; }
    if (S.phase !== 'app') key(' ');
  });

  fitScale();
  const start = new URLSearchParams(location.search).get('screen'); // for screenshots: ?screen=post|probes|device|...
  if (start === 'post') startPost();
  else if (start && start !== 'splash') { S.phase = 'app'; S.tab = start; if (/^[123]$/.test(new URLSearchParams(location.search).get('device') || '')) S.device = Number(new URLSearchParams(location.search).get('device')) - 1; }
  const th = new URLSearchParams(location.search).get('theme');
  if (THEMES[th]) theme = th;
  render();
})();
