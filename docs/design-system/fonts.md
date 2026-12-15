# Local font provenance

Fetched 2026-12-15 from the [Google Fonts CSS2 service](https://fonts.googleapis.com/css2?family=MuseoModerno:wght@100..900&family=TASA+Orbiter:wght@400..800&display=swap). Normal variable faces only. All returned subsets are unmodified. Local filenames differ from the service paths. The embedded names are unchanged.

| File in public/fonts | Bytes | wght | Source |
|---|---:|---|---|
| museomoderno-vietnamese.woff2 | 7816 | 100–900 | [WOFF2](https://fonts.gstatic.com/s/museomoderno/v29/zrfi0HnU0_7wWdMrFcWqSEXlVAnrsAI.woff2) |
| museomoderno-latin-ext.woff2 | 24120 | 100–900 | [WOFF2](https://fonts.gstatic.com/s/museomoderno/v29/zrfi0HnU0_7wWdMrFcWqSEXlVQnrsAI.woff2) |
| museomoderno-latin.woff2 | 30700 | 100–900 | [WOFF2](https://fonts.gstatic.com/s/museomoderno/v29/zrfi0HnU0_7wWdMrFcWqSEXlWwnr.woff2) |
| tasaorbiter-latin-ext.woff2 | 14912 | 400–800 | [WOFF2](https://fonts.gstatic.com/s/tasaorbiter/v2/3XFtErw3860rsdSUVZx78hP2TNzZ5P0.woff2) |
| tasaorbiter-latin.woff2 | 31324 | 400–800 | [WOFF2](https://fonts.gstatic.com/s/tasaorbiter/v2/3XFtErw3860rsdSUVZx78hP2QtzZ.woff2) |

## Source records

The unmodified OFL 1.1 files are in public/fonts. Upstream source revisions below come from Google Fonts metadata. CDN build versions are in the binary links.

- **MuseoModerno** · [metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/museomoderno/METADATA.pb) · [license](https://raw.githubusercontent.com/google/fonts/main/ofl/museomoderno/OFL.txt) · [upstream source](https://github.com/googlefonts/MuseoModerno/tree/ad2f135bea4525cf6d1f14d488593c0fc6ef82db) at `ad2f135bea4525cf6d1f14d488593c0fc6ef82db`
- **TASA Orbiter** · [metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/tasaorbiter/METADATA.pb) · [license](https://raw.githubusercontent.com/google/fonts/main/ofl/tasaorbiter/OFL.txt) · [upstream source](https://github.com/googlefonts/TASA-Typeface-Collection/tree/659e7c4a05cfa1e22b4317303fcd40d5ff3587a2) at `659e7c4a05cfa1e22b4317303fcd40d5ff3587a2`

The TASA license header names the 2025 authors. The embedded notice and METADATA.pb give 2022–2025. Both forms are retained. See [binary notices, axes and actual character sets](evidence/font-metadata.txt) and [SHA-256](evidence/fonts.sha256). FreeType read each binary’s variation axis (tag 77676874 is wght) and name record. Fontconfig fc-scan provided hexadecimal Unicode ranges per file. Google’s routing ranges in _fonts.scss are broader than actual cmap coverage. Both Latin subsets include printable ASCII, curly single and double quotes, en and em dashes, ellipsis and the euro sign. Vietnamese is supplied only for MuseoModerno. Check glyphs before extending the language set.

## Loading and fallback

Use swap and subset routing. No preload on the starter or workbench. The starter has no font consumers and the workbench loads both Latin faces from CSS in its head. Reassess critical resources when a page design exists.

Only an installed Liberation Sans is adjusted, using measured outlines from FreeType at display 600 and UI 400. The x glyph heights are 510/1000 and 500/1000 respectively, versus 1082/2048 for local Liberation Sans Regular. Size adjustment is target divided by fallback x-height. Ascent and descent overrides use the target metrics divided by that adjustment. The target typographic ascents are 1145 and 940, descents 445 and 260, and line gaps zero in 1000 units. Arial and generic sans-serif remain unadjusted if this system fallback is absent. No extra font is shipped.

