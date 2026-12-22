# Task 013A — Living Signal

**Overall PARTIAL, technical only.** Living Signal is implemented with the exact approved preset and reference material. Build, source integrity, visual/model, responsive and lifecycle checks pass. The HD620 desktop performance gate fails, and a legacy FAQ suite stops at a link already removed by founder copy refinements. Visual approval remains the founder’s; this is not a release claim.

[Checkpoint record](progress.md) · [Evidence inventory](../evidence/task-013a/artifacts.json) · [Performance and payload](performance.md)

| Checkpoint | Status | Evidence under `docs/evidence/task-013a/` |
|---|---|---|
| CP01 baseline/references | PASS | `baseline-head.txt`, `baseline-hashes.json`, `baseline-diff.patch`, `reference.sha256`, `allowlist.json`, baseline captures/check/build/performance |
| CP02 model/renderer | PASS | `model-test-results.json`, `final-model-tests.log`: 109 assertions |
| CP03 Hero | PASS | `hero-results.json`, `hero-final.log`: 20 assertions; baseline geometry/copy/links retained |
| CP04 CTA | PASS | `cta-results.json`: 73 assertions over 12 widths × both themes; `contrast.json` |
| CP05 lifecycle/fusion | PASS with recorded capture limits | `lifecycle-results.json`: 33; `journey.json`: 3 profiles/155 forward samples plus reverse/owner tests; seam14 profiles, max1 RGB; matched-state footer comparisons |
| CP06 functional/regression | PARTIAL | `interaction-results.json`:30; clock19, Ember8, hover4 pass; original FAQ33/38 before baseline-copy blocker, five incomplete |
| CP07 build/integrity/performance | PARTIAL | Final check/build/integrity pass; measured desktop frame rate below required target; raw failed samples and diagnostics retained |

## Source boundary and references

Baseline HEAD **`6a21bc12be14df666e025dc0389c466e207407f2`**. Fifteen existing dirty source files were preserved as the starting state, including header, pricing, all intermediate sections and footer copy. No reset, checkout, stash, index edit, commit, push, PR, deployment, cloud operation, spending, new dependency, Task 011A repair or Task 014 work.

Exactly six task-owned production files:

- Modified: [Hero.astro](../../src/components/sections/Hero.astro), [FinalCta.astro](../../src/components/sections/FinalCta.astro), [hero-motion.ts](../../src/lib/motion/hero-motion.ts).
- Added: [living-signal.ts](../../src/lib/motion/living-signal.ts), [living-signal-hero.ts](../../src/lib/motion/living-signal-hero.ts), [living-signal-cta.ts](../../src/lib/motion/living-signal-cta.ts).
- Private task documentation/tests/evidence under `docs/task-013a/` and `docs/evidence/task-013a/`.

All **103 protected baseline hashes** match, including SiteFooter, Afterglow SCSS/controller, Task 013 footer guard, global preference/theme code, mascot journey/adapters/runtime/assets, navbar, BaseLayout, intermediate sections, pricing, fonts, configs and package/lockfiles. The five shipped canonical mascot assets are pinned in the baseline manifest. Old visual source remains recoverable, unreferenced by the new production graph.

Approved files preserved byte-for-byte:

| Reference | SHA-256 |
|---|---|
| Hero founder preset | `5fc7cf6b63335f810fe59e1daf2c9b78d2e3a4041e7442bc77dbf771f4ac4438` |
| CTA founder preset | `8c16470514bf441a07f51b0da2d8d1fc5dc9732c036dff363c7e6a766a0d2a48` |

