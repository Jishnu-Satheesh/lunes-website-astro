# LUNES — Website Task 009 · How It Works (Concept 03)

Implementation reference for the approved How It Works section added after Product Tabs. All checkpoints 01–07 are recorded in [`progress.md`](progress.md); structured/visual evidence lives in [`docs/evidence/task-009/`](../evidence/task-009/).

**Status:** technical implementation and validation PASS. **Visual approval pending founder review.** This document is not release approval and no Git write, deployment or publication was performed.

## Provenance and source precedence

- Approved reference: `references/lunes-how-it-works-concept-03.html`, SHA-256 `3d9f11de5c3267e77371dc9d2aae0f0809e39a8f8ee27a67bced108bb933ad8b`. Verified unmodified and kept private outside `public/`/`dist/`. Optional reference stills (`references/how-it-works-concept-03-{desktop,dark,mobile}.png`) were used only for visual review.
- Baseline: commit `bb7773e3d1c4f56360a9bf9ed39236a10185e560`; previous Task 003–008 implementation preserved. Source precedence applied: task instructions > approved Concept 03 > Task 008 > existing design contracts. Concepts 01/02 were not used where they differ. The prototype review toolbar, duplicate Product Lens context, artificial trailing spacer, embedded pose-atlas frames, development text and fallback-font assumptions were not shipped.
- Ember Trace is rejected and was not implemented: no SVG trace, perimeter path, keyframes or continuous active-card animation; no separate progress bars, counters, bottom prev/next controls or visible playback buttons were added.

## Changed files and ownership

| Path | Role |
| --- | --- |
| `src/components/sections/HowItWorks.astro` | Semantic section, exact copy and nine steps, blank demo boundaries, static guide artwork, responsive/theme/reduced-motion SCSS, progressive-enhancement host and lazy script entry. |
| `src/lib/motion/how-it-works.ts` | Progressive enhancement, scenario/step controls, ARIA state/descriptions/status, local geometry cache, eligible-time playback state machine, scoped events. No runtime ownership. |
| `src/lib/mascot/how-it-works-adapter.ts` | Narrow bridge exposing cached local guide/selector/active-step geometry, state snapshot and scoped events to the journey controller. No runtime ownership. |
| `src/lib/mascot/mascot-journey-controller.ts` | Narrow fifth `guide` zone extension: departure/occlusion/reveal/arrival phases, single runtime sizing/lifecycle, guide gaze/expression/lean, one arrival hop, reactive glance/step/proud behavior; existing Hero/Shift/gallery/Product Tabs handling retained. |
| `src/pages/index.astro` | Minimal placement of `<HowItWorks />` immediately after `<ProductTabs />` and before `<MascotJourney />`. |
| `docs/task-009/`, `docs/evidence/task-009/` | Progress record, this reference and proportional evidence. |

The unchanged `MascotRuntime` remains the only WebGL/rig/pose renderer and owns one page-level runtime/canvas across Hero → Shift → Gallery → Product Tabs → How It Works. No canonical mascot/workspace, dependency manifest, lockfile, platform, roadmap, prior section or Task 010 change was made.

## Copy and layout contracts

- Section `#how-it-works` (`aria-labelledby="how-heading"`) starts with kicker “How it works”, H2 “Start with your brand.” / muted second line “Build on every move.”, and intro “From the first understanding of your business to the next marketing decision, see how the pieces work together.”
- Three journeys with exact approved names/supports and nine steps (titles/descriptions in `HowItWorks.astro`):
  - **Establish your brand** — support “Give Lunes the context it needs.” Steps: 01 Share your business context. 02 Review your Brand DNA. 03 Approve your foundation.
  - **Run a campaign** — support “Take an opportunity into action.” Steps: 01 Find a direction. 02 Plan and create. 03 Review and approve.
  - **Learn and improve** — support “Make the next decision better informed.” Steps: 01 Observe performance. 02 Understand what happened. 03 Shape the next move.
