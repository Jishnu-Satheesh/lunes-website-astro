# LUNES — WEBSITE TASK 010
## Feature Grid & Sequential Ember Grid
### DeepSeek V4.1 Flash — Sequential Execution Edition

**Workspace:** `/home/matrix/Documents/lunes-website`  
**Agent:** DeepSeek V4.1 Flash (high reasoning if available)  
**Authorization:** Implement founder-approved Feature Grid Concept 02 and the activation-only update to The Shift Concept 05. No other production changes are authorized.  
**Approved production baseline:** `34af5ed3cdc11fa54c3a1f670f4fc064cea81df0` (Task 009A).  
**Status of prior task:** Task 009 and all three 009A work packages are founder-approved. Two legacy mobile assertions are open for test-only resolution; they are not authorization to alter How It Works production behavior. Further website/mascot optimization is deferred.

## Mission and execution discipline

Add the sixth main section immediately after How It Works: Connected Intelligence / Ember Bento / Bento Explorer. Reuse the existing live mascot and Ember Grid. Update only The Shift's card effect activation to the approved continuous sequential loop. Preserve everything unrelated, especially all previous section copy, layout, materials, motion, state and mascot anchors.

Execute seven checkpoints below in order. Maintain `docs/task-010/progress.md` with checkpoint status, files, ownership decisions, verified invariants, exact commands/results, remaining work and blockers. After context compaction reread this record and relevant references/source. Validate each checkpoint before moving to the next. Fix only introduced regressions within authorized scope; do not weaken assertions or rewrite working systems. If a required change conflicts with founder decisions or a critical blocker persists, preserve completed work and report the smallest remaining repair. Do not involve Codex for routine work. Do not stop at a plan.

# CHECKPOINT 01 — Baseline and reference inspection

## Authoritative references

Website: https://github.com/Jishnu-Satheesh/lunes-website-astro

| Private reference (relative to website root) | SHA-256 |
| --- | --- |
| `references/lunes-feature-grid-concept-02.html` | `70ce9165f4a5c53e2367ea1daedbcba53f3a17c1c9df8c26cf1ad7c918df9ac9` |
| `references/lunes-shift-concept-05.html` | `2f58e21023885e265bc305f3ff7e2b706901d6c3fa6228992d631a3fbca3f80e` |

The handoff contains both unchanged self-contained HTML references plus supporting desktop light/dark Feature Grid and desktop Shift screenshots. Verify their hashes; inspect actual CSS, markup, JavaScript and screenshots. Stop for reference discrepancies. Concept 02 supersedes Feature Grid Concept 01; Shift Concept 05 supersedes Concept 04 ONLY for sequential activation. Earlier production Task 006 remains the authority for every other aspect of The Shift. The references have abbreviated earlier sections, review toolbars, fallback fonts, embedded rendered pose atlases, approximate canvas framing and artificial trailing space. Do not copy those into production or replace any earlier section with prototype context. In particular, the Feature Grid prototype includes an old capped How It Works clock: **do not port it or change the corrected 009A clock.** Use approved production fonts and actual geometry, not the pose atlas framing.

Source precedence: latest explicit founder decisions > the two approved reference deltas > approved current production > older references/docs. Preserve private references outside `public/` and `dist/`.

Inspect working tree and local HEAD read-only. If newer/unrelated edits exist, preserve them; explain relationship to baseline. No checkout/reset/stash. Run `pnpm check` and `pnpm build`, record baseline hashes and representative screenshots, and identify existing executable regression suites. Inspect actual paths/signatures, including:

- `src/pages/index.astro`, Hero, TheShift, CapabilityCard, FeatureCarousel, ProductTabs, HowItWorks, MascotJourney, existing layout and shared SCSS/tokens.
- `src/lib/motion/ember-grid.ts`, shared motion preference/coordinator contracts, Shift illumination, Butterflow, Product Tabs, `how-it-works.ts`, `how-it-works-clock.ts`.
- `src/lib/mascot/mascot-journey-controller.ts`, existing gallery/product-tabs/how-it-works adapters, runtime and static fallback assets.
- Task 006–009A docs and evidence, especially `docs/task-009a/README.md` and `c-benchmark-results.json` under `docs/evidence/task-009a/`.

