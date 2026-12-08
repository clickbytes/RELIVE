// node --test prototype/sim/scenarios-b.test.js : scenarios S11..S22 do what their text promises, driven through the window.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js'), SC = require('./scenarios.js'), F = require('./firmware.js'), SH = require('./shelf.js'), R = require('./report.js'), V = require('./vocab.js');
const M = require('../screen/machine.js'), B = require('../screen/bios.js');
const TABS = ['overview', 'hardware', 'scenarios', 'simulation', 'report', 'market', 'window'];

// A scenario as the page starts it: the window opens where the scenario says.
function load(id) {
  const sc = SC.byId(id), m = M.create({ build: sc.build, ...sc.opts, schedule: sc.schedule, fw: sc.fw, net: sc.net, boot: sc.boot, keys: sc.keys, noAuto: true });
  M.tick(m, M.POST_MS + 10);
  return { sc, m, s: m.sim, fw: m.sim.fw };
}
const run = (m, ms) => { for (let t = 0; t < ms; t += 100) M.tick(m, 100); };
const rows = (m) => B.rowsOf(m);
function check(x) { M.key(x.m, 'F5'); run(x.m, 6000); }
function pick(x, id) { const i = rows(x.m).findIndex((r) => r.kind === 'pkg' && r.id === id); assert.ok(i >= 0, 'no package row ' + id); x.m.bios.idx = i; M.key(x.m, ' '); }
function approve(x) { x.m.bios.idx = rows(x.m).findIndex((r) => /Review and apply/.test(r.label || '')); M.key(x.m, 'Enter'); if (x.m.bios.dialog && x.m.bios.dialog.buttons.length > 1) M.click(x.m, 'btn:0'); }
// Run the job to its end: through restarts, recovery and the result.
function finish(x) { for (let i = 0; i < 400 && x.m.phase !== 'bios' && x.m.phase !== 'service'; i++) { if (x.m.phase === 'off') M.powerCycle(x.m); M.tick(x.m, 100); if (x.m.phase === 'menu') M.tick(x.m, 10); } }
const result = (x) => (x.m.bios && x.m.bios.dialog ? x.m.bios.dialog.lines.join(' | ') : '');
const ok = (x) => { M.key(x.m, 'Enter'); }; // close the result dialog

