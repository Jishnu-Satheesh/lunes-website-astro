# LUNES — WEBSITE TASK 009
## How It Works · Guided Canvas / Ember Fill / Sequential Focus / Workflow Guide

**Agent:** DeepSeek V4.1 Flash (high reasoning, if available)  
**Workspace:** `/home/matrix/Documents/lunes-website`  
**Approved baseline:** Task 008, commit `bb7773e3d1c4f56360a9bf9ed39236a10185e560`  
**Scope:** Implement founder-approved How It Works Concept 03 only. No Ember Trace, no new dependencies, no platform application changes, no Git writes, no deployment.

## Mission and execution discipline

Add How It Works immediately after Product Tabs. Deliver a calm, explanatory three-journey walkthrough: the selected scenario's entire background communicates progress, three blank demonstration surfaces show sequential static active emphasis, and the existing live mascot acts as a stable Workflow Guide. Preserve the visitor's authority over navigation and motion.

Complete seven checkpoints in order. At each checkpoint inspect the actual relevant source, document ownership, implement the smallest justified changes, test, fix regressions and record results in `docs/task-009/progress.md`. Continue automatically after a passing gate. Resume from the progress record after context compaction; do not repeatedly load large unrelated evidence or rewrite working modules. Preserve unrelated local changes. Stop for an unresolved critical blocker or contradiction in approved scope. Report precise reproduction and smallest next repair. Codex is reserved for demonstrated difficult blockers; do not depend on it for routine work. Do not stop after producing a plan.

---

# CHECKPOINT 01 — Baseline and reference

## Authoritative references

- Website: https://github.com/Jishnu-Satheesh/lunes-website-astro
- Approved Task 008 baseline: `bb7773e3d1c4f56360a9bf9ed39236a10185e560` (last reviewed baseline, verify actual local HEAD; do not reset it).
- Approved interactive design: `references/lunes-how-it-works-concept-03.html`
- SHA-256: `3d9f11de5c3267e77371dc9d2aae0f0809e39a8f8ee27a67bced108bb933ad8b`
- Optional supporting screenshots: `references/how-it-works-concept-03-desktop.png`, `references/how-it-works-concept-03-dark.png`, `references/how-it-works-concept-03-mobile.png` (captured from the actual HTML at the selected Run a campaign / Step 02 state, with review toolbar visually hidden for capture only; fallback fonts and rendered poses, not production screenshots).

Verify the reference hash and inspect its actual markup, CSS and JavaScript. If missing or materially different, report the discrepancy; do not invent replacement visuals. Source precedence: latest explicit founder decisions in this task > approved Concept 03 > approved Task 008 implementation > existing design-system contracts. Concepts 01 and 02 are superseded where they differ. In particular, **Ember Trace is rejected**. The supplied HTML is a private prototype; do not ship the review toolbar, duplicate Product Lens context, artificial trailing spacer, embedded pose atlas, development text or fallback-font assumptions. Keep references outside `public/` and `dist/`.

Inspect actual paths and signatures for `src/pages/index.astro`, Hero, TheShift, FeatureCarousel, ProductTabs, MascotJourney, `src/lib/mascot/mascot-journey-controller.ts`, gallery and product-tabs adapters, runtime facade/motion/pose types, `src/lib/motion/product-tabs.ts`, feature-carousel and Butterflow controllers, motion preferences, theme and SCSS tokens. Read Task 005–008 documentation and available executable tests. Use actual repository structure, not assumed paths. Inspect working tree and record source/asset hashes, build/typecheck status, and baseline screenshots. No reset, checkout, stash, commit or push.

## Protected baseline

