# Optional lifecycle profile — deferred

The aim is transparent second-hand condition, not punishment for mining, rendering, AI or other workloads. Local device-level aggregates may include power-on hours, power cycles, time at load/temperature bands, energy if measured, errors and service events. SMART/NVMe health logs provide a precedent.

Measurements are class-specific; intensive use alone does not establish damage or prior mining. A buyer should see units, sampling, confidence, reset or repair history and missing values. Counters should resist casual manipulation, but physical attacks and inaccurate sensors remain possible. No mandatory cloud, tracking, global serial registry, application names, remote lock or resale ban. Owner can inspect/export a report offline; repair must remain possible. A new component can have a distinct history after replacement. This module is not required for Core or Update and is not part of MVP.

## Illustrative buyer experience

The optional Life profile is intended to give a buyer more information, not to promise a higher resale price or certify hardware health. A conventional device may lack persistent standardized history; an enabled device might provide a locally readable and exportable report. Premium and consumer demand remain unmeasured.

![Four fictional GPU listings](../assets/07-relive-market-comparison.svg)

![Two fictional GPUs, equal asking price, different exposure](../assets/09-relive-used-gpu-comparison.svg)

## Proposed report semantics

![Illustrative lifetime report](../assets/08-relive-hardware-odometer.svg)

The fictional example has 8,420 powered hours: 842 low-load, 1,091 medium-load, 6,150 high-load and 337 missing hours. These sum to the total; percentages are rounded. Load measurement coverage is 8,083 / 8,420 (approximately 96%). High-load time is a subset of powered time, not an additional duration. Temperature percentages refer to measured temperature intervals, with independent coverage to be disclosed. Thresholds, sensor location and sampling policy require class-specific definitions. Factory tests may produce nonzero initial counters.

Provide explicit unknown fields, units, counter reset/wrap semantics, missing intervals and repair continuity. A signed report is not proof of accurate sensors. Verify a fresh local report with the device when possible; an exported listing snapshot may be stale or mismatched. Avoid a universal health score or inferred prior applications. Physical inspection and functional testing remain useful.

![Illustrative device lifecycle](../assets/10-relive-device-lifecycle.svg)

These figures are communication examples, not measurements or a normative schema. The Life profile remains deferred until the BIOS-first update/recovery evidence gates are met. See [VERSIONS](../VERSIONS.md) and [Q-0005](../questions/Q-0005.md).
