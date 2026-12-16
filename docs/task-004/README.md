# Task 004 — Molten Horizon hero motion

Production implementation of the approved Molten Horizon hero background on top of the Task 003 foundation. No dependencies, package files, fonts, tokens, navigation, preview content, mascot runtime or routes were changed. No permanent `window` globals were added, and no advanced material concepts (Loom / Gravity Bloom) or lab tuning controls were ported.

## Files

New modules under `src/lib/motion/`:

- `types.ts` — public snapshot, disturbance, controller and lifecycle types plus the hero-local coordinate contract.
- `constants.ts` — approved defaults and interaction-suppression selector.
- `motion-coordinator.ts` — hero-scoped passive pointer/touch listeners, theme/motion/visibility/intersection/resize observation, one rAF scheduler, mutable snapshot, subscriptions with cleanup, clocks, transient wakes/pulses, backend state and `emitDisturbance`.
- `molten-horizon.ts` — WebGL1 Molten Horizon renderer, cached resources/uniforms, context loss/restore, Canvas2D fallback switching, backing-size ceiling and adaptive quality guard.
- `molten-fallback.ts` — Canvas2D folded-band approximation with cached gradients and no per-frame allocations.
- `cursor-follower.ts` — decorative 28px, 1.5px CSS ring using transform/opacity only.
- `hero-motion.ts` — orchestration, UI state/pause control, and module exports `initHeroMotion`, `getHeroMotion`, `disposeHeroMotion` (no global APIs).

Modified protected file: `src/components/sections/Hero.astro` only (mounts, canvas/cursor/control CSS, pause button and module script). All other 92 files in `docs/evidence/task-004/baseline.sha256` remain byte-identical.

## Runtime contract

- **Approved defaults:** strength `0.4`; ambient flow `0.25×` on its own clock with an unscaled interaction clock (pulses/wakes use the interaction clock); pointer smoothing `11/s`; follower 28px diameter, 1.5px ring, opacity `0.55–0.85`, scale up to `1.55×`; up to 6 wakes (lifetime `1.05s`); up to 3 pulses (lifetime `2.1s`, propagation `230 CSS px/s`); Gaussian reach `max(110 CSS px, hero width × 0.19)`.
- **Coordinators/rendering:** one coordinator owns pointer state, clocks, disturbances and a single rAF loop. `MotionCoordinator.emitDisturbance({ x, y, strength?, source })` accepts hero-local CSS pixels from the hero's top-left (Y downward, normalized 0..1 downward) and `source: 'pointer' | 'touch' | 'mascot'`; it clamps coordinates/strength (default `1`), returns `false` when stopped/paused/reduced/off/hidden/non-finite/non-positive/zero-sized, keeps a 3-entry rotating pool and clears transients on stop/pause. Subscriptions return unsubscribe functions.
- **Renderer lifecycle:** separate WebGL and Canvas2D canvas elements are never rendered simultaneously. Static CSS fallback stays visible until the first successful frame and whenever `prefers-reduced-motion` or `html[data-motion="off"]` applies. WebGL unavailable or shader compile failure switches to Canvas2D; both unavailable yields `unavailable` with static CSS; zero-sized mounts hide canvases and stop the loop until sized; context loss switches to Canvas2D and restore rebuilds WebGL resources and removes fallback; dispose tears down listeners, observers, rAF, canvases, ring and UI state. `data-motion="quiet"` keeps the live background (existing UI transition shortening is unchanged); reduced motion overrides `data-motion`.
- **Shaders/perf:** WebGL1 shader is Molten Horizon only with `highp`/`mediump` precision fallback and cached uniform/buffer state; theme changes update `u_dark` without recompilation; renderer/coordinator steady-state loops avoid per-frame JS allocations (reused typed arrays/pools, cached fallback gradients, guarded DOM/attribute writes). Backing buffers are capped at 1,250,000 pixels (WebGL, balanced scale cap `1`) and 786,432 pixels (Canvas2D); adaptive quality lowers linear resolution by `×0.85` down to `0.5` when sampled frame times exceed 19ms (WebGL) or 24ms (Canvas2D), resetting on resize.
- **Interaction/accessibility:** native cursor retained (`cursor: none` never used); follower is non-interactive and hidden on coarse/touch pointers, pointer exit, reduced/off, unavailable or paused states, and suppressed over navigation/interactive controls, hero copy, preview and mascot. Pulses only originate from eligible empty-background pointer/touch activation (passive listeners, no pointer capture/touch-action override/preventDefault). Pause/Resume is a compact native `<button type="button">` (min 44px, `aria-pressed`, keyboard reachable, visible focus ring) revealed only while a live/paused renderer exists; pausing freezes clocks and redraws one frozen frame for theme/resize changes without advancing time.
- **Theme integration:** existing `data-theme` + `lunes-theme` pre-CSS bootstrap and footer switch are untouched; changes update the live material and persist.