Protected invariants: header/nav/theme/footer unchanged; capsule thresholds 32/16px; light default and persisted dark; Hero copy, blank preview, cursor and Molten Horizon response 0.4 / ambient 0.25; Hero 780ms deliberate hop and exclusive 0.35 landing disturbance; Shift exact copy, geometry, gradient, emphasis and Learn anchor; gallery six blank cards, Butterflow and Card Hopper; Product Lens four tabs, Liquid Selection and Curious Inspector; How It Works three journeys/nine steps, typography fix, static active focus, Ember Fill and 12.6s eligible-time clock, guide anchor/96–72px and all playback intent/visibility rules; existing mascot rig, materials, assets and canonical workspace; package manifest/lockfile. Only necessary ownership changes, shared Ember Grid activation and new Feature Grid are authorized.

Gate 01: references verified, baseline checks documented, ownership and protected inventory understood; no unrelated modifications.

# CHECKPOINT 02 — Ember Bento composition

Create `src/components/sections/FeatureGrid.astro` (or equivalent) and compose after HowItWorks, before MascotJourney host. Semantic initial HTML, labelled section with heading, five informational articles, each with numbered caption, H3 and description. DOM order 01–05; no clickable fake cards, no extra buttons, navigation, CTA, fake UI, icons, metrics or product screenshots. Blank surfaces remain blank. All copy is approved for private development only, not proof of release-ready functionality. Do not change platform scope/policy or infer publication approval.

## Exact copy

Eyebrow: **Features**

Heading: **Every detail. Working together.** (first phrase muted)

Introduction: Brand context, relevant signals and human decisions stay connected from one move to the next.

01 — **Brand context, carried forward.**

Bring reviewed Brand DNA into the work, so decisions start from your business rather than a blank prompt.

02 — **Research with permission.**

Explore relevant signals from authorized sources to give opportunities a clearer context.

03 — **The final say is yours.**

Review proposed work before it moves forward. Supported publication and spend require separate approvals.

04 — **Creative that stays connected.**

Prepare campaign assets in the context of your brand and the proposed marketing direction.

05 — **Learning that carries forward.**

Use reviewed insights and available performance signals to inform the next proposal.

## Section material and typography

Use existing self-hosted MuseoModerno and TASA Orbiter; preserve global tokens. Scoped reference values:

| Token | Light | Dark |
| --- | --- | --- |
| grid-card | #FDFBF8 | #292625 |
| grid-edge | #D9D2CA | #514944 |
| grid-blank | #F9F6F2 | #242322 |
| grid-copper | #F1C5AA | #5A392D |
| grid-glow | #F7B78F55 | #E66A3626 |
| grid-stone | #E8E1DA | #39332F |

Static background: `radial-gradient(ellipse at 76% 46%, var(--grid-glow), transparent 57%), radial-gradient(ellipse at 9% 34%, var(--grid-stone), transparent 54%), var(--canvas)`. No extra renderer or animated ambient material. Isolate/clip horizontal overflow without clipping necessary mascot travel; shared host remains outside the section clipping context.

- Existing gutter; reference `clamp(20px,5vw,100px)`; inner max 1080px.
- Section top `clamp(90px,10vw,150px)`, bottom `clamp(88px,10vw,144px)`; scroll margin reference 90px, respect actual sticky nav.
- Heading centered, max 920px. Eyebrow 14px/550 with 18px bottom margin. H2 MuseoModerno 600, `clamp(36px,4.1vw,59px)`, 1.1 line height, −.045em tracking. First phrase muted. Intro max 580px, 20px top margin, 17px/1.6 muted.
- **Reduced heading-to-bento gap:** `clamp(90px,7.4vw,116px)` (about 107px at 1440 and 116px at 1920), 104px at ≤1000px, 90px at ≤640px. Do not restore the older larger gap. Preserve hop clearance and actual font wrapping; report any unavoidable small correction, do not silently change dimensions.

## Desktop bento (>1000px)

Three equal columns, two rows `repeat(2,minmax(268px,auto))`, gap 16px. Positions (row, column): 01=(1,1), 02=(2,1), 03=(1–2,2), 04=(1,3), 05=(2,3). Central card spans rows; human authority is central, **mascot is on Card 04, not 03**.

