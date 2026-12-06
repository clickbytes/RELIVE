# Research agent instructions

Adapted from the record-first approach of [clickbytes/research-boilerplate](https://github.com/clickbytes/research-boilerplate). This draft does not install its full build/release system.

Read README, HYPOTHESIS, OPEN_QUESTIONS, VERSIONS, architecture and security first. Inspect current branch and preserve other contributors' changes.

Separate user requirements, assumptions, prior art, hypotheses, simulation outcomes and real measurements. Do not invent compatibility, citations, measured performance, release dates or completed tests. Every claim has a stable ID; retain refuted claims and append evidence. Open one question per iteration, write prediction and falsifier before experiment, record commands and environment, result, limits and next question. Report what works, what does not and what is missing. Update records rather than silently changing the hypothesis.

Source records include URL, version, reading level and limits. Read primary specifications before implementation; a link is not evidence that a source was read. Keep versioned interfaces small; reuse existing standards. Normal offline boot is non-negotiable. No physical flashing, releases, automatic merges or scope expansion without an explicit decision. Never use real device identifiers or personal telemetry in fixtures.

BIOS First ([D-0002](decisions/D-0002.md)): the first product is the motherboard updating its own BIOS/UEFI, not a generic peripheral updater. Keep the existing I-0002 observations and finish its open read-only gate. Use Q-0006 for platform-specific follow-up. Distinguish the coordinator from the platform update engine and independent recovery; never assume generic PCI identity establishes exact board revision. Do not write raw SPI, test physical firmware, or bypass vendor authorization. Optional premium hardware is an unvalidated adoption hypothesis, never a fee for ordinary use.

For this draft: run node --test prototype/model.test.js; manually inspect HTML offline; check all local links and record the actual results. Next step: complete QEMU/OVMF read-only enumeration and platform identity coverage; no kernel changes and no real firmware writes. English is the repository language. Preserve upstream record layout; migrate to full boilerplate tooling only after its generators and checks can run.
