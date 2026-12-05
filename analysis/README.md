# Reproducibility

The model is deterministic. Run from repository root: `node --test prototype/model.test.js`. The initial bootstrap evaluated 13 corresponding state-machine assertions in a JavaScript execution environment successfully; the Node test runner and actual browser were not run in that environment. No hardware measurements or benchmarks exist. Next: capture QEMU, OVMF, EDK II and OS versions and exact commands before recording a real test result.