Card: flex column, min-width 0, min-height 278px, padding 20px, radius 22px, background `color-mix(in srgb,var(--grid-card) 89%,transparent)`, border `1px solid color-mix(in srgb,var(--grid-edge) 75%,transparent)`, shadow `0 14px 36px #34251b09`; border transition 340ms, shadow 420ms. Central background `linear-gradient(150deg,color-mix(in srgb,var(--grid-copper) 30%,var(--grid-card)),var(--grid-card) 75%)`.

Visual surface: flex:1, min-height 126px, bottom gap 18px, padding 12px, radius 15px, 1px grid-edge border. Gradient `linear-gradient(150deg,color-mix(in srgb,var(--grid-copper) 65%,var(--grid-card)),var(--grid-stone) 75%,var(--grid-card))`. Cards 02/05 use `linear-gradient(150deg,var(--grid-stone),var(--grid-card))`. Central surface min-height 370px, padding 18px. Inner blank fills surface, radius 10px, grid-blank background, grid-edge border. No fabricated product controls or decoration inside blank.

Copy region min-height 104px. Number 11px tabular, .08em tracking, muted, margin-bottom 7px. Title TASA Orbiter 17px/650, line-height 1.28, −.018em. Description 14px/1.48 muted, margin-top 7px. Central title 23px, −.03em; description 15px. Allow natural growth, no clipping.

## Tablet (641–1000px)

Two columns, 14px gap, natural rows; 01/02 first row, 03 full width, 04/05 final row. Central min-height 340px, visual min-height 220px. 104px heading-to-grid gap. Mascot above first card near its right edge (reference anchor uses `right:calc((100% - 14px)/2 + 14px + 16px)`). Use real card geometry, not absolute document offsets.

## Mobile (≤640px)

Single column in DOM order, gap 14px. Section padding 76px 20px 88px; scroll margin 110px reference. Heading left aligned, `clamp(34px,9vw,44px)`; intro 15px, 17px top margin. Bento gap 90px. Cards natural height, padding 16px, radius 20px. Visual surface ratio 16:9, flex none, min-height 0, bottom margin 15px, padding 10px. Central surface ratio 4:3, padding 12px, central title 21px. Copy min-height 0. Mascot above first card, right offset 16px. Do not move it to Card 04 on tablet/mobile: the founder-approved Concept 02 preserves the original responsive anchor.

Gate 02: exact copy, one new section, blank surfaces, both themes and geometry match Concept 02, all five articles accessible with no JS, no horizontal document overflow or previous section changes. Verify actual production font metrics.

# CHECKPOINT 03 — Shared Sequential Ember Grid

Extend existing `ember-grid.ts` / component/SCSS primitive; do not introduce duplicate independent code or a new animation library. Provide a small reusable group controller (e.g. group element + ordered cards + motion state + visibility), with independent sequence state per group and shared scheduler/lifecycle logic. Retain section-specific styling; do not replace Shift's approved mask/tile geometry with Feature Grid's different material treatment.

## Approved activation contract

- Automatic loop while eligible. No pointer hover required. No hover override or extra active card. Keep existing pointer-driven mascot attention independent of the decorative loop.
- Exactly one active card per eligible group at a time (or zero during the gap/ineligible state). Only its 16 tile animations run. At normal handoff remove active class, pause its tiles immediately, fade its grid opacity out over 420ms; do not activate next until that fade has completed. No simultaneous animated/illuminated card overlap. Preserve border/shadow transitions and original tile stagger. No perpetual rAF for sequencing.
- Dwell 3600ms, fade 420ms; repeat. Feature Grid DOM order 01→02→03→04→05→01 (not row-major visual order); full ideal cycle 20.10s. Shift Understand→Discover→Create→Learn→Understand, ideal cycle 16.08s. These times include the exit fade after every card, including wraparound.
- Fresh group starts first card. Reference stop clears pending timer and active classes, retains current index; on eligible re-entry restart that card's dwell (no invisible catch-up or advancing stale timers). If suspended during fade, restart retained index, then continue. Test exact boundaries under normal load; delayed timers may extend phases rather than overlap or burst through cards.
- Both groups use the same controller implementation. One active per group is the reference contract; they are spatially separated. Do not create a page-wide artificial sequence or link mascot jumps to the loop.
- Preserve reference fine-pointer and hover-capable media gating (`(hover:hover) and (pointer:fine)`); touch/coarse-only remains static even on a desktop-sized viewport. Narrow fine-pointer desktop windows may animate. Reduced/off/paused/hidden/offscreen disable, with no pending timer or running tile animation; quiet mode follows existing site's policy (no unsolicited continuous animation if quiet disables it). No new preference. Immediate grid hiding on ineligible state, as reference `.bento:not(.ember-loop-on) .card-grid` and `.cards:not(.ember-loop-on) .card-grid` rules. Resume correctly without duplicate timers. Use group visibility from observer, not unrelated mascot readiness; avoid actively animating entirely offscreen cards where possible, while retaining sequence order and timing. No production diagnostic global.
- Keep existing shared Pause/Resume source of truth. Long-running autonomous decoration must have a usable pause path; verify keyboard access to existing control and report the outstanding global control placement issue for founder review, without adding unapproved visible UI. All semantic text stays readable. No fake focusable articles. Decorative layers aria-hidden, pointer-events:none, behind copy and blank surfaces. No new scrolling behavior, card movement, border chase, scaling, new glow system or Ember Trace.