- Every demonstration surface is an intentionally blank boundary (`[data-how-demo]` / `.how-blank` / `[data-how-media]`); no product UI, data, claims or faux screenshots were invented. No-JS keeps all three journeys, nine steps and the static guide artwork readable (scenario list/help/actions remain hidden initially; enhancement inserts real controls into existing structure).
- Layout: 1600px max outer, 1240px inner; desktop padding `clamp(92px,10vw,144px)` / `clamp(100px,10vw,144px)`; workflow grid `minmax(220px,.93fr) minmax(0,3fr)` with `clamp(24px,3vw,44px)` gap and `clamp(110px,10vw,145px)` top margin; 3-column step cards, demo `aspect-ratio: 1/1.05`, radius 22px. ≤1000px (tablet): single-column workflow, 3-column scenario selectors, single active panel. ≤640px (mobile): `76px 20px 90px` padding, stacked selectors/steps, 4:3 demos, radius 20px, 72px guide. Both themes use existing canvas/ink/muted/line tokens.
- Measured production geometry (1440×900 / 390×844): no horizontal overflow (`scrollWidth === innerWidth` at all tested widths 319–1920), one canvas, 3 tabs, 9 steps, 9 blank demos, zero section `<svg>`, zero settled animations, six visible native controls (3 scenario tabs + 3 step captions in the active panel); 3 remaining sr-only action-description spans are not visible controls. Reduced/off/shared-paused disable transitions; no reduced playback advances.

## Ember Fill and eligible-time playback

- The fill is a single primitive on `.how-scenario::before` (absolute inset, inherited radius, `z-index:-1`, `transform-origin:left center`, `transform:scaleX(var(--how-progress, 0))`, transitions disabled under reduced/off/shared-paused). Approved gradients are light `linear-gradient(105deg,#F2C8AC,#F6D8C4)` and dark `linear-gradient(105deg,#624031,#50362B)`. Only the selected scenario receives progress; other tabs stay at zero/opacity 0.
- Progress formula: `clamp01((step + elapsed / 4200) / 3)`, so 4,200ms per step and 12,600ms eligible time per full journey; completion pins exact `1`. Progress writes are quantized and only happen when the visual value changes, avoiding per-frame layout work.
- Eligible time (not wall time) advances only when playback intent is true, motion is expressive (not reduced/off/manual), shared pause is false, the document is visible, the workflow is intersecting, and the active step is visible. Frame deltas are capped at 70ms and never catch up while hidden/offscreen/suspended; the local rAF loop stops on completion, pause, suspension, hidden tab, off/quiet/manual or reduced/off preference.
- Playback state machine:
  - **Ready/static** → first qualifying desktop entry on fine-pointer viewports `>1000px` in expressive, unpaused motion and with active step visible starts one first-entry autoplay (`howAutoplay=played`). ≤1000px or coarse-pointer viewports skip autoplay; mobile waits with zero eligible drift while the active step is offscreen and resumes without forcing scroll.
  - **Playing** advances elapsed time; shared pause, scroll-away/offscreen, hidden tab or inactive active-step suspends/freezes without catch-up. Leaving and returning to the section after completion does not auto-replay.
  - Selecting the **current playing** scenario pauses (retaining elapsed/step). Selecting it again resumes; when completed, selecting it replays from step 01/zero fill and starts. Selecting a different scenario switches/reset to step 01, zero elapsed/fill and starts (when not manual). Clicking a step caption selects that step at the corresponding third and starts (or resets completion); keyboard activation has the same semantics.
  - Completion holds step 03 and full fill; completion shows the existing `proud` expression briefly (~1.2s) then relaxes. Genuine completion only; no auto-next journey or loop.
  - Reduced motion (`prefers-reduced-motion: reduce` or `data-motion=off/reduced`) and quiet/off behavior remain static/functional selection with zero timed advance; shared pause/motion changes tear down or restore live state safely. Reduced never auto-resumes on release.

## Accessibility and active-step visibility

- Native `<button>` elements are created progressively for scenarios (`role=tablist` labelled “Marketing journeys”, tabs with `aria-selected`, roving `tabindex`, `aria-controls`, unique IDs, panels `role=tabpanel` + `aria-labelledby`) and for step captions (`aria-label` “01 Share your business context.” etc., `aria-describedby` pointing to the step description, `aria-current="step"` on the active caption). Arrow keys move roving focus/selection; Home/End supported; Space/Enter activate natively. Inactive panels are `hidden` only after enhancement; no-JS remains fully readable.
- Help text (`#how-journey-help`) describes the current-scenario pause/resume/replay and caption action; accessible action descriptions are updated in the three sr-only spans under `[data-how-actions]` for selected/non-selected/playing/paused/waiting/complete/static states. The polite `role=status` live region announces only meaningful transitions (not per-frame progress). Focus is preserved, no forced scrolling, 44px minimum caption targets.
- Active-step visibility is measured from cached local geometry (invalidated on resize/fonts/layout/breakpoint/selection/reset); offscreen active steps suspend eligible time and mobile wait states; geometry reads are batched, and the workflow scheduler stops when settled/hidden/offscreen.
- Contrast checks (shipped colors, WCAG relative luminance): light ink on fill start/end 10.44/11.89; light muted on fill start 5.17; active number chip light 5.24 / dark 9.73; existing theme tokens retained.

