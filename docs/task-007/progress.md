# Task 007 — Feature Carousel (Concept 03) progress

Private working record for the sequential implementation of the Feature Carousel after The Shift. Work proceeds through checkpoints 01–07; each gate is recorded before the next begins.

## Authority and constraints

- Approved reference: `references/lunes-feature-carousel-concept-03.html` — SHA-256 `ae41f15dddfff96298ccc2a48b97447fe5f49806b7049d677efc776a68f20643` (verified, kept untracked and unmodified). Use behaviour only; no embedded atlas, review toolbar, or prototype status copy.
- No dependency additions: `package.json` and `pnpm-lock.yaml` stay byte-identical. No Git commits/pushes/PRs/deploys, no remote assets/services, only local loopback preview.
- Canonical mascot assets, clips, rig, Blender/source repository and product app remain untouched. One page-level persistent `MascotRuntime` remains the sole live renderer across Hero, The Shift and the gallery.
- Preserve all Task 003–006 approved Hero, Shift, Ember Grid, journey, motion-mode, accessibility and fallback behaviour. Stop after Task 007; Task 008 is out of scope.

## Checkpoints

### Checkpoint 01 — Baseline, reference & architecture — PASS

- Baseline commit `e88b8238ede5c66b207db5e21f35c3f612a48e45`; only untracked baseline file was the approved reference.
- Baseline `pnpm check`: PASS, 38 files, 0 errors/0 warnings/0 hints (`docs/evidence/task-007/baseline-check.txt`).
- Baseline `pnpm build`: PASS, one static page; only the existing >500 kB lazy Three.js runtime chunk warning (`docs/evidence/task-007/baseline-build.txt`).
- Protected baseline manifest: all 342 tracked files hashed in `docs/evidence/task-007/protected-baseline.sha256`; dependency/public asset/runtime subset in `docs/evidence/task-007/baseline.sha256`; reference digest in `reference.sha256`; commit/status recorded alongside.
- Baseline review screenshots: `baseline-desktop-hero.png`, `baseline-desktop-shift.png`, `baseline-mobile-hero.png`, `baseline-mobile-shift.png`.

Architecture decisions:

- **Section composition:** add `src/components/sections/FeatureCarousel.astro` after `<TheShift />` and before `<MascotJourney />` in `src/pages/index.astro`. Exact eyebrow/heading/intro/6 numbered captions/descriptions; six blank `.demo` surfaces as accessible `role="img"` boundaries (no mock UI/charts/logos/stats/controls); three approved tones with light/dark gradients; 4:5 card geometry; top-right 44×44 chevrons with approved elliptical surfaces; no bottom controls/progress/dots/slider or artificial trailing prototype element.
- **Rail & Butterflow:** `src/lib/motion/butterflow-controller.ts` owns measured rail geometry (`railMax = scrollWidth - clientWidth`), native sticky stage, scroll mapping `cardTarget(i)=railMax*i/(cardCount-1)`, manual-input rebase, native horizontal scrolling, scroll/button/keyboard destinations, cached geometry and one gallery scheduler. `src/lib/motion/feature-carousel.ts` owns DOM controls/modes/card-hopper timeline on top of the rail. Closed-form critically damped spring `omega=15`, settle `<0.35px` and `|v|<3px/s`, write threshold `0.02px`, bounded `dt`, latest-destination semantics, no wheel hijack/scroll lock/CSS smooth scroll stacking.
- **Mascot bridge:** `src/lib/mascot/gallery-adapter.ts` exposes local gallery anchors, requested/settled/hop state and cached geometry to the existing journey controller. `mascot-journey-controller.ts` stays the sole runtime lifecycle/active-section/clip/attention owner, extended from Hero→Learn to Learn→Gallery hidden passage, edge reveal, one restrained gallery arrival, and adjacent Card Hopper hops. Card-hop runtime playback uses narrow optional playback-rate support on the existing authored `A05_HOP_780` path; no canonical clip data/source changes. Wrapper owns horizontal travel, bounded extra lift top-up and orientation only (no double vertical arc).
- **Modes & lifecycle:** expressive full; quiet linked/restrained without elaborate hops; paused freezes spring/mascot animation while preserving navigation; off/reduced (reduced wins) drops sticky sequence/hopping/continuous mascot rendering for manual native horizontal browsing, immediate navigation and static approved artwork. Carousel remains usable when the mascot runtime fails. Suspended offscreen/hidden, generation/token guarded, geometry refreshes on resize/fonts/breakpoints/DPR/theme, single runtime/canvas/GLB/rig/clips invariants preserved.

