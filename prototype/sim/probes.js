// RELIVE prototype: probes read the live simulation state (pure, no DOM).
// A part without RELIVE is unknown ('--'), never zero. The purpose of a workload is never claimed.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const V = isNode ? require('./vocab.js') : root.RELIVE_VOCAB;
  const HW = isNode ? require('./hardware.js') : root.RELIVE_HW;
  const SIM = isNode ? require('./engine.js') : root.RELIVE_SIM;
  const { CATALOG, SLOT_NAMES } = HW;
  const { fmt } = V;

  const row = (part, label, source, result, state, extra) => ({ part, label, source, result, state, ...extra });
  const unknown = (part, label, source, why) => row(part, label, source, why, '--');
  const NO_BOARD = 'board has no RELIVE: not recorded';

  function gpuRows(s, board) {
    const b = s.build, g = s.parts.gpu, gpu = CATALOG.gpu[b.gpu], out = [];
    if (b.gpu === 'none') return [row('GPU', 'graphics card', 'NONE', 'none installed', '--', { skip: true })];
    if (!gpu.relive) {
      return [unknown('GPU', 'gpu counters', 'SENSOR', 'no RELIVE counters on this card'),
        unknown('GPU', 'workload purpose', 'NONE', 'cannot be measured')];
    }
    const m = g.low + g.mid + g.high, T = SIM.temps(s);
    out.push(row('GPU', 'power-on hours', 'SENSOR', `${fmt(g.hours)} h` + (g.missing ? ` (${fmt(g.missing)} h missing)` : ''), 'OK'));
    out.push(m > 0
      ? row('GPU', 'load profile', 'SENSOR', `low ${Math.round(100 * g.low / m)}% · mid ${Math.round(100 * g.mid / m)}% · high ${Math.round(100 * g.high / m)}%`, g.high / m > 0.5 ? '!!' : 'OK')
      : unknown('GPU', 'load profile', 'SENSOR', 'no data yet'));
    const runs = g.runs + (g.curRunH >= SIM.SUSTAINED_RUN_HOURS ? 1 : 0);
    out.push(row('GPU', 'sustained runs', 'SENSOR', runs ? `${runs} run(s), longest ${fmt(g.longestH / 24)} days` : 'none', g.longestH / 24 > 90 ? '!!' : 'OK'));
    out.push(g.sensorOk
      ? row('GPU', 'vram temperature', 'SENSOR', `>95°C for ${fmt(g.vramHot)} h (now ${Math.round(T.vram)}°C)`, g.vramHot > 100 ? '!!' : 'OK')
      : unknown('GPU', 'vram temperature', 'SENSOR', 'sensor not answering: unknown, not 0'));
    const fwOk = board.relive && !g.away;
    out.push(fwOk
      ? settingRow('GPU', 'gpu power limit', s, 'gpuPower', ' W')
      : unknown('GPU', 'gpu power limit', 'FW', g.away ? 'gap: card was in a computer without RELIVE' : NO_BOARD));
    out.push(row('GPU', 'fan hours', 'SENSOR', `${fmt(g.fanHours)} h` + (g.fanDrift > 1 ? `, rpm drift −${g.fanDrift.toFixed(1)}%` : ', no rpm drift'), g.fanDrift > 4 ? '!!' : 'OK'));
    out.push(unknown('GPU', 'workload purpose', 'NONE', 'cannot be measured: see load profile'));
    return out;
  }

  function settingRow(part, label, s, key, unit) {
    const ch = s.changed[key];
    if (!ch) return row(part, label, 'FW', `stock (${s.stock[key]}${unit})`, 'OK');
    const hs = s.parts.cpu.onH - ch.onH;
    return row(part, label, 'FW', `${ch.from}${unit} → ${ch.to}${unit} since ${ch.date}, ${fmt(hs)} h`, '!!');
  }

  function cpuRows(s, board) {
    const c = s.parts.cpu, cpu = CATALOG.cpu[s.build.cpu], T = SIM.temps(s);
    if (!board.relive) return [unknown('CPU', 'processor settings', 'FW', NO_BOARD)];
    const out = [row('CPU', 'power-on hours', 'FW', `${fmt(c.hours)} h`, 'OK')];
    if (cpu.unlocked) {
      out.push(settingRow('CPU', 'cpu multiplier', s, 'mult', '×'), settingRow('CPU', 'cpu voltage', s, 'vcore', ' V'), settingRow('CPU', 'cpu power limit', s, 'power', ' W'));
    } else out.push(row('CPU', 'overclocking', 'FW', 'locked processor: cannot be overclocked', 'OK'));
    out.push(row('CPU', 'cpu temperature', 'SENSOR', `>95°C for ${fmt(c.hot)} h (now ${Math.round(T.cpu)}°C)`, c.hot > 100 ? '!!' : 'OK'));
    out.push(row('CPU', 'thermal shutdowns', 'FW', `${c.shutdowns}`, c.shutdowns ? '!!' : 'OK'));
    return out;
  }

  function ramRows(s, board) {
    return s.build.ram.map((id, i) => {
      const name = 'ram ' + SLOT_NAMES[i];
      if (!id) return row('RAM', name, 'NONE', 'slot empty', '--', { skip: true });
      const m = CATALOG.ram[id], r = s.parts.ram[i];
      if (!m.relive) return unknown('RAM', name, 'SPD', `${m.gb} GB ${m.mts} MT/s: no RELIVE on this module`);
      const manual = s.settings.dramProfile === 'manual';
      const prof = manual ? 'manual, beyond profile' : s.settings.dramProfile === 'jedec' ? 'JEDEC standard' : 'vendor profile';
      return row('RAM', name, 'SPD', `${m.gb} GB ${m.mts} MT/s · ${prof} · ${fmt(r.hours)} h`, manual ? '!!' : 'OK');
    });
  }

  function boardRows(s, board) {
    const b = s.parts.board;
    if (!board.relive) return [unknown('BOARD', 'bios and settings log', 'LOG', NO_BOARD)];
    return [row('BOARD', 'bios updates', 'LOG', `version ${b.version}: ${b.biosUpdates} via RELIVE, ${b.recoveries} recoveries`, b.recoveries ? '!!' : 'OK'),
      row('BOARD', 'cmos resets', 'FW', `${b.cmosResets}`, 'OK'),
      row('BOARD', 'hard shutdowns', 'FW', `${b.hardShutdowns}`, b.hardShutdowns > 2 ? '!!' : 'OK')];
  }

  function otherRows(s) {
    const out = [];
    s.build.disk.forEach((id, i) => {
      const d = CATALOG.disk[id], p = s.parts.disk[i], wear = 100 * p.writtenTB / d.tbw;
      out.push(row('DISK', `drive ${i + 1}`, 'SMART', `${d.name}: ${fmt(p.hours)} h, ${p.writtenTB.toFixed(1)} TB written, wear ${wear.toFixed(1)}%`, wear > 50 ? '!!' : 'OK'));
    });
    const psu = CATALOG.psu[s.build.psu];
    out.push(psu.telemetry ? row('PSU', 'power supply', 'SENSOR', `${fmt(s.parts.psu.hours)} h`, 'OK') : unknown('PSU', 'power supply', 'SENSOR', 'no telemetry on this power supply'));
    return out;
  }

  function evaluate(s) {
    const board = CATALOG.board[s.build.board];
    return [...gpuRows(s, board), ...cpuRows(s, board), ...ramRows(s, board), ...boardRows(s, board), ...otherRows(s)];
  }

  // measured/total count only slots and parts that exist; time coverage is hours with data.
  function summary(s) {
    const rows = evaluate(s), used = rows.filter((r) => !r.skip);
    const measured = used.filter((r) => r.state !== '--').length;
    const g = s.parts.gpu, hasGpu = CATALOG.gpu[s.build.gpu].relive;
    const timeCoverage = hasGpu && g.hours > 0 ? Math.max(0, (g.hours - g.missing) / g.hours) : null;
    return { rows, measured, total: used.length, coverage: used.length ? measured / used.length : null, timeCoverage,
      flags: used.filter((r) => r.state === '!!').length };
  }

  const api = { evaluate, summary };
  if (isNode) module.exports = api; else root.RELIVE_PROBES = api;
})(typeof window !== 'undefined' ? window : globalThis);
