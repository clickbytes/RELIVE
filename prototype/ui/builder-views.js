// RELIVE prototype: the parts shelf (replaces the plain form), with reasons and an ordinary twin.
(function (root) {
  'use strict';
  const { h, icon } = root.RELIVE_DOM, { S } = root.RELIVE_STORE, SH = root.RELIVE_SHELF, HW = root.RELIVE_HW, R = root.RELIVE_REPORT, SIM = root.RELIVE_SIM, EV = root.RELIVE_EVIDENCE, V = root.RELIVE_VIEWS, VO = root.RELIVE_VOCAB;
  const { CATALOG, SLOT_NAMES } = HW;
  const evChips = (area) => h('span', { class: 'row', style: 'gap:4px' }, EV.for(area).map((l) => h('span', { class: 'chip ev ' + l, title: EV.LABELS[l] }, l)));
  const card = (title, body, area, ico) => h('section', { class: 'card' }, h('header', {}, ico ? icon(ico) : null, h('h2', {}, title), area ? evChips(area) : null), h('div', { class: 'body stack' }, body));
  const note = (t, k) => h('div', { class: 'note ' + (k || '') }, t);
  const btn = (label, onclick, o = {}) => h('button', { type: 'button', class: 'btn ' + (o.cls || ''), disabled: o.disabled, onclick }, o.icon ? icon(o.icon) : null, label);
  const ICO = { board: 'board', cpu: 'cpu', ram: 'ram', gpu: 'gpu', disk: 'disk', psu: 'psu' };
  let said = [];

  function shelfFor(cat, label, slot) {
    const d = S.draft, cur = cat === 'ram' ? d.ram[slot] : cat === 'disk' ? d.disk[0] : d[cat];
    return h('div', {}, h('div', { class: 'cat-title' }, icon(ICO[cat]), label),
      h('div', { class: 'shelf' }, SH.options(d, cat, slot).map((o) => h('button', { type: 'button', class: 'pick' + (o.fits ? '' : ' change'), 'aria-pressed': (o.id || null) === (cur || null), title: o.fits ? '' : 'Choosing this changes: ' + o.changes.join('; '),
        onclick: () => { const r = SH.choose(d, cat, o.id, slot); S.draft = r.build; said = r.changes; S.emit(); } },
        h('span', { class: 'nm' }, o.name), h('span', { class: 'sub' }, o.relive == null ? (o.id ? '' : 'nothing installed') : o.relive ? 'RELIVE counters' : 'no RELIVE: unknown, not zero'), o.fits ? null : h('span', { class: 'sub warn' }, 'also changes: ' + o.changes.length)))));
  }

  function twinCard() {
    const t = SH.ordinaryTwin(S.draft), same = JSON.stringify(t) === JSON.stringify(S.draft);
    if (same) return card('Ordinary twin', note('This build has no part with RELIVE that could be swapped, so there is nothing to compare.'), 'hardware', 'board');
    const run = (b) => { const s = SIM.init(b, { seed: 7, profile: 'gaming', ambient: 28 }); SIM.advance(s, 2000); return s; };
    const rows = R.compare(run(S.draft), run(t));
    return card('Ordinary twin: the same life, less knowledge', [note(`The same computer with ordinary parts where they exist: ${CATALOG.board[t.board].name}, ${CATALOG.gpu[t.gpu].name}. Both run the same 2000 hours.`),
      h('table', { style: 'width:100%;border-collapse:collapse' }, h('tbody', {}, rows.slice(0, 6).map((r) => h('tr', { style: 'border-top:1px solid var(--line)' }, h('td', { style: 'padding:5px' }, r.question), h('td', { style: 'padding:5px' }, r.a), h('td', { style: 'padding:5px' }, r.b))))),
      h('div', { class: 'row muted' }, h('span', {}, 'columns: your build · ordinary twin'))], 'hardware', 'board');
  }

  function hardware() {
    const d = S.draft, errs = HW.buildErrors(d), p = errs.length ? null : HW.post(d);
    return h('div', { class: 'stack' },
      card('Build a computer', [shelfFor('board', 'Board'), shelfFor('cpu', 'Processor'), ...SLOT_NAMES.map((n, i) => shelfFor('ram', 'Memory ' + n, i)), shelfFor('gpu', 'Graphics'), shelfFor('disk', 'Drive'), shelfFor('psu', 'Power supply'),
        said.length ? note('Changed to fit: ' + said.join('; '), 'warn') : null,
        p ? note(p.ok ? `✓ It would start: ${VO.fmt(p.memoryMB)} MB at ${p.memorySpeed} MT/s, ${p.reliveParts.length} part(s) with RELIVE.` : `⚠ It assembles, but POST would stop: ${p.reason}.`, p.ok ? 'ok' : 'warn') : null,
        p && p.warnings ? p.warnings.map((w) => note('⚠ ' + w, 'warn')) : null,
        h('div', { class: 'row' }, btn('Build and power on', () => { said = []; S.start(JSON.parse(JSON.stringify(d)), { seed: 1, profile: 'home', ambient: 24 }, 'custom build', null); }, { cls: 'primary', icon: 'play' }),
          btn('Copy a link to this build', () => { history.replaceState(null, '', '#b=' + btoa(JSON.stringify(d))); (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => { S.flash = 'Link copied.'; S.emit(); }, () => { S.flash = 'The link is in the address bar.'; S.emit(); }); }, { icon: 'link' }),
          btn('Default build', () => { S.draft = HW.defaultBuild(); said = []; S.emit(); })),
        note('A dashed card means: choosing it also changes another part so that the computer can be assembled. A link carries the parts only, never any history.')], 'hardware', 'board'),
      twinCard());
  }
  V.replace('hardware', hardware);

  // machine profile, shown with the platform facts in the Simulation tab
  V.profileCard = function (fw) {
    return card('Machine profile (fictional)', [h('label', { class: 'field' }, 'Platform reports as', h('select', { 'aria-label': 'Machine profile', onchange: (e) => { if (S.guard()) return; SH.applyProfile(fw, e.target.value || null); S.emit(); } },
      h('option', { value: '', selected: !fw.profile }, 'default (board revision B)'), ...Object.values(SH.PROFILES).map((p) => h('option', { value: p.name, selected: fw.profile === p.name }, `${p.name} (revision ${p.rev})`)))),
      fw.profile ? h('ul', { class: 'list' }, [['Board version', SH.PROFILES[fw.profile].board], ['BIOS', SH.PROFILES[fw.profile].bios], ...SH.PROFILES[fw.profile].esrt.map((e) => ['ESRT ' + e[1], `${e[0]} · v${e[2]}`])].map(([k, v]) => h('li', {}, h('span', { class: 'lab' }, k), h('span', { class: 'val' }, v)))) : null,
      note('Profiles are the invented machines of the repository (random class GUIDs). The twin of a real PC is deliberately not embedded: it carries real model names. Revision A is board version 1.0, revision B is 1.1; a package built for the other revision is refused (B-02).')], 'identity', 'file');
  };
})(window);
