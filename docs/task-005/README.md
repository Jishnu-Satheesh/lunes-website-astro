# Task 005 — Live LUNES mascot integration

Production integration of the approved live Three.js LUNES mascot runtime into the existing Lunes Astro hero with progressive enhancement, host-controlled attention/hop input, landing-triggered Molten Horizon disturbance, motion-mode/pause/visibility alignment, and failure recovery. No commits, pushes, PRs, deploys or non-loopback servers were used; the canonical runtime under `/home/matrix/Documents/lunes-mascot/runtime` and the product app were left untouched.

## Files

Modified (all 6 are the only baseline files that differ):

- `package.json` — adds exact `three@0.187.0` (dependency) and `@types/three@0.187.0` (devDependency); no scripts, package manager/security policy or other dependency changes (`docs/evidence/task-005/dependency-diff.patch`). Lockfile additions are limited to those packages and `@types/three`'s transitive type dependencies (`@dimforge/rapier3d-compat`, `@tweenjs/tween.js`, `@types/stats.js`, `@types/webxr`, `fflate`, `meshoptimizer`); no existing lock entries changed.
- `src/components/sections/Hero.astro` — approved static fallback markup (`srcset` 256/512 PNG, `sizes="(max-width: 640px) 115px, 158px"`, `width="512" height="512"`, `alt=""`, `decoding="async"`, `draggable="false"`), runtime mount, legal overlay hop button, responsive framing CSS, and unchanged module init call. The stage is `aria-hidden="true"`; the hop button sits beside the stage inside the anchor and outside `aria-hidden`.
- `src/lib/motion/types.ts` — adds read-only `auxiliaryMotion` to `MotionSnapshot`.
- `src/lib/motion/motion-coordinator.ts` — adds `setAuxiliaryMotion(active)`. Background renderer/disturbance eligibility remains `running = motionAllowed && liveBackend`; the shared rAF/input loop uses `loopRunning = motionAllowed && (liveBackend || auxiliaryMotion)`. Pointer raw-position tracking runs while `loopRunning`; transient pointer state clears when the shared loop stops. `emitDisturbance` and the public `running` state retain background-only semantics.
- `src/lib/motion/hero-motion.ts` — creates and disposes the mascot adapter; pause control visibility includes `auxiliaryMotion` so the shared Pause/Resume control stays available when the background is unavailable but the live mascot is active.
- `src/lib/mascot/hero-mascot-adapter.ts` — host bridge/state machine (below).

Added:

- `src/lib/mascot/runtime/` — 10 copied TS runtime modules (`compose`, `constants`, `engine`, `index`, `materials`, `motion`, `pose`, `runtime`, `tracks`, `types`). No dev scripts, Vite/TS config, test harness, `compare.html`, `index.html`, Blender files or runtime evidence were copied.
- `public/mascot/` — exactly 5 versioned assets: `lunes-mascot-v1.glb`, `lunes-rig-v1.json`, `lunes-clips-v1.json`, `lunes-fallback-256.png`, `lunes-fallback-512.png`.
- `docs/evidence/task-005/` — baseline, source/copy, dependency, protected-file and validation evidence.
- `docs/task-005/README.md` — this document.

## Runtime copy vs canonical source

`mascot-source.sha256` is the canonical runtime repo baseline (24/24 verified by `canonical-source-check.txt`). `runtime-copy.sha256` and `transferred-assets.sha256` hash the website copies. Seven runtime modules and all five assets are byte-identical to canonical; three modules carry minimal adaptations, fully shown in `runtime-copy-diff.patch` / `runtime-copy-summary.txt`:

- `engine.ts` — removed unused `Vector3` import and unused `assetBase` field (no behavior change; required for zero TypeScript hints).
- `motion.ts` — adds `quiet?: boolean` and `setQuiet()`. Quiet mode scales breath amplitude by `0.45×` and proximity visuals by `0.5×`, uses only slower, even (`both`) autonomous blinks, and suppresses automated blink/proximity `reaction` events. Removed unused `clipPose`.
- `runtime.ts` — adds `hostControlled?: boolean` (skips root `pointermove`/`pointerleave`/`pointercancel`/`click`/`keydown` listeners while retaining WebGL context loss/restore and environment/lifecycle listeners), adds `quiet` option/`setQuiet()`/`data-quiet`, passes quiet to `MotionCoordinator`, and removes unused fields/imports for zero hints. The website instantiates it with `interactive: false, decorative: true, hostControlled: true`, so the runtime has no local pointer/click/keyboard handlers and no local controls or canvas focus targets; the host button alone calls `runtime.hop()`.

Canonical mascot geometry, materials, rig and clip data are unchanged (asset hashes match). Upstream `three` license files remain in `node_modules`; no license/policy files were altered.

