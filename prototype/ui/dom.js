// RELIVE prototype: tiny DOM helpers and an icon set (no dependencies).
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; }
      if (v === false || v == null) continue;
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (v === true) e.setAttribute(k, ''); else e.setAttribute(k, v);
    }
    kids.flat(Infinity).forEach((c) => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  const P = {
    board: 'M4 4h16v16H4zM8 8h5v5H8zM15 8h2M15 12h2M8 16h9',
    cpu: 'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
    ram: 'M3 8h18v8H3zM6 8v8M10 8v8M14 8v8M18 8v8M6 16v2M10 16v2M14 16v2M18 16v2',
    gpu: 'M3 7h15v9H3zM18 9h3v5h-3zM7 11.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0M5 16v3M9 16v3',
    disk: 'M4 6h16v12H4zM8 10h3v4H8zM15 12h3',
    psu: 'M13 3L5 13h6l-1 8 8-10h-6z',
    nic: 'M12 4v6M5 10h14v5H5zM8 15v3M12 15v3M16 15v3',
    shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
    clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
    warn: 'M12 4l9 16H3zM12 10v4M12 17v.5',
    check: 'M5 12l4 4 10-10',
    cross: 'M6 6l12 12M18 6L6 18',
    info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11v5M12 8v.5',
    play: 'M7 5l12 7-12 7z', pause: 'M8 5v14M16 5v14',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
    moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    fork: 'M7 4v6a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V4M12 13v7',
    back: 'M9 7L4 12l5 5M4 12h12a4 4 0 0 1 4 4',
    bolt: 'M13 3L5 13h6l-1 8 8-10h-6z',
    thermo: 'M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0z',
    wrench: 'M14 6a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 0-2-2z',
    tag: 'M3 12V4h8l10 10-8 8z M7.5 7.5v.5',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.5M4 12h.5M4 18h.5',
    chip: 'M5 5h14v14H5zM9 9h6v6H9z', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
    store: 'M4 9l1-4h14l1 4M5 9v10h14V9M9 19v-6h6v6', globe: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16',
    key: 'M14 9a4 4 0 1 1-1 2.5L5 19v-3h3v-2h2l2-2.5', file: 'M7 3h7l4 4v14H7zM14 3v4h4',
  };
  function icon(name, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon ' + (cls || '')); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.7'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || P.info); s.append(p);
    return s;
  }
  const api = { $, h, icon, ICONS: Object.keys(P) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RELIVE_DOM = api;
})(typeof window !== 'undefined' ? window : globalThis);