## Workflow Guide, single runtime and coordinates

- **Fifth destination:** Product Lens departure uses unchanged 110px desktop / 80px mobile anchor (`157.047px` / `114.219px` rendered square), starts when the real `[data-lens-showcase]` top crosses 42% of viewport (`max(150px, 28vh)` smoothstep), translates down `1.12 × side`, and clips geometrically with `inset(... bottom)` against the frame top. At full concealment (`guide-hidden`) the stage is offscreen, runtime suspended and resized while occluded to the guide silhouette, with no visible teleport or duplicate character.
- **Guide scale/anchor:** guide CSS anchor is 96px desktop / 72px mobile wide (`height = width × 0.9782126885656006`); rendered square side is `visibleWidth / (1.99612 / 2.85)` = `137.066px` desktop / `102.800px` mobile. Desktop selector alignment measured at selector top 480.66px viewport / 6920.66px document, ground 482.6555 vs selector 482.656 (`-0.0005px`); desktop anchor right 371.203 vs selector 383.203 (12px inset). Mobile selector top ~452.9px viewport, ground +0.008px, 8px right inset; stage sits above selector edge without covering text/controls.
- **Reveal/arrival:** starts from real selector top at 92vh over `min(38vh, remaining scroll)` smoothstep, no artificial spacer; completes without future content. One `A05_HOP_780` hop (takeoff 110ms / apex 345ms / landing 580ms / settle 780ms) triggers at `guideQ >= 0.995`, followed by one blink and restrained wobble, without Hero landing disturbance. Direct entry (`#how-it-works`) resolves immediately at `guide-reveal` (`gq ≈ .580`, no synthetic hop); restored full reveal suppresses the hop. Reverse returns Product Lens ownership and selected tab intact, no lens/arrival hop replay, and stale reactions are consumed. Genuine corridor re-entry re-arms once; threshold oscillation/hidden passes do not replay.
- **Guide reactions:** scoped adapter events drive gaze/expression: step targets from active-demo geometry (desktop samples step 01 `scripted:1.247,-1.002`, step 02 `scripted:1.506,-0.541` `focused`, step 03 `scripted:1.559,-0.360` `curious`), scenario-change two-phase glance (selected scenario then active step) with transient `-1.4° → -2.08°`, pointer tracking returns after 1.8s idle, completion adds `proud` ~1.2s then relaxes. Guide lean: departure 3°, reveal `-3° × (1 - guideQ)`, arrival wobble 2.5°, idle step tilt `(step - 1) × 1.4°`, scenario transient 1.1°. No extra hops or Hero pulses are added by guide reactions.
- **Single runtime/lifecycle:** journey controller remains sole owner of the one `MascotRuntime`/canvas; `HowItWorks` never creates a runtime. Fallbacks (WebGL2 unavailable, import/GLB failure, context loss/restore, runtime dispose/remount) retain static guide/hero art and walkthrough functionality with one canvas on recovery. Resize/breakpoint/theme/shared-pause/hidden-tab/offscreen transitions keep the same runtime and dispose/remount correctly.

## Verification and evidence

