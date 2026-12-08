// Tests for the 640x480 probe model: node --test prototype/640x480/probes.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('./probes.js');

test('every row has a known source and state', () => {
  for (const d of M.DEVICES) {
    for (const r of M.evaluate(d)) {
      assert.ok(M.SOURCES[r.source], `${d.id} ${r.label} source ${r.source}`);
      assert.ok(M.STATES.includes(r.state), `${d.id} ${r.label} state ${r.state}`);
      assert.equal(typeof r.result, 'string');
    }
  }
});

test('workload purpose (mining, AI, rendering) is never claimed', () => {
  for (const d of M.DEVICES) {
    for (const r of M.evaluate(d).filter((x) => x.label === 'workload purpose')) {
      assert.equal(r.state, '--');
      assert.equal(r.source, 'NONE');
    }
  }
  const rows = M.DEVICES.flatMap((d) => M.evaluate(d));
  assert.ok(!rows.some((r) => /\bmined\b|\bmining: yes\b/i.test(r.result)));
});

test('a probe without data is unknown, never guessed', () => {
  const d = { id: 't', powerOnHours: 10, missingHours: 0,
    probes: [{ label: 'x', source: 'SENSOR', kind: 'thermal', data: null }] };
  assert.deepEqual(M.evaluate(d)[0], { label: 'x', source: 'SENSOR', result: 'unknown, not measured', state: '--' });
});

test('load hours plus missing hours must equal power-on hours', () => {
  const d = { id: 'bad', powerOnHours: 100, missingHours: 0,
    probes: [{ label: 'load', source: 'SENSOR', kind: 'load', data: { low: 50, mid: 20, high: 20, missing: 0 } }] };
  assert.throws(() => M.evaluate(d), /load hours/);
});

test('changed settings are flagged, stock settings are not', () => {
  const row = (data) => M.evaluate({ id: 's', probes: [{ label: 's', source: 'FW', kind: 'setting', data }] })[0];
  assert.equal(row({ stock: 49, actual: 49, unit: '×' }).state, 'OK');
  assert.equal(row({ stock: 49, actual: 52, unit: '×' }).state, '!!');
});

test('the three demo devices tell a well-kept card, a 24/7 card and an overclock apart', () => {
  const [kept, busy, oc] = M.DEVICES.map((d) => M.summary(d));
  assert.equal(kept.flags, 0);
  assert.ok(busy.flags >= 3);
  assert.ok(oc.flags >= 5);
  assert.equal(M.summary(M.DEVICES[0]).coverage, 2340 / 2400);
});

test('no record carries personal fields (location, user, serial, network identity)', () => {
  assert.deepEqual(M.forbiddenKeys({ a: { serial: 'x' }, user_name: 'y' }), ['a.serial', 'user_name']);
  assert.deepEqual(M.forbiddenKeys(M.DEVICES), []);
  assert.deepEqual(M.forbiddenKeys(M.MACHINE), []);
});
