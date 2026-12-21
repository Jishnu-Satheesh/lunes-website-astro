# LUNES — WEBSITE TASK 012 EXECUTION REPORT

Overall **PASS within the scoped local technical environment**. Founder visual approval and release approval are separate. Both routes remain private/noindex. Task 011's historical technical status remains **PARTIAL**; none of its deferred work was completed or relabelled.

Actual starting HEAD: `0fbd686aac23f1c95fb387e14113a17a4ea71815`, matching the reviewed baseline. Initial untracked files were the supplied Task 012 packet, reference HTML and four supporting captures. No pre-existing source changes or conflicts were found. No checkout/reset or Git writes were performed.

Authoritative reference: `references/lunes-faq-concept-01.html`, SHA-256 `af8a634863fa23ed37976dafc78e1c224470c45550707bf9e492fa8da8244d64`, unchanged. The lab toolbar, raster animation sequences and final placeholder were excluded from production. The reference remains outside public/dist.

| Checkpoint | Result | Evidence |
|---|---|---|
| 01 Baseline/reference | PASS | Baseline check/build, protected inventory, home/footer/pricing smoke |
| 02 Clear Answers | PASS | Exact static copy, eight collapsed disclosures, responsive light/dark captures |
| 03 Soft Reveal | PASS | 38 controlled real-browser checks, actual settled heights, no-JS/native controls |
| 04 Curious Listener | PASS | Forward/reverse, repeated crossings, authored hop, attention, size/contact, ownership, failure/pause/resize |
| 05 Navigation | PASS | Desktop/mobile direct/same-page/cross-route, history and menu behavior |
| 06 Responsive/lifecycle/accessibility | PASS in scoped emulation | All requested widths/themes, all answers, keyboard/touch, preference persistence and fallback |
| 07 Final verification/report | PASS in scoped environment | Build/check, focused regressions, hardware samples, actual footage, integrity and shutdown |

Detailed chronological gates and corrections: [progress.md](progress.md). Structured executed-check manifest: [test-results.json](../evidence/task-012/test-results.json). All evidence paths below refer to `docs/evidence/task-012/`.

**Exact source changes**

- New [HomepageFaq.astro](../../src/components/sections/HomepageFaq.astro): approved Clear Answers composition, exact eight questions/answers, native grouped details, h2/section labelling, real `/pricing` links, scoped responsive styling and ledge/static anchor. Uses existing self-hosted MuseoModerno/TASA and design tokens, with FAQ-local reference colours where tokens differ.
- New [faq.ts](../../src/lib/motion/faq.ts): finite 380ms Web Animations height transitions, exclusive logical selection, current-height interruption, natural-height settling, closing-answer inert/focus handling, eligibility and disposable lifecycle. Native grouping is removed only after initialization and restored on cleanup.
- New [faq-adapter.ts](../../src/lib/mascot/faq-adapter.ts): cached section/anchor/ledge/summary geometry, finite 650ms genuine-selection attention, motion/visibility eligibility and cleanup. No renderer or page render loop.
- [index.astro](../../src/pages/index.astro): FAQ inserted after Feature Grid and before MascotJourney; shared footer slot retained.
- [navigation.ts](../../src/lib/navigation/navigation.ts): only FAQ changed from pending to available `/#faq`.
- [mascot-journey-controller.ts](../../src/lib/mascot/mascot-journey-controller.ts): narrow FAQ departure/conceal/reveal/arrival/idle destination, existing hop/gaze APIs, visible framing/ledge contact, footer ownership neutralization, adapter registration/cleanup and interrupted outgoing arrival consumption.

No changes to pricing source/content/styles/FAQ/Plan 02, SiteHeader, BaseLayout, Feature Grid/Shift/other section source or adapters, MascotJourney markup, canonical runtime/assets/materials, Afterglow, footer bridge, global controls, fonts/tokens, package or lockfile. Three existing source files changed and three new source files were added. [protected-hashes.json](../evidence/task-012/protected-hashes.json) confirms the allowlist, unchanged canonical assets/reference and unchanged tracked historical evidence; complete before/after inventories are retained.

**Fidelity and information access**

The two-column 1080px composition, approved colours, card surfaces, title hierarchy, muted second line, plus/minus, active treatment, 820/821 and 360/361 boundaries and 164/94px ledges follow the approved HTML. Production font shapes/metrics differ from the lab's system fonts; wrapping is natural, never clipped. Screenshots intentionally start with all answers collapsed, while the supplied review captures show one open.

