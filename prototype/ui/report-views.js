// RELIVE prototype: the Report (odometer, timeline, signed export) and Market (listings, comparison) views.
(function (root) {
  'use strict';
  const { h, icon } = root.RELIVE_DOM, { S } = root.RELIVE_STORE, R = root.RELIVE_REPORT, EV = root.RELIVE_EVIDENCE, V = root.RELIVE_VIEWS, SIM = root.RELIVE_SIM, SC = root.RELIVE_SCENARIOS, HW = root.RELIVE_HW, VO = root.RELIVE_VOCAB;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, a, ...k) => { const e = document.createElementNS(NS, tag); for (const [x, y] of Object.entries(a || {})) e.setAttribute(x, y); k.flat().forEach((c) => c && e.append(typeof c === 'string' ? document.createTextNode(c) : c)); return e; };
  const evChips = (area) => h('span', { class: 'row', style: 'gap:4px' }, EV.for(area).map((l) => h('span', { class: 'chip ev ' + l, title: EV.LABELS[l] }, l)));
  const card = (title, body, area, ico) => h('section', { class: 'card' }, h('header', {}, ico ? icon(ico) : null, h('h2', {}, title), area ? evChips(area) : null), h('div', { class: 'body stack' }, body));
  const note = (t, k) => h('div', { class: 'note ' + (k || '') }, t);
  const btn = (label, onclick, o = {}) => h('button', { type: 'button', class: 'btn ' + (o.cls || ''), disabled: o.disabled, onclick }, o.icon ? icon(o.icon) : null, label);
  const ui = () => (S.repUi = S.repUi || { consent: false, report: null, kinds: null });
  const KIND_ICON = { owner: 'tag', reset: 'cross', repair: 'wrench', firmware: 'chip', power: 'bolt', sensor: 'warn', config: 'list', note: 'info' };
  const KIND_COL = { owner: 'var(--info)', reset: 'var(--warn)', repair: 'var(--acc)', firmware: 'var(--acc)', power: 'var(--bad)', sensor: 'var(--warn)', config: 'var(--dim)', note: 'var(--dim)' };

  function bar(d) {
    const w = 360, seg = [['low', d.low, 'var(--info)'], ['mid', d.mid, 'var(--acc)'], ['high', d.high, 'var(--warn)']]; let x = 0;
    const g = svg('svg', { viewBox: `0 0 ${w} 48`, width: '100%', role: 'img', 'aria-label': `Load: low ${Math.round(d.low * 100)}%, mid ${Math.round(d.mid * 100)}%, high ${Math.round(d.high * 100)}%` });
    seg.forEach(([n, v, c]) => { const ww = Math.max(0, v * w); g.append(svg('rect', { x, y: 4, width: ww, height: 22, fill: c, rx: 3 })); if (v > 0.08) g.append(svg('text', { x: x + 6, y: 20, fill: '#06281c', 'font-size': 11, 'font-weight': 700 }, `${n} ${Math.round(v * 100)}%`)); x += ww; });
    g.append(svg('text', { x: 0, y: 42, fill: 'var(--dim)', 'font-size': 10 }, 'share of the card\'s powered time by load'));
    return g;
  }

  function report() {
    const s = S.machine.sim, u = ui(), d = R.distribution(s), tl = R.timeline(s), kinds = [...new Set(tl.map((e) => e.kind))];
    const shown = tl.filter((e) => !u.kinds || u.kinds === e.kind).slice(-40).reverse();
    const out = [];
    out.push(card('Odometer', [h('div', { class: 'kpis' }, kpi(VO.fmt(s.parts.cpu.onH) + ' h', 'powered'), kpi(d ? VO.fmt(d.hours) + ' h' : 'unknown', 'graphics card under load tracking'), kpi(d ? d.longestRun + ' h' : 'unknown', 'longest sustained run'), kpi(String(s.owners), 'owners')),
      d ? bar(d) : note('This card has no RELIVE counters. Its load history is unknown, not zero.', 'warn')], 'report', 'clock'));
    out.push(card('Life, in order', [h('div', { class: 'row' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter' }, [['All', null], ...kinds.map((k) => [k, k])].map(([l, k]) => h('button', { type: 'button', 'aria-pressed': u.kinds === k, onclick: () => { u.kinds = k; S.emit(); } }, l)))),
      h('ul', { class: 'list' }, shown.map((e) => h('li', {}, h('span', { style: `color:${KIND_COL[e.kind]}` }, icon(KIND_ICON[e.kind] || 'info')), h('span', { class: 'lab', style: 'flex:0 0 96px' }, e.date), h('span', { class: 'val' }, e.text))))], 'report', 'list'));
    const rep = u.report, verdict = rep ? R.verifySnapshot(rep, s) : null;
    out.push(card('Share this report', [
      h('label', { class: 'row', style: 'gap:6px' }, h('input', { type: 'checkbox', checked: u.consent, onchange: (e) => { u.consent = e.target.checked; S.emit(); } }), 'I, the owner, agree to export this report'),
      h('div', { class: 'row' }, btn('Prepare the report', () => { try { u.report = R.exportReport(s, u.consent); S.flash = 'Report prepared.'; } catch (e) { S.flash = e.message; } S.emit(); }, { cls: 'primary', icon: 'file' }),
        btn('Edit one value in the file', () => { u.report = R.tamper(u.report); S.emit(); }, { disabled: !rep, cls: 'danger' }),
        rep ? h('a', { class: 'btn', download: 'relive-report-demo.json', href: 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(rep, null, 2)) }, icon('file'), 'Download') : null),
      verdict ? note(verdict.text, verdict.level) : note('Nothing is exported without consent. The report holds no name, place or serial number.'),
      rep ? h('pre', { class: 'log' }, JSON.stringify(rep, null, 2)) : null,
      note('The signature uses an invented demo key. It shows where a real check would sit; it proves nothing about a real device.')], 'report', 'shield'));
    return h('div', { class: 'stack' }, out);
  }
  const kpi = (b, t) => h('div', { class: 'kpi' }, h('b', {}, b), h('span', {}, t));

  // ---- market
  const PLAIN = { id: 'plain', name: 'An ordinary computer without RELIVE' };
  function other(id) {
    if (id === 'plain') { const s = SIM.init(Object.assign(HW.defaultBuild(), { board: 'hx550', gpu: 'nx3050' }), { seed: 4, profile: 'gaming' }); SIM.advance(s, 2000); return s; }
    const sc = SC.byId(id); return SIM.init(sc.build, Object.assign({}, sc.opts, { schedule: sc.schedule }));
  }
  function listingCard(l, title) {
    return h('section', { class: 'card' }, h('header', {}, icon('store'), h('h2', {}, title), h('span', { class: 'chip ' + (l.withRelive ? 'ok' : '') }, l.withRelive ? 'RELIVE report' : 'no report')),
      h('div', { class: 'body stack' }, h('h3', {}, l.title), h('div', { class: 'row' }, h('b', { style: 'font-size:22px' }, l.price + ' €'), h('span', { class: 'muted' }, l.priceNote)),
        h('ul', { class: 'list' }, l.specs.map((x) => h('li', {}, h('span', { class: 'val' }, x)))),
        l.lifetime ? h('div', { class: 'stack' }, h('ul', { class: 'list' }, l.lifetime.lines.map((x) => h('li', {}, icon('check', 'ok'), h('span', { class: 'val' }, x)))), l.lifetime.distribution ? bar(l.lifetime.distribution) : null)
          : h('div', { class: 'stack' }, h('ul', { class: 'list' }, l.claims.map((x) => h('li', {}, icon('info'), h('span', { class: 'val muted' }, x)))), note(l.note, 'warn')),
        l.lifetime ? note(l.note) : null));
  }
  function market() {
    const s = S.machine.sim; S.mkt = S.mkt || 'plain';
    const b = other(S.mkt), rows = R.compare(s, b);
    return h('div', { class: 'stack' },
      note('Prices are invented examples, as in the figures of the project. Nothing here suggests that RELIVE changes what a computer is worth.', 'warn'),
      h('div', { class: 'scn' }, listingCard(R.listing(s, false), 'The same computer, today'), listingCard(R.listing(s, true), 'With a RELIVE report')),
      card('Compare with another computer', [
        h('label', { class: 'field' }, 'Other computer', h('select', { 'aria-label': 'Other computer', onchange: (e) => { S.mkt = e.target.value; S.emit(); } }, [PLAIN, ...SC.SCENARIOS].map((x) => h('option', { value: x.id, selected: x.id === S.mkt }, x.id === 'plain' ? x.name : `${x.id} · ${x.name}`)))),
        h('table', { style: 'width:100%;border-collapse:collapse' }, h('thead', {}, h('tr', {}, ['Question', 'This computer', 'The other'].map((t) => h('th', { style: 'text-align:left;color:var(--dim);font-weight:600;padding:4px 6px' }, t)))),
          h('tbody', {}, rows.map((r) => h('tr', { style: 'border-top:1px solid var(--line)' }, h('td', { style: 'padding:6px' }, r.question), h('td', { style: 'padding:6px' }, r.a), h('td', { style: 'padding:6px' }, r.b))))),
        note('"Unknown" means the part has no RELIVE counters. It is not a zero and not a bad sign by itself: it is a question to ask the seller.')], 'market', 'tag'));
  }
  V.register('report', 'Report', 'shield', report, 'simulation');
  V.register('market', 'Market', 'store', market, 'report');
})(window);
