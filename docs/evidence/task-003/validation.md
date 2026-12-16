# Task 003 validation evidence

This document reflects the current implementation after the founder review fix round. All current checks ran against the production build served at `http://127.0.0.1:4322` in headless Google Chrome via CDP. Screenshots and the recording were captured from that preview, so no dev toolbar is present. The task-started preview server was stopped after validation (see `servers-stopped.txt`).

## Fix-round validation

| Check | Result | Evidence |
| --- | --- | --- |
| `pnpm check` | PASS — 15 files, 0 errors, 0 warnings, 0 hints | `pnpm-check.txt` |
| `pnpm build` | PASS — static build, 1 page generated (`dist/index.html`) | `pnpm-build.txt` |
| Fix-round targeted suite | **31/31 PASS** | `checks-fixes.json` |

The 31-check suite validates the reviewed changes against the production preview:

- theme switch lives in the footer only (no switch in the header), after `main` in document order;
- light state: white `#FFFFFF` track, yellow `rgb(242, 179, 61)` sun, orange (`--brand`) 3px ring thumb on the right with a pale fill;
- dark state: graphite track with subtle outline, white (`--on-dark`) 3px ring thumb on the left with transparent centre, sun hidden, moon visible;
- switch geometry remains 64×44px hit area / 62×34px track / 26px thumb / 28px travel;
- floating navbar is borderless at rest and while floating, keeps its glass background and shadow, and remains 900×64px;
- hero badge has no border and retains a shadow in both themes;
- both themes at all eight widths (320, 390, 640, 768, 1000, 1001, 1440, 1920) have no horizontal overflow and no footer brand/theme-control overlap or overflow;
- breakpoint boundary unchanged: 1000px mobile menu, 1001px desktop nav;
- desktop focus order and mobile focus order updated for the footer switch;
- mobile menu keyboard open and Escape close (with focus restoration);
- click, Space and Enter toggle the theme; dark persists across reload;
- reduced motion sets switch/header transitions to `0s` while preserving behavior;
- denied storage renders light, keeps the switch interactive in-document, and reloads light without errors;
- no off-origin runtime requests; no browser console errors or exceptions;
- static HTML keeps the switch `hidden` until JS sync, and `html:not(.js)` hides the footer “Theme” label when the control is unavailable.

### Retained initial-pass suites

The suites below were captured before the fix round and remain as historical evidence for the unchanged navigation, hero, theme bootstrap and responsive behavior. The switch-location assertions in them are superseded by `checks-fixes.json`.

| Suite | Scope | Result | File |
| --- | --- | --- | --- |
| Desktop functional — dev | 45 checks: theme semantics/lifecycle, fonts, header/nav, pending controls, hero composition/mounts, scroll thresholds and hysteresis, capsule/glass, layout stability, hash navigation, dark persistence, keyboard control, mobile menu keyboard/pointer/resize, mobile floating, no-JS mobile | 45/45 PASS | `checks-desktop-dev.json` |
| Desktop functional — preview | Same 45-check suite against production preview | 45/45 PASS | `checks-desktop-preview.json` |
| Extras / cross-cutting | 22 checks: pre-CSS bootstrap, stored/invalid values, blocked storage, production resource origins, normal/quiet/off/reduced motion, no-JS desktop, skip link, dev `/design-system`, preview `/design-system` 404 | 22/22 PASS | `checks-extras.json` |
| Width × theme matrix | 8 widths × light and dark; overflow, overlaps, fonts, breakpoint boundary, pending semantics, CTAs, preview, mascot, mounts, menu open/close | 0 failures across all 16 states and open-menu checks | `checks-matrix.json` |
| Desktop focus order (initial pass) | Skip → wordmark → Product → theme switch → header CTA → hero CTA | PASS | `checks-tab-order.json` |

## Static output

Build inventory (`dist/`):

- `index.html`
- `_astro/index.6cZ5GqWt.css` (single stylesheet; client scripts are inlined in HTML, no separate JS bundle is emitted)
- `favicon.ico`, `favicon.svg`
- `fonts/` self-hosted MuseoModerno + TASA Orbiter WOFF2 files and OFL license texts

No external URLs appear in `dist/index.html` or the built CSS. The only `https?://` strings in `dist/` are inside the bundled OFL license texts and the SVG XML namespace in `favicon.svg`; none is fetched at runtime. `/design-system` is absent from the build and not linked from production HTML.

Protected-file baseline (`baseline.sha256` / `protected-check.txt`): every protected file is `OK` except the four intentionally modified files:

