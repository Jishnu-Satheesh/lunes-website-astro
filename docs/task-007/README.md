# Task 007 — Feature Carousel execution report

The Copper Gallery follows The Shift on `/`. Its six numbered captions are in the initial HTML. The demonstration surfaces are intentionally empty.

## Review

| | Desktop | Mobile |
| --- | --- | --- |
| Journey and rail | [1440×900 video](../evidence/task-007/checkpoint-07-desktop-journey.mp4) | [390×844 video](../evidence/task-007/checkpoint-07-mobile-journey.mp4) |
| Reveal | [Desktop](../evidence/task-007/checkpoint-04-1440-reveal.png) | [Mobile](../evidence/task-007/checkpoint-04-390-reveal.png) |
| First card | [Light](../evidence/task-007/checkpoint-05-1440-gallery.png) | [Light](../evidence/task-007/checkpoint-05-390-gallery.png) |
| Last card | [Dark](../evidence/task-007/checkpoint-07-desktop-dark-gallery.png) | [Dark](../evidence/task-007/checkpoint-07-mobile-dark-gallery.png) |
| Frame traces | [Desktop](../evidence/task-007/checkpoint-05-1440-results.json) | [Mobile](../evidence/task-007/checkpoint-05-390-results.json) |

The videos use timestamped Chrome captures encoded at 25 fps. Capture cadence is lower than live playback. Mobile, tablet, DPR and touch checks used Chrome emulation.

## Implementation

- `src/pages/index.astro` places `FeatureCarousel.astro` after The Shift. The labelled region contains an ordered list, a focusable native rail and two top-right buttons. Without JavaScript the buttons are hidden and the rail scrolls natively.
- `butterflow-controller.ts` measures horizontal overflow. Where the stage fits, native sticky positioning holds it below the header and mascot clearance. A short viewport uses the stage's normal passage through the viewport. When the remaining page is shorter than the nominal track, the endpoint is capped at maximum page scroll. No extra page spacer or forced vertical scroll is required.
- The rail uses a critically damped spring (ω=15, time step capped at 50ms). Buttons and scoped Arrow/Home/End keys use the same evenly spaced destinations. A manual destination rebases the scroll mapping. Native horizontal gestures own their position until a new page-scroll or navigation command.
- `feature-carousel.ts` advances one adjacent hop at a time and reads the latest destination after landing. Durations are 620/440/340ms for one/two/more remaining steps. `gallery-adapter.ts` supplies measured anchors to `mascot-journey-controller.ts`. The existing runtime follows Learn's upper or lower edge into a suspended passage, then emerges above the gallery. A minimum concealed interval prevents overlapping transitions on tall screens.
- Gallery entrance uses the authored 780ms hop followed by a 120ms blink interval. Card travel opts into bounded playback rate and directional gaze in `runtime/motion.ts` and `runtime/runtime.ts`. The wrapper supplies horizontal smoothstep, rotation and only the lift missing from the rendered root. Hero retains the default timing and exclusive 0.35 disturbance.
- `hero-motion.ts` makes coordinator readiness available to the carousel. Quiet suppresses automatic hops. Pause freezes travel while navigation remains immediate. Off and reduced motion remove pinning and use static artwork. Reduced motion takes priority.

## Verification

| Check | Evidence |
| --- | --- |
| Type check and production build | [42 files, zero diagnostics](../evidence/task-007/checkpoint-07-check.txt); [one page](../evidence/task-007/checkpoint-07-build.txt), existing >500 kB lazy chunk warning |
| Layout and accessibility | [Nine widths, 320–1440px](../evidence/task-007/checkpoint-02-layout.jsonl), [no JavaScript](../evidence/task-007/checkpoint-02-nojs.png), [touch, focus, Tab exit and reload](../evidence/task-007/checkpoint-07-input.log) |
| Hero and Shift | [55/55 regression checks](../evidence/task-007/checkpoint-regression.log); Learn measured at its card rather than the old page end |
| Lifecycle | [19/19 checks](../evidence/task-007/checkpoint-06-validation.log), including resize during flight, hidden document simulation, context recovery, blocked GLB and five vertical endpoints |
| Loading and reversal | [Five checks](../evidence/task-007/checkpoint-07-loading.log): pause during GLB load, stale response, resume at gallery, threshold hysteresis and off during arrival |
| Single renderer | [Desktop](../evidence/task-007/checkpoint-07-desktop-recording.json) and [mobile](../evidence/task-007/checkpoint-07-mobile-recording.json) report canvas count, runtime chunk, GLB, clip and rig requests, Hero pulse and phase sequence |
| Scope | [337 of 342 baseline files identical](../evidence/task-007/checkpoint-07-integrity.txt). Five tracked integration files changed. Dependency files, mascot assets and reference hash verified. |

Using the frame intervals starting during a card hop, desktop measured 55.0 fps (p95 21.3ms) and mobile 60.1 fps (p95 19.3ms). Runtime idle samples were 60.0 fps on both. Task 005 desktop measured 57.0 idle / 55.7 active; Task 006 was approximately 60 fps. The desktop active sample was 0.7 fps below Task 005. These are local samples, not a cross-device guarantee. Both traces include the interrupted reversal 6→5→6 and eight complete marker sequences including entrance.

## Local review

Run `pnpm check`, `pnpm build`, then `pnpm exec astro preview --host 127.0.0.1 --port 4173 --background`. Scroll through Learn and the gallery, reverse during a hop, and use Home/End with focus on the rail. Test Pause from Hero and repeat with reduced motion. Stop with `pnpm exec astro preview stop`. See [checkpoint notes](progress.md).
