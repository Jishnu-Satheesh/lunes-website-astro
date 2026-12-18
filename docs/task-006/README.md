# Task 006 — The Shift

All seven [checkpoint gates](progress.md) passed against the approved Concept 04 reference and Task 005 baseline `579a622`.

## Review

- [Desktop journey, 1440×900](../evidence/task-006/checkpoint-07-desktop-journey.mp4) · [Mobile journey, 390×844](../evidence/task-006/checkpoint-07-mobile-journey.mp4)
- [Desktop concealment](../evidence/task-006/checkpoint-06-desktop-conceal.png) · [Desktop reveal](../evidence/task-006/checkpoint-06-desktop-reveal.png) · [Mobile reveal](../evidence/task-006/checkpoint-06-mobile-reveal.png) · [Mobile Learn](../evidence/task-006/checkpoint-06-mobile-learn.png)
- [Ember Grid](../evidence/task-006/checkpoint-03-desktop-hover-learn.png) · [Intermediate emphasis](../evidence/task-006/checkpoint-03-desktop-emphasis-mid.png) · [No JavaScript](../evidence/task-006/checkpoint-03-nojs-desktop.png)

Recordings use timestamped Chrome screenshots encoded at 25 fps. Capture samples fewer frames than the live renderer; use the [runtime measurements](../evidence/task-006/checkpoint-06-results.json) for frame timing. Mobile and tablet are Chrome emulations.

## Implementation

`src/pages/index.astro` places `TheShift.astro` immediately after Hero. The four informational `CapabilityCard.astro` list items have no interactive role or tab stops. Their decorative 4×4 Ember Grids use CSS animation. `ember-grid.ts` gates hover by input type, visibility and motion settings. `shift-illumination.ts` maps each statement line's viewport position to continuous color emphasis without moving the text or taking over scrolling.

`MascotJourney.astro` hosts one lazy `MascotRuntime`. `mascot-journey-controller.ts` replaces the Hero adapter and shares the existing motion coordinator. The live canvas follows measured anchors and inset clips. The preview occlusion plane converges from the original Hero overlap to the preview edge. The fully hidden stage moves offscreen so runtime intersection handling stops rendering. It reappears at Learn above the card on wide screens and below it at ≤1000px. Visible width is 110px, or 80px at ≤640px.

Scroll controls placement and reveal. The available trailing scroll caps the arrival span, allowing mobile to reach the end. Expressive mode triggers `A05_HOP_780` at 99.5% reveal and re-arms below 88%. The clip supplies the physical arc and settling wobble; settlement requests one blink before idle pointer attention. Only the deliberate Hero control owns the 0.35 landing disturbance.

Quiet retains restrained attention and skips the automatic hop. Pause freezes runtime time and stops the tiles while scroll still determines placement and statement emphasis. Off, reduced motion and no JavaScript show static anchor artwork and fully emphasized text. Reduced motion takes precedence. Context loss uses the runtime fallback in the current position; restoration does not replay a consumed arrival.

## Verification

Run `pnpm check`, `pnpm build`, then `pnpm exec astro preview --host 127.0.0.1 --port 4173 --background`. Scroll slowly down and back, interrupt an arrival, hover each card, then try the Hero pause control and reduced motion. Stop with `pnpm exec astro preview stop`.

| Production evidence | Result |
| --- | --- |
| [Check](../evidence/task-006/checkpoint-07-check.txt) / [build](../evidence/task-006/checkpoint-07-build.txt) | 38 files, zero diagnostics; one page built. Existing >500 kB lazy chunk warning. |
| [Grid and statement](../evidence/task-006/checkpoint-03-validation.log) | 53/53 checks passed. |
| [Host and Hero](../evidence/task-006/checkpoint-04-validation.log) | 52/52 checks passed, including keyboard and pause. |
| [Journey](../evidence/task-006/checkpoint-05-validation.log) / [lifecycle](../evidence/task-006/checkpoint-06-validation.log) | 33/33 and 55/55 passed. One live loop at Learn; zero loops and stable frame counts in passage. |
| [Desktop trace](../evidence/task-006/checkpoint-07-desktop-recording.json) / [mobile trace](../evidence/task-006/checkpoint-07-mobile-recording.json) | One GLB, rig, clip pack and runtime chunk per session. Two completed arrivals on two traversals. Hero pulse strength measured at 0.35. |
| [Layout](../evidence/task-006/checkpoint-07-layout.json) | Named shift sources in the desktop sweep were Hero and header elements. No named journey or card source. |
| [Integrity](../evidence/task-006/checkpoint-07-integrity.txt) | 232/236 baseline files identical. Changes limited to page composition, Hero host removal, motion wiring and replacement of the previous adapter. Dependencies, runtime, assets and reference unchanged. |
