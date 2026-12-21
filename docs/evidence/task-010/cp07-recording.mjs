// CP07 real production recordings:
//  1) desktop Bento Explorer journey (guide departure -> hidden -> reveal/hop ->
//     full automatic 5-card sequence -> pointer attention -> reverse to guide)
//  2) short complete Shift sequential loop (4 cards + wrap)
//  3) mobile coarse arrival/first-card anchor and static pointer treatment
import { writeFileSync, mkdirSync, rmSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-010';
const URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const HW_ARGS = [
  '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const results = { generatedAt: new Date().toISOString(), checks: {}, recordings: {}, milestones: {}, errors: [] };
const check = (name, pass, detail) => {
  results.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 2000)));
};
const waitFor = async (page, expr, timeout = 12000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(expr)) return Date.now() - start;
    await sleep(50);
  }
  return -1;
};
const animScroll = async (page, to, ms) => {
  await page.evaluate(`new Promise((resolve) => {
    const from = window.scrollY, to = ${Math.round(to)}, dur = ${ms}, t0 = performance.now();
    const ease = (p) => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, from + (to - from) * ease(p));
      if (p < 1) requestAnimationFrame(step); else resolve(true);
    };
    requestAnimationFrame(step);
  })`);
};
const startCast = async (page, dir, maxWidth, maxHeight) => {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = [];
  let n = 0;
  const t0 = Date.now();
  page.on('Page.screencastFrame', (params) => {
    const file = `${dir}/frame-${String(++n).padStart(6, '0')}.jpg`;
    writeFileSync(file, Buffer.from(params.data, 'base64'));
    frames.push({ file, ts: params.metadata.timestamp, wall: Date.now() - t0 });
    page.send('Page.screencastFrameAck', { sessionId: params.sessionId }).catch(() => {});
  });
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 78, maxWidth, maxHeight, everyNthFrame: 1 });
  return {
    dir, frames, t0,
    async stop() {
      await page.send('Page.stopScreencast');
      await sleep(350);
      return { frames, wallMs: Date.now() - t0 };
    },
  };
};
const encode = (dir, frames, outPath, fps = 30) => {
  if (!frames.length) throw new Error('no screencast frames captured');
  if (frames[0].ts === undefined) frames = frames.map((f, i) => ({ ...f, ts: i / fps }));
  let list = '';
  for (let i = 0; i < frames.length; i += 1) {
    const ts = frames[i].ts;
    const next = frames[i + 1]?.ts ?? ts + 0.5;
    let d = next - ts;
    if (!(d > 0.005)) d = 0.05;
    if (d > 2) d = 2;
    list += `file '${frames[i].file.replace(/'/g, "'\\''")}'\nduration ${d.toFixed(4)}\n`;
  }
  list += `file '${frames[frames.length - 1].file.replace(/'/g, "'\\''")}'\n`;
  writeFileSync(`${dir}/list.txt`, list);
  execFileSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`,
    '-vf', `fps=${fps},format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27',
    '-movflags', '+faststart', outPath,
  ], { stdio: 'pipe' });
  return statSync(outPath).size;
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
  return {
    vh, maxScroll, selectorDocTop, departSpan, departStart, departEnd, bentoDocTop, revealStart, revealSpan,
    guideY: Math.max(0, Math.round(selectorDocTop - 360)),
    departMid: Math.round(departStart + departSpan * 0.55),
    hiddenY: Math.round((departEnd + revealStart) / 2),
    revealMid: Math.round(revealStart + revealSpan * 0.45),
    triggerY: Math.min(maxScroll, Math.round(revealStart + revealSpan + 20)),
  };
})()`;
const readState = (page) => page.evaluate(`(() => {
  const q = (s) => document.querySelector(s);
  const l = q('[data-mascot-journey]');
  const h = q('#how-it-works');
  const fg = q('[data-feature-grid]');
  const shift = q('[data-shift]');
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')];
  const shiftCards = [...document.querySelectorAll('[data-shift-card]')];
  const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
  const progress = h ? +(tabs[+h.dataset.howScenario]?.style.getPropertyValue('--how-progress') || 0) : null;
  const anchor = q('[data-feature-grid-anchor]')?.getBoundingClientRect();
  const stage = q('[data-mascot-journey-stage]')?.getBoundingClientRect();
  const sr = stage ? stage.top + scrollY + stage.height * ((1.425 - -0.9729424118995667) / 2.85) : null;
  const dest = cards[innerWidth > 1000 ? 3 : 0]?.getBoundingClientRect();
  return {
    y: Math.round(scrollY), phase: l.dataset.mascotJourneyPhase, zone: l.dataset.mascotJourneyZone, anchorState: l.dataset.mascotJourneyState,
    hop: l.dataset.mascotJourneyFeatureGridHop, hops: +(l.dataset.mascotJourneyFeatureGridHops || 0), settles: +(l.dataset.mascotJourneyFeatureGridSettles || 0),
    fgPointer: l.dataset.mascotJourneyFeatureGridPointer, fgCard: l.dataset.mascotJourneyFeatureGridCard, attention: l.dataset.mascotJourneyAttention,
    expression: l.dataset.mascotJourneyExpression, tilt: q('[data-mascot-journey-runtime]')?.style.transform || '',
    fgLoop: fg?.querySelector('.bento')?.classList.contains('ember-loop-on') || false,
    fgActiveIdx: cards.findIndex((c) => c.classList.contains('ember-active')),
    fgActiveCount: cards.filter((c) => c.classList.contains('ember-active')).length,
    fgRunning: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    fgGridOpacity: fg ? [...fg.querySelectorAll('.card-grid')].map((g) => +getComputedStyle(g).opacity) : [],
    shiftLoop: shift?.querySelector('.shift-cards')?.classList.contains('ember-loop-on') || false,
    shiftActiveIdx: shiftCards.findIndex((c) => c.classList.contains('ember-active')),
    shiftActiveCount: shiftCards.filter((c) => c.classList.contains('ember-active')).length,
    shiftRunning: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    howState: h?.dataset.howState || null, howScenario: h ? +h.dataset.howScenario : null, howStep: h ? +h.dataset.howStep : null,
    howPlaying: h?.dataset.howPlaying || null, howIntent: h?.dataset.howIntent || null, howSuspended: h?.dataset.howSuspended || null,
    howUserPaused: h?.dataset.howUserPaused || null, howSequence: h ? +h.dataset.howSequence : null, howProgress: progress,
    fgAnchorWidth: anchor ? +anchor.width.toFixed(2) : null,
    groundGap: sr !== null && dest ? +(sr - (dest.top + scrollY)).toFixed(2) : null,
    canvases: document.querySelectorAll('.lunes-runtime__canvas').length,
    roots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length,
    staticFgAnchor: getComputedStyle(q('[data-feature-grid-mascot-static]')).display,
    scrollWidth: document.documentElement.scrollWidth, innerWidth,
  };
})()`);

let page;
try {
  await launchChrome(HW_ARGS);
  page = await newPage();
  await page.enableDomains();
  page.on('Runtime.exceptionThrown', (e) => results.errors.push('exception:' + (e.exceptionDetails?.text || '')));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') results.errors.push('console:' + e.entry.text); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.navigate(URL, 700);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 40000);
  await sleep(1200);
  const geom = await page.evaluate(geomExpr);
  results.geometry = geom;

  // ---- 1. Desktop Bento Explorer recording ----
  await page.evaluate(`(() => { document.documentElement.dataset.theme = 'light'; delete document.documentElement.dataset.motion; delete document.documentElement.dataset.motionPaused; window.scrollTo(0, ${geom.guideY}); })()`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 10000);
  await sleep(500);
  // Deliberately pause How It Works on the current scenario so reverse preservation is observable.
  await page.evaluate(`(() => { const h = document.querySelector('#how-it-works'); if (h.dataset.howPlaying === 'true') { const tabs = h.querySelectorAll('[role=tab]'); tabs[+h.dataset.howScenario]?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); } })()`);
  await sleep(400);
  const howBefore = await readState(page);
  results.milestones.guideBefore = howBefore;
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });

  const cast1 = await startCast(page, '/tmp/opencode/footage-010/desktop', 1440, 900);
  await sleep(900);
  results.milestones.guideIdle = await readState(page);

  await animScroll(page, geom.departMid, 1200);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-departure'`, 4000);
  await sleep(350);
  results.milestones.departure = await readState(page);

  await animScroll(page, geom.hiddenY, 700);
  const hiddenWait = await waitFor(page, `['feature-grid-hidden','feature-grid-reveal'].includes(document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase)`, 3000);
  await sleep(300);
  results.milestones.hidden = await readState(page);
  results.milestones.hiddenWait = hiddenWait;

  await animScroll(page, geom.revealMid, 900);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 4000);
  await sleep(350);
  results.milestones.reveal = await readState(page);

  await animScroll(page, geom.triggerY, 1200);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
  await sleep(550);
  results.milestones.arrival = await readState(page);
  await page.screenshot(`${OUT}/cp07-recording-arrival-light.png`);

  // Full automatic sequence through all five cards with no pointer hover.
  const sequence = [];
  const seqStart = Date.now();
  let lastIdx = -1;
  let overlap = 0;
  while (Date.now() - seqStart < 23000) {
    const s = await page.evaluate(`(() => { const cards = [...document.querySelectorAll('[data-feature-grid-card]')]; return { idx: cards.findIndex((c) => c.classList.contains('ember-active')), count: cards.filter((c) => c.classList.contains('ember-active')).length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length, pointer: document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridPointer }; })()`);
    if (s.count > 1) overlap += 1;
    if (s.idx >= 0 && s.idx !== lastIdx) {
      sequence.push(s.idx);
      lastIdx = s.idx;
      if (sequence.length >= 6) break;
    }
    await sleep(120);
  }
  results.milestones.sequence = sequence;
  results.milestones.sequenceOverlap = overlap;
  results.milestones.afterSequence = await readState(page);

  // Pointer attention to other cards (latest wins), then exit to neutral.
  const cardCenters = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  const pointerLog = [];
  for (const idx of [3, 0, 4]) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardCenters[idx].x, y: cardCenters[idx].y });
    await sleep(650);
    const s = await readState(page);
    pointerLog.push({ target: idx, pointer: s.fgPointer, card: s.fgCard, attention: s.attention, tilt: s.tilt, expression: s.expression });
  }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  await sleep(800);
  const pointerExit = await readState(page);
  results.milestones.pointer = pointerLog;
  results.milestones.pointerExit = pointerExit;

  // Reverse retreat back to Workflow Guide.
  await animScroll(page, geom.revealMid, 900);
  await waitFor(page, `['feature-grid-reveal','feature-grid-hidden'].includes(document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase)`, 4000);
  await sleep(300);
  results.milestones.reverseReveal = await readState(page);
  await animScroll(page, geom.hiddenY, 650);
  await sleep(350);
  results.milestones.reverseHidden = await readState(page);
  await animScroll(page, geom.departMid, 650);
  await sleep(350);
  results.milestones.reverseDeparture = await readState(page);
  await animScroll(page, geom.guideY, 1100);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 8000);
  await sleep(600);
  results.milestones.guideAfter = await readState(page);
  const cast1Res = await cast1.stop();
  const video1 = `${OUT}/task-010-bento-explorer.mp4`;
  const video1Size = encode(cast1.dir, cast1Res.frames, video1);
  results.recordings.bentoExplorer = { path: video1, bytes: video1Size, frames: cast1Res.frames.length, wallMs: cast1Res.wallMs };

  const milestones = results.milestones;
  const phasesSeen = ['guideIdle', 'departure', 'hidden', 'reveal', 'arrival', 'reverseReveal', 'reverseHidden', 'reverseDeparture', 'guideAfter'].map((k) => milestones[k]?.phase).filter(Boolean);
  const howAfter = milestones.guideAfter;
  const howPreserved = howBefore.howScenario === howAfter.howScenario && howBefore.howStep === howAfter.howStep && howBefore.howUserPaused === howAfter.howUserPaused && howBefore.howIntent === howAfter.howIntent && howBefore.howSuspended === howAfter.howSuspended && Math.abs((howBefore.howProgress || 0) - (howAfter.howProgress || 0)) < 0.002;
  check('desktop_bento_explorer_recording', phasesSeen.includes('guide-idle') && phasesSeen.includes('feature-grid-departure') && phasesSeen.includes('feature-grid-reveal') && phasesSeen.includes('feature-grid-idle') && phasesSeen.includes('feature-grid-hidden') &&
    sequence.length >= 5 && [0, 1, 2, 3, 4].every((i) => sequence.includes(i)) && overlap === 0 &&
    pointerLog.some((p) => p.pointer === 'tracking' && p.card !== 'none') && pointerExit.fgPointer === 'neutral' && pointerExit.attention === 'neutral' &&
    howPreserved && milestones.guideAfter.phase === 'guide-idle' && milestones.guideAfter.canvases === 1 && milestones.guideAfter.roots === 1 &&
    video1Size > 10000 && results.errors.length === 0,
    { phasesSeen, sequence, overlap, pointerLog, pointerExit: { pointer: pointerExit.fgPointer, card: pointerExit.fgCard, attention: pointerExit.attention }, howPreserved, howBefore: { scenario: howBefore.howScenario, step: howBefore.howStep, state: howBefore.howState, progress: howBefore.howProgress, userPaused: howBefore.howUserPaused }, howAfter: { scenario: howAfter.howScenario, step: howAfter.howStep, state: howAfter.howState, progress: howAfter.howProgress, userPaused: howAfter.howUserPaused, phase: howAfter.phase }, recording: results.recordings.bentoExplorer, errors: results.errors });

  // ---- 2. Shift complete loop recording ----
  await page.evaluate(`(() => { document.documentElement.dataset.theme = 'light'; delete document.documentElement.dataset.motion; delete document.documentElement.dataset.motionPaused; const el = document.querySelector('[data-shift] .shift-cards'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 320); })()`);
  await waitFor(page, `document.querySelector('.shift-cards').classList.contains('ember-loop-on')`, 5000);
  await waitFor(page, `document.querySelectorAll('[data-shift-card].ember-active').length === 1 && [...document.querySelectorAll('[data-shift-card]')].findIndex((c) => c.classList.contains('ember-active')) === 0`, 12000);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  const cast2 = await startCast(page, '/tmp/opencode/footage-010/shift', 1440, 900);
  const shiftSeq = [];
  const shiftStart = Date.now();
  let lastShift = -1;
  let shiftOverlap = 0;
  while (Date.now() - shiftStart < 20000) {
    const s = await page.evaluate(`(() => { const cards = [...document.querySelectorAll('[data-shift-card]')]; return { idx: cards.findIndex((c) => c.classList.contains('ember-active')), count: cards.filter((c) => c.classList.contains('ember-active')).length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length }; })()`);
    if (s.count > 1) shiftOverlap += 1;
    if (s.idx >= 0 && s.idx !== lastShift) {
      shiftSeq.push({ idx: s.idx, t: Date.now() - shiftStart, running: s.running });
      lastShift = s.idx;
      if (shiftSeq.length >= 5) break;
    }
    await sleep(120);
  }
  await sleep(300);
  const cast2Res = await cast2.stop();
  const video2 = `${OUT}/task-010-shift-loop.mp4`;
  const video2Size = encode(cast2.dir, cast2Res.frames, video2);
  results.recordings.shiftLoop = { path: video2, bytes: video2Size, frames: cast2Res.frames.length, wallMs: cast2Res.wallMs };
  results.milestones.shiftSequence = shiftSeq;
  check('shift_complete_loop_recording', shiftSeq.length >= 5 && shiftSeq.slice(0, 5).map((x) => x.idx).join(',') === '0,1,2,3,0' && shiftOverlap === 0 && shiftSeq.every((x) => x.running === 16) && video2Size > 10000 && results.errors.length === 0, { shiftSeq, shiftOverlap, recording: results.recordings.shiftLoop, errors: results.errors });

  // ---- 3. Mobile coarse arrival / first-card anchor / static pointer treatment ----
  await page.setViewport(390, 844, { dpr: 1, mobile: true, coarse: true });
  await page.navigate(URL, 700);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 40000);
  await sleep(600);
  const mgeom = await page.evaluate(geomExpr);
  results.mobileGeometry = mgeom;
  await page.evaluate(`window.scrollTo(0, ${Math.round(mgeom.revealStart + mgeom.revealSpan * 0.45)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 6000);
  const cast3 = await startCast(page, '/tmp/opencode/footage-010/mobile', 390, 844);
  await sleep(600);
  await animScroll(page, mgeom.triggerY, 1200);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
  await sleep(800);
  const mobileArrival = await readState(page);
  await page.screenshot(`${OUT}/cp07-recording-mobile-arrival.png`);
  const centers = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: centers[0].x, y: centers[0].y }] });
  await sleep(90);
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(800);
  const mobileAfterTouch = await readState(page);
  const cast3Res = await cast3.stop();
  const video3 = `${OUT}/task-010-mobile-arrival.mp4`;
  const video3Size = encode(cast3.dir, cast3Res.frames, video3);
  results.recordings.mobileArrival = { path: video3, bytes: video3Size, frames: cast3Res.frames.length, wallMs: cast3Res.wallMs };
  results.milestones.mobileArrival = mobileArrival;
  results.milestones.mobileAfterTouch = mobileAfterTouch;
  check('mobile_arrival_and_static_coarse_treatment_recording', mobileArrival.phase === 'feature-grid-idle' && mobileArrival.hop === 'settled' && Math.abs(mobileArrival.fgAnchorWidth - 72) < 0.5 && Math.abs(mobileArrival.groundGap) < 0.8 &&
    mobileArrival.fgLoop === false && mobileArrival.fgActiveCount === 0 && mobileArrival.fgRunning === 0 && mobileArrival.fgGridOpacity.every((o) => o === 0) && mobileArrival.fgPointer === 'neutral' && mobileArrival.attention === 'neutral' &&
    mobileAfterTouch.fgLoop === false && mobileAfterTouch.fgActiveCount === 0 && mobileAfterTouch.fgPointer === 'neutral' && mobileAfterTouch.attention === 'neutral' &&
    mobileAfterTouch.canvases === 1 && mobileAfterTouch.roots === 1 && mobileAfterTouch.scrollWidth <= 390 && video3Size > 10000 && results.errors.length === 0,
    { arrival: { phase: mobileArrival.phase, hop: mobileArrival.hop, anchorWidth: mobileArrival.fgAnchorWidth, groundGap: mobileArrival.groundGap, loop: mobileArrival.fgLoop, active: mobileArrival.fgActiveCount, running: mobileArrival.fgRunning, gridOpacity: mobileArrival.fgGridOpacity, pointer: mobileArrival.fgPointer, attention: mobileArrival.attention, canvas: mobileArrival.canvases }, afterTouch: { pointer: mobileAfterTouch.fgPointer, attention: mobileAfterTouch.attention, loop: mobileAfterTouch.fgLoop, active: mobileAfterTouch.fgActiveCount, canvas: mobileAfterTouch.canvases }, recording: results.recordings.mobileArrival, errors: results.errors });
} catch (e) {
  results.fatal = String((e && e.stack) || e);
  results.errors.push('fatal:' + results.fatal);
  console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  results.finishedAt = new Date().toISOString();
  writeFileSync(`${OUT}/cp07-recording-results.json`, JSON.stringify(results, null, 2));
  const failed = Object.entries(results.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(results.checks).length, 'checks, failed:', failed, 'fatal:', results.fatal || 'none');
  process.exit(failed.length || results.fatal ? 1 : 0);
}
