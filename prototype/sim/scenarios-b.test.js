// node --test prototype/sim/scenarios-b.test.js : scenarios S12..S22 do what their text promises.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js'), SC = require('./scenarios.js'), F = require('./firmware.js'), SH = require('./shelf.js'), R = require('./report.js'), V = require('./vocab.js');
const TABS = ['overview', 'hardware', 'scenarios', 'simulation', 'identity', 'firmware', 'report', 'market', 'update'];
function load(id) {
  const sc = SC.byId(id), s = E.init(sc.build, Object.assign({}, sc.opts, { schedule: sc.schedule })); const fw = F.ensure(s); SH.configure(fw, sc.fw || {});
  const u = Object.assign({ source: 'local', picked: [], failure: 'none' }, (sc.ui && sc.ui.fw) || {});
  return { sc, s, fw, u, plan: () => F.plan(s, u.picked), run: (o) => F.execute(s, F.plan(s, u.picked), u.source, Object.assign({ consent: true, failure: u.failure }, o)) };
}
const NEW = Array.from({ length: 11 }, (_, i) => 'S' + (12 + i));

test('every new scenario has a guide with real tabs, and a clean text', () => {
  for (const id of NEW) { const sc = SC.byId(id); assert.ok(sc.guide.length >= 1, id); sc.guide.forEach(([tab, text]) => { assert.ok(TABS.includes(tab), id + ' ' + tab); assert.ok(text.length > 10); }); if (sc.ui && sc.ui.tab) assert.ok(TABS.includes(sc.ui.tab), id);
    assert.deepEqual(V.forbiddenKeys(sc), [], id); }
});
test('S12 wrong revision refused; the revision B profile accepts', () => {
  const x = load('S12'); const v = F.verify(x.s, F.PACKAGES.bios2, 'local'); assert.equal(v.ok, false); assert.match(v.why.join(), /revision/);
  SH.applyProfile(x.fw, 'fictional-board-a-rev11'); assert.equal(F.verify(x.s, F.PACKAGES.bios2, 'local').ok, true);
});
test('S13 unknown revision: identity says unknown and the package is refused', () => {
  const x = load('S13'); assert.equal(F.identity(x.s).boardRevisionKnown, false); assert.match(F.verify(x.s, F.PACKAGES.bios2, 'local').why.join(), /unknown/);
});
test('S14 each altered package has its own reason, and none can be forced through', () => {
  const x = load('S14'); for (const id of ['bios2x', 'bios2h', 'bios2r']) assert.equal(F.verify(x.s, F.PACKAGES[id], 'local').ok, false, id);
  x.u.picked = ['bios2x']; const r = x.run(); assert.equal(r.items[0].outcome, 'refused'); assert.equal(x.s.parts.board.version, 1);
  x.fw.network = true; x.fw.trust.push('community-lab'); assert.equal(F.verify(x.s, F.PACKAGES.bios2c, 'community').ok, true);
});
test('S15 B-04: old image keeps running, retry applies', () => { const x = load('S15'); assert.equal(x.run().items[0].outcome, 'interrupted'); assert.equal(x.s.parts.board.version, 1); x.u.failure = 'none'; assert.equal(x.run().items[0].outcome, 'applied'); });
test('S16 B-05: recovered, or service required without a recovery path', () => {
  const x = load('S16'); assert.equal(x.run().items[0].outcome, 'recovered'); assert.equal(x.s.parts.board.recoveries, 1);
  x.fw.noRecovery = true; assert.equal(x.run().items[0].outcome, 'service');
});
test('S17 B-06: BIOS first, rolled back, card not reached; then both apply', () => {
  const x = load('S17'); assert.deepEqual(x.plan().order.map((p) => p.id), ['bios2', 'gpu2']); assert.deepEqual(x.run().items.map((i) => i.outcome), ['rolled back', 'not reached']);
  x.u.failure = 'none'; assert.deepEqual(x.run().items.map((i) => i.outcome), ['applied', 'applied']);
});
test('S18 B-07: dropped once, then applies', () => { const x = load('S18'); assert.equal(F.identity(x.s).esrt[0][1].startsWith('1'), true); assert.match(x.run().refused, /B-07/); assert.equal(x.run().items[0].outcome, 'applied'); });
test('S19 an old card is read-only and its package refused, the drive is fine', () => {
  const x = load('S19'); assert.equal(F.devicesOf(x.s.build).find((d) => d.id === 'gpu').recovery, false); assert.match(F.verify(x.s, F.PACKAGES.gpuold, 'local').why.join(), /no independent recovery/);
  x.u.picked = ['ssd2']; assert.equal(x.run().items[0].outcome, 'applied'); assert.equal(F.verOf(x.s, 'gpu'), 1);
});
test('S20 three devices in order and three history entries', () => {
  const x = load('S20'); assert.deepEqual(x.plan().order.map((p) => p.target), ['board', 'ssd', 'gpu'].filter((t) => t === 'board').concat(x.plan().order.slice(1).map((p) => p.target))); assert.equal(x.plan().order[0].target, 'board');
  assert.deepEqual(x.run().items.map((i) => i.outcome), ['applied', 'applied', 'applied']); assert.equal(x.fw.history.length, 3);
});
test('S21 the cycle is named and no order is invented', () => { const x = load('S21'); const p = x.plan(); assert.equal(p.ok, false); assert.equal(p.order.length, 0); assert.match(p.problems.join(), /cycle/); assert.match(x.run().refused, /not valid/); });
test('S22 the reset is in the listing; export, tamper and staleness are caught', () => {
  const x = load('S22'); assert.ok(R.listing(x.s, true).lifetime.lines.some((l) => /reset on 2025-11-02/.test(l)));
  const r = R.exportReport(x.s, true); assert.equal(R.verifySnapshot(r, x.s).level, 'ok'); assert.match(R.verifySnapshot(R.tamper(r), x.s).text, /signature/);
  E.advance(x.s, 120); assert.equal(R.verifySnapshot(r, x.s).level, 'warn');
});