The live camera square is 137.066px desktop / 102.799px at ≤820px, yielding the intended neutral visible width of 96/72px. Static padding is aligned to the same ground row. Cached geometric contact error is <0.1px. Actual screenshot orange-mask bounds were 94px desktop and 72px mobile, excluding antialias fringe and allowing the approved neutral breath; bottoms were about 0.5–1px above ledge centre. See `visible-bounds.json`. No canonical framing or ledge resizing was used. The reveal scroll span may extend beyond the lab's .53vh interval to keep the actual production ledge on screen before settling; at 1440×900 it is approximately 521px rather than 477px.

All approved text/links exist in initial HTML, with one homepage h1, eight collapsed disclosures and no FAQ schema. No-JS grouping and pricing navigation work. Enter/Space, Tab, touch, visible internal focus ring, answer-link eligibility, rapid reversal, switching, all eight opens/closes, resize, root pause/quiet/off, OS reduced motion, hidden/offscreen settling and restoration were exercised. Selection does not force scrolling or expansion on hash navigation. Closing content is inert; focus moves to its summary only if it would otherwise remain inside hidden content. Both themes passed the geometry/readability review; no formal assistive-technology certification is claimed.

**Journey, ownership and corrected regression**

Departure uses the actual Feature Grid destination card (04 above 1000px; first card at ≤1000px), its existing size policy and geometric edge clipping. The fully concealed passage suspends the existing runtime. FAQ reveal arrives on the ledge with one existing `A05_HOP_780` on a real forward crossing. Canonical markers remain takeoff 110ms, apex 345ms, landing 580ms, settled 780ms. Questions trigger restrained gaze/tilt toward their actual summaries, then neutral after 650ms, with no question-triggered hops. Native keyboard and coarse touch attention were verified.

`journey.json` covers desktop/mobile/tall forward/reverse travel, one runtime/canvas, ledge contact, attention return, footer ownership and preserved disclosures on return. `fallbacks.json` covers direct/hash settling without replay, paused/reduced/off/no-JS loads without live asset requests, quiet mode and blocked GLB/rig fallback. `lifecycle.json` includes context loss using the same runtime's fallback. `hop-interruptions.json` verifies an actual in-flight FAQ hop freezes through global pause and settles once after resume; actual-hop resize cancels the arc without stale replay.

A new regression was demonstrated during final rapid-crossing validation: FAQ canceled an outgoing Feature Grid arrival hop, leaving its old arrival epoch waiting when returning. The FAQ takeover now consumes that interrupted epoch using the existing reset helper, which also invalidates its timer. `crossings-before-fix.log` preserves the failure; `crossings.json` and refreshed `journey.json` prove correction and repeated entries. No earlier section was redesigned. The existing footer bridge is unchanged: its landscape intersection remains the owner boundary, including overlapping eligibility in tall viewports. FAQ clears attention and yields the existing root to that owner. No progressive footer travel, ground-contact or frame/buffer work was added.

**Navigation and focused regressions**

Desktop/mobile FAQ links reach the section with sticky clearance; pricing FAQ navigation returns to home. Same-page links, back/forward, menu link/Escape/outside-touch/resize close, active Pricing, 32/16 capsule hysteresis and existing pricing footer links were checked in `navigation.json`.

Final `pnpm check`: **0 errors, 0 warnings, 17 existing hints**, including historical evidence scripts. Final `pnpm build`: **two static routes**, with the unchanged minified-chunk >500kB warning. Both route outputs retain `noindex`.

Executed suites: original clock assertions 19/19; original real-browser Shift/Feature Grid loop timing/sequence assertions 8/8; original manual hover override assertions 4/4. Copies change only local CDP/output paths; original evidence is untouched. Equivalent focused browser smoke additionally checks Hero authored hop through landing, one runtime across prior destinations, Product Tabs selection, How It Works manual pause retained through global pause/resume, and pricing Plan 02 interaction/footer/reverse. See `clock-tests.log`, `loop-timing.log`, `hover-override.log`, `regression-smoke.json`.

Historical failure remains separate: the original synthetic Ember controller harness fails because its mock card lacks `addEventListener`, exactly as recorded in Task 011. `original-controller.log` retains that execution; its unchanged-assertion runner is archived as `original-controller.mjs.txt` to avoid duplicating its old unused-helper check hint. No test was weakened or legacy subsystem fixed. The loop runner was repeated alone after a teardown termination status despite its completed passing assertions; the isolated rerun again passed 8/8 and exited 0. `console-smoke.json` records zero normal-route console/log errors and exceptions across all eight answers and footer return. Early harness failures (incomplete CDP Enter input, mouse-to-touch dispatch, endpoint/selector/offscreen assumptions) are preserved in the corresponding first-run logs; corrected browser inputs/assertion subjects passed without production changes.

