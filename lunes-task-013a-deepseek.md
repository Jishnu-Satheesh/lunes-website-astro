# LUNES — Task 013A: Living Signal & Visual Unification

**Authorized by founder — implement, validate, report, stop.**
Agent: DeepSeek V4.1 Flash. Workspace: `/home/matrix/Documents/lunes-website` (independent Astro website only). Last reviewed remote main: `6a21bc12be14df666e025dc0389c466e207407f2` (verified at handoff preparation). Do not assume local HEAD is identical: inspect it and preserve all subsequent legitimate founder changes. No Git write, reset, checkout, stash, push, PR, deploy, cloud change, spending, new dependency, app changes or public indexing. No Task 011A, Task 014, or other deferred improvement. No general optimization/refactor. No release approval implied. Follow seven gates below, recording PASS/PARTIAL/BLOCKED with evidence before advancing; if a material conflict cannot be resolved within scope, stop and report, don't invent visual behaviour.

## 0. Approved references and precedence

Read the entire prompt and both self-contained references before changing files:

- `references/task-013a/lunes-hero-halftone-founder-preset.html` — Hero Concept 02, exact founder preset.
- `references/task-013a/lunes-cta-halftone-founder-preset.html` — Final CTA Concept 03, Signal Invitation, exact founder preset.
- `references/task-013a/captures/` — fresh static Chromium captures from these exact files at 1440×900 and 390×844, light/dark, reduced-motion preference enabled. Use as composition/pattern reference, not animation evidence or production-font evidence. `capture-results.json` records canvas sizes, theme, readiness, overflow, errors; no hardware benchmark here. Older concept screenshots at 5px/100% intensity are NOT the source of truth.

Verify package `SHA256SUMS.txt` from repository root, or compare individual hashes from the archive manifest. Preserve both HTML files byte-for-byte. Keep reference HTML/PNG/JSON and all private evidence outside `public/` and `dist/`. Do not import entire reference pages, embedded data-URI mascot poses, prototype nav, FAQ/footer copies, lab settings UI, or inline preview-only navigation interception into production. These labs use fallback fonts and raster mascot poses. Use production MuseoModerno and TASA Orbiter, original live Three.js rig, existing fallback assets, and native links. The supplied inspiration is an image of irregular cells; implement our approved original procedural material, not third-party code or artwork.

Precedence: founder's latest explicit settings and these exact labs for the changed material/CTA > current production layout, content and contracts for unrelated scope > older references. If local founder revisions postdate this baseline, do not roll them back. Report contradictions. All release claims, commercial placeholders, noindex and release gates remain unchanged.

### Frozen design

| Property | Approved value |
|---|---|
| Ambient speed | 1.00× (not old 0.25×) |
| Pointer response | 0.80 |
| Pattern intensity | 0.50 |
| Grid pitch | 7 CSS px desktop; 6 CSS px on a render surface <=640 CSS px (reference condition uses surface width, not backing pixels/DPR) |
| Hero | Expanded Copper Halftone, organic asymmetric clusters, quiet central reading area |
| CTA | Signal Invitation, graphite panel both themes, same cell primitive, section-specific envelope |
| Theme | Existing light default and persistent explicit dark preference |
| Animation | Living Signal, stationary grid locations, changing size/intensity, damped local illumination |
| Hero mascot | Existing visible 110px desktop / 80px mobile, all original live interactions and positions |
| CTA mascot | Existing Little Host, 96px desktop / 72px mobile, existing journey and approved revised anchor |
| CTA fusion | Fade only decorative layer into canvas, footer unchanged |
| Renderer | Shared Canvas2D first implementation, no added dependency |

No founder settings UI on production: the four values are fixed typed config, not URL parameters, new localStorage settings, a debug toolbar or public control. Do not reinterpret 50% intensity as reducing coverage or scaling all cells. Do not conflate 80% pointer response with mascot gaze strength. Do not change ambient speed of other systems.

## 1. Actual architecture / permitted file ownership

