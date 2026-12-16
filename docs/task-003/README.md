# Task 003 — Navigation and hero foundation

Private implementation notes for the LUNES navigation and hero foundation. This is the structural/visual translation of the founder-approved Hero Motion Lab 03.1 baseline onto the existing Astro 7.5.1 + Sass design system. It intentionally ships **no advanced motion runtime**: no WebGL, shader, canvas loop, cursor tracker, mascot artwork, or animation library is loaded.

## Fix round (post-review)

The founder review changed three details without altering the navigation, hero structure or motion contracts:

- The theme switch moved out of the header into a new basic `SiteFooter`, freeing the navbar actions area.
- The switch was restyled: light theme uses a white track, yellow sun and an orange-ring thumb on the right; dark theme uses a graphite track, white ring thumb on the left, white moon and no orange fill.
- The floating navbar and hero badge no longer use visible borders. Both rely on their surface and shadow for separation; the badge keeps its muted fill and gets a soft local shadow.

The header now contains only the wordmark, primary navigation, header CTA and mobile menu control. The footer contains the wordmark link, copyright and the theme control.

## Files

New:

- `src/lib/navigation/navigation.ts` — typed destination model, pending states, CTA definitions, scroll thresholds (`32` / `16`), desktop query (`min-width: 1001px`).
- `src/components/navigation/SiteHeader.astro` — wordmark, desktop navigation, header CTA, mobile menu and scroll/header state.
- `src/components/layout/SiteFooter.astro` — basic site footer with wordmark link, copyright and the theme switch.
- `src/components/sections/Hero.astro` — hero composition, blank product preview, mascot anchor and future motion mount points.

Modified:

- `src/layouts/BaseLayout.astro` — named `header` and `footer` slots, inline `html.js` + pre-style dark-theme bootstrap, skip-link stacking (`z-index: 30`).
- `src/pages/index.astro` — composes `BaseLayout` (`noindex`) with `SiteHeader`, `Hero` and `SiteFooter`.
- `src/components/ui/Container.astro` — backward-compatible HTML attribute passthrough so hero and footer containers can carry class/id/data attributes.
- `src/components/ui/ThemeToggle.astro` — accessible sliding theme switch with persistent explicit dark mode and the reviewed light/dark appearance.

No dependencies, package files, approved global tokens, `AGENTS.md`, or dev-only workbench files were changed. The four modified files above are the only entries in `docs/evidence/task-003/baseline.sha256` expected to differ; `SiteFooter.astro` is an additional new file.

## Navigation contract

Source of truth: `src/lib/navigation/navigation.ts`.

| Item | State | Rendered destination | Notes |
| --- | --- | --- | --- |
| Wordmark “Lunes.” | available | `/` | `HOME_HREF` |
| Product | available | `/#product` | Scrolls to the blank preview surface |
| How it works | pending | planned `/#workflow` | Inactive `<span>`, not a link |
| Pricing | pending | planned `/pricing` | Inactive `<span>`, not a link |
| FAQ | pending | planned `/#faq` | Inactive `<span>`, not a link |
| Explore Lunes (header, mobile panel, hero) | available | `/#product` | Temporary internal review target |
| See how it works (hero secondary CTA) | pending | planned `/#workflow` | Native `<button disabled>` |

Pending navigation items are rendered in both desktop and mobile navigation as:

```html
<span class="nav-link is-pending" aria-disabled="true" data-destination-state="pending">
  How it works<span class="sr-only"> (coming soon)</span>
</span>
```

They have no `href`, are not tabbable, and use the muted token on the canvas (7.13:1 light, 10.48:1 dark). The secondary hero CTA is a disabled native `<button>`; it is skipped by keyboard navigation and cannot navigate. Pending items and their labels are centralized so future sections/pages can be enabled by changing `navigation.ts` only.

### Header and scroll capsule

- A sticky `.site-header-slot` reserves the header height in flow (`80px`, `64px` at ≤640px), preventing layout shift when the inner header changes size.
- Initial state: transparent, unboxed, in-flow header (max-width 1200px, height 80px / 64px ≤640px).
- `data-scroll-enter="32"` / `data-scroll-exit="16"` implement hysteresis on native scroll:
  - enters floating state at `scrollY >= 32`;
  - stays floating until `scrollY <= 16`;
  - state is recalculated on load and `pageshow` (restored scroll positions included).