No supplied `SHA256SUMS.txt`/archive manifest was present. Individual supplied HTML, PNG and JSON digests were pinned and rechecked. References and evidence remain outside public/dist. Astro [component](https://docs.astro.build/en/basics/astro-components/) and [styling](https://docs.astro.build/en/guides/styling/) guides were consulted.

## Material and integration

Fixed typed config: **1.00× ambient / 0.80 pointer / 0.50 intensity / 7 CSS px above640px surface width, 6px at or below640px**. No settings UI, query options or new persisted state. Surface width determines pitch independently of DPR. Canvas2D only, transparent square cells, stationary grid centers, exact hash/value-noise/fBm/envelopes/quantized colour bins and phase equations. Hero follows page palette; CTA always uses dark cells over #1D1D1E/#171718. Founder labs are authoritative for material and CTA; current production copy/layout remains authoritative elsewhere.

Cell data, 36 bin buffers and max-three pulse buffers are preallocated. A bounded performance cache stores cell phase sin/cos and row/column Gaussian values; algebraic identities retain reference paths/bins/widths within **1e-12**. The final code retains reference path batching; diagnostic alternative batch/context trials were not shipped. Configured material target remains30 Hz. Actual observed cadence and missed performance target are reported separately below.

Hero uses the existing coordinator subscription, unscaled eligible interaction-clock differences and raw pointer coordinates. Repeated snapshot publications cannot advance time twice. Shared ambient0.25, pointer constants, cursor response, gaze, other animation durations and global preference implementation remain unchanged. Hero has no added frame scheduler or mouse listener set. Static/off/reduced/quiet frames, explicit pause, visibility, lazy initialization, zero-size, disposal and restoration are handled locally. BFCache resets field timestamps while preserving the existing mascot runtime.

Production MuseoModerno/TASA Orbiter, semantic H2, native `/pricing` navigation and canonical live Three.js mascot replace the labs’ fallback fonts, prototype H1 and embedded raster poses. Hero copy, header, CTA links and blank preview retain their actual dirty baseline geometry. Hero remains110/80px; CTA host remains96/72px with approved87/86/76% horizontal and75/80% floor anchors. No extra reserved-height adjustment was needed.

The Hero consumes existing pulse sources/strengths once. Each contribution is the exact48px/s,38px,2.1s reference ring times existing strength; mascot landing remains0.35. Overlapping pulses use the strongest contribution, bounded to the existing max3; .80 response is applied once. Outside-extent pulses are ignored. No old wake/ribbon drawing, mascot-click background pulse, new hop simulation or CTA click pulse.

CTA exact three-line copy, ivory heading/orange period, solid54px pill, transparent22px arrow, typography/gutters/radii/minimum heights and650 ms existing attention are preserved from the approved contract. Button contrast5.43:1, hover10.15:1; heading15.09:1 and support10.82:1 against the light-page graphite material. Focus outline is peach2px/4px offset; pause/quiet/off/reduced suppress animated control transforms.

Seamless Fusion masks only the decorative material/edge/canvas/fallback. Desktop/mobile stops and WebKit parity match the lab. Fourteen sampled width/theme seams have zero CSS gap and at most1 RGB final-row difference from page canvas. No footer descendant rule, negative overlap, bottom border, geometry or ownership edit.

Footer comparisons use local origins and static/loaded-font states. Initial paused rider presentation varies with the existing observer/guard settlement; both original and repeated captures are retained. Matched desktop light is pixel-identical; matched desktop dark differs by at most2 RGB in four pixels. Mobile footer position changes24.25px with the approved CTA height; quarter-pixel raster differences average<0.57 per channel, with no claim of universal pixel identity. Footer dimensions and all protected sources are unchanged. Deferred rider behavior was not repaired.

CSS halftone fallback is present in initial HTML, before usable canvas, without JS and after null/throw/draw/context failure. It uses the reference broader Hero field and CTA mask. It requests no texture. Canvas failure does not disable the original live mascot. Canvas backing uses strict1,250,000/950,000 pixel ceilings, max DPR1.5, floor rounding and actual post-rounding transforms. This rounding is an intentional integration difference from the lab’s occasionally overshooting floor/round scale.

## Validation and limits

265 passing new named assertions: model/adapter109, Hero20, CTA73, lifecycle33, interaction30. Additional focused clock19, Ember8 and hover4 pass; seam14 profiles and existing journey/section/pricing smoke are separately recorded. No assertion-count inflation from repeated runs.

The original FAQ38 suite completes33 state checks (all questions, reversals, resize, preferences, pause, visibility and native Enter/Space), then attempts `#faq .faq-answer a`. The founder’s pre-existing baseline copy removed that inline link; only `.faq-pricing-link` outside answers remains. The missing focus target blocks the five remaining legacy cases. Exact failure and completed prefix are retained. Protected FAQ source and original historical tests/evidence were not changed; the full38 are not claimed passing.

Initial harness failures are retained: archived source extensions accidentally entered Astro checking and were renamed text; same-fragment navigation waited for a nonexistent load event; a footer comparator initially used viewport-y after CTA height changed; first headful Ember no-hover sample received a manual-hover selection; reused profiles inherited persisted pause. Fresh-profile/original-default repeats preserve all assertions. See `historical-assertion-mapping.json` for old WebGL/Copper Eclipse visual assertions superseded by exact field tests. Full historical Task 005 suites were not rerun. Task 011 PARTIAL, old mobile paused-vs-suspended failures and prior performance misses remain historical.

Chromium159 on local Linux, actual Intel HD620 hardware path. Responsive/coarse/DPR2 emulation covers319,360,390,640,641,768,820,821,1000,1001,1440,1920 in both themes; additional short/tall/landscape cases. Real CDP mouse/pen/touch/keyboard events, actual background-tab hiding, native no-JS link navigation and pricing/back were exercised. One persistent mascot canvas/runtime, no duplicated GLB on a navigation, no normal-route browser exceptions or off-origin page requests in recorded runs. Hidden/offscreen/static field draws stop; explicit theme/resize frozen redraws are allowed.

Firefox 155 produced limited local homepage1440×900 and pricing390×844 screenshots. The first snap-private `/tmp` profile attempt failed; a task-owned profile under Firefox’s allowed common directory worked. Optional GTK-module warnings are retained. This is not a Firefox interaction/performance audit. Safari, physical mobile, real screen reader and exhaustive BFCache/zoom/eviction tests were unavailable/unrun. No cross-browser/CWV or release claim.

## Performance and review evidence

See [the measured comparison](performance.md), raw `baseline-performance.json`, `first-final-performance.json`, `final-performance.json`, and the diagnostic profile JSONs. Dense desktop Canvas2D work materially regresses matched baseline page FPS; the field alone also misses the target. Caching improves CPU draw cost but does not satisfy Hero’s sustained30 fps floor. Further renderer architecture/worker or GPU-backend investigation would require a separately authorized follow-up; no backend/quality change was made here. Existing unrelated user/browser processes were not terminated to manufacture an isolated host result.

Final screenshots:

- [Hero desktop light](../evidence/task-013a/cached-final-hero-1440-light.png) · [dark](../evidence/task-013a/cached-final-hero-1440-dark.png) · [mobile light](../evidence/task-013a/cached-final-hero-390-light.png) · [dark](../evidence/task-013a/cached-final-hero-390-dark.png).
- [CTA desktop light](../evidence/task-013a/cached-final-next-move-1440-light.png) · [dark](../evidence/task-013a/cached-final-next-move-1440-dark.png) · [mobile light](../evidence/task-013a/cached-final-next-move-390-light.png) · [dark](../evidence/task-013a/cached-final-next-move-390-dark.png).
- [Pointer](../evidence/task-013a/hero-pointer-1440.png) · [landing](../evidence/task-013a/hero-landing-1440.png) · [CTA attention](../evidence/task-013a/cta-attention-1440.png) · [focus](../evidence/task-013a/cta-focus-1440.png) · [no-JS](../evidence/task-013a/fallback-nojs-390.png) · [reduced](../evidence/task-013a/fallback-reduced-390.png).
- [Footer desktop light](../evidence/task-013a/cached-final-footer-1440-light.png) · [mobile](../evidence/task-013a/cached-final-footer-390-light.png) · [seam pixels](../evidence/task-013a/seam-pixels-footer-comparison.json).

Actual browser recordings (capture timestamps/cadence recorded separately from normalized30 fps encoding; mobile is emulated): [desktop journey](../evidence/task-013a/home-1440-journey.mp4), [mobile journey](../evidence/task-013a/home-390-journey.mp4), [desktop Hero](../evidence/task-013a/hero-1440-interaction.mp4), [mobile Hero](../evidence/task-013a/hero-390-interaction.mp4). `recordings.json` and `hero-recordings.json` contain ffprobe metadata; decode validation is recorded separately. They are live screencasts, not generated animation.

Local review:

```sh
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
```

Task execution used loopback-only `pnpm preview --host 127.0.0.1 --port 4173 --background`. Task-owned preview/browser shutdown and final port checks are recorded in `shutdown.json`. No Git publication, deployment or deferred work.
