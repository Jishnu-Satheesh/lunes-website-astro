# LUNES — Website Task 010

**Feature Grid (Concept 02) + shared Sequential Ember Grid + Shift activation update (Concept 05) + Bento Explorer (sixth persistent mascot destination)**

Status: implementation and technical verification complete; **visual approval pending founder review**. This is not a release-readiness or release-approval claim.

Baseline HEAD: `34af5ed3cdc11fa54c3a1f670f4fc064cea81df0` (approved Task 009A state). No Git writes were made.

## 1. Provenance and design references

| Reference | SHA-256 | Role |
| --- | --- | --- |
| `references/lunes-feature-grid-concept-02.html` | `70ce9165f4a5c53e2367ea1daedbcba53f3a17c1c9df8c26cf1ad7c918df9ac9` | Approved Concept 02 Ember Bento markup, copy, tokens, geometry, tile stagger, mascot placement and passage formulas |
| `references/lunes-shift-concept-05.html` | `2f58e21023885e265bc305f3ff7e2b706901d6c3fa6228992d631a3fbca3f80e` | Approved Shift activation-only change (hover → sequential `ember-active`) |

Both references remain private outside `public/` and `dist/`; no reference markers or files are shipped (verified by `docs/evidence/task-010/cp07-integrity.log`, 8/8). Design tokens/fonts are the existing project self-hosted MuseoModerno / TASA Orbiter and scoped section custom properties; no font or global token files were modified.

## 2. Production changes and ownership

Expected changed tracked files (exactly six):

- `src/components/sections/FeatureGrid.astro` (new) — approved Feature Grid section, blank surfaces, static fallback anchor, scoped skin and adapter/Ember init.
- `src/pages/index.astro` — composes `<FeatureGrid />` after `<HowItWorks />` and before `<MascotJourney />`.
- `src/lib/motion/ember-grid.ts` — extended existing module (no new library) into the shared Sequential Ember Grid controller; exports `EMBER_TILE_STAGGER`, `EMBER_DWELL_MS`, `EMBER_FADE_MS`, `EMBER_LOOP_CLASS`, `EMBER_ACTIVE_CLASS`, `initSequentialEmberGrid()`, opt-in `initEmberGrid()`.
- `src/styles/abstracts/_ember-grid.scss` (new) + `src/styles/abstracts/_index.scss` — shared SCSS mixins `ember-tile-field`, `ember-tile`, `ember-tile-keyframes`; each section retains its own skin.
- `src/components/ui/CapabilityCard.astro` — uses shared `EMBER_TILE_STAGGER`/SCSS tile primitive and `data-ember-card`; uses explicit `.ember-active` activation for both the automatic loop and fine-pointer hover override (border `#F7B78F50`, shadow `0 9px 24px #00000035, inset 0 1px 0 #F7B78F0d`).
- `src/components/sections/TheShift.astro` — adds `data-ember-group` and initializes shared `initEmberGrid(owner, { motionClass: 'motion-on' })`; all copy/geometry/gradient/mask/emphasis/Learn anchor preserved.
- `src/lib/mascot/feature-grid-adapter.ts` (new) — narrow host bridge: measured Feature Grid/bento/card/anchor geometry cache, mouse-only pointer attention, layout/mode listeners, idempotent dispose.
- `src/lib/mascot/mascot-journey-controller.ts` — extends the single existing page-level journey controller with Feature Grid departure/hidden/reveal/arrival/idle phases, geometric clipping, one `feature-grid-arrival` hop, pointer lean, passage epoch guards and responsive invalidation.

No changes to: How It Works production files, earlier sections/copy/layout, fonts/tokens, mascot geometry/materials/rig/clips/assets/canonical workspace, `package.json`, `pnpm-lock.yaml`, or prior evidence. `pnpm check` reports 0 errors / 0 warnings / 15 hints, all unused variables in evidence scripts (`docs/evidence/task-010/cp07-check.log`).

## 3. Feature Grid section