Read current code, especially:
- `src/components/sections/Hero.astro`, `FinalCta.astro` (both existing, preserve semantic roots and data hooks).
- `src/lib/motion/hero-motion.ts` (constructs `MotionCoordinator`, old `MoltenHorizonRenderer`, `CursorFollower`, persistent `createMascotJourneyController`, subscribes renderer/UI/cursor; public init/get/dispose and `lunes:motion-ready`).
- `src/lib/motion/motion-coordinator.ts`, `types.ts`, `constants.ts`, `cursor-follower.ts`. `MotionSnapshot` exposes rawPosition, position, normalized, pointerInside, decorative, pointerType, finePointer, theme, motionMode, heroVisible, documentVisible, paused, canAnimate, running, auxiliaryMotion, heroSize, frame.delta, frame.ambientTime (already old 0.25 multiplier), frame.interactionTime, pulses and wakes. Coordinates hero-local CSS px, top-left origin. `emitDisturbance` accepts source pointer/touch/mascot, strength, x/y, bornAt in unscaled interaction seconds. Existing max 3 pulses, lifetime 2.1s. Do not change shared clock, pointer constants, event gating or other subscribers to implement new material.
- `src/lib/motion/copper-eclipse.ts` (old finite JS pointer-light controller and CSS breath binding). Replace the material init only, keep CTA adapter init and cleanup. No obsolete controller imported by public build.
- `src/lib/mascot/final-cta-adapter.ts`: reads `[data-cta-anchor]` and `[data-cta-primary]` bounds, 650ms reaction to fine mouse hover/keyboard focus, event `lunes:final-cta-ready`, geometry invalidation, owner/reduced/quiet/off/pause guards. Preserve this and the journey contract. CTA section size changes must flow through existing geometry invalidation.
- `src/lib/motion/global-motion.ts`: `data-motion-paused`, storage `lunes-motion-paused`, reduced motion precedence. Keep unchanged. `data-motion=quiet/off`, theme and visibility also matter. Do not introduce independent pause state.

Proposed production allowlist (choose exact names at CP01, record rationale):
- modify Hero.astro, FinalCta.astro, hero-motion.ts narrowly;
- add `src/lib/motion/living-signal.ts` (shared deterministic field/model/renderer) and e.g. `living-signal-hero.ts`, `living-signal-cta.ts` adapters only if separation useful; scoped static CSS may stay in components;
- optional retire old renderer/controller imports, NOT blanket file deletions. Existing old source/texture can remain unreferenced for history/test compatibility; ensure no obsolete shader strings, grain asset, Copper Eclipse animation or duplicate background bundle in new production graph. Do not remove files used by tests or other routes. Old renderer names in historical evidence remain truthful. No new global types unless absolutely necessary; existing RendererBackend supports `canvas2d`, `static`, `unavailable` etc.
- only if a demonstrated new incompatibility requires it, minimal motion-coordinator interface correction with a before/after test and no change to other subscribers' semantics. Prefer no edits. If required change is outside approved scope (e.g. mascot journey/ownership rewrite or footer modification), stop and report.
- new `docs/task-013a/README.md`, `progress.md`, `docs/evidence/task-013a/*`, focused test files using installed harness, private reference package. Do not modify historical evidence/tests to manufacture pass.

Strictly protected byte-for-byte: `SiteFooter.astro`, `src/styles/afterglow.scss`, `src/lib/motion/afterglow.ts`, `homepage-footer-rider.ts` including Task 013 guard, global motion/theme implementation, navbar/routing, BaseLayout, pricing page and mascot, every intermediate homepage section, existing mascot journey controller/adapters/runtime and canonical assets, package.json/pnpm-lock, fonts, product copy outside CTA, SEO/indexing config, and all other source/public files outside explicit allowlist. No layout overrides targeting footer descendants, no global CSS selector changes. Any proven new regression requiring protected file modification is a blocker, not implicit permission. Never address footer grounding or previous 41.7fps sample, historical assertions or Task 011A. Current approved home sections and footer stay unchanged.

## 2. CP01 — baseline & reference inspection

Read-only `git status --short`, `git rev-parse HEAD`, `git log -1`, `git diff --stat` (no fetch/pull/rebase unless separately authorized). Preserve uncommitted work; if conflicts, stop. Record runtime/tool/browser versions, current production file inventory, baseline SHA-256 manifests for src/public/config/manifests/lockfiles, canonical mascot asset hashes and reference checksums. Include actual baseline HEAD in report; do not reset to historical commit. Review existing scoped Task 005, 009A, 010, 011–013 tests and historical misses. Use current installed dependencies and local tooling; do not install new packages or run costly/cloud services. Build baseline, use loopback-only dev/preview, record screenshots in both themes with exact viewport and actual font readiness. Capture at least hero and CTA plus seam, footer and one intermediate section as protected visual baseline. Capture baseline performance/payload for hero and CTA on same GPU/browser configuration as new build. If no actual hardware available, say so (software results separately) and mark hardware gate partial. Do not present prior results as new measurements. 