Preserve the header, mobile menu, 32px/16px capsule hysteresis, footer theme switch, light default and persisted dark preference, fonts/tokens, hero copy/blank preview, Molten Horizon response 0.4 / ambient speed 0.25, decorative cursor, 780ms deliberate hero hop and 0.35 landing disturbance. Preserve The Shift composition/copy/Ember Grid/illumination, Hero-to-Learn journey, Copper Gallery six blank surfaces, top-right chevrons, Butterflow and Card Hopper, Product Lens four tabs/blank frame/Liquid Selection/Curious Inspector, previous responsive scales, all existing fallbacks and one persistent mascot. No change to navigation destinations or footer controls unless separately authorized. No new product content in earlier previews. Canonical mascot workspace and versioned GLB, rig, clips and fallback PNGs stay unchanged. Existing package manifest and lockfile unchanged. Allow only narrow integration changes needed for the fifth destination.

**Gate 01:** Reference verified and inspected; baseline build/check recorded; file and state ownership documented; protected inventory established; unrelated edits preserved.

---

# CHECKPOINT 02 — Guided Canvas composition

Create `HowItWorks.astro` or equivalent directly after ProductTabs, before footer. Use semantic static Astro markup, SCSS and existing containers/gutters. One left-aligned heading, introduction, three scenario selectors, three steps for the selected journey, and mascot guide anchor. No added CTA, controls below the selector, separate progress bar anywhere, visible “Step 1 of 3” counter, invented product UI, icon decoration or other section.

## Exact approved copy

Eyebrow: **How it works**

Heading (two lines):

Start with your brand.

Build on every move.

Intro: From the first understanding of your business to the next marketing decision, see how the pieces work together.

| Journey | Supporting text |
| --- | --- |
| Establish your brand | Give Lunes the context it needs. |
| Run a campaign | Take an opportunity into action. |
| Learn and improve | Make the next decision better informed. |

### Establish your brand

01 — Share your business context.  
Describe your identity, audience, offers and voice.

02 — Review your Brand DNA.  
Refine the proposed brand foundation until it reflects your business.

03 — Approve your foundation.  
Confirm Brand DNA before operational marketing work begins.

### Run a campaign

01 — Find a direction.  
Explore authorized signals and choose an opportunity to pursue.

02 — Plan and create.  
Prepare a campaign proposal and brand-aware creative for review.

03 — Review and approve.  
Approve supported publication and any spend separately before execution.

### Learn and improve

01 — Observe performance.  
Review available performance signals from authorized channels.

02 — Understand what happened.  
Consider the results, context and uncertainties before drawing conclusions.

03 — Shape the next move.  
Use reviewed insights to guide the next marketing proposal.

These are approved private development messages, not verified release claims. Preserve mandatory Brand DNA, authorized sources, explicit human approvals and separate spend/publication approval policies. Do not invent capabilities or alter the platform roadmap. All nine step titles and descriptions plus journey names must exist in initial HTML. No-JS shows all three named journeys and their step lists in normal flow, without inert buttons or hidden content. Default enhanced state: Establish your brand, Step 01. Blank interiors remain genuinely blank until authentic product UI is approved. No fictitious charts/screens/metrics/logos or artificial controls. Provide a reusable future media boundary per step, but no media playback implementation for nonexistent captures.

## Visual parameters — extracted from Concept 03

Use the reference values as visual starting points, mapped to existing tokens where equivalent. Actual self-hosted MuseoModerno / TASA Orbiter replace prototype fallback fonts. Use a semantic H2, not the prototype's extra H1. Do not alter global brand tokens. Keep warm ivory light canvas `#F5F2EE`, graphite dark canvas `#1D1D1E`. Light primary `#222120`, muted `#55504C`, line `#D9D2CA`, surface `#FDFBF8`; dark primary `#FBF5EF`, muted `#D1CBC6`, line `#514944`, surface `#292625`.

### Section and typography