- Floating state: single morphing header becomes a centered 900px max-width capsule, height 64px (60px ≤640px), `translateY(10px / 8px)`, inline padding `16px` (10px ≤1000px), `--surface`-based glass background at `--nav-glass` (86% `--surface`) with `backdrop-filter: blur(var(--nav-blur))` (16px) and a soft shadow. The capsule is borderless (`border-color: transparent`) per founder review. When backdrop-filter is unsupported it falls back to solid `--surface`.
- Transition uses existing `--glass-speed` (300ms) and `--ease` (`cubic-bezier(.2, .8, .2, 1)`); `data-motion="quiet"` uses 160ms and `data-motion="off"` / reduced motion switch instantly.
- The header is a single element — no duplicated fixed/static nav — so focus order and state stay coherent.

### Responsive navigation and menu

- Desktop navigation is shown at `min-width: 1001px`; the header CTA shows there as well.
- At ≤1000px the desktop links and header CTA hide, and a 44px menu button appears. The mobile panel sits below the header (`top: calc(100% + 8px)`), contains the same ordered destinations and an Explore Lunes CTA.
- Menu behavior (progressive enhancement):
  - toggle exposes `aria-expanded`, `aria-controls="mobile-navigation"`, and switches its accessible name between “Open navigation” and “Close navigation”;
  - links inside the panel close the menu on click; navigation proceeds to `/#product`;
  - `Escape` closes the panel; if focus was inside the panel, focus returns to the toggle;
  - a pointerdown outside the header closes the open panel;
  - crossing the `(min-width: 1001px)` media query closes an open panel;
  - focus is not trapped; Tab can move naturally out of the panel;
  - switching theme does not close the panel.
- **No-JS behavior:** without the module script, `html.js` is absent, the menu toggle and theme switch stay `hidden`, the desktop nav remains available, and at ≤1000px the mobile panel is visible by default with working `Product` and `Explore Lunes` links (`/#product`), pending labels and the disabled secondary CTA. The footer's visible “Theme” label is also hidden while the switch is unavailable. No essential navigation depends on JavaScript.

## Hero structure and mount points

`Hero.astro` preserves the Lab 03.1 visual composition with existing tokens, typography and spacing scales. The static gradient background and `::before` overlay reproduce the warm light/dark atmosphere without any runtime rendering.

| Mount | Selector | Current contract |
| --- | --- | --- |
| Hero section | `#hero[data-hero]` | `position: relative; isolation: isolate; overflow: clip`; `aria-labelledby="hero-title"`; static radial gradient (`ellipse at 91% 1%`, flare → hero-mid → canvas) with a z-index `-1` overlay (`opacity: .87`) |
| Background | `#hero-background[data-hero-background]` | Empty, `aria-hidden="true"`, absolute inset 0, `z-index: -2`, `overflow: hidden`, `pointer-events: none`; reserved shader/canvas mount |
| Cursor | `#hero-cursor[data-hero-cursor]` | Empty, `aria-hidden="true"`, absolute inset 0, `z-index: 3`, `overflow: hidden`, `pointer-events: none`; reserved decorative follower mount |
| Mascot anchor | `#hero-mascot[data-hero-mascot]` | Empty, `aria-hidden="true"`, `pointer-events: none`, inside `.hero-preview`; 110px wide, aspect `155 / 134`, right 30px, `z-index: 2`; ≤640px 80px wide/right 12px |
| Product preview | `#product[data-hero-preview]` | Blank surface inside `.hero-preview`; `role="img"`, `aria-label="Blank reserved product preview"`, `aspect-ratio: 16/10` (4/3 ≤640px), 24px radius, `--surface`/`--border`/`--shadow`; empty by design; `scroll-margin-top: 96px` desktop / `80px` mobile |
| Hero copy | `.hero-copy` container | `reading` container (760px max) with `z-index: 1`; badge, two-line H1 (`Make them` / `look.`), supporting paragraph and CTAs |

Mascot vertical placement is `top: calc(16px - var(--hero-gap))` relative to `.hero-preview`, which equals the lab's `-80px` offset at desktop widths where `--hero-gap` reaches 96px, and keeps at least 16px clearance from the hero CTAs at intermediate widths; ≤640px it uses `-40px`. See “Deliberate deviations”.