Identify baseline tests bound to old renderer visuals versus true behavioural invariants. New tests can supersede old visual assertions only with explicit old/new mapping and retained original evidence. Do not change old test files or broaden acceptance criteria simply to pass. Record complete allowlist and exact references before CP02.

## 3. CP02 — shared Living Signal model and renderer

### Reference math (extract exactly from HTML scripts)

Both labs use deterministic integer hash/value-noise/fBm. The hero script starts `(()=>{'use strict';...` and defines `hash`, `noise`, `fb`, `envelope`, `rebuild`, `draw`, `tick`; CTA uses the **last script** with the signal field, not the long unrelated footer/FAQ preview controller. Preserve these formulas including grid alignment, quantization, seed and units. Separate precomputed cell attributes from frame calculations. The following transcription is a contract; if in doubt the original HTML is authoritative.

```
clamp(v,l=0,h=1) = min(h,max(l,v))
smooth(a,b,v): u=clamp((v-a)/(b-a)); return u*u*(3-2*u)
mix(a,b,t) = a+(b-a)*t
hash(x,y): a = (imul(x+2347,374761393)+imul(y+197,668265263))|0
           a = imul(a^(a>>>13),1274126177)
           return ((a^(a>>>16))>>>0)/4294967295
noise(x,y): ix=floor(x), iy=floor(y); fx=x-ix; fy=y-iy
            fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy)
            bilinear mix of hash(ix,iy), hash(ix+1,iy), hash(ix,iy+1), hash(ix+1,iy+1)
fb(x,y)=.54*noise(x,y)+.27*noise(x*2.03+14,y*2.03-7)
        +.13*noise(x*4.11-4,y*4.11+12)+.06*noise(x*8.19+27,y*8.19)
```

**Hero envelope**: W,H = CSS section width and full height. PH = min(H,max(1100,W*.90)); top-anchored canvas width W, CSS height PH. q=x/W, yy=y/min(H,max(930,W*.74)); g(cx,cy,sx,sy)=exp(-(((q-cx)/sx)^2+((yy-cy)/sy)^2)).

```
field=min(1.18,1.02*g(.89,.13,.53,.39)+.96*g(.02,.40,.34,.54)
       +.82*g(1,.58,.32,.47)+.48*g(.26,-.03,.38,.29)
       +.42*g(.36,.78,.51,.32)+.10)
quiet=1-.77*g(.50,.34,.27,.29)
e=field*quiet*(1-smooth(.79,1,y/PH))
```

**CTA envelope**: W,H=actual panel width and height; PH=H. q=x/W, r=y/H; g uses r instead of yy.

```
e=min(1.16,.99*g(.93,.10,.52,.40)+.94*g(.04,.63,.35,.48)
  +.72*g(1.03,.63,.32,.45)+.34*g(.20,-.04,.35,.30)+.09)
  *(1-.85*g(.5,.43,.29,.33))
```

Start cell centers at pitch/2, increment pitch in both axes, clip to W and PH. Skip e<.025. Precompute n=fb(x/k,y/k), n2=fb(x/k+3.7,y/k-2.8) where k=125 Hero, 105 CTA; grain=hash(floor(x/pitch),floor(y/pitch)); warm=fb(x/230+7,y/210-14); phase=noise(x/180+31,y/180)*6.283. No random jitter, moving dots, repeating decorative tiles, gradient ribbon or generic particle library.

Frame phase `t` advances by eligible dt*1.00. `wave=sin(t*.68)`. Pointer local CSS px; smooth actual x/y towards target with k=1-exp(-dt*3.0), pointer amplitude towards 0 or 1 with k=1-exp(-dt*1.7). dt seconds, bounded 0..0.05, reset timestamp on pause/resume (no wall-time catchup); use renderer-specific eligible clock, NOT the old pre-scaled ambientTime. Nominal ambient phase speed applies to shader/model, not render cadence. Reference draws at roughly 30Hz while input/mascot updates can run at display cadence. Preserve the 30Hz material target initially; no need to drive every cell at 60Hz. Use time-based scheduling and dirty redraws, record actual draw cadence, frame intervals and draw cost separately.

