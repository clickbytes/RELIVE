// RELIVE prototype: the parts shelf (what fits what, with the reason), the ordinary twin of a
// build, and the fictional machine profiles of the repository. No real machine is embedded.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const HW = isNode ? require('./hardware.js') : root.RELIVE_HW;
  const { CATALOG } = HW;
  const CATS = { board: 'Board', cpu: 'Processor', ram: 'Memory', gpu: 'Graphics', disk: 'Drive', psu: 'Power supply' };
  const copy = (b) => JSON.parse(JSON.stringify(b));
  const first = (list, ok) => list.find(ok);

  // Put a part into a draft. If it does not fit what is already there, the other part is changed
  // too, and every such change is reported, never silent.
  function choose(draft, cat, id, slot) {
    const b = copy(draft), changes = [];
    if (cat === 'ram') b.ram[slot] = id || null;
    else if (cat === 'disk') b.disk = [id];
    else b[cat] = id;
    if (cat === 'ram' && id && CATALOG.ram[id].type !== CATALOG.board[b.board].mem) {
      const bd = first(Object.keys(CATALOG.board), (k) => CATALOG.board[k].mem === CATALOG.ram[id].type); b.board = bd; changes.push(`board changed to ${CATALOG.board[bd].name} (${CATALOG.ram[id].type})`);
      b.ram = b.ram.map((r, i) => { if (r && i !== slot && CATALOG.ram[r].type !== CATALOG.board[bd].mem) { const m = first(Object.keys(CATALOG.ram), (k) => CATALOG.ram[k].type === CATALOG.board[bd].mem); changes.push(`memory ${HW.SLOT_NAMES[i]} changed to ${CATALOG.ram[m].name}`); return m; } return r; });
      if (!CATALOG.cpu[b.cpu].sockets.includes(CATALOG.board[bd].socket)) { const c = first(Object.keys(CATALOG.cpu), (k) => CATALOG.cpu[k].sockets.includes(CATALOG.board[bd].socket)); b.cpu = c; changes.push(`processor changed to ${CATALOG.cpu[c].name}`); }
    }
    if (cat === 'board') {
      const board = CATALOG.board[b.board];
      if (!CATALOG.cpu[b.cpu].sockets.includes(board.socket)) { const c = first(Object.keys(CATALOG.cpu), (k) => CATALOG.cpu[k].sockets.includes(board.socket)); b.cpu = c; changes.push(`processor changed to ${CATALOG.cpu[c].name} (socket ${board.socket})`); }
      b.ram.forEach((r, i) => { if (r && CATALOG.ram[r].type !== board.mem) { const m = first(Object.keys(CATALOG.ram), (k) => CATALOG.ram[k].type === board.mem); changes.push(`memory ${HW.SLOT_NAMES[i]} changed to ${CATALOG.ram[m].name} (${board.mem})`); b.ram[i] = m; } });
    }
    if (cat === 'cpu' && !CATALOG.cpu[id].sockets.includes(CATALOG.board[b.board].socket)) {
      const bd = first(Object.keys(CATALOG.board), (k) => CATALOG.board[k].socket === CATALOG.cpu[id].sockets[0]); b.board = bd; changes.push(`board changed to ${CATALOG.board[bd].name}`);
      const board = CATALOG.board[bd]; b.ram.forEach((r, i) => { if (r && CATALOG.ram[r].type !== board.mem) { const m = first(Object.keys(CATALOG.ram), (k) => CATALOG.ram[k].type === board.mem); b.ram[i] = m; changes.push(`memory ${HW.SLOT_NAMES[i]} changed to ${CATALOG.ram[m].name}`); } });
    }
    return { build: b, changes, errors: HW.buildErrors(b) };
  }

  // The shelf for one category: every part, whether it fits as it is, and what would have to change.
  function options(draft, cat, slot) {
    const cat0 = CATALOG[cat];
    const rows = Object.entries(cat0).map(([id, p]) => {
      const r = choose(draft, cat, id, slot);
      return { id, name: p.name, relive: cat === 'gpu' ? !!p.relive : p.relive == null ? null : !!p.relive, fits: r.changes.length === 0, changes: r.changes, valid: r.errors.length === 0 };
    });
    if (cat === 'ram') rows.unshift({ id: null, name: 'empty slot', relive: null, fits: true, changes: [], valid: true });
    return rows;
  }

  // The same computer with every part that has RELIVE swapped for an ordinary one, where one exists.
  function ordinaryTwin(build) {
    const b = copy(build), board = CATALOG.board[b.board];
    if (board.relive) { const o = first(Object.keys(CATALOG.board), (k) => !CATALOG.board[k].relive && CATALOG.board[k].socket === board.socket && CATALOG.board[k].mem === board.mem); if (o) b.board = o; }
    b.ram = b.ram.map((r) => { if (!r || !CATALOG.ram[r].relive) return r; const o = first(Object.keys(CATALOG.ram), (k) => !CATALOG.ram[k].relive && CATALOG.ram[k].type === CATALOG.board[b.board].mem); return o || r; });
    if (CATALOG.gpu[b.gpu].relive) { const o = first(Object.keys(CATALOG.gpu), (k) => k !== 'none' && !CATALOG.gpu[k].relive); if (o) b.gpu = o; }
    return b;
  }

  // The fictional machine profiles of /machines (invented vendor, random class GUIDs).
  const PROFILES = {
    'fictional-board-a': { name: 'fictional-board-a', rev: 'A', board: '1.0', bios: 'A100 (01/15/2026)', esrt: [['bdf987b6-5cc1-4422-bd4c-12ad62083a9a', 'system firmware', 100], ['01eaaf65-6f7b-4155-84ce-df2983df3b61', 'device firmware', 7]] },
    'fictional-board-a-rev11': { name: 'fictional-board-a-rev11', rev: 'B', board: '1.1', bios: 'A100 (01/15/2026)', esrt: [['bdf987b6-5cc1-4422-bd4c-12ad62083a9a', 'system firmware', 100], ['01eaaf65-6f7b-4155-84ce-df2983df3b61', 'device firmware', 7]] },
  };
  // Mapping used here: board version 1.0 is revision A, 1.1 is revision B.
  function applyProfile(fw, id) {
    if (!id) { fw.profile = null; fw.rev = 'B'; return fw; }
    const p = PROFILES[id]; if (!p) throw new Error('unknown profile'); fw.profile = id; fw.rev = p.rev; return fw;
  }

  // Set the situation of a scenario on the firmware state (network, trust, revision, profile, pending capsule).
  function configure(fw, cfg) {
    const c = Object.assign({}, cfg);
    if (c.profile) { applyProfile(fw, c.profile); delete c.profile; }
    if (c.trust) { fw.trust = c.trust.slice(); delete c.trust; }
    if (c.settings) { Object.assign(fw.settings, c.settings); delete c.settings; }
    Object.assign(fw, c); return fw;
  }
  const api = { CATS, choose, options, ordinaryTwin, PROFILES, applyProfile, configure };
  if (isNode) module.exports = api; else root.RELIVE_SHELF = api;
})(typeof window !== 'undefined' ? window : globalThis);
