// node --test prototype/sim/sim.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('./vocab.js'), HW = require('./hardware.js'), E = require('./engine.js'), P = require('./probes.js');

const build = (o = {}) => ({ ...HW.defaultBuild(), ...o });
const sim = (o, opts) => E.init(build(o), opts);

test('the default build assembles and passes POST with RELIVE parts', () => {
  const p = HW.post(HW.defaultBuild());
  assert.equal(p.ok, true);
  assert.equal(p.memoryMB, 32768);
  assert.equal(p.memorySpeed, 4000);
  assert.ok(p.reliveParts.includes('board') && p.reliveParts.includes('gpu'));
});

test('a DDR4 module does not fit a DDR5 board, and the reason is given', () => {
  const e = HW.buildErrors(build({ board: 'hx790', cpu: 'x9_2300k' }));
  assert.equal(e[0].code, 'ram-type');
  assert.match(e[0].msg, /DDR4 module in a DDR5 board/);
  assert.throws(() => sim({ board: 'hx790', cpu: 'x9_2300k' }), /invalid build/);
});

test('a processor must fit the socket', () => {
  assert.equal(HW.buildErrors(build({ cpu: 'x9_2300k' }))[0].code, 'socket');
});

test('no memory means no POST, with a beep code', () => {
  const p = HW.post(build({ ram: [null, null, null, null] }));
  assert.equal(p.ok, false); assert.equal(p.code, 'NO-RAM'); assert.ok(p.beep);
});

test('no graphics card and a processor without graphics means no display', () => {
  assert.equal(HW.post(build({ gpu: 'none' })).code, 'NO-DISPLAY');
  assert.equal(HW.post(build({ gpu: 'none', cpu: 'x6_1240' })).ok, true);
});

test('mixed memory runs at the slowest module and POST says so', () => {
  const p = HW.post(build({ ram: ['mnemo16', 'generic8', null, null] }));
  assert.equal(p.ok, true); assert.equal(p.memorySpeed, 2666);
  assert.ok(p.warnings.some((w) => /mixed memory/.test(w)));
});

test('a locked processor offers no overclocking, a board without RELIVE offers no logging', () => {
  assert.equal(HW.setupOptions(build({ cpu: 'x6_1240' })).overclock, false);
  assert.equal(HW.setupOptions(build({ board: 'hx550' })).relive, false);
  const s = sim({ cpu: 'x6_1240' });
  assert.throws(() => E.apply(s, { type: 'set', key: 'mult', value: 50 }), /locked/);
  assert.throws(() => E.apply(sim({ board: 'hx550' }), { type: 'set', key: 'power', value: 200 }), /no RELIVE/);
});

test('the same seed and events give the same run; the state is not shared', () => {
  const run = (seed) => { const s = sim({}, { seed, ambient: 38, profile: 'sustained' });
    E.apply(s, { type: 'set', key: 'power', value: 241 }); E.apply(s, { type: 'set', key: 'mult', value: 54 });
    E.advance(s, 24 * 30); return s.parts.cpu.shutdowns + ':' + s.parts.cpu.hot; };
  assert.equal(run(5), run(5));
  const a = sim({}, { seed: 3 }), b = E.clone(a);
  E.advance(a, 10); assert.equal(b.t, 0);
});

test('hours in the load bands plus missing hours equal the power-on hours', () => {
  const s = sim({}, { profile: 'gaming' });
  E.advance(s, 500); E.apply(s, { type: 'sensorFail', part: 'gpu' }); E.advance(s, 100); E.apply(s, { type: 'powerLoss' });
  const g = s.parts.gpu;
  assert.ok(Math.abs(g.low + g.mid + g.high + g.missing - 6 - g.hours) < 1e-6);
});

test('powered-off time passes on the calendar but adds no hours', () => {
  const s = sim({}); E.advance(s, 100); E.apply(s, { type: 'power', on: false }); E.advance(s, 50);
  assert.equal(s.t, 150); assert.equal(s.parts.gpu.hours, 100); assert.equal(s.parts.cpu.hours, 100);
});

test('every setting change and event is in the journal', () => {
  const s = sim({}); const n = s.journal.length;
  E.apply(s, { type: 'set', key: 'mult', value: 52 });
  E.apply(s, { type: 'repair', what: 'fan' });
  E.apply(s, { type: 'resetCounters' });
  E.apply(s, { type: 'sell' });
  E.apply(s, { type: 'biosUpdate' });
  assert.equal(s.journal.length, n + 5);
  assert.match(s.journal.find((j) => /cpu multiplier/.test(j.text)).text, /49× → 52×/);
});

test('a counter reset cannot be hidden', () => {
  const s = sim({}, { preset: { gpu: { hours: 5000, high: 4000, low: 1000 } } });
  E.apply(s, { type: 'resetCounters' });
  assert.equal(s.parts.gpu.hours, 0);
  assert.equal(s.resets.length, 1);
  assert.ok(s.journal.some((j) => /reset/.test(j.text)));
});

