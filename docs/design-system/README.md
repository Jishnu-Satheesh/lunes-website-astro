# Task 002 · Foundation

## Plan and ownership

1. Record the starter hashes, inspect package policy, Astro types, the lab cascade and the handoff.
2. Verify the official font binaries under public/fonts. Put shared CSS and Sass helpers in src/styles.
3. Give src/layouts/BaseLayout.astro document and early theme ownership. Keep controls in src/components/ui.
4. Inject src/dev/DesignSystem.astro only in development via astro.config.mjs.
5. Add only the compatible checker and TypeScript to the manifest and lock. Verify real served pages in Chrome and record private evidence here.

The baseline is [unified-lab-01](../handoff/task-002/lunes-unified-design-tokens-proposed.json). Task 002 supersedes its historical status and preference notes. Keep the handoff immutable.

## Contract

Import BaseLayout once per document. It owns the single global SCSS import, skip link and main landmark. Pass a title and optional lang, description and noindex. Light HTML is the fallback. The synchronous head script recognizes only the explicit saved dark value. ThemeToggle reads the document state and writes explicit selections to `lunes-theme`. Denied storage leaves the document interactive. The switching flag suppresses transitions while foreground and background change together. No client framework or preference service is involved.

- Container sizes reading, main, wide and product reference reading, max, wide and preview, respectively. Put full-bleed backgrounds outside the container.
- Give Button an href for a link or omit it for a button. Buttons default to type button. Use a descriptive aria-label with the icon variant. Primary actions include a decorative directional SVG. The arrow takes the press transform so text stays still.
- Card is static unless given a link destination. Only tactile links lift their background and show localized light on expressive fine hover. Keep link content free of nested controls. Quiet is for reading. The glass and shell samples use the CTA and navbar material contracts. Check each new backdrop for contrast.
- Give each Tabs instance a unique id, an accessible label and distinct keys matching its named slots. Native buttons activate on Enter and Space. Horizontal arrows wrap and activate, Home and End jump to the limits. Without scripts, the panels remain visible with labels. Accordion uses native details and summary.
- The workbench reads baseline data only for labels and sample enumeration. CSS paints the swatches from actual roles. The Astro integration injects the page for the dev command only. Run `pnpm exec astro dev --background`, visit http://127.0.0.1:4321/design-system and use `pnpm exec astro dev stop` when done. Use `pnpm exec astro dev status` to check the assigned URL.

## Token map

The JSON remains the single approval record. Match its case-sensitive keys against src/styles/base/_tokens.scss. Do not copy its values into specimen styles. Recheck the compiled endpoints and both root palettes when updating.

| JSON fields | CSS mapping |
|---|---|
| themes.light and themes.dark, all 16 roles each | Same key prefixed with `--`. Root is light, data-theme overrides the palette and color-scheme. |
| fixedAtmosphere, all seven keys | Same prefix. data-atmosphere shift and dark rebind the dark palette including action, hover, on-action and focus. They then use their respective fixed foreground, muted and background roles. |
| fonts.display, fonts.ui | --display and --ui with measured local fallback. See [font records](fonts.md). |
| hero-font, hero-mobile, section-font, body-size | Same prefix with CSS px divided by 16 for rem. Lab clamps, body breakpoint and line heights are in _typography.scss. |
| display-track, display-weight | Same prefix in em and unitless weight. Interface weights are 400, 500 and 600. |
| reading, max, wide, preview | Same prefix in px. Width is the lesser of this limit and available width less two gutters. |
| gutter, gap, section, hero, hero-gap, card-pad and all six mobile- counterparts | Each desktop key names one custom property. Sass fluid() turns the two px endpoints into a clamp over 390–1440 CSS px. Slope is 100 × (desktop − mobile) / 1050. Intercept is mobile − 3.9 × slope. |
| radius, frame-radius, lift, glass-radius, glass-frame-radius, nav-blur, glass-blur | Same prefix in px. |
| spot, shadow-opacity, nav-glass, glass-cta | Same prefix with JSON percentages divided by 100. |
| speed, glass-speed | Same prefix in ms. Quiet overrides to 120/160, off and reduced motion to zero. These overrides suppress lift and glow. |
| shared.buttonRadius, easing, fluidRange, motionMode, spacingScale | --button-radius in px, --ease, fluid() bounds, expressive default, --space-N in px for every step. |
| version, status, theme, license, palette, layout, materials, notes | Descriptive metadata and contracts. No runtime CSS payload for notes. |

Additional semantic roles follow the final lab cascade for the fixed arrow disc, fixed dark secondary hover and shadow geometry. The tab selection is the active button's fill, so it remains aligned after wrapping or resizing. Guide columns are 4 through 640px, 8 through 1000px and 12 above. The radial and bridge samples belong to the workbench. The bridge carries no text. The light control-line over the flare endpoint is below 3:1. Keep controls on tested surfaces and seek review before placing an essential border directly over that stop.

## Baseline and tools

The initial project had one Astro page, two favicons, a root README and AGENTS.md, .gitignore, .vscode settings, no workspace .zed directory and no .git directory. No server was running for this project. The strict Astro preset and its base, Vite 8.4.2, Sass Embedded 1.109.0, Astro 7.5.1, Node 26.13.0 and pnpm 12.18.0 were retained. The installed integration types accept a URL entrypoint and distinguish dev from sync, build and preview. The installed CLI rejects TypeScript major 7 or above. The checker 0.9.12 peer range is ^5.0.0 || ^6.0.0. Both new dev tools are exact pins.

Only astro.config.mjs, package.json and pnpm-lock.yaml changed among pre-existing source and configuration files. Generated caches under .astro, dependencies in node_modules and static output in dist are local tooling output. The initial pnpm add wrote both entries and linked the tools but exited with ERR_PNPM_IGNORED_BUILDS for the existing @parcel/watcher 2.6.0. No approval was granted or workspace policy edited.

See [validation](evidence/validation.md), [browser checks](evidence/checks.json), [network measurements](evidence/transfer.json) and [contrast measurements](evidence/contrast.md).