## Feature Grid styling from Concept 02

Use existing tile animation logic with section-specific skin. Grid covers card (4x4 equal rows/columns), inset 0, z-index -1, overflow hidden, inherit radius; mask `linear-gradient(to bottom,#000,#000b 65%,transparent)`, subtle radial background `radial-gradient(ellipse at 8% 0%,#E66A3624,transparent 70%)`; opacity transition 420ms `cubic-bezier(.22,.61,.36,1)`. Tile dividers `#E66A3623`; primary #E66A36, every third tile #F7B78F. 3.6s ease-in-out infinite keyframes: 0%,100%=0; 13%=.02; 32%=peak; 48%=peak×.48; 67%=0. Default paused. Active border #E66A3666, shadow `0 12px 32px #E66A361c`.

Extract tile delays and peaks verbatim from reference. Row-major values (delay seconds, peak):

- --tile-delay:-0.9s;--tile-peak:0.18 | --tile-delay:-2.7s;--tile-peak:0.1 | --tile-delay:-1.4s;--tile-peak:0.13 | --tile-delay:-3.1s;--tile-peak:0.08

- --tile-delay:-2.5s;--tile-peak:0.1 | --tile-delay:-0.3s;--tile-peak:0.14 | --tile-delay:-1.15s;--tile-peak:0.19 | --tile-delay:-2.1s;--tile-peak:0.12

- --tile-delay:-0.6s;--tile-peak:0.08 | --tile-delay:-2.9s;--tile-peak:0.15 | --tile-delay:-1.9s;--tile-peak:0.1 | --tile-delay:-0.1s;--tile-peak:0.07

- --tile-delay:-2.2s;--tile-peak:0.11 | --tile-delay:-0.8s;--tile-peak:0.07 | --tile-delay:-3.3s;--tile-peak:0.09 | --tile-delay:-1.65s;--tile-peak:0.06

Use identical existing Shift tile choreography and values, rather than adopting the Feature Grid skin. Test controller independently using controlled timers plus browser computed styles. Ensure stop/dispose invalidates queued callbacks, observers and media/preference subscriptions; no stale state on remount, theme or resize. Avoid repeatedly querying or recreating tile DOM.

Gate 03: full 5-card loop + wraparound, max 1 active / 16 running tile animations, 420ms nonoverlapping exit, correct reference skin, no idle/ineligible continuous work. Native hover cannot activate a second card. Both themes; reduced, coarse, pause, hidden, offscreen, remount tested.

# CHECKPOINT 04 — The Shift activation-only update

Apply the same controller to the existing four CapabilityCards (not a duplicate Shift section). Use The Shift Concept 05 for activation only. Compare Concept 04/current production to Concept 05 and confirm all non-activation changes are out of scope. Preserve copy, layout, card dimensions, border at rest, font, gradients, shadow, mask, delays/peaks, existing responsive geometry, scroll-driven text emphasis and Hero→Learn→Gallery choreography. Do not port prototype canvas, earlier styles, review toolbar or changes to page structure. Replace hover selectors that could independently animate with one explicit sequence active state; preserve established pointer attention for mascot. Keep Shift reference active border `#F7B78F50`, shadow `0 9px 24px #00000035,inset 0 1px 0 #F7B78F0d` and existing tile skin. Confirm against actual approved production styling and Concept 05.

Use a common controller and lifecycle, not independent copy/pasted timers. Check all original Shift cards retain their semantic structure and no unrelated shared component consumer is changed. If existing primitive is used elsewhere, opt in only these two groups.

