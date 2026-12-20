// Task 009A Work Package C hardware-backed production benchmark.
// Uses the existing Intel Mesa GPU through ANGLE/GL; no SwiftShader flags.
// Self-contained CDP helper; no project dependencies added.
import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-009a';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const QUICK = process.argv.includes('--quick');
const M = QUICK ? 0.08 : 1;
const dur = (ms) => Math.max(900, Math.round(ms * M));
const SAMPLE_MS = 30000;
const HW_ARGS = [
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];

const out = {
  generatedAt: new Date().toISOString(),
  meta: {
    previewUrl: BASE,
    chromeArgs: HW_ARGS,
    selectedSamplesMs: SAMPLE_MS,
    quickMode: QUICK,
  },
  checks: {},
  desktop: {},
  mobile: {},
  repeatDesktop: {},
  network: {},
  layoutShifts: {},
  notes: [
    'Actual production build served over loopback http://127.0.0.1:4173/ via astro preview.',
    'Hardware WebGL verified from the live page context: ANGLE/OpenGL on Intel HD Graphics 620; no SwiftShader flags are passed.',
    'Sampler uses native unwrapped requestAnimationFrame; a load-time wrapper counts application requestAnimationFrame callbacks per frame.',
    'Backing-buffer size is read from canvas.width/height and runtime root dataset; unchanged MascotRuntime measures the transformed bounding box, so buffers can be slightly larger than the nominal CSS square while tilted.',
    'Viewport/touch/media emulation only; no physical mobile or field network/CWV claim is made.',
  ],
};
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1600)));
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

  // DOM state/event tracker (observes existing production datasets and live region).
  const howLog = window.__howLog = { states: [], statusMutations: [] };
  let lastState = null;
  const readHowState = () => {
    const h = document.querySelector('#how-it-works');
    if (!h) return null;
    const j = document.querySelector('[data-mascot-journey]');
    const tabs = [...h.querySelectorAll('[role=tab]')];
    const progress = parseFloat(tabs[+h.dataset.howScenario]?.style.getPropertyValue('--how-progress') || '0') || 0;
    return {
      t: Math.round(performance.now() * 10) / 10,
      scenario: +h.dataset.howScenario,
      step: +h.dataset.howStep,
      state: h.dataset.howState || null,
      playing: h.dataset.howPlaying || null,
      completed: h.dataset.howCompleted || null,
      intent: h.dataset.howIntent || null,
      suspended: h.dataset.howSuspended || null,
      sharedPaused: h.dataset.howSharedPaused || null,
      mode: h.dataset.howMode || null,
      activeVisible: h.dataset.howActiveStepVisible || null,
      sequence: +h.dataset.howSequence || 0,
      progress: Math.round(progress * 100000) / 100000,
      proud: j?.dataset.mascotJourneyGuideProud || null,
      proudSeq: +(j?.dataset.mascotJourneyGuideProudSeq || 0),
      reaction: j?.dataset.mascotJourneyGuideReaction || null,
      reactionSeq: +(j?.dataset.mascotJourneyGuideReactionSeq || 0),
      phase: j?.dataset.mascotJourneyPhase || null,
    };
  };
  const logState = () => {
    const cur = readHowState();
    if (!cur) return;
    const keys = ['scenario', 'step', 'state', 'playing', 'completed', 'intent', 'suspended', 'sharedPaused', 'mode', 'activeVisible', 'sequence', 'proud', 'proudSeq', 'reaction', 'reactionSeq', 'phase'];
    if (lastState && keys.every((k) => lastState[k] === cur[k])) return;
    howLog.states.push(cur);
    lastState = cur;
  };
  const attachHowLog = () => {
    const h = document.querySelector('#how-it-works');
    if (!h) return false;
    const stateObserver = new MutationObserver(logState);
    stateObserver.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-how-state', 'data-how-step', 'data-how-completed', 'data-how-playing',
        'data-how-intent', 'data-how-suspended', 'data-how-shared-paused', 'data-how-sequence',
        'data-how-active-step-visible', 'data-how-scenario', 'data-how-mode',
        'data-mascot-journey-phase', 'data-mascot-journey-guide-proud',
        'data-mascot-journey-guide-proud-seq', 'data-mascot-journey-guide-reaction',
        'data-mascot-journey-guide-reaction-seq',
      ],
    });
    const status = h.querySelector('[data-how-status]');
    if (status) {
      const statusObserver = new MutationObserver(() => {
        howLog.statusMutations.push({ t: Math.round(performance.now() * 10) / 10, text: status.textContent.trim() });
      });
      statusObserver.observe(status, { childList: true, subtree: true, characterData: true });
    }
    logState();
    return true;
  };
  const startAttach = () => {
    if (attachHowLog()) return;
    const timer = setInterval(() => { if (attachHowLog()) clearInterval(timer); }, 50);
    setTimeout(() => clearInterval(timer), 15000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAttach, { once: true });
  else startAttach();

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
    const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
    const progress = h ? (parseFloat(tabs[+h.dataset.howScenario]?.style.getPropertyValue('--how-progress') || '0') || 0) : null;
    return {
      y: Math.round(scrollY),
      phase: j?.dataset.mascotJourneyPhase || null,
      zone: j?.dataset.mascotJourneyZone || null,
      anchor: j?.dataset.mascotJourneyState || null,
      visible: j?.dataset.mascotJourneyVisible || null,
      guideHop: j?.dataset.mascotJourneyGuideHop || null,
      guideQ: j ? +(+j.dataset.mascotJourneyGuideQ || 0).toFixed(4) : null,
      proud: j?.dataset.mascotJourneyGuideProud || null,
      proudSeq: +(j?.dataset.mascotJourneyGuideProudSeq || 0),
      reaction: j?.dataset.mascotJourneyGuideReaction || null,
      reactionSeq: +(j?.dataset.mascotJourneyGuideReactionSeq || 0),
      expression: j?.dataset.mascotJourneyExpression || null,
      tilt: rtRoot?.style.transform || '',
      howState: h?.dataset.howState || null,
      howScenario: h ? +h.dataset.howScenario : null,
      howStep: h ? +h.dataset.howStep : null,
      howPlaying: h?.dataset.howPlaying || null,
      howIntent: h?.dataset.howIntent || null,
      howSuspended: h?.dataset.howSuspended || null,
      howSharedPaused: h?.dataset.howSharedPaused || null,
      howMode: h?.dataset.howMode || null,
      howCompleted: h?.dataset.howCompleted || null,
      howActiveVisible: h?.dataset.howActiveStepVisible || null,
      howWorkflowVisible: h?.dataset.howWorkflowVisible || null,
      howSequence: h ? +h.dataset.howSequence : null,
      progress: progress === null ? null : Math.round(progress * 100000) / 100000,
      canvases: document.querySelectorAll('.lunes-runtime__canvas').length,
      runtimeCanvases: document.querySelectorAll('[data-mascot-journey-runtime] canvas').length,
      heroBackgroundCanvases: document.querySelectorAll('#hero-background canvas').length,
      allCanvases: document.querySelectorAll('canvas').length,
      runtimeRoots: document.querySelectorAll('[data-mascot-journey-runtime]').length,
      runtimeBuffer: rt?.dataset.buffer || null,
      canvasBacking: canvas ? { width: canvas.width, height: canvas.height } : null,
      runtimeSuspended: rt?.dataset.suspended || null,
      runtimePaused: rt?.dataset.paused || null,
      runtimeMode: rt?.dataset.mode || null,
      runtimeStyleWidth: rt ? parseFloat(rt.style.width) || null : null,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      innerHeight,
      devicePixelRatio,
      lensSelected: document.querySelector('[data-product-tabs]')?.dataset.lensSelected || null,
    };
  }
  window.__readBenchState = readState;
  window.__beginSample = (ms) => {
    const t0 = performance.now();
    const firstPerf = { long: perf.longtasks.length, shift: perf.shifts.length, exec: perf.rafExec, scheduled: perf.rafScheduled };
    const intervals = [];
    const loops = [];
    let firstTs = 0;
    let lastTs = 0;
    let prevTs = 0;
    let prevExec = perf.rafExec;
    return new Promise((resolve) => {
      const step = (ts) => {
        if (!firstTs) firstTs = ts;
        if (prevTs) intervals.push(ts - prevTs);
        prevTs = ts;
        lastTs = ts;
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
        } else {
          nativeRAF(step);
        }
      };
      nativeRAF(step);
    });
  };
})();
`;

const waitFor = async (page, expr, timeout = 40000, label = '') => {
  const s = Date.now();
  while (Date.now() - s < timeout) {
    if (await page.evaluate(expr)) return Date.now() - s;
    await sleep(60);
  }
  throw new Error('timeout ' + label);
};
const snap = (page, label) =>
  page.evaluate(`(() => ({ label: ${JSON.stringify(label)}, wall: Math.round(performance.now()), ...window.__readBenchState() }))()`);
const mark = (page, label) =>
  page.evaluate(`(() => {
    const s = window.__readBenchState();
    const mark = {
      label: ${JSON.stringify(label)},
      t: Math.round(performance.now() * 10) / 10,
      stateIndex: window.__howLog.states.length,
      statusIndex: window.__howLog.statusMutations.length,
      proudSeqStart: +(document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyGuideProudSeq || 0),
      reactionSeqStart: +(document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyGuideReactionSeq || 0),
    };
    window.__mark = mark;
    return mark;
  })()`);
const logSince = (page, m) =>
  page.evaluate(`(() => {
    const states = window.__howLog.states.slice(${m.stateIndex});
    const statusMutations = window.__howLog.statusMutations.slice(${m.statusIndex});
    return { states, statusMutations };
  })()`);
const summarizePlaybackLog = (m, log) => {
  const playStates = [...log.states].sort((a, b) => a.t - b.t);
  const playStart = playStates.find((s) => s.playing === 'true' && s.state === 'playing' && s.completed !== 'true') || null;
  const complete = playStates.find((s) => s.completed === 'true') || null;
  const stepEntries = playStates.filter((s) => s.step !== null && s.step !== undefined);
  const stepChanges = [];
  let lastStep = null;
  for (const s of stepEntries) {
    if (s.step !== lastStep) {
      stepChanges.push({ t: s.t, step: s.step, progress: s.progress, state: s.state });
      lastStep = s.step;
    }
  }
  const newProudSeqs = [...new Set(playStates.filter((s) => s.proudSeq > m.proudSeqStart).map((s) => s.proudSeq))];
  const proudActiveEntries = playStates.filter((s) => s.proud === 'active');
  const statusComplete = log.statusMutations.filter((s) => /complete/i.test(s.text));
  const reactionChanges = [];
  let lastReaction = null;
  for (const s of playStates) {
    const key = `${s.reaction}|${s.reactionSeq}`;
    if (key !== lastReaction) {
      reactionChanges.push({ t: s.t, reaction: s.reaction, reactionSeq: s.reactionSeq, step: s.step, progress: s.progress });
      lastReaction = key;
    }
  }
  return {
    playStart: playStart ? { t: playStart.t, progress: playStart.progress, step: playStart.step, state: playStart.state } : null,
    complete: complete ? { t: complete.t, progress: complete.progress, step: complete.step, state: complete.state, sequence: complete.sequence } : null,
    completionWallMs: playStart && complete ? Math.round((complete.t - playStart.t) * 10) / 10 : null,
    logicalCompletionMs: complete && complete.progress === 1 ? 12600 : null,
    stepChanges,
    newProudSeqs,
    proudActiveEntries: proudActiveEntries.map((s) => ({ t: s.t, proudSeq: s.proudSeq, step: s.step, expression: s.expression ?? null })),
    statusCompleteCount: statusComplete.length,
    statusCompleteTexts: statusComplete.map((s) => s.text),
    reactionChanges,
    stateCount: playStates.length,
    statusMutationCount: log.statusMutations.length,
  };
};
const startSample = async (page, ms) => {
  await page.evaluate(`window.__samplePromise = window.__beginSample(${ms}); true`);
};
const endSample = (page) => page.evaluate(`window.__samplePromise`);
const animScroll = (page, to, ms) =>
  page.evaluate(`new Promise(resolve=>{const from=window.scrollY,to=${to},dur=${ms},t0=performance.now();const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;const step=(now)=>{const p=Math.min(1,(now-t0)/dur);window.scrollTo(0,from+(to-from)*ease(p));if(p<1)window.__nativeRAF(step);else resolve(true);};window.__nativeRAF(step);})`);
const guideGeo = (page) =>
  page.evaluate(`(()=>{
    const f=document.querySelector('[data-lens-showcase]').getBoundingClientRect();
  const s=document.querySelector('[data-how-scenarios]').getBoundingClientRect();
  const pt=document.querySelector('#product-tabs').getBoundingClientRect();
    const frameTop=f.top+scrollY, selectorTop=s.top+scrollY, vh=innerHeight, maxScroll=document.documentElement.scrollHeight-innerHeight;
    const dw=Math.max(150,vh*.28), ds=frameTop-vh*.42, de=ds+dw;
    const rs=Math.max(selectorTop-vh*.92,de+24), rsp=Math.max(1,Math.min(vh*.38,maxScroll-rs)), re=rs+rsp;
    return {
      frameTop: Math.round(frameTop), selectorTop: Math.round(selectorTop), vh, maxScroll: Math.round(maxScroll),
      lensY: Math.round(pt.top+scrollY+155),
      dw: Math.round(dw), ds: Math.round(ds), de: Math.round(de), rs: Math.round(rs), rsp: Math.round(rsp), re: Math.round(re),
      guideY: Math.round(Math.min(maxScroll, re+3)), waitY: Math.round(Math.min(maxScroll, rs+10)),
    };
  })()`);
const attachNet = (page) => {
  const reqs = new Map();
  const list = [];
  page.on('Network.requestWillBeSent', (p) => {
    reqs.set(p.requestId, { url: p.request.url, method: p.request.method, type: p.type || null });
  });
  page.on('Network.responseReceived', (p) => {
    const r = reqs.get(p.requestId) || { url: p.response.url };
    Object.assign(r, { status: p.response.status, mime: p.response.mimeType, fromDiskCache: p.response.fromDiskCache, fromServiceWorker: p.response.fromServiceWorker, protocol: p.response.protocol });
    reqs.set(p.requestId, r);
  });
  page.on('Network.loadingFinished', (p) => {
    const r = reqs.get(p.requestId);
    if (r) { r.encodedDataLength = p.encodedDataLength; list.push(r); }
    reqs.delete(p.requestId);
  });
  page.on('Network.loadingFailed', (p) => {
    const r = reqs.get(p.requestId);
    if (r) { r.failed = p.errorText; list.push(r); }
    reqs.delete(p.requestId);
  });
  return { list, reqs };
};
const attachErrors = (page) => {
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || '')));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(e.entry.text); });
  return errors;
};
const summarizeLoops = (s) => s ? {
  wallSpanMs: s.wallSpanMs,
  meanFps: s.meanFps,
  intervalMs: s.intervalMs,
  longTasks: s.longTasks,
  appRaf: s.appRaf,
  layoutShift: { count: s.layoutShift.count, nonInputCount: s.layoutShift.nonInputCount, value: s.layoutShift.value },
} : null;
const summarizeNet = (list) => {
  const byUrl = new Map();
  for (const r of list) {
    const u = r.url;
    if (!byUrl.has(u)) byUrl.set(u, { url: u, count: 0, encodedBytes: 0, status: r.status, mime: r.mime, types: [], cache: false, failed: false });
    const e = byUrl.get(u);
    e.count += 1;
    e.encodedBytes += r.encodedDataLength || 0;
    if (r.status) e.status = r.status;
    if (r.mime) e.mime = r.mime;
    if (r.type && !e.types.includes(r.type)) e.types.push(r.type);
    if (r.fromDiskCache) e.cache = true;
    if (r.failed) e.failed = true;
  }
  return [...byUrl.values()];
};
const corePatterns = [/runtime\./i, /lunes-mascot-v1\.glb/, /lunes-clips-v1\.json/, /rig.*\.json|rig\.json/, /lunes-fallback-\d+\.png/];
const netCheck = (label, list) => {
  const summary = summarizeNet(list);
  const external = list.filter((r) => !r.url.startsWith(BASE) && !r.url.startsWith('data:') && !r.url.startsWith('blob:'));
  const core = summary.filter((r) => corePatterns.some((re) => re.test(r.url)));
  const failures = summary.filter((r) => r.failed || !(r.status >= 200 && r.status < 400));
  return {
    label,
    requests: summary.length,
    totalEncodedBytes: summary.reduce((a, b) => a + b.encodedBytes, 0),
    core,
    external,
    failures,
    summary,
  };
};
const perfActiveCheck = (s, extra = true) => s && s.meanFps >= 30 && s.intervalMs.p95 <= 50 && s.state.canvases === 1 && extra;
const performanceDetail = (s) => ({ metrics: summarizeLoops(s), state: s?.state, perfErrors: s?.perfErrors });

let page;
try {
  await launchChrome(HW_ARGS);

  // ======================= DESKTOP 1440x900 DPR1 =======================
  page = await newPage();
  await page.enableDomains();
  const netD = attachNet(page);
  const errD = attachErrors(page);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: injectPerf });
  await page.setViewport(1440, 900, { dpr: 1, coarse: false });
  out.meta.browser = await page.send('Browser.getVersion');
  await page.navigate(BASE, 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live' && document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 45000, 'desktop live+ready');
  out.meta.env = await page.evaluate(`(() => {
    const gl2 = document.createElement('canvas').getContext('webgl2');
    const gl1 = document.createElement('canvas').getContext('webgl');
    const dbg = gl2 && gl2.getExtension('WEBGL_debug_renderer_info');
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory ?? null,
      webgl2: !!gl2,
      webgl1: !!gl1,
      gpuVendor: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      gpuRenderer: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      glVersion: gl2 ? gl2.getParameter(gl2.VERSION) : null,
      glsl: gl2 ? gl2.getParameter(gl2.SHADING_LANGUAGE_VERSION) : null,
      maxTextureSize: gl2 ? gl2.getParameter(gl2.MAX_TEXTURE_SIZE) : null,
      viewport: [innerWidth, innerHeight],
      devicePixelRatio,
    };
  })()`);
  const hwOk = !!(out.meta.env.webgl2 && /Intel/.test(out.meta.env.gpuRenderer || '') && !/SwiftShader|llvmpipe|Software/i.test(out.meta.env.gpuRenderer || ''));
  check('c_hardware_webgl_renderer_verified', hwOk, out.meta.env);
  await sleep(dur(2200));
  const geoD = await guideGeo(page);
  out.desktop.geom = geoD;
  console.log('desktop geom', geoD);

  // 1. Feature Carousel active
  await page.evaluate(`window.scrollTo(0, 3900)`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='gallery'`, 20000, 'gallery phase');
  await sleep(dur(1800));
  const galPre = await snap(page, 'feature_carousel_before');
  await startSample(page, dur(SAMPLE_MS)); await sleep(dur(SAMPLE_MS) + 250); const galSample = await endSample(page);
  const galPost = await snap(page, 'feature_carousel_after');
  out.desktop.featureCarousel = { pre: galPre, post: galPost, sample: galSample };
  check('c_desktop_feature_carousel_active',
    perfActiveCheck(galSample, galSample.state.phase === 'gallery' && galSample.state.runtimeSuspended === 'false' && galPost.phase === 'gallery' && errD.length === 0),
    { pre: galPre, post: galPost, ...performanceDetail(galSample), errors: errD });

  // 2. Product Tabs active
  await page.evaluate(`window.scrollTo(0, ${geoD.lensY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='lens-idle'`, 20000, 'lens idle');
  await page.evaluate(`document.querySelectorAll('[data-product-tabs] [data-lens-tab]')[2].click()`);
  await sleep(dur(1500));
  const lensPre = await snap(page, 'product_tabs_before');
  await startSample(page, dur(SAMPLE_MS)); await sleep(dur(SAMPLE_MS) + 250); const lensSample = await endSample(page);
  const lensPost = await snap(page, 'product_tabs_after');
  out.desktop.productTabs = { pre: lensPre, post: lensPost, sample: lensSample };
  check('c_desktop_product_tabs_active',
    perfActiveCheck(lensSample, lensSample.state.phase === 'lens-idle' && lensSample.state.runtimeSuspended === 'false' && lensPost.lensSelected === '2' && errD.length === 0),
    { pre: lensPre, post: lensPost, ...performanceDetail(lensSample), errors: errD });

  // 3. Product Lens -> How It Works -> reverse Product Lens with selection change
  const transStartWall = Date.now();
  await startSample(page, dur(SAMPLE_MS));
  const transTimeline = [await snap(page, 'transition_start')];
  await animScroll(page, geoD.guideY, dur(2800));
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'transition guide settle');
  transTimeline.push(await snap(page, 'transition_guide_arrived'));
  const transArrivalMs = Date.now() - transStartWall;
  const remainingHold = Math.max(0, dur(20000) - (Date.now() - transStartWall));
  await sleep(remainingHold);
  transTimeline.push(await snap(page, 'transition_guide_held'));
  await animScroll(page, geoD.lensY, dur(2800));
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='lens-idle'`, 20000, 'transition lens restored');
  transTimeline.push(await snap(page, 'transition_lens_restored'));
  await sleep(400);
  await page.evaluate(`document.querySelectorAll('[data-product-tabs] [data-lens-tab]')[0].click()`);
  await sleep(500);
  transTimeline.push(await snap(page, 'transition_lens_selection_changed'));
  const transSample = await endSample(page);
  out.desktop.transition = { arrivalMs: transArrivalMs, timeline: transTimeline, sample: transSample };
  const restoredSnap = transTimeline.find((x) => x.label === 'transition_lens_restored');
  const changedSnap = transTimeline.find((x) => x.label === 'transition_lens_selection_changed');
  check('c_desktop_lens_how_it_works_reverse',
    perfActiveCheck(transSample, transTimeline.some((x) => x.phase === 'guide-idle') && restoredSnap?.phase === 'lens-idle' && restoredSnap?.lensSelected === '2' && changedSnap?.lensSelected === '0' && transSample.state.scrollWidth === 1440 && errD.length === 0),
    { arrivalMs: transArrivalMs, timeline: transTimeline.map((x) => ({ label: x.label, phase: x.phase, y: x.y, guideHop: x.guideHop, howState: x.howState, howScenario: x.howScenario, howStep: x.howStep, howCompleted: x.howCompleted, progress: x.progress, lensSelected: x.lensSelected })), ...performanceDetail(transSample), errors: errD });

  // 4. Complete How It Works playback + replay
  await page.evaluate(`window.scrollTo(0, ${geoD.guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'walkthrough guide idle');
  const playMark = await mark(page, 'desktop_playback_click');
  await page.evaluate(`(() => {
    const h = document.querySelector('#how-it-works');
    const tabs = [...h.querySelectorAll('[role=tab]')];
    const cur = +h.dataset.howScenario;
    // Deterministically reset scenario 1 to step 01/zero fill and start.
    if (cur !== 1) tabs[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    else {
      tabs[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      tabs[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    }
  })()`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howScenario === '1' && h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true' && h.dataset.howCompleted === 'false'; })()`, 12000, 'desktop play start');
  await sleep(dur(400));
  const playStart = await snap(page, 'playback_sample_start');
  const playSampleWallStart = Date.now();
  await startSample(page, dur(SAMPLE_MS));
  await sleep(dur(SAMPLE_MS) + 250);
  const playbackSample = await endSample(page);
  const playSampleEnd = await snap(page, 'playback_sample_end');
  const sampleWallMs = Date.now() - playSampleWallStart;
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 30000, 'desktop completion');
  await sleep(1800);
  const completedSnap = await snap(page, 'playback_completed');
  const playLog = await logSince(page, playMark);
  const playSummary = summarizePlaybackLog(playMark, playLog);
  out.desktop.walkthrough = {
    playStart, playbackSample, playSampleEnd, sampleWallMs, completedSnap,
    eligibleFullMs: 12600, playSummary, playLog,
  };
  const playCheck = playSummary.completionWallMs !== null &&
    Math.abs(playSummary.completionWallMs - 12600) <= 100 &&
    playSummary.logicalCompletionMs === 12600 &&
    playSummary.complete?.progress === 1 &&
    playSummary.complete?.step === 2 &&
    playSummary.stepChanges.some((s) => s.step === 1) &&
    playSummary.stepChanges.some((s) => s.step === 2) &&
    playSummary.newProudSeqs.length === 1 &&
    playSummary.statusCompleteCount === 1 &&
    completedSnap.howCompleted === 'true' && completedSnap.progress === 1 && completedSnap.howStep === 2 &&
    perfActiveCheck(playbackSample, playbackSample.state.scrollWidth === 1440 && errD.length === 0);
  check('c_desktop_walkthrough_playback_completion', playCheck, {
    playStart: { progress: playStart.progress, step: playStart.howStep, scenario: playStart.howScenario, wall: playStart.wall },
    playSampleEnd: { progress: playSampleEnd.progress, step: playSampleEnd.howStep, state: playSampleEnd.howState, wall: playSampleEnd.wall },
    sampleWallMs,
    playSummary,
    completedSnap: { progress: completedSnap.progress, howStep: completedSnap.howStep, howCompleted: completedSnap.howCompleted, howState: completedSnap.howState },
    ...performanceDetail(playbackSample),
    errors: errD,
  });

  // Replay
  const replayMark = await mark(page, 'desktop_replay_click');
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[+document.querySelector('#how-it-works').dataset.howScenario].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howCompleted === 'false' && h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true' && h.dataset.howStep === '0'; })()`, 12000, 'desktop replay start');
  await sleep(dur(400));
  const replayStart = await snap(page, 'replay_sample_start');
  const replaySampleWallStart = Date.now();
  await startSample(page, dur(SAMPLE_MS));
  await sleep(dur(SAMPLE_MS) + 250);
  const replaySample = await endSample(page);
  const replayEnd = await snap(page, 'replay_sample_end');
  const replayWallMs = Date.now() - replaySampleWallStart;
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 30000, 'desktop replay completion');
  await sleep(1800);
  const replayCompleted = await snap(page, 'replay_completed');
  const replayLog = await logSince(page, replayMark);
  const replaySummary = summarizePlaybackLog(replayMark, replayLog);
  out.desktop.replay = {
    replayStart, replaySample, replayEnd, replayWallMs, replayCompleted, replaySummary, replayLog,
  };
  const replayCheck = replaySummary.completionWallMs !== null &&
    Math.abs(replaySummary.completionWallMs - 12600) <= 100 &&
    replaySummary.logicalCompletionMs === 12600 &&
    replaySummary.complete?.progress === 1 &&
    replaySummary.complete?.step === 2 &&
    replaySummary.newProudSeqs.length === 1 &&
    replaySummary.statusCompleteCount === 1 &&
    replayCompleted.howCompleted === 'true' && replayCompleted.progress === 1 &&
    replayStart.progress < 0.08 &&
    perfActiveCheck(replaySample, replaySample.state.scrollWidth === 1440 && errD.length === 0);
  check('c_desktop_walkthrough_replay_completion', replayCheck, {
    replayStart: { progress: replayStart.progress, step: replayStart.howStep },
    replayEnd: { progress: replayEnd.progress, step: replayEnd.howStep, state: replayEnd.howState },
    replayWallMs,
    replaySummary,
    replayCompleted: { progress: replayCompleted.progress, howStep: replayCompleted.howStep, howCompleted: replayCompleted.howCompleted },
    ...performanceDetail(replaySample),
    errors: errD,
  });

  // 5. Rapid scenario/step interaction
  await startSample(page, dur(SAMPLE_MS));
  const rapidStart = Date.now();
  let actions = 0;
  const rapidTrace = [];
  while (Date.now() - rapidStart < dur(SAMPLE_MS)) {
    const k = actions % 7;
    await page.evaluate(`(() => {
      const n = (window.__rapidCard = (window.__rapidCard || 0) + 1);
      const h = document.querySelector('#how-it-works');
      const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
      const cur = +h.dataset.howScenario;
      const panel = h.querySelectorAll('[role=tabpanel]')[cur];
      const pat = ${k};
      if (pat === 0) tabs[(cur + 1) % 3].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      else if (pat === 1) { const b = panel.querySelectorAll('.how-caption')[n % 3]; if (b) b.click(); }
      else if (pat === 2) tabs[cur].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      else if (pat === 3) { const b = panel.querySelectorAll('.how-caption')[(n + 1) % 3]; if (b) b.click(); }
      else if (pat === 4) tabs[(cur + 2) % 3].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      else if (pat === 5) { const b = panel.querySelectorAll('.how-caption')[(n + 2) % 3]; if (b) b.click(); }
      else tabs[cur].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    })()`);
    actions += 1;
    if (actions % 25 === 0) rapidTrace.push(await snap(page, 'rapid_' + actions));
    await sleep(110);
  }
  const rapidSample = await endSample(page);
  await page.evaluate(`(() => {
    const h = document.querySelector('#how-it-works');
    const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
    tabs[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    const p = h.querySelectorAll('[role=tabpanel]')[1];
    p.querySelectorAll('.how-caption')[1].click();
  })()`);
  await sleep(300);
  const rapidEnd = await snap(page, 'rapid_final');
  out.desktop.rapid = { actions, trace: rapidTrace, sample: rapidSample, end: rapidEnd };
  check('c_desktop_rapid_scenario_step',
    perfActiveCheck(rapidSample, rapidSample.state.scrollWidth === 1440 && rapidEnd.howScenario === 1 && rapidEnd.howStep === 1 && [0, 1, 2].includes(rapidEnd.howScenario) && [0, 1, 2].includes(rapidEnd.howStep) && errD.length === 0),
    { actions, end: { scenario: rapidEnd.howScenario, step: rapidEnd.howStep, state: rapidEnd.howState, progress: rapidEnd.progress, canvases: rapidEnd.canvases, scrollWidth: rapidEnd.scrollWidth }, ...performanceDetail(rapidSample), errors: errD });

  // 6. How It Works settled idle (completion hold, walkthrough scheduler stopped)
  await page.evaluate(`(() => {
    const h = document.querySelector('#how-it-works');
    const p = h.querySelectorAll('[role=tabpanel]')[+h.dataset.howScenario];
    p.querySelectorAll('.how-caption')[2].click();
  })()`);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 15000, 'idle completion via step 03');
  await sleep(Math.max(1800, dur(600)));
  const idleStart = await snap(page, 'settled_idle_start');
  const idleLogMark = await mark(page, 'settled_idle');
  await startSample(page, dur(SAMPLE_MS)); await sleep(dur(SAMPLE_MS) + 250); const idleSample = await endSample(page);
  const idleEnd = await snap(page, 'settled_idle_end');
  const idleLog = await logSince(page, idleLogMark);
  const idleDrift = Math.round(Math.abs((idleEnd.progress - idleStart.progress) * 1e6)) / 1e6;
  out.desktop.settledIdle = { start: idleStart, end: idleEnd, drift: idleDrift, sample: idleSample, log: idleLog };
  check('c_desktop_settled_idle',
    idleSample.state.howState === 'complete' && idleSample.state.howPlaying === 'false' && idleSample.state.progress === 1 && idleDrift === 0 &&
      idleLog.states.length === 0 && idleSample.state.canvases === 1 && idleSample.appRaf.perFrameMax <= 2 && errD.length === 0,
    { start: { state: idleStart.howState, progress: idleStart.progress, step: idleStart.howStep }, end: { state: idleEnd.howState, progress: idleEnd.progress }, drift: idleDrift, stateTransitionsDuringSample: idleLog.states.length, ...performanceDetail(idleSample), errors: errD });

  // 7. Shared pause (site-wide motion toggle) during active playback
  const resumePrepMark = await mark(page, 'shared_pause_replay_prep');
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true' && h.dataset.howCompleted === 'false'; })()`, 12000, 'shared pause prep playing');
  await sleep(1100);
  const preShared = await snap(page, 'shared_pause_before');
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); const rt = document.querySelector('[data-mascot-journey-runtime]')?.firstElementChild; return document.documentElement.dataset.motionPaused === 'true' && h.dataset.howSharedPaused === 'true' && h.dataset.howState === 'suspended' && h.dataset.howPlaying === 'false' && rt?.dataset.paused === 'true'; })()`, 10000, 'shared pause active');
  await sleep(dur(300));
  const sharedStart = await snap(page, 'shared_pause_start');
  const sharedLogMark = await mark(page, 'shared_pause_sample');
  await startSample(page, dur(SAMPLE_MS)); await sleep(dur(SAMPLE_MS) + 250); const sharedSample = await endSample(page);
  const sharedEnd = await snap(page, 'shared_pause_end');
  const sharedLog = await logSince(page, sharedLogMark);
  const sharedDrift = Math.round(Math.abs((sharedEnd.progress - sharedStart.progress) * 1e6)) / 1e6;
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return !document.documentElement.dataset.motionPaused && h.dataset.howSharedPaused === 'false' && h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true'; })()`, 10000, 'shared pause release');
  await sleep(900);
  const sharedResumed = await snap(page, 'shared_pause_resumed');
  const resumeDrift = Math.round(Math.abs(((sharedResumed.progress - sharedEnd.progress) * 12600) - 900));
  out.desktop.sharedPause = { pre: preShared, start: sharedStart, end: sharedEnd, drift: sharedDrift, sample: sharedSample, log: sharedLog, resumed: sharedResumed, resumeEligibleMs: Math.round((sharedResumed.progress - sharedEnd.progress) * 12600) };
  check('c_desktop_shared_pause_freeze_fresh_anchor',
    sharedSample.state.howState === 'suspended' && sharedSample.state.howSharedPaused === 'true' && sharedSample.state.runtimePaused === 'true' && sharedSample.state.howPlaying === 'false' &&
      sharedDrift === 0 && sharedLog.states.length === 0 && sharedSample.state.canvases === 1 &&
      sharedResumed.howState === 'playing' && sharedResumed.howPlaying === 'true' && sharedResumed.progress > sharedEnd.progress &&
      out.desktop.sharedPause.resumeEligibleMs >= 450 && out.desktop.sharedPause.resumeEligibleMs <= 1400 && resumeDrift <= 500 &&
      sharedSample.appRaf.perFrameMax <= 1 && errD.length === 0,
    { pre: { state: preShared.howState, progress: preShared.progress }, start: { state: sharedStart.howState, progress: sharedStart.progress, runtimePaused: sharedStart.runtimePaused }, end: { state: sharedEnd.howState, progress: sharedEnd.progress }, drift: sharedDrift, stateTransitionsDuringSample: sharedLog.states.length, resumed: { state: sharedResumed.howState, progress: sharedResumed.progress, progressDeltaEligibleMs: out.desktop.sharedPause.resumeEligibleMs }, ...performanceDetail(sharedSample), errors: errD });

  // 8. Hidden/offscreen passage with playback intent (no forced scroll/no catch-up)
  // Current shared-pause release resumed playback intent; let it run briefly then scroll into hidden passage.
  await sleep(700);
  const beforeHidden = await snap(page, 'offscreen_before');
  await page.evaluate(`window.scrollTo(0, 1500)`);
  await waitFor(page, `(() => { const j = document.querySelector('[data-mascot-journey]'); const rt = document.querySelector('[data-mascot-journey-runtime]')?.firstElementChild; const h = document.querySelector('#how-it-works'); return j.dataset.mascotJourneyPhase === 'hidden' && rt?.dataset.suspended === 'true' && h.dataset.howPlaying !== 'true'; })()`, 15000, 'offscreen suspended');
  await sleep(dur(400));
  const offStart = await snap(page, 'offscreen_sample_start');
  const offLogMark = await mark(page, 'offscreen_sample');
  await startSample(page, dur(SAMPLE_MS)); await sleep(dur(SAMPLE_MS) + 250); const offSample = await endSample(page);
  const offEnd = await snap(page, 'offscreen_sample_end');
  const offLog = await logSince(page, offLogMark);
  const offDrift = Math.round(Math.abs((offEnd.progress - offStart.progress) * 1e6)) / 1e6;
  out.desktop.offscreen = { before: beforeHidden, start: offStart, end: offEnd, drift: offDrift, sample: offSample, log: offLog };
  check('c_desktop_hidden_offscreen_passage',
    offSample.state.phase === 'hidden' && offSample.state.runtimeSuspended === 'true' && offSample.state.canvases === 1 && offSample.state.howState !== 'playing' && offStart.howPlaying !== 'true' &&
      offDrift === 0 && offStart.y === offEnd.y && offEnd.y === 1500 && offLog.states.length === 0 &&
      offSample.appRaf.perFrameMax <= 1 && errD.length === 0,
    { before: { phase: beforeHidden.phase, state: beforeHidden.howState, progress: beforeHidden.progress }, start: { phase: offStart.phase, state: offStart.howState, suspended: offStart.runtimeSuspended, progress: offStart.progress, y: offStart.y }, end: { phase: offEnd.phase, state: offEnd.howState, progress: offEnd.progress, y: offEnd.y }, drift: offDrift, stateTransitionsDuringSample: offLog.states.length, ...performanceDetail(offSample), errors: errD });

  // Resume back at guide to confirm fresh anchor/no catch-up, then collect page global data.
  await page.evaluate(`window.scrollTo(0, ${geoD.guideY})`);
  await waitFor(page, `(() => { const j = document.querySelector('[data-mascot-journey]'); const h = document.querySelector('#how-it-works'); return j.dataset.mascotJourneyPhase === 'guide-idle' && h.dataset.howPlaying === 'true'; })()`, 20000, 'offscreen restore playing');
  await sleep(900);
  const offResumed = await snap(page, 'offscreen_resumed');
  out.desktop.offscreen.resumed = offResumed;
  out.desktop.offscreen.resumeEligibleMs = Math.round((offResumed.progress - offEnd.progress) * 12600);
  check('c_desktop_offscreen_resume_no_catchup',
    offResumed.howPlaying === 'true' && out.desktop.offscreen.resumeEligibleMs >= 450 && out.desktop.offscreen.resumeEligibleMs <= 2200,
    { pausedProgress: offEnd.progress, resumedProgress: offResumed.progress, resumeEligibleMs: out.desktop.offscreen.resumeEligibleMs, state: offResumed.howState });

  out.desktop.global = await page.evaluate(`(() => ({
    shifts: window.__perf.shifts,
    longtasks: window.__perf.longtasks.length,
    errors: [...window.__perf.errors],
    resources: performance.getEntriesByType('resource').map((r) => ({ name: r.name, transfer: r.transferSize, encoded: r.encodedBodySize, decoded: r.decodedBodySize, duration: Math.round(r.duration) })),
  }))()`);
  out.network.desktop = netD.list;
  out.network.desktopCheck = netCheck('desktop', netD.list);
  out.desktop.errors = errD;
  await page.close(); page = null;

  // ======================= MOBILE 390x844 coarse =======================
  page = await newPage();
  await page.enableDomains();
  const netM = attachNet(page);
  const errM = attachErrors(page);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: injectPerf });
  await page.setViewport(390, 844, { dpr: 1, coarse: true });
  await page.navigate(BASE, 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live' && document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 45000, 'mobile live+ready');
  out.mobile.env = await page.evaluate(`(() => {
    const gl2 = document.createElement('canvas').getContext('webgl2');
    const dbg = gl2 && gl2.getExtension('WEBGL_debug_renderer_info');
    return {
      userAgent: navigator.userAgent,
      hardwareConcurrency: navigator.hardwareConcurrency,
      webgl2: !!gl2,
      gpuVendor: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      gpuRenderer: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      viewport: [innerWidth, innerHeight],
      devicePixelRatio,
      coarse: matchMedia('(pointer: coarse)').matches,
    };
  })()`);
  await sleep(dur(1600));
  const geoM = await guideGeo(page);
  out.mobile.geom = geoM;
  console.log('mobile geom', geoM);
  // Visibility wait while active step offscreen (coarse mobile must not autoplay or force scroll)
  await page.evaluate(`window.scrollTo(0, ${geoM.waitY})`);
  await sleep(450);
  const mobileWaitMark = await mark(page, 'mobile_wait_click');
  await page.evaluate(`(() => {
    const h = document.querySelector('#how-it-works');
    const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
    tabs[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    const p = h.querySelectorAll('[role=tabpanel]')[0];
    p.querySelectorAll('.how-caption')[0].click();
  })()`);
  await sleep(300);
  const waitStart = await snap(page, 'mobile_wait_start');
  await sleep(dur(2500));
  const waitEnd = await snap(page, 'mobile_wait_end');
  const waitDrift = Math.round(Math.abs((waitEnd.progress - waitStart.progress) * 1e6)) / 1e6;

  // Scroll to final guide position and let explicit playback run.
  await page.evaluate(`window.scrollTo(0, ${geoM.guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'mobile guide settle');
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true'; })()`, 15000, 'mobile explicit play starts');
  await sleep(dur(1500));
  const mobileActiveMark = await mark(page, 'mobile_active_sample');
  const mobStart = await snap(page, 'mobile_sample_start');
  await startSample(page, dur(SAMPLE_MS));
  await sleep(dur(SAMPLE_MS) + 250);
  const mobSample = await endSample(page);
  const mobEnd = await snap(page, 'mobile_sample_end');
  const mobLog = await logSince(page, mobileActiveMark);
  const mobProgressDelta = Math.round((mobEnd.progress - mobStart.progress) * 100000) / 100000;
  const mobEligibleMs = Math.round(mobProgressDelta * 12600);
  const mobileSuspendedAtBoundary =
    mobEnd.howState === 'suspended' && mobEnd.howStep === 1 && mobEnd.howActiveVisible === 'false' &&
    Math.abs(mobEnd.progress - 1 / 3) < 0.00002 && mobLog.states.filter((s) => s.step === 1).length > 0;
  const mobileCompleted = mobEnd.howCompleted === 'true' && mobEnd.progress === 1;
  out.mobile.active = {
    waitStart, waitEnd, waitDrift,
    mobStart, mobEnd, mobProgressDelta, eligibleAdvanceMs: mobEligibleMs,
    sample: mobSample, log: mobLog,
    suspendedAtBoundary: mobileSuspendedAtBoundary,
    completedDuringSample: mobileCompleted,
  };
  check('c_mobile_visibility_wait_and_active_walkthrough',
    waitStart.howPlaying !== 'true' && waitEnd.howPlaying !== 'true' && waitDrift === 0 && waitEnd.y === waitStart.y &&
      waitStart.howState === 'suspended' && waitStart.howActiveVisible === 'false' &&
      mobSample.state.canvases === 1 && mobSample.state.scrollWidth === 390 &&
      mobEnd.y === mobStart.y && (mobileCompleted || mobileSuspendedAtBoundary) &&
      mobEligibleMs > 0 && mobStart.canvasBacking && mobEnd.canvasBacking &&
      errM.length === 0,
    { geom: geoM, waitStart: { phase: waitStart.phase, state: waitStart.howState, playing: waitStart.howPlaying, progress: waitStart.progress, y: waitStart.y, activeVisible: waitStart.howActiveVisible }, waitEnd: { progress: waitEnd.progress, y: waitEnd.y, state: waitEnd.howState }, waitDrift, mobStart: { progress: mobStart.progress, step: mobStart.howStep, scenario: mobStart.howScenario, y: mobStart.y, buffer: mobStart.runtimeBuffer, canvasBacking: mobStart.canvasBacking, suspended: mobStart.runtimeSuspended }, mobEnd: { progress: mobEnd.progress, step: mobEnd.howStep, scenario: mobEnd.howScenario, state: mobEnd.howState, playing: mobEnd.howPlaying, activeVisible: mobEnd.howActiveVisible, y: mobEnd.y, buffer: mobEnd.runtimeBuffer, canvasBacking: mobEnd.canvasBacking, suspended: mobEnd.runtimeSuspended }, mobProgressDelta, eligibleAdvanceMs: mobEligibleMs, suspendedAtBoundary: mobileSuspendedAtBoundary, completedDuringSample: mobileCompleted, ...performanceDetail(mobSample), errors: errM });

  // Complete the mobile walkthrough after bringing the next active step into view (fresh resume, no catch-up).
  // Scenario-change can be the latest guide reaction and replaces the brief
  // completion proud reaction. Replay scenario 0 and run to completion while
  // settled at the guide, so this profile verifies a genuine proud event.
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howScenario === '1' && h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true'; })()`, 12000, 'mobile scenario reset at guide');
  const mobileCompleteMark = await mark(page, 'mobile_complete_playback');
  const mobileCompletePlayStart = await snap(page, 'mobile_completion_play_start');
  await sleep(1200);
  // Keep the newly active mobile step visible at each boundary. Mobile playback
  // intentionally holds on an unseen step; scrolling to it opens a fresh anchor.
  for (const stepIndex of [1, 2]) {
    await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return +h.dataset.howStep === ${stepIndex} && (h.dataset.howState === 'suspended' || h.dataset.howActiveStepVisible === 'true'); })()`, 15000, `mobile completion step ${stepIndex} boundary`);
    const boundaryState = await page.evaluate(`(() => document.querySelector('#how-it-works').dataset.howState)()`);
    if (boundaryState === 'suspended') {
      await page.evaluate(`(() => { const h=document.querySelector('#how-it-works'); const panel=h.querySelectorAll('[role=tabpanel]')[+h.dataset.howScenario]; const active=panel.querySelectorAll('.how-step')[+h.dataset.howStep]; const target=Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,Math.round(active.getBoundingClientRect().top+scrollY-300))); window.scrollTo(0,target); })()`);
      await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return +h.dataset.howStep === ${stepIndex} && h.dataset.howState === 'playing' && h.dataset.howActiveStepVisible === 'true'; })()`, 12000, `mobile completion step ${stepIndex} visible`);
    }
  }
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 30000, 'mobile completion');
  const mobileCompleteWallMs = Date.now() - mobileCompleteMark.t;
  await sleep(1600);
  const mobileCompletedSnap = await snap(page, 'mobile_completed');
  const mobileCompleteLog = await logSince(page, mobileCompleteMark);
  const mobileCompleteSummary = summarizePlaybackLog(mobileCompleteMark, mobileCompleteLog);
  const expectedRemainingEligibleMs = Math.round((1 - (mobileCompleteSummary.playStart?.progress ?? mobileCompletePlayStart.progress)) * 12600);
  out.mobile.completion = {
    start: mobileCompletePlayStart,
    completed: mobileCompletedSnap,
    summary: mobileCompleteSummary,
    log: mobileCompleteLog,
    expectedRemainingEligibleMs,
    fromPlayStartToCompletedMs: mobileCompleteSummary.completionWallMs,
  };
  check('c_mobile_walkthrough_completion_no_catchup',
    mobileCompletedSnap.howCompleted === 'true' && mobileCompletedSnap.progress === 1 && mobileCompletedSnap.howStep === 2 &&
      mobileCompletedSnap.canvases === 1 && mobileCompletedSnap.scrollWidth === 390 &&
      mobileCompletedSnap.howState === 'complete' && errM.length === 0 &&
      mobileCompleteSummary.logicalCompletionMs === 12600 &&
      mobileCompleteSummary.statusCompleteCount === 1 &&
      mobileCompleteSummary.playStart !== null &&
      mobileCompleteSummary.completionWallMs !== null &&
      mobileCompleteSummary.completionWallMs >= expectedRemainingEligibleMs &&
      mobileCompleteSummary.completionWallMs <= expectedRemainingEligibleMs + 3000,
    { start: { progress: mobileCompletePlayStart.progress, step: mobileCompletePlayStart.howStep, state: mobileCompletePlayStart.howState, y: mobileCompletePlayStart.y }, completed: { progress: mobileCompletedSnap.progress, step: mobileCompletedSnap.howStep, state: mobileCompletedSnap.howState, y: mobileCompletedSnap.y }, summary: mobileCompleteSummary, expectedRemainingEligibleMs, mobileGuideProudEvents: mobileCompleteSummary.newProudSeqs.length, errors: errM });
  out.mobile.global = await page.evaluate(`(() => ({
    shifts: window.__perf.shifts,
    longtasks: window.__perf.longtasks.length,
    errors: [...window.__perf.errors],
    resources: performance.getEntriesByType('resource').map((r) => ({ name: r.name, transfer: r.transferSize, encoded: r.encodedBodySize, decoded: r.decodedBodySize, duration: Math.round(r.duration) })),
  }))()`);
  out.network.mobile = netM.list;
  out.network.mobileCheck = netCheck('mobile', netM.list);
  out.mobile.errors = errM;
  await page.close(); page = null;

  // ======================= REPEAT PRINCIPAL DESKTOP WALKTHROUGH =======================
  page = await newPage();
  await page.enableDomains();
  const netR = attachNet(page);
  const errR = attachErrors(page);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: injectPerf });
  await page.setViewport(1440, 900, { dpr: 1, coarse: false });
  await page.navigate(BASE, 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live' && document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 45000, 'repeat live+ready');
  await sleep(dur(2200));
  const geoR = await guideGeo(page);
  out.repeatDesktop.geom = geoR;
  await page.evaluate(`window.scrollTo(0, ${geoR.guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'repeat guide settled');
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howScenario === '1' && h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true' && h.dataset.howCompleted === 'false'; })()`, 12000, 'repeat pre-reset playing');
  const repeatMark = await mark(page, 'repeat_playback');
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howScenario === '0' && h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true' && h.dataset.howCompleted === 'false'; })()`, 12000, 'repeat play starts');
  await sleep(dur(400));
  const repeatStart = await snap(page, 'repeat_sample_start');
  await startSample(page, dur(SAMPLE_MS)); await sleep(dur(SAMPLE_MS) + 250); const repeatSample = await endSample(page);
  const repeatEnd = await snap(page, 'repeat_sample_end');
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 30000, 'repeat completion');
  await sleep(1800);
  const repeatCompleted = await snap(page, 'repeat_completed');
  const repeatLog = await logSince(page, repeatMark);
  const repeatSummary = summarizePlaybackLog(repeatMark, repeatLog);
  out.repeatDesktop.walkthrough = { start: repeatStart, sample: repeatSample, end: repeatEnd, completed: repeatCompleted, summary: repeatSummary, log: repeatLog };
  const repeatCheck = repeatSummary.completionWallMs !== null &&
    Math.abs(repeatSummary.completionWallMs - 12600) <= 100 &&
    repeatSummary.logicalCompletionMs === 12600 &&
    repeatSummary.complete?.progress === 1 && repeatSummary.complete?.step === 2 &&
    repeatSummary.newProudSeqs.length === 1 && repeatSummary.statusCompleteCount === 1 &&
    repeatCompleted.progress === 1 && repeatCompleted.howCompleted === 'true' &&
    perfActiveCheck(repeatSample, repeatSample.state.scrollWidth === 1440 && errR.length === 0);
  check('c_desktop_repeat_principal_walkthrough', repeatCheck, {
    start: { progress: repeatStart.progress, step: repeatStart.howStep, state: repeatStart.howState },
    end: { progress: repeatEnd.progress, step: repeatEnd.howStep, state: repeatEnd.howState },
    summary: repeatSummary,
    completed: { progress: repeatCompleted.progress, step: repeatCompleted.howStep, completed: repeatCompleted.howCompleted },
    ...performanceDetail(repeatSample),
    errors: errR,
  });
  out.repeatDesktop.global = await page.evaluate(`(() => ({
    shifts: window.__perf.shifts,
    longtasks: window.__perf.longtasks.length,
    errors: [...window.__perf.errors],
    resources: performance.getEntriesByType('resource').map((r) => ({ name: r.name, transfer: r.transferSize, encoded: r.encodedBodySize, decoded: r.decodedBodySize, duration: Math.round(r.duration) })),
  }))()`);
  out.network.repeatDesktop = netR.list;
  out.network.repeatDesktopCheck = netCheck('repeatDesktop', netR.list);
  out.repeatDesktop.errors = errR;
  await page.close(); page = null;

  // ======================= NETWORK / SHIFT / ERROR AGGREGATES =======================
  const checksForNet = [out.network.desktopCheck, out.network.mobileCheck, out.network.repeatDesktopCheck];
  out.network.external = checksForNet.flatMap((c) => c.external);
  out.network.failures = checksForNet.flatMap((c) => c.failures);
  out.network.coreAssets = { desktop: out.network.desktopCheck.core, mobile: out.network.mobileCheck.core, repeatDesktop: out.network.repeatDesktopCheck.core };
  const coreOnce = checksForNet.every((c) => c.core.filter((r) => /lunes-mascot-v1\.glb|lunes-clips-v1\.json|lunes-rig-v1\.json|runtime\./.test(r.url)).every((r) => r.count === 1));
  out.network.summary = checksForNet.map((c) => ({ label: c.label, requests: c.requests, totalEncodedBytes: c.totalEncodedBytes, coreCount: c.core.length }));
  check('c_network_assets_loopback_no_failures',
    out.network.external.length === 0 && out.network.failures.length === 0 && coreOnce && checksForNet.every((c) => c.requests > 5),
    { external: out.network.external, failures: out.network.failures, coreAssets: out.network.coreAssets, summary: out.network.summary });

  const allErrors = [...errD, ...errM, ...errR,
    ...(out.desktop.global?.errors || []), ...(out.mobile.global?.errors || []), ...(out.repeatDesktop.global?.errors || []),
    ...(granularPerfErrors(out))];
  out.allErrors = allErrors;
  check('c_no_browser_or_page_errors', allErrors.length === 0, { errors: allErrors });

  const shiftsAll = [...(out.desktop.global?.shifts || []), ...(out.mobile.global?.shifts || []), ...(out.repeatDesktop.global?.shifts || [])];
  const nonInput = shiftsAll.filter((s) => !s.hadRecentInput);
  out.layoutShifts = {
    desktop: out.desktop.global?.shifts || [],
    mobile: out.mobile.global?.shifts || [],
    repeatDesktop: out.repeatDesktop.global?.shifts || [],
    nonInputValue: Math.round(nonInput.reduce((a, b) => a + b.value, 0) * 100000) / 100000,
    nonInputCount: nonInput.length,
    sources: nonInput.flatMap((s) => s.sources.map((x) => ({ ...x, value: s.value }))).slice(0, 30),
  };
  check('c_layout_shift_sources_recorded',
    out.desktop.global && out.mobile.global && out.repeatDesktop.global && (out.layoutShifts.nonInputCount === 0 || out.layoutShifts.sources.length > 0),
    { nonInputCount: out.layoutShifts.nonInputCount, nonInputValue: out.layoutShifts.nonInputValue, sources: out.layoutShifts.sources.slice(0, 10) });

  // Aggregate target summary across active profiles (seek ~60fps, sustained >=30fps).
  const activeProfiles = [
    ['desktop_feature_carousel', out.desktop.featureCarousel?.sample],
    ['desktop_product_tabs', out.desktop.productTabs?.sample],
    ['desktop_transition', out.desktop.transition?.sample],
    ['desktop_walkthrough_playback', out.desktop.walkthrough?.playbackSample],
    ['desktop_walkthrough_replay', out.desktop.replay?.replaySample],
    ['desktop_rapid', out.desktop.rapid?.sample],
    ['mobile_active', out.mobile.active?.sample],
    ['repeat_desktop_walkthrough', out.repeatDesktop.walkthrough?.sample],
  ];
  out.targetSummary = {
    sustainThresholdFps: 30,
    targetFps: 60,
    profiles: activeProfiles.map(([name, s]) => ({
    name,
      meanFps: s?.meanFps ?? null,
      medianMs: s?.intervalMs?.median ?? null,
      p95Ms: s?.intervalMs?.p95 ?? null,
      maxMs: s?.intervalMs?.max ?? null,
      longTasksCount: s?.longTasks?.count ?? null,
      longTasksTotalMs: s?.longTasks?.totalMs ?? null,
      sustained30: s ? s.meanFps >= 30 && s.intervalMs.p95 <= 50 : false,
      near60: s ? s.meanFps >= 55 : false,
    })),
  };
  const sustainedPass = out.targetSummary.profiles.every((p) => p.sustained30);
  const near60Count = out.targetSummary.profiles.filter((p) => p.near60).length;
  check('c_hardware_performance_sustained_30fps', sustainedPass, { summary: out.targetSummary, near60Count, profileCount: out.targetSummary.profiles.length });
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  writeFileSync(`${OUT}/c-benchmark-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
}

function granularPerfErrors(result) {
  const errs = [];
  const add = (label, s) => { if (s?.perfErrors?.length) errs.push(...s.perfErrors.map((e) => label + ':' + e)); };
  add('desktop_carousel', result.desktop?.featureCarousel?.sample);
  add('desktop_tabs', result.desktop?.productTabs?.sample);
  add('desktop_transition', result.desktop?.transition?.sample);
  add('desktop_play', result.desktop?.walkthrough?.playbackSample);
  add('desktop_replay', result.desktop?.replay?.replaySample);
  add('desktop_rapid', result.desktop?.rapid?.sample);
  add('desktop_idle', result.desktop?.settledIdle?.sample);
  add('desktop_shared', result.desktop?.sharedPause?.sample);
  add('desktop_offscreen', result.desktop?.offscreen?.sample);
  add('mobile_active', result.mobile?.active?.sample);
  add('repeat_desktop', result.repeatDesktop?.walkthrough?.sample);
  return errs;
}
