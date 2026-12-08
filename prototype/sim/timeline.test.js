// node --test prototype/sim/timeline.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const HW = require('./hardware.js'), E = require('./engine.js'), TL = require('./timeline.js'), EV = require('./evidence.js');

function runWith(seed) {
  const s = E.init(HW.defaultBuild(), { seed, profile: 'sustained', ambient: 33 });
  E.apply(s, { type: 'set', key: 'mult', value: 54 }); E.apply(s, { type: 'set', key: 'power', value: 241 });
  const tl = TL.create(s);
  for (let i = 0; i < 40; i++) { E.advance(s, 24); TL.record(tl, s); }
  return { s, tl };
}

test('a snapshot at least every 12 hours of recording, the first at the start', () => {
  const { s, tl } = runWith(3);
  assert.equal(tl.snaps[0].t, 0); assert.equal(TL.span(tl), s.t);
  assert.equal(tl.snaps.length, 41); // one per 24 h step here, since each step is longer than 12 h
});

test('going back and forward again gives exactly the same state (deterministic)', () => {
  const { s, tl } = runWith(3);
  const past = TL.at(tl, 500);
  assert.equal(past.t, 500);
  const again = TL.at(tl, s.t);
  assert.equal(JSON.stringify(E.clone(again)), JSON.stringify(E.clone(s)));
});

test('rewinding does not change the live state or the snapshots', () => {
  const { s, tl } = runWith(5), before = JSON.stringify(E.clone(s));
  const past = TL.at(tl, 100); E.advance(past, 1000);
  assert.equal(JSON.stringify(E.clone(s)), before);
  assert.equal(TL.at(tl, 100).t, 100);
});

test('forking from the past gives a different future when something different happens', () => {
  const { s, tl } = runWith(7);
  const a = TL.at(tl, 240), b = TL.at(tl, 240);
  E.apply(b, { type: 'ambient', c: 20 }); E.advance(a, 240); E.advance(b, 240);
  assert.ok(a.parts.cpu.hot > b.parts.cpu.hot);
  TL.truncate(tl, 240); assert.equal(TL.span(tl), 240);
  assert.ok(s.t > 240);
});

test('the snapshot count stays bounded', () => {
  const s = E.init(HW.defaultBuild(), { seed: 1 }); const tl = TL.create(s);
  for (let i = 0; i < 2000; i++) { E.advance(s, 12); TL.record(tl, s); }
  assert.ok(tl.snaps.length <= TL.MAX); assert.equal(tl.snaps[0].t, 0); assert.equal(TL.span(tl), s.t);
});

test('evidence labels: everything is model, nothing is physical', () => {
  for (const [area, labels] of Object.entries(EV.AREAS)) {
    assert.ok(labels.includes('model'), area); assert.ok(!labels.includes('physical'), area);
    labels.forEach((l) => assert.ok(EV.LABELS[l], l));
  }
});
