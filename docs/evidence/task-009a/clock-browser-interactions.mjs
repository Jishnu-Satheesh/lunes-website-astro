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
const out = { generatedAt: new Date().toISOString(), checks: {}, environment: {}, errors: [] };
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)));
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
  function schedule() { if (scheduled) return; scheduled = true; nativeRAF(tick); }
  function tick(ts) {
    scheduled = false;
    const t = performance.now();
    if (t < nextAt || t < window.__stallUntil) { schedule(); return; }
    const interval = 1000 / Math.max(1, window.__fps);
    nextAt = t + Math.max(0, interval - 2);
    frames++; window.__rafFrames = frames;
    const batch = [...queue.entries()]; queue.clear();
    for (const [id, cb] of batch) { try { cb(ts); } catch (e) { setTimeout(() => { throw e; }, 0); } }
    if (queue.size) schedule();
  }
  window.requestAnimationFrame = (cb) => { const id = nextId++; queue.set(id, cb); schedule(); return id; };
  window.cancelAnimationFrame = (id) => { queue.delete(id); };
})();
`;
const waitFor = async (p, fn, t = 20000, label = '') => {
  const s = Date.now();
  while (Date.now() - s < t) {
    if (await p.evaluate(fn)) return Date.now() - s;
    await sleep(40);
  }
  throw new Error('timeout ' + label);
};
const snapFn = `(() => {
  const s = document.querySelector('#how-it-works');
  const tabs = [...s.querySelectorAll('[role=tab]')];
  const panels = [...s.querySelectorAll('[role=tabpanel]')];
  const cur = +s.dataset.howScenario;
  const panel = panels[cur];
  const activeStep = panel.querySelectorAll('.how-step')[+s.dataset.howStep];
  const ar = activeStep?.getBoundingClientRect();
  return {
    t: +performance.now().toFixed(1),
    y: Math.round(scrollY),
    scenario: cur,
    step: +s.dataset.howStep,
    state: s.dataset.howState,
    playing: s.dataset.howPlaying,
    suspended: s.dataset.howSuspended,
    intent: s.dataset.howIntent,
    userPaused: s.dataset.howUserPaused,
    completed: s.dataset.howCompleted,
    activeVisible: s.dataset.howActiveStepVisible,
    autoplay: s.dataset.howAutoplay,
    mode: s.dataset.howMode,
    sharedPaused: s.dataset.howSharedPaused,
    docVisible: s.dataset.howDocumentVisible,
    seq: +s.dataset.howSequence,
    progress: +(+(tabs[cur]?.style.getPropertyValue('--how-progress') || 0)).toFixed(5),
    selected: tabs.map(t => t.getAttribute('aria-selected')),
    currentCaptions: [...panel.querySelectorAll('.how-caption')].map(c => c.getAttribute('aria-current')),
    activeSteps: [...panel.querySelectorAll('.how-step')].map(x => x.dataset.active),
    status: s.querySelector('[data-how-status]').textContent,
    activeTop: ar ? +ar.top.toFixed(1) : null,
    activeBottom: ar ? +ar.bottom.toFixed(1) : null,
    scrollW: document.documentElement.scrollWidth,
    innerW: innerWidth,
    transitions: {
      scenario: getComputedStyle(tabs[cur]).transitionDuration,
      demo: getComputedStyle(panel.querySelector('.how-demo')).transitionDuration,
    },
  };
})()`;
let page;
const clickTab = (p, i) => p.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[${i}].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
const clickCaption = (p, j) => p.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const panel=s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario]; panel.querySelectorAll('.how-caption')[${j}].click(); })()`);
try {
  await launchChrome(HW_ARGS);
  // ---------------- Desktop interactions ----------------
  page = await newPage();
  await page.enableDomains();
  await page.setViewport(1440, 900);
  page.on('Runtime.exceptionThrown', (e) => out.errors.push('exception:' + e.exceptionDetails.text));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') out.errors.push('console:' + e.entry.text); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: preload });
  await page.navigate(BASE, 350);
  await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, 'desktop ready');
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 30000, 'desktop runtime live');
  const geom = await page.evaluate(`(() => {
    const f = document.querySelector('[data-lens-showcase]').getBoundingClientRect();
    const s = document.querySelector('[data-how-scenarios]').getBoundingClientRect();
    return { frameTop: f.top + scrollY, selectorTop: s.top + scrollY, vh: innerHeight, maxScroll: document.documentElement.scrollHeight - innerHeight };
  })()`);
  const dw = Math.max(150, geom.vh * 0.28), ds = geom.frameTop - geom.vh * 0.42, de = ds + dw;
  const rs = Math.max(geom.selectorTop - geom.vh * 0.92, de + 24);
  const rsp = Math.max(1, Math.min(geom.vh * 0.38, geom.maxScroll - rs));
  const re = rs + rsp;
  out.environment.desktop = { ...geom, re };
  await page.evaluate(`window.__fps = 10; window.scrollTo(0, ${re + 3});`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'&&['settled','suppressed'].includes(document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop)`, 25000, 'desktop guide settle');
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 30000, 'autoplay complete for reset').catch(() => {});
  // Reset to a known fresh scenario via selecting scenario 1 (Run a campaign).
  await clickTab(page, 1);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'&&document.querySelector('#how-it-works').dataset.howScenario==='1'`, 5000, 'scenario1 playing');

  // 1. Pause / resume with 10fps rendering.
  await sleep(700);
  const p1 = await page.evaluate(snapFn);
  await clickTab(page, 1); // pause current playing scenario
  await sleep(180);
  const pausedA = await page.evaluate(snapFn);
  await sleep(900);
  const pausedB = await page.evaluate(snapFn);
  await clickTab(page, 1); // resume
  await sleep(650);
  const resumed = await page.evaluate(snapFn);
  const pauseDrift = Math.abs(pausedB.progress - pausedA.progress);
  const resumeAdvanceMs = Math.round((resumed.progress - pausedB.progress) * 12600);
  const pauseDetail = {
    before: { progress: p1.progress, state: p1.state, y: p1.y },
    pausedA: { progress: pausedA.progress, state: pausedA.state, playing: pausedA.playing, userPaused: pausedA.userPaused, y: pausedA.y },
    pausedB: { progress: pausedB.progress, state: pausedB.state, y: pausedB.y },
    resumed: { progress: resumed.progress, state: resumed.state, playing: resumed.playing, y: resumed.y },
    pauseDrift,
    resumeAdvanceMs,
  };
  out.pauseResume = pauseDetail;
  check('desktop_pause_resume_retains_position_no_drift', pausedA.state === 'paused' && pausedA.playing === 'false' && pausedA.userPaused === 'true' && pauseDrift === 0 && resumed.playing === 'true' && resumeAdvanceMs > 300 && resumeAdvanceMs < 1100 && resumed.y === pausedA.y && p1.y === pausedA.y, pauseDetail);

  // 2. Pause during a delayed frame (stall prevents rAF; pause event commits only to event time).
  const beforeStallPause = await page.evaluate(snapFn);
  await page.evaluate(`window.__stallUntil = performance.now() + 1500`);
  await sleep(240);
  await clickTab(page, 1); // pause while frame is delayed
  await sleep(1600); // let the stall window pass; no stale frame may advance elapsed
  const delayedPauseA = await page.evaluate(snapFn);
  await sleep(400);
  const delayedPauseB = await page.evaluate(snapFn);
  const delayedPauseAdvanceMs = Math.round((delayedPauseA.progress - beforeStallPause.progress) * 12600);
  const delayedPauseDetail = {
    before: { progress: beforeStallPause.progress, state: beforeStallPause.state },
    paused: { progress: delayedPauseA.progress, state: delayedPauseA.state, playing: delayedPauseA.playing, seq: delayedPauseA.seq },
    later: { progress: delayedPauseB.progress, state: delayedPauseB.state },
    advanceMs: delayedPauseAdvanceMs,
    driftAfter: Math.abs(delayedPauseB.progress - delayedPauseA.progress),
  };
  out.delayedPause = delayedPauseDetail;
  check('desktop_pause_during_delayed_frame', beforeStallPause.playing === 'true' && delayedPauseA.state === 'paused' && delayedPauseA.playing === 'false' && delayedPauseAdvanceMs >= 0 && delayedPauseAdvanceMs < 500 && delayedPauseDetail.driftAfter === 0, delayedPauseDetail);
  await clickTab(page, 1); // resume
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`, 5000, 'resume after delayed pause');

  // 3. Hidden-document intervals accumulate no elapsed time; no catch-up on return.
  await sleep(300);
  const preHidden = await page.evaluate(snapFn);
  await page.evaluate(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(250);
  const hiddenA = await page.evaluate(snapFn);
  await sleep(1100);
  const hiddenB = await page.evaluate(snapFn);
  await page.evaluate(`(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(750);
  const afterHidden = await page.evaluate(snapFn);
  const hiddenDrift = Math.abs(hiddenB.progress - hiddenA.progress);
  const hiddenReturnMs = Math.round((afterHidden.progress - hiddenB.progress) * 12600);
  const hiddenDetail = {
    pre: { progress: preHidden.progress, state: preHidden.state },
    hiddenA: { progress: hiddenA.progress, state: hiddenA.state, suspended: hiddenA.suspended, docVisible: hiddenA.docVisible },
    hiddenB: { progress: hiddenB.progress, state: hiddenB.state },
    afterHidden: { progress: afterHidden.progress, state: afterHidden.state, playing: afterHidden.playing, docVisible: afterHidden.docVisible },
    hiddenDrift,
    returnElapsedMs: hiddenReturnMs,
  };
  out.hidden = hiddenDetail;
  check('desktop_hidden_document_freeze_no_catchup', hiddenA.state === 'suspended' && hiddenA.docVisible === 'false' && hiddenDrift === 0 && afterHidden.playing === 'true' && afterHidden.docVisible === 'true' && hiddenReturnMs > 250 && hiddenReturnMs < 1100, hiddenDetail);

  // 4. Offscreen suspension (scroll away) freezes and resumes fresh without forced scroll.
  await sleep(300);
  const preOff = await page.evaluate(snapFn);
  await page.evaluate(`window.scrollTo(0, 200)`);
  await sleep(350);
  const offA = await page.evaluate(snapFn);
  await sleep(800);
  const offB = await page.evaluate(snapFn);
  await page.evaluate(`window.scrollTo(0, ${re + 3})`);
  await sleep(800);
  const backOn = await page.evaluate(snapFn);
  const offDrift = Math.abs(offB.progress - offA.progress);
  const offReturnMs = Math.round((backOn.progress - offB.progress) * 12600);
  const offDetail = {
    pre: { progress: preOff.progress, state: preOff.state, y: preOff.y },
    away: { y: offA.y, progress: offA.progress, state: offA.state, suspended: offA.suspended, playing: offA.playing },
    awayLater: { y: offB.y, progress: offB.progress, state: offB.state },
    back: { y: backOn.y, progress: backOn.progress, state: backOn.state, playing: backOn.playing, targetY: Math.round(re + 3) },
    drift: offDrift,
    returnElapsedMs: offReturnMs,
  };
  out.offscreen = offDetail;
  check('desktop_offscreen_suspension_no_catchup_no_forced_scroll', offA.playing === 'false' && offA.state === 'suspended' && offDrift === 0 && backOn.playing === 'true' && backOn.y === Math.round(re + 3) && offReturnMs > 250 && offReturnMs < 1200, offDetail);

  // 5. Manual step selection starts from the corresponding third and resets elapsed.
  await clickCaption(page, 2);
  await sleep(150);
  const step2Start = await page.evaluate(snapFn);
  await sleep(500);
  const step2Later = await page.evaluate(snapFn);
  await clickCaption(page, 1);
  await sleep(150);
  const step1Start = await page.evaluate(snapFn);
  await sleep(400);
  const step1Later = await page.evaluate(snapFn);
  const manualDetail = {
    step2Start: { step: step2Start.step, progress: step2Start.progress, state: step2Start.state, captions: step2Start.currentCaptions, active: step2Start.activeSteps },
    step2Later: { step: step2Later.step, progress: step2Later.progress },
    step1Start: { step: step1Start.step, progress: step1Start.progress, state: step1Start.state, captions: step1Start.currentCaptions, active: step1Start.activeSteps },
    step1Later: { step: step1Later.step, progress: step1Later.progress },
  };
  out.manualStep = manualDetail;
  check(
    'desktop_manual_step_selection_resets',
    step2Start.step === 2 && step2Start.progress >= 0.66666 && step2Start.progress <= 0.692 &&
      step2Later.progress > step2Start.progress &&
      step1Start.step === 1 && step1Start.progress >= 0.33332 && step1Start.progress <= 0.358 &&
      step1Later.progress > step1Start.progress &&
      step1Start.currentCaptions[1] === 'step' && step1Start.activeSteps[1] === 'true',
    manualDetail,
  );

  // 6. Rapid scenario replacement + caption selection: deterministic final state, no leaked elapsed total.
  await clickTab(page, 1); // pause so actions start from stable paused state? select other scenario starts anyway
  const rapid = await page.evaluate(`(async () => {
    const s = document.querySelector('#how-it-works');
    const tabs = [...s.querySelectorAll('[role=tab]')];
    const seq = [];
    for (const i of [0, 2, 1, 0, 2]) {
      tabs[i].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      seq.push({ i, scenario: +s.dataset.howScenario, step: +s.dataset.howStep, state: s.dataset.howState });
      await new Promise(r => setTimeout(r, 35));
    }
    const p = s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario];
    p.querySelectorAll('.how-caption')[1].click();
    await new Promise(r => setTimeout(r, 140));
    return {
      seq,
      snapshot: {
        scenario: +s.dataset.howScenario, step: +s.dataset.howStep, state: s.dataset.howState,
        playing: s.dataset.howPlaying, selected: tabs.map(t => t.getAttribute('aria-selected')),
        progress: +(+(tabs[+s.dataset.howScenario].style.getPropertyValue('--how-progress') || 0)).toFixed(5),
        currentCaptions: [...p.querySelectorAll('.how-caption')].map(c => c.getAttribute('aria-current')),
        seq: +s.dataset.howSequence,
      },
    };
  })()`);
  out.rapid = rapid;
  check(
    'desktop_rapid_scenario_step_selection',
    rapid.snapshot.scenario === 2 && rapid.snapshot.step === 1 &&
      rapid.snapshot.selected[2] === 'true' &&
      rapid.snapshot.progress >= 0.33332 && rapid.snapshot.progress <= 0.36 &&
      rapid.snapshot.currentCaptions[1] === 'step',
    rapid,
  );

  // 7. Reduced motion change during playback stops statically and never auto-resumes on release.
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`, 5000, 'before reduced playing');
  await sleep(250);
  const preReduced = await page.evaluate(snapFn);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await sleep(250);
  const reducedA = await page.evaluate(snapFn);
  await sleep(600);
  const reducedB = await page.evaluate(snapFn);
  // Static selection works while reduced.
  await clickCaption(page, 0);
  await sleep(160);
  const staticSelect = await page.evaluate(snapFn);
  await sleep(400);
  const staticSelectLater = await page.evaluate(snapFn);
  await page.send('Emulation.setEmulatedMedia', { features: [] });
  await sleep(600);
  const afterRelease = await page.evaluate(snapFn);
  const reducedDetail = {
    pre: { step: preReduced.step, progress: preReduced.progress, state: preReduced.state },
    reducedA: { step: reducedA.step, progress: reducedA.progress, state: reducedA.state, playing: reducedA.playing, mode: reducedA.mode, transitions: reducedA.transitions },
    reducedB: { progress: reducedB.progress, state: reducedB.state },
    staticSelect: { step: staticSelect.step, progress: staticSelect.progress, state: staticSelect.state, playing: staticSelect.playing },
    staticSelectLater: { progress: staticSelectLater.progress, state: staticSelectLater.state },
    afterRelease: { progress: afterRelease.progress, state: afterRelease.state, playing: afterRelease.playing, mode: afterRelease.mode },
  };
  out.reduced = reducedDetail;
  check(
    'desktop_reduced_motion_change_during_playback',
    preReduced.playing === 'true' &&
      reducedA.state === 'static' && reducedA.playing === 'false' && reducedA.mode === 'reduced' &&
      Math.abs(reducedA.progress - reducedA.step / 3) < 0.00002 &&
      reducedA.progress === reducedB.progress &&
      staticSelect.step === 0 && staticSelect.progress === 0 && staticSelect.state === 'static' && staticSelect.playing === 'false' &&
      staticSelectLater.progress === 0 &&
      afterRelease.playing === 'false' && afterRelease.progress === 0,
    reducedDetail,
  );
  out.desktopErrors = out.errors.slice();
  await page.close();
  page = null;

  // ---------------- Mobile next-step visibility suspension ----------------
  page = await newPage();
  await page.enableDomains();
  await page.setViewport(390, 844, { coarse: true });
  page.on('Runtime.exceptionThrown', (e) => out.errors.push('mobile exception:' + e.exceptionDetails.text));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') out.errors.push('mobile console:' + e.entry.text); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: preload });
  await page.navigate(BASE, 350);
  await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, 'mobile ready');
  const mobileSetup = await page.evaluate(`(() => {
    const s = document.querySelector('#how-it-works');
    const panel = s.querySelectorAll('[role=tabpanel]')[0];
    const steps = [...panel.querySelectorAll('.how-step')];
    const r0 = steps[0].getBoundingClientRect();
    const r1 = steps[1].getBoundingClientRect();
    const doc0 = r0.top + scrollY;
    const doc1 = r1.top + scrollY;
    const h = steps[0].getBoundingClientRect().height;
    // Place step 01 in view with step 02 below the viewport bottom threshold.
    let y = Math.max(0, doc0 - 450);
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    y = Math.min(y, maxScroll);
    window.scrollTo(0, y);
    return { doc0, doc1, stepHeight: h, y, maxScroll, vh: innerHeight };
  })()`);
  await sleep(400);
  const mobilePos = await page.evaluate(`(() => {
    const s = document.querySelector('#how-it-works');
    const panel = s.querySelectorAll('[role=tabpanel]')[0];
    const steps = [...panel.querySelectorAll('.how-step')];
    const r0 = steps[0].getBoundingClientRect();
    const r1 = steps[1].getBoundingClientRect();
    const header = document.querySelector('[data-site-header]')?.getBoundingClientRect().bottom || 64;
    return { y: Math.round(scrollY), r0: { top: +r0.top.toFixed(1), bottom: +r0.bottom.toFixed(1) }, r1: { top: +r1.top.toFixed(1), bottom: +r1.bottom.toFixed(1) }, vh: innerHeight, header: +header.toFixed(1), scrollW: document.documentElement.scrollWidth };
  })()`);
  const step0Visible = mobilePos.r0.bottom > mobilePos.header + 12 && mobilePos.r0.top < mobilePos.vh - 36;
  const step1Hidden = !(mobilePos.r1.bottom > mobilePos.header + 12 && mobilePos.r1.top < mobilePos.vh - 36);
  await page.evaluate(`window.__fps = 4;`);
  await clickTab(page, 0);
  await clickCaption(page, 0);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howStep==='1'`, 9000, 'mobile step1 boundary');
  await sleep(120);
  const stepBoundary = await page.evaluate(snapFn);
  await sleep(900);
  const stepBoundaryLater = await page.evaluate(snapFn);
  // Scroll step 02 into view and let it resume.
  await page.evaluate(`(() => {
    const s = document.querySelector('#how-it-works');
    const panel = s.querySelectorAll('[role=tabpanel]')[0];
    const r = panel.querySelectorAll('.how-step')[1].getBoundingClientRect();
    window.scrollTo(0, Math.max(0, r.top + scrollY - 300));
  })()`);
  await page.evaluate(`window.__fps = 60;`);
  await sleep(750);
  const mobileResumed = await page.evaluate(snapFn);
  const mobileDetail = {
    setup: mobileSetup,
    position: mobilePos,
    step0Visible,
    step1Hidden,
    boundary: { y: stepBoundary.y, step: stepBoundary.step, state: stepBoundary.state, suspended: stepBoundary.suspended, playing: stepBoundary.playing, progress: stepBoundary.progress, activeVisible: stepBoundary.activeVisible, seq: stepBoundary.seq, status: stepBoundary.status },
    boundaryLater: { y: stepBoundaryLater.y, step: stepBoundaryLater.step, progress: stepBoundaryLater.progress, state: stepBoundaryLater.state },
    resumed: { y: mobileResumed.y, step: mobileResumed.step, state: mobileResumed.state, playing: mobileResumed.playing, progress: mobileResumed.progress, activeVisible: mobileResumed.activeVisible, scrollW: mobileResumed.scrollW },
    boundaryToLaterDrift: Math.abs(stepBoundaryLater.progress - stepBoundary.progress),
  };
  out.mobile = mobileDetail;
  check(
    'mobile_next_step_visibility_suspension_zero_unseen_time',
    step0Visible && step1Hidden &&
      stepBoundary.step === 1 && stepBoundary.state === 'suspended' && stepBoundary.suspended === 'true' && stepBoundary.playing === 'false' &&
      stepBoundary.progress <= 1 / 3 + 0.00002 && stepBoundary.progress >= 1 / 3 - 0.00002 &&
      stepBoundary.y === mobilePos.y && stepBoundaryLater.y === mobilePos.y &&
      mobileDetail.boundaryToLaterDrift === 0 &&
      mobileResumed.state === 'playing' && mobileResumed.playing === 'true' &&
      mobileResumed.progress > stepBoundary.progress + 0.02 && mobileResumed.progress < stepBoundary.progress + 0.12 &&
      mobileResumed.scrollW === 390,
    mobileDetail,
  );
  out.errors = out.errors;
  check('clock_browser_interactions_no_errors', out.errors.length === 0, { errors: out.errors });
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  console.error('FATAL', e);
} finally {
  if (page) try { await page.close(); } catch {}
  await closeChrome();
  writeFileSync(`${OUT}/clock-browser-interactions-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
}
