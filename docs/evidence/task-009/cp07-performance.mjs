import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-009';
const QUICK = process.argv.includes('--quick');
const M = QUICK ? 0.08 : 1;
const dur = (ms) => Math.max(900, Math.round(ms * M));
const out = { meta: {}, checks: {}, desktop: {}, mobile: {}, network: {}, payload: {}, notes: ['Sampler wraps requestAnimationFrame to count app callbacks/frame; sampler itself uses the unwrapped native rAF.', 'Runtime backing-buffer size is read from runtime root dataset; unchanged MascotRuntime measures its transformed bounding box after resize, so buffers can exceed nominal 137/103 CSS square while tilted (e.g. 108x108 at mid-reveal).', 'Software SwiftShader headless environment; viewport/touch/media emulation only, no physical mobile or hardware-GPU or field CWV claim.'] };
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1200)));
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
          const j = document.querySelector('[data-mascot-journey]');
          const h = document.querySelector('#how-it-works');
          const rt = document.querySelector('[data-mascot-journey-runtime]')?.firstElementChild;
          const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
          const progress = h ? (parseFloat(tabs[+h.dataset.howScenario]?.style.getPropertyValue('--how-progress') || '0') || 0) : null;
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
            state: {
              y: Math.round(scrollY),
              phase: j?.dataset.mascotJourneyPhase || null,
              anchor: j?.dataset.mascotJourneyState || null,
              visible: j?.dataset.mascotJourneyVisible || null,
              guideHop: j?.dataset.mascotJourneyGuideHop || null,
              howState: h?.dataset.howState || null,
              howScenario: h ? +h.dataset.howScenario : null,
              howStep: h ? +h.dataset.howStep : null,
              howPlaying: h?.dataset.howPlaying || null,
              howAutoplay: h?.dataset.howAutoplay || null,
              howCompleted: h?.dataset.howCompleted || null,
              howActiveVisible: h?.dataset.howActiveStepVisible || null,
              progress: progress === null ? null : Math.round(progress * 100000) / 100000,
              canvases: document.querySelectorAll('.lunes-runtime__canvas').length,
              runtimeBuffer: rt?.dataset.buffer || null,
              runtimeSuspended: rt?.dataset.suspended || null,
              runtimePaused: rt?.dataset.paused || null,
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth,
              devicePixelRatio,
            },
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

