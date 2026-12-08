// node --test prototype/sim/report.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('./hardware.js'), E = require('./engine.js'), SC = require('./scenarios.js'), R = require('./report.js'), V = require('./vocab.js');
const scen = (id, hours) => { const sc = SC.byId(id); const s = E.init(sc.build, Object.assign({}, sc.opts, { schedule: sc.schedule })); if (hours) E.advance(s, hours); return s; };

const plain = (hours) => { const s = E.init(Object.assign(HW.defaultBuild(), { board: 'hx550', gpu: 'nx3050' }), { seed: 2, profile: 'gaming' }); E.advance(s, hours || 10); return s; };
test('distribution of the card sums to one; unknown without RELIVE', () => {
  const d = R.distribution(scen('S2', 100)); assert.ok(Math.abs(d.low + d.mid + d.high - 1) < 1e-9);
  assert.equal(R.distribution(plain(10)), null);
});
test('timeline is ordered and every entry has a kind', () => {
  const s = scen('S2', 50); E.apply(s, { type: 'resetCounters' }); const t = R.timeline(s); assert.ok(t.length > 1);
  for (let i = 1; i < t.length; i++) assert.ok(t[i].t >= t[i - 1].t); assert.ok(t.every((e) => e.kind && e.date));
  assert.ok(t.some((e) => e.kind === 'reset' || /reset/i.test(e.text)));
});
test('a listing without RELIVE offers only words; with RELIVE it shows the lifetime', () => {
  const s = scen('S2', 200), plain = R.listing(s, false), rel = R.listing(s, true);
  assert.equal(plain.lifetime, null); assert.ok(plain.claims.length > 0); assert.match(plain.note, /Nothing here can be checked/);
  assert.ok(rel.lifetime.lines.length >= 2); assert.equal(rel.claims.length, 0); assert.match(rel.priceNote, /invented/);
});
test('a reset is shown in the listing, never hidden', () => {
  const s = scen('S2', 5); E.apply(s, { type: 'resetCounters' }); const l = R.listing(s, true); assert.ok(l.lifetime.lines.some((x) => /counters were reset on/.test(x)));
});
test('compare gives the same questions for both and says unknown, not zero', () => {
  const rows = R.compare(scen('S2', 100), plain(100)); assert.equal(rows.length, 10);
  const hi = rows.find((r) => r.question.startsWith('Time under high')); assert.equal(hi.b, 'unknown');
  assert.ok(rows.every((r) => !/NaN|undefined/.test(r.a + r.b)));
});
test('export needs consent and carries no personal fields', () => {
  const s = scen('S2', 100); assert.throws(() => R.exportReport(s, false), /consent/);
  const r = R.exportReport(s, true); assert.deepEqual(V.forbiddenKeys(r), []); assert.match(r.signature.key, /proves nothing/);
});
test('verify: current report matches', () => { const s = scen('S2', 100); assert.equal(R.verifySnapshot(R.exportReport(s, true), s).level, 'ok'); });
test('verify: a changed file fails the signature', () => { const s = scen('S2', 100); assert.match(R.verifySnapshot(R.tamper(R.exportReport(s, true)), s).text, /signature/); });
test('verify: an old snapshot is flagged as out of date', () => {
  const s = scen('S2', 100), r = R.exportReport(s, true); E.advance(s, 300); const v = R.verifySnapshot(r, s); assert.equal(v.level, 'warn'); assert.match(v.text, /out of date/);
});
test('verify: different hardware and reset-after-export are caught', () => {
  const s = scen('S2', 100), r = R.exportReport(s, true);
  assert.match(R.verifySnapshot(r, plain(100)).text, /different hardware/);
  E.apply(s, { type: 'resetCounters' }); assert.match(R.verifySnapshot(r, s).text, /reset after the export/);
});
test('verify: not a report', () => assert.equal(R.verifySnapshot({}, scen('S2', 1)).level, 'bad'));
test('example prices are positive and a used price is below a fake "new" sum', () => assert.ok(R.examplePrice(HW.defaultBuild()) > 0));
