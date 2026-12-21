# LUNES — WEBSITE TASK 013 EXECUTION REPORT

Overall **PASS — scoped local technical validation**. Visual/founder approval and release readiness are separate. Implemented Final CTA / Copper Eclipse / Breathing Light / The Little Host / Seamless Fusion on the homepage. Existing Afterglow rendering sources, pricing, prior sections, runtime assets and dependencies remain unchanged. The evidenced homepage ownership compatibility exception is detailed below.

Baseline: `449b8148d6d4f20387fd5e13ffb9ac20f73a94e1`, branch `main`. No reset, checkout, commit, push or deployment. Founder-supplied Task 013 prompt/reference files were already untracked; no conflicting source edits. Baseline check: 0 errors, 0 warnings, 17 existing hints; both routes built with existing >500kB chunk warning. Final check: **0 errors, 0 warnings, 17 hints**; final build: **two routes**, same chunk warning. A first final check had one unused import hint in a new evidence script; removed only that unused import, preserved its log and reran check.

All evidence paths in the checkpoint table are relative to [docs/evidence/task-013](../evidence/task-013/). [Progress](progress.md) records sequential gates, decisions and preserved failures.

| Gate | Status | Evidence |
|---|---|---|
| CP01 Baseline/reference | PASS | baseline-git.txt; baseline-hashes.json; baseline-check.txt; baseline-build.txt; baseline-smoke.json; baseline-*.png; reference-integrity.json |
| CP02 Copper Eclipse composition | PASS | composition.json; composition-final.log; composition-*.png; static-output.json |
| CP03 Breathing Light/button | PASS | light.json; light-final.log; cta-hover.png; cta-focus.png |
| CP04 CTA-local fusion | PASS | fusion.json; fusion-*.png; seam-pixels.json; footer-final-comparison.json |
| CP05 Little Host/ownership | PASS | journey.json; attention-crossings.json; attention-crossings-final.log; fallbacks.json; ownership-before-guard.json; ownership-guard.patch |
| CP06 Responsive/accessibility/lifecycle | PASS | responsive.json; lifecycle-navigation.json; contrast.json; fallback-*.png |
| CP07 Final verification/evidence/stop | PASS | final-check.txt; final-build.txt; source-integrity.json; performance.json; payload.json; recordings.json; shutdown.json; artifacts.json |

**Reference and fidelity**

Authoritative private reference: `references/lunes-final-cta-concept-02.html`, verified SHA-256 `884a9cad73025bcf4e28bf9d997bfa325808548df5166fcd2233a606a6f9414f`. All supplied references remain private outside public/dist. Original asymmetric SVG paths/gradients are retained with unique `lunes-cta-ce-*` IDs; no replacement artwork. Original embedded 128×128 grain matches supplied tile exactly, copied losslessly: **64,048 bytes**, SHA-256 `709cb62b3107bcc7b74ab447bd462a8f16c0a8046bd5940f9d5f19f191071aed`. No optimization/re-encoding.

Original panel geometry, graphite/copper materials, edge, negative space, typography settings, spacing, responsive 1000/820/360px rules and 16s illumination are scoped to the CTA. Real MuseoModerno/TASA Orbiter replace lab fallback fonts as instructed; canonical live/static assets replace raster lab poses. Text wraps naturally with real font metrics; the deliberate heading lines remain intact. A trailing word separator preserves the accessible heading text “Make your next move.” without changing its two-line visual composition; final composition checks reran. No visual redesign. Standard/WebKit mobile masks use matching approved stops; unsupported masks receive only a local static material gradient.

The only geometry adaptations are transparent camera framing and actual scroll-corridor sizing, including reserving concealment within maxScroll for tall viewports and snapping contact at the .995 settle threshold. These implement the approved live-runtime integration, not new footer choreography.

**Exact changed production files**

