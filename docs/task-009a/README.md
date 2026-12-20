# LUNES — WEBSITE TASK 009A EXECUTION REPORT

**Overall status: PARTIAL — Work Packages A, B and C pass; two legacy assertions in a copied Task 009 mobile regression remain unresolved.** Production recording, final integrity verification and task-owned process cleanup are complete. This is a technical execution record only. Founder acceptance, release readiness, deployment, and publication are not claimed. No commit, push, pull request, or deployment was made.

## Work-package status

| Work package | Status | Evidence |
| --- | --- | --- |
| A — scenario typography | PASS | [`a-acceptance-results.json`](../evidence/task-009a/a-acceptance-results.json), before/after computed-style captures and screenshots |
| B — frame-rate-independent eligible playback | PASS | [`clock-test-results.json`](../evidence/task-009a/clock-test-results.json), [`clock-browser-results.json`](../evidence/task-009a/clock-browser-results.json), [`clock-browser-interactions-results.json`](../evidence/task-009a/clock-browser-interactions-results.json) |
| C — hardware-backed performance | BENCHMARK PASS | [`c-benchmark-results.json`](../evidence/task-009a/c-benchmark-results.json), hardware probe; production recording pending |

## Scope and implementation

The approved baseline is `80fa1ab87bab2e52b1ae4534b7ff67007444c7c9`. The approved Concept 03 reference hash remains `3d9f11de5c3267e77371dc9d2aae0f0809e39a8f8ee27a67bced108bb933ad8b`.

Production changes are limited to:

- `src/lib/motion/how-it-works.ts` — pass Astro scope attributes to the generated scenario `strong`/`small` children; replace capped frame-delta accumulation with the eligible logical clock and resolve step boundaries/completion through the existing state snapshot path.
- `src/lib/motion/how-it-works-clock.ts` — new local eligible-time clock, shared step/total constants, position mapping and visibility-aware boundary resolution.

`HowItWorks.astro`, mascot runtime/controller, adapters, other motion code, global tokens, prior sections, `package.json`, and `pnpm-lock.yaml` are unchanged. No production diagnostic controls, dependency additions, assets, or design changes were made.

## Work Package A — typography

**Root cause:** runtime-created journey text lacked the `data-astro-cid-*` attribute required by Astro's compiled scoped selectors. The browser therefore used fallback display/typography despite the existing intended CSS. Both generated children now inherit the section's real scope attribute via the existing helper.

| Measurement | Desktop | Mobile |
| --- | ---: | ---: |
| Title | 17px / 650 / 1.3 (22.1px) | 15px / 650 / 1.3 (19.5px) |
| Support | 13px / 400 / 1.45 (18.85px), muted | 12px / 400 / 1.45 (17.4px), muted |
| Title-to-support spacing | 5px | 5px |
| Card geometry | 18px radius, 19×18px padding, 92px min-height | 18px radius, 12×14px padding, 64px min-height |

All three scenario titles/support lines are separately rendered and naturally wrap. At 319px, document and body `scrollWidth` both remain 319px; no horizontal overflow. Active/inactive appearance, Ember Fill gradients, ARIA, keyboard focus and selection behavior remain intact. Four desktop/mobile light/dark acceptance configurations plus the 319px check pass; measured contrast is at least 4.5:1 for audited text/fill and active chip combinations.

Evidence: `typography-before-{desktop,mobile}-{light,dark}.png`, `typography-after-{desktop,mobile}-{light,dark}.png`, `typography-{before,after}-319-light.png`, `typography-after-results.json`, and `a-check-*.png`.

## Work Package B — logical playback clock

`EligiblePlaybackClock` accumulates elapsed time against monotonic `performance.now()` anchors only while playback is eligible. Pause, hidden document, offscreen workflow/step, and mode changes close the active interval; resumption opens a fresh anchor. A delayed frame can advance across multiple boundaries without a per-frame 70ms cap. Resolution derives step, fill and completion from one total; a newly active, unseen mobile step clamps exactly at 4,200ms or 8,400ms and suspends until visible. Completion pins to 12,600ms.

