// RELIVE prototype: an 80x30 text screen drawn pixel by pixel on a 640x480 canvas (8x16 cells).
// Glyphs come from the system monospace font, thresholded to one bit; box and block characters are
// drawn exactly. No font file is bundled.
(function (root) {
  'use strict';
  const COLS = 80, ROWS = 30, CW = 8, CH = 16, W = COLS * CW, H = ROWS * CH;
  const THEMES = {
    blue: { bg: [0, 0, 170], fg: [170, 170, 170], hi: [255, 255, 255], dim: [85, 85, 255], ok: [85, 255, 85],
      warn: [255, 255, 85], unk: [170, 170, 170], barBg: [170, 170, 170], barFg: [0, 0, 0], sel: [0, 170, 170], acc: [85, 255, 255], bad: [255, 85, 85] },
    amber: { bg: [18, 10, 0], fg: [255, 176, 0], hi: [255, 224, 140], dim: [140, 92, 0], ok: [255, 200, 80],
      warn: [255, 96, 32], unk: [140, 92, 0], barBg: [255, 176, 0], barFg: [18, 10, 0], sel: [110, 70, 0], acc: [255, 224, 140], bad: [255, 64, 32] },
    green: { bg: [0, 14, 0], fg: [64, 255, 64], hi: [190, 255, 190], dim: [24, 140, 24], ok: [140, 255, 140],
      warn: [255, 255, 96], unk: [24, 140, 24], barBg: [64, 255, 64], barFg: [0, 14, 0], sel: [12, 84, 12], acc: [190, 255, 190], bad: [255, 96, 96] },
  };
  const THEME_ORDER = ['blue', 'amber', 'green'];

  // ---- glyphs: system monospace font thresholded to 1-bit 8x16; box and block characters drawn exactly
  const FONT = '14px Consolas, "Lucida Console", "DejaVu Sans Mono", "Courier New", monospace';
  const glyphs = new Map();
  let gctx = null;
  function glyphCtx() {
    if (!gctx) { const gcan = document.createElement('canvas'); gcan.width = CW; gcan.height = CH; gctx = gcan.getContext('2d', { willReadFrequently: true }); }
    return gctx;
  }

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
      else if ('▁▂▃▄▅▆▇'.includes(ch)) m[i] = y >= CH - 2 * ('▁▂▃▄▅▆▇'.indexOf(ch) + 1) ? 1 : 0;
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
    else if ('█▀▄░▒▓▁▂▃▄▅▆▇'.includes(ch)) m = blockMask(ch);
    else {
      const gctx = glyphCtx();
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


  function create(canvas) {
    const chars = new Array(COLS * ROWS), fgs = new Array(COLS * ROWS), bgs = new Array(COLS * ROWS);
    const ctx = canvas ? canvas.getContext('2d') : null;
    const img = ctx ? ctx.createImageData(W, H) : null;
    const T = { theme: 'blue', COLS, ROWS, W, H, THEME_ORDER };
    T.clear = (bg = 'bg', fg = 'fg') => { chars.fill(' '); fgs.fill(fg); bgs.fill(bg); };
    T.put = (x, y, text, fg = 'fg', bg) => {
      const s = Array.from(String(text));
      for (let i = 0; i < s.length; i++) {
        const cx = x + i; if (cx < 0 || cx >= COLS || y < 0 || y >= ROWS) continue;
        const k = y * COLS + cx; chars[k] = s[i]; fgs[k] = fg; if (bg) bgs[k] = bg;
      }
    };
    T.fill = (x, y, w, h, bg, ch = ' ', fg = 'fg') => {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        if (i < 0 || i >= COLS || j < 0 || j >= ROWS) continue;
        const k = j * COLS + i; chars[k] = ch; fgs[k] = fg; bgs[k] = bg;
      }
    };
    T.box = (x, y, w, h, fg = 'fg', double = false) => {
      const [tl, tr, bl, br, hz, vt] = double ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│'];
      T.put(x, y, tl + hz.repeat(w - 2) + tr, fg);
      for (let j = 1; j < h - 1; j++) { T.put(x, y + j, vt, fg); T.put(x + w - 1, y + j, vt, fg); }
      T.put(x, y + h - 1, bl + hz.repeat(w - 2) + br, fg);
    };
    T.fit = (s, n) => { const a = Array.from(String(s)); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join('') + ' '.repeat(n - a.length); };
    T.center = (y, s, fg) => T.put(Math.floor((COLS - Array.from(s).length) / 2), y, s, fg);
    T.text = () => { const rows = []; for (let y = 0; y < ROWS; y++) rows.push(chars.slice(y * COLS, (y + 1) * COLS).join('').replace(/\s+$/, '')); return rows; };
    T.cycleTheme = () => { T.theme = THEME_ORDER[(THEME_ORDER.indexOf(T.theme) + 1) % THEME_ORDER.length]; };
    T.paint = () => {
      if (!ctx) return;
      const t = THEMES[T.theme], d = img.data;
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
    };
    T.clear();
    return T;
  }

  const api = { create, THEMES, COLS, ROWS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RELIVE_TERM = api;
})(typeof window !== 'undefined' ? window : globalThis);
