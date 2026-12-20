# Task 009A — execution progress

## Authority and scope

- Approved baseline: `80fa1ab87bab2e52b1ae4534b7ff67007444c7c9`.
- Approved reference: `references/lunes-how-it-works-concept-03.html`, SHA-256 `3d9f11de5c3267e77371dc9d2aae0f0809e39a8f8ee27a67bced108bb933ad8b`.
- Only intended production files: `src/lib/motion/how-it-works.ts` and new local `src/lib/motion/how-it-works-clock.ts`.
- No dependencies, lockfile, global tokens, prior sections, shared motion architecture, mascot runtime/assets, OS, drivers or browser settings changed. No Git writes or remote actions.

## Gates

### Baseline

- Baseline HEAD/status and protected hashes recorded in `docs/evidence/task-009a/baseline-*.txt`, `protected-baseline.sha256` (703 tracked files), `baseline-public.sha256` (14 public files), `baseline-source.sha256`, and `reference.sha256`.
- Baseline `pnpm check`: 61 files, zero diagnostics. Baseline build: one page; existing lazy runtime chunk warning.

### Work Package A — PASS

- Root cause: runtime-generated `strong` and `small` lacked Astro scope attributes; compiled rules therefore did not match.
- Fixed by using the existing scoped-attribute mirroring helper on both generated children. No CSS/layout redesign.
- Acceptance script: 23/23 checks pass for desktop/mobile, light/dark, exact typography and spacing, all journey copy, active/inactive appearance, contrast, ARIA, keyboard focus/roving tabs, and 319px no-overflow/natural-wrap behavior.
- Evidence: `a-acceptance.mjs`, `a-acceptance-results.json`, `a-check-*.png`, `typography-capture.mjs`, before/after computed JSON and screenshots.

### Work Package B — PASS

- Added local `EligiblePlaybackClock` with a monotonic eligible-time accumulator and boundary resolver. Removed the 70ms frame-delta cap from How It Works only.
- Step, fill and completion derive from one 12,600ms logical total. Crossed boundaries resolve once; mobile playback clamps at an unseen next step and suspends until visible. Pause/suspension closes anchors; resume opens fresh anchors.
- Deterministic tests: `clock-tests-output.txt`, 19/19 pass.
- Hardware browser frame-rate tests: `clock-browser-results.json`, 8/8 pass. Full eligible playback observed at approximately 12.60–12.80s wall over 60–4fps.
- Browser interaction tests: `clock-browser-interactions-results.json`, 9/9 pass; includes delayed pause, hidden/offscreen no catch-up, manual reset, rapid selection, reduced-mode release and mobile visibility boundary.

### Work Package C — BENCHMARK PASS; RECORDING PENDING

- Existing hardware verified without environment changes. Headless Chrome 159 WebGL2 renderer: `ANGLE (Intel, Mesa Intel(R) HD Graphics 620 (KBL GT2), OpenGL 4.6)`; vendor `Google Inc. (Intel)`. `glxinfo -B` reports Mesa 25.2.8 and acceleration enabled.
- Host probe: Intel Core i3-7020U, 4 logical CPUs. Hardware probe sources: `hardware-probe.mjs`, `hardware-probe.txt`, `hardware-glxinfo.txt`, `hardware-host.txt`.
- Production preview is loopback-only at `127.0.0.1:4173`. Benchmark `c-benchmark-results.json` now reports 18/18 checks: desktop feature/product interactions, How It Works playback/replay, rapid actions, idle/shared pause/offscreen, mobile visibility hold/active/completion, repeat desktop, network, browser errors, layout-shift sources and sustained frame-rate checks.
- Principal 30s profiles measured ~59.7–60 FPS and 16.7–16.8ms p95 intervals. Mobile active profile: ~60 FPS, 16.7ms p95, zero Long Tasks. Desktop transition sample: one Long Task and 66.7ms max frame; other measured profiles zero Long Tasks. Desktop backing buffer 137–165px; mobile 108px. Mobile completion: exact 12,600ms logical time, one status completion, ~11,749ms measured from the first recorded playing state (remaining expected eligible time ~11,694ms), zero errors. Mobile guide proud event count is zero when guide is offscreen and is recorded, not required.
- Network: desktop, mobile and repeat desktop each logged 14 requests, all to loopback; zero external requests/failures. Hardware/browser/host details are above.
- Production recording passed: `task-009a-how-it-works.mp4`, H.264 1440×900 at 30fps, 18.13 seconds, 544 frames, 160,205 bytes. Capture/encode check passes, errors empty; `ffprobe` output retained in `recording-results.json`.

### Regression and final verification — COMPLETE WITH REGRESSION LIMITATION

- Task 009 regression scripts have been copied to `/tmp/opencode/regress009a/` with a hardware-enabled helper and output paths under `docs/evidence/task-009a/regression/`. This avoids modifying prior task evidence.
- Final `pnpm check`: 72 files, zero errors/warnings, eight Astro unused-variable hints in evidence scripts. Build: one page, existing large lazy runtime chunk warning.
- Final integrity verifier passes 10/10 checks: approved baseline and paths, protected hashes, dependencies/sections/public assets, reference unchanged and private, no Ember Trace, no diagnostic controls, production-only `dist`.
- Copied `cp04-full` now completes after a test-only null-safe snapshot fix. Passing suite totals: cp05-core 21, cp05-supplement 18, cp06-interactions 12, cp06-lifecycle 11, cp06-fallbacks 9, cp06-resize-modes 6, cp07-visual 8, cp07-visual-supplement 2, cp07-responsive 13, cp07-payload 2. `cp05-reactions-mobile` is 12/14: two legacy assertions expected `suspended`, but observed state is `paused` and remains paused after scrolling. Targeted Task 009A interaction tests pass. This regression discrepancy remains unresolved.
- Full production benchmark passes 18/18 after reviewing the mobile assertion against captured evidence: an already-visible active step can continue without suspension, and mobile proud is not required while the guide is offscreen.
- Production MP4 passes capture/encode and ffprobe checks: H.264, 1440×900, 30fps, 18.13s, 544 frames. Final check/build/integrity rerun passed. Task-owned preview at 4173 and Chrome debugging ports 9333/9334 are stopped.
- Overall task status remains PARTIAL only because the copied `cp05-reactions-mobile` regression retains two legacy expectation failures; no product-code changes were made to mask them.

## Current known constraints

- Mobile and DPR are browser emulation, not physical-device validation.
- No production optimization beyond requested files is authorized or included.
- No founder acceptance, release-readiness, deployment or publication claim.
