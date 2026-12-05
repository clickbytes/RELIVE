# RELIVE

![RELIVE — Hardware without the headache](assets/relive-banner.svg)

**Resilient Electronics Lifecycle, Initialization & Versioning Ecosystem**  
*Making hardware yours again.*

> Open hardware-management standard · offline first · owner controlled

**Status:** v0.1.0 draft / theoretical prototype. No firmware has been flashed, no hardware compatibility certified, and no new standard has been adopted by manufacturers.

## Why

A self-built PC should not require its owner to identify a motherboard revision, find multiple vendor utilities, or install an operating system to manage firmware. RELIVE proposes a small optional pre-boot maintenance layer, using existing UEFI and device mechanisms wherever possible. A computer must remain usable without the internet, an account, a vendor server or RELIVE itself.

## Start here

- [Vision and hypothesis](HYPOTHESIS.md)
- [Minimal architecture and protocol](docs/ARCHITECTURE.md)
- [Security and failure model](docs/SECURITY.md)
- [Roadmap and compatibility](VERSIONS.md)
- [Conditional five-year roadmap (2027–2031)](docs/ROADMAP_2027_2031.md)
- [Hypothetical paths and emulated alpha scenarios](docs/EMULATED_ALPHA_SCENARIOS.md)
- [Open research questions](OPEN_QUESTIONS.md)
- [Prior art and reading queue](sources/README.md)
- [Research agent instructions](AGENTS.md)
- [First experiment](iterations/I-0001.md)

## Try the theoretical prototype

Clone this repository and open [prototype/index.html](prototype/index.html) in a browser. No installation, backend, internet or hardware access is required. The demo models POST, hardware inventory, optional online/local package discovery, exact revision matching, simulated trust checks, staged updates, interrupted writes, rollback and boot handoff.

Run the model tests with Node.js:

```sh
node --test prototype/model.test.js
```

All devices and packages in the demo are fictional. Signature verification and power failure are abstract model inputs, not cryptographic or electrical implementations.

## Design direction

The first practical version is a UEFI maintenance application, not an operating system. Existing OS drivers and operational buses remain unchanged. Later optional modules can provide factory-resident baseline drivers, recovery profiles, class interfaces and privacy-preserving lifetime counters. Nothing should become a condition for normal offline boot.

The research record layout is adapted from [clickbytes/research-boilerplate](https://github.com/clickbytes/research-boilerplate). This is a lightweight draft, not a full installation of that framework or its generated-file pipeline.

## Licensing

Code and original graphics: MIT. Research documentation: CC BY 4.0. Third-party firmware is not included or relicensed. See [LICENSES](LICENSES/).
