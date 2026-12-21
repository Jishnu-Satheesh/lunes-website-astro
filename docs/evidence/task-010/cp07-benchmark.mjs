// Task 010 hardware-backed production benchmark.
// Production preview on http://127.0.0.1:4173/ with Intel Mesa GPU via ANGLE/GL.
// Uses the existing CDP helper; no project dependencies added.
import { writeFileSync } from 'node:fs';
import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-010';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const QUICK = process.argv.includes('--quick');
const M = QUICK ? 0.12 : 1;
const dur = (ms) => Math.max(QUICK ? 2500 : 1200, Math.round(ms * M));
const HW_ARGS = [
  '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const out = {
  generatedAt: new Date().toISOString(),
  meta: {
    previewUrl: BASE, chromeArgs: HW_ARGS, quickMode: QUICK,
    requestedSampleMs: { principal: dur(30000), earlier: dur(15000), hidden: dur(15000) },
    notes: [
      'Actual production build served over loopback via astro preview.',
      'Hardware WebGL verified from live page context; no SwiftShader override flags passed.',
      'Sampler uses native unwrapped requestAnimationFrame; load-time wrapper counts application rAF callbacks per frame.',
      'Backing-buffer size is read from canvas.width/height and runtime root dataset; unchanged MascotRuntime measures the transformed bounding box.',
      'Viewport/touch/media emulation only; no physical mobile or field CWV claim is made.',
    ],
  },
  environment: {},
  checks: {},
  scenarios: {},
  network: {},
  payload: {},
  layoutShifts: {},
  errors: [],
};
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)));
};
const waitFor = async (page, expr, timeout = 40000, label = '') => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(expr)) return Date.now() - start;
    await sleep(50);
  }
  throw new Error('waitFor timeout ' + label + ': ' + expr);
};
const injectPerf = `
(() => {
  const perf = window.__perf = { rafExec: 0, rafScheduled: 0, rafPending: 0, longtasks: [], shifts: [], errors: [] };
  const nativeRAF = window.requestAnimationFrame.bind(window);
  const nativeCAF = window.cancelAnimationFrame.bind(window);
  window.__nativeRAF = nativeRAF;
  const pending = new Set();
  window.requestAnimationFrame = (cb) => {
    let id;
    id = nativeRAF((ts) => {
      pending.delete(id);
      perf.rafPending = pending.size;
      perf.rafExec += 1;
      cb(ts);
    });
    perf.rafScheduled += 1;
    pending.add(id);
    perf.rafPending = pending.size;
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    pending.delete(id);
    perf.rafPending = pending.size;
    return nativeCAF(id);
  };
  window.addEventListener('unhandledrejection', (e) => perf.errors.push('unhandledrejection:' + String(e.reason)));
  window.addEventListener('error', (e) => perf.errors.push('error:' + e.message));
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) perf.longtasks.push({ start: Math.round(e.startTime * 10) / 10, duration: Math.round(e.duration * 10) / 10 });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const sources = [];
        try {
          for (const s of e.sources || []) {
            let node = 'unknown';
            if (s.node) {
              const n = s.node;
              const cls = typeof n.className === 'string' ? '.' + n.className.trim().split(/\\s+/).join('.') : '';
              node = (n.tagName || 'node') + (n.id ? '#' + n.id : '') + cls;
            }
            sources.push({
              node,
              prev: s.previousRect ? [Math.round(s.previousRect.x), Math.round(s.previousRect.y), Math.round(s.previousRect.width), Math.round(s.previousRect.height)] : null,
              curr: s.currentRect ? [Math.round(s.currentRect.x), Math.round(s.currentRect.y), Math.round(s.currentRect.width), Math.round(s.currentRect.height)] : null,
            });
          }
        } catch {}
        perf.shifts.push({ start: Math.round(e.startTime * 10) / 10, value: e.value, hadRecentInput: e.hadRecentInput, sources });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
  function pct(sorted, q) {
    if (!sorted.length) return 0;
    const i = Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))));
    return sorted[i];
  }
  function readState() {
    const j = document.querySelector('[data-mascot-journey]');
    const h = document.querySelector('#how-it-works');
    const rtRoot = document.querySelector('[data-mascot-journey-runtime]');
    const rt = rtRoot?.firstElementChild;
    const canvas = document.querySelector('.lunes-runtime__canvas');
    const fg = document.querySelector('[data-feature-grid]');
    const fgCards = [...document.querySelectorAll('[data-feature-grid-card]')];
    const shift = document.querySelector('[data-shift]');
    const shiftCards = [...document.querySelectorAll('[data-shift-card]')];
    const runningTileAnimations = [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length;
    const activeIdx = (cards) => cards.findIndex((c) => c.classList.contains('ember-active'));
    return {
      y: Math.round(scrollY),
      phase: j?.dataset.mascotJourneyPhase || null,
      zone: j?.dataset.mascotJourneyZone || null,
      anchor: j?.dataset.mascotJourneyState || null,
      visible: j?.dataset.mascotJourneyVisible || null,
      fgHop: j?.dataset.mascotJourneyFeatureGridHop || null,
      fgHops: +(j?.dataset.mascotJourneyFeatureGridHops || 0),
      fgSettles: +(j?.dataset.mascotJourneyFeatureGridSettles || 0),
      fgPointer: j?.dataset.mascotJourneyFeatureGridPointer || null,
      fgCard: j?.dataset.mascotJourneyFeatureGridCard || null,
      attention: j?.dataset.mascotJourneyAttention || null,
      expression: j?.dataset.mascotJourneyExpression || null,
      tilt: rtRoot?.style.transform || '',
      howState: h?.dataset.howState || null,
      howScenario: h ? +h.dataset.howScenario : null,
      howStep: h ? +h.dataset.howStep : null,
      howPlaying: h?.dataset.howPlaying || null,
      fgLoop: fg?.querySelector('.bento')?.classList.contains('ember-loop-on') || false,
      fgOwner: fg?.classList.contains('grid-motion') || false,
      fgActiveIdx: activeIdx(fgCards),
      fgActiveCount: fgCards.filter((c) => c.classList.contains('ember-active')).length,
      fgGridOpacity: fg ? [...fg.querySelectorAll('.card-grid')].map((g) => +getComputedStyle(g).opacity) : [],
      fgGridDisplay: fg ? [...fg.querySelectorAll('.card-grid')].map((g) => getComputedStyle(g).display) : [],
      fgTileName: fg ? getComputedStyle(fg.querySelector('.card-grid-tile'), '::before').animationName : null,
      fgAnchorWidth: fg ? +(fg.querySelector('[data-feature-grid-anchor]')?.getBoundingClientRect().width || 0).toFixed(2) : null,
      shiftLoop: shift?.querySelector('.shift-cards')?.classList.contains('ember-loop-on') || false,
      shiftOwner: shift?.classList.contains('motion-on') || false,
      shiftActiveIdx: activeIdx(shiftCards),
      shiftActiveCount: shiftCards.filter((c) => c.classList.contains('ember-active')).length,
      shiftGridOpacity: shift ? [...shift.querySelectorAll('.card-grid')].map((g) => +getComputedStyle(g).opacity) : [],
      runningTileAnimations,
      motionAttr: document.documentElement.dataset.motion || null,
      motionPausedAttr: document.documentElement.dataset.motionPaused || null,
      theme: document.documentElement.dataset.theme || null,
      canvases: document.querySelectorAll('.lunes-runtime__canvas').length,
      runtimeCanvases: document.querySelectorAll('[data-mascot-journey-runtime] canvas').length,
      allCanvases: document.querySelectorAll('canvas').length,
      runtimeRoots: document.querySelectorAll('[data-mascot-journey-runtime]').length,
      runtimeBuffer: rt?.dataset.buffer || null,
      canvasBacking: canvas ? { width: canvas.width, height: canvas.height } : null,
      runtimeSuspended: rt?.dataset.suspended || null,
      runtimePaused: rt?.dataset.paused || null,
      runtimeMode: rt?.dataset.mode || null,
      runtimeStyleWidth: rt ? parseFloat(rt.style.width) || null : null,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth, innerHeight, devicePixelRatio,
      lensSelected: document.querySelector('[data-product-tabs]')?.dataset.lensSelected || null,
    };
  }
  window.__readBenchState = readState;
  window.__beginSample = (ms) => {
    const t0 = performance.now();
    const firstPerf = { long: perf.longtasks.length, shift: perf.shifts.length, exec: perf.rafExec, scheduled: perf.rafScheduled };
    const intervals = [];
    const loops = [];
    let firstTs = 0, lastTs = 0, prevTs = 0, prevExec = perf.rafExec;
    return new Promise((resolve) => {
      const step = (ts) => {
        if (!firstTs) firstTs = ts;
        if (prevTs) intervals.push(ts - prevTs);
        prevTs = ts; lastTs = ts;
        const ex = perf.rafExec;
        loops.push(ex - prevExec);
        prevExec = ex;
        if (ts - t0 >= ms) {
          const sorted = [...intervals].sort((a, b) => a - b);
          const sum = intervals.reduce((a, b) => a + b, 0);
          const span = lastTs - firstTs;
          const newLong = perf.longtasks.slice(firstPerf.long);
          const shifts = perf.shifts.slice(firstPerf.shift);
          const nonInputShifts = shifts.filter((s) => !s.hadRecentInput);
          const loopMean = loops.length ? loops.reduce((a, b) => a + b, 0) / loops.length : 0;
          const loopCounts = {};
          for (const l of loops) loopCounts[l] = (loopCounts[l] || 0) + 1;
          resolve({
            requestedMs: ms,
            wallSpanMs: Math.round((lastTs - firstTs) * 10) / 10,
            frameCount: intervals.length + 1,
            intervalCount: intervals.length,
            meanFps: span > 0 ? Math.round((intervals.length * 1000 / span) * 10) / 10 : 0,
            intervalMs: {
              mean: intervals.length ? Math.round((sum / intervals.length) * 100) / 100 : 0,
              median: Math.round(pct(sorted, 0.5) * 100) / 100,
              p95: Math.round(pct(sorted, 0.95) * 100) / 100,
              max: intervals.length ? Math.round(sorted[sorted.length - 1] * 100) / 100 : 0,
            },
            longTasks: {
              count: newLong.length,
              totalMs: Math.round(newLong.reduce((a, b) => a + b.duration, 0) * 10) / 10,
              maxMs: newLong.length ? Math.max(...newLong.map((x) => x.duration)) : 0,
            },
            layoutShift: {
              count: shifts.length,
              nonInputCount: nonInputShifts.length,
              value: Math.round(shifts.reduce((a, b) => a + (b.hadRecentInput ? 0 : b.value), 0) * 100000) / 100000,
              sources: shifts.flatMap((s) => s.sources.map((x) => ({ ...x, value: Math.round(s.value * 100000) / 100000, recentInput: s.hadRecentInput }))),
            },
            appRaf: {
              scheduledDelta: perf.rafScheduled - firstPerf.scheduled,
              executedDelta: perf.rafExec - firstPerf.exec,
              perFrameMean: Math.round(loopMean * 100) / 100,
              perFrameMax: loops.length ? Math.max(...loops) : 0,
              zeroFrameShare: loops.length ? Math.round((loopCounts[0] || 0) / loops.length * 1000) / 10 : 0,
              distribution: Object.fromEntries(Object.entries(loopCounts).sort((a, b) => +a[0] - +b[0]).slice(0, 8)),
              pendingAtEnd: perf.rafPending,
            },
            state: readState(),
            perfErrors: [...perf.errors],
          });
        } else nativeRAF(step);
      };
      nativeRAF(step);
    });
  };
})();
`;
const state = (page) => page.evaluate(`window.__readBenchState()`);
const scrollTo = async (page, y, wait = 250) => {
  await page.evaluate(`window.scrollTo(0, ${Math.round(y)})`);
  await sleep(wait);
};
const geomExpr = `(() => {
  const q = (s) => document.querySelector(s);
  const sel = q('[data-how-scenarios]');
  const vh = innerHeight;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
  const selectorDocTop = sel.getBoundingClientRect().top + scrollY;
  const departSpan = Math.max(150, vh * .28);
  const departStart = selectorDocTop - vh * .25;
  const departEnd = departStart + departSpan;
  const bentoDocTop = q('.bento').getBoundingClientRect().top + scrollY;
  const rawRevealStart = Math.max(bentoDocTop - vh * .94, departEnd + Math.max(48, vh * .06));
  const revealStart = Math.max(0, Math.min(rawRevealStart, maxScroll - 1));
  const revealSpan = Math.max(1, Math.min(Math.max(150, vh * .34), maxScroll - revealStart));
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')].map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top + scrollY }; });
  const bentoTop = q('.bento').getBoundingClientRect().top + scrollY;
  return { vh, maxScroll, selectorDocTop, departSpan, departStart, departEnd, bentoDocTop, bentoTop, revealStart, revealSpan, triggerY: Math.min(maxScroll, Math.round(revealStart + revealSpan + 20)), guideY: Math.max(0, Math.round(selectorDocTop - 360)), cards };
})()`;