- `src/components/sections/FinalCta.astro` — new semantic static section, approved material/SVG/grain, content, local responsive/motion styles and lifecycle mounting.
- `src/assets/copper-eclipse-grain.png` — original local tile.
- `src/lib/motion/copper-eclipse.ts` — finite pointer-light controller.
- `src/lib/mascot/final-cta-adapter.ts` — cached geometry and finite button attention.
- `src/pages/index.astro` — import/insert FinalCta after HomepageFaq and before MascotJourney; existing footer slot identical.
- `src/lib/mascot/mascot-journey-controller.ts` — new CTA phases, clip/contact/sizing, hop/attention, static ownership and subscriptions.
- `src/lib/motion/homepage-footer-rider.ts` — authorized homepage ownership compatibility gate only.

Task documents: `docs/task-013/README.md`, `docs/task-013/progress.md`; task evidence/scripts/captures are inventoried in `artifacts.json`. Supplied prompt/references are unchanged. `source-diff.patch`, `source-integrity.json` and `final-hashes.json` record exact changes. **119 existing source/public/reference/config/dependency files match baseline**, with only the three listed existing integration files changed and four new production files. Seven accessible canonical Blender/manifest files also match baseline. Canonical animation project digest matches its animation-05 manifest; no separate Task 013 archive manifest was supplied, so no nonexistent archive verification is claimed. Existing evidence files remain intact.

**Native action, light and fusion**

One h1 on the page; new title is h2 with section/label IDs. Exact approved copy, orange period and a single native same-tab `/pricing` link. Mouse, Enter, real touch emulation and no-JS clicks navigate normally; actual browser history back returns to `#next-move`. No interception, fake action panel, new commercial claims or decorative focus target. Focus ring remains visible.

CSS breath duration measured **16000ms**, stationary SVG/grain, approved screen overlays/keyframes. Pointer uses 2.1/s damping, dt cap .05s and .002 convergence threshold; target opacity .85, default .75/.48. Measured settled opacity .848 and zero new light callbacks after convergence. Exit fades below .003. Pause freezes CSS phase and pointer properties; resume has no catch-up. Quiet/off/reduced, hidden/offscreen and teardown stop decorative callbacks. Coarse input clears stale pointer light while eligible ambient CSS continues. Real hidden-tab tests, idempotent remount and shared theme/pause persistence passed. No new preference/UI/storage.

Fusion fades the **material group only**; text and mascot remain unmasked. Zero CTA/footer gap or overlap. Last-row pixels at eight widths × both themes differ from the canvas by at most **one RGB level**, and rows below match canvas exactly (`seam-pixels.json`). Footer top colors are the existing light/dark canvas. No footer selector overrides, new padding, overlay or footer animation.

**Little Host and ownership exception**

Same persistent MascotRuntime, canonical renderer/assets and authored `A05_HOP_780`; no second instance, canvas, clip or asset fetch path. Visible width 96px desktop / 72px at ≤820px; measured canvas squares 137.0625 / 102.796875px. Existing neutral visible fraction and ground coefficient align contact within **.004px** at settle.

Three forward/reverse journeys (1440×900, 390×844, 1440×1400), **147 samples**, show clipped departure from actual FAQ ledge, fully concealed/suspended corridor, local fold reveal, one authored arrival hop, CTA idle/exit and original footer handoff. Actual hop event sequence is hopstart → takeoff → apex → landing → settled, using unchanged 110/345/580/780ms markers with frame scheduling. Finite mouse/keyboard attention uses actual button geometry for ~650ms, ≤3° lean and neutral return, without triggering another hop or delaying navigation. Genuine reentry, rapid skip, interrupted arrival/reentry, actual mid-hop pause/resume and resize cancellation passed. Reverse retains FAQ selection and does not replay arrival.

`ownership-before-guard.json` proves **40 conflicting samples**: CTA eligibility false but live root already reparented into the footer, whose existing owner selector hid the CTA stage. The bridge now consults the journey eligibility signal in addition to original intersection/live checks, returns the same root when revoked, and gates the existing rider visibility/presentation contract and fallback. Same reparent destinations and original behavior once footer eligible. Pricing has no homepage origin and remains unaffected. No changes to Afterglow drawing, surface equations, rider contact, lighting, wave motion or runtime internals. `ownership-guard.patch` is the exact exception. The existing bridge had persistent listeners; the new observation uses its existing observer architecture.

Direct hash/restoration, skipped entry and quiet/reduced/off/paused modes settle without replay. Paused/reduced/off/no-JS initial states request no live assets. Blocked asset loading uses canonical static fallback. Actual context loss retains the same runtime/canvas and its fallback. No-JS retains the existing separate static-anchor convention; shared travel is not claimed without JS.