Gate 04: Understand→Discover→Create→Learn→repeat; one active, no overlap; matched baseline screenshots with motion disabled, matched static geometry and text emphasis; pointer no longer changes active-card sequence; Hero/Shift/Gallery journey unaffected; no duplicate controller implementation.

# CHECKPOINT 05 — Bento Explorer (sixth persistent mascot destination)

Incrementally extend actual existing page-level ownership/section-anchor architecture. Prefer a narrow `feature-grid-adapter.ts` and local anchor registration (actual project conventions) rather than growing unrelated special cases or rewriting runtime. Keep one live MascotRuntime, one mascot canvas, same assets and same GPU context across Hero → Learn → Gallery → Product Tabs → How It Works → Feature Grid. Do not copy pose atlas or add new renderer. Existing fallback static artwork can be present at static anchors only in no-JS/reduced/off/failure paths; never duplicate visible live mascot. Preserve all approved prior positions/sizes, behaviors, core asset request count, visibility/context-loss recovery and shared pause.

## Ownership

Page-level controller owns section, transition phases, clipping, presentation transforms, visibility and event routing. Feature adapter owns measured bento anchor and local card attention; shared Ember Grid controller owns only decorative activation. Existing runtime owns authored pose/gaze/deformation/blink/breath/physical hop/GPU. Do not let two write same channel simultaneously; ignore obsolete generation events. No automatic mascot jumps or eye reactions tied to automatic loop unless explicitly approved later. Pointer card hover remains separate even when a different card is automatically illuminated.

## Hidden passage and actual geometry

- Depart from the actual Workflow Guide anchor above scenario selector. Glance down, restrained anticipation and playful retreat behind selector's upper edge. Geometric clipping, never opacity-only. Preserve previous Guide timing, pause/playback state and local reactions until handoff. Suppress guide reactions after ownership leaves; do not reset scenario, step or corrected eligible-time clock.
- Concept 02 placement: `departSpan=max(150px, .28*vh)`; departure begins when scenario top approaches .25vh; smoothstep. Reference `departEnd=selectorDocTop-.25*vh+departSpan`. Reveal start `max(bentoDocTop-.94*vh, departEnd+max(48px,.06*vh))`; reveal span `max(150px,.34*vh)`; smoothstep. Adapt to actual production geometry, sticky header and reachable scroll. Preserve a fully concealed interval on tall/short viewports; if content end limits travel, adjust reveal span to reach full reveal, not artificial spacer or another section. Never show two anchors or teleport while visible.
- Fully concealed: suspend rendering, retain runtime and assets; transfer position only while hidden. Geometric reveal from above actual destination card top; desktop Card 04 upper-right, right offset reference 22px. Tablet/mobile first card near right edge (tablet reference above; mobile 16px). Do not center on Card 03. Maintain 96px desktop / 72px ≤640px visible width, neutral ground contact aligned to top edge. Use actual live framing fraction `1.99612 / 2.85` (roughly 137.066 / 102.8 CSS px square stage) and production alpha bounds, not prototype factor 1.19255. No change to approved guide/earlier scale.
- Reveal eye-led peek, subtle lean, then one authored `A05_HOP_780` arrival, settle/wobble and blink. Timing 110ms takeoff, 345ms apex, 580ms landing, 780ms settled. Reference rearm at .82 and trigger at .995; use real passage epoch/ownership guard so tiny scroll oscillations cannot repeat hop. Do not double wrapper vertical lift with rig root motion; no asset/rig edits. Keep sufficient clearance from heading, copy and card content; preserve approved tighter spacing and report if actual fonts force correction.
- Idle: gentle breathing, natural blink, pointer attention. On mouse hover over a feature card, look toward actual card centre and restrained directional lean (reference max ±3°); on exit return smoothly to neutral. Latest target wins, no queued reactions, no hopping per card. Touch no simulated hover. Maintain existing physical motion priority if pointer changes during arrival. No new interactive mascot button, no cursor follower, no landing pulses. Hero's deliberate hop remains sole eligible 0.35 Molten Horizon disturbance.
- Reverse: retreat behind appropriate Feature Grid card, hidden transfer, re-emerge at Workflow Guide; preserve How It Works state, including deliberate pause versus temporary suspension. No stale proud reaction, hop or reset. Direct/restored scroll or skipped sections resolve correct anchor without replaying earlier travel. Recalculate on resize/font/layout/breakpoint changes, prevent geometry/scroll-width inflation and clipping. Don't fix unrelated pre-existing tilted backing buffer measurement.

