# Task 011 — private pricing and Afterglow review

Overall technical status: **PARTIAL**. Founder visual approval and release approval remain pending. Both routes are private review pages with `noindex`; no access control is implied. No pricing offer, entitlement, customer identity, testimonial, or checkout is implemented. The Concept 04 `Most popular` badge is an unverified design claim and must be removed or substantiated before any public release.

## Implemented

- Dedicated static `/pricing` page with shared header/footer, real Pricing navigation, three provisional design slots, a measured billing selector, 17 comparison rows, seven exact draft FAQ answers, and three explicit customer-story reservations. Data lives in `src/lib/pricing/data.ts` with pending discriminants. A mobile 112px gap above Plan 02 provides actual clearance for the 102.8px mascot square and hop; this is 32px more than the 80px concept margin and is the one deliberate geometry deviation.
- Shared full-bleed Afterglow footer, exact specified light/dark palette, original wordmark font, separate SVG rear and front painter surfaces, one SVG surface clock, contact shadow, slow pointer wake, and a single footer motion control. The reference HTML and all canonical mascot files remain unchanged.
- `lunes-motion-paused` stores only explicit pause intent (`true` or `false`); only `true` applies at startup. Reduced motion and `data-motion=off` take precedence. `data-motion-paused` is the shared root state consumed by the existing homepage coordinator and section controllers. Existing `lunes-theme` behavior and key are retained. The former Hero control is removed without removing Hero motion.
- Pricing uses one mascot runtime and moves its root between Plan 02 and the landscape. Homepage reuses its existing one runtime root at the footer. Static assets remain when live rendering is unavailable. No second mascot canvas or new landscape GPU context is created.

## Gaps that prevent a Task 011 pass

- The Bento→footer and Plan 02→footer handoffs switch visual ownership at landscape intersection. They lack the approved geometric concealment, gradual ridge reveal, and fully measured reverse choreography. The final screenshots show the intended destination but do not prove those transitions.
- Rider contact was inspected in captured neutral frames, not at measured rise/fall extrema or strongest disturbances. No pixel-level proof of rear ridge occlusion at all requested widths/browsers is recorded.
- The full responsive/input/storage/BFCache/error matrix and >=30s repeated benchmarks for all sections and mobile are incomplete. Three actual motion recordings cover representative desktop and mobile journeys, but do not cover every requested interaction or occlusion extreme. Browser frame samples are not app callback/draw timing or field CWV. Firefox/Safari/Edge and physical mobile were not tested.
- Original Task 010 controller mock currently fails because its synthetic card lacks `addEventListener`; this harness failure is retained in `docs/evidence/task-011/original-ember-controller.log`. Original tests assuming the removed Hero control were not silently altered; focused footer pause checks cover the new control.

## Evidence and review

- Check/build, source hashes, baseline and final integrity, browser smoke scripts and JSON/logs, responsive geometry, stills, and HD620 frame samples: `docs/evidence/task-011/`.
- Local review after `pnpm build`: `pnpm preview --host 127.0.0.1 --port 4173`, then `http://127.0.0.1:4173/` and `http://127.0.0.1:4173/pricing/`. Stop with `pnpm astro preview stop`.
- See `progress.md` for each checkpoint and explicit limitations. Task 012 and Task 013 were not started.

## Follow-up corrections (2026-12-21)

- Plan 02 now has an entry reveal from the card edge, one authored hop per entry, pointer gaze/proximity, and a native focusable button that starts a hop on click, Enter, or Space. Mobile reverse entry and all static motion fallbacks were exercised; the page still has one live mascot canvas.
- The shared footer uses the homepage motto “Make them look.” and the approved Hero description on `/`; the pricing footer keeps its plan-specific invitation.
- The wave now reuses curve strings for paired SVG paths, reduces cubic path sampling work, integrates missed display time in bounded steps, and moves the rider with a compositor transform. This reduces script work and visibly improves the measured pricing footer run, although hardware frame rate varied between samples. See `followup-metrics-density.json`, `benchmark.json`, and `followup-footer-density.png`.
- `pnpm check` finishes with 0 errors, 0 warnings, 17 existing evidence-script hints; `pnpm build` emits two static routes with the existing lazy-chunk warning. Task 011 remains **PARTIAL** for the original full choreography, matrix, and founder approval gaps listed above.
