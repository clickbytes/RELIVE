// node --test prototype/sim/scenarios.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('./vocab.js'), HW = require('./hardware.js'), E = require('./engine.js'), P = require('./probes.js'), SC = require('./scenarios.js');

test('every scenario has a valid build, a description and a sorted schedule', () => {
  const ids = new Set();
  for (const s of SC.SCENARIOS) {
    assert.ok(!ids.has(s.id)); ids.add(s.id);
    assert.deepEqual(HW.buildErrors(s.build), [], s.id);
    assert.ok(s.name && s.blurb && s.watch, s.id);
    const ts = s.schedule.map((e) => e.t); assert.deepEqual(ts, [...ts].sort((a, b) => a - b), s.id + ' schedule order');
    assert.deepEqual(V.forbiddenKeys(s), [], s.id);
  }
});

test('every scenario runs to the end of its schedule without error and stays consistent', () => {
  for (const s of SC.SCENARIOS) {
    const sim = E.init(s.build, s.opts); sim.schedule = s.schedule.slice();
    const end = (s.schedule.length ? s.schedule[s.schedule.length - 1].t : 0) + 24 * 3;
    E.advance(sim, end);
    assert.equal(sim.fired, s.schedule.length, s.id);
    const g = sim.parts.gpu; // a power loss adds 6 h of unsaved counters as missing, without extra power-on hours
    assert.ok(Math.abs(g.low + g.mid + g.high + g.missing - g.hours - 6 * sim.parts.board.hardShutdowns) < 1e-6, s.id + ' hours add up');
    for (const r of P.evaluate(sim)) assert.ok(V.STATES.includes(r.state), s.id + ' ' + r.label);
  }
});

test('S1: the old module is unknown and POST names the slowest speed', () => {
  const s = SC.byId('S1'), sim = E.init(s.build, s.opts);
  assert.equal(P.evaluate(sim).find((r) => r.label === 'ram B1').state, '--');
  assert.equal(HW.post(s.build).memorySpeed, 2666);
});

// ---- what each scenario is meant to show
const E2 = require('./engine.js');
const run = (id, days, mutate) => {
  const sc = SC.byId(id), sim = E2.init(sc.build, sc.opts); sim.schedule = sc.schedule.slice();
  if (mutate) mutate(sim);
  E2.advance(sim, days * 24); return sim;
};
const row = (sim, label) => P.evaluate(sim).find((r) => r.label === label);