Hero copy:

- Badge: `Brand DNA · AI Campaign Strategist`
- H1: `Make them` + line break + `look.` with `.` in `--brand`
- Lead: `An agentic AI marketing platform designed to understand your brand and turn marketing ideas into action.`
- Primary CTA: `Explore Lunes` → `/#product`
- Secondary CTA: `See how it works` (disabled)

No pricing page, FAQ section, workflow section, or product illustration exists yet; the preview is intentionally a blank reserved frame.

## Theme contract

- Default theme is **light** (`<html data-theme="light">`), independent of OS `prefers-color-scheme`. Dark theme is explicit and opt-in via the switch.
- Persistence key: `localStorage['lunes-theme']` with only `'dark'` enabling dark. Absent, `'light'`, or invalid values stay light; storage errors (denied/quota/private restrictions) are caught so the page still renders and the switch remains usable for the current document.
- Flash prevention: an inline head script runs before the stylesheet link, adds `html.js`, and applies `data-theme="dark"` when stored dark is present. Verified by pausing the CSS response: theme was already `dark` before CSS applied.
- The switch lives in `SiteFooter` (`ThemeToggle.astro`), next to a visible “Theme” label, not in the header.
- Switch (`ThemeToggle.astro`): native `<button role="switch" aria-checked="false" aria-label="Dark theme">`, `hidden` in static markup until script sync reveals it. 64×44px hit area; 62×34px track; 26px thumb; 28px travel; 300ms track/thumb and 220ms icon fades using local variables.
- Light state: white (`#FFFFFF`) track, yellow sun (`#F2B33D`), moon hidden, orange (`--brand`) 3px ring thumb on the right with a pale yellow fill and a soft shadow.
- Dark state: graphite track derived from `--ink`/`--canvas` with a low-contrast outline, white (`--on-dark`) 3px ring thumb on the left, transparent thumb centre, sun hidden, moon visible.
- Keyboard Space/Enter activate it; the theme change is applied in the same paint while the switch itself animates.
- Reduced motion: switch/header transitions become 0ms; state changes and persistence still work. `data-motion="quiet"` uses 160ms/120ms and `data-motion="off"` / `prefers-reduced-motion: reduce` use 0ms.

## Forward motion contracts (not implemented in Task 003)

These constraints are reserved for a later approved motion task. They document where future work attaches; no motion runtime or listeners exist today.

- **Background concept:** Molten Horizon remains the founder-selected baseline, mounted inside `#hero-background[data-hero-background]`. The existing static CSS gradient is the fallback. Alternate lab concepts and lab tuning controls are not production features.
- **Tuning baseline:** localized Gravity Bloom disturbances use **strength 0.4** (40% response); ambient flow runs at **0.25×** speed. Keep these tunable centrally, not scattered through components.
- **Independent clocks:** background ambient time, localized pointer disturbance decay, and UI transition timelines (header 300ms `--ease`, theme 300ms/220ms) must remain independent. Theme switches, menu open/close, and header capsule morphs must not reset, stretch, or couple the background clock.
- **Native pointer:** the native cursor must remain visible and functional. Only decorative visuals may render inside `#hero-cursor[data-hero-cursor]` with `pointer-events: none`; pointer tracking must be scoped to fine pointers within the hero, must not block links/buttons/selection/touch scrolling, and must not attach globally.
- **Visibility and suspension:** cancel or pause the rAF loop when the hero is offscreen (`IntersectionObserver`), when `document.hidden`, when the mount is zero-sized, when `data-motion="off"`, or when `prefers-reduced-motion: reduce`. Clamp/reset delta time on resume; handle WebGL context loss by returning to the static background instead of leaving a blank area. The Mount `#hero-background` already exposes geometry to measure; the hero uses `overflow: clip` so effects cannot create horizontal scroll.
- **Reduced-motion fallback:** with `prefers-reduced-motion: reduce` or `data-motion="off"`, render the static gradient only: no ambient animation, no pointer follower, no mascot idle motion. Navigation, theme switching, menus, anchors and CTAs continue to work. Motion mode via `data-motion="quiet"` may shorten/simplify, not remove access to content.
- **Mascot landing and interaction:** future mascot artwork/rig renders inside `#hero-mascot[data-hero-mascot]` without changing hero layout or CTA hit areas. Expose local landing (entry/arrival) and interaction (click/tap/keyboard activation) events for the rig to react to, rather than coupling to header/nav scripts. The mount is decorative today (`aria-hidden="true"`, `pointer-events: none`); once the mascot becomes interactive, wrap it in a real keyboard-focusable control with an accessible name, ≥44px target, visible focus and reduced-motion behavior, and ensure it never intercepts the CTAs beneath it.
- **Product preview:** keep `#product[data-hero-preview]` blank until approved product UI exists. Any future content mounts inside it and must preserve the `/#product` hash target, scroll-margin (96px / 80px), aspect-ratio behavior and accessible semantics; if interactive content is added, replace the current `role="img"`/label with appropriate heading/structure.