- Semantic `#feature-grid` (`aria-labelledby="feature-grid-title"`), kicker `Features`, heading `Every detail. Working together.`, intro `Brand context, relevant signals and human decisions stay connected from one move to the next.`, five informational `<article>` cards in DOM order 01–05 with exact approved titles/descriptions.
- Cards 01–05 contain reusable blank `.feature-blank` boundaries only: no fake controls, buttons, links, CTAs, icons, metrics, screenshots or product claims. Decorative tiles, numbers, blank visuals and anchor are `aria-hidden="true"` and `pointer-events: none`.
- 80 decorative tiles total (16 per card) driven by `EMBER_TILE_STAGGER` with 4×4 field, mask, copper/peach skin, `#E66A36` active border and `0 12px 32px #E66A361c` active shadow; 420ms cubic-bezier opacity transition.
- Layout: desktop (>1000px) 3 columns × 2 rows, 16px gap, 1080px inner; Card 01 (1,1), 02 (2,1), 03 (1–2,2), 04 (1,3), 05 (2,3). Tablet (≤1000px) 2 columns, 14px gap, central full-width card. Mobile (≤640px) 1 column in DOM order. Section padding `clamp(90px,10vw,150px) var(--gutter) clamp(88px,10vw,144px)`, mobile `76px 20px 88px`.
- Mascot anchor: desktop Card 04 upper-right with right offset 22px; tablet/mobile above first card (tablet formula, mobile 16px). Static fallback anchor uses production alpha bounds with `sizes="(max-width: 640px) 103px, 137px"` (96px / 72px visible character width at live framing `1.99612 / 2.85`).

## 4. Shared Sequential Ember Grid

Single controller in `src/lib/motion/ember-grid.ts`; both groups opt in via markup (`[data-ember-group]`, `[data-ember-card]`) and `initEmberGrid(owner, { motionClass })`.

- Scheduling: one active card per eligible group; dwell `3600ms`; active class removed and tiles paused immediately; exit fade `420ms`; next card activates after fade completes (dwell 3600 + fade 420 = 4020ms per step). Feature Grid cycle 5 × 4020 = `20.10s`; Shift cycle 4 × 4020 = `16.08s`. Fresh group starts at card 0. Exactly one `setTimeout` per group; no rAF loop, no catch-up burst after delayed timers.
- Group order: Feature Grid DOM 01→05; Shift Understand→Discover→Create→Learn. Fine-pointer hover is an explicit override: entering a card cancels the automatic timer, moves the active effect to that card, and leaving resumes the sequence from the hovered card; coarse/touch and reduced/off modes remain static.
- Eligibility: expressive motion only; requires group visible (IntersectionObserver), owner motion class, `(hover:hover) and (pointer:fine)`, not reduced, not hidden, not paused/off, not quiet, not disposed. Quiet suppresses unsolicited continuous decoration (consistent with existing How It Works quiet policy); explicit How It Works interaction and mascot pointer attention remain available.
- Lifecycle: stop clears timer/active/loop classes, retains current card index (including suspension during fade) and restarts a full dwell on eligible re-entry; no stale callbacks. Dispose invalidates queued callbacks, disconnects observers, removes listeners/classes. Theme changes preserve timer/index. Off/reduced CSS hides grids (`display:none`, `animation:none`); paused/quiet hide grids immediately and pause tiles.
- Reuse guidance: new consumers add `data-ember-group`/`data-ember-card`, a section-specific skin, and call `initEmberGrid(owner, { motionClass })`; shared tile stagger/mixins come from `EMBER_TILE_STAGGER` and `_ember-grid.scss`. Existing shared component consumers are unaffected (only The Shift and Feature Grid opt in).

## 5. The Shift activation-only update

- Verified against Concept 05 (`cp04-shift-concept-diff.txt`): only hover activation changed to `.ember-active`, added loop-off hide rule and shared controller; title/copy/geometry/gradients/mask/tile skin/statement emphasis preserved.
- The old CSS-only hover activation was replaced with explicit controller-owned `.ember-active` state. The automatic sequence remains the default source of illumination; fine-pointer hover temporarily overrides it and leaving resumes the sequence. With motion disabled, production preview matches the baseline HEAD build pixel-for-pixel in light and dark (`cp07-shift-motion-off-diff.txt`, `bbox=None`), confirming no static visual change.

