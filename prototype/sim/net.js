// RELIVE prototype: the network as the firmware sees it. A state (cable, stack, DHCP, DNS, mirrors)
// and a check that walks link, DHCP, DNS and every enabled mirror in real time and can fail at
// each step. No network traffic exists: this is a model. Normal boot never uses any of it.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const SIM = isNode ? require('./engine.js') : root.RELIVE_SIM;

  // Real milliseconds each step takes in the window.
  const MS = { local: 500, link: 450, dhcp: 900, dns: 450, mirror: 700, catalog: 400 };
  const MIRROR_NAMES = { vendor: 'Vendor mirror', community: 'Community mirror', legacy: 'Legacy archive' };

  function ensure(s) {
    if (s.net) return s.net;
    // The stack is off by default, as on most boards: the owner turns it on in Advanced.
    s.net = { stack: false, ipv4: true, ipv6: false, dhcp: true, cable: true, dhcpUp: true, dnsUp: true,
      mirrors: { vendor: true, community: true, legacy: true }, speedMBs: 8, ip: null, linkMbps: 2500 };
    return s.net;
  }

  // What the status chip says right now.
  function status(s) {
    const n = ensure(s);
    if (!n.stack) return { level: 'off', text: 'Network stack off' };
    if (!n.cable) return { level: 'bad', text: 'Cable unplugged' };
    if (!n.ipv4 && !n.ipv6) return { level: 'bad', text: 'No protocol enabled' };
    if (n.ip) return { level: 'ok', text: `Connected · ${n.linkMbps >= 1000 ? n.linkMbps / 1000 + 'G' : n.linkMbps + 'M'} · ${n.ip}` };
    return { level: 'idle', text: 'Link up, not configured' };
  }

  // A check: scan the local disk, then (if any remote source is enabled) bring the network up and ask each mirror.
  function createCheck(s, sources) {
    const n = ensure(s), steps = [{ id: 'local', label: 'Scan the local disk for packages', ms: MS.local }];
    const remote = Object.keys(MIRROR_NAMES).filter((k) => sources[k]);
    if (remote.length) {
      steps.push({ id: 'link', label: 'Network link', ms: MS.link }, { id: 'dhcp', label: n.dhcp ? 'Address (DHCP)' : 'Address (static)', ms: n.dhcp ? MS.dhcp : 100 }, { id: 'dns', label: 'Name resolution (DNS)', ms: MS.dns });
      remote.forEach((k) => steps.push({ id: 'mirror:' + k, label: MIRROR_NAMES[k], ms: MS.mirror }));
    }
    steps.push({ id: 'catalog', label: 'Build the catalog', ms: MS.catalog });
    steps.forEach((x) => { x.status = 'wait'; x.detail = ''; });
    return { steps, i: 0, t: 0, done: false, reach: {}, netFailed: null };
  }

  // Advance a check by dtMs. Each step decides when it ends.
  function advance(job, s, dtMs) {
    const n = ensure(s);
    while (!job.done && dtMs > 0) {
      const st = job.steps[job.i];
      if (st.status === 'wait') st.status = 'run';
      // A step that cannot start because the network already failed is skipped at once.
      if (job.netFailed && st.id.startsWith('mirror:')) { st.status = 'skip'; st.detail = 'not reached: ' + job.netFailed; job.reach[st.id.slice(7)] = false; job.i++; continue; }
      const need = st.ms - job.t;
      if (dtMs < need) { job.t += dtMs; return job; }
      dtMs -= need; job.t = 0;
      finish(job, st, s, n);
      job.i++;
      if (job.i >= job.steps.length) job.done = true;
    }
    return job;
  }

  function finish(job, st, s, n) {
    const fail = (why) => { st.status = 'fail'; st.detail = why; job.netFailed = job.netFailed || why; n.ip = null; };
    if (st.id === 'local') { st.status = 'ok'; st.detail = 'done'; return; }
    if (st.id === 'link') { if (!n.stack) return fail('network stack is off (Advanced › Network Stack)'); if (!n.cable) return fail('no link: the cable is unplugged'); st.status = 'ok'; st.detail = `${n.linkMbps} Mbit/s`; return; }
    if (st.id === 'dhcp') { if (job.netFailed) { st.status = 'skip'; st.detail = 'not reached'; return; } if (!n.ipv4 && !n.ipv6) return fail('neither IPv4 nor IPv6 is enabled'); if (n.dhcp && !n.dhcpUp) return fail('no answer from a DHCP server'); n.ip = n.ipv4 ? '10.0.0.23' : 'fd00::23'; st.status = 'ok'; st.detail = n.ip; return; }
    if (st.id === 'dns') { if (job.netFailed) { st.status = 'skip'; st.detail = 'not reached'; return; } if (!n.dnsUp) return fail('names do not resolve'); st.status = 'ok'; st.detail = 'resolver answers'; return; }
    if (st.id.startsWith('mirror:')) { const k = st.id.slice(7); if (!n.mirrors[k]) { st.status = 'fail'; st.detail = 'the mirror does not answer'; job.reach[k] = false; return; } st.status = 'ok'; st.detail = 'catalog received'; job.reach[k] = true; return; }
    if (st.id === 'catalog') { st.status = 'ok'; st.detail = 'done'; SIM.log(s, 'firmware: update check finished' + (job.netFailed ? ' (network failed: ' + job.netFailed + ')' : '')); }
  }

  // Run a check to the end at once (tests and scenario setup).
  function runCheck(s, sources) { const j = createCheck(s, sources); advance(j, s, 1e9); return j; }
  const progress = (job) => (job.steps.length ? (job.i + (job.done ? 0 : job.t / job.steps[Math.min(job.i, job.steps.length - 1)].ms)) / job.steps.length : 1);

  const api = { MS, MIRROR_NAMES, ensure, status, createCheck, advance, runCheck, progress };
  if (isNode) module.exports = api; else root.RELIVE_NET = api;
})(typeof window !== 'undefined' ? window : globalThis);