## Validation

- `pnpm check` — 22 files, 0 errors, 0 warnings, 0 hints (`docs/evidence/task-004/pnpm-check.txt`).
- `pnpm build` — 1 page built (`docs/evidence/task-004/pnpm-build.txt`).
- Protected hash check — 92/93 baseline files OK; only expected modified `src/components/sections/Hero.astro` (`protected-check.txt`).
- Functional checks:
  - `checks-lifecycle.json` — 29/29 pass: fallback availability/compile failure, all-unavailable static, zero-size resume, context loss/restore without simultaneous rendering, no console/network errors.
  - `checks-interactions.json` — 59/59 pass: rendering/uniforms, 0.25× clock, native cursor/passive listeners/no capture/preventDefault, no globals, bootstrap ordering, suppression regions, follower geometry/exit, max wakes/pulses and lifetimes, keyboard pause/resume, frozen-frame theme redraw, theme persistence/no shader recompile, touch/coarse behavior, reduced/quiet/off transitions, scroll/resize re-anchoring, hidden/offscreen suspension and resume.
  - `checks-coordinator.json` — 22/22 pass (dev module import): exports/controller identity, clocks, normalized downward coordinates, velocity/energy bounds, `emitDisturbance` validation/clamping/sources/rotation/expiry/gating, subscription cleanup, dispose/re-init listener/dom/UI cleanup.
  - `checks-responsive-theme.json` — 21/21 pass: 319/390/640/768/1000/1001/1440/1920px in light and dark (no overflow, canvas ceiling, layout/preview/mascot preserved, pause control 44px/no overlap), DPR2 balanced cap checks, no-JS static fallback.
- Performance (`performance.json`, `performance.log`), Chrome 159 `headless=new`, ANGLE OpenGL 4.6 on Mesa Intel HD Graphics 620: blank 60.2fps; desktop 1440×900 WebGL idle 57.9fps (avg 17.24ms, p95 16.8ms) at 766×851 / 651,866px after adaptive quality (initial cap size 1060×1178 / 1,248,680px); WebGL with synthetic active pointer disturbances 55.4fps (p95 33.3ms); paused 59.8fps with 0 coordinator rAF; desktop Canvas2D 57.0fps (p95 16.8ms) at 840×935 / 785,400px; mobile 390×844 WebGL 59.0fps at 375×799, Canvas2D 59.7fps at 318×679. No console or network errors.
- Visual/evidence (`capture-meta.json`, `recording-meta.json`): inspected `desktop-light-hero.png`, `desktop-light-hero-full.png`, `desktop-dark-hero.png`, `desktop-dark-paused-full.png`, `desktop-light-cursor-active.png`, `desktop-light-canvas2d-fallback.png`, `mobile-light-hero.png`, `mobile-dark-hero.png`; short interaction video `hero-motion-recording.mp4` (9.9s, 1440×900 H.264). Composition, copy, typography, header/footer, blank preview, mascot reservation and theme switch appearance are preserved.

## Unverified boundaries

Validation is Chromium 159 / ANGLE software-mediated (Intel HD 620 via headless Chrome) only; Safari, Firefox, Edge, physical iOS/Android devices, real touch hardware, screen-reader interaction and production GPU/device performance were not tested. Task 005 mascot rig integration/combined mascot performance is out of scope. Technical completion does not imply founder visual approval.
