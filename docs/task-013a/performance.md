# Actual hardware performance and payload

**PARTIAL: desktop Hero misses the sustained30 fps target; no backend or quality change was authorized.**

Hardware: Intel HD Graphics 620, Intel Core i3-7020U (4 logical CPUs), Linux 7.0.0-44/Ubuntu 24.04.5; headful Chrome 159.0.8154.107, ANGLE/Mesa/OpenGL4.6. Display1920×1080 at60Hz; desktop viewport1440×900 DPR1. Mobile390×844 DPR2/coarse is emulated. GL renderer: `ANGLE (Intel, Mesa Intel(R) HD Graphics 620 (KBL GT2), OpenGL 4.6)`. See environment.json/display.log/driver.log.

Matched launch flags: `--ignore-gpu-blocklist --use-gl=angle --use-angle=gl --enable-gpu`; default helper flags disable background timer/renderer/occlusion throttling, hide scrollbars and force sRGB. No CPU/GPU throttling override. Two-second warmup after initial navigation;30s principal samples and10s paused/offscreen/mobile;5s transition sample. Hidden10s uses another real foreground tab, with no FPS claim while hidden. Existing unrelated user processes remain, so this is an observed local desktop comparison, not an exclusive-host laboratory result.

Commands: `node docs/evidence/task-013a/performance.mjs` with `STAGE=baseline|final` and separate task-owned `CHROME_PROFILE`; optional repeated principal samples via `performance-repeat.mjs`. All page resources are from actual production preview at127.0.0.1:4173. Page FPS, material draws and JavaScript Canvas2D draw cost are distinct metrics. Draw cost excludes asynchronous raster/compositor work.

| Sample | Baseline/final seconds | Page FPS baseline → final | Final median/p95/max ms | >50ms baseline/final | Long tasks baseline/final | Final field Hz | Final draw mean/p95 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| hero-idle | 30.01 / 30.06 | 59.04 → 18.76 | 50.00 / 66.70 / 66.80 | 0 / 194 | 0 / 0 | 18.80 | 13.82 / 17.00 |
| hero-active-hop | 30.02 / 30.05 | 59.56 → 18.34 | 50.00 / 66.70 / 150.00 | 1 / 186 | 0 / 2 | 18.37 | 14.92 / 21.40 |
| cta-active | 30.02 / 30.03 | 56.90 → 35.80 | 33.30 / 50.00 / 66.80 | 3 / 21 | 0 / 0 | 28.61 | 6.81 / 10.60 |
| transitions | — / 5.03 | — → 42.94 | 16.70 / 33.50 / 116.60 | — / 5 | — / 0 | 20.28 | 6.27 / 8.70 |
| cta-paused | 10.00 / 10.01 | 60.09 → 60.02 | 16.70 / 16.80 / 16.80 | 0 / 0 | 0 / 0 | 0.00 | — / — |
| offscreen | 10.01 / 10.00 | 59.93 → 59.98 | 16.70 / 16.70 / 16.80 | 0 / 0 | 0 / 0 | 0.00 | — / — |
| mobile-coarse | 10.02 / 10.02 | 59.70 → 58.18 | 16.70 / 16.80 / 50.00 | 0 / 0 | 0 / 0 | 30.04 | 2.64 / 5.00 |

The original configured material target remains30 Hz. Under overload Hero cannot reach that cadence. The slow-frame recovery correction drops missed draw slots while preserving fractional scheduling time, preventing later catch-up bursts; it never changes ambient phase or shared clocks.

Earlier measured samples retained:

| Stage | Hero idle FPS | Hero active+hop FPS | CTA active FPS |
|---|---:|---:|---:|
| Before bounded caches | 14.06 | 12.84 | 22.46 |
| Cached renderer before draw-debt correction | 15.48 | 18.36 | 37.37 |
| Repeated cached principal samples | 18.92 | 18.69 | 33.56 |
| Final source | 18.76 | 18.34 | 35.80 |

Seven5s field-only/live-mascot batching/context trials and four5s paint-bin trials are in profile-results.json and profile-batching-results.json. Field-only trials had zero mascot canvases and also missed the target. Smaller path chunks, direct square painting and CPU-backed context did not recover the target; none of those diagnostic overrides shipped. Bounded phase sin/cos and row/column Gaussian caches shipped only after independent reference-path parity tests. No intensity, coverage, pitch, colour, width, buffer quality or configured draw-cadence reduction. No Task 011A timing repair or new GPU context/backend.

A worker/offscreen design or a separately approved GPU renderer is a possible future investigation; it was not implemented or assumed to pass. The evidence identifies dense field draw/paint work, without claiming a complete GPU-driver attribution.

