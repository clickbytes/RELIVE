// RELIVE prototype: firmware of every device, the read-only identity, packages and their checks,
// a plan across devices, and execution with the failure cases B-02..B-07. A model of the concept:
// nothing is flashed, nothing is read from the computer this runs on, all names are invented.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const HW = isNode ? require('./hardware.js') : root.RELIVE_HW;
  const SIM = isNode ? require('./engine.js') : root.RELIVE_SIM;
  const { CATALOG } = HW;

  // ---- devices
  // recovery: an independent way back exists. A card without it is shown read-only.
  function devicesOf(build) {
    const board = CATALOG.board[build.board], gpu = CATALOG.gpu[build.gpu];
    const d = [{ id: 'board', label: 'Board BIOS/UEFI', name: board.name, recovery: !!board.relive, relive: board.relive }];
    if (build.disk && build.disk[0]) d.push({ id: 'ssd', label: 'Drive (NVMe)', name: CATALOG.disk[build.disk[0]].name, recovery: true, relive: true });
    if (build.gpu !== 'none') d.push({ id: 'gpu', label: 'Graphics (VBIOS)', name: gpu.name, recovery: !!gpu.relive, relive: !!gpu.relive });
    d.push({ id: 'nic', label: 'Network adapter', name: 'Hypothetica NetLink 2.5G', recovery: true, relive: false, reports: false });
    return d;
  }

  function ensure(s) {
    if (s.fw) return s.fw;
    const devs = {}; devicesOf(s.build).forEach((d) => { devs[d.id] = { ver: d.id === 'board' ? s.parts.board.version : (d.id === 'nic' ? null : 1) }; });
    s.fw = { devs, history: [], network: false, trust: ['hypothetica'], revKnown: true, pendingOs: false, noRecovery: false,
      settings: { tpm: true, secureBoot: true, diskEncryption: true }, rev: 'B', floor: { board: 1, ssd: 1, gpu: 1, nic: 0 },
      // What exists where: package files on the local disk, and what each mirror offers.
      localFiles: ['bios2', 'ssd2', 'gpu2'], mirrors: { vendor: ['bios2', 'ssd2', 'gpu2'], community: ['bios2c', 'bios2h'], legacy: ['bios0'] },
      sources: { local: true, vendor: true, community: false, legacy: false }, catalog: null, checkedAt: null, sourceStatus: {}, inject: null };
    return s.fw;
  }
  const verOf = (s, id) => (id === 'board' ? s.parts.board.version : ensure(s).devs[id].ver);

  // ---- identity (read only; what a platform reports, what it cannot)
  function identity(s) {
    const fw = ensure(s), b = s.build, board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu];
    const pci = [['00:00.0', 'host bridge', 'Hypothetica ' + board.socket + ' root'], ['00:01.0', 'PCIe x16 slot', b.gpu === 'none' ? 'empty' : CATALOG.gpu[b.gpu].name],
      ['01:00.0', 'NVMe controller', b.disk[0] ? CATALOG.disk[b.disk[0]].name : 'empty'], ['02:00.0', 'Ethernet', 'Hypothetica NetLink 2.5G']];
    return {
      pci,
      smbios: [['Manufacturer', 'Hypothetica Systems'], ['Product', board.name], ['BIOS version', 'v' + s.parts.board.version + ' (' + board.firmware + ')'],
        ['Board revision', fw.revKnown ? fw.rev : null], ['Serial', null], ['Processor', cpu.name]],
      fmp: devicesOf(b).filter((d) => d.id !== 'nic').map((d) => ['FMP ' + d.id, 'version ' + verOf(s, d.id) + (d.recovery ? '' : ' (no recovery path)')]),
      esrt: [['pending capsules', fw.pendingOs ? '1 (queued by the operating system)' : '0']],
      boardRevisionKnown: fw.revKnown,
      note: fw.revKnown ? 'The exact board revision is reported by this platform.' : 'This platform does not report its exact board revision. A PCI identity alone does not establish it, so updates stay read-only.',
    };
  }

  // ---- packages (all invented). sources: where a copy can come from.
  const PACKAGES = {
    bios2: { id: 'bios2', target: 'board', name: 'HX-690 BIOS 2', ver: 2, rev: 'B', signer: 'hypothetica', sig: true, hash: true, sources: ['local', 'vendor', 'legacy'], needs: [], notes: 'Fixes memory training at 4000 MT/s.' },
    bios2a: { id: 'bios2a', target: 'board', name: 'HX-690 BIOS 2 for revision A', ver: 2, rev: 'A', signer: 'hypothetica', sig: true, hash: true, sources: ['local', 'vendor'], needs: [], notes: 'Built for another board revision.' },
    bios2x: { id: 'bios2x', target: 'board', name: 'HX-690 BIOS 2 (altered)', ver: 2, rev: 'B', signer: 'hypothetica', sig: false, hash: true, sources: ['local'], needs: [], notes: 'The signature does not verify.' },
    bios2h: { id: 'bios2h', target: 'board', name: 'HX-690 BIOS 2 (damaged copy)', ver: 2, rev: 'B', signer: 'hypothetica', sig: true, hash: false, sources: ['local', 'community'], needs: [], notes: 'The hash does not match the manifest.' },
    bios2r: { id: 'bios2r', target: 'board', name: 'HX-690 BIOS 2 (revoked key)', ver: 2, rev: 'B', signer: 'old-hypothetica', sig: true, hash: true, revoked: true, sources: ['local'], needs: [], notes: 'Signed with a key that was revoked.' },
    bios0: { id: 'bios0', target: 'board', name: 'HX-690 BIOS 0 (older)', ver: 0, rev: 'B', signer: 'hypothetica', sig: true, hash: true, sources: ['local', 'legacy'], needs: [], notes: 'An older release.' },
    bios2st: { id: 'bios2st', target: 'board', name: 'HX-690 BIOS 2 (faulty build)', ver: 2, rev: 'B', signer: 'hypothetica', sig: true, hash: true, sources: ['local'], needs: [], selfTestFails: true, notes: 'Boots, but fails its own self-test.' },
    bios2c: { id: 'bios2c', target: 'board', name: 'HX-690 BIOS 2 community build', ver: 2, rev: 'B', signer: 'community-lab', sig: true, hash: true, sources: ['community'], needs: [], notes: 'Built and signed by a community lab.' },
    ssd2: { id: 'ssd2', target: 'ssd', name: 'NV-2 firmware 1.2', ver: 2, rev: null, signer: 'hypothetica', sig: true, hash: true, sources: ['local', 'vendor'], needs: [], notes: 'Better wear levelling.' },
    gpu2: { id: 'gpu2', target: 'gpu', name: 'NX-7070 VBIOS 1.2', ver: 2, rev: null, signer: 'hypothetica', sig: true, hash: true, sources: ['local', 'vendor'], needs: ['board>=2'], notes: 'Needs BIOS 2 on the board first.' },
    gpuold: { id: 'gpuold', target: 'gpu', name: 'NX-3050 VBIOS 1.1', ver: 2, rev: null, signer: 'hypothetica', sig: true, hash: true, sources: ['local'], needs: [], notes: 'For an older card.' },
    nic2: { id: 'nic2', target: 'nic', name: 'NetLink 2.5G firmware 2', ver: 2, rev: null, signer: 'hypothetica', sig: true, hash: true, sources: ['vendor'], needs: ['pkg:ssdc'], notes: 'Wants the drive package first.' },
    ssdc: { id: 'ssdc', target: 'ssd', name: 'NV-2 firmware 1.3', ver: 3, rev: null, signer: 'hypothetica', sig: true, hash: true, sources: ['vendor'], needs: ['pkg:nic2'], notes: 'Wants the network package first.' },
  };
  const SIZE = { board: 32, ssd: 12, gpu: 2, nic: 1 }; // MB, for download and write times
  const sizeOf = (p) => SIZE[p.target] || 4;
  const available = (fw, id, source) => (source === 'local' ? fw.localFiles.includes(id) : (fw.mirrors[source] || []).includes(id));
  const SOURCES = { local: { label: 'Local file (this disk)', needsNet: false }, vendor: { label: 'Vendor mirror', needsNet: true }, community: { label: 'Community mirror', needsNet: true }, legacy: { label: 'Legacy archive', needsNet: true } };
  const FAILURES = { none: 'no failure', B04: 'B-04 power loss while copying the candidate', B05: 'B-05 power loss while switching to the new image', B06: 'B-06 self-test fails after activation' };

  // ---- verification: every reason is listed, never just the first.
  function verify(s, pkg, source) {
    const fw = ensure(s), why = [], dev = devicesOf(s.build).find((d) => d.id === pkg.target);
    if (!dev) why.push('this computer has no such device');
    else if (!dev.recovery) why.push('no independent recovery for this device: shown read-only, not updated');
    if (pkg.target === 'board' && !CATALOG.board[s.build.board].relive) why.push('this board has no RELIVE path');
    if (!SOURCES[source] || !available(fw, pkg.id, source)) why.push('this package is not available from that source');
    else if (SOURCES[source].needsNet && !fw.network) why.push('the network is off: this source cannot be reached (the computer still boots normally)');
    if (pkg.target === 'board' && pkg.rev && !fw.revKnown) why.push('the exact board revision is unknown: the package cannot be matched (B-02a)');
    else if (pkg.target === 'board' && pkg.rev && pkg.rev !== fw.rev) why.push(`built for board revision ${pkg.rev}, this board is revision ${fw.rev} (B-02)`);
    if (!pkg.sig) why.push('the signature does not verify (B-03)');
    if (!pkg.hash) why.push('the hash does not match the manifest (B-03)');
    if (pkg.revoked) why.push('the signing key was revoked');
    else if (!fw.trust.includes(pkg.signer)) why.push(`publisher "${pkg.signer}" is not trusted by the owner's policy`);
    if (dev && pkg.ver < fw.floor[pkg.target]) why.push(`version ${pkg.ver} is below the security floor ${fw.floor[pkg.target]}`);
    else if (dev && pkg.ver <= verOf(s, pkg.target)) why.push(`version ${pkg.ver} is not newer than the installed ${verOf(s, pkg.target)}`);
    return { ok: why.length === 0, why };
  }

  // Updates a reader of the list would be offered, with the check of each against its best source.
  function offers(s, source) {
    return Object.values(PACKAGES).filter((p) => p.sources.includes(source) && devicesOf(s.build).some((d) => d.id === p.target)).map((p) => ({ pkg: p, check: verify(s, p, source) }));
  }

  // ---- plan: order by needs, refuse cycles, list what cannot be satisfied.
  function plan(s, ids) {
    const fw = ensure(s), want = ids.map((i) => PACKAGES[i]).filter(Boolean), order = [], state = {}, problems = [];
    const need = (p) => p.needs.filter((n) => n.startsWith('pkg:')).map((n) => n.slice(4));
    function visit(p, path) {
      if (state[p.id] === 2) return;
      if (state[p.id] === 1) { problems.push('dependency cycle: ' + [...path, p.id].join(' → ')); return; }
      state[p.id] = 1;
      need(p).forEach((n) => { const q = PACKAGES[n]; if (!q || !ids.includes(n)) problems.push(`${p.id} needs ${n}, which is not in the plan`); else visit(q, [...path, p.id]); });
      state[p.id] = 2; order.push(p);
    }
    want.forEach((p) => visit(p, []));
    // version needs ("board>=2") are met by the plan itself or by what is installed
    const ver = (t) => { const inPlan = order.filter((p) => p.target === t).map((p) => p.ver); return Math.max(verOf(s, t) || 0, ...inPlan); };
    order.forEach((p) => p.needs.filter((n) => !n.startsWith('pkg:')).forEach((n) => { const m = /^(\w+)>=(\d+)$/.exec(n); if (m && ver(m[1]) < +m[2]) problems.push(`${p.id} needs ${m[1]} ${m[2]} or newer`); }));
    // a device version dependency also fixes the order: the board package goes first
    order.sort((a, b) => (a.target === 'board' ? -1 : 0) - (b.target === 'board' ? -1 : 0));
    const cycle = problems.some((x) => x.startsWith('dependency cycle'));
    const warnings = [];
    if (fw.settings.tpm && order.some((p) => p.target === 'board')) warnings.push('A BIOS update can change the TPM measurements: seal keys to the new values afterwards.');
    if (fw.settings.secureBoot && order.some((p) => p.target === 'board')) warnings.push('Secure Boot keys and settings are kept, but check them after the update.');
    if (fw.settings.diskEncryption && order.some((p) => p.target === 'board' || p.target === 'ssd')) warnings.push('The disk is encrypted: have the recovery key at hand before restarting.');
    return { order: cycle ? [] : order, problems, warnings, ok: !problems.length && order.length > 0 };
  }

  // ---- execution. One writer only (B-07). The result lists every item, including those not reached.
  function execute(s, planObj, source, o) {
    const fw = ensure(s), opt = Object.assign({ failure: 'none', consent: false }, o), res = { items: [], stopped: false, refused: null };
    if (fw.pendingOs) { fw.pendingOs = false; log(s, 'firmware: a capsule queued by the operating system was waiting; the plan is dropped, only one writer at a time (B-07)'); res.refused = 'B-07: the operating system has an update queued. One writer at a time: the plan was dropped, nothing was changed. Plan again.'; return res; }
    if (!opt.consent) { res.refused = 'The owner has not approved this plan. Nothing was changed.'; return res; }
    if (!planObj.ok) { res.refused = 'The plan is not valid: ' + planObj.problems.join('; '); return res; }
    planObj.order.forEach((p, i) => {
      if (res.stopped) return res.items.push({ id: p.id, outcome: 'not reached', why: 'an earlier item did not finish' });
      const v = verify(s, p, source);
      if (!v.ok) { res.stopped = true; return res.items.push({ id: p.id, outcome: 'refused', why: v.why.join('; ') }); }
      const before = verOf(s, p.target), fail = i === 0 ? opt.failure : 'none';
      let r;
      if (fail === 'B04') r = { outcome: 'interrupted', why: 'power was lost while the candidate was copied. The active image was never touched, the old version v' + before + ' is still running. Safe to retry.' };
      else if (fail === 'B05') {
        if (p.target === 'board' && !fw.noRecovery) { SIM.apply(s, { type: 'biosRecovery' }); r = { outcome: 'recovered', why: 'power was lost while switching images. Independent recovery restored v' + before + '.' }; }
        else if (p.target === 'board') r = { outcome: 'service', why: 'power was lost while switching images and this board has no working independent recovery: service required.' };
        else r = { outcome: 'recovered', why: 'power was lost while switching images. The device went back to its previous image v' + before + '.' };
      } else if (fail === 'B06') {
        if (p.target === 'board') SIM.apply(s, { type: 'biosRecovery' });
        r = { outcome: 'rolled back', why: 'the new image booted but its self-test failed, so the previous image v' + before + ' was restored.' };
      } else {
        if (p.target === 'board') SIM.apply(s, { type: 'biosUpdate' }); else fw.devs[p.target].ver = p.ver;
        r = { outcome: 'applied', why: `v${before} → v${verOf(s, p.target)}` };
      }
      if (r.outcome !== 'applied') res.stopped = true;
      fw.history.push({ t: s.t, id: p.id, target: p.target, outcome: r.outcome, from: before, to: verOf(s, p.target), source });
      log(s, `firmware ${p.target}: ${p.name} ${r.outcome}`);
      res.items.push(Object.assign({ id: p.id }, r));
    });
    return res;
  }
  const log = (s, t) => SIM.log(s, t);

  // ---- the catalog after a check (sim/net.js): what was found, where, and the state of each device.
  function catalogFrom(s, job) {
    const fw = ensure(s), out = [], st = { local: `${fw.localFiles.length} package file(s) on the disk` };
    fw.localFiles.forEach((id) => PACKAGES[id] && out.push({ id, source: 'local' }));
    ['vendor', 'community', 'legacy'].forEach((k) => {
      if (!fw.sources[k]) { st[k] = 'disabled'; return; }
      if (job.reach[k]) { (fw.mirrors[k] || []).forEach((id) => PACKAGES[id] && out.push({ id, source: k })); st[k] = `${(fw.mirrors[k] || []).length} package(s)`; }
      else st[k] = job.netFailed ? 'not reached: ' + job.netFailed : 'the mirror does not answer';
    });
    fw.network = Object.values(job.reach).some(Boolean);
    fw.catalog = out; fw.checkedAt = s.t; fw.sourceStatus = st;
    return out;
  }

  // One device as the update screen shows it.
  function deviceStatus(s, id) {
    const fw = ensure(s), dev = devicesOf(s.build).find((d) => d.id === id);
    if (!dev) return null;
    const cands = (fw.catalog || []).filter((c) => PACKAGES[c.id].target === id).map((c) => ({ pkg: PACKAGES[c.id], source: c.source, check: verify(s, PACKAGES[c.id], c.source) }));
    const base = { dev, version: verOf(s, id), candidates: cands };
    if (!dev.recovery) return Object.assign(base, { status: 'read-only', text: 'no independent recovery: never updated' });
    if (id === 'board' && !fw.revKnown) return Object.assign(base, { status: 'read-only', text: 'exact board revision unknown' });
    if (!fw.catalog) return Object.assign(base, { status: 'not checked', text: 'check for updates first' });
    const ok = cands.filter((c) => c.check.ok);
    if (!cands.length || cands.every((c) => /not newer|security floor/.test(c.check.why.join()) && c.check.why.length === 1)) return Object.assign(base, { status: 'up to date', text: 'no newer package found' });
    if (!ok.length) return Object.assign(base, { status: 'refused', text: `${cands.length} package(s) found, none passes the checks` });
    const best = ok.sort((a, b) => b.pkg.ver - a.pkg.ver)[0], pl = plan(s, [best.pkg.id]);
    if (!pl.ok) return Object.assign(base, { status: 'needs another update', text: pl.problems.join('; '), best });
    return Object.assign(base, { status: 'update available', text: `v${base.version == null ? '?' : base.version} → v${best.pkg.ver} (${SOURCES[best.source].label.toLowerCase()})`, best });
  }
  function queueOsCapsule(s) { ensure(s).pendingOs = true; log(s, 'the operating system queued a firmware capsule'); }

  const api = { devicesOf, ensure, verOf, identity, PACKAGES, SOURCES, FAILURES, SIZE, sizeOf, available, verify, offers, plan, execute, queueOsCapsule, catalogFrom, deviceStatus };
  if (isNode) module.exports = api; else root.RELIVE_FW = api;
})(typeof window !== 'undefined' ? window : globalThis);
