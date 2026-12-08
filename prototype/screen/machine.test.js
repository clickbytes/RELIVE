// node --test prototype/screen/machine.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('../sim/hardware.js'), SIM = require('../sim/engine.js'), P = require('../sim/probes.js');
const M = require('./machine.js');

const mk = (o = {}, opts = {}) => M.create({ build: { ...HW.defaultBuild(), ...o }, ...opts });
const toMenu = (m) => { M.tick(m, M.POST_MS + 10); return m; };

test('power on runs POST, then the boot menu, and the menu counts down to a normal boot', () => {
  const m = mk(); assert.equal(m.phase, 'post');
  M.tick(m, 1000); assert.equal(m.phase, 'post');
  toMenu(m); assert.equal(m.phase, 'menu');
  M.tick(m, M.MENU_COUNTDOWN_MS + 10); assert.equal(m.phase, 'os');
});

test('normal boot never needs RELIVE: a board without RELIVE still boots', () => {
  const m = mk({ board: 'hx550' }); toMenu(m);
  assert.deepEqual(M.menuItems(m).map((i) => i.go), ['os', 'setup']);
  M.key(m, 'F11'); assert.equal(m.phase, 'menu');
  M.tick(m, M.MENU_COUNTDOWN_MS + 10); assert.equal(m.phase, 'os');
});

test('no RAM stops at POST with a beep code, and R restarts', () => {
  const m = mk({ ram: [null, null, null, null] });
  M.tick(m, M.POST_MS + 10); assert.equal(m.phase, 'postfail'); assert.equal(m.post.code, 'NO-RAM');
  M.key(m, 'r'); assert.equal(m.phase, 'post');
});

test('keys pressed during POST are applied when the menu appears', () => {
  const m = mk(); M.key(m, 'F11'); assert.equal(m.phase, 'post'); toMenu(m);
  assert.equal(m.phase, 'life');
});

test('RELIVE Life tabs change with the F keys and Esc returns to the menu', () => {
  const m = toMenu(mk()); M.key(m, 'F11'); assert.equal(m.tab, 'live');
  M.key(m, 'F3'); assert.equal(m.tab, 'probes'); M.key(m, 'F9'); assert.equal(m.tab, 'verify');
  M.key(m, 'Escape'); assert.equal(m.phase, 'menu');
});

test('Setup changes are applied to the engine and logged; locked processors and boards without RELIVE offer none', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); assert.equal(m.phase, 'setup');
  M.key(m, 'ArrowRight'); assert.equal(m.sim.settings.mult, 50);
  assert.ok(m.sim.journal.some((j) => /49× → 50×/.test(j.text)));
  assert.equal(P.evaluate(m.sim).find((r) => r.label === 'cpu multiplier').state, '!!');
  M.key(m, 'ArrowDown'); M.key(m, 'ArrowDown'); M.key(m, 'ArrowDown');
  M.key(m, 'ArrowRight'); assert.equal(m.sim.settings.dramProfile, 'jedec');
  const locked = toMenu(mk({ cpu: 'x6_1240' })); M.key(locked, 'Delete'); M.key(locked, 'ArrowRight');
  assert.equal(locked.sim.settings.mult, 44);
  const none = toMenu(mk({ board: 'hx550' })); M.key(none, 'Delete'); assert.equal(M.setupItems(none).length, 0);
});

test('load defaults clears the changes and counts a CMOS reset', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); M.key(m, 'ArrowRight');
  for (let i = 0; i < 6; i++) M.key(m, 'ArrowDown');
  assert.equal(M.setupItems(m)[m.setupIdx].key, 'defaults');
  M.key(m, 'Enter'); assert.equal(m.sim.settings.mult, 49); assert.equal(m.sim.parts.board.cmosResets, 1);
});

function walkToStaged(m) {
  M.key(m, 'F12'); assert.equal(m.phase, 'maint');
  for (let i = 0; i < 20 && m.model.phase !== 'staged'; i++) M.key(m, 'Enter');
  assert.equal(m.model.phase, 'staged');
}

test('a BIOS update walks the eight steps, restarts, confirms, and the engine counts it', () => {
  const m = toMenu(mk()); walkToStaged(m);
  assert.equal(m.model.step, 7);
  M.key(m, 'Enter'); assert.equal(m.model.phase, 'platform_confirm');
  M.key(m, 'Enter');
  assert.equal(m.phase, 'post'); assert.equal(m.sim.parts.board.version, 2); assert.equal(m.sim.parts.board.biosUpdates, 1);
  assert.equal(m.model.devices.find((d) => d.id === 'board').version, 2);
  toMenu(m); M.key(m, 'F12'); for (let i = 0; i < 20 && m.model.phase !== 'staged'; i++) M.key(m, 'Enter');
  assert.equal(m.model.phase, 'staged'); // a second update is possible: the package version follows the current one
});

test('no POST after the restart needs independent recovery, which restores the old BIOS', () => {
  const m = toMenu(mk()); walkToStaged(m);
  M.key(m, 'N'); assert.equal(m.model.phase, 'recovery_required');
  M.key(m, 'Enter');
  assert.equal(m.phase, 'post'); assert.equal(m.sim.parts.board.version, 1); assert.equal(m.sim.parts.board.recoveries, 1);
});

test('failed recovery ends in service required, with no way out but a restart', () => {
  const m = toMenu(mk()); walkToStaged(m);
  M.key(m, 'N'); assert.equal(m.model.phase, 'recovery_required');
  M.key(m, 'X'); assert.equal(m.phase, 'service');
  M.key(m, 'Enter'); assert.equal(m.phase, 'post'); assert.equal(m.model.devices[0].version, 1);
});

test('power loss while an update is staged keeps the active BIOS and offers local recovery', () => {
  const m = toMenu(mk()); walkToStaged(m);
  M.key(m, 'P'); assert.equal(m.model.phase, 'recovery');
  assert.ok(m.sim.journal.some((j) => /active BIOS was kept/.test(j.text)));
  M.key(m, 'Enter'); assert.equal(m.model.phase, 'ready');
  M.key(m, 'Enter'); assert.equal(m.phase, 'os'); assert.equal(m.sim.parts.board.version, 1);
});

test('confirmation failure also needs recovery', () => {
  const m = toMenu(mk()); walkToStaged(m); M.key(m, 'Enter');
  assert.deepEqual(M.failures(m).map((f) => f[0]), ['C', 'P']);
  M.key(m, 'C'); assert.equal(m.model.phase, 'recovery_required');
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