Gate 05: actual guide departure, invisible passage, desktop Card 04 and responsive first-card reveal, one hop and stable ground, pointer responses, reverse and no duplicated renderer/asset request. Confirm How It Works selection, clock and Guide preserved and previous journey segments still operate after adding trailing content.

# CHECKPOINT 06 — Lifecycle, accessibility and interruptions

Use current shared motion contract (express/quiet/paused/off/reduced); reduced overrides. No new independent preference, no motion forced on. Expressive full approved motion; quiet suppress unsolicited continuous decoration where existing policy requires, calm mascot. Paused freezes time-based mascot behavior while resolving scroll ownership; both sequences static. Off/reduced/no-JS use readable content and approved static character at appropriate anchors, no unnecessary live assets. Respect visibility and offscreen; no stale callbacks/active classes when disposed. Theme switch preserves geometry and sequence eligibility without duplicate loops. Asset failure/context loss keeps cards and content usable; decoration must not depend on WebGL success. Preserve production progressive enhancement and initial HTML SEO. No autoplay audio, no forced page movement or focus changes. Check actual text contrast at peak Ember Grid, zoom/reflow and keyboard.

Test rapid forward/reverse scroll, skipped section, restored scroll, small threshold oscillation, resize while clipped/airborne, desktop/tablet/mobile breakpoint swaps, pointer enter/exit during sequence/arrival, pause during dwell/fade/flight/loading, reduced/off mid-loop, quiet, hidden and visible document, both groups offscreen/re-entry, both themes, remount/dispose, failure/context-loss. Ensure offscreen timers/tiles/mascot render suspended, no stale events, no double hop, no hidden hit areas, no new GPU context, no forced scroll and no extra runtime fetches. Avoid per-frame layout reads of every card, unnecessary allocations, continuous loops for sequence.

Prior Task 009A legacy assertions: preserve original failed evidence and status. Do not modify How It Works or weaken tests to get green. If executing prior separately authorized test-only recheck, use a fresh state, explicitly assert active intent and actual step visibility, test suspension→resume separately from deliberate pause, document separately and preserve evidence. Do not claim resolved without actual rerun. Task 010 must not introduce a new regression; if a real prior production issue is found report it, not fix without authorization.

Gate 06: verified lifecycle, interruptions and fallbacks, all responsive content usable, correct single ownership, no new production behavior beyond scope.

# CHECKPOINT 07 — Final verification and evidence

## Build and regression

Run `pnpm check` and `pnpm build`. Existing lazy runtime chunk warning alone is not a new failure. Re-run available original Task 003–009A regression suites (report exact original vs new equivalents and tests not run). At minimum verify nav/theme, Hero hop/pulse, Shift layout/illumination, all existing journeys and reverse, six gallery cards and Butterflow, Product Lens selection, How It Works typography, actual 12.6s eligible clock and mobile pause/suspension, one runtime/asset set, offscreen and failures. Preserve historical test results. Old hover-only Shift assertions are legitimately superseded by new approved activation; retain old evidence and explicitly replace only those expectations in new tests, never silently mark old checks passed. Distinguish known legacy 009A discrepancy from new failures.

## Responsive and visual

Test 319,390,640,768,1000,1001,1440,1920px, both themes; short desktop, landscape, coarse, DPR2, no-JS and reduced motion. Verify five bento cards (3/2/1 columns; central span correct), exact copy, blank boundaries, heading spacing, no overflow, readable text, neutral mascot ground and hop clearance. Verify 1000/1001 transition, no overlap during resize. Compare The Shift motion-off before/after using equivalent scroll positions, fonts, themes. Capture compact actual production screenshots: Feature Grid full light/dark, mobile light/dark, tablet, Card 04 anchor, partial departure/reveal, each active state or representative cycle, reduced/no-JS; Shift baseline vs updated loop. Do not confuse screenshots with motion evidence.

## Motion tests