- Section max outer width 1600px; inner max 1240px; gutters reference `clamp(20px,5vw,100px)`; reuse established compatible page gutters.
- Desktop vertical padding: top `clamp(92px,10vw,144px)`; bottom `clamp(100px,10vw,144px)`.
- Eyebrow: TASA 14px / 550, muted, margin bottom 18px.
- H2: MuseoModerno 600, `clamp(35px,4.2vw,60px)`, line-height 1.1, tracking -.045em, max width 760px. Second phrase in muted colour.
- Intro: TASA 17px, max 570px, margin top 22px.
- Workflow margin top `clamp(110px,10vw,145px)`; grid `minmax(220px,.93fr) minmax(0,3fr)`; gap `clamp(24px,3vw,44px)`; align start.
- At ≤1000px: one-column workflow, gap 28px, top spacing 120px. Scenario selectors become three equal columns, gap 8px. Step cards remain three columns until mobile.
- At ≤640px: section padding `76px 20px 90px`; H2 `clamp(32px,8vw,44px)`; intro 15px; workflow top margin 104px. Scenario selectors stack vertically, gap 6px. Steps stack vertically, gap 26px. No horizontal carousel or forced scrolling here.

### Scenario selector

Desktop column gap 10px. Each native button: min height 92px, radius 18px, padding 19px 18px, border 1px transparent at rest; title 17px/650 line-height 1.3; supporting 13px line-height 1.45, margin-top 5px. Rest transparent; hover track light `#E8E1DA` / dark `#302C29`; selected light `#EDE4DB` / dark `#3C3029`, theme line border. Background/border transitions 380ms. At ≤1000px padding 14px 12px, min height 100px; at ≤640px min height 64px, padding 12px 14px, title 15px, supporting 12px. Natural heights if text wraps. Do not truncate.

### Step demonstrations

Grid three equal columns, gap 16px. Desktop outer surface aspect ratio 1:1.05, radius 22px, padding 13px, 1px theme line. Inner blank surface radius 13px with theme surface/line. The reference uses the following material sequence:

| Step | Light gradient (150deg) | Dark gradient (150deg) |
| --- | --- | --- |
| 01 | `#F1C5AA,#F7E4D7 48%,#FDFBF8` | `#663D2D,#342A27 48%,#292625` |
| 02 | `#E8E1DA,#F5EEE7 48%,#FDFBF8` | `#514944,#342A27 54%,#292625` |
| 03 | `#F7B78F,#F4E8DF 54%,#FDFBF8` | `#754533,#3C3330 50%,#292625` |

Mobile outer ratio 4:3, radius 20px, padding 10px. Captions: top gap 17px (mobile 12px), title 16px/650 line-height 1.35, number chip 11px tabular, 5px radius, padding 1px 5px, 8px title gap. Description 14px, muted, line-height 1.55, margin-top 9px. Preserve all readability. Caption buttons have at least 44px effective hit area, keyboard focus visible. Blank frame decorative; do not make the whole blank product surface a fake interactive application.

Reserve layout for longest corresponding captions at each width; use actual font metrics. Reference enhanced stage minimum height 430px desktop, natural flow ≤1000px. Avoid cumulative layout shift, overlap or needless blank space; keep panel dimensions stable across selections. Mobile scroll remains native, no auto-scrolling the reader to a different step.

**Gate 02:** Exact copy; correct layout, real fonts, both themes, blank surfaces, readable no-JS path, no overflow/overlap and previous sections unchanged.

---

# CHECKPOINT 03 — Ember Fill

Use the entire selected scenario's background as the only visible progress surface. Remove both earlier thin linear indicators completely. No progress rail, separate slider, fill beneath the title or bottom-right counter. Only the selected scenario has a fill. Nonselected scenarios remain in their normal resting state.

- Full-height fill, left-to-right. Keep text stationary above it, rounded clipping at the outer edge. Use an isolated pseudo-element or equivalent decorative layer, absolute inset 0, transform origin left center, `scaleX(progress)`; no per-frame layout width writes.
- Light fill `linear-gradient(105deg,#F2C8AC,#F6D8C4)`. Dark `linear-gradient(105deg,#624031,#50362B)`.
- Opacity transition on selection: 380ms ease. Progress is elapsed eligible time, not a separate looping CSS animation or timer.
- Per step 4200ms; full journey 12600ms. `progress = clamp01((stepIndex + elapsedInStepMs/4200)/3)`; stepIndex 0–2. Set exact 1 on completion, retain selected/full state. Pause freezes current progress. A new scenario/replay resets as specified below; manual step selection starts at its corresponding third. Reduced/off uses an immediate static selection/progress state, no timed interpolation.
- Fill stays behind readable text, pointer-events none, no focus target or per-frame accessibility announcements. Provide accessible state information at meaningful transitions only. Test text contrast in both themes at empty, intermediate and full fill. Reuse as a small scoped primitive, not a new framework.