**Responsive, accessibility and focused regressions**

Chrome **159.0.8154.107**, local Linux desktop and browser emulation. Eleven widths (319, 360, 361, 390, 768, 820, 821, 1000, 1001, 1440, 1920) × two themes plus short desktop, landscape touch, DPR2 and 720px reflow: **26 cases**, no overflow or content/host collisions. 720px reflow is equivalent to 1440px at 200%; browser-toolbar zoom was not exercised. Local background samples at 0/8s light extrema: kicker ≥8.32, heading ≥12.87, support ≥9.64; button gradient endpoint minimum 5.25. Focus outline, 2px lift and 8° arrow measured. Normal exercised routes record no runtime exceptions; expected blocked-load/context-loss cases are separate.

Executed existing assertions with only evidence output paths changed: playback clock **19/19**, sequential Ember loops **8/8**, manual hover override **4/4**, FAQ interaction **38 checks**, FAQ actual-hop interruption and crossing suites. Equivalent browser smoke covers Hero hop/landing; Shift/gallery/tabs/guide/grid/FAQ ownership; Product Tabs selection; Task 009A local pause surviving shared pause/resume; shared header and pricing Plan 02 interaction/footer/reverse. No full historic benchmark rerun. Task 011 remains historically **PARTIAL** and accepted; its synthetic mock harness failure and deferred footer issues are not relabelled or repaired. Historical full suites not run are not claimed as passing.

Untested: Safari/Firefox, physical devices, real screen readers, exhaustive BFCache eviction and toolbar zoom. Synthetic persisted pagehide/pageshow is labelled separately from real history back and actual hidden-tab tests. Contrast sampling is focused, not a full accessibility certification.

Preserved failures include initial fine-pointer-ineligible headless test, too-coarse tall-corridor sampling, contact threshold offset, the demonstrated ownership race, and harness declaration/process-filter faults. Production changes addressed only the demonstrated scoped contact/ownership integration issues. Headful desktop Chromium correctly reports a fine pointer; no production input override was introduced.

**Measured performance and payload**

Verified renderer: `ANGLE (Intel, Mesa Intel(R) HD Graphics 620 (KBL GT2), OpenGL 4.6)`. Production preview, local desktop Chrome, DPR1; mobile is viewport/touch emulation. Active desktop includes real pointer motion, then convergence. One runtime/canvas throughout; all samples had **zero observed long tasks and layout shifts**, and no external site requests.

| Sample | Duration | Mean FPS | Mean / median / p95 / max interval (ms) |
|---|---|---|---|
| desktop-active | 30.010s | 59.45 | 16.816 / 16.70 / 16.80 / 100.00 |
| desktop-static-paused | 10.007s | 60.06 | 16.666 / 16.70 / 16.80 / 16.80 |
| mobile-emulated-active | 10.011s | 59.84 | 16.694 / 16.70 / 16.70 / 33.30 |
| footer-handoff | 5.016s | 59.01 | 16.948 / 16.70 / 16.70 / 33.40 |

Desktop callbacks: app/runtime 1785, finite pointer 1669, measurement probe 1785; static paused app/light callbacks **0/0**. Mobile light callbacks **0**, existing runtime 600. Footer sample app callbacks 594 across 297 probe frames (existing runtime + landscape); CTA light **0**. Separate convergence test proves no continuing pointer loop after settlement. Browser RAF intervals are not GPU draw timings or field CWV. The 100ms worst interval remains reported despite zero observed JS long tasks; sustained target ≥30fps is met, near 60 is aspirational.

An initial desktop sample overlapped final build work and averaged 55.99fps (p95 33.3ms); retained in `performance-first-with-build.*`. Repeated only desktop/static samples after checks/builds finished, with no optimization changes. Mobile/footer samples ran after that build had finished. `performance.json` combines these qualified samples; raw attempts remain.

| Built aggregate | Raw byte delta | Gzip byte delta |
|---|---|---|
| .js | +8,720 | +3,424 |
| .css | +8,323 | +1,496 |
| .html | +6,900 | +1,219 |
| .png | +64,048 | +58,145 |

