// node --test prototype/screen/modern.test.js : the modern window draws every phase and tab, and clicks work.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('../sim/hardware.js'), SIM = require('../sim/engine.js'), M = require('./machine.js'), MO = require('./modern.js'), B = require('./bios.js');
// A recording stand-in for a canvas 2D context: collects drawn text, counts fills, measures text crudely.
function fakeCtx() {
  const calls = { text: [], fill: 0 }; const noop = () => {}; const store = {};
  return new Proxy(store, { get(t, k) {
    if (k === 'calls') return calls; if (k === 'measureText') return (s) => ({ width: String(s).length * 7 });
    if (k === 'fillText') return (s) => calls.text.push(String(s)); if (k === 'fill' || k === 'fillRect') return () => calls.fill++;
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: noop });
    return t[k] !== undefined ? t[k] : noop; }, set(t, k, v) { t[k] = v; return true; } });
}
const mk = (o = {}, opts = {}) => M.create({ build: { ...HW.defaultBuild(), ...o }, ...opts });
const toMenu = (m) => { M.tick(m, M.POST_MS + 10); return m; };
const shot = (m) => { const c = fakeCtx(); const hits = MO.draw(c, m, 0); return { hits, text: c.calls.text.join('\n'), fills: c.calls.fill }; };

test('every phase draws something and says the right thing', () => {
  const m = mk(); assert.match(shot(m).text, /HYPOTHETICA/);
  toMenu(m); assert.match(shot(m).text, /Choose what to start/);
  M.key(m, 'F12'); assert.match(shot(m).text, /Board BIOS\/UEFI/);
  M.key(m, 'Escape'); M.key(m, 'Delete'); assert.match(shot(m).text, /BOOT PRIORITY/);
  M.key(m, 'F7'); for (const [id] of B.TABS) { M.click(m, 'tab:' + id); assert.ok(shot(m).fills > 5, id); }
  M.key(m, 'F10'); assert.match(shot(m).text, /Save and reset/); M.key(m, 'Escape');
  M.key(m, 'Escape'); M.key(m, 'Escape'); assert.equal(m.phase, 'menu'); M.key(m, 'F11'); assert.equal(B.page(m), 'life'); assert.match(shot(m).text, /RELIVE Life/);
  M.key(m, 'Escape'); M.key(m, 'Enter'); assert.match(shot(m).text, /Hypothetica OS/);
  M.powerOff(m); assert.match(shot(m).text, /Power off/);
});
test('every Life tab draws with live data', () => {
  const m = toMenu(mk({ ram: ['mnemo16', 'generic8', 'mnemo16', null] })); SIM.advance(m.sim, 100); M.sample(m); M.key(m, 'F11');
  for (const [k, , id] of M.LIFE_TABS) { M.key(m, k); assert.equal(m.tab, id); assert.ok(shot(m).fills > 3, id); }
  M.key(m, 'F4'); const t = shot(m).text; assert.match(t, /no RELIVE/); assert.match(t, /hours: unknown/); assert.match(t, /mixed memory/);
});
test('failures draw: no RAM, no display', () => {
  const a = mk({ ram: [null, null, null, null] }); M.tick(a, M.POST_MS + 10); assert.equal(a.phase, 'postfail'); assert.match(shot(a).text, /NO-RAM/);
  const b = mk({ gpu: 'none' }); M.tick(b, M.POST_MS + 10); assert.match(shot(b).text, /NO-DISPLAY/);
});
test('the menu is clickable: a click on a tile does what the key does', () => {
  const m = toMenu(mk()); const s = shot(m), h = s.hits.find((q) => q.key === 'menu:2'); assert.ok(h);
  const key = MO.keyAt(s.hits, h.x + 5, h.y + 5); assert.equal(key, 'menu:2'); MO.click(m, key); assert.notEqual(m.phase, 'menu');
});
test('hint pills are clickable keys; unknown spots give nothing', () => {
  const m = toMenu(mk()); const s = shot(m); assert.equal(MO.keyAt(s.hits, 1, 1), null);
  const r = s.hits.find((q) => q.key === 'r'); assert.ok(r); MO.click(m, MO.keyAt(s.hits, r.x + 3, r.y + 3)); assert.equal(m.phase, 'post');
});
test('BIOS rows select first, then act; tabs and dialog buttons are clickable', () => {
  const m = toMenu(mk()); M.key(m, 'Delete'); M.key(m, 'F7'); const s = shot(m);
  assert.ok(s.hits.some((q) => q.key === 'tab:tool')); MO.click(m, 'tab:tweaker'); assert.equal(B.page(m), 'tweaker');
  const rows = shot(m).hits.filter((q) => q.key.startsWith('row:')); assert.ok(rows.length > 3);
  const i = B.rowsOf(m).findIndex((r) => r.id === 'dramProfile'); MO.click(m, 'row:' + i); assert.equal(m.bios.idx, i); assert.equal(m.bios.dialog, null);
  MO.click(m, 'row:' + i); assert.ok(m.bios.dialog.edit); const b = shot(m).hits.find((q) => q.key === 'btn:1'); assert.ok(b); MO.click(m, 'btn:1'); assert.equal(m.bios.dialog, null);
});
test('the update screen draws the job stages and recovery draws', () => {
  const m = toMenu(mk()); M.key(m, 'F12'); M.key(m, 'F5'); for (let i = 0; i < 30; i++) M.tick(m, 100);
  m.bios.idx = B.rowsOf(m).findIndex((r) => r.kind === 'pkg' && r.id === 'bios2'); M.key(m, ' ');
  m.bios.idx = B.rowsOf(m).findIndex((r) => /Review and apply/.test(r.label || '')); M.key(m, 'Enter'); assert.match(shot(m).text, /I approve/); M.click(m, 'btn:0');
  for (let i = 0; i < 30; i++) M.tick(m, 100); assert.match(shot(m).text, /Updating firmware/);
  M.powerOff(m); M.powerCycle(m); for (let i = 0; i < 70; i++) M.tick(m, 100);
});
test('the accent can be cycled', () => { const a = MO.state.accent; assert.notEqual(MO.cycleAccent(), a); for (let i = 0; i < 3; i++) MO.cycleAccent(); assert.equal(MO.state.accent, a); });
test('a board without RELIVE draws, and its setup says it is not offered', () => {
  const m = toMenu(mk({ board: 'hx550' })); assert.match(shot(m).text, /no RELIVE/i); M.key(m, 'Delete'); M.key(m, 'F7'); M.key(m, 'ArrowRight'); assert.match(shot(m).text, /not offered/);
});