| Evidence | Result |
| --- | --- |
| `baseline-*.txt`, `baseline-*.png`, `protected-baseline.sha256`, `baseline-assets.sha256`, `reference.sha256` | CP01 baseline/reference hashes and baseline captures; 586 tracked baseline files checked (only expected `mascot-journey-controller.ts` + `index.astro` changed), 178 asset/canonical-workspace entries unchanged. |
| `cp04-full.mjs`, `cp04-results.json` | CP04 full playback/ARIA state matrix. |
| `cp05-*.mjs`, `cp05-*-results.json` | 21 + 18 checks PASS; guide geometry/arrival/direct/restore/reverse/reactions/mobile. |
| `cp06-*.mjs`, `cp06-*-results.json` | 11 + 12 + 9 + 6 checks PASS (lifecycle, interactions, fallbacks, resize/modes). |
| `cp07-responsive.mjs`, `cp07-responsive-results.json` | 13/13 checks PASS across 12 configurations (319, 390, 640, 768, 1000, 1001, 1440, 1920 both themes; short desktop, landscape, DPR2, coarse desktop) plus `no_page_errors`. |
| `cp07-visual.mjs`, `cp07-visual-results.json`; `cp07-visual-supplement.mjs`, `cp07-visual-supplement-results.json` | 8/8 + 2/2 checks PASS; 34 production screenshots under `docs/evidence/task-009/` (desktop/mobile light+dark journeys, arrived, intermediate/completed fill, static active step, partial departure/reveal, reduced-motion, no-JS; see file names `cp07-*.png`). |
| `cp07-footage.mjs`, `cp07-footage-results.json`, `cp07-footage-{desktop,mobile}.mp4` | 3/3 checks PASS; actual normal-speed CDP screencast of production preview encoded with ffmpeg H.264: desktop 1440×900, 45.53s (326 frames, 30fps, 552,433 bytes) covering Lens departure/hidden/guide reveal/hop, step transition, fill, scenario change, pause/resume, manual step, completion proud/relax, replay, reverse Product Tabs restoration + Liquid Selection; mobile 390×844 coarse, 11.60s (177 frames, 30fps, 102,533 bytes) covering offscreen visibility wait, scroll resume, manual step, scenario change, pause. |
| `cp07-performance.mjs`, `cp07-performance-results.json` | 10/10 checks PASS; see Performance below and JSON for full samples/timelines/network requests. |
| `cp07-payload.mjs`, `cp07-payload-results.json` | 2/2 checks PASS cold-cache production load: one request each for runtime/rig/clips/GLB, 14 subresources, 1,771,154 transfer bytes total, no external requests. |
| `cp07-validation.json`; `cp07-check.txt`; `cp07-build.txt` | Protected hashes/scope/package lock/reference privacy checked; final `pnpm check` PASS 60 files, 0 errors / 0 warnings / 0 hints; final `pnpm build` PASS 1 page (only existing lazy runtime chunk warning). |

### Performance (actual production preview)

Complete samples, timelines, resource entries and per-profile state are in `cp07-performance-results.json` and `cp07-payload-results.json`. Environment: headless Chromium 159 on Linux, **SwiftShader software WebGL** (ANGLE Vulkan SwiftShader), 4 logical CPUs, 1440×900 DPR1 desktop and emulated 390×844 coarse-touch viewport. No hardware GPU, physical-mobile, or field-CWV claim is made. The sampler uses an unwrapped native rAF while a load-time wrapper counts application rAF callbacks/frame. Layout-shift observer ran from document start: one non-input font/badge shift on initial desktop load (CLS 0.00705, `hero-badge`/`site-nav`), zero on mobile and zero during all active profiles.

| Profile (actual sample) | Mean FPS | Frame interval ms mean / median / p95 / max | Long tasks count / total / max | App rAF/frame | State / observed buffer / shifts |
| --- | --- | --- | --- | --- | --- |
| Gallery active (30.23s) | 5.0 | 200.2 / 199.9 / 250.0 / 383.3 | 151 / 30,043ms / 378ms | 1.21 (max 3) | `gallery`, live, 1 canvas 157×157, 0 shift |
| Product Tabs active (30.08s) | 5.0 | 199.2 / 183.3 / 266.7 / 533.3 | 151 / 30,099ms / 525ms | 1.00 (max 1) | `lens-idle`, live, 1 canvas 157×157, 0 shift |
| Product Lens → How It Works → reverse (30.07s; forward 2.8s, arrival at 7.13s, hold to 20s, reverse, selection change at 24.6s) | 7.0 | 142.5 / 50.0 / 366.7 / 466.7 | 105 / 28,432ms / 559ms | 2.61 (max 5) | Guide arrived at 7.13s playing progress .07963, held .29074; lens restored selected tab 2 at 23.4s, Liquid Selection changed tab to 0 at 24.6s; 1 canvas (buffer 137–165 as geometry/tilt changed), 0 shift |
| Desktop walkthrough playback (30.95s sample, then completion) | 4.1 | 246.3 / 200.0 / 400.0 / 850.0 | 123 / 30,086ms / 837ms | 2.02 (max 3) | Progress .04444→.73889 (8,750ms eligible in 30.95s wall); completion at 43,910ms after `playStart` with progress exactly 1, step 03 held, then replay |
| Desktop replay (30.74s) | 4.9 | 205.2 / 199.9 / 266.7 / 583.3 | 146 / 29,813ms / 582ms | 2.01 (max 3) | Progress .02222→.85556 (10,500ms eligible), 1 canvas 137×137, 0 shift |
| Rapid scenario/step (20.20s, 85 actions) | 4.3 | 232.2 / 233.3 / 266.8 / 366.6 | 88 / 19,579ms / 356ms | 2.42 (max 3) | Deterministic final scenario 1 step index 1, playing, 1 canvas 137×137, 0 shift, no invalid state |
| Paused (10.07s) | 5.0 | 201.3 / 183.4 / 266.6 / 566.7 | 50 / 10,025ms / 574ms | 1.04 (max 2) | Walkthrough rAF stopped (runtime loop only), progress drift 0, state paused, 1 canvas 137×137 |
| Offscreen hidden passage (10.03s) | 1.2 | 836.1 / 816.6 / 899.9 / 983.3 | 12 / 10,018ms / 987ms | 1.00 (max 1) | Runtime suspended, walkthrough suspended, progress drift 0, 1 canvas 157×157; one residual rAF from the pre-existing page motion coordinator loop (not runtime/walkthrough) |
| Mobile 390×844 coarse active (30.82s) | 5.6 | 180.2 / 166.7 / 216.7 / 383.3 | 169 / 30,277ms / 386ms | 1.24 (max 2) | Offscreen wait: `suspended`, progress 0, y unchanged, active step not visible; after scroll/explicit play progress .10556→.33333 (2,870ms eligible) then step 02 became offscreen and playback suspended with zero scroll jump; 1 canvas 108×108, scrollWidth 390, 0 shift |