```
local = ptr.a>.001 ? ptr.a*exp(-((x-px)^2+(y-py)^2)/(150^2))*.8 : 0
// Hero only; CTA has tap=0. Existing production event source/strength preserved.
referenceTap = exp(-((distance-age*48)/38)^2)*max(0,1-age/2.1)*.20*.8
texture=mix(n,n2,.22+.20*wave+.07*sin(phase+t*.41))
cloud=smooth(.24,.67,texture)
fragment=smooth(.07,.80,grain*.20+texture*.8)
amount=clamp(e*(.22+.92*cloud)*fragment*.5+local*(.23+.45*e)+tap)
if amount<.026 skip
width=pitch*(.17+.50*smooth(.06,.70,amount))*(.82+.18*grain)
opacity=clamp(amount*(isDark?.75:.65))
if opacity<.018 skip
ci=local>.085||tap>.035?2:(warm>.53?1:0)
bi=min(11,floor(opacity*12/.70))
```

Draw filled squares centered at x,y with computed width in a transparent canvas. 3 palette × 12 opacity bins, alpha `(bi+.5)*.70/12`, batch paths by bin, clear transparent canvas each draw, reset globalAlpha. Dark palette `#746B65,#B37758,#E69A70`; light `#8C8075,#B77A5C,#D97D50`. CTA always uses **dark palette even in light theme**; its base material is #1D1D1E in light page and #171718 dark page. Hero palette follows global theme. Don't recolor mascot or surrounding site. The reference has no additive glow over text. Reuse typed/preallocated bins, cell data, precomputed static noise/envelope and avoid per-cell object allocation where possible without changing appearance. No per-cell DOM nodes, no reflow reads inside cell loops. Test fixed samples against reference equations (positions, envelopes, amount, bin, width, palette, clocks). Record tolerances; floating-point differences acceptable if visually equivalent, not a blanket permission to simplify pattern.

Hero backing cap 1,250,000 pixels, CTA 950,000 pixels; DPR max 1.5; derive scale sqrt(cap/(W*PH)), preserve CSS geometry and actual transform after integer rounding. Reference hero uses floor scale .5 and rounds dimensions, which can overshoot cap slightly; production must enforce the cap strictly even at large DPR/width, rounding down or adjusting dimensions, without changing pitch, CSS layout or visual intensity. Rebuild only on real dimension changes, not every event. Zero-size suspend and retain fallback. Avoid resizing/resetting a stable canvas on every frame. Limit buffers and pooled disturbances. Separate shared model from section lifecycle. Use Canvas2D first. If hardware evidence proves insufficient, only optimize allocation, caching, batching or draw cadence within approved visual parity; if alternative rendering (e.g. shaders) is genuinely needed, stop and report options with measured data, do not change backend/quality without approval. No new dependency or extra WebGL context.

### Shared lifecycle contract

Prefer one reusable core (e.g. `LivingSignalField`, config `hero|cta`) and thin adapters, not two copied render loops. Provide mount/init, resize, update/advance, render/frozen redraw, set theme, stop/dispose. Idempotent init, cleanup canvas/listeners/observers/rAF on dispose; no duplicate registration after route/remount. Reserve dimensions in CSS. Static halftone fallback visible without JS, before first good canvas draw, context creation failure/throw, draw failure and unsupported APIs; clear readiness on failure. Use original fallback CSS from labs (broader static field for Hero, CTA mask and dark background) or equivalent deterministic static snapshot generated from our own field; no fake UI or imported raster mascot. Keep fallback appropriate 7/6 pitch where feasible, content always readable. No network requests for texture or external resources. On static/reduced/off choose stable frame and no ongoing rAF; explicit pause freezes current field, theme/resize redraw frozen phase, no stale pointer replay; quiet preserves existing policy (no expressive decorative field animation). Keep any existing quiet hero mascot behaviour by retaining coordinator auxiliary loop; no forced motion. Hidden/offscreen suspend continuous work, resume without wall-time jump, clear stale pointer targets. Avoid offscreen heavy initialization/resize until visible/needed; late CTA initializes lazily, does not draw continuously at page start. For BFCache/pageshow, reset clocks/geometry as appropriate without duplicate subscriptions. No frame callback leakage; test with instrumentation. CSS fallback remains if Canvas2D unavailable, even if mascot WebGL stays available. No coupling between background failure and mascot runtime beyond current supported state/eligibility contract.