**Measured performance and payload**

Actual renderer for both samples: `ANGLE (Intel, Mesa Intel(R) HD Graphics 620 (KBL GT2), OpenGL 4.6)`. Production preview, headless local Chromium, DPR1; `performance.json` records raw measurements and resource entries.

| Viewport/sample | Mean FPS | Mean / median / p95 / max interval |
|---|---:|---|
| 1440×900, 30.008s, 1800 intervals | 59.98 | 16.666 / 16.70 / 16.80 / 16.80ms |
| 390×844 emulation, 10.006s, 600 intervals | 59.96 | 16.666 / 16.70 / 16.70 / 16.80ms |

Both samples: one runtime/canvas, zero >50ms frames or observed long tasks, zero observed layout-shift entries, zero FAQ idle attribute mutations, no external requests, and one request each for the existing rig, clip pack and GLB. Source audit confirms no independent FAQ idle/hidden animation loop. These are browser RAF samples at idle FAQ, not app draw timings, a full journey benchmark, physical-device performance or field CWV. They meet the sustained 30fps development target in this environment. Prior Task 011 samples were at the footer and are not a like-for-like FAQ performance baseline; no degradation claim is inferred from that comparison.

Built aggregate raw payload changes: JS **+8,557 bytes**, CSS **+5,680 bytes**, HTML **+7,208 bytes**; homepage HTML alone **+7,458 bytes** (pricing HTML shrinks as pending nav becomes a link). GLB, JSON, fonts and PNG bytes are unchanged. Current aggregate gzip sizes: JS 219,767, CSS 17,501, HTML 15,072 bytes; baseline gzip was not captured. See `payload.json` and the original `baseline-payload.json`.

**Captures and actual recordings**

Representative final stills: `final-1440-{light,dark}-{collapsed,open}.png`, `final-390-{light,dark}-{collapsed,open}.png`; narrow/breakpoint `final-{319,820,821}-*-collapsed.png`; live `arrival-1440x900.png`, `arrival-390x844.png`, `arrival-1440x1400.png`, `live-1440-dark.png`, `live-390-dark.png`; attention `open-*`; fallback `fallback-390.png`, `context-loss-390.png`. Initial composition captures and structured geometry results are retained too.

- [Desktop journey recording](../evidence/task-012/home-1440-journey.mp4): actual browser screencast of journey, accordion switching and reverse; 308 captured frames over 7.800s, mean capture 39.36 FPS. H.264 1440×900, 30 FPS output, 242 encoded frames, ffprobe duration 8.067s.
- [Mobile journey recording](../evidence/task-012/home-390-journey.mp4): same interaction flow; 438 captured frames over 7.800s, mean capture 56.03 FPS. H.264 390×844, 30 FPS output, 236 encoded frames, ffprobe duration 7.867s.

`recordings.json` records actual capture counts/timestamps separately from normalized encoding cadence and renderer FPS. Footage is real CDP browser capture encoded with ffmpeg; no fabricated pose frames were used.

**Limits, remaining release checks and shutdown**

Untested: physical mobile, other browsers, real screen readers, comprehensive BFCache eviction and browser-toolbar 200% zoom. Recorded 720 CSS-px reflow is equivalent to 1440px at 200%, alongside a scale-2 pinch check. These limitations are explicit in the evidence. Founder visual review and verification of qualified intended/planned product workflows against release readiness remain before public use. No new commercial promise, supported integration, price, testimonial or roadmap commitment was introduced.

Local review command after build: `pnpm preview --host 127.0.0.1 --port 4173 --background`; open `http://127.0.0.1:4173/#faq` and `/pricing/`. Stop with `pnpm astro preview stop`.

Task-owned preview PIDs 97466 (initial) and 110523 (final evidence audit) are stopped; Astro reports no running preview, ports 4173/9452 are closed, and no task-profile Chrome processes remain (`shutdown.txt`, `shutdown.json`). No unrelated process was terminated. No dependency/lock changes, commit, push, PR, deployment, external upload, cloud change, paid call or real product-app access occurred. Task 011 deferred improvements and Task 011A remain untouched. Task 013 was not started. Implemented, validated, reported and stopped.