- Deterministic clock suite: 19/19 tests pass, including 60/30/15/10/5/4fps, irregular intervals, stalls, pause/resume, mobile boundary hold, rapid replacement, manual selection, reduced/off changes and one-time completion.
- Browser frame-rate suite: 8/8 checks pass on the verified hardware WebGL environment. Observed wall completion was 12,605.7ms at 60fps, 12,604ms at 30fps, 12,609.2ms at 15fps, 12,640.8ms at 10fps, 12,625.3ms at 5fps and 12,800.3ms at 4fps. Each ended at progress 1, step 03 and one completion event; the slowest case is within one 4fps frame.
- Browser boundary/interaction suite: 9/9 checks pass for pause/resume, delayed-frame pause, hidden/offscreen suspension, manual step reset, rapid selection, reduced-motion release, and mobile unseen-step suspension.

## Work Package C — hardware-backed performance

Existing hardware was used without changing drivers, operating system, browser settings or project configuration. Browser WebGL2 reports:

`ANGLE (Intel, Mesa Intel(R) HD Graphics 620 (KBL GT2), OpenGL 4.6)`

Host probe reports Intel HD Graphics 620, Mesa 25.2.8, accelerated rendering enabled. Browser: Chrome 159.0.8154.107; host CPU: Intel Core i3-7020U, 4 logical CPUs. Production benchmark passes 18/18 checks. At 1440×900 DPR1 desktop, active principal profiles are about 59.7–60 FPS with p95 frame interval 16.7–16.8ms; shared-pause profile executes zero app rAF callbacks during the 30s sample. At 390×844 coarse mobile emulation, active profile is 60 FPS, p95 16.7ms, zero Long Tasks. Desktop transition sample recorded one Long Task, max frame interval 66.7ms; other listed 30s profiles recorded zero Long Tasks. Backing canvas is 137–165px desktop and 108px mobile. Completion ends at 12,600ms logical time, one completion status, no browser errors. The mobile guide has zero proud events when offscreen after step visibility scrolling; proud is intentionally not asserted for this mobile sample. Network log is 14 requests per desktop/mobile/repeat sample, all loopback, zero external requests or failures.

## Build, regression and integrity

The final `pnpm check` passed 72 files with zero errors or warnings; Astro reports eight unused-variable hints in evidence scripts. `pnpm build` produced one page; the existing large lazy runtime chunk warning remains. The final 10-check integrity verification passes: approved baseline HEAD, exactly scoped production changes, protected/source/public hashes, private reference, no Ember Trace implementation, no diagnostic controls, and only production output under `dist/`. Task-owned preview and Chrome debugging processes are stopped.

Task 009 regression results are retained under `evidence/task-009a/regression/`. The copied `cp04` harness was made null-safe (test-only) and completes; `cp05-core` (21), `cp05-supplement` (18), `cp06-interactions` (12), `cp06-lifecycle` (11), `cp06-fallbacks` (9), `cp06-resize-modes` (6), `cp07-visual` (8), `cp07-visual-supplement` (2), `cp07-responsive` (13), and `cp07-payload` (2) pass. The copied `cp05-reactions-mobile` suite has 12/14 passing checks; two legacy assertions expect offscreen play to become `suspended`, but the observed state is `paused` and remains paused after scroll. These are recorded as unresolved regression failures, not silently waived. Focused Task 009A visibility/resume interaction tests pass.

The full hardware benchmark completed all desktop profiles and the mobile visibility/completion sample. Its result review corrected two overstrict mobile assertions: completion timing now compares to the first recorded playing state, and it does not require a mascot proud event when the guide is offscreen. The resulting check is based on final completion state, exact logical duration, one completion status, timing tolerance and no errors. The production recording passed its capture/encode check: H.264, 1440×900, 30fps, 18.13s, 160,205 bytes; `ffprobe` reports 544 frames.

Baseline manifests record 703 tracked files, 14 public files and the approved reference hash. Final verification confirms only the two scoped production paths above differ, reference privacy under `public/`/`dist/`, no Ember Trace implementation, and unchanged dependencies, lockfile and protected assets.

## Local preview and limitations

Production evidence uses the Astro preview served only at `http://127.0.0.1:4173/`. A hardware-accelerated headless browser is not a physical mobile device; mobile uses a 390×844 coarse-pointer emulation. No field Core Web Vitals claim is made. The baseline's existing runtime and prior-section behavior are preserved rather than optimized outside scope.

See [`progress.md`](progress.md) for execution checkpoints and evidence inventory.