Use actual production browser plus controlled sequence tests: record active indexes and running tile counts throughout at least two complete loops per group (including wrap and a fade), pointer over inactive card must not create an additional active card, verify no overlap during handoffs, all 16 expected tiles with original stagger, zero running while disabled, cancel timer during dwell and fade, re-entry retained index, preference switches, theme changes, group isolation and remount. Test in both themes; report expected/actual dwell and gap (normal scheduler tolerances, no skipped/burst transitions). Capture real desktop video showing Workflow Guide departure → hidden → Card 04 reveal/hop → automatic sequence through all 5 cards with no pointer hover → pointer attention to other card → reverse to Guide; separate short Shift complete loop recording. Capture mobile arrival/first-card anchor and static coarse-pointer treatment. If recording unavailable report limitation, do not fabricate.

## Hardware performance

Use production preview on available Intel HD620 and verify actual WebGL renderer (previous verified ANGLE Intel/Mesa OpenGL 4.6). Avoid software overrides; no system/driver/security changes. If only SwiftShader available, report separately and hardware verification BLOCKED/PARTIAL, not an equivalent hardware benchmark. Use 1440×900 DPR1 and 390×844 coarse mobile emulation; repeat principal active sample. Warm up, aim ~30s per scenario: Shift active sequence, Feature Grid active sequence + live mascot, pointer reaction, guide→grid and reverse, mobile, paused/hidden/offscreen. Also compare representative earlier sections. Record average FPS, median/p95/max frame interval, long tasks, app callback counts, timer state, active tile count, canvas/backing sizes, runtime count, core asset requests, JS/CSS/payload, console/network errors and layout shift sources. Distinguish display frame metrics from app rAF counts and desktop emulation from physical mobile. No field CWV claims. Baseline 009A hardware: gallery 59.9, tabs 60, transition 59.8, walkthrough 59.9, rapid 59.4, mobile viewport 60fps; comparison only. Aim smooth 60 and sustained ≥30 on available hardware. Diagnose measured regressions; no unauthorized optimization or fidelity cuts.

## Integrity

Hash against baseline, list every expected changed file with reason. Verify canonical mascot workspace, copied geometry/animation/static fallback assets, dependency manifest/lockfile, all protected prior sections except narrow authorized Shift activation and ownership integration. No external runtime requests, private references not in dist. Stop task-owned loopback preview/browser processes, report ports and shutdown.

Gate 07: check/build, targeted and previous regressions, motion/visual evidence, integrity and hardware measurement (or explicit blocker). No technical PASS if critical new regressions remain. Founder visual approval and release approval are separate.

# Deliverables and scope

- New FeatureGrid Astro section and reusable blank demonstration boundaries.
- Shared sequential Ember Grid controller with two skins and opt-in groups, updated Shift activation only.
- Sixth-destination Bento Explorer using same runtime, responsive anchor and reactions.
- `docs/task-010/README.md`, `docs/task-010/progress.md`, `docs/evidence/task-010/` containing compact actual evidence, logs, scripts/results, measurements, screenshots, recordings and protected inventory. Document design/reference provenance, group scheduling and lifecycle, card order, motion ownership, coordinate conventions, fallback, test coverage, deviations/limitations, reuse guidance and known prior issue status.

Expected production file families: `FeatureGrid.astro`, homepage composition, existing shared Ember Grid module/component/style and Shift integration, small feature-grid adapter, narrow journey controller/presentation host changes if necessary. Confirm actual names and minimal ownership; no unrelated edits. Do not modify How It Works production files, earlier copy/layout, fonts/tokens, mascot geometry/materials/rig/clips/canonical workspace, product platform/roadmap, dependency or package security settings. No Ember Trace, fake product UI or claims, pricing/FAQ/next section, further optimizations, additional animation engine, paid calls, external asset upload, Git writes (commit/push/PR/reset/stash), cloud/deploy/publish. Separate founder authorization required. Local review only, loopback.

## Final report

Return `LUNES — WEBSITE TASK 010 EXECUTION REPORT` with overall PASS / PARTIAL / BLOCKED / FAIL, seven checkpoint statuses and evidence, actual source changes, reference fidelity/deviations, both sequential loop results, mascot journey/anchors/runtime integrity, responsive/accessibility and actual regression counts (including pre-existing failures and superseded hover assertions), hardware renderer/performance/payload, screenshot/recording paths, exact local review command/URL, integrity and shutdown, limitations and smallest next action. Explicitly mark visual approval pending founder review. Do not claim release readiness.

Implement, validate, report and stop. Do not begin Task 011.
