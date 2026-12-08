// RELIVE prototype: what kind of evidence each part of the prototype stands on (the labels of the
// project: model, VM, spec, physical). Everything here is a simulation: nothing is ever "physical".
(function (root) {
  'use strict';
  const LABELS = {
    model: 'Model: the JavaScript simulation of this prototype. An illustration of the concept, not a measurement.',
    spec: 'Spec: shaped after a specification (UEFI FMP/ESRT, SMBIOS). A reading of a document, not a test.',
    vm: 'VM: the output shape matches what the read-only inventory showed in QEMU/OVMF. The data here is invented.',
    physical: 'Physical: something read on the owner\'s PC. Nothing in this prototype is physical evidence.',
  };
  // Which labels each area of the prototype carries.
  const AREAS = {
    overview: ['model'], hardware: ['model'], scenarios: ['model'], simulation: ['model'],
    identity: ['model', 'spec', 'vm'], firmware: ['model', 'spec'], packages: ['model', 'spec'],
    report: ['model'], market: ['model'], window: ['model'], 'b-cases': ['model'],
  };
  const api = { LABELS, AREAS, for: (area) => (AREAS[area] || ['model']) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RELIVE_EVIDENCE = api;
})(typeof window !== 'undefined' ? window : globalThis);