## 6. Bento Explorer — sixth persistent mascot destination

Single page-level `MascotRuntime`, canvas, assets, GPU context and journey controller are reused across Hero → Learn → Gallery → Product Tabs → How It Works → Feature Grid. No new renderer, pose atlas, duplicate anchor, or extra core asset request.

### Coordinate conventions and geometry

All passage geometry is computed in document coordinates (`rect.top + scrollY`) and converted to viewport position each frame; live stage framing is `1.99612 / 2.85` (visible character width 96px desktop/tablet, 72px ≤640px; backing canvas measured 137×137 desktop, 103×103 mobile). Stage ground is the character's bottom edge aligned to the destination card top; anchor right offset is 22px desktop, tablet reference formula, 16px mobile.

- `departSpan = max(150px, .28 * vh)`; departure begins as actual Workflow Guide scenario selector top approaches `.25 * vh`; `departEnd = selectorDocTop - .25 * vh + departSpan`; smoothstep q.
- Reveal start `max(bentoDocTop - .94 * vh, departEnd + max(48px, .06 * vh))`, fitted to reachable scroll (`maxScroll`); reveal span `max(150px, .34 * vh)` fitted so full reveal is reached even when content end limits travel; smoothstep q. No artificial spacer.
- Destination: desktop actual Card 04 upper-right (right offset 22px); tablet/mobile actual first card. Anchor and card measurements are cached by `feature-grid-adapter.ts` and invalidated on resize/font/layout/breakpoint/header changes.

### Phases and motion

- Phases: `feature-grid-departure | feature-grid-hidden | feature-grid-reveal | feature-grid-arrival | feature-grid-idle` (zone `feature-grid`). Departure leaves from the actual Workflow Guide anchor and clips geometrically behind the scenario selector top; hidden passage suspends rendering offscreen with full clip and `visibility:hidden`; reveal rises from above the actual destination card top and clips at the card top. Never opacity-only, never teleports while visible, never shows two live anchors.
- One authored `A05_HOP_780` arrival hop (`feature-grid-arrival`): 110ms takeoff, 345ms apex, 580ms landing, 780ms settled, single blink after settle. Rearm below q `.82`, trigger at q ≥ `.995`, guarded by passage epoch/ownership so threshold oscillation or resize cannot replay. Direct/restored load at q ≥ `.995` resolves `idle`/`suppressed` with no replay. Quiet suppresses the hop.
- Pointer attention over Feature Grid cards (mouse only): looks toward actual card centre, restrained directional lean max ±3° (observed ~±2.0°), smooth return to neutral on leave, latest target wins, no queued reactions or per-card hopping. Touch/coarse pointer creates no hover attention. Pointer changes during arrival keep one hop/settle.
- Reverse: retreat behind the appropriate Feature Grid card, hidden transfer, re-emerge at Workflow Guide preserving scenario, step, playing state, intent, suspension, user-pause, sequence and progress (including deliberate pause). No stale proud reaction, replay hop or reset.
- Lifecycle: off/reduced/no-JS/failure use approved static fallback at the appropriate anchor with no live canvas; context loss shows fallback and restores live single canvas; remount/dispose is idempotent; shared pause freezes time-based mascot behavior and both Ember loops; hidden/offscreen suppress loops and rendering; no external requests.

## 7. Accessibility, lifecycle and fallbacks

- Shared motion contract: expressive/quiet/paused/off/reduced, reduced overrides. No new preference or global diagnostic control. Existing shared Pause/Resume control lives only in Hero (see limitations).
- Feature Grid is readable semantic content with no JS; decorative layers hidden from accessibility tree and pointer events; contrast ratios light 15.56/7.71 (Feature Grid) and 11.36/8.34 (Shift), dark 13.88/9.35 and 11.36/8.34; 200%/400% zoom reflow at 720/320 CSS px yields 2/1 columns with no overflow; keyboard theme toggle and Hero pause/resume work without forced scroll or focus.
- No autoplay audio/video, no forced page movement, no new focusable controls inside Feature Grid; no external runtime requests (0 external initial or total requests).