## Framing and accessibility contract

- Anchor visible box: desktop `--mascot-visible-width: 110px`, `right: 30px`, `top: calc(16px - var(--hero-gap))`; at `max-width: 640px`: `80px`, `right: 12px`, `top: -40px`; height = visible width × `0.9782126885656006`.
- Square stage: side = visible width × `1.4277698735546962`, centered (`left: 50%; transform: translateX(-50%)`), top = `-0.2230890427429213 × visible width`, `overflow: visible`. Exact neutral visible fraction `1.99612 / 2.85 = 0.7003929824561403`; ground-contact fraction from stage top `(1.425 - -0.9729424118995667) / 2.85 = 0.8413833024209005`. The static image and runtime root/canvas fill the square stage; the old 155:134 anchor was not stretched.
- Static fallback is part of Astro HTML, visible before JS/live frames; it is hidden only in `live` (first live frame) and `runtime-fallback` (runtime's own fallback). Runtime root is forced to the exact stage box with `pointer-events: none !important`.
- The only mascot control is a native `<button type="button" aria-label="Make the Lunes mascot hop">` overlay inside the anchor, outside `aria-hidden`. It is transparent, ≥44×44 CSS px (110×107.6 desktop, 80×78.3 mobile), reachable by Tab, activates on native Enter/Space, and uses `outline: 2px solid var(--focus); outline-offset: 3px` on `:focus-visible`. It is `hidden disabled` in static/pre-init/fallback/reduced/off/paused/hidden/offscreen states. Runtime root/canvas are `aria-hidden="true"`, non-focusable, with no role or duplicate controls.

## Adapter behavior

- **Lazy activation:** dynamically imports `./runtime/index` only for eligible expressive/quiet states (live motion mode, unpaused, document visible, hero visible and in viewport). Hidden, offscreen, off, reduced-motion, paused and `data-motion="off"` initial states never request the runtime chunk/Three/GLB/rig/clips. Generations invalidate pending imports and mounts; initial static remains visible until runtime `ready` and first activation.
- **Attention/proximity:** host listens to shared coordinator raw pointer state. For mouse/pen inside hero, maps raw position to mascot center/radius, Y inverted, target clamped to ±1.6, proximity `clamp((1.3 - distance) / 0.75, 0, 1)`. Pointer exit/null or non-mouse/pen (touch) sends neutral attention and proximity 0; touch never creates hover. The coordinator suppresses decorative cursor/pulse influence over the mascot while forward attention continues.
- **Hop/landing:** hop control calls `runtime.hop()` once; runtime returns `false` while airborne and never queues; there is no runtime click-to-surprise listener. Each `landing` event emits exactly one `coordinator.emitDisturbance({ x: groundX, y: groundY, strength: 0.35, source: 'mascot' })` using fresh stage geometry in hero-local CSS px. It is skipped when runtime is not live/ready, motion is off/reduced, paused, hidden/offscreen, or background `snapshot.running` is false (background unavailable). Pointer+landing cannot double-pulse.
- **Modes/pause/background:** expressive/quiet toggle in place via `setQuiet()` on the same runtime; theme sync mirrors `data-theme`. Pause resumes runtime pause + loop and freezes clocks mid-hop; resume continues the same arc with one landing. `auxiliaryMotion` keeps coordinator loop/pause UI active when background is unavailable while `running` stays false; background pointer disturbance remains gated by `running`. DPR changes and window resize call `runtime.resize()`.
- **Failure states:** pre-live import/init/mount/load/WebGL2 failures dispose/cleanup and set static `fallback` with reason (`import-failed`, `runtime-init-failed`, `mount-failed`, `load-failed`, `webgl2-unavailable`); blocked sessions do not auto-retry. A hidden/offscreen lifecycle change or off/on transition resets the block for one fresh attempt. Post-live context loss keeps the same runtime in `runtime-fallback` (`reason=context-lost`, runtime fallback image visible, host static hidden, motion reset, hop hidden, auxiliary false, no stale landing) and reactivates on runtime `resumed`. Other post-live fatal errors dispose to host static `fallback` (`reason=render-failed`, blocked) while the background continues.

## Validation

All automated runs are Chrome `159.0.8154.107` `headless=new`, ANGLE OpenGL 4.6 (Intel Mesa HD Graphics 620), production `astro preview` loopback `http://127.0.0.1:4173/`.

- `pnpm check` — final 33 files, 0 errors / 0 warnings / 0 hints (`pnpm-check.txt`; baseline 22 files 0/0/0 in `baseline-check.txt`).
- `pnpm build` — succeeds, 1 page (`pnpm-build.txt`; only the expected >500 kB warning for the dynamically imported Three runtime chunk; initial page chunk remains 41.4 KiB raw / 13.1 KiB gzip and is not modulepreloaded).
- Protected baseline — 133 baseline files checked (`protected-check.txt`, `protected-check-summary.txt`): 127 OK, exactly the 6 modified files listed above, 0 unexpected modifications. Copy/layout/badge/CTA, nav, footer-only theme switch, tokens/fonts/breakpoints, blank preview, Molten Horizon/cursor appearance and canonical mascot data are preserved.
- Functional suites (26/26 tests passing):
  - `responsive-results.json` (4/4): 319/390/640/768/1000/1001/1440/1920px × light/dark at DPR1 and DPR2; exact anchor/stage/runtime geometry, centered square stage, canvas buffer ceiling, 44px hop target, no overflow, preserved copy/badge/CTA/blank preview, WebGL background, theme default light/persistent dark reload. Live vs approved static alpha silhouette (`silhouette-alignment.json`): desktop live width 111.04px vs static 110.43px, center diff 0px, ground-bottom diff -0.16px; mobile live 80.15px vs 80.31px, center diff 0px, bottom diff +0.04px.
  - `races-failures-results.json` (8/8): initial hidden document and initial offscreen hero make zero live requests then activate one runtime on reveal; delayed import shows static first then hides only at live with zero mascot/preview layout shift (the only observed 0.007 shift is the pre-existing font swap before import release); off during pending import cancels generation with no assets; off during GLB mount disposes with no stale revive; context loss mid-hop enters `runtime-fallback` with no stale landing/pulse and restores same runtime for fresh hop; post-live render throw disposes to blocked static while background stays live; reduced wins over off, pause alignment, clearing reduced while paused stays static until resume with no live re-download.
  - `interaction-results.json` (3/3): exact attention/proximity mapping, pointer exit neutral/proximity 0, cursor hidden and background `u_influence=0` over mascot while attention continues, touch never hovers/pulses, Tab+Enter/Space keyboard hop (`focus-visible` token color `rgb(135, 61, 32)`, 2px outline, 3px offset), single landing pulse at expected hero-local ground point with strength 0.35; hidden/offscreen suspend all rAF (`activeLoops=0`) mid-hop and resume with exactly one landing; background unavailable keeps auxiliary live mascot, two shared loops, visible Pause/Resume control that stops loops, no background pulse while `running=false`, and clean restore + fresh pulse.
  - `lifecycle-env-results.json` (6/6): no-JS static desktop/mobile framing with zero runtime/Three/live-asset requests; import failure blocked fallback + hidden-reset recovery; GLB 404 fallback + off/on recovery; WebGL2 unavailable fallback with live background; rapid mode/pause/resize/visibility races single runtime/canvas and off-mid-hop no stale landing + fresh hop; quiet mode suppresses proximity/blink reactions while allowing deliberate hop, expressive resumes reactions, theme sync.
  - `hop-pause-bg-results.json` (3/3): airborne second hop call returns `false` (one `hopstart`/`A05_HOP_780`/`landing`, no click surprise, single pulse); pause mid-hop freezes clock, clip time, frame count and rAF to zero, no pulse, resume continues arc with one landing/pulse; free-background mouse press gives one strength-1 pulse, while mouse click on mascot produces attention, no background/pointer double pulse, no click-to-surprise clip, and one ground landing pulse.
  - `extra-contract-results.json` (2/2): fresh `data-motion="off"` makes zero live fetches, stays static/action-hidden, enables live once, then tears down on off with no extra downloads; clean hop markers observed at takeoff 116.7ms / apex 350.1ms / landing 616.7ms / settled 783.4ms (headless frame jitter can add a skipped frame; quiet-suite hop measured 116.7/350.1/583.4ms and perf hops landed ~583ms) and a mid-air facial reaction preserves the airborne arc and emits one landing/settled/pulse with root back at 0.

## Payload and loading (`payload-loading.json`)

Built files (raw / gzip -9 via Node zlib) and observed live HTTP transfer (cache disabled, preview server):

| Resource | Raw bytes | Gzip KiB | Live transfer bytes |
| --- | ---: | ---: | ---: |
| `index.html` | 10,276 | 2.7 | 3,046 |
| `index.C1SPutYv.css` | 22,912 | 5.1 | 5,604 |
| Hero init JS chunk | 42,403 | 13.1 | 13,853 |
| Runtime chunk (lazy) | 668,361 | 163.4 | 168,528 |
| `lunes-mascot-v1.glb` (lazy) | 1,343,720 | 874.3 | 1,343,999 |
| `lunes-rig-v1.json` (lazy) | 5,838 | 2.0 | 2,379 |
| `lunes-clips-v1.json` (lazy) | 629,759 | 96.1 | 99,876 |
| `lunes-fallback-256.png` (static eager) | 34,771 | 33.7 | 35,038 |
| `lunes-fallback-512.png` | 124,141 | 119.9 | not selected at DPR1 |

- HTML has no `modulepreload`, references neither runtime chunk filename nor GLB, and the only script is the hero init chunk. Init chunk dynamically references `runtime.kpecT3zi.js` but contains no `WebGLRenderer` or GLB filename/asset. All Three/runtime/GLB/rig/clips bytes stay deferred.
- Live load: 11 local requests including fonts/favicon. Ordering verified: CSS/init script/static PNG → fonts → runtime chunk (responseEnd 3038.7ms) → rig (3185.3ms) → clips (3234.6ms) → GLB (3257.2ms); anchor states `static` at 2795.7ms, `loading` at 2986.2ms, first FCP 2928ms, live at 3477.9ms (fresh headless navigation timings; absolute ms include headless/DevTools startup overhead, observed relative order is deterministic). Static HTML `srcset` picks the 256w PNG at DPR1.
- Reduced-motion initial load: 7 requests (HTML/CSS/static PNG/fonts/init JS/favicon), 0 runtime/Three/GLB/rig/clips requests, static visible, hop hidden/disabled, pause hidden. No-JS initial: 6 requests (no init JS), 0 live requests. Initial off also makes 0 live requests (`initial-off-mode.json`). Pre-init static while import is held has no layout shift / no mascot/preview-sourced CLS (`preinit-delayed-import.json`).

## Performance (`performance.json`, `performance.log`)

Three consecutive production intervals totaling 30,194ms wall (`headless=new`, 1440×900 DPR1 light for desktop, 390×844 DPR1 for mobile; both rAF loops and display frame cadence tracked; runtime stats from `getStats()`):

| Interval | Wall | Display fps / p95 Δ | Loop callbacks avg (p95) | Long tasks | End runtime stats |
| --- | ---: | --- | --- | --- | --- |
| Desktop expressive idle | 10,068ms | 57.0 fps / 16.8ms (p99 33.4) | coordinator 0.52ms (0.5); runtime 3.00ms (4.7) | 2 (72+59ms in first 0.7s) | 58.1 fps, avg 17.22ms, p95 16.8ms, 18 draws, 130,784 tris, canvas 157×157, heap 17.55MB |
| Desktop expressive active (pointer over/away + 4 hops) | 10,094ms | 55.7 fps / 33.3ms (11 frames at ~33.4ms) | coordinator 0.40ms (0.6); runtime 2.86ms (3.8) | 0 | 55.0 fps, avg 18.19ms, p95 33.3ms, 4 hops/4 landings, 75 attention + 75 proximity calls, canvas 157×157, heap 14.65MB |
| Mobile 390×844 expressive idle | 10,032ms | 60.0 fps / 16.8ms (no long frames) | coordinator 0.20ms (0.4); runtime 2.54ms (4.4) | 0 | 60.0 fps, avg 16.67ms, p95 16.8ms, canvas 114×114, heap 18.07MB |

Background WebGL stayed `webgl` + running with a 770×847 balanced buffer on desktop and 390×810 on mobile. Both loops (coordinator + runtime) run one rAF each; runtime reports `activeLoops=1`. Runtime stats stayed constant: 18 draw calls, 130,784 triangles, 9 geometries, 8 textures, 8 programs. Screenshots: `perf-desktop-idle.png`, `perf-desktop-active.png`, `perf-mobile-idle.png`. Performance is measured on headless ANGLE/Mesa GPU path (Intel HD Graphics 620), not production hardware.

## Evidence map

`docs/evidence/task-005/` contains baseline/check/build logs, `protected-check*`, `mascot-source.sha256` + `canonical-source-check.txt`, `runtime-copy.*` / `transferred-assets.sha256`, `dependency-diff.patch`, per-suite result JSONs and logs (`tests-*.log`), state/lifecycle JSONs, `payload-loading.json`, `performance.json`, and inspected screenshots (static/no-JS/pre-init, focus-visible, hidden/paused, fallbacks, context loss, background unavailable/restored, responsive matrix themes/DPR2, live silhouette alignment, performance intervals).

## Unverified boundaries

Validation is Chromium 159 / headless GPU/ANGLE (Mesa Intel HD 620) on loopback production preview only. Firefox, Safari, Edge, physical iOS/Android devices, coarse/touch hardware, screen readers/virtual cursors, production CDN compression/caching/CSP and real-device performance were not tested. The dynamic Three runtime chunk intentionally triggers Vite's >500 kB warning and was not split or hidden. Technical completion does not imply founder visual sign-off.
