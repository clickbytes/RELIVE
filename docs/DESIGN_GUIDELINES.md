# RELIVE visual guidelines

The README is a visual overview, not the normative specification. Keep all labels in English and descriptions consistent with ARCHITECTURE.md, SECURITY.md and VERSIONS.md.

## Assets

| File | Purpose | Source of truth |
| --- | --- | --- |
| 01-relive-placement.svg | Motherboard and boot placement | ARCHITECTURE.md |
| 02-relive-update-flow.svg | Repository/local package flow and trust boundary | ARCHITECTURE.md, SECURITY.md |
| 03-relive-roadmap.svg | Evidence-gated versions | ../VERSIONS.md |
| 04-relive-before-after.svg | Illustrative owner experience | ../HYPOTHESIS.md |
| 05-relive-optional-hardware.svg | Voluntary motherboard purchase choice; illustrative pricing | BIOS_UPDATE.md, ROADMAP_2027_2031.md |
| 06-relive-bios-first.svg | Platform-first scope, independent recovery and later peripheral expansion | BIOS_UPDATE.md, ../VERSIONS.md |
| 07-relive-market-comparison.svg | Four fictional new/used GPU listings | LIFECYCLE.md |
| 08-relive-hardware-odometer.svg | Fictional operating hours and exposure report | LIFECYCLE.md |
| 09-relive-used-gpu-comparison.svg | Same-price GPU comparison with common-scale bars | LIFECYCLE.md |
| 10-relive-device-lifecycle.svg | Factory-to-resale progression | LIFECYCLE.md |
| relive-banner.svg | Project identity | ../README.md |
| architecture.svg | Existing detailed architecture illustration | ARCHITECTURE.md |

Use the original banner palette: #0d1922 background, #142833 panels, #7ee2bd active management, #a9c5cd secondary text, #f3f8f6 primary text, #edb86a refusal/recovery, #45636f existing boundaries. The dark opaque canvas keeps contrast predictable in both GitHub themes. Use system sans-serif fonts; avoid external fonts, scripts, remote assets, filters and animations. Use semantic labels as well as color.

For 1000-unit canvases, use 32-unit side margins and approximately 17–24-unit labels. Solid arrows indicate flow; dashed arrows indicate optional paths or logical management links, with captions where needed. Never imply that the coordinator sits on the operational data path or that all hardware is supported. Include a title and description in each SVG and alt text in Markdown. Mark proposed architecture and roadmap stages clearly.

When editing a diagram, compare it against the current source documents, inspect at full size and mobile width in both GitHub themes, check text overlap and clipping, verify XML well-formedness and all local links. Keep the existing detailed architecture illustration until a technical change warrants replacing it. Do not add a new claim through visual design alone.

Market and lifecycle figures use fictional products, prices and counters; label them as such on the canvas and in surrounding text. Compare equivalent hardware without implying RELIVE itself improves physical condition. High-load hours must be a subset of powered hours, missing intervals remain distinct, and percentages must agree with the displayed totals. Never infer mining or damage from workload exposure. Keep README concise; detailed report figures can be expanded from a native Markdown/HTML details section and remain directly available in LIFECYCLE.md.