**Gate 03:** Full-surface fill matches approved reference, progress continuous and correctly synchronized, only selected card updates, no linear bars, no new renderer/dependency, no contrast or layout regression.

---

# CHECKPOINT 04 — Sequential Focus and accessibility

One small TypeScript walkthrough controller owns scenario index, active step, elapsed eligible time, playback intent, completion state, first-entry autoplay flag, visibility, motion eligibility, scheduling generation and scoped reaction notification. Distinguish user pause from suspension (hidden/offscreen/preferences). Use a single time-based scheduler only while necessary. Use the existing motion preference contract and avoid creating a new global preference. Record actual API/signatures. Notify mascot only on meaningful state changes, not every fill frame.

## Active step treatment — strictly static

Selected step's demo border `#E66A36`; static shadow `0 8px 24px #E66A361a,inset 0 0 0 1px #E66A3620`. Other demos have saturation .68 per reference. Active number chip: light accent `#A74821` with light canvas text; dark accent `#F7B78F` with dark canvas text. Border/shadow/filter transition 450ms, number transition 400ms, only when the active state changes. All step descriptions remain legible.

**Ember Trace is prohibited.** No travelling perimeter, dashed stroke animation, continuous border glow, gradient rotation, pulsing shadow, live animation on active step cards, extra SVG paths or keyframes. No scaling, translation, Ember Grid overlay, or invented UI inside a demo. Only Ember Fill and the mascot may animate continuously while eligible; card state transitions are finite.

## Playback contract

| Event | Required response |
| --- | --- |
| First desktop entry (>1000px and fine pointer/hover, expressive motion, active step visible) | Play initial journey once, no repeat on re-entry. Reference workflow observer threshold .1 plus active-step visibility. |
| Select a different scenario | Set step 01, elapsed 0, selected scenario; start if eligible, otherwise manual/static or suspended. |
| Select current playing scenario | Pause and retain elapsed position. |
| Select current paused scenario | Resume from retained position if eligible. |
| Select current completed scenario | Replay from step 01 and zero fill if eligible. |
| Select a step caption | Set that step, elapsed 0; start from there if eligible; otherwise immediate static selection. |
| Step finishes | Advance to next step, no layout jump. |
| Final step finishes | Stop at step 03, full fill; no auto-switch or looping. |
| Scroll away, hide tab, active step leaves viewport | Suspend elapsed time and rendering; resume only if intent remains playing and eligibility returns. Never catch up hidden time. |
| Mobile/tablet or coarse pointer | No first-entry autoplay. Explicit scenario or caption selection enables playback; wait when the active step is outside the viewing area. No programmatic scroll to it. |
| Quiet | Restrained emphasis and manual start, no unsolicited autoplay or exaggerated mascot reactions. |
| Shared pause | Freeze time-based playback/character motion, maintain selection, allow immediate manual selection; resume only with valid playback intent. |
| Off/reduced | Manual selection only; no autoplay, no continuous fill updates or animation; static selected/active states. |

The reference active-step test is rect.bottom > header bottom + 12 and rect.top < viewport height - 36; use actual floating header clearance and meaningful visibility rather than a hardcoded review toolbar. Use monotonic eligible-time integration, capped frame delta (reference 70ms), no large catch-up on resume, no stale RAF or competing intervals. Preserve elapsed remainder where appropriate, ensuring fill doesn't jump backwards at a step boundary. Auto-start once only; do not restart after re-entry, layout change, visibility change, scenario completion or shared pause. Quiet behavior and eligible-time handling are engineering safeguards; record selected policy and any deviations. No forced scrolling, pinning, scroll locks, wheel interception, autoplay of another journey or page jumps. No dedicated visible Previous/Play/Pause/Next controls, no bottom bars or `Step n of 3` text. Existing step numbers 01–03 are retained.