## 4. CP03 — Hero integration

Replace only old Molten Horizon / Solar Veil visual renderer. Keep `data-hero-background`, hero cursor, hero root, preview and mascot anchors. Keep production header, hero copy, badge, CTAs, actual existing links, product preview blank and precise layout, padding, responsive rules; no fake dashboard, new typography or colour tokens. Do not port the lab's standalone navigation/controls/placeholder notes. Update only scoped background styles/fallback and render implementation. Remove old shader imports from production entry while preserving recoverability. Use existing hero-motion.ts coordinator subscription, do not create another hero-wide rAF scheduler or a second mouse listener set. Report backend `canvas2d` after usable frame, `static/unavailable` on failure; avoid readiness feedback loops if coordinator immediately publishes on setRendererBackend. Preserve `getHeroMotion`, `disposeHeroMotion`, `lunes:motion-ready`, renderer state/running/mode data hooks and mascot creation once. Render from snapshots, with independent Living Signal phase accumulated from eligible `frame.delta` or unscaled clock deltas. Existing `frame.ambientTime` is old 0.25×; never use directly and never multiply the shared clock globally. Separate interaction time for 2.1s pulse ages. `rawPosition`/presence/decorative/fine flags for new 3.0 damping (avoid double smoothing from `position`), `position` only if needed for existing cursor and gaze unchanged. Do not change cursor diameter/energy response, native cursor or hit-test. Existing suppress selectors include hero copy, interactive elements, product preview, mascot; pulse/follower/illumination suppression must hold there. Mouse/pen/touch behaviour follows existing contract; touch never has cursor follower or continuous hover, ordinary native touch scrolling unchanged. CTA lab uses mouse-only pointer; Hero can preserve existing fine pen support without changing current cursor/mascot behavior.

Hero uses reference circular pixel disturbance at 48 CSS px/s, 38px width parameter, 2.1s duration, .20*.8 base. Consume existing `state.pulses` once, use source/strength and age from unscaled interactionTime. Preserve max 3, no duplicate press/landing. For integration the lab's generic tap assumes full amplitude; map existing strength (0..1) to amplitude multiplier; do not change existing event strength e.g. mascot landing 0.35 or double apply 80%. If multiple pulses, bound sum and clamp final amount (or strongest contribution) and document choice. Existing landing event emits at hero-local ground; no new timeout or imitation hop. Ignore/clip pulses outside drawable extent rather than wrapping. Do not render old wakes or ribbons in new field; preserve wake state for other consumers. Keep existing mascot attention, proximity, native hop button click/Enter/Space, midair no queue, landing event, pause continuity, fallback and page-level journey. The standalone lab's CSS hop/raster pose simulation is not production behaviour. Test one authored hop and one landing disturbance; no background pointer pulse from mascot click. Maintain one mascot runtime/canvas, no duplicate asset requests.

## 5. CP04 — Final CTA integration

Implement approved Signal Invitation in existing `FinalCta.astro` only, replace decorative copper SVG folds, grain, breath and pointer-light layer with shared Living Signal in dark palette. Remove old grain import and initCopperEclipse import from production output, not unrelated files. Keep existing section id `next-move`, data-final-cta, data-eclipse-panel (compatibility), data-cta-anchor, data-cta-primary, static/live/runtime-fallback markers, adapter init/cleanup, geometry invalidation and footer-owner suppression. Keep content semantic H2, not prototype H1. One real CTA anchor. Actual baseline remote has older short copy; approved lab and founder screenshot supersede it within this section only:

```
Your next step
Make your
next move
worth noticing.
Bring the brand you built, the market around it and the intelligence behind your marketing into one place.
Explore Lunes
```

Orange period #E66A36 only, other text ivory. CTA destination remains `/pricing` exactly (both lab and baseline href); label change is approved by latest lab, no signup/unknown app link or preview interception. No changed public claims elsewhere. Keep old heading links/IDs stable. Preserve actual fonts and accessibility. Reference text casing for kicker via CSS uppercase (not different content).

