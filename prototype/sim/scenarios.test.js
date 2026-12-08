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