## Accessible enhancement

All descriptions in static initial HTML; scenario selection enhances to native buttons with labelled tablist, unique IDs, `aria-selected`, `aria-controls`, roving tabindex and `tabpanel`/`aria-labelledby`, inactive panels hidden only after successful enhancement. Use logical Left/Right, Up/Down and Home/End as appropriate to vertical/horizontal layout, moving selection and focus without inadvertently toggling current playback from focus alone. Native Enter/Space explicitly activates current scenario for pause/resume/replay. Caption controls use native buttons, `aria-current="step"` on the active one, stable names and 44px hit target. Do not add fake controls to blank surfaces.

Because visible playback buttons were removed, the existing selected scenario is the pause/resume/replay mechanism. Do not rely on hover-only `title` or colour alone. Provide concise screen-reader instructions (reference `journey-help`), connect via `aria-describedby`, expose current playback action/state through an accessible description or equivalent, announce meaningful state changes sparingly (not fill frames). Ensure keyboard and touch can pause/replay. Preserve focus during scenario/step changes, no focus trap. Verify no-JS all journeys are readable without nonfunctional controls. If the approved design's implicit pause affordance or existing Hero-only shared pause is insufficient for accessible use, report the precise problem and smallest proposed visible treatment for founder review; do not add removed controls without approval. If an essential accessibility gate cannot pass within approved scope, report PARTIAL/BLOCKED rather than silently declaring success.

**Gate 04:** All three journeys and nine steps work, automatic and manual states deterministic, final step retained, fill synchronized, pause/replay accessible, no continuous active-card animation, no new controls, no hidden/offscreen catch-up, mobile manual progression and no-JS/reduced pass.

---

# CHECKPOINT 05 — Workflow Guide / fifth destination

Extend the actual Task 008 section/anchor ownership incrementally. Preserve one persistent live MascotRuntime and one canvas, single core asset set, existing rig/materials/animation library. No second renderer, pose atlas, new geometry, new clips, recolouring or standalone lab. Only minimal justified website runtime/API extensions if necessary. Use actual existing APIs and retain validated physical constraints. No new dependencies.

## Ownership boundaries

- Page journey controller: active section, presentation transform, geometric clipping, anchor/visibility, section transitions, event routing and epochs.
- Product Tabs adapter: existing frame anchor and Curious Inspector until handoff.
- How It Works adapter: local guide anchor, scenario/step/finish reactions, attention ownership and scoped event subscriptions.
- Walkthrough controller: accepted selection, elapsed/progress and playback state (not mascot transforms).
- MascotRuntime: live pose, eyes, eyelids, tilt, breath, squash/stretch, authored hop, secondary cord/monocle and GPU rendering.

Register fifth section using current reusable contract or targeted extraction. Do not add competing writers or perform a full controller rewrite. Validate controlled Product Tabs → How It Works → Product Tabs ownership before choreography; retain prior paths. Actual added trailing scroll affects Learn reveal span, gallery sticky/rebase/last-card reachability and Product Tabs reveal span. Recalculate all relevant bounds and re-run existing regressions before proceeding. Do not add artificial review-end spacer to complete reveal.

## Playful Hidden Passage from Product Lens

Depart from actual upper-right Product Lens showcase anchor, at its existing size 110px desktop / 80px mobile. No change to preceding character scale or position. Reference departure starts when actual product frame top crosses 42% viewport height; span `max(150px,28vh)`, smoothstep. Glance down, small anticipatory tilt, progressive lowering behind actual frame top via geometric clipping (reference translation ~1.12 times rendered surface height). Do not merely fade. Preserve eye-led playful movement and safe constraints. If prior arrival hop/reaction still active, resolve safely; no stale reaction or landing event. Move to next anchor and change section-local size only while fully occluded. Suspend GPU work in hidden passage, retain runtime/loaded assets. No visible teleportation, duplicate mascot or stale hit area.

