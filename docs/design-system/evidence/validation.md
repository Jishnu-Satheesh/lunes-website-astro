# Local validation · 15 December 2026

## Baseline

[Protected files](protected.sha256) contains the original hashes. The same hashes were verified after all source edits using sha256sum -c. Compare [original configuration](config-before.sha256) with [final configuration](config-after.sha256). The protected set includes tsconfig.json and pnpm-workspace.yaml. See the [full mapping and package policy](../README.md).

## Tooling

- PASS · pnpm check and pnpm build. Final command output follows.
- PARTIAL · pnpm add -D -E @astrojs/check@0.9.12 typescript@6.0.3 installed and pinned both packages. The original unresolved @parcel/watcher policy prevents a zero exit. The offline frozen verification below reproduced that issue with matching lockfile SHA-256 before and after. No build approval or policy edit.
- PASS · pnpm exec astro dev --background and pnpm exec astro preview --background --port 4322. Both status checks confirmed the task-owned processes. Curl checked both starter headings and both development noindex tags. The build inventory was compared to the public tree and index.html. All ten files accounted for. No additional workbench assets or routes.
- PASS · pnpm exec astro dev stop and pnpm exec astro preview stop. Status returned “No dev server is running.” and “No preview server is running.” No remaining listeners on 4321, 4322 or the Chrome debugging port 9227.

```text
$ astro check
13:52:44 [types] Generated 89ms
13:52:44 [check] Getting diagnostics for Astro files in /home/matrix/Documents/lunes-website...
Result (11 files): 
- 0 errors
- 0 warnings
- 0 hints

$ astro build
13:52:50 [types] Generated 103ms
13:52:50 [build] output: "static"
13:52:50 [build] mode: "static"
13:52:50 [build] directory: /home/matrix/Documents/lunes-website/dist/
13:52:50 [build] Collecting build info...
13:52:50 [build] ✓ Completed in 153ms.
13:52:50 [build] Building static entrypoints...
13:52:50 [vite] ✓ built in 277ms
13:52:50 [vite] ✓ built in 37ms
13:52:50 [build] Rearranging server assets...

 generating static routes 
13:52:51   ├─ /index.html (+19ms) 
13:52:51 ✓ Completed in 36ms.

13:52:51 [build] ✓ Completed in 429ms.
13:52:51 [build] 1 page(s) built in 589ms
13:52:51 [build] Complete!

$ pnpm install --offline --frozen-lockfile --ignore-scripts
✓ Lockfile passes supply-chain policies (verified 8m ago)
Error: ERR_PNPM_IGNORED_BUILDS

  × installing dependencies
  ╰─▶ Ignored build scripts: @parcel/watcher@2.6.0
  help: Run "pnpm approve-builds" to pick which dependencies should be allowed
LISTEN 0      511        127.0.0.1:4322       0.0.0.0:*    users:(("node-MainThread",pid=10357,fd=21))
LISTEN 0      511        127.0.0.1:4321       0.0.0.0:*    users:(("node-MainThread",pid=8731,fd=23)) 
http://127.0.0.1:4321/ 200
http://127.0.0.1:4321/design-system 200
http://127.0.0.1:4321/design-system/ 200
http://127.0.0.1:4322/ 200
http://127.0.0.1:4322/design-system 404
http://127.0.0.1:4322/design-system/ 404
dist/favicon.ico 655 bytes
dist/favicon.svg 749 bytes
dist/fonts/museomoderno-OFL.txt 4398 bytes
dist/fonts/museomoderno-latin-ext.woff2 24120 bytes
dist/fonts/museomoderno-latin.woff2 30700 bytes
dist/fonts/museomoderno-vietnamese.woff2 7816 bytes
dist/fonts/tasaorbiter-OFL.txt 4424 bytes
dist/fonts/tasaorbiter-latin-ext.woff2 14912 bytes
dist/fonts/tasaorbiter-latin.woff2 31324 bytes
dist/index.html 312 bytes
Static inventory matches exactly. Public files byte-identical. Starter contains no workbench marker, script or font request.
```

