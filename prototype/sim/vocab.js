// RELIVE prototype: the shared vocabulary of the simulation (pure, no DOM).
// Every company, product and number is hypothetical. Nothing reads real hardware.
(function (root) {
  'use strict';

  // Where a value comes from. A value with no source is not shown.
  const SOURCES = {
    FW: 'firmware setting or firmware log',
    SPD: 'memory module data',
    SMART: 'drive self-report',
    SENSOR: 'on-device sensor counter',
    LOG: 'RELIVE maintenance log',
    NONE: 'not measurable',
  };
  // OK fine; !! worth a look, not a verdict; -- unknown, never guessed (unknown is not zero).
  const STATES = ['OK', '!!', '--'];
  // Keys a lifetime record must never carry (D-0004 spirit: no personal telemetry).
  const FORBIDDEN = ['location', 'gps', 'latitude', 'longitude', 'user', 'username', 'serial',
    'mac', 'ip', 'hostname', 'account', 'ownername', 'email', 'programs', 'applications'];
  // The fictional makers used everywhere in the prototype.
  const MAKERS = ['Hypothetica', 'Fictional Core', 'Mnemo', 'Novagraph', 'Stellar', 'Fictive'];

  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

  // Paths of keys that look personal, anywhere inside a value.
  function forbiddenKeys(obj, path = '') {
    if (obj === null || typeof obj !== 'object') return [];
    return Object.keys(obj).flatMap((k) => {
      const here = path ? `${path}.${k}` : k;
      const bad = FORBIDDEN.includes(k.toLowerCase().replace(/[_-]/g, '')) ? [here] : [];
      return bad.concat(forbiddenKeys(obj[k], here));
    });
  }

  // Deterministic random numbers: the same seed always gives the same run (mulberry32).
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const api = { SOURCES, STATES, FORBIDDEN, MAKERS, fmt, forbiddenKeys, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RELIVE_VOCAB = api;
})(typeof window !== 'undefined' ? window : globalThis);