## Guide reveal and anchor

Actual scenario-selector region top is the occlusion plane. Reference reveal starts as it approaches 92% of viewport height; span 38vh, smoothstep. Adapt to real page geometry and remaining available scroll so full reveal is reachable at document end; ensure no overlapping visible phases. Reveal gradually from behind selector top edge, peek and glance around. Right-align in selector region: right offset 12px desktop/tablet, 8px at ≤640px. Guide **visible width 96px desktop/tablet, 72px at ≤640px**, only this section. Use actual neutral visible fraction `1.99612/2.85` for live square framing (~137.1px / 102.8px square); compute real alpha/ground alignment. Do not use prototype's 1.19255 rendered-pose canvas factor for live framing. Align character ground with selector upper edge, reserve safe hop clearance from heading and controls. Preserve static/live subpixel alignment and no layout shift. No new visible hit area; guide decorative. On mobile selector stack, anchor above top edge and keep text/controls unobstructed.

After substantially complete reveal (reference .995 threshold), one restrained live arrival hop `A05_HOP_780` with authored takeoff 110ms, apex 345ms, landing 580ms, settle 780ms; gentle wobble and blink. No simultaneous identical wrapper lift. Reference pose study's hop height is illustrative; use authored safe root motion. Reference re-arm at reveal below .97 is insufficient alone for rapid oscillation: add ownership/epoch hysteresis so only genuine departure/re-entry re-arms. Do not replay arrival on restored scroll or stale callback. Never emit Hero material disturbance for Workflow Guide landings.

## Guide reactions

The mascot stays at the guide anchor, not jumping between steps. When Step 01 active, attentive curious gaze toward first demo; Step 02, focused gaze toward middle; Step 03, glance toward last result. Derive gaze from actual current step bounds/visible centre, positive rig Y upward; clamp to validated ranges. Eye leads small restrained tilt/body reaction (reference step-dependent tilt about ±1.4 degrees). On scenario change, glance toward selected scenario then relevant active step. On genuine sequence completion, one subtle proud expression using existing library, then relax; no fabricated mouth/limbs and no new assets. Idle breathing, blink, pointer attention; choreography owns attention briefly, then smoothly returns to visitor. No full hop per step/scenario, no repetitive bouncing or restarts, no reactions for repeated same selection unless meaningful state changes. Respect quiet/reduced/off. If guide is offscreen while a mobile step plays, do not continue rendering it; do not move it to a new unapproved anchor or auto-scroll it into view. Ignore/coalesce offscreen reactions, no replay backlog.

Prioritize physical arrival over incoming expressions. Latest relevant reaction wins; do not cancel airborne physical arc merely for a step change. On reverse scroll: conceal behind scenario-selector edge, hidden transfer, restore Product Lens frame anchor and selected tab, without replaying previous gallery arrivals or resetting Liquid Selection. Direct entry/restored scroll resolves correct current section immediately. Rapid skipping resolves deterministically without visible stale movement. No forced scrolling. Use generations for ownership, physical events and async load. One Hero-only landing disturbance 0.35 remains intact; Workflow Guide never pulses Hero.

**Gate 05:** Previous journeys still pass, one live runtime/canvas, actual frame-edge concealment and stable guide reveal, verified size/ground alignment at both breakpoints, one eligible arrival hop, expressive step/scenario/finish reactions, no per-step hops or stale events, reverse restores previous tab state, no overlap or duplicate renderers.

---

# CHECKPOINT 06 — Lifecycle, fallbacks and interruptions

