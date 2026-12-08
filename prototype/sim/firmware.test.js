// node --test prototype/sim/firmware.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('./hardware.js'), E = require('./engine.js'), F = require('./firmware.js');
const mk = (build) => { const s = E.init(build || HW.defaultBuild(), { seed: 1 }); F.ensure(s); return s; };
const run = (s, ids, src, o) => F.execute(s, F.plan(s, ids), src || 'local', Object.assign({ consent: true }, o));

test('devices: board, drive, graphics, network; old card has no recovery', () => {
  const s = mk(); assert.deepEqual(F.devicesOf(s.build).map((d) => d.id), ['board', 'ssd', 'gpu', 'nic']);
  const old = Object.assign(HW.defaultBuild(), { gpu: 'nx3050' }); assert.equal(F.devicesOf(old).find((d) => d.id === 'gpu').recovery, false);
});
test('identity: unknown fields stay unknown, never invented', () => {
  const s = mk(); const i = F.identity(s);
  assert.equal(i.smbios.find((r) => r[0] === 'Serial')[1], null); assert.equal(i.boardRevisionKnown, true);
  s.fw.revKnown = false; const j = F.identity(s); assert.equal(j.smbios.find((r) => r[0] === 'Board revision')[1], null); assert.match(j.note, /read-only/);
});
test('a good local package passes and applies; the board version rises', () => {
  const s = mk(); assert.deepEqual(F.verify(s, F.PACKAGES.bios2, 'local'), { ok: true, why: [] });
  const r = run(s, ['bios2']); assert.equal(r.items[0].outcome, 'applied'); assert.equal(s.parts.board.version, 2); assert.equal(s.fw.history.length, 1);
});
test('B-02 wrong revision, B-02a unknown revision', () => {
  const s = mk(); assert.match(F.verify(s, F.PACKAGES.bios2a, 'local').why.join(), /revision A.*revision B/);
  s.fw.revKnown = false; assert.match(F.verify(s, F.PACKAGES.bios2, 'local').why.join(), /unknown/);
});
test('B-03 bad signature, bad hash, revoked key, untrusted publisher', () => {
  const s = mk();
  assert.match(F.verify(s, F.PACKAGES.bios2x, 'local').why.join(), /signature/);
  assert.match(F.verify(s, F.PACKAGES.bios2h, 'local').why.join(), /hash/);
  assert.match(F.verify(s, F.PACKAGES.bios2r, 'local').why.join(), /revoked/);
  s.fw.network = true; assert.match(F.verify(s, F.PACKAGES.bios2c, 'community').why.join(), /not trusted/);
  s.fw.trust.push('community-lab'); assert.equal(F.verify(s, F.PACKAGES.bios2c, 'community').ok, true);
});
test('a remote source needs the network; local never does', () => {
  const s = mk(); assert.match(F.verify(s, F.PACKAGES.bios2, 'vendor').why.join(), /network is off/);
  s.fw.network = true; assert.equal(F.verify(s, F.PACKAGES.bios2, 'vendor').ok, true); assert.equal(F.verify(s, F.PACKAGES.bios2, 'local').ok, true);
});
test('downgrade below the security floor and not newer are refused', () => {
  const s = mk(); s.fw.floor.board = 1; assert.match(F.verify(s, F.PACKAGES.bios0, 'local').why.join(), /security floor/);
  run(s, ['bios2']); assert.match(F.verify(s, F.PACKAGES.bios2, 'local').why.join(), /not newer/);
});
test('an old card is read-only: no recovery means no update', () => {
  const s = mk(Object.assign(HW.defaultBuild(), { gpu: 'nx3050' })); assert.match(F.verify(s, F.PACKAGES.gpuold, 'local').why.join(), /no independent recovery/);
});
test('a board without RELIVE has no path', () => {
  const s = mk(Object.assign(HW.defaultBuild(), { board: 'hx550' })); assert.match(F.verify(s, F.PACKAGES.bios2, 'local').why.join(), /no RELIVE/);
});
test('plan orders the board first and meets "board>=2" through the plan', () => {
  const s = mk(); const p = F.plan(s, ['gpu2', 'bios2']); assert.deepEqual(p.order.map((x) => x.id), ['bios2', 'gpu2']); assert.equal(p.ok, true);
  const q = F.plan(s, ['gpu2']); assert.equal(q.ok, false); assert.match(q.problems.join(), /board 2/);
});
test('plan detects a dependency cycle and does not pretend an order', () => {
  const s = mk(); s.fw.network = true; const p = F.plan(s, ['nic2', 'ssdc']);
  assert.equal(p.ok, false); assert.equal(p.order.length, 0); assert.match(p.problems.join(), /cycle/);
});
test('warnings: TPM, Secure Boot and disk encryption for a BIOS plan', () => {
  const s = mk(); const w = F.plan(s, ['bios2']).warnings.join(' '); assert.match(w, /TPM/); assert.match(w, /Secure Boot/); assert.match(w, /encrypted/);
  s.fw.settings = { tpm: false, secureBoot: false, diskEncryption: false }; assert.equal(F.plan(s, ['bios2']).warnings.length, 0);
});
test('no consent, no change', () => {
  const s = mk(); const r = F.execute(s, F.plan(s, ['bios2']), 'local', { consent: false }); assert.match(r.refused, /not approved/); assert.equal(s.parts.board.version, 1);
});
test('B-04 interrupted copy: the old image keeps running, retry works', () => {
  const s = mk(); const r = run(s, ['bios2'], 'local', { failure: 'B04' }); assert.equal(r.items[0].outcome, 'interrupted'); assert.equal(s.parts.board.version, 1); assert.equal(s.parts.board.recoveries, 0);
  assert.equal(run(s, ['bios2']).items[0].outcome, 'applied');
});
test('B-05 power loss switching images: independent recovery, or service if there is none', () => {
  const s = mk(); const r = run(s, ['bios2'], 'local', { failure: 'B05' }); assert.equal(r.items[0].outcome, 'recovered'); assert.equal(s.parts.board.recoveries, 1); assert.equal(s.parts.board.version, 1);
  const t = mk(); t.fw.noRecovery = true; assert.equal(run(t, ['bios2'], 'local', { failure: 'B05' }).items[0].outcome, 'service');
});
test('B-06 failed self-test rolls back and later items are not reached', () => {
  const s = mk(); const r = run(s, ['bios2', 'gpu2'], 'local', { failure: 'B06' });
  assert.deepEqual(r.items.map((i) => i.outcome), ['rolled back', 'not reached']); assert.equal(s.parts.board.version, 1); assert.equal(F.verOf(s, 'gpu'), 1);
});
test('B-07 an update queued by the OS wins: one writer, the plan is dropped', () => {
  const s = mk(); F.queueOsCapsule(s); const r = run(s, ['bios2']); assert.match(r.refused, /B-07/); assert.equal(s.parts.board.version, 1); assert.equal(s.fw.pendingOs, false);
  assert.equal(run(s, ['bios2']).items[0].outcome, 'applied');
});
test('intermediate states are explicit: BIOS updated, drive not yet', () => {
  const s = mk(); run(s, ['bios2']); assert.equal(s.parts.board.version, 2); assert.equal(F.verOf(s, 'ssd'), 1);
  run(s, ['ssd2']); assert.equal(F.verOf(s, 'ssd'), 2); assert.deepEqual(s.fw.history.map((h) => h.target), ['board', 'ssd']);
});
test('the firmware state survives cloning and is deterministic', () => {
  const a = mk(), b = mk(); run(a, ['bios2', 'ssd2']); run(b, ['bios2', 'ssd2']);
  assert.equal(JSON.stringify(E.clone(a)), JSON.stringify(E.clone(b)));
});
test('no field with a personal or device identifier appears in the identity', () => {
  const i = F.identity(mk()); assert.ok(!/ppotepa|[0-9A-F]{2}(:[0-9A-F]{2}){5}/i.test(JSON.stringify(i)));
});
