// RELIVE prototype: an update as a job in time. Each item of a plan goes through
//   download (or read from disk) → verify → write the candidate → switch to it → [restart, POST] → self-test
// and the outcome of a power loss depends on the stage it hits: before the switch nothing was changed
// (B-04), during or after the switch the previous image must be restored by independent recovery (B-05).
// A failed self-test rolls back (B-06); an update queued by the OS refuses the plan (B-07).
// A model: nothing is written anywhere, versions and timings are invented.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const SIM = need('RELIVE_SIM', './engine.js'), F = need('RELIVE_FW', './firmware.js'), NET = need('RELIVE_NET', './net.js');

  // Real milliseconds of each stage in the window.
  const MS = { verify: 700, copyBoard: 6000, copyDevice: 2500, switch: 1400, selftestBoard: 2200, selftestDevice: 1600, readMBs: 40 };
  const LABEL = { download: 'Downloading', read: 'Reading from the disk', verify: 'Verifying signature and hash', copy: 'Writing the candidate beside the active image',
    switch: 'Switching to the new image', restart: 'Restarting into the new firmware', selftest: 'Self-test of the new firmware' };

  function stagesOf(item) {
    const st = [item.source === 'local' ? 'read' : 'download', 'verify', 'copy', 'switch'];
    if (item.target === 'board') st.push('restart');
    st.push('selftest');
    return st;
  }
  function msOf(s, item, stage) {
    const mb = F.sizeOf(item.pkg);
    return ({ download: (mb / NET.ensure(s).speedMBs) * 1000, read: (mb / MS.readMBs) * 1000, verify: MS.verify, copy: item.target === 'board' ? MS.copyBoard : MS.copyDevice,
      switch: MS.switch, restart: 1, selftest: item.target === 'board' ? MS.selftestBoard : MS.selftestDevice })[stage];
  }

  // Start a plan. picks: [{ id, source }]. Returns { job } or { refused }.
  function create(s, picks, o) {
    const fw = F.ensure(s), opt = Object.assign({ consent: false }, o);
    if (fw.pendingOs) { fw.pendingOs = false; SIM.log(s, 'firmware: a capsule queued by the operating system was waiting; the plan was dropped, one writer at a time (B-07)'); return { refused: 'The operating system has a firmware update queued (B-07). Only one writer may act: this plan was dropped and nothing was changed. Check again and plan again.' }; }
    if (!opt.consent) return { refused: "The owner has not approved this plan. Nothing was changed." };
    const pl = F.plan(s, picks.map((p) => p.id));
    if (!pl.ok) return { refused: 'The plan is not valid: ' + pl.problems.join('; ') };
    const src = Object.fromEntries(picks.map((p) => [p.id, p.source]));
    const bad = pl.order.map((p) => [p, F.verify(s, p, src[p.id])]).filter(([, v]) => !v.ok);
    if (bad.length) return { refused: bad.map(([p, v]) => `${p.name}: ${v.why.join('; ')}`).join(' · ') };
    const items = pl.order.map((p) => ({ id: p.id, pkg: p, target: p.target, source: src[p.id], from: F.verOf(s, p.target), stage: 'wait', outcome: null, why: '' }));
    items.forEach((it) => { it.stages = stagesOf(it); });
    SIM.log(s, `firmware: plan approved by the owner: ${items.map((i) => i.pkg.name).join(', ')}`);
    return { job: { items, i: 0, si: 0, t: 0, done: false, awaitPost: false, needsRecovery: false, warnings: pl.warnings } };
  }

  const cur = (job) => job.items[job.i];
  const stageOf = (job) => (job.done || !cur(job) ? null : cur(job).stages[job.si]);
  function progress(job, s) { const it = cur(job); if (!it || job.done) return 1; return Math.min(1, job.t / Math.max(1, msOf(s, it, stageOf(job)))); }

  // Advance by dtMs. Returns null, 'restart' (the machine must POST into the new firmware),
  // 'powerLoss' (a rehearsed power failure, from fw.inject) or 'done'.
  function advance(job, s, dtMs) {
    const fw = F.ensure(s);
    while (!job.done && !job.awaitPost && !job.needsRecovery && dtMs > 0) {
      const it = cur(job), stage = it.stages[job.si]; it.stage = stage;
      if (fw.inject && job.i === 0 && fw.inject.stage === stage && job.t >= msOf(s, it, stage) / 2) { fw.inject = null; return 'powerLoss'; }
      const need = msOf(s, it, stage) - job.t;
      if (dtMs < need) { job.t += dtMs; return null; }
      dtMs -= need; job.t = 0;
      if (stage === 'switch' && it.target === 'board') { job.si++; job.awaitPost = true; it.stage = 'restart'; SIM.log(s, `firmware ${it.target}: switched to ${it.pkg.name}; restarting`); return 'restart'; }
      if (stage === 'selftest') { finishItem(job, s, it); if (job.done) return 'done'; if (it.outcome === 'rolled back' && it.target === 'board') return 'restart'; continue; }
      job.si++;
    }
    return job.done ? 'done' : null;
  }

  // The machine finished POST after a 'restart': the new firmware runs, its self-test follows.
  function resume(job) { job.awaitPost = false; job.t = 0; return job; }

  function finishItem(job, s, it) {
    const fw = F.ensure(s);
    if (it.pkg.selfTestFails) {
      if (it.target === 'board') SIM.apply(s, { type: 'biosRecovery' });
      close(job, s, it, 'rolled back', `the new image started but its self-test failed: the previous image v${it.from} was restored (B-06)`);
      return stop(job, s);
    }
    if (it.target === 'board') { SIM.apply(s, { type: 'biosUpdate' }); s.parts.board.version = it.pkg.ver; } else fw.devs[it.target].ver = it.pkg.ver;
    close(job, s, it, 'applied', `v${it.from == null ? '?' : it.from} → v${it.pkg.ver}`);
    job.i++; job.si = 0; job.t = 0;
    if (job.i >= job.items.length) job.done = true;
  }
  function close(job, s, it, outcome, why) {
    it.outcome = outcome; it.why = why; it.stage = 'end';
    F.ensure(s).history.push({ t: s.t, id: it.id, target: it.target, outcome, from: it.from, to: F.verOf(s, it.target), source: it.source });
    SIM.log(s, `firmware ${it.target}: ${it.pkg.name} ${outcome}`);
  }
  function stop(job, s) {
    job.items.forEach((x) => { if (!x.outcome) { x.outcome = 'not reached'; x.why = 'an earlier item did not finish'; x.stage = 'end'; } });
    job.done = true;
  }

  // The power failed during the job. What happened depends on the stage.
  function interrupt(job, s) {
    if (job.done) return job;
    const it = cur(job), stage = it.stages[job.si];
    if (['download', 'read', 'verify'].includes(stage)) { close(job, s, it, 'interrupted', `power lost while ${LABEL[stage].toLowerCase()}: nothing was written, v${it.from} is untouched`); return stop(job, s), job; }
    if (stage === 'copy') { close(job, s, it, 'interrupted', `power lost while the candidate was written beside the active image. The active image v${it.from} was never touched (B-04). Safe to retry.`); return stop(job, s), job; }
    if (it.target === 'board') { job.needsRecovery = true; job.awaitPost = false; SIM.log(s, `firmware board: power lost while ${LABEL[stage].toLowerCase()}: the new image is not confirmed`); return job; }
    close(job, s, it, 'recovered', `power lost while ${LABEL[stage].toLowerCase()}: the device went back to its previous image v${it.from} at the next start (B-05)`);
    return stop(job, s), job;
  }

  // At the next power-on after an interrupted board switch: independent recovery, or service.
  function recover(job, s) {
    const fw = F.ensure(s), it = cur(job);
    job.needsRecovery = false;
    if (fw.noRecovery) { close(job, s, it, 'service', 'power lost while switching images and this board has no working independent recovery: service required'); stop(job, s); return 'service'; }
    SIM.apply(s, { type: 'biosRecovery' }); s.parts.board.version = it.from;
    close(job, s, it, 'recovered', `power lost while switching images: independent recovery restored v${it.from} (B-05)`); stop(job, s); return 'recovered';
  }

  // Run a job to its end at once, answering restarts immediately (tests).
  function runAll(job, s, o) {
    const opt = Object.assign({ lossAt: null }, o); let guard = 0;
    while (!job.done && guard++ < 10000) {
      if (job.needsRecovery) { recover(job, s); break; }
      if (opt.lossAt && stageOf(job) === opt.lossAt) { interrupt(job, s); opt.lossAt = null; continue; }
      const r = advance(job, s, 100);
      if (r === 'restart') { if (job.awaitPost) resume(job); }
      if (r === 'powerLoss') interrupt(job, s);
    }
    return job;
  }

  const api = { MS, LABEL, create, advance, resume, interrupt, recover, runAll, progress, stageOf, current: cur, msOf };
  if (isNode) module.exports = api; else root.RELIVE_FLASH = api;
})(typeof window !== 'undefined' ? window : globalThis);