test('a RELIVE-less module is unknown, never a value; coverage drops', () => {
  const full = P.summary(sim({}));
  const mixed = P.summary(sim({ ram: ['mnemo16', 'mnemo16', 'generic8', null] }));
  const row = mixed.rows.find((r) => r.label === 'ram B1');
  assert.equal(row.state, '--'); assert.match(row.result, /no RELIVE/);
  assert.ok(mixed.coverage < full.coverage || mixed.total > full.total);
  assert.equal(P.evaluate(sim({})).find((r) => r.label === 'ram B1').skip, true);
});

test('a board without RELIVE hides processor settings and the log', () => {
  const rows = P.evaluate(sim({ board: 'hx550' }));
  assert.equal(rows.find((r) => r.part === 'CPU').state, '--');
  assert.equal(rows.find((r) => r.part === 'BOARD').state, '--');
});

test('the warning appears from the data: a hot room and sustained load', () => {
  const s = sim({}, { ambient: 31, profile: 'sustained' });
  assert.equal(P.evaluate(s).find((r) => r.label === 'vram temperature').state, 'OK');
  E.advance(s, 24 * 30);
  assert.equal(P.evaluate(s).find((r) => r.label === 'vram temperature').state, '!!');
  assert.equal(P.evaluate(s).find((r) => r.label === 'load profile').state, '!!');
  assert.ok(s.parts.gpu.runs + (s.parts.gpu.curRunH >= E.SUSTAINED_RUN_HOURS ? 1 : 0) >= 1);
});

test('a failed sensor shows unknown, not 0 °C; the hours become missing', () => {
  const s = sim({}); E.advance(s, 100); E.apply(s, { type: 'sensorFail', part: 'gpu' }); E.advance(s, 40);
  const r = P.evaluate(s).find((x) => x.label === 'vram temperature');
  assert.equal(r.state, '--'); assert.match(r.result, /unknown, not 0/);
  assert.equal(s.parts.gpu.missing, 40);
});

test('a card in a computer without RELIVE leaves a gap in firmware data only', () => {
  const s = sim({}); E.apply(s, { type: 'gpuAway', away: true }); E.advance(s, 48);
  const rows = P.evaluate(s);
  assert.equal(rows.find((r) => r.label === 'gpu power limit').state, '--');
  assert.equal(rows.find((r) => r.label === 'power-on hours' && r.part === 'GPU').state, 'OK');
});

test('overclocking in a hot room is flagged and can end in thermal shutdowns', () => {
  const s = sim({}, { seed: 2, ambient: 38, profile: 'sustained' });
  E.apply(s, { type: 'set', key: 'mult', value: 54 }); E.apply(s, { type: 'set', key: 'vcore', value: 1.45 }); E.apply(s, { type: 'set', key: 'power', value: 241 });
  E.advance(s, 24 * 14);
  const rows = P.evaluate(s);
  assert.equal(rows.find((r) => r.label === 'cpu multiplier').state, '!!');
  assert.ok(s.parts.cpu.shutdowns > 0);
  assert.equal(rows.find((r) => r.label === 'thermal shutdowns').state, '!!');
});

test('a repair clears the fan drift and is recorded', () => {
  const s = sim({}, { profile: 'sustained' }); E.advance(s, 24 * 400);
  assert.ok(s.parts.gpu.fanDrift > 4);
  E.apply(s, { type: 'repair', what: 'fan' });
  assert.equal(s.parts.gpu.fanDrift, 0); assert.equal(s.repairs.length, 1);
});

test('the purpose of a workload is never claimed, in any build', () => {
  for (const o of [{}, { gpu: 'nx3050' }, { board: 'hx550' }]) {
    const rows = P.evaluate(sim(o)).filter((r) => r.label === 'workload purpose');
    for (const r of rows) assert.equal(r.state, '--');
  }
  assert.ok(!P.evaluate(sim({}, { profile: 'sustained' })).some((r) => /mining|mined/i.test(r.result)));
});

test('scheduled events fire at their time and in order', () => {
  const s = sim({}); s.schedule = [{ t: 10, ev: { type: 'ambient', c: 35 } }, { t: 30, ev: { type: 'workload', profile: 'gaming' } }];
  const seen = []; E.advance(s, 40, (e) => seen.push(e.t + ':' + e.ev.type));
  assert.deepEqual(seen, ['10:ambient', '30:workload']); assert.equal(s.profile, 'gaming'); assert.equal(s.ambient, 35);
});

test('swapping memory re-checks the build and rejects a wrong type', () => {
  const s = sim({}); assert.throws(() => E.apply(s, { type: 'swapRam', slot: 2, id: 'mnemo5_16' }), /DDR5 module/);
  assert.equal(s.build.ram[2], null);
  E.apply(s, { type: 'swapRam', slot: 2, id: 'generic8' }); assert.ok(s.parts.ram[2]);
});

test('no record carries personal fields', () => {
  const s = sim({}, { profile: 'gaming' }); E.advance(s, 200);
  assert.deepEqual(V.forbiddenKeys(HW.CATALOG), []);
  assert.deepEqual(V.forbiddenKeys(E.clone(s)), []);
  assert.deepEqual(V.forbiddenKeys(P.evaluate(s)), []);
});

test('unknown events and workloads are refused', () => {
  assert.throws(() => E.apply(sim({}), { type: 'mine' }), /unknown event/);
  assert.throws(() => E.apply(sim({}), { type: 'workload', profile: 'mining' }), /unknown workload/);
});
