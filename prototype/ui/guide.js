// RELIVE prototype: a step-by-step guide for the loaded scenario.
(function (root) {
  'use strict';
  const { h, icon, $ } = root.RELIVE_DOM, { S } = root.RELIVE_STORE, SC = root.RELIVE_SCENARIOS;
  function guideOf(sc) {
    if (sc.guide) return sc.guide;
    return [['overview', 'Watch: ' + sc.watch], ...(sc.tryIt ? [['simulation', 'Try: ' + sc.tryIt]] : [])];
  }
  function render() {
    const el = $('guide'); if (!el) return; el.replaceChildren();
    const sc = S.scenario && SC.byId(S.scenario); if (!sc || S.guideOff) return;
    const g = guideOf(sc), i = Math.min(S.guideStep || 0, g.length - 1), [tab, text] = g[i], go = (n) => { S.guideStep = n; S.emit(); };
    el.append(h('div', { class: 'guide' }, h('div', { class: 'row between' }, h('b', {}, `${sc.id} · ${sc.name}`), h('span', { class: 'muted' }, `step ${i + 1} of ${g.length}`)),
      h('p', { style: 'margin:6px 0' }, text),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', type: 'button', disabled: i === 0, onclick: () => go(i - 1) }, 'Back'), h('button', { class: 'btn sm', type: 'button', onclick: () => { if (tab === 'window') { const w = $('screen'); w.scrollIntoView({ behavior: 'smooth', block: 'center' }); w.focus(); return; } S.tab = tab; S.emit(); } }, icon('play'), tab === 'window' ? 'Show the window' : 'Show me'),
        h('button', { class: 'btn sm primary', type: 'button', disabled: i === g.length - 1, onclick: () => go(i + 1) }, 'Next'), h('button', { class: 'btn sm', type: 'button', onclick: () => { S.guideOff = true; S.emit(); } }, 'Hide the guide'))));
  }
  S.on(render); S.on(() => { if (!S.scenario) S.guideOff = false; });
  root.RELIVE_GUIDE = { guideOf, render };
})(window);
