import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-009a';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const HW_ARGS = [
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const out = {
  generatedAt: new Date().toISOString(),
  environment: {},
  frameRates: [],
  stall: {},
  checks: {},
  errors: [],
};
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1500)));
};

const preload = `
(() => {
  const nativeRAF = window.requestAnimationFrame.bind(window);
  let queue = new Map();
  let nextId = 1;
  let scheduled = false;
  let nextAt = 0;
  let frames = 0;
  window.__fps = 60;
  window.__rafFrames = 0;
  window.__stallUntil = 0;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    nativeRAF(tick);
  }
  function tick(ts) {
    scheduled = false;
    const t = performance.now();
    if (t < nextAt || t < window.__stallUntil) { schedule(); return; }
    const interval = 1000 / Math.max(1, window.__fps);
    nextAt = t + Math.max(0, interval - 2);
    frames++;
    window.__rafFrames = frames;
    const batch = [...queue.entries()];
    queue.clear();
    for (const [id, cb] of batch) {
      try { cb(ts); } catch (e) { setTimeout(() => { throw e; }, 0); }
    }
    if (queue.size) schedule();
  }
  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    queue.set(id, cb);
    schedule();
    return id;
  };
  window.cancelAnimationFrame = (id) => { queue.delete(id); };
})();
`;

const waitFor = async (p, fn, t = 40000, label = '') => {
  const s = Date.now();
  while (Date.now() - s < t) {
    if (await p.evaluate(fn)) return Date.now() - s;
    await sleep(50);
  }
  throw new Error('timeout ' + label);
};

const stateFn = `(() => {
  const s = document.querySelector('#how-it-works');
  const tabs = [...s.querySelectorAll('[role=tab]')];
  const j = document.querySelector('[data-mascot-journey]');
  const p = tabs[+s.dataset.howScenario];
  return {
    t: +performance.now().toFixed(1),
    scenario: +s.dataset.howScenario,
    step: +s.dataset.howStep,
    state: s.dataset.howState,
    playing: s.dataset.howPlaying,
    completed: s.dataset.howCompleted,
    suspended: s.dataset.howSuspended,
    progress: +(+(p?.style.getPropertyValue('--how-progress') || 0)).toFixed(5),
    seq: +s.dataset.howSequence,
    status: s.querySelector('[data-how-status]').textContent,
    proudSeq: +(j?.dataset.mascotJourneyGuideProudSeq || 0),
    proud: j?.dataset.mascotJourneyGuideProud,
    reactSeq: +(j?.dataset.mascotJourneyGuideReactionSeq || 0),
    react: j?.dataset.mascotJourneyGuideReaction,
    expr: j?.dataset.mascotJourneyExpression,
    tilt: document.querySelector('[data-mascot-journey-runtime]')?.style.transform || '',
    phase: j?.dataset.mascotJourneyPhase,
    hop: j?.dataset.mascotJourneyGuideHop,
    rafFrames: window.__rafFrames,
    log: window.__log ? {
      events: window.__log.events,
      statusMutations: window.__log.statusMutations,
      proud: window.__log.proud,
      react: window.__log.react,
    } : null,
  };
})()`;

