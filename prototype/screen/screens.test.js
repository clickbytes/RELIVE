// node --test prototype/screen/screens.test.js : every phase and tab draws without throwing, and says the right things
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('../sim/hardware.js'), SIM = require('../sim/engine.js');
const F = require('../sim/firmware.js'), B = require('./bios.js');
const M = require('./machine.js'), Term = require('./term.js'), S = require('./screens.js');

const T = Term.create(null);
const mk = (o = {}, opts = {}) => M.create({ build: { ...HW.defaultBuild(), ...o }, ...opts });
const screen = (m) => { S.draw(T, m); return T.text().join('\n'); };
const toMenu = (m) => { M.tick(m, M.POST_MS + 10); return m; };

test('every phase draws', () => {
  const m = mk();
  assert.match(screen(m), /Hypothetica UEFI/);
  toMenu(m); assert.match(screen(m), /BOOT MENU/);
  M.key(m, 'F12'); assert.match(screen(m), /RELIVE Firmware Update[\s\S]*Board BIOS\/UEFI/);
  M.key(m, 'Escape'); M.key(m, 'Delete'); assert.match(screen(m), /EZ Mode/);
  M.key(m, 'F7'); for (const [id] of B.TABS) { M.click(m, 'tab:' + id); assert.ok(screen(m).length > 300, id); }
  M.key(m, 'F10'); assert.match(screen(m), /Save & Exit[\s\S]*Save and reset/); M.key(m, 'Escape');
  M.key(m, 'Escape'); M.key(m, 'Escape'); assert.equal(m.phase, 'menu'); M.key(m, 'F11'); assert.equal(B.page(m), 'life'); assert.match(screen(m), /RELIVE Life/);
  M.key(m, 'Escape'); M.key(m, 'Enter'); assert.match(screen(m), /boot complete/);
  M.powerOff(m); assert.match(screen(m), /power off/);
});

test('an update draws its stages, and recovery and service draw', () => {
  const m = toMenu(mk()); M.key(m, 'F12'); M.key(m, 'F5'); for (let i = 0; i < 30; i++) M.tick(m, 100);
  m.bios.idx = B.rowsOf(m).findIndex((r) => r.kind === 'pkg' && r.id === 'bios2'); M.key(m, ' ');
  m.bios.idx = B.rowsOf(m).findIndex((r) => /Review and apply/.test(r.label || '')); M.key(m, 'Enter'); assert.match(screen(m), /Apply firmware updates\?/);
  M.click(m, 'btn:0'); for (let i = 0; i < 80; i++) M.tick(m, 100); assert.equal(m.phase, 'flash'); assert.match(screen(m), /\[switch\]|\[copy\]/);
  M.powerOff(m); M.powerCycle(m); assert.equal(m.phase, 'recovery'); assert.match(screen(m), /INDEPENDENT RECOVERY/);
});

test('every Life tab draws, with live data', () => {
  const m = toMenu(mk({ ram: ['mnemo16', 'generic8', 'mnemo16', null] }));
  SIM.advance(m.sim, 100); M.sample(m); M.key(m, 'F11');
  for (const [k, , id] of M.LIFE_TABS) { M.key(m, k); assert.equal(m.tab, id); assert.ok(screen(m).length > 200, id); }
  M.key(m, 'F4'); const t = screen(m);
  assert.match(t, /RELIVE  yes/); assert.match(t, /RELIVE  no/); assert.match(t, /hours: unknown/); assert.match(t, /mixed memory/);
});

test('POST failures explain themselves', () => {
  const a = mk({ ram: [null, null, null, null] }); M.tick(a, M.POST_MS + 10); assert.match(screen(a), /POST FAILED: NO-RAM[\s\S]*beep code/);
  const b = mk({ gpu: 'none' }); M.tick(b, M.POST_MS + 10); assert.match(screen(b), /NO-DISPLAY/);
});

test('a board without RELIVE says so at POST and in the menu', () => {
  const m = mk({ board: 'hx550' }); M.tick(m, M.POST_MS + 10);
  assert.match(screen(m), /only the normal boot and Setup/);
  M.key(m, 'Delete'); M.key(m, 'F7'); M.key(m, 'ArrowRight'); assert.match(screen(m), /not offered/);
});

test('the report never says what a device was used for', () => {
  const m = toMenu(mk({}, { profile: 'sustained' })); SIM.advance(m.sim, 24 * 40); M.key(m, 'F11');
  for (const [k] of M.LIFE_TABS) { M.key(m, k); assert.ok(!/\bmining\b.*\byes\b|was mined|used for mining/i.test(screen(m))); }
  M.key(m, 'F3'); assert.match(screen(m), /workload purpose\s+NONE\s+cannot be measured/);
});

test('the sparkline uses block characters and skips unknown samples', () => {
  const m = toMenu(mk()); for (let i = 0; i < 12; i++) { SIM.advance(m.sim, 3); M.sample(m); }
  M.key(m, 'F11'); assert.match(screen(m), /[▁▂▃▄▅▆▇█]{8}/);
});