- Eligible time vs wall time: with the controller's 70ms per-frame cap, full 12.6s eligible playback requires 180 advancing frames. At 4.1–5.6 software-rendered FPS that takes ~30–44s wall; the recorded completion reached eligibility exact 12.6s and pinned progress to 1 (earlier footage/visual run completed at ~32.2s wall). The 30s sample may end still playing (as measured here); replay started only after exact completion. Mobile's step 02 offscreen suspension confirms no offscreen catch-up/forced scroll.
- Cold load payload/transfer (`cp07-payload.mjs`, cache cleared/disabled): navigation HTML 7,385 encoded / 41,400 decoded bytes; 14 subresources; total transfer 1,771,154 bytes (encoded body 1,766,654 bytes; decoded 2,959,260 bytes). Server gzip covers text/JS/CSS/JSON; GLB/PNG/fonts ship uncompressed. Key files: How It Works script 6,222 encoded / 19,024 decoded (6,522 transfer); CSS 10,425 encoded / 56,177 decoded; runtime 168,152 / 668,735; GLB 1,343,720 raw; clips 99,478 encoded / 629,759 decoded; rig 2,060 / 5,838; fallback-256 34,771. Core requests were exactly once each (HTTP 200), zero external requests. Built dist totals (22 files): 3,139,820 bytes raw / 1,391,263 bytes gzip-9. The warm performance run's Resource Timing `transferSize` was 300 bytes per revalidated resource (browser cache revalidation), so the cold run above is the authoritative transfer measurement.

Known deviations/limitations:

- Runtime files were intentionally left unchanged. Because unchanged `MascotRuntime` measures its transformed root bounding box on resize, the backing buffer can be slightly larger than the nominal CSS square while the guide is tilted (measured 140×140 vs 137×137 desktop idle, 108×108 vs 103×103 at mobile mid-reveal, 281×281 vs 274×274 DPR2). Stage/anchor geometry, alignment, one canvas and scroll width remain exact; this is a pre-existing runtime measurement characteristic, documented rather than changing the runtime or visual framing.
- Software SwiftShader headless timing is not representative of target hardware; the walkthrough's eligible time still pinned progress to 1 at 12.6s eligible while wall completion in the recorded performance run took 43.9s from playStart (earlier visual/footage runs ~30.8–32.2s), confirming frame-cap/no-catch-up behavior. Mobile active playback reached step 02 and then correctly suspended with zero scroll jump when the next active step moved offscreen below the viewport.
- Footage is real production CDP screencast of the preview at normal speed, encoded at 30fps from captured frames (frame timing quantized by capture; not a prototype/fake capture). Original capture logs/JSON record frames and wall durations.
- Untested environments: hardware GPU, physical mobile hardware, real browser tab visibility change (document.hidden simulation used), production field network/CWV. No visual founder approval is granted by these checks.

## Local review commands

From `/home/matrix/Documents/lunes-website`:

```bash
pnpm check
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
# open http://127.0.0.1:4173/
```

The task preview server was stopped when execution completed; only loopback hosts are used. Evidence screenshots and MP4s are in `docs/evidence/task-009/`; source/asset integrity is recorded in `protected-baseline.sha256`, `baseline-assets.sha256` and `cp07-validation.json`.