## Deliberate deviations and implementation decisions

1. **Header glass uses `--surface`** (`color-mix(in srgb, var(--surface) calc(var(--nav-glass) * 100%), transparent)`) to align with the Task 002 Card/glass shell contract, rather than the lab's hard-coded `--canvas` mix. Lab geometry, 86% opacity and 16px blur are retained via approved tokens.
2. **Mascot offset:** desktop uses `calc(16px - var(--hero-gap))` rather than a fixed `top: -80px`; it matches the lab at 1440px (`-80px`) but avoids overlapping the hero CTAs at 768–1001px. At ≤640px it sits at `-40px` (lab `-60px`) to clear the wrapped CTA row at 320px. Widths, right offsets, aspect ratio and empty decorative contract match the lab.
3. **Theme switch tokenization, placement and progressive enhancement:** geometry/travel matches the lab, while track/thumb colors follow the founder-reviewed light/dark appearance. The control lives in the footer, keeps its local 300ms/220ms transitions independent of the global `data-switching` speed suppression, and is `hidden` until script sync so no inactive switch or orphan “Theme” label appears without JS.
4. **Single sticky header slot** reserves flow height instead of a separate fixed duplicate; this prevents layout shift while allowing the same DOM node to morph into the floating capsule.
5. **Container attribute passthrough** was added backward-compatibly so Hero can reuse `reading`/`product` containers with semantic attributes; existing Container callers are unaffected.
6. **No-JS mobile menu** uses `html.js` to opt into enhanced hide/show behavior; the panel is visible by default in the static page and CSS hides it only when JavaScript is present and it has not been opened.
7. **Dev-only workbench:** `/design-system` is untouched and still works in `astro dev`; it is not emitted by `astro build` (the production preview returns 404 for `/design-system`). The production static build contains only `/`.

## Evidence

Validation evidence lives under `docs/evidence/task-003/`:

- `baseline.sha256` / `protected-check.txt` — protected-file hash baseline; all protected files OK, only the four intended source modifications differ.
- `validation.md` — commands, matrix, behavior and accessibility results.
- `checks-fixes.json` — 31-check fix-round suite (theme switch placement/appearance, footer layout, borderless header/badge, both-theme width sweep, keyboard, persistence, reduced motion, denied storage, no-JS and network checks).
- `checks-desktop-dev.json`, `checks-desktop-preview.json`, `checks-extras.json`, `checks-matrix.json`, `checks-tab-order.json` — initial-pass structured check outputs (retained as historical evidence).
- Screenshots: `desktop-light-initial.png`, `desktop-light-floating.png`, `desktop-dark-initial.png`, `desktop-dark-floating.png`, `mobile-light-initial.png`, `mobile-dark-initial.png`, `mobile-menu-expanded.png`, `full-page-hero.png`, plus fix-round footer/toggle close-ups (`footer-light.png`, `footer-dark.png`, `footer-light-close.png`, `footer-dark-close.png`, `toggle-light.png`, `toggle-dark.png`, `mobile-footer-light.png`, `mobile-footer-dark.png`, `mobile-toggle-light.png`, `mobile-toggle-dark.png`).
- `nav-theme-scroll-recording.mp4` — short CDP screencast of nav morph and footer theme switch in both themes.
- `capture-meta.json` — screenshot states and recording probe.
- `pnpm-check.txt`, `pnpm-build.txt`, `servers-stopped.txt` — command logs and server shutdown confirmation.
