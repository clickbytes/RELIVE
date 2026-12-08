// 640x480 — RELIVE Life concept demo: the probe model (pure, no DOM).
// Every company, product and number here is hypothetical. Nothing reads real hardware.
(function (root) {
  'use strict';

  const SOURCES = {
    FW: 'firmware setting or firmware log',
    SPD: 'memory module data',
    SMART: 'drive self-report',
    SENSOR: 'on-device sensor counter',
    LOG: 'RELIVE maintenance log',
    NONE: 'not measurable',
  };
  const STATES = ['OK', '!!', '--'];
  // Keys a lifetime record must never carry (D-0004 spirit: no personal telemetry).
  const FORBIDDEN = ['location', 'gps', 'latitude', 'longitude', 'user', 'username', 'serial',
    'mac', 'ip', 'hostname', 'account', 'ownername', 'email', 'programs', 'applications'];

  function fmt(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  const KINDS = {
    hours(p) {
      const { hours, missing } = p.data;
      return { result: `${fmt(hours)} h` + (missing ? ` (${fmt(missing)} h missing)` : ''), state: 'OK' };
    },
    load(p, d) {
      const { low, mid, high, missing } = p.data;
      const measured = low + mid + high;
      if (measured + missing !== d.powerOnHours) {
        throw new Error(`${d.id}: load hours ${measured} + missing ${missing} != power-on ${d.powerOnHours}`);
      }
      const pc = (x) => Math.round((100 * x) / measured);
      return { result: `low ${pc(low)}% · mid ${pc(mid)}% · high ${pc(high)}%`, state: high / measured > 0.5 ? '!!' : 'OK' };
    },
    sustained(p) {
      const { runs, longestDays } = p.data;
      return {
        result: runs ? `${runs} runs, longest ${fmt(longestDays)} days` : 'none',
        state: longestDays > 90 ? '!!' : 'OK',
      };
    },
    thermal(p) {
      const { limitC, hoursAbove } = p.data;
      return { result: `>${limitC}°C for ${fmt(hoursAbove)} h`, state: hoursAbove > 100 ? '!!' : 'OK' };
    },
    setting(p) {
      const { stock, actual, unit, since, hoursSince } = p.data;
      if (actual === stock) return { result: `stock (${stock}${unit})`, state: 'OK' };
      return {
        result: `${stock}${unit} → ${actual}${unit}` + (since ? ` since ${since}` : '') +
          (hoursSince != null ? `, ${fmt(hoursSince)} h` : ''),
        state: '!!',
      };
    },
    profile(p) {
      const { name, kind } = p.data;
      const label = { jedec: 'JEDEC standard', vendor: 'vendor profile', manual: 'manual, beyond profile' }[kind];
      if (!label) throw new Error(`unknown memory profile kind ${kind}`);
      return { result: `${name} (${label})`, state: kind === 'manual' ? '!!' : 'OK' };
    },
    count(p) {
      const { n, what, warnAbove } = p.data;
      return { result: `${fmt(n)} ${what}`, state: n > (warnAbove == null ? 0 : warnAbove) ? '!!' : 'OK' };
    },
    text(p) {
      return { result: p.data.text, state: p.data.flag ? '!!' : 'OK' };
    },
  };

  // One row per probe: label, source, result, state. A probe without data is unknown, never guessed.
  // Purpose of a workload (mining, AI training, rendering) is never measurable: it stays '--'.
  function evaluate(device) {
    return device.probes.map((p) => {
      if (p.kind === 'purpose') {
        return { label: p.label, source: 'NONE', result: 'cannot be measured: see load profile', state: '--' };
      }
      if (!SOURCES[p.source]) throw new Error(`unknown source ${p.source}`);
      if (p.data == null) return { label: p.label, source: p.source, result: p.why || 'unknown, not measured', state: '--' };
      const kind = KINDS[p.kind];
      if (!kind) throw new Error(`unknown probe kind ${p.kind}`);
      return { label: p.label, source: p.source, ...kind(p, device) };
    });
  }

  function summary(device) {
    const rows = evaluate(device);
    const measured = rows.filter((r) => r.state !== '--').length;
    const coverage = device.powerOnHours ? (device.powerOnHours - device.missingHours) / device.powerOnHours : null;
    return { rows, measured, total: rows.length, coverage, flags: rows.filter((r) => r.state === '!!').length };
  }

  function forbiddenKeys(obj, path = '') {
    if (obj === null || typeof obj !== 'object') return [];
    return Object.keys(obj).flatMap((k) => {
      const here = path ? `${path}.${k}` : k;
      const bad = FORBIDDEN.includes(k.toLowerCase().replace(/[_-]/g, '')) ? [here] : [];
      return bad.concat(forbiddenKeys(obj[k], here));
    });
  }

  // Hypothetical machine shown in the simulated POST. No real vendor, board or product.
  const MACHINE = {
    firmware: 'Hypothetica UEFI 2.7 · HX690.F12',
    vendor: 'Hypothetica Systems',
    board: 'Hypothetica HX-690 Aurora',
    cpu: 'Fictional Core X8-1260K @ 3.70 GHz, 10 cores',
    memoryMB: 32768,
    memory: 'Mnemo-X 2×16 GB, 4000 MT/s',
    storage: ['SATA0  Stellar S900 1 TB', 'NVMe0  Fictive NV-2 2 TB'],
    graphics: 'Novagraph NX-7070 16G · PCIe x16',
  };

  const DEVICES = [
    {
      id: 'gpu-kept', cls: 'GPU', name: 'Novagraph NX-7070 16G', note: 'a well-kept card',
      made: '2023-04', powerOnHours: 2400, missingHours: 60,
      probes: [
        { label: 'power-on hours', source: 'SENSOR', kind: 'hours', data: { hours: 2400, missing: 60 } },
        { label: 'load profile', source: 'SENSOR', kind: 'load', data: { low: 1500, mid: 600, high: 240, missing: 60 } },
        { label: 'sustained runs', source: 'SENSOR', kind: 'sustained', data: { runs: 0, longestDays: 0 } },
        { label: 'vram temperature', source: 'SENSOR', kind: 'thermal', data: { limitC: 95, hoursAbove: 3 } },
        { label: 'power limit', source: 'FW', kind: 'setting', data: { stock: 260, actual: 260, unit: ' W' } },
        { label: 'core voltage', source: 'FW', kind: 'setting', data: { stock: 1.05, actual: 1.05, unit: ' V' } },
        { label: 'vbios', source: 'FW', kind: 'text', data: { text: '1 update, signed, original vendor' } },
        { label: 'fan hours', source: 'SENSOR', kind: 'text', data: { text: '2 310 h, no rpm drift' } },
        { label: 'intake air', source: 'SENSOR', kind: 'text', data: { text: 'median 24°C' } },
        { label: 'memory errors', source: 'SENSOR', kind: 'count', data: null, why: 'unknown: this card reports none' },
        { label: 'repairs', source: 'LOG', kind: 'text', data: { text: 'none recorded' } },
        { label: 'counter resets', source: 'LOG', kind: 'count', data: { n: 0, what: 'resets' } },
        { label: 'signature', source: 'FW', kind: 'text', data: { text: 'valid, chain continuous' } },
        { label: 'workload purpose', kind: 'purpose' },
      ],
      timeline: [['2023-04', 'made (Novagraph, hypothetical)'], ['2023-06', 'owner 1: desktop, evenings'],
        ['2024-02', 'vbios update, signed'], ['2025-09', 'owner 2: bought used, report checked'],
        ['2026-12', 'report read for this demo']],
    },
    {
      id: 'gpu-24-7', cls: 'GPU', name: 'Novagraph NX-7070 16G', note: 'years of 24/7 load',
      made: '2022-11', powerOnHours: 8420, missingHours: 337,
      probes: [
        { label: 'power-on hours', source: 'SENSOR', kind: 'hours', data: { hours: 8420, missing: 337 } },
        { label: 'load profile', source: 'SENSOR', kind: 'load', data: { low: 842, mid: 1091, high: 6150, missing: 337 } },
        { label: 'sustained runs', source: 'SENSOR', kind: 'sustained', data: { runs: 3, longestDays: 427 } },
        { label: 'vram temperature', source: 'SENSOR', kind: 'thermal', data: { limitC: 95, hoursAbove: 410 } },
        { label: 'power limit', source: 'FW', kind: 'setting', data: { stock: 260, actual: 299, unit: ' W', since: '2024-03', hoursSince: 6100 } },
        { label: 'core voltage', source: 'FW', kind: 'setting', data: { stock: 1.05, actual: 1.05, unit: ' V' } },
        { label: 'vbios', source: 'FW', kind: 'text', data: { text: '2 updates, signed, original vendor' } },
        { label: 'fan hours', source: 'SENSOR', kind: 'text', data: { text: '7 950 h, fan 2 −8% rpm drift', flag: true } },
        { label: 'intake air', source: 'SENSOR', kind: 'text', data: { text: 'median 31°C (warm room)' } },
        { label: 'memory errors', source: 'SENSOR', kind: 'count', data: null, why: 'unknown: this card reports none' },
        { label: 'repairs', source: 'LOG', kind: 'text', data: { text: 'thermal pads replaced 2025-11' } },
        { label: 'counter resets', source: 'LOG', kind: 'count', data: { n: 0, what: 'resets' } },
        { label: 'signature', source: 'FW', kind: 'text', data: { text: 'valid, chain continuous' } },
        { label: 'workload purpose', kind: 'purpose' },
      ],
      timeline: [['2022-11', 'made (Novagraph, hypothetical)'], ['2023-01', 'owner 1: rack of 6 cards, 24/7'],
        ['2024-03', 'power limit raised to 299 W'], ['2025-11', 'repair: thermal pads replaced'],
        ['2026-05', 'owner 2: bought used, report checked'], ['2026-12', 'report read for this demo']],
    },
    {
      id: 'cpu-ram-oc', cls: 'CPU + RAM', name: 'Fictional Core X8-1260K · Mnemo-X 2×16 GB', note: 'overclocked',
      made: '2023-09', powerOnHours: 11200, missingHours: 0,
      probes: [
        { label: 'power-on hours', source: 'FW', kind: 'hours', data: { hours: 11200, missing: 0 } },
        { label: 'load profile', source: 'FW', kind: 'load', data: { low: 9000, mid: 1700, high: 500, missing: 0 } },
        { label: 'cpu multiplier', source: 'FW', kind: 'setting', data: { stock: 49, actual: 52, unit: '×', since: '2024-01', hoursSince: 9100 } },
        { label: 'cpu voltage max', source: 'FW', kind: 'setting', data: { stock: 1.35, actual: 1.42, unit: ' V', since: '2024-01' } },
        { label: 'cpu power limit', source: 'FW', kind: 'setting', data: { stock: 125, actual: 241, unit: ' W' } },
        { label: 'cpu temperature', source: 'SENSOR', kind: 'thermal', data: { limitC: 95, hoursAbove: 140 } },
        { label: 'thermal shutdowns', source: 'FW', kind: 'count', data: { n: 2, what: 'shutdowns' } },
        { label: 'memory profile', source: 'SPD', kind: 'profile', data: { name: '4000 MT/s CL16', kind: 'manual' } },
        { label: 'dram voltage', source: 'FW', kind: 'setting', data: { stock: 1.35, actual: 1.45, unit: ' V' } },
        { label: 'memory training', source: 'FW', kind: 'count', data: { n: 3, what: 'failed trainings' } },
        { label: 'memory errors', source: 'FW', kind: 'count', data: null, why: 'unknown: no ECC on these modules' },
        { label: 'bios updates', source: 'LOG', kind: 'text', data: { text: '3 via RELIVE, 0 failed, 0 recoveries' } },
        { label: 'cmos resets', source: 'FW', kind: 'count', data: { n: 4, what: 'resets', warnAbove: 10 } },
        { label: 'signature', source: 'FW', kind: 'text', data: { text: 'valid, chain continuous' } },
      ],
      timeline: [['2023-09', 'made (hypothetical vendors)'], ['2024-01', 'overclock: 52×, 1.42 V, memory 4000 MT/s'],
        ['2024-08', 'two thermal shutdowns in a heat wave'], ['2025-03', 'bios update via RELIVE'],
        ['2026-12', 'report read for this demo']],
    },
  ];

  const api = { SOURCES, STATES, FORBIDDEN, MACHINE, DEVICES, evaluate, summary, forbiddenKeys, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RELIVE640 = api;
})(typeof window !== 'undefined' ? window : globalThis);