Grain accounts for the PNG increase. Existing GLB/rig/clips/fonts remain unchanged; one canonical asset request per resource in measured page load, no second-runtime requests. `payload.json` records before/after raw and deterministic gzip totals; `performance.json` includes actual encoded/transfer/decoded resource sizes from loopback. These are not production CDN transfer claims.

**Protected Afterglow and screenshot comparison**

All these hashes match before/after exactly (additional controls, pricing files, assets and earlier sources are covered by the complete inventory):

| Protected source | SHA-256 |
|---|---|
| `src/components/layout/SiteFooter.astro` | `89676286e1cb1176cec8c41ef735c85452a40a20abcf1b6a314ed9f1dd8dfd04` |
| `src/styles/afterglow.scss` | `200cbd5df323429cc0d0457ce5f55ea15530003d55c6ee100f822ec7ea53f247` |
| `src/lib/motion/afterglow.ts` | `64f7caa03ac072ba37b027dcbf53e803366a90c4c2c6471dc40121f8fc310149` |
| `src/lib/motion/global-motion.ts` | `589f179db3348651d25c0cefff5ae0fb5e5d7a96e380d63e7e4f7ad643e698a9` |
| `src/pages/pricing.astro` | `b066f720678bf1e6ac68dfafc949a6e9e5e547ace7bdbb62c06534d81fa3d18d` |

Both routes retain exact footer width/height, landscape offset/height and existing 72px desktop content padding. Paused comparisons align by footer top/landscape with the same fonts, viewport and theme. Full captures are **not pixel-identical**: fractional document-row alignment changes antialiasing/gradient samples, and mobile captures include changed preceding content. Static footer content crop mean absolute RGB differences are **0.115–0.219/255** in final comparisons. Actual full differing-pixel counts/crops are recorded in `footer-final-comparison.json`; no pixel identity claim. Original footer behavior when owning the runtime is retained; deferred contact/travel/stability work is untouched.

**Actual captures and recordings**

Stills: `final-{319,360,390,820,821,1000,1001,1440}-{light,dark}.png`, `composition-*.png`, `fusion-{1440,390}-{light,dark}.png`, `arrival-*`, `partial-clip-*`, `fallback-*`, `context-loss.png`, `cta-hover.png`, `cta-focus.png`. Review frames extracted from actual footage are `recording-*-review.png`.

| Real browser capture | Captured frames | Capture timestamp span | Encoded frames / duration |
|---|---|---|---|
| [1440px recording](../evidence/task-013/home-1440-journey.mp4) | 399 | 13.349979s | 434 at 30fps / 14.466667s |
| [390px recording](../evidence/task-013/home-390-journey.mp4) | 718 | 13.149971s | 401 at 30fps / 13.366667s |

Both recordings show FAQ → CTA reveal/hop → finite button attention → unchanged footer handoff → reverse. Arrival/handoff datasets confirm one hop and original footer ownership. Actual CDP browser frames were encoded with ffmpeg, not reconstructed poses. H.264 at native viewport size; output cadence normalized to 30fps with concat durations, so encoded length differs from capture timestamp span. ffprobe metadata is in `recordings.json`; full ffmpeg decode completed without errors (`recording-*-decode.log`).

**Preview, shutdown and stop**

To review locally: `pnpm build`, then `pnpm astro preview --host 127.0.0.1 --port 4173 --background`; open `http://127.0.0.1:4173/#next-move` and `/pricing/`. Manage with `pnpm astro preview status`, `pnpm astro preview logs`, `pnpm astro preview stop`. No dev server was needed.

Task preview originally used PID 119457. On resumed final reporting it and all task-profile browsers were already absent; `astro preview stop` confirms no running preview. Ports **4173, 9463 and 9464 are closed**, verified in `shutdown.json`; no unrelated process was terminated. Final hashes reverified against current workspace.

No Task 011A, deferred improvements, Task 014, new dependencies/package/lock changes, commit, push, PR, deploy, public upload, paid call, cloud change or product-app access. Both routes remain private/noindex; no reference toolbar/review assets or test-only instrumentation leaked into dist. Implemented, validated, reported and stopped.