const waitFor = async (page, expr, timeout = 35000, label = '') => {
  const s = Date.now();
  while (Date.now() - s < timeout) {
    if (await page.evaluate(expr)) return Date.now() - s;
    await sleep(80);
  }
  throw new Error('timeout ' + label);
};
const snap = (page, label, extra = '') => page.evaluate(`(()=>{
  const j=document.querySelector('[data-mascot-journey]'),h=document.querySelector('#how-it-works');
  const rt=document.querySelector('[data-mascot-journey-runtime]')?.firstElementChild;
  const tabs=[...document.querySelectorAll('#how-it-works [role=tab]')];
  const progress=h?parseFloat(tabs[+h.dataset.howScenario]?.style.getPropertyValue('--how-progress')||'0')||0:0;
  return {label:${JSON.stringify(label)},wall:Math.round(performance.now()),y:Math.round(scrollY),phase:j?.dataset.mascotJourneyPhase||null,zone:j?.dataset.mascotJourneyZone||null,anchor:j?.dataset.mascotJourneyState||null,guideHop:j?.dataset.mascotJourneyGuideHop||null,hops:+j?.dataset.mascotJourneyGuideHops||0,settles:+j?.dataset.mascotJourneyGuideSettles||0,guideQ:+j?.dataset.mascotJourneyGuideQ||0,howState:h?.dataset.howState||null,scenario:h?+h.dataset.howScenario:null,step:h?+h.dataset.howStep:null,playing:h?.dataset.howPlaying||null,completed:h?.dataset.howCompleted||null,autoplay:h?.dataset.howAutoplay||null,activeVisible:h?.dataset.howActiveStepVisible||null,progress:Math.round(progress*100000)/100000,canvases:document.querySelectorAll('.lunes-runtime__canvas').length,buffer:rt?.dataset.buffer||null,suspended:rt?.dataset.suspended||null,lensSelected:document.querySelector('[data-product-tabs]')?.dataset.lensSelected||null,scrollWidth:document.documentElement.scrollWidth,innerWidth${extra ? ',' + extra : ''}};
})()`);
const startSample = async (page, ms) => {
  await page.evaluate(`window.__samplePromise = window.__beginSample(${ms}); true`);
};
const endSample = (page) => page.evaluate(`window.__samplePromise`);
const animScroll = (page, to, ms) => page.evaluate(`new Promise(resolve=>{const from=window.scrollY,to=${to},dur=${ms},t0=performance.now();const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;const step=(now)=>{const p=Math.min(1,(now-t0)/dur);window.scrollTo(0,from+(to-from)*ease(p));if(p<1)window.__nativeRAF(step);else resolve(true);};window.__nativeRAF(step);})`);
const guideGeo = (page) => page.evaluate(`(()=>{const f=document.querySelector('[data-lens-showcase]').getBoundingClientRect(),s=document.querySelector('[data-how-scenarios]').getBoundingClientRect();const frameTop=f.top+scrollY,selectorTop=s.top+scrollY,vh=innerHeight,maxScroll=document.documentElement.scrollHeight-innerHeight;const dw=Math.max(150,vh*.28),ds=frameTop-vh*.42,de=ds+dw,rs=Math.max(selectorTop-vh*.92,de+24),rsp=Math.max(1,Math.min(vh*.38,maxScroll-rs)),re=rs+rsp;return{frameTop:Math.round(frameTop),selectorTop:Math.round(selectorTop),vh,maxScroll:Math.round(maxScroll),lensY:Math.max(0,Math.round(frameTop+250)),dw:Math.round(dw),ds:Math.round(ds),de:Math.round(de),rs:Math.round(rs),rsp:Math.round(rsp),re:Math.round(re),guideY:Math.round(Math.min(maxScroll,re+3)),waitY:Math.round(Math.min(maxScroll,rs+10))};})()`);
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
const summarizeLoops = (s) => s ? { meanFps: s.meanFps, intervalMs: s.intervalMs, longTasks: s.longTasks, appRaf: s.appRaf, buffer: s.state.runtimeBuffer, canvases: s.state.canvases } : null;
const attachErrors = (page) => {
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || '')));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(e.entry.text); });
  return errors;
};