## 8. Verification evidence

All paths are relative to `docs/evidence/task-010/` unless noted.

- Checkpoints 01–06: `baseline-*`, `reference.sha256`, `cp02-validation.log` 25/25, `cp03-controller.log` 43/43, `cp03-browser.log` 31/31, `cp03-loop-timing.log` 8/8, `cp04-shift-concept-diff.txt`, `cp04-shift-motion-off-diff.txt`, `cp05-validation.log` 57/57, `cp06-lifecycle.log` 47/47 plus screenshots/results.
- CP07 build: `cp07-check.log` (82 files, 0 errors, 0 warnings, 15 evidence-script hints), `cp07-build.log` (1 page; only existing >500 kB lazy runtime chunk warning).
- CP07 motion: `cp07-motion-browser.log` 31/31; real-time loops in light and dark `cp07-loop-timing-light.log` / `cp07-loop-timing-dark.log` each 8/8 — Shift cycle ~16090ms, Feature Grid ~20102ms, dwells 3597–3610ms, fades 414–429ms, max active 1, running tiles 16, zero overlaps.
- CP07 responsive/visual: `cp07-responsive.log` 58/58 (`cp07-responsive.mjs`, `cp07-responsive-results.json`) covering 319/390 coarse and fine/640/768/1000/1001/1440/1920 light+dark, short desktop, landscape, DPR2, coarse desktop, breakpoint resize, partial departure/reveal, all five active states, full section shots, Shift loop active/motion-off, no-JS and reduced desktop/mobile.
- CP07 recordings (`cp07-recording.mjs`, `cp07-recording.log`, 3/3): `task-010-bento-explorer.mp4` (guide departure → hidden → Card 04 reveal/hop → automatic sequence 1→2→3→4→0→1 with no pointer hover → pointer attention → reverse to guide with preserved paused How It Works state), `task-010-shift-loop.mp4` (complete Understand→Discover→Create→Learn→Understand loop, 16066ms), `task-010-mobile-arrival.mp4` (mobile reveal/arrival/first-card anchor + coarse touch static treatment). Still frames: `cp07-recording-arrival-light.png`, `cp07-recording-mobile-arrival.png`.
- CP07 typography regression: `typography-after-010-results.json`, `cp07-typography-diff.txt` — all font/weight/line-height/color/relative geometry values match approved Task 009A final `typography-after-results.json`; 319px capture is identical; only absolute viewport offset/scroll-driven selected-tab background differed in the harness capture (Task 009A `typography-before-results.json` is pre-Task-009A-fix, not a baseline).
- CP07 regression reruns of available Task 003–009A suites in `regression/`:
  - PASS: `cp04-full` (Task 009 How It Works full, 0 errors across phases), `cp05-core` 21/21, `cp05-supplement` 18/18, `cp06-interactions` 12/12, `cp06-lifecycle` 11/11, `cp06-fallbacks` 9/9, `cp07-visual` 8/8 (28 shots), `cp07-visual-supplement` 2/2, `cp07-payload` 2/2, `clock-tests` 19/19, `a-acceptance` 23/23, `clock-browser-tests` 8/8, `clock-browser-interactions` 9/9.
  - `cp06-resize-modes` 4/6: two legacy Task 009 failures (`resize_while_clipped_no_duplicate_or_errors`, `resize_while_airborne_resolves_once`) now observe the new trailing Feature Grid passage instead of the old guide phase because Feature Grid follows How It Works; superseded by Task 010 CP05/CP06 resize coverage (`cp05-validation.log`, `cp06-lifecycle.log`). Old logs preserved.
  - `cp07-responsive` 12/13: one pre-existing legacy failure `responsive_768_fine` (tilted backing-buffer bounding box 143 vs expected 137–141 due to `rotate(-1.4deg)`), explicitly not to be fixed per task scope; Task 010 CP07 responsive suite covers 768px layout/behavior.
  - Historical `cp05-reactions-mobile` was not re-run (source script not present in repository evidence; only Task 009A result 12/14 with two `suspended` vs `paused` assertions preserved). Not claimed resolved or weakened.
  - Initial hover-only Shift expectations are retained as historical evidence. The requested manual hover override now composes with the approved sequential activation; `cp07-hover-override.log` verifies sequence stop, hovered-card activation and leave/resume.