Checkpoint gate: PASS — baseline, reference digest, protected hashes and implementation boundaries fixed before any source change.

### Checkpoint 02 — Copper Gallery layout — PASS

`FeatureCarousel.astro` and `index.astro` add the semantic section and six empty demo boundaries. `node /tmp/opencode/layout7.mjs` against the production preview verified 320–1440px (nine widths), no page overflow, six empty surfaces, 4:5 geometry and 44px buttons. See `checkpoint-02-layout.jsonl` and light/dark/no-JS PNGs. Check/build passed (42 files, one page). Next: cap rail travel to reachable page scroll on tall screens; the 390×900 sample has 1529px available for 1582px of rail.

### Checkpoint 03 — Rail and controls — PASS

`butterflow-controller.ts`, `feature-carousel.ts`, `gallery-adapter.ts`, `hero-motion.ts` and gallery CSS implement measured sticky/fallback travel, one spring and logical destinations. Capped endY by page height without forced scrolling. Kept sticky geometry during pause; immediate navigation shares the same targets in every mode. `pnpm check` clean, `pnpm build` passed. `node /tmp/opencode/gallery-rail-test.mjs` (`checkpoint-03-rail.log`) reached 1010, returned to 808 on Previous and reached 1010 after five rapid Next clicks. Intermediate samples are time-dependent. Next: connect the journey and validate integrated timing and responsive endpoints.

### Checkpoint 04 — Learn to Gallery — PASS

Extended `mascot-journey-controller.ts` and the local adapter. The Learn edge conceals the live stage; a minimum 24px interval separates concealment and reveal when the reference intervals overlap. `node /tmp/opencode/live7.mjs 04` passed at 1440×900 and 390×844: zero active loops and stable frame count during passage, reveal plane within 1px, one runtime and asset set, no static double, return to Learn. See `checkpoint-04-*`. Check clean; build passed. Next: synchronize adjacent travel to the runtime clip.

### Checkpoint 05 — Card Hopper — PASS

`runtime/motion.ts`, `runtime/runtime.ts` and the journey controller use opt-in gaze and bounded clip-local rate. The wrapper subtracts measured root lift. `pnpm check` and build passed. `node /tmp/opencode/live7.mjs 05` verified 1→2→3→4→5→6 then 6→5→6 on interrupted reverse in both viewports. Eight each of hopstart/takeoff/apex/landing/settled including arrival. See `checkpoint-05-*-results.json` for frame samples. The adapted Task 006 CDP sweep (`reg7.mjs regression`, Learn measured instead of page end) passed 55/55. Next: lifecycle, fallback and mode matrix.

### Checkpoint 06 — Lifecycle and recovery — PASS

Updated the rail, carousel, adapter and journey, narrowing runtime options to `hop`. A resize test exposed a pending spring scroll event overriding Home. Geometry refresh now recognizes its own clamped position and rebases the destination. Native horizontal input retains ownership until vertical or explicit navigation resumes. `node /tmp/opencode/matrix7.mjs` passed 19/19 after the fix, including pause/resume, hidden tab simulation, quiet, reduced/off, DPR2, context restoration, failed GLB, keyboard, native input and five vertical endpoints including unpinned 1440×600 (`checkpoint-06-validation.log`). Check/build passed. Remaining: final recordings, integrity and report.

### Checkpoint 07 — Evidence and execution report — PASS

Added the [execution report](README.md) and `docs/evidence/task-007/checkpoint-07-*`. `pnpm check` (42 files, zero diagnostics), `pnpm build` (one page, existing chunk warning), `git diff --check` and reference SHA-256 passed. 337/342 baseline files identical; the five integration changes are listed in `checkpoint-07-integrity.txt`. Dependencies and canonical assets match.

`native7.mjs` verified no-JS, touch, keyboard exit and reload at x=670/card 3. `loading7.mjs` passed five delayed-load, threshold and mode checks. `record7.mjs` and ffprobe verified 1440×900 and 390×844 recordings with all five forward steps, one mascot canvas/asset set, Hero pulse 0.35 and no exceptions. The rapid mobile return interrupted a second Learn hop before settlement. Desktop active measured 55.0 fps versus 55.7 at Task 005; full measurements are in the report. `pnpm exec astro preview stop` stopped PID 105806; `ss` confirmed port 4173 clear. No outstanding implementation blockers. Stopped at Task 007.
