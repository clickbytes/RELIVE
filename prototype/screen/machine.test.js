// node --test prototype/screen/machine.test.js : the window as a computer: POST, boot menu, BIOS, updates in time.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('../sim/hardware.js'), SIM = require('../sim/engine.js'), P = require('../sim/probes.js'), F = require('../sim/firmware.js');
const M = require('./machine.js'), B = require('./bios.js');

const mk = (o = {}, opts = {}) => M.create({ build: { ...HW.defaultBuild(), ...o }, ...opts });
const toMenu = (m) => { M.tick(m, M.POST_MS + 10); return m; };
const run = (m, ms) => { for (let t = 0; t < ms; t += 100) M.tick(m, 100); return m; };
const rows = (m) => B.view(m).rows;
const goRow = (m, pred) => { const i = rows(m).findIndex(pred); assert.ok(i >= 0, 'row not found'); M.click(m, 'row:' + i); };
// Open Firmware Update, check, plan the given packages, approve.
function update(m, ids) {
  toMenu(m); M.key(m, 'F12'); assert.equal(B.page(m), 'update');
  M.key(m, 'F5'); run(m, 3000);
  ids.forEach((id) => { const i = rows(m).findIndex((r) => r.kind === 'pkg' && r.id === id); assert.ok(i >= 0, id); m.bios.idx = i; M.key(m, ' '); });
  goRow(m, (r) => r.kind === 'act' && /Review and apply/.test(r.label)); assert.ok(m.bios.dialog); M.click(m, 'btn:0');
  assert.equal(m.phase, 'flash');
}