test('every firmware scenario opens the window at Firmware Update, has a guide with real tabs, and a clean text', () => {
  for (const sc of SC.SCENARIOS.filter((s) => +s.id.slice(1) >= 11)) {
    (sc.guide || []).forEach(([tab, text]) => { assert.ok(TABS.includes(tab), sc.id + ' ' + tab); assert.ok(text.length > 10); });
    if (sc.ui && sc.ui.tab) assert.ok(TABS.includes(sc.ui.tab), sc.id);
    assert.ok(!sc.ui || !sc.ui.fw, sc.id + ': no failure dropdown any more'); assert.deepEqual(V.forbiddenKeys(sc), [], sc.id);
    if (sc.id !== 'S22') { const x = load(sc.id); assert.equal(B.page(x.m), 'update', sc.id); }
  }
});
test('S11 power lost while writing: the old BIOS starts; the second run restarts into v2', () => {
  const x = load('S11'); check(x); pick(x, 'bios2'); approve(x); assert.equal(x.m.phase, 'flash');
  run(x.m, 2500); assert.equal(x.m.job.items[0].stage, 'copy'); M.powerOff(x.m); M.powerCycle(x.m); finish(x);
  assert.match(result(x), /interrupted/); assert.equal(x.s.parts.board.version, 1); ok(x);
  check(x); pick(x, 'bios2'); approve(x); finish(x); assert.match(result(x), /applied/); assert.equal(x.s.parts.board.version, 2); assert.equal(x.s.parts.board.biosUpdates, 1);
});
test('S12 wrong revision refused; the revision B profile accepts after a new check', () => {
  const x = load('S12'); check(x); pick(x, 'bios2'); assert.match(result(x), /revision/); assert.equal(x.m.bios.plan.length, 0); ok(x);
  SH.applyProfile(x.fw, 'fictional-board-a-rev11'); check(x); pick(x, 'bios2'); assert.equal(x.m.bios.plan.length, 1);
});
test('S13 unknown revision: the board is read-only and Main says unknown', () => {
  const x = load('S13'); check(x); assert.equal(F.deviceStatus(x.s, 'board').status, 'read-only');
  assert.match(rows(x.m).find((r) => r.kind === 'dev' && r.id === 'board').value, /read-only/);
  M.key(x.m, 'Escape'); M.key(x.m, 'Delete'); M.key(x.m, 'F7'); assert.equal(rows(x.m).find((r) => r.label === 'Board revision').value, 'unknown');
});
test('S14 each altered package has its own reason; a trusted community build passes over the network', () => {
  const x = load('S14'); check(x); for (const id of ['bios2x', 'bios2h', 'bios2r']) { pick(x, id); assert.match(result(x), /Refused/, id); ok(x); }
  assert.equal(x.m.bios.plan.length, 0);
  M.key(x.m, 'Escape'); M.key(x.m, 'Delete'); M.key(x.m, 'F7'); M.click(x.m, 'tab:advanced'); M.key(x.m, 'Enter'); // open the first link, then navigate by search below
  x.m.bios.stack = ['relive']; x.m.bios.idx = rows(x.m).findIndex((r) => r.id === 'src.community'); M.key(x.m, 'Enter'); x.m.bios.idx = rows(x.m).findIndex((r) => r.id === 'trust.community'); M.key(x.m, 'Enter');
  x.m.bios.stack = ['network']; x.m.bios.idx = rows(x.m).findIndex((r) => r.id === 'net.stack'); M.key(x.m, 'Enter'); M.key(x.m, 'F10'); M.key(x.m, 'Enter');
  M.tick(x.m, M.POST_MS + 10); M.key(x.m, 'F12'); check(x); pick(x, 'bios2c'); assert.equal(x.m.bios.plan.length, 1);
});
test('S15 B-04: rehearsed loss while writing, old image runs, retry applies', () => {
  const x = load('S15'); check(x); pick(x, 'bios2'); approve(x); finish(x);
  assert.match(result(x), /interrupted/); assert.equal(x.s.parts.board.version, 1); assert.equal(x.s.parts.board.recoveries, 0); ok(x);
  check(x); pick(x, 'bios2'); approve(x); finish(x); assert.equal(x.s.parts.board.version, 2);
});
test('S16 B-05: recovery runs first at the next start, or service without a recovery path', () => {
  const x = load('S16'); check(x); pick(x, 'bios2'); approve(x);
  for (let i = 0; i < 200 && x.m.phase !== 'off'; i++) M.tick(x.m, 100); M.powerCycle(x.m); assert.equal(x.m.phase, 'recovery'); finish(x);
  assert.match(result(x), /recovered/); assert.equal(x.s.parts.board.recoveries, 1); ok(x);
  x.fw.noRecovery = true; x.fw.inject = { stage: 'switch' }; check(x); pick(x, 'bios2'); approve(x); finish(x); assert.equal(x.m.phase, 'service');
});
test('S17 B-06: BIOS first, rolled back after a restart, card not reached; then both apply', () => {
  const x = load('S17'); check(x); pick(x, 'gpu2'); pick(x, 'bios2st');
  assert.deepEqual(F.plan(x.s, x.m.bios.plan.map((p) => p.id)).order.map((p) => p.id), ['bios2st', 'gpu2']);
  approve(x); finish(x); assert.match(result(x), /rolled back.*not reached/); assert.equal(x.s.parts.board.version, 1); assert.equal(F.verOf(x.s, 'gpu'), 1); ok(x);
  check(x); pick(x, 'bios2'); pick(x, 'gpu2'); approve(x); finish(x); assert.equal(x.s.parts.board.version, 2); assert.equal(F.verOf(x.s, 'gpu'), 2);
});
test('S18 B-07: the queued capsule is shown, the first approval writes nothing, the second applies', () => {
  const x = load('S18'); assert.ok(rows(x.m).some((r) => /queued/.test(r.value))); check(x); pick(x, 'bios2'); approve(x);
  assert.match(result(x), /B-07/); assert.equal(x.m.phase, 'bios'); ok(x); assert.equal(x.m.bios.plan.length, 1); approve(x); finish(x); assert.equal(x.s.parts.board.version, 2);
});
test('S19 an old card is read-only and its package refused; the drive applies', () => {
  const x = load('S19'); check(x); assert.equal(F.deviceStatus(x.s, 'gpu').status, 'read-only'); pick(x, 'gpuold'); assert.match(result(x), /no independent recovery/); ok(x);
  pick(x, 'ssd2'); approve(x); finish(x); assert.equal(F.verOf(x.s, 'ssd'), 2); assert.equal(F.verOf(x.s, 'gpu'), 1);
});
test('S20 three devices from the vendor mirror, in order, three history entries; a stopped mirror says so', () => {
  const x = load('S20'); check(x); assert.match(B.view(x.m).net.text, /Connected/);
  for (const id of ['ssd2', 'gpu2', 'bios2']) pick(x, id);
  assert.equal(F.plan(x.s, x.m.bios.plan.map((p) => p.id)).order[0].target, 'board'); approve(x); finish(x);
  assert.equal(x.fw.history.length, 3); assert.ok(x.fw.history.every((h) => h.outcome === 'applied')); ok(x);
  x.s.net.mirrors.vendor = false; check(x); assert.match(x.fw.sourceStatus.vendor, /does not answer/);
  x.s.net.cable = false; check(x); assert.match(B.view(x.m).net.text, /cable|unplugged/i);
});
test('S21 the cycle is named and no order is invented', () => {
  const x = load('S21'); check(x); pick(x, 'nic2'); pick(x, 'ssdc'); assert.ok(rows(x.m).some((r) => r.label === 'Problem' && /cycle/.test(r.value)));
  approve(x); assert.match(result(x), /cycle/); assert.equal(x.m.phase, 'bios');
});
test('S22 the reset is in the listing; export, tamper and staleness are caught', () => {
  const sc = SC.byId('S22'), s = E.init(sc.build, Object.assign({}, sc.opts, { schedule: sc.schedule })); F.ensure(s);
  assert.ok(R.listing(s, true).lifetime.lines.some((l) => /reset on 2025-11-02/.test(l)));
  const r = R.exportReport(s, true); assert.equal(R.verifySnapshot(r, s).level, 'ok'); assert.match(R.verifySnapshot(R.tamper(r), s).text, /signature/);
  E.advance(s, 120); assert.equal(R.verifySnapshot(r, s).level, 'warn');
});
