// RELIVE prototype: the Identity and Firmware Center views of the owner app.
(function (root) {
  'use strict';
  const { h, icon } = root.RELIVE_DOM, { S } = root.RELIVE_STORE, F = root.RELIVE_FW, EV = root.RELIVE_EVIDENCE, V = root.RELIVE_VIEWS;
  const evChips = (area) => h('span', { class: 'row', style: 'gap:4px' }, EV.for(area).map((l) => h('span', { class: 'chip ev ' + l, title: EV.LABELS[l] }, l)));
  const card = (title, body, area, ico) => h('section', { class: 'card' }, h('header', {}, ico ? icon(ico) : null, h('h2', {}, title), area ? evChips(area) : null), h('div', { class: 'body stack' }, body));
  const note = (t, k) => h('div', { class: 'note ' + (k || '') }, t);
  const btn = (label, onclick, o = {}) => h('button', { type: 'button', class: 'btn ' + (o.cls || ''), disabled: o.disabled, onclick }, o.icon ? icon(o.icon) : null, label);
  const ui = () => (S.fwUi = S.fwUi || { source: 'local', picked: [], failure: 'none', consent: false, result: null });
  const act = (fn) => () => { if (S.guard()) return; fn(); S.emit(); };
  const toggle = (label, on, fn) => h('label', { class: 'row', style: 'gap:6px' }, h('input', { type: 'checkbox', checked: on, onchange: act(() => fn(!on)) }), label);
  const table = (rows) => h('ul', { class: 'list' }, rows.map(([k, v]) => h('li', {}, h('span', { class: 'lab' }, k), h('span', { class: 'val' }, v == null ? 'unknown' : v), v == null ? h('span', { class: 'pill unk' }, '--') : null)));

  function identity() {
    const s = S.machine.sim, fw = F.ensure(s), i = F.identity(s);
    return h('div', { class: 'stack' },
      card('Identity (read only)', [note(i.note, i.boardRevisionKnown ? 'ok' : 'warn'),
        toggle('This platform reports its exact board revision', fw.revKnown, (v) => { fw.revKnown = v; })], 'identity', 'info'),
      V.afterIdentity ? V.afterIdentity(fw) : null,
      card('SMBIOS', table(i.smbios), 'identity', 'board'),
      card('PCI', table(i.pci.map(([a, b, c]) => [`${a} ${b}`, c])), 'identity', 'chip'),
      card('Firmware (FMP) and pending capsules (ESRT)', table([...i.fmp, ...i.esrt]), 'identity', 'box'),
      note('Nothing here is read from the computer this page runs on. A generic PCI identity does not establish the exact board revision; unknown stays unknown.'));
  }

  function firmware() {
    const s = S.machine.sim, fw = F.ensure(s), u = ui(), devs = F.devicesOf(s.build);
    const offers = F.offers(s, u.source), out = [];
    out.push(card('Devices', h('ul', { class: 'list' }, devs.map((d) => h('li', {}, h('span', { class: 'lab' }, d.label), h('span', { class: 'val' }, d.name, h('span', { class: 'muted' }, ' · ' + (F.verOf(s, d.id) == null ? 'version not reported' : 'v' + F.verOf(s, d.id)))),
      h('span', { class: 'chip ' + (d.recovery ? 'ok' : 'warn') }, d.recovery ? 'recovery' : 'read-only')))), 'firmware', 'chip'));
    out.push(card('Situation', [h('div', { class: 'row' }, toggle('Network on', fw.network, (v) => { fw.network = v; }), toggle('Trust the community lab', fw.trust.includes('community-lab'), (v) => { fw.trust = v ? [...fw.trust, 'community-lab'] : fw.trust.filter((x) => x !== 'community-lab'); }),
      toggle('Board has no working independent recovery', fw.noRecovery, (v) => { fw.noRecovery = v; })),
      h('div', { class: 'row' }, toggle('TPM in use', fw.settings.tpm, (v) => { fw.settings.tpm = v; }), toggle('Secure Boot on', fw.settings.secureBoot, (v) => { fw.settings.secureBoot = v; }), toggle('Disk encrypted', fw.settings.diskEncryption, (v) => { fw.settings.diskEncryption = v; }),
        btn('The OS queues an update', act(() => F.queueOsCapsule(s)), { cls: 'sm', icon: 'warn' })),
      note('Normal boot never waits for the network. Remote sources are optional and the owner decides what to trust.')], 'firmware', 'shield'));
    out.push(card('Available updates', [
      h('label', { class: 'field' }, 'Source', h('select', { 'aria-label': 'Source', onchange: (e) => { u.source = e.target.value; u.picked = []; u.result = null; S.emit(); } }, Object.entries(F.SOURCES).map(([k, v]) => h('option', { value: k, selected: k === u.source }, v.label + (v.needsNet ? ' (network)' : ''))))),
      h('ul', { class: 'list' }, offers.map(({ pkg, check }) => h('li', {}, h('input', { type: 'checkbox', 'aria-label': 'Select ' + pkg.name, checked: u.picked.includes(pkg.id), onchange: (e) => { u.picked = e.target.checked ? [...u.picked, pkg.id] : u.picked.filter((x) => x !== pkg.id); u.result = null; S.emit(); } }),
        h('span', { class: 'val' }, h('b', {}, pkg.name), h('span', { class: 'muted' }, ` · ${pkg.target} v${pkg.ver} · signed by ${pkg.signer}`), h('br'), h('span', { class: 'muted' }, pkg.notes), check.ok ? h('div', { class: 'ok' }, icon('check'), ' passes every check') : h('ul', { class: 'bad', style: 'margin:4px 0 0;padding-left:18px' }, check.why.map((w) => h('li', { style: 'display:list-item;border:0;padding:0' }, w)))))))
    ], 'packages', 'box'));
    const pl = F.plan(s, u.picked);
    out.push(card('Plan and approval', [
      u.picked.length ? h('ol', { style: 'margin:0;padding-left:20px' }, pl.order.map((p) => h('li', {}, `${p.target}: ${p.name}`))) : note('Select one or more updates above.'),
      pl.problems.map((p) => note(p, 'bad')), pl.warnings.map((w) => note(w, 'warn')),
      h('label', { class: 'field' }, 'Rehearse a failure (illustration of the case, not a recorded run)', h('select', { 'aria-label': 'Failure', onchange: (e) => { u.failure = e.target.value; } }, Object.entries(F.FAILURES).map(([k, v]) => h('option', { value: k, selected: k === u.failure }, v)))),
      toggle('I, the owner, approve this plan', u.consent, (v) => { u.consent = v; }),
      btn('Run the plan', act(() => { u.result = F.execute(s, pl, u.source, { consent: u.consent, failure: u.failure }); u.consent = false; if (u.result.items.some((i) => i.outcome === 'applied')) u.picked = []; }), { cls: 'primary', icon: 'play', disabled: !u.picked.length })], 'firmware', 'key'));
    if (u.result) out.push(card('Result', u.result.refused ? note(u.result.refused, 'bad') : h('ul', { class: 'list' }, u.result.items.map((i) => h('li', {}, h('span', { class: 'lab' }, i.id), h('span', { class: 'val' }, i.why), h('span', { class: 'chip ' + (i.outcome === 'applied' ? 'ok' : i.outcome === 'not reached' ? '' : 'warn') }, i.outcome)))), 'firmware', 'list'));
    out.push(card('History', fw.history.length ? h('ul', { class: 'list' }, fw.history.slice().reverse().map((e) => h('li', {}, h('span', { class: 'lab' }, root.RELIVE_SIM.dateOf(s, e.t)), h('span', { class: 'val' }, `${e.target} ${e.id}: v${e.from} → v${e.to} via ${e.source}`), h('span', { class: 'chip ' + (e.outcome === 'applied' ? 'ok' : 'warn') }, e.outcome)))) : note('No firmware changes yet.'), 'firmware', 'clock'));
    out.push(note('This is an illustration of the concept in a model. No firmware is written anywhere; versions and packages are invented. The failure cases B-04 to B-07 are rehearsed here, not run as experiments.'));
    return h('div', { class: 'stack' }, out);
  }
  V.register('identity', 'Identity', 'board', identity, 'simulation');
  V.register('firmware', 'Firmware Center', 'chip', firmware, 'identity');
})(window);