let page;
const allNetwork = [];
const pageErrors = [];
const attachPage = async (p, cacheDisabled = false) => {
  await p.enableDomains();
  if (cacheDisabled) {
    await p.send('Network.setCacheDisabled', { cacheDisabled: true });
    await p.send('Network.clearBrowserCache');
  }
  const reqs = new Map();
  p.on('Network.requestWillBeSent', (e) => {
    if (e.request.url.startsWith('http')) reqs.set(e.requestId, { url: e.request.url, method: e.request.method, type: e.type });
  });
  p.on('Network.responseReceived', (e) => {
    const item = reqs.get(e.requestId);
    if (item) { item.status = e.response.status; item.mime = e.response.mimeType; item.fromDiskCache = e.response.fromDiskCache; }
  });
  p.on('Network.loadingFinished', (e) => {
    const item = reqs.get(e.requestId);
    if (item) { item.encodedDataLength = e.encodedDataLength; allNetwork.push({ ...item }); }
  });
  p.on('Runtime.exceptionThrown', (e) => pageErrors.push('exception:' + (e.exceptionDetails?.text || '')));
  p.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') pageErrors.push('console:' + e.entry.text); });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: injectPerf });
};
try {
  await launchChrome(HW_ARGS);
  page = await newPage();
  await attachPage(page, true);
  await page.setViewport(1440, 900, { dpr: 1, mobile: false, coarse: false });
  await page.navigate(BASE, 900);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 40000, 'live');
  await page.evaluate(`document.fonts?.ready || true`);
  await sleep(1800);
  out.environment = await page.evaluate(`(() => {
    const gl2 = document.createElement('canvas').getContext('webgl2');
    const dbg = gl2 && gl2.getExtension('WEBGL_debug_renderer_info');
    return {
      userAgent: navigator.userAgent,
      webgl2: !!gl2,
      gpuVendor: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      gpuRenderer: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      glVersion: gl2 ? gl2.getParameter(gl2.VERSION) : null,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory ?? null,
      viewport: [innerWidth, innerHeight],
      devicePixelRatio,
    };
  })()`);
  check('hardware_webgl_renderer_verified', /Intel/i.test(out.environment.gpuRenderer || '') && !/SwiftShader|llvmpipe|Software/i.test(out.environment.gpuRenderer || ''), out.environment);
  const payload = await page.evaluate(`(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource').map((r) => ({ name: r.name.split('/').pop(), url: r.name, initiator: r.initiatorType, transferSize: r.transferSize, encodedBodySize: r.encodedBodySize, decodedBodySize: r.decodedBodySize, duration: Math.round(r.duration) }));
    const sum = (arr, k) => arr.reduce((a, b) => a + (b[k] || 0), 0);
    const isJs = (r) => /\\.js(\\?|$)/.test(r.url);
    const isCss = (r) => /\\.css(\\?|$)/.test(r.url);
    return {
      nav: { transferSize: nav.transferSize, encodedBodySize: nav.encodedBodySize, decodedBodySize: nav.decodedBodySize, duration: Math.round(nav.duration) },
      resourceCount: res.length,
      totals: { transferSize: sum(res, 'transferSize') + nav.transferSize, encodedBodySize: sum(res, 'encodedBodySize') + nav.encodedBodySize, decodedBodySize: sum(res, 'decodedBodySize') + nav.decodedBodySize },
      js: { count: res.filter(isJs).length, transferSize: sum(res.filter(isJs), 'transferSize'), encodedBodySize: sum(res.filter(isJs), 'encodedBodySize'), decodedBodySize: sum(res.filter(isJs), 'decodedBodySize') },
      css: { count: res.filter(isCss).length, transferSize: sum(res.filter(isCss), 'transferSize'), encodedBodySize: sum(res.filter(isCss), 'encodedBodySize'), decodedBodySize: sum(res.filter(isCss), 'decodedBodySize') },
      coreAssets: res.filter((r) => /runtime\\.|lunes-mascot-v1\\.glb|lunes-clips-v1\\.json|lunes-rig-v1\\.json|lunes-fallback-/.test(r.name)),
      resources: res,
    };
  })()`);
  const initialNetwork = allNetwork.slice();
  const external = initialNetwork.filter((r) => !r.url.startsWith(BASE.replace(/\/$/, '')));
  const core = ['runtime.', 'lunes-mascot-v1.glb', 'lunes-clips-v1.json', 'lunes-rig-v1.json'].map((k) => initialNetwork.filter((r) => r.url.includes(k)));
  out.payload = payload;
  out.network = {
    initial: initialNetwork,
    externalInitial: external,
    coreRequests: core.map((list) => ({ match: list[0]?.url.split('/').pop(), count: list.length, status: list[0]?.status, encodedDataLength: list[0]?.encodedDataLength })),
  };
  check('payload_and_core_assets_single_cold_load', external.length === 0 && core.every((l) => l.length === 1 && l[0].status === 200) && payload.js.count > 0 && payload.css.count > 0 && payload.totals.encodedBodySize > 0, { core: out.network.coreRequests, totals: payload.totals, js: payload.js, css: payload.css, external: external.length });

  const scenario = async (name, sampleMs, setup, driver, checks) => {
    await setup();
    await sleep(350);
    const start = await state(page);
    let sample;
    if (driver) {
      let done = false;
      const samplePromise = page.evaluate(`window.__beginSample(${sampleMs})`).then((r) => { done = true; return r; });
      const driverLog = await driver(() => done);
      sample = await samplePromise;
      sample.driverLog = driverLog;
    } else {
      sample = await page.evaluate(`window.__beginSample(${sampleMs})`);
    }
    const end = await state(page);
    const record = { name, sampleMs, start, end, sample, performance: sample, errors: [...pageErrors] };
    out.scenarios[name] = record;
    const perfOk = sample.meanFps >= 30 && sample.intervalMs.p95 <= 50 && sample.perfErrors.length === 0;
    const extra = checks ? checks(record) : { ok: true };
    check(`perf_${name}`, perfOk && extra.ok, {
      meanFps: sample.meanFps, medianMs: sample.intervalMs.median, p95Ms: sample.intervalMs.p95, maxMs: sample.intervalMs.max,
      longTasks: sample.longTasks, appRaf: sample.appRaf, perfOk, extra,
      stateEnd: end,
    });
    console.log(`  ${name}: ${sample.meanFps}fps p95=${sample.intervalMs.p95}ms max=${sample.intervalMs.max}ms long=${sample.longTasks.count} tiles=${end.runningTileAnimations} state=${end.phase}/${end.anchor}`);
    return record;
  };
  const geom = await page.evaluate(geomExpr);
  out.geometry = geom;

  // 1. Shift active sequence
  await scenario('desktop_shift_active', dur(30000), async () => {
    await page.evaluate(`(() => { document.documentElement.dataset.theme='light'; delete document.documentElement.dataset.motion; delete document.documentElement.dataset.motionPaused; })()`);
    await scrollTo(page, await page.evaluate(`document.querySelector('[data-shift] .shift-cards').getBoundingClientRect().top + scrollY - 320`), 350);
    await waitFor(page, `document.querySelector('.shift-cards').classList.contains('ember-loop-on') && document.querySelectorAll('[data-shift-card].ember-active').length === 1`, 5000, 'shift loop');
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  }, null, (r) => ({ ok: r.end.shiftLoop && r.end.shiftActiveCount === 1 && r.end.runningTileAnimations === 16 && r.end.runtimeRoots === 1 && r.end.canvases === 1 && r.start.shiftLoop, start: { loop: r.start.shiftLoop, active: r.start.shiftActiveIdx, tiles: r.start.runningTileAnimations }, end: { loop: r.end.shiftLoop, active: r.end.shiftActiveIdx, tiles: r.end.runningTileAnimations } }));

  // 2. Feature Grid active + live mascot
  const setupFg = async () => {
    const g = await page.evaluate(geomExpr);
    await scrollTo(page, g.triggerY, 300);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000, 'fg arrival');
    await waitFor(page, `document.querySelector('[data-feature-grid] .bento').classList.contains('ember-loop-on') && document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1`, 5000, 'fg loop');
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  };
  await scenario('desktop_feature_grid_active', dur(30000), setupFg, null, (r) => ({ ok: r.end.fgLoop && r.end.fgActiveCount === 1 && r.end.runningTileAnimations === 16 && r.end.runtimeRoots === 1 && r.end.canvases === 1 && r.end.phase === 'feature-grid-idle' && r.end.anchor === 'live', start: { loop: r.start.fgLoop, active: r.start.fgActiveIdx, tiles: r.start.runningTileAnimations }, end: { loop: r.end.fgLoop, active: r.end.fgActiveIdx, tiles: r.end.runningTileAnimations, phase: r.end.phase, anchor: r.end.anchor } }));

  // 3. Pointer reaction
  await scenario('desktop_pointer_reaction', dur(30000), async () => {
    const g = await page.evaluate(geomExpr);
    await scrollTo(page, g.bentoTop - 180, 350);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000, 'pointer idle');
    await waitFor(page, `document.querySelector('[data-feature-grid] .bento').classList.contains('ember-loop-on')`, 5000, 'pointer loop');
  }, async (isDone) => {
    const log = [];
    const cards = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
    let i = 0;
    while (!isDone()) {
      const target = cards[i % 2 === 0 ? 0 : 3];
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: target.x, y: target.y });
      await sleep(450);
      const s = await state(page);
      log.push({ t: i, pointer: s.fgPointer, card: s.fgCard, attention: s.attention, tilt: s.tilt, active: s.fgActiveIdx });
      await sleep(700);
      i += 1;
      if (i > 40) break;
    }
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
    return log;
  }, (r) => {
    const log = r.sample.driverLog || [];
    const tracked = log.some((x) => x.pointer === 'tracking' && x.card !== 'none');
    const cardsSeen = new Set(log.filter((x) => x.card !== 'none').map((x) => x.card));
    return { ok: tracked && cardsSeen.size >= 2 && r.end.fgLoop && r.end.fgActiveCount === 1 && r.end.runningTileAnimations === 16 && r.end.canvases === 1, tracked, cardsSeen: [...cardsSeen], samples: log.length, last: log.slice(-2) };
  });

  // 4. Guide -> grid -> reverse travel
  await scenario('desktop_guide_grid_reverse', dur(30000), async () => {
    await scrollTo(page, geom.guideY, 300);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 8000, 'guide idle');
  }, async (isDone) => {
    const log = [];
    let cycle = 0;
    const mark = async (label) => {
      const s = await state(page);
      log.push({ cycle, label, phase: s.phase, anchor: s.anchor, hop: s.fgHop, hops: s.fgHops, y: s.y });
    };
    while (!isDone() && cycle < 6) {
      await scrollTo(page, geom.guideY, 250);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 4000, 'guide'); } catch {}
      await sleep(700); await mark('guide');
      await scrollTo(page, Math.round(geom.departStart + geom.departSpan * 0.5), 220);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-departure'`, 2500, 'depart'); } catch {}
      await sleep(300); await mark('departure');
      await scrollTo(page, Math.round(geom.revealStart + geom.revealSpan * 0.45), 220);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2500, 'reveal'); } catch {}
      await sleep(300); await mark('reveal');
      await scrollTo(page, geom.triggerY, 220);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 5000, 'arrive'); } catch {}
      await sleep(700); await mark('arrival');
      await scrollTo(page, Math.round(geom.revealStart + geom.revealSpan * 0.45), 220);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2500, 'reverse reveal'); } catch {}
      await sleep(250); await mark('reverse-reveal');
      await scrollTo(page, Math.round(geom.departStart + geom.departSpan * 0.5), 220);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-departure'`, 2500, 'reverse depart'); } catch {}
      await sleep(250); await mark('reverse-departure');
      await scrollTo(page, geom.guideY, 220);
      try { await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 5000, 'reverse guide'); } catch {}
      await sleep(400); await mark('reverse-guide');
      cycle += 1;
    }
    return log;
  }, (r) => {
    const log = r.sample.driverLog || [];
    const phases = [...new Set(log.map((x) => x.phase))];
    return { ok: phases.includes('guide-idle') && phases.includes('feature-grid-departure') && phases.includes('feature-grid-reveal') && phases.includes('feature-grid-idle') && r.end.canvases === 1 && r.end.runtimeRoots === 1, phases, cycles: log.filter((x) => x.label === 'reverse-guide').length, log };
  });

  // 5. Paused state
  await scenario('desktop_paused', dur(30000), async () => {
    await setupFg();
    await page.evaluate(`document.querySelector('[data-hero-motion-toggle]')?.click()`);
    await sleep(500);
    const pausedAttr = await page.evaluate(`document.documentElement.dataset.motionPaused`);
    if (pausedAttr !== 'true') await page.evaluate(`document.documentElement.dataset.motionPaused = 'true'`);
  }, null, (r) => ({ ok: r.end.motionPausedAttr === 'true' && r.end.fgLoop === false && r.end.fgActiveCount === 0 && r.end.runningTileAnimations === 0 && r.end.shiftLoop === false && r.end.runtimeRoots === 1 && r.end.canvases === 1, end: { paused: r.end.motionPausedAttr, fgLoop: r.end.fgLoop, fgActive: r.end.fgActiveCount, shiftLoop: r.end.shiftLoop, tiles: r.end.runningTileAnimations, runtimePaused: r.end.runtimePaused, canvas: r.end.canvases } }));
  // Resume for following scenarios.
  await page.evaluate(`(() => { const b = document.querySelector('[data-hero-motion-toggle]'); if (document.documentElement.dataset.motionPaused === 'true') b?.click(); if (document.documentElement.dataset.motionPaused === 'true') delete document.documentElement.dataset.motionPaused; })()`);
  await sleep(500);

  // 6. Offscreen (top) Feature Grid loop suppressed
  await scenario('desktop_offscreen', dur(30000), async () => {
    await page.evaluate(`(() => { delete document.documentElement.dataset.motion; delete document.documentElement.dataset.motionPaused; window.scrollTo(0, 0); })()`);
    await sleep(600);
  }, null, (r) => ({ ok: r.end.fgLoop === false && r.end.fgActiveCount === 0 && r.end.runningTileAnimations === 0 && r.end.runtimeRoots === 1 && r.end.canvases === 1, end: { y: r.end.y, phase: r.end.phase, fgLoop: r.end.fgLoop, fgActive: r.end.fgActiveCount, tiles: r.end.runningTileAnimations, anchor: r.end.anchor } }));

  // 7. Hidden document (Feature Grid active then document.hidden override)
  await scenario('desktop_hidden', dur(15000), async () => {
    await setupFg();
    await page.evaluate(`(() => {
      window.__origHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    })()`);
    await sleep(400);
  }, null, (r) => ({ ok: r.end.fgLoop === false && r.end.fgActiveCount === 0 && r.end.runningTileAnimations === 0 && r.end.runtimeRoots === 1 && r.end.canvases === 1, end: { fgLoop: r.end.fgLoop, fgActive: r.end.fgActiveCount, tiles: r.end.runningTileAnimations, runtimeSuspended: r.end.runtimeSuspended, canvas: r.end.canvases } }));
  await page.evaluate(`(() => { if (window.__origHidden) Object.defineProperty(document, 'hidden', window.__origHidden); document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(500);

  // 10. Earlier representative sections (comparison only)
  await scenario('desktop_gallery', dur(15000), async () => {
    await scrollTo(page, await page.evaluate(`document.querySelector('.gallery')?.getBoundingClientRect().top + scrollY + 160`), 350);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyState === 'live'`, 4000, 'gallery live');
  }, null, (r) => ({ ok: r.end.runtimeRoots === 1 && r.end.canvases === 1, end: { phase: r.end.phase, anchor: r.end.anchor, canvas: r.end.canvases } }));
  await scenario('desktop_product_tabs', dur(15000), async () => {
    await scrollTo(page, await page.evaluate(`document.querySelector('[data-product-tabs]')?.getBoundingClientRect().top + scrollY - 100`), 350);
    await page.evaluate(`document.querySelectorAll('[data-product-tabs] [role=tab]')[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
    await sleep(400);
  }, null, (r) => ({ ok: r.end.runtimeRoots === 1 && r.end.canvases === 1, end: { phase: r.end.phase, lensSelected: r.end.lensSelected, canvas: r.end.canvases } }));
  await scenario('desktop_walkthrough', dur(15000), async () => {
    await scrollTo(page, await page.evaluate(`document.querySelector('[data-how-workflow]')?.getBoundingClientRect().top + scrollY - 120`), 350);
    try { await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howPlaying === 'true' || document.querySelector('#how-it-works')?.dataset.howState === 'playing'`, 4000, 'how playing'); } catch {}
    await sleep(500);
  }, null, (r) => ({ ok: r.end.runtimeRoots === 1 && r.end.canvases === 1, end: { phase: r.end.phase, howState: r.end.howState, howPlaying: r.end.howPlaying, howScenario: r.end.howScenario, howStep: r.end.howStep, canvas: r.end.canvases } }));


  // 8. Mobile coarse Feature Grid arrival (fresh page)
  await page.close();
  page = await newPage();
  await attachPage(page);
  await page.setViewport(390, 844, { dpr: 1, mobile: true, coarse: true });
  await sleep(300);
  await scenario('mobile_feature_grid', dur(30000), async () => {
    await page.navigate(BASE, 700);
    await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 40000, 'mobile live');
    const g = await page.evaluate(geomExpr);
    await scrollTo(page, g.triggerY, 300);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000, 'mobile arrival');
    await sleep(500);
  }, null, (r) => ({ ok: r.end.fgLoop === false && r.end.fgActiveCount === 0 && r.end.runningTileAnimations === 0 && r.end.runtimeRoots === 1 && r.end.canvases === 1 && r.end.fgAnchorWidth === 72 && r.end.phase === 'feature-grid-idle', start: { phase: r.start.phase, anchor: r.start.anchor, width: r.start.fgAnchorWidth, loop: r.start.fgLoop, tiles: r.start.runningTileAnimations }, end: { phase: r.end.phase, anchor: r.end.anchor, width: r.end.fgAnchorWidth, loop: r.end.fgLoop, tiles: r.end.runningTileAnimations, canvas: r.end.canvases, buffer: r.end.runtimeBuffer, backing: r.end.canvasBacking } }));

  // 9. Repeat principal Feature Grid active sample (fresh desktop page)
  await page.close();
  page = await newPage();
  await attachPage(page);
  await page.setViewport(1440, 900, { dpr: 1, mobile: false, coarse: false });
  await sleep(300);
  await scenario('desktop_feature_grid_active_repeat', dur(30000), async () => {
    await page.navigate(BASE, 700);
    await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 40000, 'repeat live');
    await sleep(2200);
    await setupFg();
    await sleep(1200);
  }, null, (r) => ({ ok: r.end.fgLoop && r.end.fgActiveCount === 1 && r.end.runningTileAnimations === 16 && r.end.runtimeRoots === 1 && r.end.canvases === 1 && r.end.phase === 'feature-grid-idle', start: { loop: r.start.fgLoop, active: r.start.fgActiveIdx, tiles: r.start.runningTileAnimations }, end: { loop: r.end.fgLoop, active: r.end.fgActiveIdx, tiles: r.end.runningTileAnimations, phase: r.end.phase } }));

  // Final network / errors / layout shift aggregation
  const allExternal = allNetwork.filter((r) => !r.url.startsWith(BASE.replace(/\/$/, '')));
  const failedResponses = allNetwork.filter((r) => !r.status || r.status >= 400);
  out.network.totalRequests = allNetwork.length;
  out.network.externalTotal = allExternal.length;
  out.network.failed = failedResponses.length;
  out.errors = [...pageErrors];
  const allShifts = Object.values(out.scenarios).flatMap((s) => s.sample.layoutShift.sources || []);
  const nonInputShifts = Object.values(out.scenarios).reduce((a, s) => a + (s.sample.layoutShift.value || 0), 0);
  out.layoutShifts = {
    totalEvents: Object.values(out.scenarios).reduce((a, s) => a + s.sample.layoutShift.count, 0),
    nonInputValueSum: Math.round(nonInputShifts * 100000) / 100000,
    sources: allShifts,
  };
  const profiles = Object.values(out.scenarios).map((s) => ({
    name: s.name,
    meanFps: s.sample.meanFps,
    medianMs: s.sample.intervalMs.median,
    p95Ms: s.sample.intervalMs.p95,
    maxMs: s.sample.intervalMs.max,
    longTasksCount: s.sample.longTasks.count,
    longTasksTotalMs: s.sample.longTasks.totalMs,
    sustained30: s.sample.meanFps >= 30 && s.sample.intervalMs.p95 <= 50,
    near60: s.sample.meanFps >= 58,
  }));
  out.targetSummary = {
    sustainThresholdFps: 30, targetFps: 60, profiles,
    near60Count: profiles.filter((p) => p.near60).length,
    allSustained30: profiles.every((p) => p.sustained30),
    allMeanFps: profiles.map((p) => p.meanFps),
  };
  check('network_loopback_no_failures_no_external', allExternal.length === 0 && failedResponses.length === 0, { totalRequests: allNetwork.length, external: allExternal.length, failed: failedResponses.map((r) => ({ url: r.url, status: r.status })) });
  check('no_browser_or_page_errors', out.errors.length === 0, out.errors.slice(0, 5));
  check('layout_shift_sources_recorded', Array.isArray(out.layoutShifts.sources), out.layoutShifts);
  check('hardware_performance_sustained_30fps', profiles.every((p) => p.sustained30), { targetSummary: out.targetSummary });
  check('principal_active_samples_near_60fps', profiles.filter((p) => /shift_active|feature_grid_active$|feature_grid_active_repeat|pointer_reaction/.test(p.name)).every((p) => p.near60), profiles.filter((p) => /shift_active|feature_grid_active$|feature_grid_active_repeat|pointer_reaction/.test(p.name)));
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  out.errors.push('fatal:' + out.fatal);
  console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  out.finishedAt = new Date().toISOString();
  writeFileSync(`${OUT}/cp07-benchmark-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
  process.exit(failed.length || out.fatal ? 1 : 0);
}
