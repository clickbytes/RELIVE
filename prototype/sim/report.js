// RELIVE prototype: the lifetime report as a buyer would meet it. Distributions, a timeline,
// listings with and without RELIVE, a comparison of two computers and a signed, exportable
// snapshot with its checks. Prices are invented examples. The signature uses an invented demo
// key and proves nothing; it shows where a real check would sit.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const HW = need('RELIVE_HW', './hardware.js'), SIM = need('RELIVE_SIM', './engine.js'), P = need('RELIVE_PROBES', './probes.js'), V = need('RELIVE_VOCAB', './vocab.js');
  const { CATALOG } = HW;

  const PRICE = { board: { hx690: 210, hx550: 90, hx790: 280 }, cpu: { x8_1260k: 260, x6_1240: 140, x9_2300k: 420 }, gpu: { nx7070: 540, nx3050: 120, none: 0 }, disk: { nv2: 130, s900: 70 }, psu: { standard: 80, telemetry: 110 }, ramEach: 45 };
  function examplePrice(b) {
    const p = (PRICE.board[b.board] || 0) + (PRICE.cpu[b.cpu] || 0) + (PRICE.gpu[b.gpu] || 0) + (b.disk || []).reduce((a, d) => a + (PRICE.disk[d] || 0), 0) + (PRICE[b.psu] || PRICE.psu[b.psu] || 80) + b.ram.filter(Boolean).length * PRICE.ramEach;
    return Math.round(p * 0.6 / 10) * 10; // used: about 60% of new, rounded
  }

  // ---- load distribution of the graphics card (the figure of the README)
  function distribution(s) {
    if (s.build.gpu === 'none' || !CATALOG.gpu[s.build.gpu].relive) return null;
    const g = s.parts.gpu, total = g.low + g.mid + g.high; if (total <= 0) return null;
    return { low: g.low / total, mid: g.mid / total, high: g.high / total, hours: total, longestRun: g.longestH, runs: g.runs };
  }

  // ---- timeline: what happened, in order, with a kind for the icon.
  const KINDS = [[/sold|owner/i, 'owner'], [/reset/i, 'reset'], [/fan|repair|replac/i, 'repair'], [/bios|firmware|recovery|capsule/i, 'firmware'], [/power|shutdown/i, 'power'], [/sensor/i, 'sensor'], [/gpu|memory|ram|set |changed|overclock/i, 'config']];
  const kindOf = (t) => (KINDS.find((k) => k[0].test(t)) || [0, 'note'])[1];
  function timeline(s) {
    return s.journal.map((j) => ({ t: j.t, date: SIM.dateOf(s, j.t), kind: kindOf(j.text), text: j.text })).sort((a, b) => a.t - b.t);
  }

  // ---- listings
  function listing(s, withRelive) {
    const b = s.build, sm = P.summary(s), price = examplePrice(b);
    const specs = [CATALOG.board[b.board].name, CATALOG.cpu[b.cpu].name, b.ram.filter(Boolean).map((r) => CATALOG.ram[r].gb).reduce((a, x) => a + x, 0) + ' GB memory', CATALOG.gpu[b.gpu].name, CATALOG.disk[b.disk[0]].name];
    const base = { title: CATALOG.board[b.board].name.replace('Hypothetica ', '') + ' computer, used', price, priceNote: 'example price, invented', specs, withRelive: !!withRelive };
    if (!withRelive) return Object.assign(base, { lifetime: null, claims: ['"Rarely used"', '"Never overclocked"', '"Like new"'], note: 'These are the seller\'s words. Nothing here can be checked.' });
    const hours = s.parts.cpu.onH, lines = [`${V.fmt(hours)} h powered`, `${s.owners} owner${s.owners === 1 ? '' : 's'} (no names)`];
    sm.rows.filter((r) => r.state === '!!').forEach((r) => lines.push(`worth a look: ${r.label}, ${r.result}`));
    s.resets.forEach((r) => lines.push(`counters were reset on ${r.date} (shown, not hidden)`));
    s.repairs.forEach((r) => lines.push(`repair: ${typeof r === 'string' ? r : r.what || JSON.stringify(r)}`));
    return Object.assign(base, { lifetime: { lines, coverage: sm.coverage, flags: sm.flags, hours, distribution: distribution(s) }, claims: [], note: 'Read from the counters of the parts that have RELIVE. A part without it is unknown, not zero.' });
  }

  // ---- compare two computers on the same questions
  function compare(a, b) {
    const info = (s) => { const sm = P.summary(s), rows = sm.rows.filter((r) => !r.skip), d = distribution(s);
      return { hours: s.parts.cpu.onH, flags: sm.flags, unknown: rows.filter((r) => r.state === '--').length, high: d ? Math.round(d.high * 100) : null, longest: s.parts.gpu.longestH, resets: s.resets.length, owners: s.owners, repairs: s.repairs.length, changed: Object.keys(s.changed).length, price: examplePrice(s.build) }; };
    const x = info(a), y = info(b), fmt = (v, suf) => (v == null ? 'unknown' : v + (suf || ''));
    const row = (q, k, suf) => ({ question: q, a: fmt(x[k], suf), b: fmt(y[k], suf) });
    return [row('Hours powered', 'hours', ' h'), row('Worth a look', 'flags'), row('Unknown, not guessed', 'unknown'), row('Time under high load', 'high', '%'), row('Longest sustained run', 'longest', ' h'),
      row('Settings changed from stock', 'changed'), row('Counter resets', 'resets'), row('Owners', 'owners'), row('Repairs recorded', 'repairs'), row('Example price (invented)', 'price', ' €')];
  }

  // ---- export: only with consent, signed with an invented demo key, never with personal fields
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
  const fingerprint = (s) => fnv(JSON.stringify([s.build.board, s.build.cpu, s.build.gpu, s.build.ram, s.build.disk, s.build.psu]));
  const body = (r) => JSON.stringify([r.machine, r.rows, r.owners, r.resets, r.exportedHour, r.counters]);
  function exportReport(s, consent) {
    if (!consent) throw new Error('Export needs the owner\'s consent. Nothing was prepared.');
    const sm = P.summary(s);
    const r = { schema: 'relive-report-demo/1', evidenceLabel: 'model', exportedHour: Math.round(s.t), exportedDate: SIM.dateOf(s), machine: { fingerprint: fingerprint(s), board: CATALOG.board[s.build.board].name, processor: CATALOG.cpu[s.build.cpu].name },
      counters: { poweredHours: Math.round(s.parts.cpu.onH), cpuHours: Math.round(s.parts.cpu.hours) }, owners: s.owners, resets: s.resets.map((x) => x.date),
      rows: sm.rows.filter((x) => !x.skip).map((x) => ({ label: x.label, result: x.result, source: x.source, state: x.state })), coverage: sm.coverage, firmware: ((s.fw && s.fw.history) || []).map((h) => ({ device: h.target, outcome: h.outcome, to: h.to })) };
    r.signature = { key: 'demo-key (invented, proves nothing)', value: fnv('demo|' + body(r)) };
    const bad = V.forbiddenKeys(r); if (bad.length) throw new Error('report would contain forbidden fields: ' + bad.join(', '));
    return r;
  }
  // What a reader can say about a report and the device in front of them.
  function verifySnapshot(r, s) {
    if (!r || r.schema !== 'relive-report-demo/1') return { level: 'bad', text: 'This is not a report of this format.' };
    if (fnv('demo|' + body(r)) !== r.signature.value) return { level: 'bad', text: 'The signature does not verify: the file was changed after it was signed.' };
    if (r.machine.fingerprint !== fingerprint(s)) return { level: 'bad', text: 'The report describes different hardware than this device.' };
    if (s.parts.cpu.onH + 1 < r.counters.poweredHours || s.parts.cpu.hours + 1 < r.counters.cpuHours) return { level: 'bad', text: 'The device\'s counters are lower than the report says: they were reset after the export.' };
    const ran = s.t - r.exportedHour;
    if (ran > 24) return { level: 'warn', text: `The snapshot may be out of date: the device has run about ${Math.round(ran)} h since it was exported.` };
    return { level: 'ok', text: 'The report is signed, matches this hardware and is current. It is still only as good as the counters it was read from.' };
  }
  function tamper(r) { const c = JSON.parse(JSON.stringify(r)); const row = c.rows.find((x) => x.state === '!!') || c.rows[0]; row.state = 'OK'; row.result = row.result + ' (edited)'; return c; }

  const api = { examplePrice, distribution, timeline, listing, compare, exportReport, verifySnapshot, tamper, fnv };
  if (isNode) module.exports = api; else root.RELIVE_REPORT = api;
})(typeof window !== 'undefined' ? window : globalThis);
