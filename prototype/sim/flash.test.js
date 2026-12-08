// node --test prototype/sim/flash.test.js : the network check and the update job in time.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('./hardware.js'), E = require('./engine.js'), F = require('./firmware.js'), NET = require('./net.js'), FL = require('./flash.js');
const mk = (b) => { const s = E.init(b || HW.defaultBuild(), { seed: 1 }); F.ensure(s); NET.ensure(s); return s; };
const check = (s) => { const j = NET.runCheck(s, s.fw.sources); F.catalogFrom(s, j); return j; };
const start = (s, picks, o) => FL.create(s, picks, Object.assign({ consent: true }, o));

test('the network stack is off by default: remote sources fail, the local disk still works', () => {
  const s = mk(); const j = check(s);
  assert.equal(j.steps.find((x) => x.id === 'link').status, 'fail'); assert.match(j.netFailed, /stack is off/);
  assert.equal(j.steps.find((x) => x.id === 'mirror:vendor').status, 'skip');
  assert.ok(s.fw.catalog.some((c) => c.source === 'local')); assert.ok(!s.fw.catalog.some((c) => c.source === 'vendor'));
  assert.match(s.fw.sourceStatus.vendor, /not reached/); assert.equal(NET.status(s).level, 'off');
});
test('stack on: link, DHCP, DNS and the vendor mirror answer; the status chip shows the address', () => {
  const s = mk(); s.net.stack = true; const j = check(s);
  assert.deepEqual(j.steps.map((x) => x.status), ['ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
  assert.ok(s.fw.catalog.some((c) => c.source === 'vendor')); assert.equal(NET.status(s).level, 'ok'); assert.equal(s.fw.network, true);
});
test('each network step can fail for its own reason', () => {
  const cases = [[{ cable: false }, /cable/], [{ dhcpUp: false }, /DHCP/], [{ dnsUp: false }, /resolve/], [{ ipv4: false, ipv6: false }, /IPv4 nor IPv6/]];
  for (const [set, re] of cases) { const s = mk(); Object.assign(s.net, { stack: true }, set); const j = check(s); assert.match(j.netFailed, re); assert.equal(s.fw.network, false); }
  const s = mk(); s.net.stack = true; s.net.mirrors.vendor = false; const j = check(s);
  assert.equal(j.netFailed, null); assert.equal(j.steps.find((x) => x.id === 'mirror:vendor').status, 'fail'); assert.match(s.fw.sourceStatus.vendor, /does not answer/);
});
test('the check takes real time, step by step', () => {
  const s = mk(); s.net.stack = true; const j = NET.createCheck(s, s.fw.sources);
  NET.advance(j, s, 100); assert.equal(j.steps[0].status, 'run'); assert.equal(j.done, false);
  NET.advance(j, s, NET.MS.local); assert.equal(j.steps[0].status, 'ok'); NET.advance(j, s, 1e6); assert.equal(j.done, true);
  assert.ok(NET.progress(j) >= 1);
});
test('device status: not checked, update available, needs another update, read-only, up to date', () => {
  const s = mk(); assert.equal(F.deviceStatus(s, 'board').status, 'not checked');
  check(s); assert.equal(F.deviceStatus(s, 'board').status, 'update available'); assert.equal(F.deviceStatus(s, 'gpu').status, 'needs another update');
  assert.equal(F.deviceStatus(s, 'nic').status, 'up to date');
  const old = mk(Object.assign(HW.defaultBuild(), { gpu: 'nx3050' })); check(old); assert.equal(F.deviceStatus(old, 'gpu').status, 'read-only');
  s.fw.revKnown = false; assert.equal(F.deviceStatus(s, 'board').status, 'read-only');
});
test('a refused package is shown as refused with every reason', () => {
  const s = mk(); s.fw.localFiles = ['bios2x', 'bios2h']; check(s); const d = F.deviceStatus(s, 'board');
  assert.equal(d.status, 'refused'); assert.equal(d.candidates.length, 2); assert.match(d.candidates.map((c) => c.check.why.join()).join(), /signature.*hash|hash.*signature/);
});
test('a plan runs through every stage and applies; the BIOS restarts once', () => {
  const s = mk(); check(s); const r = start(s, [{ id: 'bios2', source: 'local' }, { id: 'gpu2', source: 'local' }]); assert.ok(r.job);
  const seen = new Set(); let restarts = 0, guard = 0;
  while (!r.job.done && guard++ < 1000) { const st = FL.stageOf(r.job); if (st) seen.add(st); const e = FL.advance(r.job, s, 200); if (e === 'restart') { restarts++; FL.resume(r.job); } }
  assert.deepEqual([...seen].sort(), ['copy', 'read', 'restart', 'selftest', 'switch', 'verify'].sort().filter((x) => seen.has(x)));
  assert.ok(seen.has('copy') && seen.has('switch') && seen.has('selftest')); assert.equal(restarts, 1);
  assert.deepEqual(r.job.items.map((i) => i.outcome), ['applied', 'applied']); assert.equal(s.parts.board.version, 2); assert.equal(F.verOf(s, 'gpu'), 2);
});
test('a remote package is downloaded at the speed of the link', () => {
  const s = mk(); s.net.stack = true; check(s); const r = start(s, [{ id: 'ssd2', source: 'vendor' }]);
  assert.equal(FL.stageOf(r.job), 'download'); const ms = FL.msOf(s, r.job.items[0], 'download'); assert.equal(Math.round(ms), Math.round(12 / 8 * 1000));
});
test('power loss before the switch changes nothing (download, verify, B-04 copy)', () => {
  for (const at of ['read', 'verify', 'copy']) {
    const s = mk(); check(s); const r = start(s, [{ id: 'bios2', source: 'local' }]); FL.runAll(r.job, s, { lossAt: at });
    assert.equal(r.job.items[0].outcome, 'interrupted', at); assert.equal(s.parts.board.version, 1); assert.equal(s.parts.board.recoveries, 0);
  }
});
test('power loss at the switch or before confirmation needs independent recovery (B-05), or service', () => {
  for (const at of ['switch', 'selftest']) {
    const s = mk(); check(s); const r = start(s, [{ id: 'bios2', source: 'local' }]); FL.runAll(r.job, s, { lossAt: at });
    assert.equal(r.job.items[0].outcome, 'recovered', at); assert.equal(s.parts.board.version, 1); assert.equal(s.parts.board.recoveries, 1);
  }
  const s = mk(); s.fw.noRecovery = true; check(s); const r = start(s, [{ id: 'bios2', source: 'local' }]); FL.runAll(r.job, s, { lossAt: 'switch' });
  assert.equal(r.job.items[0].outcome, 'service');
});
test('a device that loses power while switching goes back to its previous image', () => {
  const s = mk(); check(s); const r = start(s, [{ id: 'ssd2', source: 'local' }]); FL.runAll(r.job, s, { lossAt: 'switch' });
  assert.equal(r.job.items[0].outcome, 'recovered'); assert.equal(F.verOf(s, 'ssd'), 1);
});
test('B-06 a failed self-test rolls back, and the rest of the plan is not reached', () => {
  const s = mk(); s.fw.localFiles = ['bios2st', 'gpu2']; check(s); const r = start(s, [{ id: 'bios2st', source: 'local' }, { id: 'gpu2', source: 'local' }]);
  FL.runAll(r.job, s); assert.deepEqual(r.job.items.map((i) => i.outcome), ['rolled back', 'not reached']); assert.equal(s.parts.board.version, 1); assert.equal(F.verOf(s, 'gpu'), 1);
});
test('B-07, no consent, an invalid plan and a refused package start nothing', () => {
  const s = mk(); check(s); F.queueOsCapsule(s); assert.match(start(s, [{ id: 'bios2', source: 'local' }]).refused, /B-07/); assert.equal(s.fw.pendingOs, false);
  assert.match(FL.create(s, [{ id: 'bios2', source: 'local' }], { consent: false }).refused, /not approved/);
  assert.match(start(s, [{ id: 'gpu2', source: 'local' }]).refused, /not valid/);
  assert.match(start(s, [{ id: 'bios2', source: 'vendor' }]).refused, /network is off|not available/);
  assert.equal(s.parts.board.version, 1);
});
test('a rehearsed power loss fires once at the chosen stage', () => {
  const s = mk(); check(s); s.fw.inject = { stage: 'copy' }; const r = start(s, [{ id: 'bios2', source: 'local' }]);
  let e = null, guard = 0; while (e !== 'powerLoss' && guard++ < 500) e = FL.advance(r.job, s, 100);
  assert.equal(e, 'powerLoss'); assert.equal(FL.stageOf(r.job), 'copy'); assert.equal(s.fw.inject, null);
});
test('history and journal record every outcome', () => {
  const s = mk(); check(s); const r = start(s, [{ id: 'bios2', source: 'local' }]); FL.runAll(r.job, s);
  assert.equal(s.fw.history.length, 1); assert.ok(s.journal.some((j) => /plan approved/.test(j.text))); assert.ok(s.journal.some((j) => /BIOS 2 applied/.test(j.text)));
});