- `src/layouts/BaseLayout.astro`
- `src/pages/index.astro`
- `src/components/ui/Container.astro`
- `src/components/ui/ThemeToggle.astro`

`AGENTS.md`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `astro.config.mjs`, `tsconfig.json`, `Button.astro`, `DesignSystem.astro`, `global.scss`, `_tokens.scss` and the Lab 03.1 handoff match baseline hashes. `src/components/layout/SiteFooter.astro` and `src/components/navigation/SiteHeader.astro` are new files introduced by Task 003.

## Width and both-theme sweep

The fix-round suite rechecked both themes at all eight widths:

- zero horizontal document overflow (`scrollWidth === clientWidth`) in light and dark;
- footer brand and theme control never overlap and never cross the viewport edge;
- footer theme switch is present and visible only in the footer at every width;
- dark state is ring-left/moon-visible at every width;
- mobile menu mode at ≤1000px and desktop navigation at ≥1001px remain unchanged;
- footer measures 109px high at ≥390px and 143px at 320px, where the brand/copyright group wraps to a second line; the control still fits.

Original measured layout from the initial matrix remains applicable because the hero composition did not change:

| Width | Header height / nav mode | Preview ratio | Mascot width | Floating capsule (where scrollable) |
| --- | --- | --- | --- | --- |
| 320 | 64px / mobile menu | 4:3 | 80px | — |
| 390 | 64px / mobile menu | 4:3 | 80px | 350×60 at y=8 (390×600 viewport) |
| 640 | 64px / mobile menu | 4:3 | 80px | — |
| 768 | 80px / mobile menu | 16:10 | 110px | — |
| 1000 | 80px / mobile menu | 16:10 | 110px | — |
| 1001 | 80px / desktop nav | 16:10 | 110px | — |
| 1440 | 80px / desktop nav | 16:10 | 110px | 900×64 at y=10 |
| 1920 | 80px / desktop nav | 16:10 | 110px | — |

Breakpoint boundary: at 1000px desktop `.site-nav` and header CTA are hidden, menu button visible; at 1001px desktop nav links (`Product`, `How it works`, `Pricing`, `FAQ`) and header CTA are visible, menu button hidden.

## Navigation and scroll capsule

- Threshold sequence verified: `0 → unboxed`; `31 → unboxed`; `32 → floating`; `17 → still floating`; `16 → unboxed`; `100 → floating`; `20 → still floating`; `5 → unboxed`; rapid up/down and reverse scrolling follow the same hysteresis and never stick.
- Floating desktop header: `900×64px`, `translateY(10px)`, `padding-inline: 16px`, max-width 900px; `background-color` resolves to the `--surface` glass mix, `backdrop-filter: blur(16px)`.
- The floating capsule is borderless (`border-color: transparent`) and uses the existing `--shadow` for separation. The initial unboxed header is transparent with no visible border.
- Header transitions: 7 properties at 300ms with `cubic-bezier(0.2, 0.8, 0.2, 1)`; mid-transition width observed interpolating (between 905px and 1195px) and settled at 900px.
- No document flow shift: `.site-header-slot` remains 80px desktop / 64px mobile; header is a single transforming element; content position unchanged by floating state.
- Direct load at `/#product`: `#product` is scrolled into view below the floating header using `scroll-margin-top: 96px` (80px ≤640px). Primary hero CTA (`Explore Lunes`) navigates locally to `/#product`; header CTA uses same destination.
- Restored scroll (`pageshow`/reload) recalculates floating state correctly.
- Mobile floating at 390×600: max-width 900px rendered as 350×60 at y=8, padding-inline 10px, blur 16px, no overflow.

## Theme and persistence

- Default theme is light (`data-theme="light"`, body `rgb(245, 242, 238)` / `rgb(34, 33, 32)`), even with OS `prefers-color-scheme: dark` emulated. OS preference is ignored by design; dark is explicit.
- The theme switch is in the footer only. Its accessible contract is unchanged: `role="switch"`, `aria-checked="false"` in light, `aria-label="Dark theme"`, 64×44px hit area, track 62×34px, thumb 26px, 28px travel. A visible “Theme” label sits next to it in the footer.
- Light appearance: white track, yellow sun, moon hidden, orange-ring thumb at the right with pale fill.
- Dark appearance after click/Space/Enter: `data-theme="dark"`, `aria-checked="true"`, body `rgb(29, 29, 30)` / `rgb(251, 245, 239)`, thumb at left, white ring and transparent centre, sun hidden, moon visible.
- Persistence: stored dark survives reload; body dark and footer switch syncs on load. Stored light ignores OS dark. Invalid stored value falls back light.
- Denied storage (all `Storage` methods throwing `SecurityError`): page renders light, no uncaught errors, switch remains usable in-document; reload falls back light and the switch remains interactive.
- Reduced motion (`prefers-reduced-motion: reduce`): header/switch transition durations are all `0s`; switch toggles instantly and the header enters floating at the same threshold.
- Motion modes: `data-motion="quiet"` sets switch/header durations to 160ms and icon fade 120ms; `data-motion="off"` sets them to 0ms. Normal mode retains 300ms/220ms durations.