test('there are eleven scenarios, S1 to S11', () => {
  assert.deepEqual(SC.SCENARIOS.map((s) => s.id), ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11'].slice(0, SC.SCENARIOS.length));
  assert.equal(SC.SCENARIOS.length, 11);
});

test('S2: the warnings come from the data as it arrives', () => {
  const sim = run('S2', 0.01);
  assert.equal(row(sim, 'load profile').state, '!!');
  assert.equal(row(sim, 'fan hours').state, 'OK');           // drift 3.8% is below the line at the start
  E2.advance(sim, 24 * 10);
  assert.equal(row(sim, 'vram temperature').state, '!!');
  assert.equal(row(sim, 'fan hours').state, '!!');
  assert.equal(row(sim, 'workload purpose').state, '--');
});

test('S3: a change made in Setup is flagged with its dates and hours', () => {
  const sim = run('S3', 0, (s) => { E2.apply(s, { type: 'set', key: 'mult', value: 53 }); });
  E2.advance(sim, 24 * 6);
  const r = row(sim, 'cpu multiplier'); assert.equal(r.state, '!!'); assert.match(r.result, /49× → 53× since 2026-01-01, 14\d h/);
});

test('S4: a heat wave on an overclocked processor ends in emergency shutdowns', () => {
  const sim = run('S4', 10);
  assert.ok(sim.parts.cpu.shutdowns > 0); assert.equal(row(sim, 'thermal shutdowns').state, '!!');
  assert.equal(row(sim, 'cpu power limit').state, '!!');
});

test('S5: power loss is a counted hard shutdown, with missing hours, and the computer powers on again', () => {
  const sim = run('S5', 1); assert.equal(sim.powered, true);
  E2.advance(sim, 24 * 1.5); assert.equal(sim.parts.board.hardShutdowns, 1); assert.equal(sim.parts.gpu.missing, 6);
  assert.equal(sim.powered, true);
  const m = require('../screen/machine.js').create({ build: SC.byId('S5').build, ...SC.byId('S5').opts, schedule: SC.byId('S5').schedule });
  m.sim.t = 24 * 2 - 1; E2.advance(m.sim, 2);
  require('../screen/machine.js').tick(m, 10); assert.equal(m.phase, 'off');
  E2.advance(m.sim, 5); require('../screen/machine.js').tick(m, 10); assert.equal(m.phase, 'post');
});

test('S6: the reset is recorded and cannot be hidden', () => {
  const sim = run('S6', 3);
  assert.equal(sim.resets.length, 1); assert.equal(sim.owners, 3);
  assert.ok(sim.parts.gpu.hours < 80); assert.ok(sim.journal.some((j) => /counters reset/.test(j.text)));
  assert.equal(row(sim, 'counter resets'), undefined); // the gpu list has no such line; the verify screen shows it
});

test('S7: a repair clears the flag honestly and is dated', () => {
  const sim = run('S7', 0.01); assert.equal(row(sim, 'fan hours').state, '!!');
  E2.advance(sim, 24 * 4); assert.equal(row(sim, 'fan hours').state, 'OK'); assert.equal(sim.repairs.length, 1);
  assert.equal(sim.repairs[0].date, '2026-01-04');
});

test('S8: a failed sensor is unknown, not 0 °C, and coverage drops then stays honest', () => {
  const sim = run('S8', 5);
  const r = row(sim, 'vram temperature'); assert.equal(r.state, '--'); assert.match(r.result, /unknown, not 0/);
  assert.ok(P.summary(sim).timeCoverage < 1);
  E2.advance(sim, 24 * 6); assert.notEqual(row(sim, 'vram temperature').state, '--');
  assert.ok(sim.parts.gpu.missing > 100);
});

test('S9: firmware-sourced data has a named gap while the card keeps counting', () => {
  const sim = run('S9', 5);
  assert.equal(row(sim, 'gpu power limit').state, '--'); assert.match(row(sim, 'gpu power limit').result, /without RELIVE/);
  assert.equal(sim.parts.gpu.hours, 500 + 24 * 5);
  E2.advance(sim, 24 * 9); assert.equal(row(sim, 'gpu power limit').state, 'OK');
});

test('S10: an ordinary computer has nothing worth a look', () => {
  const sim = run('S10', 6); assert.equal(P.summary(sim).flags, 0);
});

test('S11: the update fails with power loss, keeps the active BIOS, then succeeds on the second try', () => {
  const MA = require('../screen/machine.js'), sc = SC.byId('S11');
  const m = MA.create({ build: sc.build, ...sc.opts, schedule: sc.schedule });
  const toStaged = () => { MA.tick(m, MA.POST_MS + 10); MA.key(m, 'F12'); for (let i = 0; i < 20 && m.model.phase !== 'staged'; i++) MA.key(m, 'Enter'); };
  toStaged(); MA.key(m, 'P'); MA.key(m, 'Enter'); MA.key(m, 'Enter');
  assert.equal(m.phase, 'os'); assert.equal(m.sim.parts.board.version, 1);
  MA.key(m, 'r'); toStaged(); MA.key(m, 'Enter'); MA.key(m, 'Enter');
  assert.equal(m.sim.parts.board.version, 2); assert.equal(m.sim.parts.board.biosUpdates, 1);
});

test('every scenario starts a machine that reaches the boot menu', () => {
  const MA = require('../screen/machine.js');
  for (const sc of SC.SCENARIOS) {
    const m = MA.create({ build: sc.build, ...sc.opts, schedule: sc.schedule }); MA.tick(m, MA.POST_MS + 10);
    assert.equal(m.phase, 'menu', sc.id);
  }
});
