// RELIVE prototype: the hardware catalogue, the builder rules and the simulated POST (pure, no DOM).
// Every part is hypothetical. A part either carries RELIVE counters (relive: true) or it does not.
(function (root) {
  'use strict';

  const CATALOG = {
    board: {
      hx690: { name: 'Hypothetica HX-690 Aurora', socket: 'S1', mem: 'DDR4', maxMts: 4400, relive: true, firmware: 'HX690.F12' },
      hx550: { name: 'Hypothetica HX-550 Basic', socket: 'S1', mem: 'DDR4', maxMts: 3200, relive: false, firmware: 'HX550.B07' },
      hx790: { name: 'Hypothetica HX-790 Nova', socket: 'S2', mem: 'DDR5', maxMts: 6000, relive: true, firmware: 'HX790.A03' },
    },
    cpu: {
      x8_1260k: { name: 'Fictional Core X8-1260K', sockets: ['S1'], unlocked: true, igpu: false, mult: 49, vcore: 1.35, power: 125, cores: 10 },
      x6_1240: { name: 'Fictional Core X6-1240', sockets: ['S1', 'S2'], unlocked: false, igpu: true, mult: 44, vcore: 1.25, power: 65, cores: 6 },
      x9_2300k: { name: 'Fictional Core X9-2300K', sockets: ['S2'], unlocked: true, igpu: true, mult: 52, vcore: 1.30, power: 150, cores: 12 },
    },
    ram: {
      mnemo16: { name: 'Mnemo-X 16 GB DDR4', type: 'DDR4', gb: 16, mts: 4000, relive: true, ecc: false },
      generic8: { name: 'Generic 8 GB DDR4', type: 'DDR4', gb: 8, mts: 2666, relive: false, ecc: false },
      mnemoecc16: { name: 'Mnemo-ECC 16 GB DDR4', type: 'DDR4', gb: 16, mts: 3200, relive: true, ecc: true },
      mnemo5_16: { name: 'Mnemo-5 16 GB DDR5', type: 'DDR5', gb: 16, mts: 5600, relive: true, ecc: false },
    },
    gpu: {
      nx7070: { name: 'Novagraph NX-7070 16G', relive: true, power: 260, vcore: 1.05 },
      nx7090: { name: 'Novagraph NX-7090 24G', relive: true, power: 320, vcore: 1.10 },
      nx3050: { name: 'Novagraph NX-3050 8G (old)', relive: false, power: 130, vcore: 1.00 },
      none: { name: 'no graphics card', relive: false, power: 0, vcore: 0 },
    },
    disk: {
      nv2: { name: 'Fictive NV-2 2 TB', tb: 2, tbw: 1200 },
      nv3: { name: 'Fictive NV-3 4 TB', tb: 4, tbw: 2400 },
      hd4: { name: 'Rotor HD-4 4 TB (hard disk)', tb: 4, tbw: 4000 },
      s900: { name: 'Stellar S900 1 TB', tb: 1, tbw: 600 },
    },
    psu: {
      standard: { name: 'Hypothetica PS-650', telemetry: false },
      telemetry: { name: 'Hypothetica PS-650T (telemetry)', telemetry: true },
    },
  };
  const SLOT_NAMES = ['A1', 'A2', 'B1', 'B2'];

  function defaultBuild() {
    return { board: 'hx690', cpu: 'x8_1260k', ram: ['mnemo16', 'mnemo16', null, null], gpu: 'nx7070', disk: ['nv2'], psu: 'standard' };
  }

  // Problems that stop a build from being assembled at all.
  function buildErrors(b) {
    const out = [];
    const board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu];
    if (!board) return [{ code: 'board', msg: 'unknown board' }];
    if (!cpu) out.push({ code: 'cpu', msg: 'unknown processor' });
    else if (!cpu.sockets.includes(board.socket)) {
      out.push({ code: 'socket', msg: `${cpu.name} does not fit socket ${board.socket} of ${board.name}` });
    }
    (b.ram || []).forEach((id, i) => {
      if (!id) return;
      const m = CATALOG.ram[id];
      if (!m) out.push({ code: 'ram', msg: `slot ${SLOT_NAMES[i]}: unknown module` });
      else if (m.type !== board.mem) out.push({ code: 'ram-type', msg: `slot ${SLOT_NAMES[i]}: ${m.type} module in a ${board.mem} board` });
    });
    if (!CATALOG.gpu[b.gpu]) out.push({ code: 'gpu', msg: 'unknown graphics card' });
    if (!b.disk || !b.disk.length || b.disk.some((d) => !CATALOG.disk[d])) out.push({ code: 'disk', msg: 'a build needs at least one known drive' });
    if (!CATALOG.psu[b.psu]) out.push({ code: 'psu', msg: 'unknown power supply' });
    return out;
  }

  // The simulated POST. A build with errors never gets this far.
  function post(b) {
    const errors = buildErrors(b);
    if (errors.length) return { ok: false, stage: 'build', code: 'BUILD', reason: errors[0].msg, errors };
    const board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu], gpu = CATALOG.gpu[b.gpu];
    const mods = b.ram.map((id, i) => (id ? { slot: SLOT_NAMES[i], ...CATALOG.ram[id], id } : null));
    const have = mods.filter(Boolean);
    const warnings = [];
    if (!have.length) return { ok: false, stage: 'memory', code: 'NO-RAM', beep: '1 long, 3 short', reason: 'no memory installed', errors: [], warnings };
    if (b.gpu === 'none' && !cpu.igpu) return { ok: false, stage: 'display', code: 'NO-DISPLAY', beep: '1 long, 2 short', reason: 'no graphics card and the processor has no graphics', errors: [], warnings };
    const speeds = have.map((m) => m.mts);
    const speed = Math.min(board.maxMts, ...speeds);
    if (new Set(speeds).size > 1) warnings.push(`mixed memory: all modules run at ${speed} MT/s (the slowest)`);
    if (have.some((m) => m.ecc) && have.some((m) => !m.ecc)) warnings.push('ECC and non-ECC modules mixed: ECC is not used');
    const dual = (mods[0] && mods[1]) || (mods[2] && mods[3]);
    if (have.length > 1 && !dual) warnings.push('modules not in matching slots: single channel');
    const reliveParts = [board.relive && 'board', ...have.filter((m) => m.relive).map((m) => 'ram ' + m.slot), gpu.relive && 'gpu'].filter(Boolean);
    return {
      ok: true, stage: 'done', code: 'OK', errors: [], warnings,
      memoryMB: have.reduce((s, m) => s + m.gb * 1024, 0), memorySpeed: speed, modules: have,
      reliveBoard: board.relive, reliveParts, board, cpu, gpu,
    };
  }

  // What the Setup screen may offer for this build.
  function setupOptions(b) {
    const board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu];
    return { overclock: !!(board && board.relive && cpu && cpu.unlocked), relive: !!(board && board.relive) };
  }

  const api = { CATALOG, SLOT_NAMES, defaultBuild, buildErrors, post, setupOptions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RELIVE_HW = api;
})(typeof window !== 'undefined' ? window : globalThis);