let page;
try {
  await launchChrome(HW_ARGS);
  page = await newPage();
  await page.enableDomains();
  await page.setViewport(1440, 900);
  page.on('Runtime.exceptionThrown', (e) => out.errors.push('exception:' + e.exceptionDetails.text));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') out.errors.push('console:' + e.entry.text); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: preload });
  await page.navigate(BASE, 400);
  await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, 'how ready');
  out.environment = await page.evaluate(`(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      ua: navigator.userAgent,
      platform: navigator.platform,
      hardwareConcurrency: navigator.hardwareConcurrency,
      webgl2: !!gl,
      vendor: gl && dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      renderer: gl && dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      glVersion: gl ? gl.getParameter(gl.VERSION) : null,
    };
  })()`);
  // Runtime live before starting playback so mascot completion/reaction events are observable.
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 30000, 'runtime live');

  // Geometry for guide reveal-end scroll (selector visible, guide on screen).
  const geom = await page.evaluate(`(() => {
    const f = document.querySelector('[data-lens-showcase]').getBoundingClientRect();
    const s = document.querySelector('[data-how-scenarios]').getBoundingClientRect();
    return { frameTop: f.top + scrollY, selectorTop: s.top + scrollY, vh: innerHeight, maxScroll: document.documentElement.scrollHeight - innerHeight };
  })()`);
  const dw = Math.max(150, geom.vh * 0.28);
  const ds = geom.frameTop - geom.vh * 0.42;
  const de = ds + dw;
  const rs = Math.max(geom.selectorTop - geom.vh * 0.92, de + 24);
  const rsp = Math.max(1, Math.min(geom.vh * 0.38, geom.maxScroll - rs));
  const re = rs + rsp;
  out.environment.geometry = { ...geom, re };

  await page.evaluate(`(() => {
    window.__log = { events: [], statusMutations: 0, proud: [], react: [] };
    const s = document.querySelector('#how-it-works');
    const st = s.querySelector('[data-how-status]');
    const j = document.querySelector('[data-mascot-journey]');
    new MutationObserver(() => { window.__log.statusMutations++; }).observe(st, { childList: true, subtree: true, characterData: true });
    new MutationObserver(() => {
      window.__log.proud.push({ t: +performance.now().toFixed(1), seq: +(j.dataset.mascotJourneyGuideProudSeq || 0), proud: j.dataset.mascotJourneyGuideProud, expr: j.dataset.mascotJourneyExpression, completed: s.dataset.howCompleted, step: s.dataset.howStep });
    }).observe(j, { attributes: true, attributeFilter: ['data-mascot-journey-guide-proud', 'data-mascot-journey-guide-proud-seq'] });
    new MutationObserver(() => {
      window.__log.react.push({ t: +performance.now().toFixed(1), seq: +(j.dataset.mascotJourneyGuideReactionSeq || 0), react: j.dataset.mascotJourneyGuideReaction, expr: j.dataset.mascotJourneyExpression, step: s.dataset.howStep, tilt: document.querySelector('[data-mascot-journey-runtime]')?.style.transform || '' });
    }).observe(j, { attributes: true, attributeFilter: ['data-mascot-journey-guide-reaction', 'data-mascot-journey-guide-reaction-seq'] });
    new MutationObserver(() => {
      const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
      const cur = +s.dataset.howScenario;
      window.__log.events.push({
        t: +performance.now().toFixed(1),
        playing: s.dataset.howPlaying,
        completed: s.dataset.howCompleted,
        step: +s.dataset.howStep,
        state: s.dataset.howState,
        progress: +(+(tabs[cur]?.style.getPropertyValue('--how-progress') || 0)).toFixed(5),
        seq: +s.dataset.howSequence,
      });
    }).observe(s, { attributes: true, attributeFilter: ['data-how-playing', 'data-how-completed', 'data-how-step', 'data-how-state', 'data-how-sequence'] });
  })()`);

  const resetLog = () => page.evaluate(`(() => {
    window.__log.events = [];
    window.__log.statusMutations = 0;
    window.__log.proud = [];
    window.__log.react = [];
    window.__runFramesStart = window.__rafFrames;
    window.__runStart = performance.now();
  })()`);

  // Scroll to guide reveal end once; this triggers the one-time desktop autoplay.
  const fpsSequence = [60, 30, 15, 10, 5, 4];
  await page.evaluate(`window.__runFramesStart = window.__rafFrames; window.__runStart = performance.now(); window.__fps = ${fpsSequence[0]}; window.scrollTo(0, ${re + 3});`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'&&['settled','suppressed'].includes(document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop)`, 25000, 'guide settle run0');
  let run0ProudBaseline = 0;

  for (let runIndex = 0; runIndex < fpsSequence.length; runIndex += 1) {
    const fps = fpsSequence[runIndex];
    let proudBaseline = 0;
    if (runIndex === 0) {
      // Wait for the initial autoplay to start if not already completed.
      if (!(await page.evaluate(`window.__log.events.length > 0 || document.querySelector('#how-it-works').dataset.howCompleted==='true'`))) {
        await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`, 15000, 'autoplay start');
      }
      proudBaseline = run0ProudBaseline;
    } else {
      proudBaseline = await page.evaluate(`+(document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyGuideProudSeq || 0)`);
      await page.evaluate(`window.__fps = ${fps}`);
      await resetLog();
      await page.evaluate(`(() => {
        const s = document.querySelector('#how-it-works');
        const tabs = [...s.querySelectorAll('[role=tab]')];
        tabs[+s.dataset.howScenario].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      })()`);
      await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'&&document.querySelector('#how-it-works').dataset.howCompleted==='false'`, 8000, 'replay start ' + fps);
    }
    const startWall = Date.now();
    await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 40000, `completion ${fps}fps`);
    const wallMs = Date.now() - startWall;
    await sleep(120);
    const snap = await page.evaluate(stateFn);
    // Extract observer play start and completion timestamps.
    const events = snap.log?.events || [];
    const playEvent = events.find((e) => e.playing === 'true' && e.completed === 'false');
    const completeEvent = [...events].reverse().find((e) => e.completed === 'true');
    const completeT = completeEvent?.t ?? snap.t;
    const playT = playEvent?.t ?? (completeT - wallMs);
    const durationMs = Math.round((completeT - playT) * 10) / 10;
    const frameInterval = 1000 / fps;
    const rafDelta = snap.rafFrames - (await page.evaluate(`window.__runFramesStart ?? ${snap.rafFrames}`));
    const observedRafRate = durationMs > 0 ? Math.round((rafDelta / (durationMs / 1000)) * 10) / 10 : 0;
    const proudEntries = (snap.log?.proud || []).filter((p) => p.seq > proudBaseline);
    const uniqueProudSeq = [...new Set(proudEntries.map((p) => p.seq))];
    const row = {
      fps,
      frameIntervalMs: Math.round(frameInterval * 1000) / 1000,
      logicalEligibleMs: 12600,
      observedWallCompletionMs: durationMs,
      observedWallWaitMs: wallMs,
      presentationOverheadMs: Math.round((durationMs - 12600) * 10) / 10,
      withinOneFrame: durationMs >= 12600 - 30 && durationMs <= 12600 + frameInterval + 120,
      observedRafBatchRate: observedRafRate,
      step: snap.step,
      progress: snap.progress,
      state: snap.state,
      playing: snap.playing,
      completed: snap.completed,
      seq: snap.seq,
      status: snap.status,
      proudSeq: snap.proudSeq,
      proudCompletionEventCount: uniqueProudSeq.length,
      proudEntries: proudEntries.map((p) => ({ t: p.t, seq: p.seq, proud: p.proud, expr: p.expr })),
      events: events.map((e) => ({ t: e.t, playing: e.playing, completed: e.completed, step: e.step, state: e.state, progress: e.progress, seq: e.seq })),
    };
    out.frameRates.push(row);
    // Wait 400ms after completion and verify no auto replay/change.
    const holdBefore = await page.evaluate(stateFn);
    await sleep(400);
    const holdAfter = await page.evaluate(stateFn);
    check(
      `browser_fps_${fps}`,
      row.logicalEligibleMs === 12600 &&
        row.completed === 'true' &&
        row.progress === 1 &&
        row.step === 2 &&
        row.playing === 'false' &&
        row.withinOneFrame &&
        row.proudCompletionEventCount === 1 &&
        holdAfter.completed === 'true' &&
        holdAfter.progress === 1 &&
        holdAfter.step === 2 &&
        holdAfter.playing === 'false' &&
        holdAfter.seq === holdBefore.seq,
      row,
    );
  }

  // Long main-thread stall crossing multiple boundaries: one step reaction, one status announcement, completion once.
  await page.evaluate(`window.__fps = 30`);
  await sleep(450);
  await resetLog();
  const beforeStall = await page.evaluate(stateFn);
  await page.evaluate(`(() => {
    const s = document.querySelector('#how-it-works');
    const tabs = [...s.querySelectorAll('[role=tab]')];
    tabs[+s.dataset.howScenario].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  })()`);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'&&document.querySelector('#how-it-works').dataset.howCompleted==='false'`, 8000, 'stall replay start');
  await sleep(600);
  const preStall = await page.evaluate(stateFn);
  await page.evaluate(`(() => {
    window.__log.statusMutations = 0;
    window.__log.react = [];
    window.__log.events = [];
    window.__stallUntil = performance.now() + 9000;
    window.__stallStart = performance.now();
  })()`);
  await waitFor(page, `performance.now() > window.__stallUntil + 300`, 15000, 'stall release');
  await sleep(350);
  const postStall = await page.evaluate(stateFn);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 15000, 'stall completion');
  await sleep(150);
  const stallEnd = await page.evaluate(stateFn);
  const stallCompletionProudEvents = [
    ...new Set(
      (stallEnd.log?.proud || [])
        .filter((p) => p.seq > beforeStall.proudSeq && p.proud === 'active')
        .map((p) => p.seq),
    ),
  ];
  out.stall = {
    preStall: { t: preStall.t, step: preStall.step, progress: preStall.progress, seq: preStall.seq, reactSeq: preStall.reactSeq },
    postStall: {
      step: postStall.step,
      state: postStall.state,
      progress: postStall.progress,
      seq: postStall.seq,
      reactSeq: postStall.reactSeq,
      react: postStall.react,
      expr: postStall.expr,
      tilt: postStall.tilt,
      status: postStall.status,
      statusMutations: postStall.log.statusMutations,
      events: postStall.log.events,
      reactions: postStall.log.react,
    },
    stallEnd: { completed: stallEnd.completed, progress: stallEnd.progress, step: stallEnd.step, playing: stallEnd.playing, proudSeq: stallEnd.proudSeq, proudEvents: stallEnd.log?.proud || [] },
    sinceSeqDelta: postStall.seq - preStall.seq,
    stallStatusText: postStall.status,
    stallCompletionProudEvents,
  };
  check(
    'browser_long_stall_multiple_boundaries',
    postStall.step === 2 &&
      postStall.seq - preStall.seq === 1 &&
      postStall.expr === 'curious' &&
      String(postStall.tilt).includes('1.4') &&
      postStall.log.statusMutations <= 2 &&
      stallEnd.completed === 'true' &&
      stallEnd.progress === 1 &&
      stallEnd.step === 2 &&
      stallEnd.playing === 'false' &&
      stallCompletionProudEvents.length === 1,
    out.stall,
  );

  out.finalErrors = out.errors;
  check('browser_clock_no_errors', out.errors.length === 0, { errors: out.errors });
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  console.error('FATAL', e);
} finally {
  if (page) try { await page.close(); } catch {}
  await closeChrome();
  writeFileSync(`${OUT}/clock-browser-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
}