## Accessibility and progressive enhancement

- Skip link is the first tab stop, visible above the header on focus (`z-index: 30`), targets `#main`; Enter sets `#main` focus/hash.
- Current desktop tab order (verified on the production preview at 1440×900 in `checks-fixes.json`): skip link → wordmark → Product (`/#product`) → header Explore Lunes (`/#product`) → hero Explore Lunes (`/#product`) → footer wordmark → footer theme switch. Pending spans are not tabbable and the disabled secondary button is skipped. Pending items expose “(coming soon)” to assistive tech.
- Current mobile tab order (390×844): skip link → wordmark → menu toggle → hero Explore Lunes → footer wordmark → footer theme switch.
- The footer “Theme” label is decorative for pointer users (`aria-hidden="true"`); the switch itself contributes the accessible name “Dark theme” and its `aria-checked` state.
- Mobile menu (tested at 390×844 and across the width sweep): Enter opens; panel stays inside the viewport with no overflow; Escape closes and returns focus to the toggle when focus was inside the panel; link clicks / outside pointerdown / resize to desktop close it; `aria-expanded`/label sync correctly.
- No-JS behavior is preserved: `html` has no `js` class, the menu toggle and footer switch remain hidden, the footer “Theme” label is hidden by `html:not(.js)`, desktop nav and the `/#product` links remain available, and at mobile widths the panel is visible with working links.
- No off-origin runtime requests and no console errors/exceptions were recorded in the fix-round suite.
- Dev `/design-system` remains a dev-only route from the initial pass; the production preview build serves only `/` and returns 404 for `/design-system`. HTML does not mention the workbench.

## Captured evidence

Screenshots were captured from the production preview at 1× device scale. `capture-meta.json` records the scroll/theme/menu state for each file.

| File | Dimensions | State |
| --- | --- | --- |
| `desktop-light-initial.png` | 1440×900 | Light, scroll 0, borderless unboxed header |
| `desktop-light-floating.png` | 1440×900 | Light, scroll 160, borderless floating capsule |
| `desktop-dark-initial.png` | 1440×900 | Dark, scroll 0, borderless unboxed header |
| `desktop-dark-floating.png` | 1440×900 | Dark, scroll 160, borderless floating capsule |
| `mobile-light-initial.png` | 390×844 | Light, scroll 0, collapsed header |
| `mobile-dark-initial.png` | 390×844 | Dark, scroll 0, collapsed header |
| `mobile-menu-expanded.png` | 390×844 | Light, menu open |
| `full-page-hero.png` | 1440×1694 | Full-page light page including footer |
| `footer-light.png` / `footer-dark.png` | 1440×900 | Footer in light / dark at page bottom |
| `footer-light-close.png` / `footer-dark-close.png` | 1352×149 | Footer close-up |
| `toggle-light.png` / `toggle-dark.png` | 104×84 | Theme switch close-up in light / dark |
| `mobile-footer-light.png` / `mobile-footer-dark.png` | 390×844 | Mobile footer in light / dark |
| `mobile-toggle-light.png` / `mobile-toggle-dark.png` | 104×84 | Mobile switch close-up |

Short recording: `nav-theme-scroll-recording.mp4` — 1440×900 H.264, 30 fps, 228 output frames, 7.60s, 355,265 bytes. Captured via CDP `Page.startScreencast` (125 source frames) and encoded with local `ffmpeg`; shows light unboxed → light floating capsule → return → footer switch to dark → dark top → dark floating capsule → footer switch back to light. Frames were spot-checked after encoding.

## Server shutdown

The task-started preview server (pid 86081) was stopped with `pnpm exec astro preview stop` after all validation and captures. Final check: no listener remains on 127.0.0.1:4321, 4322 or 4323, and no task Chrome or Astro server processes remain (`servers-stopped.txt`).
