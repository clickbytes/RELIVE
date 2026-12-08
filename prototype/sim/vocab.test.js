// node --test prototype/sim/vocab.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('./vocab.js');

test('three states and a known source for each data origin', () => {
  assert.deepEqual(V.STATES, ['OK', '!!', '--']);
  for (const s of ['FW', 'SPD', 'SMART', 'SENSOR', 'LOG', 'NONE']) assert.ok(V.SOURCES[s], s);
});

test('numbers are grouped with a space and rounded', () => {
  assert.equal(V.fmt(8420), '8 420');
  assert.equal(V.fmt(1234567.4), '1 234 567');
  assert.equal(V.fmt(12), '12');
});

test('personal keys are found at any depth, harmless ones are not', () => {
  assert.deepEqual(V.forbiddenKeys({ a: { gpsLatitude: 1, intake: 31 } }), []);
  assert.deepEqual(V.forbiddenKeys({ a: { serial: 'x' }, user_name: 'y', list: [{ MAC: 1 }] }), ['a.serial', 'user_name', 'list.0.MAC']);
});

test('the same seed gives the same sequence, another seed another one', () => {
  const a = V.rng(7), b = V.rng(7), c = V.rng(8);
  const xs = [a(), a(), a()], ys = [b(), b(), b()], zs = [c(), c(), c()];
  assert.deepEqual(xs, ys);
  assert.notDeepEqual(xs, zs);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});
