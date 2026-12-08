// node --test prototype/sim/shelf.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('./hardware.js'), E = require('./engine.js'), SH = require('./shelf.js'), F = require('./firmware.js'), R = require('./report.js');
const base = () => HW.defaultBuild();

test('choosing a board that does not fit the processor changes the processor, and says so', () => {
  const r = SH.choose(base(), 'board', 'hx790'); assert.equal(r.errors.length, 0); assert.ok(r.changes.some((c) => /processor/.test(c)) && r.changes.some((c) => /memory/.test(c)));
  assert.ok(HW.CATALOG.cpu[r.build.cpu].sockets.includes('S2')); assert.ok(r.build.ram.filter(Boolean).every((m) => HW.CATALOG.ram[m].type === 'DDR5'));
});
test('choosing a processor of another socket changes the board', () => {
  const r = SH.choose(base(), 'cpu', 'x9_2300k'); assert.equal(r.build.board, 'hx790'); assert.equal(r.errors.length, 0);
});
test('every choice leaves a buildable computer', () => {
  for (const cat of Object.keys(SH.CATS)) for (const o of SH.options(base(), cat, 0)) { const r = SH.choose(base(), cat, o.id, 0); assert.equal(r.errors.length, 0, cat + ' ' + o.id); }
});
test('the shelf says which parts fit as they are', () => {
  const o = SH.options(base(), 'ram', 2); assert.equal(o.find((x) => x.id === 'mnemo5_16').fits, false); assert.equal(o.find((x) => x.id === 'mnemo16').fits, true); assert.equal(o[0].id, null);
});
test('the draft is never mutated', () => { const b = base(), j = JSON.stringify(b); SH.choose(b, 'board', 'hx790'); SH.options(b, 'gpu'); assert.equal(JSON.stringify(b), j); });
test('new parts exist and run', () => {
  const b = Object.assign(base(), { gpu: 'nx7090', disk: ['hd4'] }); assert.equal(HW.buildErrors(b).length, 0);
  const s = E.init(b, { seed: 1, profile: 'gaming' }); E.advance(s, 200); assert.ok(s.parts.gpu.hours > 0);
});
test('ordinary twin: same life, less knowledge', () => {
  const b = base(), t = SH.ordinaryTwin(b); assert.equal(HW.buildErrors(t).length, 0); assert.equal(HW.CATALOG.board[t.board].relive, false); assert.equal(HW.CATALOG.gpu[t.gpu].relive, false);
  const a = E.init(b, { seed: 3, profile: 'gaming' }), c = E.init(t, { seed: 3, profile: 'gaming' }); E.advance(a, 500); E.advance(c, 500);
  const rows = R.compare(a, c); assert.equal(rows.find((r) => r.question.startsWith('Time under high')).b, 'unknown'); assert.ok(rows.find((r) => r.question.startsWith('Time under high')).a !== 'unknown');
});
test('profiles: revision A makes the revision-B package a mismatch (B-02), revision B accepts it', () => {
  const s = E.init(base(), { seed: 1 }); const fw = F.ensure(s);
  SH.applyProfile(fw, 'fictional-board-a'); assert.match(F.verify(s, F.PACKAGES.bios2, 'local').why.join(), /revision B, this board is revision A|built for board revision B/);
  SH.applyProfile(fw, 'fictional-board-a-rev11'); assert.equal(F.verify(s, F.PACKAGES.bios2, 'local').ok, true);
  SH.applyProfile(fw, null); assert.equal(fw.rev, 'B'); assert.throws(() => SH.applyProfile(fw, 'nope'));
});
test('only fictional profiles are embedded, with no per-unit identifiers', () => {
  for (const p of Object.values(SH.PROFILES)) { assert.match(p.name, /^fictional-/); assert.ok(!/serial|uuid|asset|mac|sku/i.test(JSON.stringify(Object.keys(p)))); }
});