test('power on runs POST, then the boot menu, and the menu counts down to a normal boot', () => {
  const m = mk(); assert.equal(m.phase, 'post'); M.tick(m, 1000); assert.equal(m.phase, 'post');
  toMenu(m); assert.equal(m.phase, 'menu'); M.tick(m, M.MENU_COUNTDOWN_MS + 10); assert.equal(m.phase, 'os');
});
test('normal boot never needs RELIVE: a board without RELIVE still boots and still has a BIOS', () => {
  const m = toMenu(mk({ board: 'hx550' })); assert.deepEqual(M.menuItems(m).map((i) => i.go), ['os', 'setup']);
  M.key(m, 'F12'); assert.equal(m.phase, 'menu'); M.key(m, 'Delete'); assert.equal(m.phase, 'bios');
  M.key(m, 'F7'); M.key(m, 'ArrowRight'); assert.match(rows(m)[0].value, /not offered/);
  M.key(m, 'Escape'); M.key(m, 'Escape'); assert.equal(m.phase, 'menu'); M.tick(m, 10); M.key(m, 'Enter'); assert.equal(m.phase, 'os');
});
test('no RAM stops at POST with a beep code, and R restarts', () => {
  const m = mk({ ram: [null, null, null, null] }); M.tick(m, M.POST_MS + 10); assert.equal(m.phase, 'postfail'); assert.equal(m.post.code, 'NO-RAM');
  M.key(m, 'r'); assert.equal(m.phase, 'post');
});
test('keys pressed during POST are applied when the menu appears', () => {
  const m = mk(); M.key(m, 'F11'); toMenu(m); assert.equal(m.phase, 'bios'); assert.equal(B.page(m), 'life');
});
test('DEL opens EZ Mode; F7 switches to Advanced; arrows walk the tabs', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); assert.equal(B.view(m).mode, 'ez');
  M.key(m, 'F7'); assert.equal(B.page(m), 'main'); M.key(m, 'ArrowRight'); assert.equal(B.page(m), 'tweaker');
  M.key(m, 'ArrowLeft'); M.key(m, 'ArrowLeft'); assert.equal(B.page(m), 'exit');
});
test('changes wait for F10: amber while pending, applied and logged after Save & reset', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); M.key(m, 'F7'); M.key(m, 'ArrowRight');
  const i = rows(m).findIndex((r) => r.id === 'mult'); m.bios.idx = i; M.key(m, '+');
  assert.equal(m.sim.settings.mult, 49); assert.equal(rows(m)[i].value, '50×'); assert.equal(rows(m)[i].tone, 'warn'); assert.equal(B.view(m).pending, 1);
  M.key(m, 'F10'); assert.match(m.bios.dialog.lines[0], /49× → 50×/); M.key(m, 'Enter');
  assert.equal(m.phase, 'post'); assert.equal(m.sim.settings.mult, 50); assert.ok(m.sim.journal.some((j) => /49× → 50×/.test(j.text)));
  assert.equal(P.evaluate(m.sim).find((r) => r.label === 'cpu multiplier').state, '!!');
});
test('leaving with unsaved changes asks; discarding forgets them; a restart loses them', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); m.bios.idx = rows(m).findIndex((r) => r.id === 'boot.first'); M.key(m, '+');
  M.key(m, 'Escape'); assert.match(m.bios.dialog.title, /Discard/); M.click(m, 'btn:1'); assert.equal(m.phase, 'menu'); assert.equal(m.sim.boot.first, 'NVMe drive');
});
test('an edit dialog changes a value with the arrows; locked settings say why', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); M.key(m, 'F7'); M.key(m, 'ArrowRight');
  m.bios.idx = rows(m).findIndex((r) => r.id === 'dramProfile'); M.key(m, 'Enter'); assert.ok(m.bios.dialog.edit); M.key(m, 'ArrowUp'); M.key(m, 'Enter');
  assert.equal(B.value(m, 'dramProfile'), 'jedec');
  const l = toMenu(mk({ cpu: 'x6_1240' })); M.key(l, 'Delete'); M.key(l, 'F7'); M.key(l, 'ArrowRight'); l.bios.idx = rows(l).findIndex((r) => r.id === 'mult');
  assert.equal(rows(l)[l.bios.idx].value, 'locked'); M.key(l, 'Enter'); assert.match(l.bios.dialog.lines[0], /locked/);
});
test('load defaults is a recorded CMOS reset and turns the network stack off', () => {
  const m = toMenu(mk()); m.sim.net.stack = true; SIM.apply(m.sim, { type: 'set', key: 'mult', value: 52 });
  M.key(m, 'Delete'); M.key(m, 'F7'); M.key(m, 'ArrowLeft'); goRow(m, (r) => /Load optimized/.test(r.label)); M.click(m, 'btn:0');
  assert.equal(m.sim.settings.mult, 49); assert.equal(m.sim.parts.board.cmosResets, 1); assert.equal(m.sim.net.stack, false);
});
test('boot settings matter: fast boot skips the menu, the countdown follows the setting', () => {
  const m = mk(); m.sim.boot.countdown = 2; toMenu(m); assert.equal(m.countdown, 2000);
  const f = mk(); f.sim.boot.fast = true; toMenu(f); assert.equal(f.phase, 'os');
  const k = mk(); k.sim.boot.fast = true; M.key(k, 'Delete'); toMenu(k); assert.equal(k.phase, 'bios');
});
test('Firmware Update: the network is off by default, enabling it needs Advanced › Network Stack and a save', () => {
  const m = toMenu(mk()); M.key(m, 'F12'); M.key(m, 'F5'); run(m, 3000);
  assert.ok(rows(m).some((r) => /Vendor mirror/.test(r.label) && /stack is off/.test(r.value)));
  goRow(m, (r) => r.kind === 'link' && /Network Stack is off/.test(r.label)); assert.equal(B.page(m), 'network');
  m.bios.idx = rows(m).findIndex((r) => r.id === 'net.stack'); M.key(m, 'Enter'); M.key(m, 'F10'); M.key(m, 'Enter');
  assert.equal(m.sim.net.stack, true); toMenu(m); M.key(m, 'F12'); M.key(m, 'F5'); run(m, 5000);
  assert.ok(rows(m).some((r) => r.kind === 'pkg' && r.source === 'vendor')); assert.match(B.view(m).net.text, /Connected/);
});
test('a BIOS and a card update run in time, restart into the new BIOS, self-test, and report', () => {
  const m = mk(); update(m, ['bios2', 'gpu2']);
  run(m, 9000); assert.equal(m.phase, 'post'); assert.equal(m.afterPost, 'flash');
  toMenu(m); assert.equal(m.phase, 'flash'); run(m, 10000);
  assert.equal(m.phase, 'bios'); assert.match(m.bios.dialog.title, /finished/); assert.equal(m.sim.parts.board.version, 2); assert.equal(F.verOf(m.sim, 'gpu'), 2);
});
test('power loss while writing the candidate: old BIOS, a normal start, the result shown (B-04)', () => {
  const m = mk(); update(m, ['bios2']); run(m, 2500); assert.equal(m.job.items[0].stage, 'copy');
  SIM.apply(m.sim, { type: 'powerLoss' }); M.tick(m, 10); assert.equal(m.phase, 'off');
  SIM.apply(m.sim, { type: 'power', on: true }); M.tick(m, 10); toMenu(m);
  assert.equal(m.phase, 'bios'); assert.match(m.bios.dialog.lines[0], /interrupted/); assert.equal(m.sim.parts.board.version, 1); assert.equal(m.sim.parts.board.recoveries, 0);
});
test('power loss while switching: the next start runs independent recovery (B-05), or ends in service', () => {
  const m = mk(); update(m, ['bios2']); run(m, 8000); assert.equal(m.job.items[0].stage, 'switch');
  M.powerOff(m); SIM.apply(m.sim, { type: 'power', on: true }); M.tick(m, 10); assert.equal(m.phase, 'recovery');
  run(m, M.RECOVERY_MS + 100); assert.equal(m.phase, 'post'); toMenu(m); assert.match(m.bios.dialog.lines[0], /recovered/); assert.equal(m.sim.parts.board.recoveries, 1);
  const n = mk(); n.sim.fw = null; F.ensure(n.sim).noRecovery = true; update(n, ['bios2']); run(n, 8000); M.powerOff(n); SIM.apply(n.sim, { type: 'power', on: true }); M.tick(n, 10); run(n, M.RECOVERY_MS + 100);
  assert.equal(n.phase, 'service'); M.key(n, 'r'); assert.equal(n.phase, 'post');
});
test('a faulty BIOS fails its self-test, rolls back and restarts into the old one (B-06)', () => {
  const m = mk(); F.ensure(m.sim).localFiles = ['bios2st']; update(m, ['bios2st']); run(m, 9000); toMenu(m); run(m, 3000);
  assert.equal(m.phase, 'post'); toMenu(m); assert.equal(m.phase, 'bios'); assert.match(m.bios.dialog.lines[0], /rolled back/); assert.equal(m.sim.parts.board.version, 1);
});
test('an OS-queued update stops the plan before anything is written (B-07)', () => {
  const m = mk(); F.queueOsCapsule(m.sim); toMenu(m); M.key(m, 'F12'); M.key(m, 'F5'); run(m, 3000);
  m.bios.idx = rows(m).findIndex((r) => r.kind === 'pkg' && r.id === 'bios2'); M.key(m, ' '); goRow(m, (r) => /Review and apply/.test(r.label || '')); M.click(m, 'btn:0');
  assert.equal(m.phase, 'bios'); assert.match(m.bios.dialog.lines[0], /B-07/); assert.equal(m.sim.parts.board.version, 1);
});
test('keys do nothing while firmware is written, and a refused package explains itself', () => {
  const m = mk(); F.ensure(m.sim).localFiles = ['bios2x']; toMenu(m); M.key(m, 'F12'); M.key(m, 'F5'); run(m, 3000);
  m.bios.idx = rows(m).findIndex((r) => r.kind === 'pkg'); M.key(m, ' '); assert.match(m.bios.dialog.lines.join(' '), /signature/); assert.equal(m.bios.plan.length, 0);
  const f = mk(); update(f, ['ssd2']); M.key(f, 'Escape'); M.key(f, 'r'); assert.equal(f.phase, 'flash');
});
test('losing power turns the screen off and the engine stops counting', () => {
  const m = toMenu(mk()); SIM.apply(m.sim, { type: 'powerLoss' }); M.tick(m, 10);
  assert.equal(m.phase, 'off'); const h = m.sim.parts.cpu.hours; SIM.advance(m.sim, 10); assert.equal(m.sim.parts.cpu.hours, h);
  M.powerCycle(m); assert.equal(m.phase, 'post');
});
test('history keeps a bounded window of samples', () => {
  const m = mk(); for (let i = 0; i < 200; i++) { SIM.advance(m.sim, 1); M.sample(m); }
  assert.equal(m.hist.length, 64);
});
test('the selection stays on its row while a check adds rows above it', () => {
  const m = toMenu(mk()); M.key(m, 'F12'); const i = rows(m).findIndex((r) => r.kind === 'dev' && r.id === 'gpu'); m.bios.idx = i; B.rowsOf(m);
  M.key(m, 'F5'); run(m, 3000); const r = rows(m)[m.bios.idx]; assert.equal(r.kind, 'dev'); assert.equal(r.id, 'gpu'); assert.notEqual(m.bios.idx, i);
});