- CP07 integrity (`cp07-integrity.log` 8/8, `cp07-integrity-results.json`, `changed-files.txt`, `baseline-source-public.sha256`, `final-source-public.sha256`): only the expected six tracked + three new production files changed; protected prior sections/runtime/canonical mascot assets/manifests unchanged; references private; dist 26 files / 3,180,361 bytes.
- CP07 hardware benchmark (`cp07-benchmark.mjs`, `cp07-benchmark.log`, `cp07-benchmark-results.json`): WebGL2 hardware renderer `ANGLE (Intel, Mesa Intel(R) HD Graphics 620 (KBL GT2), OpenGL 4.6)`, 1440×900 DPR1 and 390×844 coarse emulation, 30s principal samples. All scenarios sustained ≥30fps (median 16.7ms, 0 long tasks except offscreen 1×53ms; 0 layout shifts; 0 console/errors; 1 runtime/canvas; single cold-load core requests; 0 external requests; JS 216,313 transfer bytes / 213,313 encoded, CSS 12,048 / 11,748, total transfer 1,780,512 bytes). Mean FPS: Shift active 56.3 (p95 33.3), Feature Grid active 59.4 (p95 16.8), repeat 55.1 (p95 33.3), pointer 59.0, guide↔grid reverse 58.7, paused 60.0, offscreen 58.7, hidden 59.5, gallery 59.8, Product Tabs 58.7, walkthrough 59.9, mobile coarse 59.8. One soft criterion (`near60` ≥58fps) missed on Shift active and Feature Grid repeat; all sustained-30 and functional checks passed (18/19 checks).

## 9. Deviations, limitations and prior issue status

- Visual approval is pending founder review; screenshots/recordings are actual production captures and not a substitute for founder approval. No release-readiness claim is made.
- The existing shared Pause/Resume control is still only in Hero; Task 010 did not add new visible UI. Report for founder review.
- Hardware benchmark principal active samples on Intel HD620 headless Xvfb measured 55.1–59.4fps with occasional 33ms frames and no long tasks; earlier representative sections match Task 009A baseline (gallery 59.8 vs 59.9, tabs 58.7 vs 60, walkthrough 59.9 vs 59.9). No field Core Web Vitals or physical-mobile claims; mobile numbers are 390×844 coarse emulation.
- Task 009A legacy failures preserved and not fixed: `cp05-reactions-mobile` 12/14 historical (script unavailable), legacy `cp06-resize-modes` two superseded assertions, legacy `cp07-responsive` tilted backing-buffer assertion. Task 010 introduced no new production regression.
- Shift motion-off baseline comparison required identical GPU flags; baseline HEAD build at `/tmp/opencode/baseline-010` and production preview were pixel-identical for light/dark (`cp07-shift-motion-off-diff.txt`). Earlier captures without GPU flags differed only by GPU rasterization noise and are not used as the baseline.

## 10. Local review and shutdown

Review locally with:

```bash
cd /home/matrix/Documents/lunes-website
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
```

URL: `http://127.0.0.1:4173/`

Task-owned processes (preview 4173, baseline preview 4174, dev server 4321, headless Chrome 9333) were stopped after evidence capture; see `docs/evidence/task-010/shutdown.txt` and the final execution report. Evidence scripts in `docs/evidence/task-010/` require a running preview on 4173 (override with `PREVIEW_URL`) and use the local CDP helper `lib/cdp.mjs`.

## 11. Evidence index

- `docs/evidence/task-010/` — logs, scripts, JSON results, screenshots, three MP4 recordings, hashes/manifests, regression copies/results.
- `docs/task-010/progress.md` — checkpoint-by-checkpoint progress and gates.
- `docs/task-010/README.md` — this document.