CTA dimensions and style from final founder-preset HTML (last scoped CSS wins; earlier Copper Eclipse overrides are obsolete):
- .final-cta padding top clamp(30px,4vw,58px), existing gutters, zero bottom padding; canvas background; max-width 1120px; radius 28px 28px 0 0; min-height 575px, actual height can expand with text/font, never fixed clipping. Existing scroll margin 84px. .eclipse-content max-width 710px, padding 60px 24px 148px, centered. h2 MuseoModerno 600 clamp(44px,5vw,68px)/1.04, tracking -.052em; separate three lines via spans/BR as needed, correct text colour. Support clamp(15px,1.35vw,18px)/1.55, max 500px, margin 20px top, #D9CDC5. Kicker 12px 650 tracking .12em, #F7B78F, bottom 18px. 1000px rule max content 650px. Mobile <=820px: 24px 20px 0 section padding, panel min-height 570px, radius 24px 24px 0 0, content padding 54px 23px 174px, heading clamp(31px,7.8vw,55px), support max390px margin18px top, button margin24px. <=360px: 16px outer inline padding, 17px inner, heading31px, panel min565px. Desktop button margin28px.
- Panel #1D1D1E light page, #171718 dark; thin #C1846524 edge on decorative layer only. No bright metallic shapes or glowing gradients. Transparent canvas over material. CTA canvas fills actual panel (not viewport), inherited clip and mask; fallback from reference static pattern. Center stays calm. Body text/controls not masked; no opacity changes to mascot or content.
- Button solid #E66A36 with #F7B78F66 border, #201714 text; 54px minimum height, 999px radius, padding 8px 20px 8px 24px, gap15px, 15px weight650, shadow `0 3px 14px #E66A3628,inset 0 1px 0 #ffffff25`. Arrow transparent, currentColor, 22×22 box, SVG arrow existing 20px, stroke1.7, no old white orb. Hover/focus background #F7B78F, shadow `0 5px 20px #E66A3635`, lift2px, arrow rotation8deg and 320ms existing easing. Focus-visible clear 2px peach outline offset4px. Verify contrast (including focus, hover and faded bottom); do not silently redesign. Respect global pause, quiet/off, reduced motion (no animated transform). Native touch/keyboard link works with JS disabled.
- Mascot anchor uses approved visible size 96px, x87%, floor75% of panel (new, previously73%). Tablet <=1000 x86%, floor75% (last override applies), mobile <=820 x76%, floor80%, visible72px. Keep existing live framing, actual visible bounds, contact shadow and small rim (#F7B78F28 transparent). Do not change pose/rig/adapter. Responsive check avoids collision with longer headline/button and card edge; no anchor overlaps; if actual production fonts create a collision, use minimal reserved space increase within reference constraints and disclose exact delta (no content reorder). CTA ownership remains one persistent journey; finite 650ms button attention unchanged; no added click pulse/hop on CTA itself. Field pointer suppression on `.cta-primary` and interactive targets, mouse-only fine hover, no background click pulse. Preserve existing travel triggers, no repeated auto hops. Use existing fallback state rules and no additional mascot runtime.

## 6. CP05 — motion lifecycle and Seamless Fusion

Preserve exact CTA material mask (desktop `#000 0%,#000 68%,rgba(0,0,0,.86) 76%,rgba(0,0,0,.35) 90%,transparent 100%`; mobile `#000 0%,#000 72%,rgba(0,0,0,.84) 79%,rgba(0,0,0,.32) 92%,transparent 100%`, with -webkit-mask-image parity). Only .eclipse-material decorative background/canvas/fallback/edge affected. At final row full transparency reveals existing canvas #F5F2EE / #1D1D1E; no bottom border, overlay on footer, negative margin, footer CSS, modified Afterglow dimensions/copy/geometry or pricing effect. Verify seam in both themes at multiple widths by screenshot and pixel sample (aim max 1–2 RGB levels at last row vs canvas, account for fractional raster rounding, no hard visible boundary). Measure CTA.bottom == footer.top within 1 CSS px, no gap/overlap; protected footer isolated pixels compare at matched viewport/local origin, same fonts/theme/static state, not entire-page screen coords. Preserve existing footer and its allowed Task013 ownership guard byte-for-byte. Current deferred rider behaviour stays as-is. If geometry integration causes a new ownership bug, first fix local CTA markup/anchor/reserved height and adapter contract; don't alter footer. Test tall desktop where CTA and landscape both intersect, reverse/rapid scroll, direct deep-link/reload/restoration and resize. Existing guard must not allow both visible owners. Report unresolved issue instead of reopening Task011A.

Use common lifecycle rules for both instances with one active loop per eligible field; hero driven by existing coordinator, CTA section-scoped visibility. Ensure inactive hero does not keep drawing during CTA/footer, CTA not drawing while hero active, and no per-frame work from old controllers. If both sections could intersect in an unusually tall viewport, bound actual combined active work (or document visibility arbitration that does not change journey/appearance). Avoid hidden work on `/pricing` (new modules/texture requests not imported or initialized there); normal route navigation/back restores preference via existing global logic. Distinguish explicit pause from local How It Works playback state, do not modify either. Theme changes redraw correct palette immediately even paused; CTA dark palette constant. Freeze/resume phase not catch-up; off/reduced/quiet clean static. No cursor ring over CTA unless existing production behavior (none). Do not create new user control. Verify no stale rAF/timer/observer on dispose and context failure. Fail-safe if Canvas2D returns null or throws. Existing native controls and static product information remain usable in all modes.

## 7. CP06 — focused functional / responsive validation

Use available local browser harness with actual production preview. Capture results as named assertions and JSON, not only prose. Cases:

1. Model deterministic sampled fixed times/positions across both envelopes/palettes; correct default .8/.5/1.0, pitch7 vs6 at **surface** 640/641 boundary, no DPR-dependent pitch; 1s eligible time advances ~1.0s not .25 or4s; interaction age remains independent; correct bins/no NaN, resize/bounds/pixel caps incl large DPR2; 30Hz target material and no frame-driven drift. Use actual frame clock, not only source text assertions.
2. Hero original layout geometry/screenshot baseline (ignore expected field pixels), exact copy/links/preview and navbar unchanged; correct top/side/lower pattern coverage and quieter center. Pointer slow and rapid sweep, suppression on text/CTA/preview/mascot, leave decay, click/touch pulse and authored landing pulse only once; keyboard hop, no airborne queue, pause midhop/resume, background fallback independent. Compare intended reference look at matching phase and theme; no need to match fallback font raster. Preserve all existing hero data hooks.
3. CTA exact approved copy, semantic H2, native `/pricing` link, centered three lines, solid pill and no metallic folds/white orb; keyboard/focus and mobile reflow; pointer damping, CTA hover suppression, no tap; correct character size/anchor/attention and hidden passage, reverse scroll, restored route, tall viewport, no overlapping mascot ownership. Fade at final row and unchanged footer. Both routes no off-origin requests, no refs leaked, no public debug controls, no new claims or metadata.
4. Test widths 319,360,390,640,641,768,820,821,1000,1001,1440,1920 where practical, both themes (cover all key boundaries; at least 319/390/768/1000/1001/1440/1920 both), tall/short desktop, landscape, DPR2, fine/coarse emulation; separate CSS surface width vs viewport breakpoints. No document overflow, clipping, overlap, console errors, unreadable text, unexpected layout shift; actual mobile touch and Safari/Firefox only if available locally, label limitations. Capture final light/dark desktop/mobile and seam.
5. Lifecycle: initial persisted pause, toggle while active, theme/resize while frozen, hidden tab, offscreen enter/leave, visibility restoration, reduced-motion live switch, quiet/off, no-JS, Canvas2D failure, zero size, dispose/remount, navigation to pricing/back; no concurrent background loops from old effect, no duplicate mascot runtime/GLB load. No stale pointer glow on reentry, test fallback before first draw and failure at runtime. Instrument actual field draw counts and scheduled work; verify zero recurring field draws when suspended (explicit resize/theme redraws allowed). Static fallback and semantic content present in initial HTML. Existing pause/theme persists unchanged.
6. Focused prior regressions: Task005 hero/mascot lifecycle and interaction invariants, Task009A frame-rate-independent playback clock (19), Task010 Sequential Ember Grid and manual hover override (8/4), Task012 Soft Reveal (38), Task013 ownership/seam and route smoke; full forward/reverse nine-destination journey smoke, `/pricing` unaffected. Do not require old visual backend =webgl or old copper geometry; document superseded assertions and add meaningful new assertions. Preserve historical failures and unrun cases, report exact counts and limitations. Do not weaken test expectations for genuine regressions or edit protected implementation to fix old issues. Task014 full cross-browser/CWV audit stays deferred.

## 8. CP07 — build, performance and evidence

Run `pnpm check`, `pnpm build` on final source. Both routes build, no new diagnostics (baseline 17 existing hints, lazy >500kB warning), no package/lock changes. Verify all protected hashes and changed paths against baseline; all refs unchanged, private noindex and no leak. Audit built asset import graph/requests for obsolete Solar Veil WebGL code and Copper Eclipse grain/controller, new module loaded only on homepage, no external requests. Report raw and encoded/transfer sizes and request counts measured on actual preview cold/warm; distinguish gzip estimate vs actual. Check runtime/GLB fetched at most once when eligible, no preload in no-JS/off if existing rules disallow. No need to optimize other bundles.

Measure with existing actual Intel HD620 hardware accelerated Chromium, same configuration and equivalent viewport as baseline. Record GL renderer string, driver/browser/OS, display refresh, DPR, headless/headful, CPU/GPU overrides, warmup duration, sample duration, tool commands. Software/SwiftShader not proof of GPU performance, mobile emulation not physical. Use baseline/new comparative 30s representative desktop samples: hero idle and active pointer+mascot hop; CTA active pointer and live Little Host; include 10–15s paused/offscreen/hidden and mobile coarse at 390×844, quick transitions to previous/next sections. Repeat principal samples if unstable; record both. Measure page rAF fps, mean/median/p95/max frame intervals, >50ms intervals, long tasks, layout shifts, field draw rate and mean/p95 draw duration, backing pixels/cell count, app callback counts, heap if available. Distinguish actual 30Hz material updates vs page FPS; display high refresh not required; don't claim field CWV. Target near60 page fps where supported, sustained >=30, p95 near16.7–33ms, no persistent jank; prior CTA 59.45fps/16.8ms p95 is context not guarantee. If new materially regresses relative to matched baseline, profile new renderer alone and bounded caches/allocations/draw work, don't reduce preset/intensity/coverage or change old systems. If still misses, report measured bottleneck and PARTIAL; no Task011A fixes or new backend without approval. Do not conceal poor repeat samples or conflate software and GPU. Record only relevant focused performance evidence (not entire website audit).

Evidence: `docs/task-013a/README.md`, `progress.md` for gates 01–07. Under `docs/evidence/task-013a/`: baseline HEAD/hash/allowlist, reference.sha256, baseline screenshots, model test JSON, lifecycle/interaction results, responsive matrix, before/after seam pixel samples, source-integrity.json, actual performance/payload results, check/build logs, final screenshots hero/CTA at 1440/390 in both themes, paused/reduced/noJS fallback, pointer+landing disturbance and CTA attention, footer unchanged capture, real desktop/mobile screencasts of interaction (not synthetic animation). If recording unavailable report exact blocker. Do not fabricate screenshots or performance. Keep evidence private. Verify recordings playable with installed ffprobe when available. Report actual changed files, decisions/deviations, historical assertions not rerun, browser/device limits, unresolved blockers, exact local preview command. Mark PASS only for scoped technical gates actually passed; visual approval remains founder's. Stop task-owned preview/dev and browser processes only, confirm loopback ports closed, do not kill user's unrelated processes. No Git writes, deployment or Task014. 

## Final report template

- Overall PASS/PARTIAL/BLOCKED (technical only), seven checkpoint statuses and evidence paths.
- Baseline HEAD; exact file list and integrity checks, reference hash, no new deps.
- Visual fidelity: Hero field/CTA panel and copy, exact preset and responsive pitch, contrast, actual canvas size/draw cadence, fallback. Any intentional integration differences from lab (production fonts, semantic H2, existing strength-scaled pulses, strict pixel rounding) explicitly note.
- Mascot and lifecycle: actual one-runtime verification, pointer/click/touch/hop/no duplicate pulses, CTA attention and ownership, pause/resume/static, footer unchanged.
- Functional/regression test counts, failures/unrun, protected state.
- Actual hardware/performance and payload table, environment, baseline vs new, sample durations, limits.
- Screenshot/recording links and review command `pnpm build` then `pnpm preview --host 127.0.0.1 --port 4173` (or actual chosen loopback port). No release claim.
- Shutdown, no Git writes/no deployment, deferred work remains untouched. Implement, validate, report, stop.