Use existing shared expressive/quiet/off/reduced/pause contracts. Reduced takes precedence. One-time autoplay only when eligible. Static markup and artwork available with no JS, WebGL2 unavailable, import/asset failure, context loss, reduced/off. Static fallback anchors may exist at appropriate sections for static experience, never duplicate live character during travel. No live asset download solely for ineligible static path. If guide fails, walkthrough remains functional. Do not reinitialize runtime on every section transition. Initial image persists until first successful aligned rendered frame. Preserve existing context loss recovery, guard fatal fallback and async generations. Keep all subscriptions disposable and initialization idempotent.

Use cached anchor geometry; refresh after resize, font load, layout change, breakpoint and restoration. Batch reads before writes. Active fill updates use transforms and don't rebuild DOM. Stop workflow scheduler when settled, hidden or offscreen; active step visibility controls elapsed time. Suspend offscreen Hero, gallery and mascot rendering. Do not retain offscreen work just for future sections. Native scrolling always works. No new permanent animation loop; reuse existing scheduling boundary or one local time-limited scheduler for walkthrough, runtime retains own renderer loop.

Test rapid forward/reverse scroll, skipping section, reverse during arrival, threshold oscillation, resize while clipped/airborne/playing, breakpoint changes, theme changes, restored scroll and keyboard direct entry. Test rapid scenario selection, step selection during arrival, same-tab activation toggles, end replay, manual step skip, pause/resume mid-step, shared pause during loading and flight, quiet/off/reduced changes, hidden tab return, active mobile step out of view, context loss/restore, asset/import failure, dispose/remount. Check no duplicate requests, no stale event routing, no unhandled rejection, no stale pointer ownership, no invalid selected index and no unwanted movement/focus transfer. Previous gallery and tabs remain interactive after reverse.

**Gate 06:** Accessibility and lifecycle matrix passes with real fallbacks; hidden/offscreen work suspended; no stale reactions, clock jumps, duplicate canvas, skipped text or blocked navigation. Record any untested environments and unresolved issues honestly.

---

# CHECKPOINT 07 — Verification and evidence

Run `pnpm check` and `pnpm build` in the actual website. Existing lazy Three.js chunk warning alone is not a regression. Keep dependencies and lockfile unchanged. Re-run available Task 003–008 executable tests; specifically the reported 55 Hero/Shift and 19 gallery checks and Product Tabs selection/ownership/interruptions/fallback checks. Do not claim a rerun if scripts unavailable; implement focused equivalents and document coverage. Preserve all prior functionality.

## Responsive and functional coverage

Widths 319, 390, 640, 768, 1000, 1001, 1440 and 1920px in both themes; include short desktop, mobile landscape, DPR2, keyboard, coarse touch emulation, no-JS and reduced motion. Verify exact copy, 3/9 journey/step content, all blank frames, readable contrast, stable captions and widths, active state, no horizontal overflow, no header/mascot overlap, first/last prior gallery card reachability, complete final guide reveal without future content. Verify no separate bars, no bottom playback/prev/next/counter, no Ember Trace SVG/CSS/keyframe code, no continuous active-card animation. Check progress starts 0, advances through correct thirds, completes 1 at 12.6s eligible time (allow frame quantization), paused drift zero, completion holds, explicit replay resets; no auto-next journey or auto-replay on scroll return. Validate tab/step semantics, state descriptions, focus and no-JS readable content. Check desktop autoplay once, no autoplay at ≤1000px or coarse pointer; mobile explicit play waits offscreen and resumes without scroll jump. Test live/static alignment at 96/72px and previous 110/80px unchanged, no stale Hero disturbance, one runtime and asset set, previous journeys and product tabs intact. Record actual event/state traces rather than endpoint-only assertions.

## Performance

