# Task 008 — Product Tabs

The Product Lens follows the Copper Gallery on `/`. Brand DNA, Intelligence, Campaigns and Performance share one intentionally blank product frame. The four descriptions ship in the HTML. Without JavaScript, their category names, headings and descriptions appear in reading order.

## Review

| | Desktop | Mobile |
| --- | --- | --- |
| Gallery → Lens → Gallery | [Recording](../evidence/task-008/checkpoint-07-desktop-journey.mp4) | [Recording](../evidence/task-008/checkpoint-07-mobile-journey.mp4) |
| Light | [1440×900](../evidence/task-008/checkpoint-07-1440x900-light.png) | [390×844](../evidence/task-008/checkpoint-07-390x844-light.png) |
| Dark | [1440×900](../evidence/task-008/checkpoint-07-1440x900-dark.png) | [390×844](../evidence/task-008/checkpoint-07-390x844-dark.png) |
| No JavaScript | [Desktop](../evidence/task-008/checkpoint-07-1440-nojs.png) | [Mobile](../evidence/task-008/checkpoint-07-390-nojs.png) |
| Reduced motion | [Desktop](../evidence/task-008/checkpoint-07-1440-reduced.png) | [Mobile](../evidence/task-008/checkpoint-07-390-reduced.png) |

Use Left/Right, Home or End in the selector. Up/Down also work in the two-row layout. Selection follows focus; Tab exits to the active panel. Pause from Hero, change tabs, then resume. Reverse during the mascot's rise and again during the hop.

## Implementation

- `src/components/sections/ProductTabs.astro` supplies the copy, layout, decorative shell, empty surface and static anchor. `src/pages/index.astro` places it after `FeatureCarousel`.
- `src/lib/motion/product-tabs.ts` owns selection, roving focus, ARIA relationships and panel visibility. A measured pill retargets over 420ms; labels transition over 220ms. Each change cancels the previous 340ms caption animation. Resize, font and breakpoint changes realign the pill. The frame stays in place.
- `src/lib/mascot/product-tabs-adapter.ts` exposes geometry and selection to `mascot-journey-controller.ts`. The existing gallery adapter supplies the occupied card and invalidates pending card hops. The journey clips against the measured card edge, suspends while hidden and rises at the frame's upper right. Tall layouts reserve at least 24px between concealment and reveal to avoid a visible jump. The reveal span fits the remaining scroll.
- At full reveal (0.995), one authored `A05_HOP_780` plays, followed by a blink. Reversing below 0.82 rearms it. Restored positions and quiet mode suppress automatic arrival. A settled selection directs gaze to the selected button and leans for 700ms. The Hero alone emits the 0.35 landing disturbance.
- The existing runtime and canvas serve all four sections. Off and reduced motion use static artwork; Pause freezes the runtime. All three modes retain immediate selection. A failed runtime import or asset request leaves the tabs usable.

## Results

| Production preview checks | Result |
| --- | --- |
| [Astro check](../evidence/task-008/checkpoint-07-check.txt) and [build](../evidence/task-008/checkpoint-07-build.txt) | 45 files, zero diagnostics; one page built. Existing lazy runtime chunk warning above 500 kB. |
| [Selector](../evidence/task-008/checkpoint-07-selection.json), [ownership](../evidence/task-008/checkpoint-07-ownership.json), [Inspector](../evidence/task-008/checkpoint-07-curious.json), [interruptions](../evidence/task-008/checkpoint-06-lifecycle.json) | 55/55, 74/74, 83/83, 39/39 |
| [Header, themes, responsive and fallback matrix](../evidence/task-008/checkpoint-07-matrix.json) | 31/31; 319–1920px, short desktop, landscape, DPR2, no JS and reduced motion |
| [Hero/Shift](../evidence/task-008/checkpoint-07-reg807.log), [Ember Grid](../evidence/task-008/checkpoint-07-ember.log) | 55/55 and 53/53. The legacy no-JS height assertion measures Shift itself because the gallery track and expanded descriptions change total page height. |
| [Gallery](../evidence/task-008/checkpoint-07-matrix8.log), [loading](../evidence/task-008/checkpoint-07-loading7.log), [native input](../evidence/task-008/checkpoint-07-native7.log) | 19/19 and 5/5; touch, keyboard and exact reload offsets passed. |

[Live frame samples](../evidence/task-008/checkpoint-07-performance.json) cover one arrival and four reactions. Desktop measured 56.3 fps active (p95 27.9ms), 57.7 idle; mobile measured 60.0 fps active (p95 17.9ms), 59.9 idle. Task 007 card-hop samples were 55.0/60.1 fps respectively. These are different workloads on local Chrome; mobile and DPR were emulated. The videos use timestamped captures encoded at 25 fps, not the live performance measurement.

One mascot canvas ran one loop while visible and zero while paused or concealed. Its DPR1 backing buffers were 157×157 desktop and 114×114 mobile; DPR2 samples were 314×314 landscape and 228×228 portrait. The separate Hero background canvas stopped rendering at the Lens. Both [desktop](../evidence/task-008/checkpoint-07-desktop-recording.json) and [mobile](../evidence/task-008/checkpoint-07-mobile-recording.json) traces show a single runtime module, rig, clip pack and GLB request per load, one arrival, one settle and one blink, with no Hero pulse or gallery replay.

## Local verification

Run `pnpm check`, `pnpm build`, then `pnpm exec astro preview --host 127.0.0.1 --port 4173 --background`. Stop with `pnpm exec astro preview stop`. See the [checkpoint record](progress.md) and [integrity report](../evidence/task-008/checkpoint-07-integrity.txt).