let page;
try {
  await launchChrome(['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2']);
  // ---------------- Desktop ----------------
  page = await newPage();
  await page.enableDomains();
  const netD = attachNet(page);
  const errD = attachErrors(page);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: injectPerf });
  await page.setViewport(1440, 900);
  out.meta.browser = await page.send('Browser.getVersion');
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 40000, 'desktop live');
  out.meta.env = await page.evaluate(`(()=>{const c=document.createElement('canvas');const gl=c.getContext('webgl2');const dbg=gl&&gl.getExtension('WEBGL_debug_renderer_info');return{userAgent:navigator.userAgent,platform:navigator.platform,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory??null,gpuRenderer:gl&&dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,gpuVendor:gl&&dbg?gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL):null,glVersion:gl?gl.getParameter(gl.VERSION):null,viewport:[innerWidth,innerHeight],devicePixelRatio,quickMode:${QUICK}}})()`);
  await sleep(dur(2200));
  const geoD = await guideGeo(page);
  out.desktop.geom = geoD;
  console.log('desktop geom', geoD);

  // 1. Gallery active
  await page.evaluate(`window.scrollTo(0,3900)`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='gallery'`, 15000, 'gallery phase');
  await sleep(dur(1800));
  const galPre = await snap(page, 'gallery_before');
  await startSample(page, dur(30000)); await sleep(dur(30000) + 250); const galSample = await endSample(page);
  const galPost = await snap(page, 'gallery_after');
  out.desktop.gallery = { pre: galPre, post: galPost, sample: galSample };
  check('perf_desktop_gallery_active', galSample.state.canvases === 1 && galSample.state.phase === 'gallery' && galSample.state.runtimeSuspended === 'false' && galSample.intervalCount > 5 && errD.length === 0, { pre: galPre, post: galPost, metrics: summarizeLoops(galSample), errors: errD });

  // 2. Product Tabs active
  await page.evaluate(`window.scrollTo(0,5050)`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='lens-idle'`, 15000, 'lens idle');
  await page.evaluate(`document.querySelectorAll('[data-product-tabs] [data-lens-tab]')[2].click()`);
  await sleep(dur(1500));
  const lensPre = await snap(page, 'lens_before');
  await startSample(page, dur(30000)); await sleep(dur(30000) + 250); const lensSample = await endSample(page);
  const lensPost = await snap(page, 'lens_after');
  out.desktop.lens = { pre: lensPre, post: lensPost, sample: lensSample };
  check('perf_desktop_product_tabs_active', lensSample.state.canvases === 1 && lensSample.state.phase === 'lens-idle' && lensSample.state.runtimeSuspended === 'false' && lensSample.intervalCount > 5 && errD.length === 0, { pre: lensPre, post: lensPost, metrics: summarizeLoops(lensSample), errors: errD });

  // 3. Product Lens -> How It Works -> reverse Product Lens with selection change
  const transT0 = Date.now();
  await startSample(page, dur(30000));
  const transTimeline = [await snap(page, 'transition_start')];
  await animScroll(page, geoD.guideY, dur(2800));
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'&&document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'transition guide settle');
  transTimeline.push(await snap(page, 'transition_guide_arrived', 'elapsed:' + (Date.now() - transT0)));
  const remainingHold = Math.max(0, dur(20000) - (Date.now() - transT0));
  await sleep(remainingHold);
  transTimeline.push(await snap(page, 'transition_guide_held', 'elapsed:' + (Date.now() - transT0)));
  await animScroll(page, 5050, dur(2800));
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='lens-idle'`, 20000, 'transition lens restored');
  transTimeline.push(await snap(page, 'transition_lens_restored', 'elapsed:' + (Date.now() - transT0)));
  await sleep(400);
  await page.evaluate(`document.querySelectorAll('[data-product-tabs] [data-lens-tab]')[0].click()`);
  await sleep(500);
  transTimeline.push(await snap(page, 'transition_lens_selection_changed', 'elapsed:' + (Date.now() - transT0)));
  const transSample = await endSample(page);
  out.desktop.transition = { timeline: transTimeline, sample: transSample };
  const restoredSnap = transTimeline.find((x) => x.label === 'transition_lens_restored');
  const changedSnap = transTimeline.find((x) => x.label === 'transition_lens_selection_changed');
  check('perf_desktop_lens_guide_and_reverse', transTimeline.some((x) => x.phase === 'guide-idle') && restoredSnap?.phase === 'lens-idle' && restoredSnap?.lensSelected === '2' && changedSnap?.lensSelected === '0' && transSample.state.canvases === 1 && transSample.state.scrollWidth === 1440 && errD.length === 0, { timeline: transTimeline.map((x) => ({ label: x.label, phase: x.phase, y: x.y, guideHop: x.guideHop, howState: x.howState, lensSelected: x.lensSelected, progress: x.progress, elapsed: x.elapsed || null })), metrics: summarizeLoops(transSample), errors: errD });

  // 4. Desktop walkthrough playback + replay
  await page.evaluate(`window.scrollTo(0,${geoD.guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'&&document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'walkthrough guide idle');
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[1].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
  await sleep(250);
  let walkState = await snap(page, 'walk_start_probe');
  if (walkState.playing !== 'true') {
    await page.evaluate(`(()=>{const h=document.querySelector('#how-it-works');const p=h.querySelectorAll('[role=tabpanel]')[+h.dataset.howScenario];p.querySelectorAll('.how-caption')[0].click();})()`);
  }
  await waitFor(page, `(()=>{const h=document.querySelector('#how-it-works');return h.dataset.howState==='playing'&&h.dataset.howPlaying==='true';})()`, 12000, 'walk playing');
  await sleep(dur(1200));
  const playStart = await snap(page, 'playback_sample_start');
  const playWallStart = Date.now();
  await startSample(page, dur(30000));
  await sleep(dur(30000) + 250);
  const playbackSample = await endSample(page);
  const playSampleEnd = await snap(page, 'playback_sample_end');
  const sampleWallMs = Date.now() - playWallStart;
  const completionWaitStart = Date.now();
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 90000, 'walkthrough completion');
  const completionWallMs = Date.now() - playWallStart;
  const completionWaitMs = Date.now() - completionWaitStart;
  await sleep(250);
  const completedSnap = await snap(page, 'playback_completed');
  // Replay by activating the selected (completed) scenario
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[+document.querySelector('#how-it-works').dataset.howScenario].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
  await waitFor(page, `(()=>{const h=document.querySelector('#how-it-works');return h.dataset.howCompleted==='false'&&h.dataset.howState==='playing'&&h.dataset.howPlaying==='true';})()`, 15000, 'walkthrough replay start');
  await sleep(dur(600));
  const replayStart = await snap(page, 'replay_sample_start');
  const replayWallStart = Date.now();
  await startSample(page, dur(30000));
  await sleep(dur(30000) + 250);
  const replaySample = await endSample(page);
  const replayEnd = await snap(page, 'replay_sample_end');
  const replayWallMs = Date.now() - replayWallStart;
  out.desktop.walkthrough = {
    playStart, playbackSample, playSampleEnd, sampleWallMs,
    completedSnap, completionWallMs, completionWaitMs,
    eligibleFullMs: 12600,
    replayStart, replaySample, replayEnd, replayWallMs,
  };
  const eligibleAdvance = (playSampleEnd.progress - playStart.progress) * 12600;
  const replayAdvance = (replayEnd.progress - replayStart.progress) * 12600;
  out.desktop.walkthrough.playbackProgress = Math.round((playSampleEnd.progress - playStart.progress) * 100000) / 100000;
  out.desktop.walkthrough.playbackEligibleMs = Math.round(eligibleAdvance);
  out.desktop.walkthrough.replayProgress = Math.round((replayEnd.progress - replayStart.progress) * 100000) / 100000;
  out.desktop.walkthrough.replayEligibleMs = Math.round(replayAdvance);
  check('perf_desktop_walkthrough_playback_and_replay', ['playing','complete'].includes(playbackSample.state.howState) && playbackSample.state.progress > playStart.progress + 0.1 && playbackSample.state.canvases === 1 && playbackSample.intervalCount > 5 && completionWallMs >= 12600 && completedSnap.progress === 1 && completedSnap.completed === 'true' && replayStart.progress < 0.12 && replayEnd.progress > replayStart.progress + 0.05 && replaySample.state.canvases === 1 && errD.length === 0, { playStart: { progress: playStart.progress, step: playStart.step, scenario: playStart.scenario, wall: playStart.wall }, playEnd: { progress: playSampleEnd.progress, step: playSampleEnd.step, wall: playSampleEnd.wall }, sampleWallMs, completionWallMs, completionWaitMs, completed: { progress: completedSnap.progress, step: completedSnap.step, completed: completedSnap.completed }, playbackProgress: out.desktop.walkthrough.playbackProgress, playbackEligibleMs: out.desktop.walkthrough.playbackEligibleMs, replayStart: { progress: replayStart.progress, step: replayStart.step }, replayEnd: { progress: replayEnd.progress, step: replayEnd.step }, replayProgress: out.desktop.walkthrough.replayProgress, replayEligibleMs: out.desktop.walkthrough.replayEligibleMs, metrics: summarizeLoops(playbackSample), replayMetrics: summarizeLoops(replaySample), errors: errD });

  // 5. Rapid scenario/step interaction
  await startSample(page, dur(20000));
  const rapidStart = Date.now();
  let actions = 0;
  const rapidTrace = [];
  while (Date.now() - rapidStart < dur(20000)) {
    const k = actions % 7;
    await page.evaluate(`(()=>{const n=(window.__rapidCard=(window.__rapidCard||0)+1);const h=document.querySelector('#how-it-works');const tabs=[...document.querySelectorAll('#how-it-works [role=tab]')];const cur=+h.dataset.howScenario;const panel=h.querySelectorAll('[role=tabpanel]')[cur];
      const pat=${k};
      if(pat===0)tabs[(cur+1)%3].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
      else if(pat===1){const b=panel.querySelectorAll('.how-caption')[n%3];if(b)b.click();}
      else if(pat===2)tabs[cur].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
      else if(pat===3){const b=panel.querySelectorAll('.how-caption')[(n+1)%3];if(b)b.click();}
      else if(pat===4)tabs[(cur+2)%3].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
      else if(pat===5){const b=panel.querySelectorAll('.how-caption')[(n+2)%3];if(b)b.click();}
      else tabs[cur].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
    })()`);
    actions++;
    if (actions % 25 === 0) rapidTrace.push(await snap(page, 'rapid_' + actions));
    await sleep(110);
  }
  const rapidSample = await endSample(page);
  // Final deterministic valid selection
  await page.evaluate(`(()=>{const h=document.querySelector('#how-it-works');const tabs=[...document.querySelectorAll('#how-it-works [role=tab]')];tabs[1].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));const p=h.querySelectorAll('[role=tabpanel]')[1];p.querySelectorAll('.how-caption')[1].click();})()`);
  await sleep(300);
  const rapidEnd = await snap(page, 'rapid_final');
  out.desktop.rapid = { actions, trace: rapidTrace, sample: rapidSample, end: rapidEnd };
  check('perf_desktop_rapid_scenario_step', rapidSample.state.canvases === 1 && rapidSample.intervalCount > 5 && rapidEnd.scenario === 1 && rapidEnd.step === 1 && rapidEnd.scrollWidth === 1440 && [0, 1, 2].includes(rapidEnd.scenario) && [0, 1, 2].includes(rapidEnd.step) && errD.length === 0, { actions, sampleMetrics: summarizeLoops(rapidSample), end: rapidEnd, errors: errD });

  // 6. Paused freeze
  let pState = await snap(page, 'pause_prepare');
  if (pState.scenario !== 0) {
    await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
    await sleep(220);
    pState = await snap(page, 'pause_prepare_scenario0');
  }
  if (pState.playing !== 'true') {
    await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
    await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`, 10000, 'pause prep playing');
  }
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howState==='paused'`, 10000, 'paused state');
  await sleep(250);
  const pausedStart = await snap(page, 'paused_sample_start');
  await startSample(page, dur(10000)); await sleep(dur(10000) + 250); const pausedSample = await endSample(page);
  const pausedEnd = await snap(page, 'paused_sample_end');
  const pausedDrift = Math.round(Math.abs((pausedEnd.progress - pausedStart.progress) * 1e6)) / 1e6;
  out.desktop.paused = { start: pausedStart, end: pausedEnd, drift: pausedDrift, sample: pausedSample };
  check('perf_desktop_paused_freeze', pausedSample.state.howState === 'paused' && pausedSample.state.howPlaying === 'false' && pausedSample.state.canvases === 1 && pausedDrift === 0 && pausedSample.appRaf.perFrameMax <= 2 && errD.length === 0, { start: { progress: pausedStart.progress, state: pausedStart.howState }, end: { progress: pausedEnd.progress, state: pausedEnd.howState }, drift: pausedDrift, metrics: summarizeLoops(pausedSample), errors: errD });

  // 7. Offscreen suspension with playback intent
  // Resume to playing intent, then scroll into the hidden passage where runtime is suspended.
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
  await waitFor(page, `(()=>{const h=document.querySelector('#how-it-works');return h.dataset.howState==='playing';})()`, 8000, 'resume for offscreen');
  await sleep(250);
  await page.evaluate(`window.scrollTo(0,1500)`);
  await waitFor(page, `(()=>{const j=document.querySelector('[data-mascot-journey]'),rt=document.querySelector('[data-mascot-journey-runtime]')?.firstElementChild,h=document.querySelector('#how-it-works');return j.dataset.mascotJourneyPhase==='hidden'&&rt?.dataset.suspended==='true'&&h.dataset.howPlaying!=='true';})()`, 15000, 'offscreen suspended');
  await sleep(400);
  const offStart = await snap(page, 'offscreen_sample_start');
  await startSample(page, dur(10000)); await sleep(dur(10000) + 250); const offSample = await endSample(page);
  const offEnd = await snap(page, 'offscreen_sample_end');
  const offDrift = Math.round(Math.abs((offEnd.progress - offStart.progress) * 1e6)) / 1e6;
  out.desktop.offscreen = { start: offStart, end: offEnd, drift: offDrift, sample: offSample };
  check('perf_desktop_offscreen_suspended', offSample.state.phase === 'hidden' && offSample.state.runtimeSuspended === 'true' && offSample.state.canvases === 1 && offSample.state.howState !== 'playing' && offDrift === 0 && offSample.appRaf.perFrameMax <= 1 && errD.length === 0, { start: { phase: offStart.phase, state: offStart.howState, suspended: offStart.suspended, progress: offStart.progress }, end: { progress: offEnd.progress, state: offEnd.howState }, drift: offDrift, metrics: summarizeLoops(offSample), errors: errD });

  out.desktop.global = await page.evaluate(`(()=>({shifts:window.__perf.shifts,longtasks:window.__perf.longtasks.length,errors:[...window.__perf.errors],resources:performance.getEntriesByType('resource').map(r=>({name:r.name,transfer:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize,duration:Math.round(r.duration)}))}))()`);
  out.network.desktop = netD.list;
  out.desktop.errors = errD;
  await page.close(); page = null;

  // ---------------- Mobile viewport (coarse touch emulation) ----------------
  page = await newPage();
  await page.enableDomains();
  const netM = attachNet(page);
  const errM = attachErrors(page);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: injectPerf });
  await page.setViewport(390, 844, { coarse: true });
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 40000, 'mobile live');
  await sleep(dur(1600));
  const geoM = await guideGeo(page);
  out.mobile.geom = geoM;
  console.log('mobile geom', geoM);
  // Visibility wait while active step offscreen (coarse mobile must not autoplay or force scroll)
  await page.evaluate(`window.scrollTo(0,${geoM.waitY})`);
  await sleep(450);
  await page.evaluate(`(()=>{const h=document.querySelector('#how-it-works');const tabs=[...document.querySelectorAll('#how-it-works [role=tab]')];tabs[0].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));const p=h.querySelectorAll('[role=tabpanel]')[0];p.querySelectorAll('.how-caption')[0].click();})()`);
  await sleep(300);
  const waitStart = await snap(page, 'mobile_wait_start');
  await sleep(dur(2500));
  const waitEnd = await snap(page, 'mobile_wait_end');
  const waitDrift = Math.round(Math.abs((waitEnd.progress - waitStart.progress) * 1e6)) / 1e6;
  // Scroll to final guide position and let explicit playback run
  await page.evaluate(`window.scrollTo(0,${geoM.guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'&&document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'mobile guide settle');
  await waitFor(page, `(()=>{const h=document.querySelector('#how-it-works');return h.dataset.howState==='playing'&&h.dataset.howPlaying==='true';})()`, 15000, 'mobile explicit play starts');
  await sleep(dur(1500));
  const mobStart = await snap(page, 'mobile_sample_start');
  const mobWallStart = Date.now();
  await startSample(page, dur(30000));
  await sleep(dur(30000) + 250);
  const mobSample = await endSample(page);
  const mobEnd = await snap(page, 'mobile_sample_end');
  const mobWallMs = Date.now() - mobWallStart;
  const mobProgressDelta = Math.round((mobEnd.progress - mobStart.progress) * 100000) / 100000;
  out.mobile.active = { waitStart, waitEnd, waitDrift, mobStart, mobEnd, mobWallMs, mobProgressDelta, eligibleAdvanceMs: Math.round(mobProgressDelta * 12600), sample: mobSample };
  out.mobile.global = await page.evaluate(`(()=>({shifts:window.__perf.shifts,longtasks:window.__perf.longtasks.length,errors:[...window.__perf.errors],resources:performance.getEntriesByType('resource').map(r=>({name:r.name,transfer:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize,duration:Math.round(r.duration)}))}))()`);
  out.network.mobile = netM.list;
  out.mobile.errors = errM;
  check('perf_mobile_visibility_wait_and_active', waitStart.playing !== 'true' && waitEnd.playing !== 'true' && waitDrift === 0 && waitEnd.y === waitStart.y && mobSample.state.canvases === 1 && mobSample.state.scrollWidth === 390 && ['playing','suspended'].includes(mobSample.state.howState) && mobProgressDelta > 0.05 && mobEnd.progress >= mobStart.progress && mobStart.buffer === mobEnd.buffer && errM.length === 0, { geom: geoM, waitStart: { phase: waitStart.phase, state: waitStart.howState, playing: waitStart.playing, progress: waitStart.progress, y: waitStart.y, activeVisible: waitStart.activeVisible }, waitEnd: { progress: waitEnd.progress, y: waitEnd.y, state: waitEnd.howState }, waitDrift, mobStart: { progress: mobStart.progress, step: mobStart.step, scenario: mobStart.scenario, autoplay: mobStart.autoplay, buffer: mobStart.buffer, suspended: mobStart.suspended }, mobEnd: { progress: mobEnd.progress, step: mobEnd.step, scenario: mobEnd.scenario, buffer: mobEnd.buffer, state: mobEnd.howState, playing: mobEnd.playing, activeVisible: mobEnd.activeVisible }, mobWallMs, mobProgressDelta, eligibleAdvanceMs: out.mobile.active.eligibleAdvanceMs, metrics: summarizeLoops(mobSample), errors: errM });
  await page.close(); page = null;

  // Network/payload summary
  const allNet = [...out.network.desktop, ...out.network.mobile];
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
  const desktopNetSummary = summarizeNet(out.network.desktop);
  const mobileNetSummary = summarizeNet(out.network.mobile);
  const external = allNet.filter((r) => !r.url.startsWith('http://127.0.0.1:4173/') && !r.url.startsWith('data:') && !r.url.startsWith('blob:'));
  out.network.desktopSummary = desktopNetSummary;
  out.network.mobileSummary = mobileNetSummary;
  out.network.external = external;
  const corePatterns = [/runtime\./i, /lunes-mascot-v1\.glb/, /lunes-clips-v1\.json/, /rig.*\.json|rig\.json/, /lunes-fallback-\d+\.png/];
  const coreAll = [...desktopNetSummary, ...mobileNetSummary].filter((r) => corePatterns.some((re) => re.test(r.url)));
  out.network.coreAssets = coreAll;
  check('performance_core_requests_once_and_loopback', external.length === 0 && desktopNetSummary.every((r) => r.status >= 200 && r.status < 400 && !r.failed) && mobileNetSummary.every((r) => r.status >= 200 && r.status < 400 && !r.failed) && coreAll.filter((r) => r.url.includes('lunes-mascot-v1.glb') || r.url.includes('lunes-clips-v1.json')).every((r) => r.count === 1), { external, core: coreAll, desktopRequests: desktopNetSummary.length, mobileRequests: mobileNetSummary.length, totalDesktopBytes: desktopNetSummary.reduce((a, b) => a + b.encodedBytes, 0), totalMobileBytes: mobileNetSummary.reduce((a, b) => a + b.encodedBytes, 0) });

  // Layout shift summary
  const shiftsAll = [...(out.desktop.global?.shifts || []), ...(out.mobile.global?.shifts || [])];
  const nonInput = shiftsAll.filter((s) => !s.hadRecentInput);
  out.layoutShifts = {
    desktop: out.desktop.global?.shifts || [],
    mobile: out.mobile.global?.shifts || [],
    nonInputValue: Math.round(nonInput.reduce((a, b) => a + b.value, 0) * 100000) / 100000,
    nonInputCount: nonInput.length,
    sources: nonInput.flatMap((s) => s.sources.map((x) => ({ ...x, value: s.value }))).slice(0, 30),
  };
  check('performance_layout_shift_sources_recorded', out.desktop.global && out.mobile.global && (out.layoutShifts.nonInputCount === 0 || out.layoutShifts.sources.length > 0), { nonInputCount: out.layoutShifts.nonInputCount, nonInputValue: out.layoutShifts.nonInputValue, sources: out.layoutShifts.sources.slice(0, 8), shotNote: 'layout shift observer active from document start' });
} catch (e) {
  out.fatal = String(e && e.stack || e);
  console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  writeFileSync(`${OUT}/cp07-performance-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
}