Actual production preview, preferably hardware-backed Intel HD Graphics 620. Aim for ~30 seconds per active scenario after warmup: prior gallery active; Product Tabs active; Product Lens → How It Works and reverse; desktop walkthrough playback/replay; rapid scenario/step interaction; mobile-sized viewport and paused/offscreen. If fewer seconds practical, report actual duration and limitations rather than claiming full target. Record browser/GPU/hardware vs software, mean fps, median/p95/max frame intervals, long tasks, active loops and canvas count, backing-buffer size, additional JS/CSS payload/transfer, actual core asset requests and layout shift sources. Distinguish wall-clock elapsed vs eligible playback time. Task 008 reported 56.3fps desktop / 60.0fps mobile viewport active (short samples); Task 007 55.0/60.1; comparison only, not guaranteed equivalent workloads. Aim for smooth 60fps where practical and sustained ≥30fps on target hardware. Diagnose measured bottlenecks before any quality reduction; no mascot remodelling or unapproved visual degradation. No physical-mobile performance claims from viewport emulation, no field CWV claims from lab tests, no GPU headroom claims from rAF alone.

## Required evidence

Compact production screenshots: desktop light/dark, mobile light/dark, each journey selected, intermediate full-surface fill, completed fill, static active step, partial departure/reveal, arrived guide, reduced/no-JS fallback. Record desktop and mobile footage of real production website: Product Lens departure, full occlusion, guide reveal and hop, step transitions, fill, scenario change, pause/resume/replay via selected scenario, manual step, completion expression, mobile visibility waiting, reverse return to Product Tabs and functioning Liquid Selection. Show absence of perimeter animation and obsolete controls. Include actual normal-speed footage; if recording fails, explain why. Do not substitute prototype or fake screen capture. Retain compact structured tests, timing/loop/asset evidence, before/after hashes. Check all references stay private, canonical mascot untouched, dependency manifest and lockfile unchanged, no unexpected external requests or unrelated edits.

**Gate 07:** Typecheck/build and relevant regression/lifecycle/visual checks pass, one runtime verified, actual performance and footage evidence captured (or precise limitation), protected-source validation passes. Technical completion does not grant founder visual or release approval.

---

# Deliverables and restrictions

Production: How It Works Astro section; semantic three-journey/nine-step content; small Ember Fill primitive; Sequential Focus controller; fifth section anchor/Workflow Guide adapter; lifecycle/fallbacks; no Ember Trace implementation. Suggested files only: `src/components/sections/HowItWorks.astro`, `src/lib/motion/how-it-works.ts`, `src/lib/mascot/how-it-works-adapter.ts`. Follow actual repository conventions.

Documentation: `docs/task-009/README.md`, `docs/task-009/progress.md`, `docs/evidence/task-009/`. Include exact reference provenance, changed-file rationale, actual copy/layout contracts, playback state machine and timing, accessible current-scenario action, active-step visibility, single-runtime ownership, anchor/scale coordinates, reverse/skip/interrupt policy, test results, known deviations, reuse guidance and local review commands. Keep docs/evidence proportional.

Do not modify the canonical mascot workspace or platform application; change roadmap; invent product functionality, claims, screenshots, integrations, statistics or pricing; add other homepage sections or start Task 010; redesign prior sections; add new visible playback controls, counters, standalone bars or Ember Trace; populate any blank demo; install dependencies or change package policies; use remote runtime assets, paid services or external uploads; commit/push/create PRs/change repo settings/deploy/publish. Separate founder approval required for Git writes, cloud actions and release. Keep servers loopback-only; stop task-owned processes when finished. Stop on conflicts rather than redesigning.

# Final report

Return **LUNES — WEBSITE TASK 009 EXECUTION REPORT** with overall PASS / PARTIAL / BLOCKED / FAIL and **visual approval pending founder review**. Include checkpoint statuses/evidence, actual source changes, design fidelity, Ember Fill and eligible-time behavior, static active-state verification (no Ember Trace), accessibility, guide reactions and single-runtime ownership, prior-section regressions, performance with durations and environment, payload, screenshots/recording paths, exact local preview command and URL, protected hashes, scope compliance and unresolved blockers/smallest repair. Distinguish observed tests from inspection and untested environments. Do not claim release readiness. Implement, validate, report and stop.
