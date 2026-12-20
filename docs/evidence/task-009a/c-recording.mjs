// Concise production recording for Task 009A: corrected typography, full How It Works
// playback, pause/resume, step reaction and completion on hardware-accelerated Chrome.
import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-009a';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const HW_ARGS = [
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const out = { generatedAt: new Date().toISOString(), checks: {}, milestones: [], recording: {}, environment: {}, errors: [] };
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1200)));
};
const waitFor = async (page, expr, timeout = 35000, label = '') => {
  const s = Date.now();
  while (Date.now() - s < timeout) {
    if (await page.evaluate(expr)) return Date.now() - s;
    await sleep(60);
  }
  throw new Error('timeout ' + label);
};
const animScroll = async (page, to, ms) => {
  await page.evaluate(`new Promise(resolve=>{const from=window.scrollY,to=${to},dur=${ms},t0=performance.now();const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;const step=(now)=>{const p=Math.min(1,(now-t0)/dur);window.scrollTo(0,from+(to-from)*ease(p));if(p<1)requestAnimationFrame(step);else resolve(true);};requestAnimationFrame(step);})`);
};
const startCast = async (page, dir) => {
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
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 75, maxWidth: 1440, maxHeight: 900, everyNthFrame: 1 });
  return {
    dir,
    frames,
    t0,
    async stop() {
      await page.send('Page.stopScreencast');
      await sleep(300);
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
const geomFn = `(()=>{
  const f=document.querySelector('[data-lens-showcase]').getBoundingClientRect();
  const s=document.querySelector('[data-how-scenarios]').getBoundingClientRect();
  const maxScroll=document.documentElement.scrollHeight-innerHeight;
  const vh=innerHeight;
  const dw=Math.max(150,vh*.28), ds=(f.top+scrollY)-vh*.42, de=ds+dw, rs=Math.max((s.top+scrollY)-vh*.92,de+24);
  const rsp=Math.max(1,Math.min(vh*.38,maxScroll-rs)), re=rs+rsp;
  return { guideY: Math.round(Math.min(maxScroll, re+3)), selectorTop: Math.round(s.top+scrollY), vh, maxScroll };
})()`;
const stateFn = `(() => {
  const j = document.querySelector('[data-mascot-journey]');
  const h = document.querySelector('#how-it-works');
  const tabs = [...document.querySelectorAll('#how-it-works [role=tab]')];
  const cur = tabs[+h.dataset.howScenario];
  const strong = cur?.querySelector('strong');
  const small = cur?.querySelector('small');
  const s = getComputedStyle(strong || cur);
  const m = getComputedStyle(small || cur);
  return {
    t: Math.round(performance.now()),
    wall: Date.now(),
    y: Math.round(scrollY),
    phase: j?.dataset.mascotJourneyPhase || null,
    hop: j?.dataset.mascotJourneyGuideHop || null,
    scenario: +h?.dataset.howScenario,
    step: +h?.dataset.howStep,
    state: h?.dataset.howState || null,
    playing: h?.dataset.howPlaying || null,
    completed: h?.dataset.howCompleted || null,
    progress: +(+(tabs[+h?.dataset.howScenario]?.style.getPropertyValue('--how-progress') || 0)).toFixed(5),
    proud: j?.dataset.mascotJourneyGuideProud || null,
    expression: j?.dataset.mascotJourneyExpression || null,
    reaction: j?.dataset.mascotJourneyGuideReaction || null,
    tilt: document.querySelector('[data-mascot-journey-runtime]')?.style.transform || '',
    typography: {
      strong: { text: strong?.textContent.trim(), fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight, display: s.display },
      small: { text: small?.textContent.trim(), fontSize: m.fontSize, lineHeight: m.lineHeight, display: m.display, marginTop: m.marginTop },
    },
    canvases: document.querySelectorAll('.lunes-runtime__canvas').length,
    scrollWidth: document.documentElement.scrollWidth,
  };
})()`;
const snap = async (page, label) => ({ label, ...(await page.evaluate(stateFn)) });

let page;
try {
  await launchChrome(HW_ARGS);
  page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || '')));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(e.entry.text); });
  await page.setViewport(1440, 900, { dpr: 1, coarse: false });
  await page.navigate(BASE, 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live' && document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 45000, 'live+ready');
  await sleep(2200);
  out.environment = await page.evaluate(`(() => {
    const gl2 = document.createElement('canvas').getContext('webgl2');
    const dbg = gl2 && gl2.getExtension('WEBGL_debug_renderer_info');
    return {
      userAgent: navigator.userAgent,
      webgl2: !!gl2,
      gpuVendor: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      gpuRenderer: gl2 && dbg ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      viewport: [innerWidth, innerHeight],
      devicePixelRatio,
    };
  })()`);
  const geom = await page.evaluate(geomFn);
  out.geom = geom;
  await animScroll(page, geom.guideY, 1800);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'guide settle');

  // Stabilise at scenario 0 step 01 paused at zero (corrected typography visible in idle).
  await page.evaluate(`(() => {
    const h = document.querySelector('#how-it-works');
    const tabs = [...h.querySelectorAll('[role=tab]')];
    if (+h.dataset.howScenario !== 0) tabs[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    const p = h.querySelectorAll('[role=tabpanel]')[0];
    p.querySelectorAll('.how-caption')[0].click();
  })()`);
  await sleep(200);
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howScenario === '0' && h.dataset.howState === 'paused' && h.dataset.howPlaying === 'false'; })()`, 10000, 'initial pause');
  await sleep(450);

  const cast = await startCast(page, '/tmp/opencode/footage-009a');
  await sleep(1000);
  out.milestones.push(await snap(page, 'typography_paused'));

  // Resume full playback, pause mid-play, resume, and run to completion.
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true'; })()`, 10000, 'play start');
  await sleep(1500);
  out.milestones.push(await snap(page, 'playing_early'));

  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howState === 'paused' && h.dataset.howPlaying === 'false'; })()`, 10000, 'pause mid');
  await sleep(700);
  out.milestones.push(await snap(page, 'paused_mid'));
  await sleep(1000);
  out.milestones.push(await snap(page, 'paused_hold'));

  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))`);
  await waitFor(page, `(() => { const h = document.querySelector('#how-it-works'); return h.dataset.howState === 'playing' && h.dataset.howPlaying === 'true'; })()`, 10000, 'resume');
  await sleep(900);
  out.milestones.push(await snap(page, 'resumed'));

  await waitFor(page, `+document.querySelector('#how-it-works').dataset.howStep === 1`, 15000, 'step 2');
  await sleep(250);
  out.milestones.push(await snap(page, 'step_02'));
  await waitFor(page, `+document.querySelector('#how-it-works').dataset.howStep === 2`, 15000, 'step 3');
  await sleep(250);
  out.milestones.push(await snap(page, 'step_03'));
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 15000, 'complete');
  await sleep(300);
  out.milestones.push(await snap(page, 'complete_proud'));
  await sleep(1400);
  out.milestones.push(await snap(page, 'complete_relaxed'));

  const castRes = await cast.stop();
  const videoPath = `${OUT}/task-009a-how-it-works.mp4`;
  const bytes = encode(cast.dir, castRes.frames, videoPath);
  out.recording = { frames: castRes.frames.length, wallMs: castRes.wallMs, bytes, file: 'task-009a-how-it-works.mp4' };
  out.errors = errors;

  const byLabel = Object.fromEntries(out.milestones.map((m) => [m.label, m]));
  const pausedFrozen = byLabel.paused_mid && byLabel.paused_hold && byLabel.paused_mid.progress === byLabel.paused_hold.progress;
  const resumedAdvanced = byLabel.resumed && byLabel.paused_hold && byLabel.resumed.progress > byLabel.paused_hold.progress;
  const meaningfulMilestones = byLabel.typography_paused && byLabel.playing_early && byLabel.paused_mid && byLabel.paused_hold && byLabel.resumed && byLabel.step_02 && byLabel.step_03 && byLabel.complete_proud && byLabel.complete_relaxed;
  check('recording_captured_and_encoded',
    castRes.frames.length > 20 && bytes > 10000 && castRes.wallMs > 12000 && errors.length === 0 &&
      meaningfulMilestones &&
      byLabel.typography_paused.state === 'paused' && byLabel.typography_paused.typography.strong.fontSize === '17px' &&
      byLabel.typography_paused.typography.strong.fontWeight === '650' && byLabel.typography_paused.typography.small.fontSize === '13px' &&
      byLabel.typography_paused.typography.small.marginTop === '5px' &&
      byLabel.playing_early.state === 'playing' && byLabel.playing_early.progress > byLabel.typography_paused.progress &&
      pausedFrozen && resumedAdvanced &&
      byLabel.step_02.step === 1 && byLabel.step_03.step === 2 &&
      byLabel.complete_proud.completed === 'true' && byLabel.complete_proud.progress === 1 && byLabel.complete_proud.step === 2 &&
      byLabel.complete_relaxed.completed === 'true' && byLabel.complete_relaxed.progress === 1 &&
      out.milestones.every((m) => m.canvases === 1 && m.scrollWidth === 1440),
    { recording: out.recording, milestones: out.milestones.map((m) => ({ label: m.label, state: m.state, scenario: m.scenario, step: m.step, progress: m.progress, completed: m.completed, proud: m.proud, reaction: m.reaction, expression: m.expression })), errors: out.errors });
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  writeFileSync(`${OUT}/recording-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
  try {
    if (out.recording.file) {
      const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames', '-of', 'json', `${OUT}/${out.recording.file}`], { encoding: 'utf8' });
      out.probe = JSON.parse(probe);
      writeFileSync(`${OUT}/recording-results.json`, JSON.stringify(out, null, 2));
      console.log('PROBE', probe.replace(/\s+/g, ' '));
    }
  } catch (e) {
    console.error('ffprobe failed', e);
  }
}