## Browser matrix

Chrome 159.0.8154.58 headless on Linux, driven locally via Node's built-in WebSocket and the Chrome DevTools Protocol. No browser packages added. [Raw results](checks.json) include 61 PASS assertions and one separate toolbar observation. Checks on the served workbench used a fresh local profile, cache disabled and dark OS preference. Tests used a fine pointer with hover and a separate touch emulation with hover absent.

| Area | Findings |
|---|---|
| PASS · Theme | Default light, both stored values after navigation, dark observed as body appeared, rejected invalid values, denied storage and both in-session changes. Confirmed color-scheme, current/action label, keyboard focus, scroll, document height, selected tabs and open details. |
| PASS · Layout | Both themes at 320, 390, 640, 641, 768, 1000, 1001, 1024, 1440 and 1920 CSS px. Also 720 × 450 at device scale 2 as the reflow equivalent of 1440 × 900 at 200% zoom. No browser zoom UI used. Each measured all six fluid lengths, container widths, columns, text ranges, control dimensions and overflow with disclosures expanded. No viewport overflow, clipped controls or heading/control wraps detected. Body specimens wrap normally. |
| PASS · Controls | Skip link, Tab, Enter, Space, Left/Right wrap, Home/End, independent selection and visible panel stops. Native disclosures, local busy/disabled/live state and recovery. Mouse hover and press used actual pointer events. The primary icon showed 12° rotation on hover and scale .98 with 1px vertical shift on press. |
| PASS · Fallbacks | With scripting disabled and dark stored, HTML remained light with five visible tab panels and no active script-only controls. Deleting only backdrop-filter feature-query blocks from the live CSSOM yielded solid #FDFBF8 and #292625 without blur in both glass samples. This simulates missing support. |
| PASS · Motion | Fine hover showed 4px lift and .15 glow. Quiet showed neither with .12s/.16s timing. Off and OS reduction yielded zero duration. Touch switched theme and tab with no lift/glow. |
| PASS · Fonts | Network requests, FontFaceSet.load/check and CSS.getPlatformFontsForNode with nonzero custom glyph counts at display 600/700 and UI 400/500/600. No off-origin HTTP requests observed. |
| PASS · Active contrast | [102 checks](contrast.md) met the supplied thresholds. Disabled labels, disabled fills and unused control-line on flare documented separately. No general conformance claim. |
| NOT TESTED | Physical devices, Safari, Firefox, assistive technology and field performance. |

The browser emitted no ordinary cold-load or interaction console warnings/errors. When the test made the localStorage getter throw SecurityError, Astro's development toolbar raised one exception in getSettings at entrypoint.js line 207. A separate getter stack trace isolated that caller. The Lunes bootstrap and controls handled the denial. Headless Chrome also emitted host desktop portal and GPU limit diagnostics on stderr.

## Transfers and screenshots

[Resource timing](transfer.json) rows contain path, transferSize, encodedBodySize and decodedBodySize in bytes. The document transferred 105,042 bytes including 17,698 bytes of inline CSS, 165 bytes of theme bootstrap and 357 bytes of Astro inline code. Vite also transferred 26,227 bytes for nine style modules and 12,938 bytes for four workbench and component script modules. All development script responses including Vite, toolbar, style modules and application modules totaled 1,840,281 bytes. Font requests transferred 62,624 bytes including HTTP overhead for 62,024 bytes of WOFF2. Figures are per document from Resource Timing. The protocol request log also includes repeated requests from a development reload. The static starter has no corresponding script or style bundle.

Full-document PNGs at [1440 light](light-1440.png), [1440 dark](dark-1440.png), [390 light](light-390.png) and [390 dark](dark-390.png) omit the 15px scrollbar and temporarily hide only Astro's developer toolbar for capture. [Light focus](focus-selected-light.png) and [dark focus](focus-selected-dark.png) show the selected tab with keyboard focus.