Final hidden result: `{"before": {"hidden": true, "raf": 229, "hero": 65, "cta": 0, "at": 3110}, "after": {"hidden": true, "raf": 229, "hero": 65, "cta": 0, "at": 13119.39999999851}, "fieldDraws": {"hero": 0, "cta": 0}, "callbacks": 0, "note": "Actual background tab, no page rAF FPS claim while hidden."}`. Normal exercised runs report zero page exceptions/off-origin requests. Long tasks, layout shifts, app/probe callback counts, heap values and both fields’ backing dimensions are retained per sample; no CWV claim.

| Sample | Final layout shifts (count / sum) | Final app callbacks (excludes probe) | Final heap bytes |
|---|---:|---:|---:|
| hero-idle | 0 / 0.000000 | 1130 | 20671912 |
| hero-active-hop | 0 / 0.000000 | 1104 | 20028280 |
| cta-active | 0 / 0.000000 | 2152 | 22543423 |
| transitions | 0 / 0.000000 | 403 | 23918557 |
| cta-paused | 0 / 0.000000 | 0 | 24169781 |
| offscreen | 0 / 0.000000 | 601 | 24204061 |
| mobile-coarse | 0 / 0.000000 | 1623 | 17506166 |

## Observed homepage payload

Counts below are Resource Timing entries (excluding the navigation document/browser-internal requests). Decoded, encoded and transfer sizes are observed browser values; warm transfer can reflect cached bodies. Gzip estimates from built files are separate and are not presented as actual transport bytes.

| Run | Resource count | Decoded/raw bytes | Encoded body bytes | Transfer bytes | GLB entries |
|---|---:|---:|---:|---:|---:|
| Baseline cold | 25 | 3,055,948 | 1,845,530 | 1,853,030 | 1 |
| Baseline warm | 25 | 2,895,105 | 1,684,687 | 7,500 | 1 |
| Final cold | 25 | 2,986,034 | 1,780,217 | 1,787,717 | 1 |
| Final warm | 24 | 2,888,584 | 1,682,767 | 7,200 | 1 |

Final CDP full page-request counts, including navigation: `{"cold": 26, "warm": 25}`. Baseline full CDP request logging was not enabled; its comparable resource-entry counts are shown above. No off-origin page requests; GLB is requested at most once per eligible navigation, with cached warm transfer. The persistent runtime is reused across sections.

| New field chunk | Raw bytes | Gzip estimate bytes |
|---|---:|---:|
| `_astro/living-signal.BF0PbqQP.js` | 10267 | 4083 |

Built graph and runtime request checks prove new field code is homepage-only. Pricing source/canonical assets are hash-identical to baseline. Old shader signatures, Copper Eclipse grain/breath/controller, reference package, private evidence and debug controls are absent from public output. Both routes retain noindex.

Actual final backing sizes (ordered Hero then CTA when both exist):

```json
{
  "hero-idle": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 1440,
      "cssHeight": 1296
    }
  ],
  "hero-active-hop": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 1440,
      "cssHeight": 1296
    }
  ],
  "cta-active": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 1440,
      "cssHeight": 1296
    },
    {
      "width": 1120,
      "height": 615,
      "cssWidth": 1120,
      "cssHeight": 615
    }
  ],
  "transitions": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 1440,
      "cssHeight": 1296
    },
    {
      "width": 1120,
      "height": 615,
      "cssWidth": 1120,
      "cssHeight": 615
    }
  ],
  "cta-paused": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 1440,
      "cssHeight": 1296
    },
    {
      "width": 1120,
      "height": 615,
      "cssWidth": 1120,
      "cssHeight": 615
    }
  ],
  "offscreen": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 1440,
      "cssHeight": 1296
    },
    {
      "width": 1120,
      "height": 615,
      "cssWidth": 1120,
      "cssHeight": 615
    }
  ],
  "mobile-coarse": [
    {
      "width": 1178,
      "height": 1060,
      "cssWidth": 390,
      "cssHeight": 1296
    },
    {
      "width": 525,
      "height": 855,
      "cssWidth": 350,
      "cssHeight": 570
    }
  ]
}
```

At 1440px: Hero1178×1060=1,248,680 backing pixels; CTA1120×615=688,800. At 390px: active CTA525×855=448,875. Full retained-cell counts computed from actual surface geometry/reference envelope: Hero36,590 at 1440×1614 CSS; CTA14,080 at1120×615; mobile CTA5,510 at350×570. Inactive buffers may retain prior dimensions until visible, with zero offscreen draws. Maximum combined backing allocation for two fields is2,200,000 pixels, with one scheduler per eligible field and a30 Hz target; visibility never changes mascot ownership. Both fields can intersect only in unusually tall viewports; no additional unbounded queue/work is created.
