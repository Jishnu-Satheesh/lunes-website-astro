// Checkpoint 06 — Lifecycle, accessibility and interruption matrix.
// Runs on the local site with real browser WebGL2 (Intel HD620) where relevant.
import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage } from './lib/cdp.mjs';

const URL = process.env.URL || 'http://127.0.0.1:4321/';
const OUT = 'docs/evidence/task-010';
const GPU_FINE_ARGS = [
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const GPU_ARGS = ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--enable-gpu'];

const results = [];
function check(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(page, expr, timeout = 5000, interval = 50) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await page.evaluate(expr)) return true;
    } catch {}
    await sleep(interval);
  }
  return false;
}

async function pressEnter(page) {
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
  await page.send('Input.dispatchKeyEvent', { type: 'char', text: '\r', unmodifiedText: '\r' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
}

const geomExpr = `(() => {
  const q = (s) => document.querySelector(s);
  const r = (e) => { const b = e.getBoundingClientRect(); return { top: b.top + scrollY, left: b.left + scrollX, right: b.right + scrollX, bottom: b.bottom + scrollY, width: b.width, height: b.height }; };
  const sc = q('[data-how-scenarios]');
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')];
  const anchor = q('[data-feature-grid-anchor]');
  const vh = innerHeight;
  const selectorDocTop = r(sc).top;
  const small = matchMedia('(max-width: 1000px)').matches;
  const dest = r(cards[small ? 0 : 3]);
  const departSpan = Math.max(150, vh * .28);
  const departStart = selectorDocTop - vh * .25;
  const departEnd = departStart + departSpan;
  const maxScroll = document.documentElement.scrollHeight - vh;
  const ref = Math.max(dest.top - vh * .94, departEnd + Math.max(48, vh * .06));
  let revealStart = ref;
  if (revealStart > maxScroll - 1) revealStart = Math.max(0, Math.min(ref, maxScroll - 1));
  const revealSpan = Math.max(1, Math.min(Math.max(150, vh * .34), Math.max(1, maxScroll - revealStart)));
  const shift = r(q('[data-shift]'));
  return { vh, maxScroll, selectorDocTop, departSpan, departStart, departEnd, revealStart, revealSpan, triggerY: revealStart + revealSpan + 20, hiddenY: (departEnd + revealStart) / 2, revealMid: revealStart + revealSpan * .5, small, dest, anchor: r(anchor), shift, cards: cards.map(r) };
})()`;

const stateExpr = `(() => {
  const q = (s) => document.querySelector(s);
  const layer = q('[data-mascot-journey]');
  const stage = q('[data-mascot-journey-stage]');
  const rt = q('[data-mascot-journey-runtime]');
  const rtEl = rt?.firstElementChild;
  const fg = q('[data-feature-grid]');
  const bento = q('.bento');
  const shift = q('[data-shift]');
  const shiftCards = q('.shift-cards');
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')];
  const shiftList = [...document.querySelectorAll('[data-shift-card]')];
  const sr = stage.getBoundingClientRect();
  const ar = q('[data-feature-grid-anchor]').getBoundingClientRect();
  const fgActive = cards.map((c, i) => c.classList.contains('ember-active') ? i : -1).filter(i => i >= 0);
  const shiftActive = shiftList.map((c, i) => c.classList.contains('ember-active') ? i : -1).filter(i => i >= 0);
  return {
    state: layer.dataset.mascotJourneyState,
    phase: layer.dataset.mascotJourneyPhase,
    zone: layer.dataset.mascotJourneyZone,
    visible: layer.dataset.mascotJourneyVisible,
    dep: layer.dataset.mascotJourneyFeatureGridDeparture,
    q: layer.dataset.mascotJourneyFeatureGridQ,
    hop: layer.dataset.mascotJourneyFeatureGridHop,
    hops: layer.dataset.mascotJourneyFeatureGridHops,
    settles: layer.dataset.mascotJourneyFeatureGridSettles,
    blinks: layer.dataset.mascotJourneyFeatureGridBlinks,
    attention: layer.dataset.mascotJourneyAttention,
    expr: layer.dataset.mascotJourneyExpression,
    pointer: layer.dataset.mascotJourneyFeatureGridPointer,
    pointerCard: layer.dataset.mascotJourneyFeatureGridCard,
    stageW: sr.width,
    stageLeft: sr.left + scrollX,
    stageTop: sr.top + scrollY,
    stageClip: stage.style.clipPath,
    stageVisibility: stage.style.visibility,
    anchor: { left: ar.left + scrollX, top: ar.top + scrollY, right: ar.right + scrollX, width: ar.width, height: ar.height },
    fgMotion: fg.classList.contains('grid-motion'),
    fgLoop: bento.classList.contains('ember-loop-on'),
    fgActive,
    fgGridOpacity: getComputedStyle(bento.querySelector('.card-grid')).opacity,
    fgGridDisplay: getComputedStyle(bento.querySelector('.card-grid')).display,
    fgStaticDisplay: getComputedStyle(q('[data-feature-grid-mascot-static]')).display,
    fgAttention: fg.dataset.featureGridAttention,
    fgReady: fg.dataset.featureGridReady,
    shiftMotion: shift.classList.contains('motion-on'),
    shiftLoop: shiftCards.classList.contains('ember-loop-on'),
    shiftActive,
    shiftGridOpacity: getComputedStyle(shiftCards.querySelector('.card-grid')).opacity,
    shiftGridDisplay: getComputedStyle(shiftCards.querySelector('.card-grid')).display,
    rootMotion: document.documentElement.dataset.motion || '',
    rootPaused: document.documentElement.dataset.motionPaused || '',
    rootTheme: document.documentElement.dataset.theme || 'light',
    rtTheme: rtEl?.dataset.theme || '',
    rtPaused: rtEl?.dataset.paused || '',
    rtSuspended: rtEl?.dataset.suspended || '',
    rtMode: rtEl?.dataset.mode || '',
    rtWidth: rtEl ? parseFloat(rtEl.style.width || '0') : 0,
    canvasCount: document.querySelectorAll('.lunes-runtime__canvas').length,
    runtimeRoots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length,
    runtimeChildren: rt ? rt.childElementCount : 0,
    staticVisible: [...document.querySelectorAll('[data-hero-mascot-static],[data-shift-mascot-static],[data-gallery-mascot-static],[data-lens-mascot-static],[data-how-guide-static],[data-feature-grid-mascot-static]')].filter(e => getComputedStyle(e).display !== 'none').length,
    scrollY: Math.round(scrollY),
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth,
    innerHeight,
    howScenario: q('[data-how-it-works]')?.dataset.howScenario,
    howStep: q('[data-how-it-works]')?.dataset.howStep,
    howIntent: q('[data-how-it-works]')?.dataset.howIntent,
    howUserPaused: q('[data-how-it-works]')?.dataset.howUserPaused,
  };
})()`;

async function gotoLive(page, timeout = 6000) {
  const ok = await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, timeout);
  await sleep(250);
  return ok;
}

async function runDesktopLifecycle() {
  await launchChrome(GPU_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails.text}:${e.exceptionDetails.exception?.description || ''}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.navigate(URL, 1000);
  const live = await gotoLive(page, 8000);
  check('desktop_live_single_runtime', live && (await page.evaluate(stateExpr)).canvasCount === 1 && (await page.evaluate(stateExpr)).runtimeRoots === 1, JSON.stringify(await page.evaluate(stateExpr)));

  // --- Accessibility semantics / no forced scroll or focus ---
  const a11y = await page.evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const fg = q('[data-feature-grid]');
    const shift = q('[data-shift]');
    const articles = [...fg.querySelectorAll('article')];
    const focusables = [...fg.querySelectorAll('a,button,input,select,textarea,[tabindex],[contenteditable]')].length + [...shift.querySelectorAll('a,button,input,select,textarea,[tabindex],[contenteditable]')].length;
    const layer = q('[data-mascot-journey]');
    return {
      sectionLabelled: fg.getAttribute('aria-labelledby') === 'feature-grid-title' && q('#feature-grid-title')?.textContent.replace(/\\s+/g, ' ').trim() === 'Every detail. Working together.',
      articleCount: articles.length,
      articleLabels: articles.map(a => { const id = a.getAttribute('aria-labelledby'); return id ? q('#' + id)?.textContent.trim() : null; }),
      articleNoInteractive: articles.every(a => a.querySelectorAll('a,button,input,select,textarea,[tabindex]').length === 0),
      decorativeHidden: q('.card-grid')?.getAttribute('aria-hidden') === 'true' && articles.every(a => a.querySelector('.feature-visual')?.getAttribute('aria-hidden') === 'true' && a.querySelector('.feature-number')?.getAttribute('aria-hidden') === 'true'),
      anchorHidden: q('[data-feature-grid-anchor]')?.getAttribute('aria-hidden') === 'true' && q('[data-feature-grid-mascot-static]')?.getAttribute('alt') === '',
      layerHidden: layer.getAttribute('aria-hidden') === 'true',
      pointerNone: [layer, q('[data-mascot-journey-stage]'), q('[data-mascot-journey-runtime]'), q('.card-grid')].every(e => getComputedStyle(e).pointerEvents === 'none'),
      shiftLabelled: shift.getAttribute('aria-labelledby') === 'shift-heading',
      focusables,
      audioVideo: document.querySelectorAll('audio,video').length,
      initialScrollY: Math.round(scrollY),
      initialActive: document.activeElement === document.body,
    };
  })()`);
  check('a11y_semantics_decorative_hidden_no_focusables_audio', a11y.sectionLabelled && a11y.articleCount === 5 && a11y.articleLabels.join('|') === 'Brand context, carried forward.|Research with permission.|The final say is yours.|Creative that stays connected.|Learning that carries forward.' && a11y.articleNoInteractive && a11y.decorativeHidden && a11y.anchorHidden && a11y.layerHidden && a11y.pointerNone && a11y.shiftLabelled && a11y.focusables === 0 && a11y.audioVideo === 0, JSON.stringify(a11y));
  await sleep(600);
  const afterIdle = await page.evaluate(`({ scrollY: Math.round(scrollY), active: document.activeElement === document.body, scrollWidth: document.documentElement.scrollWidth, innerWidth })`);
  check('no_forced_scroll_focus_or_overflow_on_load', afterIdle.scrollY === 0 && afterIdle.active && afterIdle.scrollWidth <= afterIdle.innerWidth + 1, JSON.stringify(afterIdle));

  await page.send('Accessibility.enable');
  const ax = await page.send('Accessibility.getFullAXTree');
  const axNodes = (ax.nodes || []).map(n => ({ role: n.role?.value, name: n.name?.value || '', ignored: !!n.ignored }));
  const titles = ['Brand context, carried forward.', 'Research with permission.', 'The final say is yours.', 'Creative that stays connected.', 'Learning that carries forward.'];
  const axHeadings = axNodes.filter(n => n.role === 'heading').map(n => n.name);
  const axFeatureHeading = axNodes.find(n => n.role === 'heading' && n.name === 'Every detail. Working together.');
  check('ax_tree_exposes_feature_headings_and_titles', !!axFeatureHeading && titles.every(t => axHeadings.includes(t)), JSON.stringify({ featureHeading: axFeatureHeading, matchedTitles: titles.filter(t => axHeadings.includes(t)), headingCount: axHeadings.length }));

  // --- Contrast light/dark tokens ---
  const contrastExpr = `(() => {
    const parse = (s) => {
      s = s.trim();
      if (s.startsWith('#')) {
        const h = s.slice(1);
        const v = h.length === 3 ? h.split('').map(c => parseInt(c + c, 16)) : [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
        return v;
      }
      const m = s.match(/[0-9.]+/g) || [0,0,0];
      return [parseFloat(m[0]), parseFloat(m[1]), parseFloat(m[2])];
    };
    const lum = (rgb) => {
      const a = rgb.map(v => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    };
    const ratio = (a, b) => { const la = lum(parse(a)), lb = lum(parse(b)); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };
    const fg = document.querySelector('#feature-grid');
    const cs = getComputedStyle(fg);
    const card = cs.getPropertyValue('--grid-card');
    const ink = cs.getPropertyValue('--ink');
    const muted = cs.getPropertyValue('--muted');
    const shift = getComputedStyle(document.querySelector('#shift'));
    return {
      theme: document.documentElement.dataset.theme || 'light',
      card: card.trim(), ink: ink.trim(), muted: muted.trim(),
      inkCard: +ratio(ink, card).toFixed(2), mutedCard: +ratio(muted, card).toFixed(2),
      shiftText: +ratio(shift.getPropertyValue('--shift-text'), shift.getPropertyValue('--shift-top')).toFixed(2),
      shiftMuted: +ratio(shift.getPropertyValue('--shift-muted'), shift.getPropertyValue('--shift-top')).toFixed(2),
    };
  })()`;
  const contrastLight = await page.evaluate(contrastExpr);
  check('contrast_light_theme_text_tokens', contrastLight.theme === 'light' && contrastLight.inkCard >= 7 && contrastLight.mutedCard >= 4.5 && contrastLight.shiftText >= 7 && contrastLight.shiftMuted >= 4.5, JSON.stringify(contrastLight));

  // --- Keyboard theme toggle + shared pause button ---
  const kbTheme = await page.evaluate(`(async () => {
    const btn = document.querySelector('[data-theme-toggle]');
    if (!btn) return { error: 'no toggle' };
    btn.focus({ preventScroll: true });
    return { hidden: btn.hidden, active: document.activeElement === btn, theme: document.documentElement.dataset.theme || 'light', scrollY: Math.round(scrollY) };
  })()`);
  await pressEnter(page);
  await sleep(150);
  const darkAfterKey = await page.evaluate(`({ theme: document.documentElement.dataset.theme || 'light', active: document.activeElement?.hasAttribute('data-theme-toggle'), aria: document.querySelector('[data-theme-toggle]')?.getAttribute('aria-checked'), scrollY: Math.round(scrollY) })`);
  const contrastDark = await page.evaluate(contrastExpr);
  check('keyboard_theme_toggle_light_dark_contrast', !kbTheme.hidden && kbTheme.active && kbTheme.scrollY === 0 && darkAfterKey.theme === 'dark' && darkAfterKey.aria === 'true' && darkAfterKey.scrollY === 0 && contrastDark.theme === 'dark' && contrastDark.inkCard >= 7 && contrastDark.mutedCard >= 4.5 && contrastDark.shiftText >= 7 && contrastDark.shiftMuted >= 4.5, JSON.stringify({ kbTheme, darkAfterKey, contrastDark }));
  await pressEnter(page);
  await sleep(150);
  const lightAgain = await page.evaluate(`({ theme: document.documentElement.dataset.theme || 'light', active: document.activeElement?.hasAttribute('data-theme-toggle') })`);
  check('keyboard_theme_toggle_back_to_light', lightAgain.theme === 'light' && lightAgain.active, JSON.stringify(lightAgain));

  const kbPause = await page.evaluate(`(() => {
    const btn = document.querySelector('[data-hero-motion-toggle]');
    btn.focus({ preventScroll: true });
    return { hidden: btn.hidden, disabled: btn.disabled, active: document.activeElement === btn, scrollY: Math.round(scrollY) };
  })()`);
  await pressEnter(page);
  await sleep(150);
  const pausedKey = await page.evaluate(`({ paused: document.documentElement.dataset.motionPaused || '', aria: document.querySelector('[data-hero-motion-toggle]')?.getAttribute('aria-pressed'), scrollY: Math.round(scrollY), active: document.activeElement?.hasAttribute('data-hero-motion-toggle') })`);
  await pressEnter(page);
  await sleep(150);
  const resumedKey = await page.evaluate(`({ paused: document.documentElement.dataset.motionPaused || '', aria: document.querySelector('[data-hero-motion-toggle]')?.getAttribute('aria-pressed'), scrollY: Math.round(scrollY) })`);
  check('keyboard_shared_pause_button_toggles_without_scroll', !kbPause.hidden && !kbPause.disabled && kbPause.active && kbPause.scrollY === 0 && pausedKey.paused === 'true' && pausedKey.aria === 'true' && pausedKey.scrollY === 0 && resumedKey.paused === '' && resumedKey.aria === 'false' && resumedKey.scrollY === 0, JSON.stringify({ kbPause, pausedKey, resumedKey }));

  // --- Offscreen re-entry: Shift retains index ---
  const geom = await page.evaluate(geomExpr);
  const shiftScroll = Math.round(geom.shift.top + Math.min(360, geom.shift.height * .35));
  await page.evaluate(`window.scrollTo(0, ${shiftScroll})`);
  const shiftActiveOk = await waitFor(page, `document.querySelectorAll('[data-shift-card].ember-active').length === 1 && document.querySelector('.shift-cards').classList.contains('ember-loop-on')`, 4000);
  await sleep(150);
  const shiftBefore = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, 0)`);
  await sleep(700);
  const shiftOff = await page.evaluate(stateExpr);
  await sleep(900);
  await page.evaluate(`window.scrollTo(0, ${shiftScroll})`);
  await sleep(500);
  const shiftBack = await page.evaluate(stateExpr);
  check('offscreen_reentry_shift_retains_index', shiftActiveOk && shiftBefore.shiftActive.length === 1 && shiftOff.shiftActive.length === 0 && !shiftOff.shiftLoop && shiftBack.shiftLoop && shiftBack.shiftActive.length === 1 && shiftBack.shiftActive[0] === shiftBefore.shiftActive[0], JSON.stringify({ before: shiftBefore.shiftActive, off: { active: shiftOff.shiftActive, loop: shiftOff.shiftLoop }, back: { active: shiftBack.shiftActive, loop: shiftBack.shiftLoop } }));

  // --- Feature Grid arrival, offscreen re-entry retains index ---
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const arrived = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  const fgLoopOk = await waitFor(page, `document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1 && document.querySelector('.bento').classList.contains('ember-loop-on')`, 3000);
  await sleep(150);
  const fgBefore = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, 0)`);
  await sleep(700);
  const fgOff = await page.evaluate(stateExpr);
  await sleep(900);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const fgReentryOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(250);
  const fgBack = await page.evaluate(stateExpr);
  check('offscreen_reentry_feature_grid_retains_index_and_new_passage_hops', arrived && fgLoopOk && fgBefore.fgActive.length === 1 && fgOff.fgActive.length === 0 && !fgOff.fgLoop && fgReentryOk && fgBack.fgLoop && fgBack.fgActive.length === 1 && fgBack.fgActive[0] === fgBefore.fgActive[0] && fgBack.phase === 'feature-grid-idle' && fgBack.hop === 'settled' && fgBack.hops === String(Number(fgBefore.hops) + 1) && fgBack.settles === fgBack.hops, JSON.stringify({ arrived, before: { active: fgBefore.fgActive, hops: fgBefore.hops }, off: { active: fgOff.fgActive, loop: fgOff.fgLoop }, back: { active: fgBack.fgActive, loop: fgBack.fgLoop, hops: fgBack.hops, settles: fgBack.settles, hop: fgBack.hop, phase: fgBack.phase } }));

  // --- Pause during dwell (Feature Grid) ---
  const dwellActive = (await page.evaluate(stateExpr)).fgActive[0];
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(180);
  const pausedDwell = await page.evaluate(stateExpr);
  await sleep(900);
  const pausedDwellLater = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(450);
  const resumedDwell = await page.evaluate(stateExpr);
  check('pause_during_dwell_stops_both_loops_and_resumes_retained', pausedDwell.rootPaused === 'true' && pausedDwell.fgActive.length === 0 && !pausedDwell.fgLoop && pausedDwell.fgGridOpacity === '0' && pausedDwellLater.fgActive.length === 0 && resumedDwell.rootPaused === '' && resumedDwell.fgLoop && resumedDwell.fgActive.length === 1 && resumedDwell.fgActive[0] === dwellActive, JSON.stringify({ dwellActive, paused: { active: pausedDwell.fgActive, loop: pausedDwell.fgLoop, opacity: pausedDwell.fgGridOpacity, paused: pausedDwell.rootPaused }, later: pausedDwellLater.fgActive, resumed: { active: resumedDwell.fgActive, loop: resumedDwell.fgLoop, paused: resumedDwell.rootPaused } }));

  // --- Pause during exit fade retains the pre-fade index ---
  const fadeWait = await page.evaluate(`(async () => {
    const bento = document.querySelector('.bento');
    const cards = [...document.querySelectorAll('[data-feature-grid-card]')];
    const t0 = performance.now();
    let prev = cards.findIndex(c => c.classList.contains('ember-active'));
    if (prev < 0) return { error: 'no active', prev };
    while (performance.now() - t0 < 6500) {
      const cur = cards.findIndex(c => c.classList.contains('ember-active'));
      if (cur === -1 && bento.classList.contains('ember-loop-on')) {
        return { prev, elapsed: Math.round(performance.now() - t0), inFade: true };
      }
      await new Promise(r => setTimeout(r, 8));
    }
    return { timeout: true, prev };
  })()`);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(150);
  const pausedFade = await page.evaluate(stateExpr);
  await sleep(950);
  const pausedFadeLater = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(450);
  const resumedFade = await page.evaluate(stateExpr);
  check('pause_during_fade_stops_timer_and_resumes_old_index', fadeWait.inFade && pausedFade.rootPaused === 'true' && !pausedFade.fgLoop && pausedFade.fgActive.length === 0 && pausedFadeLater.fgActive.length === 0 && resumedFade.fgLoop && resumedFade.fgActive.length === 1 && resumedFade.fgActive[0] === fadeWait.prev, JSON.stringify({ fadeWait, paused: { active: pausedFade.fgActive, loop: pausedFade.fgLoop, paused: pausedFade.rootPaused }, later: pausedFadeLater.fgActive, resumed: { active: resumedFade.fgActive, loop: resumedFade.fgLoop } }));

  // --- Pause during arrival flight ---
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealMid)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2000);
  await sleep(180);
  const preFlight = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const flightPhase = await page.evaluate(`(async () => {
    const l = document.querySelector('[data-mascot-journey]');
    const t0 = performance.now();
    while (performance.now() - t0 < 2500) {
      const p = l.dataset.mascotJourneyPhase, h = l.dataset.mascotJourneyFeatureGridHop;
      if (p === 'feature-grid-arrival' && (h === 'hopstart' || h === 'takeoff' || h === 'apex')) {
        return { phase: p, hop: h, hops: l.dataset.mascotJourneyFeatureGridHops, settles: l.dataset.mascotJourneyFeatureGridSettles, blinks: l.dataset.mascotJourneyFeatureGridBlinks };
      }
      if (p === 'feature-grid-idle' && h === 'settled') return { already: true, phase: p, hop: h };
      await new Promise(r => setTimeout(r, 15));
    }
    return { timeout: true, phase: l.dataset.mascotJourneyPhase, hop: l.dataset.mascotJourneyFeatureGridHop };
  })()`);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(180);
  const pausedFlight = await page.evaluate(stateExpr);
  await sleep(700);
  const pausedFlightLater = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  const flightResumedOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4000);
  await sleep(200);
  const resumedFlight = await page.evaluate(stateExpr);
  check('pause_during_flight_freezes_hop_and_finishes_once', !flightPhase.already && flightPhase.phase === 'feature-grid-arrival' && pausedFlight.rootPaused === 'true' && pausedFlightLater.hop === pausedFlight.hop && pausedFlightLater.hops === pausedFlight.hops && pausedFlightLater.settles === pausedFlight.settles && pausedFlightLater.blinks === pausedFlight.blinks && flightResumedOk && resumedFlight.phase === 'feature-grid-idle' && resumedFlight.hop === 'settled' && resumedFlight.hops === pausedFlight.hops && Number(resumedFlight.settles) === Number(pausedFlight.settles) + 1 && Number(resumedFlight.blinks) === Number(pausedFlight.blinks) + 1, JSON.stringify({ flightPhase, paused: { hop: pausedFlight.hop, hops: pausedFlight.hops, settles: pausedFlight.settles, blinks: pausedFlight.blinks, paused: pausedFlight.rootPaused }, later: { hop: pausedFlightLater.hop, hops: pausedFlightLater.hops, settles: pausedFlightLater.settles, blinks: pausedFlightLater.blinks }, resumed: { phase: resumedFlight.phase, hop: resumedFlight.hop, hops: resumedFlight.hops, settles: resumedFlight.settles, blinks: resumedFlight.blinks } }));

  // --- Pointer enter/exit during dwell and arrival ---
  const centers = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: centers[0].x, y: centers[0].y, button: 'none' });
  await sleep(650);
  const hover0 = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(180);
  const hoverPaused = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(200);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: centers[3].x, y: centers[3].y, button: 'none' });
  await sleep(650);
  const hover3 = await page.evaluate(stateExpr);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await sleep(800);
  const hoverOut = await page.evaluate(stateExpr);
  const hopsBeforePtrFlight = Number(hoverOut.hops);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealMid)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2000);
  await sleep(150);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-arrival'`, 1500);
  const ptrCenters = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ptrCenters[0].x, y: ptrCenters[0].y, button: 'none' });
  await sleep(100);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4000);
  await sleep(650);
  const ptrFlightEnd = await page.evaluate(stateExpr);
  check('pointer_enter_exit_during_dwell_and_arrival_clean', hover0.pointer === 'tracking' && hover0.pointerCard === '0' && hoverPaused.attention === 'neutral' && hoverPaused.pointer === 'neutral' && hover3.pointer === 'tracking' && hover3.pointerCard === '3' && hoverOut.attention === 'neutral' && hoverOut.pointer === 'neutral' && ptrFlightEnd.phase === 'feature-grid-idle' && ptrFlightEnd.hop === 'settled' && Number(ptrFlightEnd.hops) === hopsBeforePtrFlight + 1 && ptrFlightEnd.pointer === 'neutral' && ptrFlightEnd.attention === 'neutral' && Math.abs(parseFloat(ptrFlightEnd.stageClip.match(/inset\\(0px 0px ([0-9.]+)px\\)/)?.[1] || '0')) >= 0, JSON.stringify({ hover0: { pointer: hover0.pointer, card: hover0.pointerCard }, hoverPaused: { att: hoverPaused.attention, ptr: hoverPaused.pointer }, hover3: { pointer: hover3.pointer, card: hover3.pointerCard }, hoverOut: { att: hoverOut.attention, ptr: hoverOut.pointer }, hopsBeforePtrFlight, ptrFlightEnd: { phase: ptrFlightEnd.phase, hop: ptrFlightEnd.hop, hops: ptrFlightEnd.hops, pointer: ptrFlightEnd.pointer, attention: ptrFlightEnd.attention } }));

  // --- Quiet suppresses Feature Grid hop and does not replay on exit ---
  const preQuiet = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealMid)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2000);
  await sleep(200);
  await page.evaluate(`document.documentElement.dataset.motion = 'quiet'`);
  await sleep(180);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  await sleep(500);
  const quietArrived = await page.evaluate(stateExpr);
  await page.evaluate(`delete document.documentElement.dataset.motion`);
  await sleep(450);
  const quietExit = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealMid)})`);
  await sleep(250);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const expressiveAgainOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4000);
  await sleep(200);
  const expressiveAgain = await page.evaluate(stateExpr);
  check('quiet_suppresses_hop_without_replay_then_expressive_hops', quietArrived.rootMotion === 'quiet' && quietArrived.phase === 'feature-grid-idle' && quietArrived.hop === 'suppressed' && quietArrived.hops === preQuiet.hops && quietArrived.settles === preQuiet.settles && quietExit.hop === 'suppressed' && quietExit.hops === preQuiet.hops && expressiveAgainOk && expressiveAgain.hops === String(Number(preQuiet.hops) + 1) && Number(expressiveAgain.settles) === Number(preQuiet.settles) + 1, JSON.stringify({ preQuiet: { hops: preQuiet.hops, settles: preQuiet.settles }, quietArrived: { motion: quietArrived.rootMotion, phase: quietArrived.phase, hop: quietArrived.hop, hops: quietArrived.hops, settles: quietArrived.settles }, quietExit: { hop: quietExit.hop, hops: quietExit.hops }, expressiveAgain: { phase: expressiveAgain.phase, hop: expressiveAgain.hop, hops: expressiveAgain.hops, settles: expressiveAgain.settles } }));

  // --- Hidden/visible document stops/resumes Ember loop ---
  await waitFor(page, `document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1`, 3000);
  const preHidden = await page.evaluate(stateExpr);
  await page.evaluate(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(300);
  const hiddenTab = await page.evaluate(stateExpr);
  await sleep(700);
  const hiddenTabLater = await page.evaluate(stateExpr);
  await page.evaluate(`(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(650);
  const visibleTab = await page.evaluate(stateExpr);
  check('hidden_document_stops_loops_and_resumes_without_extra_hop', hiddenTab.fgActive.length === 0 && !hiddenTab.fgLoop && hiddenTabLater.fgActive.length === 0 && visibleTab.fgLoop && visibleTab.fgActive.length === 1 && visibleTab.fgActive[0] === preHidden.fgActive[0] && visibleTab.hops === preHidden.hops && visibleTab.canvasCount === 1, JSON.stringify({ pre: preHidden.fgActive, hidden: { active: hiddenTab.fgActive, loop: hiddenTab.fgLoop }, later: hiddenTabLater.fgActive, visible: { active: visibleTab.fgActive, loop: visibleTab.fgLoop, hops: visibleTab.hops, canvas: visibleTab.canvasCount } }));

  // --- Quiet / off / reduced mid-loop ---
  const midActive = (await page.evaluate(stateExpr)).fgActive[0];
  await page.evaluate(`document.documentElement.dataset.motion = 'quiet'`);
  await sleep(250);
  const quietMid = await page.evaluate(stateExpr);
  await sleep(500);
  const quietMidLater = await page.evaluate(stateExpr);
  await page.evaluate(`delete document.documentElement.dataset.motion`);
  await sleep(450);
  const quietMidBack = await page.evaluate(stateExpr);
  check('quiet_mid_loop_stops_and_resumes_retained', quietMid.rootMotion === 'quiet' && quietMid.fgActive.length === 0 && !quietMid.fgLoop && quietMid.fgGridOpacity === '0' && quietMidLater.fgActive.length === 0 && quietMidBack.fgLoop && quietMidBack.fgActive.length === 1 && quietMidBack.fgActive[0] === midActive, JSON.stringify({ midActive, quiet: { active: quietMid.fgActive, loop: quietMid.fgLoop, opacity: quietMid.fgGridOpacity }, later: quietMidLater.fgActive, back: { active: quietMidBack.fgActive, loop: quietMidBack.fgLoop } }));

  await page.evaluate(`document.documentElement.dataset.motion = 'off'`);
  await sleep(400);
  const offMid = await page.evaluate(stateExpr);
  await sleep(400);
  const offMidLater = await page.evaluate(stateExpr);
  await page.evaluate(`delete document.documentElement.dataset.motion`);
  const liveAgainOff = await gotoLive(page, 7000);
  const waitLoopOff = await waitFor(page, `document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1 && document.querySelector('.bento').classList.contains('ember-loop-on')`, 3000);
  const offMidBack = await page.evaluate(stateExpr);
  check('off_mid_loop_tears_down_static_and_restores_single_runtime', offMid.rootMotion === 'off' && offMid.fgActive.length === 0 && !offMid.fgLoop && offMid.fgGridDisplay === 'none' && offMid.state === 'static' && offMid.canvasCount === 0 && offMidLater.state === 'static' && offMid.staticVisible > 0 && liveAgainOff && offMidBack.state === 'live' && offMidBack.canvasCount === 1 && offMidBack.runtimeRoots === 1 && offMidBack.fgLoop && offMidBack.fgActive.length === 1 && offMidBack.fgGridDisplay !== 'none', JSON.stringify({ off: { state: offMid.state, active: offMid.fgActive, loop: offMid.fgLoop, display: offMid.fgGridDisplay, canvas: offMid.canvasCount, staticVisible: offMid.staticVisible }, later: offMidLater.state, back: { state: offMidBack.state, canvas: offMidBack.canvasCount, roots: offMidBack.runtimeRoots, loop: offMidBack.fgLoop, active: offMidBack.fgActive, display: offMidBack.fgGridDisplay } }));

  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await sleep(450);
  const reducedMid = await page.evaluate(stateExpr);
  await page.send('Emulation.setEmulatedMedia', { features: [] });
  const liveAgainReduced = await gotoLive(page, 7000);
  const waitLoopReduced = await waitFor(page, `document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1 && document.querySelector('.bento').classList.contains('ember-loop-on')`, 3000);
  const reducedBack = await page.evaluate(stateExpr);
  check('reduced_motion_mid_loop_hides_grid_static_and_restores', reducedMid.fgActive.length === 0 && !reducedMid.fgLoop && reducedMid.fgGridDisplay === 'none' && reducedMid.state === 'static' && reducedMid.canvasCount === 0 && reducedMid.fgStaticDisplay !== 'none' && liveAgainReduced && reducedBack.state === 'live' && reducedBack.canvasCount === 1 && reducedBack.fgLoop && reducedBack.fgActive.length === 1 && reducedBack.fgStaticDisplay === 'none', JSON.stringify({ reduced: { state: reducedMid.state, active: reducedMid.fgActive, loop: reducedMid.fgLoop, display: reducedMid.fgGridDisplay, canvas: reducedMid.canvasCount, static: reducedMid.fgStaticDisplay }, back: { state: reducedBack.state, canvas: reducedBack.canvasCount, loop: reducedBack.fgLoop, active: reducedBack.fgActive, static: reducedBack.fgStaticDisplay } }));

  // Shift quiet mid-loop
  await page.evaluate(`window.scrollTo(0, ${shiftScroll})`);
  const shiftLoopAgain = await waitFor(page, `document.querySelectorAll('[data-shift-card].ember-active').length === 1 && document.querySelector('.shift-cards').classList.contains('ember-loop-on')`, 3000);
  const shiftActiveNow = (await page.evaluate(stateExpr)).shiftActive[0];
  await page.evaluate(`document.documentElement.dataset.motion = 'quiet'`);
  await sleep(220);
  const shiftQuiet = await page.evaluate(stateExpr);
  await page.evaluate(`delete document.documentElement.dataset.motion`);
  await sleep(450);
  const shiftQuietBack = await page.evaluate(stateExpr);
  check('quiet_mid_loop_shift_stops_and_resumes_retained', shiftLoopAgain && shiftQuiet.shiftActive.length === 0 && !shiftQuiet.shiftLoop && shiftQuiet.shiftGridOpacity === '0' && shiftQuietBack.shiftLoop && shiftQuietBack.shiftActive.length === 1 && shiftQuietBack.shiftActive[0] === shiftActiveNow, JSON.stringify({ shiftActiveNow, quiet: { active: shiftQuiet.shiftActive, loop: shiftQuiet.shiftLoop, opacity: shiftQuiet.shiftGridOpacity }, back: { active: shiftQuietBack.shiftActive, loop: shiftQuietBack.shiftLoop } }));

  // --- Rapid scroll / skipped section / oscillation / restored reload ---
  await page.evaluate(`window.scrollTo(0, 0)`);
  await sleep(500);
  const beforeSkip = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const skipOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(200);
  const afterSkip = await page.evaluate(stateExpr);
  check('skipped_section_direct_jump_triggers_one_arrival', skipOk && afterSkip.hops === String(Number(beforeSkip.hops) + 1) && Number(afterSkip.settles) === Number(beforeSkip.settles) + 1, JSON.stringify({ before: { hops: beforeSkip.hops, settles: beforeSkip.settles }, after: { phase: afterSkip.phase, hop: afterSkip.hop, hops: afterSkip.hops, settles: afterSkip.settles } }));

  const hopsBeforeOsc = afterSkip.hops;
  for (const frac of [0.94, 0.96, 0.99, 0.995, 0.96, 0.94, 0.97]) {
    await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealStart + geom.revealSpan * frac)})`);
    await sleep(90);
  }
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  await sleep(500);
  const afterOsc = await page.evaluate(stateExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealMid)})`);
  await sleep(250);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const rearmOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(150);
  const afterRearm = await page.evaluate(stateExpr);
  check('threshold_oscillation_no_replay_and_genuine_rearm_one_hop', afterOsc.hops === hopsBeforeOsc && rearmOk && afterRearm.hops === String(Number(hopsBeforeOsc) + 1) && Number(afterRearm.settles) === Number(afterRearm.hops), JSON.stringify({ hopsBeforeOsc, afterOsc: { hops: afterOsc.hops, q: afterOsc.q, phase: afterOsc.phase }, afterRearm: { hops: afterRearm.hops, settles: afterRearm.settles, hop: afterRearm.hop } }));

  const rapidYs = [0, shiftScroll, Math.round(geom.selectorDocTop - 360), Math.round(geom.departStart + geom.departSpan * .5), Math.round(geom.hiddenY), Math.round(geom.revealMid), Math.round(geom.triggerY), Math.round(geom.hiddenY), Math.round(geom.triggerY), 0, Math.round(geom.triggerY)];
  for (const y of rapidYs) {
    await page.evaluate(`window.scrollTo(0, ${y})`);
    await sleep(55);
  }
  const rapidOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 5000);
  await sleep(350);
  const rapid = await page.evaluate(stateExpr);
  check('rapid_scroll_single_runtime_coherent_no_overflow', rapidOk && rapid.canvasCount === 1 && rapid.runtimeRoots === 1 && rapid.staticVisible === 0 && rapid.scrollWidth <= rapid.innerWidth + 1 && Number(rapid.settles) <= Number(rapid.hops) && Number(rapid.blinks) <= Number(rapid.settles) && rapid.phase === 'feature-grid-idle', JSON.stringify({ rapidOk, phase: rapid.phase, hop: rapid.hop, hops: rapid.hops, settles: rapid.settles, blinks: rapid.blinks, canvas: rapid.canvasCount, roots: rapid.runtimeRoots, staticVisible: rapid.staticVisible, scrollWidth: rapid.scrollWidth, innerWidth: rapid.innerWidth }));

  // Restored scroll reload at Feature Grid resolves idle suppressed without replay
  await page.evaluate(`location.reload()`);
  await sleep(1400);
  const restoredLive = await gotoLive(page, 8000);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle'`, 4000);
  await sleep(300);
  const restored = await page.evaluate(stateExpr);
  const restoredGeom = await page.evaluate(geomExpr);
  check('restored_scroll_reload_resolves_idle_without_replay', restoredLive && restored.scrollY > 0 && restored.phase === 'feature-grid-idle' && restored.hop === 'suppressed' && restored.hops === '0' && restored.settles === '0' && restored.blinks === '0' && restored.canvasCount === 1 && Math.abs(restored.stageLeft - (restored.anchor.left - (restored.stageW - restored.anchor.width) / 2)) < .7, JSON.stringify({ scrollY: restored.scrollY, phase: restored.phase, hop: restored.hop, hops: restored.hops, settles: restored.settles, blinks: restored.blinks, stageLeft: restored.stageLeft, anchor: restored.anchor, stageW: restored.stageW, geomTrigger: restoredGeom.triggerY }));

  check('desktop_lifecycle_no_console_or_runtime_errors', errors.length === 0, JSON.stringify(errors));
  await page.close();
  await closeChrome();
}

async function runThemeResizeFallback() {
  await launchChrome(GPU_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails.text}:${e.exceptionDetails.exception?.description || ''}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.navigate(URL, 1000);
  const live = await gotoLive(page, 8000);
  const geom = await page.evaluate(geomExpr);
  check('resize_theme_session_live', live && (await page.evaluate(stateExpr)).canvasCount === 1, '');

  // Dark theme before arrival, light toggle while idle loop runs.
  await page.evaluate(`document.documentElement.dataset.theme = 'dark'`);
  await sleep(150);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const arrived = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await waitFor(page, `document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1`, 3000);
  await sleep(150);
  const dark = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-theme-toggle]').click()`);
  await sleep(300);
  const light = await page.evaluate(stateExpr);
  check('theme_switch_dark_light_preserves_runtime_loop_and_index', arrived && dark.rootTheme === 'dark' && dark.rtTheme === 'dark' && dark.fgLoop && dark.fgActive.length === 1 && Math.abs(dark.stageW - 137.066) < .5 && dark.canvasCount === 1 && light.rootTheme === 'light' && light.rtTheme === 'light' && light.fgLoop && light.fgActive.length === 1 && light.fgActive[0] === dark.fgActive[0] && Math.abs(light.stageW - 137.066) < .5 && light.canvasCount === 1 && light.hops === dark.hops, JSON.stringify({ dark: { theme: dark.rootTheme, rt: dark.rtTheme, active: dark.fgActive, stageW: dark.stageW, hops: dark.hops }, light: { theme: light.rootTheme, rt: light.rtTheme, active: light.fgActive, stageW: light.stageW, hops: light.hops } }));

  // Resize while clipped in reveal.
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealMid)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2500);
  await sleep(200);
  const clipBefore = await page.evaluate(stateExpr);
  await page.setViewport(1600, 900, { dpr: 1 });
  await sleep(400);
  const clipAfter = await page.evaluate(stateExpr);
  const geom2 = await page.evaluate(geomExpr);
  const expLeftClip = clipAfter.anchor.left - (clipAfter.stageW - clipAfter.anchor.width) / 2;
  check('resize_while_clipped_recalculates_reveal_geometry', clipAfter.phase === 'feature-grid-reveal' && Math.abs(clipAfter.stageLeft - clipBefore.stageLeft) > 5 && Math.abs(clipAfter.stageLeft - expLeftClip) < .7 && clipAfter.canvasCount === 1 && clipAfter.runtimeRoots === 1, JSON.stringify({ beforeLeft: clipBefore.stageLeft, afterLeft: clipAfter.stageLeft, expectedLeft: expLeftClip, phase: clipAfter.phase, stageW: clipAfter.stageW }));

  // Genuine new passage then resize while airborne.
  const hopsBeforeAir = clipAfter.hops;
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom2.hiddenY)})`);
  await sleep(250);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom2.triggerY)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-arrival'`, 1800);
  await page.setViewport(1440, 900, { dpr: 1 });
  await sleep(220);
  const landedOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(300);
  const landed = await page.evaluate(stateExpr);
  const geomLanded = await page.evaluate(geomExpr);
  const landedGround = landed.stageTop + landed.stageW * ((1.425 - -0.9729424118995667) / 2.85);
  const expLeftLanded = landed.anchor.left - (landed.stageW - landed.anchor.width) / 2;
  check('resize_while_airborne_lands_at_recalculated_card04', landedOk && landed.phase === 'feature-grid-idle' && landed.hops === String(Number(hopsBeforeAir) + 1) && landed.settles === landed.hops && Math.abs(landedGround - geomLanded.cards[3].top) < .7 && Math.abs(landed.stageLeft - expLeftLanded) < .7 && Math.abs(landed.stageW - 137.066) < .5 && landed.canvasCount === 1, JSON.stringify({ hopsBeforeAir, phase: landed.phase, hops: landed.hops, settles: landed.settles, ground: landedGround, destTop: geomLanded.cards[3].top, left: landed.stageLeft, expectedLeft: expLeftLanded }));

  // Breakpoint swaps.
  const hopsAfterLanded = landed.hops;
  await page.setViewport(768, 1024, { dpr: 1 });
  await sleep(500);
  const tablet = await page.evaluate(stateExpr);
  const geomTablet = await page.evaluate(geomExpr);
  const tabletGround = tablet.stageTop + tablet.stageW * ((1.425 - -0.9729424118995667) / 2.85);
  check('breakpoint_swap_tablet_first_card_anchor_no_duplicate', tablet.phase === 'feature-grid-idle' && tablet.hops === hopsAfterLanded && Math.abs(tablet.anchor.width - 96) < .5 && Math.abs(tablet.stageW - 137.066) < .5 && Math.abs(tabletGround - geomTablet.cards[0].top) < .7 && tablet.anchor.top < geomTablet.cards[0].top && tablet.canvasCount === 1 && tablet.runtimeRoots === 1 && tablet.scrollWidth <= tablet.innerWidth + 1, JSON.stringify({ phase: tablet.phase, hops: tablet.hops, anchorW: tablet.anchor.width, stageW: tablet.stageW, ground: tabletGround, firstTop: geomTablet.cards[0].top }));

  await page.setViewport(390, 844, { dpr: 1, mobile: true });
  await sleep(450);
  const geomMobile = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geomMobile.triggerY)})`);
  const mobileOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(300);
  const mobile = await page.evaluate(stateExpr);
  const geomMobile2 = await page.evaluate(geomExpr);
  const mobileGround = mobile.stageTop + mobile.stageW * ((1.425 - -0.9729424118995667) / 2.85);
  const mobileRightGap = geomMobile2.cards[0].right - mobile.anchor.right;
  check('breakpoint_swap_mobile_72px_anchor_16px_offset', mobileOk && mobile.phase === 'feature-grid-idle' && mobile.hop === 'settled' && Number(mobile.hops) >= Number(hopsAfterLanded) && Math.abs(mobile.anchor.width - 72) < .5 && Math.abs(mobile.stageW - 102.8) < .5 && Math.abs(mobileGround - geomMobile2.cards[0].top) < .7 && Math.abs(mobileRightGap - 16) < .7 && mobile.canvasCount === 1 && mobile.runtimeRoots === 1 && mobile.scrollWidth <= mobile.innerWidth + 1, JSON.stringify({ phase: mobile.phase, hops: mobile.hops, settles: mobile.settles, anchorW: mobile.anchor.width, stageW: mobile.stageW, ground: mobileGround, firstTop: geomMobile2.cards[0].top, rightGap: mobileRightGap }));

  await page.setViewport(1200, 900, { dpr: 1 });
  await sleep(450);
  const geomBack = await page.evaluate(geomExpr);
  if ((await page.evaluate(stateExpr)).phase !== 'feature-grid-idle') {
    await page.evaluate(`window.scrollTo(0, ${Math.round(geomBack.triggerY)})`);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  }
  await sleep(250);
  const back = await page.evaluate(stateExpr);
  const geomBack2 = await page.evaluate(geomExpr);
  const backGround = back.stageTop + back.stageW * ((1.425 - -0.9729424118995667) / 2.85);
  const backRightGap = geomBack2.cards[3].right - back.anchor.right;
  check('breakpoint_swap_back_desktop_card04_22px_offset', back.phase === 'feature-grid-idle' && Math.abs(back.anchor.width - 96) < .5 && Math.abs(back.stageW - 137.066) < .5 && Math.abs(backGround - geomBack2.cards[3].top) < .7 && Math.abs(backRightGap - 22) < .7 && back.canvasCount === 1 && back.runtimeRoots === 1 && back.scrollWidth <= back.innerWidth + 1, JSON.stringify({ phase: back.phase, hops: back.hops, anchorW: back.anchor.width, stageW: back.stageW, ground: backGround, destTop: geomBack2.cards[3].top, rightGap: backRightGap }));

  // Context loss and restore at Feature Grid.
  await page.setViewport(1440, 900, { dpr: 1 });
  await sleep(400);
  const geomCtx = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geomCtx.triggerY)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(250);
  const beforeCtx = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('.lunes-runtime__canvas').dispatchEvent(new Event('webglcontextlost', { cancelable: true }))`);
  await sleep(500);
  const lost = await page.evaluate(stateExpr);
  const fallbackInfo = await page.evaluate(`(() => { const img = document.querySelector('.lunes-runtime__fallback'); return { hidden: img?.hidden, mode: document.querySelector('.lunes-runtime')?.dataset.mode, context: document.querySelector('.lunes-runtime')?.dataset.context, staticVisible: [...document.querySelectorAll('[data-feature-grid-mascot-static]')].filter(e => getComputedStyle(e).display !== 'none').length }; })()`);
  await page.evaluate(`document.querySelector('.lunes-runtime__canvas').dispatchEvent(new Event('webglcontextrestored'))`);
  const restoredOk = await gotoLive(page, 8000);
  await sleep(350);
  const restoredCtx = await page.evaluate(stateExpr);
  const centersCtx = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: centersCtx[0].x, y: centersCtx[0].y, button: 'none' });
  await sleep(650);
  const afterRestoreHover = await page.evaluate(stateExpr);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await sleep(250);
  check('context_loss_fallback_and_restore_single_canvas', lost.state === 'runtime-fallback' && lost.phase === 'feature-grid-idle' && fallbackInfo.mode === 'fallback' && fallbackInfo.context === 'lost' && fallbackInfo.hidden === false && Math.abs(lost.stageLeft - beforeCtx.stageLeft) < .7 && restoredOk && restoredCtx.state === 'live' && restoredCtx.phase === 'feature-grid-idle' && restoredCtx.canvasCount === 1 && restoredCtx.runtimeRoots === 1 && Math.abs(restoredCtx.stageLeft - beforeCtx.stageLeft) < .7 && afterRestoreHover.pointer === 'tracking' && afterRestoreHover.pointerCard === '0', JSON.stringify({ before: { state: beforeCtx.state, left: beforeCtx.stageLeft }, lost: { state: lost.state, phase: lost.phase, left: lost.stageLeft, fallbackInfo }, restored: { state: restoredCtx.state, phase: restoredCtx.phase, canvas: restoredCtx.canvasCount, roots: restoredCtx.runtimeRoots, left: restoredCtx.stageLeft }, hover: { pointer: afterRestoreHover.pointer, card: afterRestoreHover.pointerCard } }));

  check('theme_resize_fallback_no_console_or_runtime_errors', errors.length === 0, JSON.stringify(errors));
  await page.close();
  await closeChrome();
}

async function runLoadingPause() {
  await launchChrome(GPU_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails.text}:${e.exceptionDetails.exception?.description || ''}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  const pausedRequests = [];
  page.on('Fetch.requestPaused', (e) => { pausedRequests.push(e.requestId); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*mascot/runtime/index.ts*', requestStage: 'Request' }] });
  await page.navigate(URL, 100);
  const loadingOk = await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'loading' && document.querySelector('[data-feature-grid-anchor]')?.dataset.featureGridMascotState === 'loading'`, 4000);
  await sleep(120);
  const loadingState = await page.evaluate(stateExpr);
  const pausedCaptured = await waitFor(page, `true`, 100);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(220);
  const pausedLoading = await page.evaluate(stateExpr);
  await page.send('Fetch.disable');
  for (const id of pausedRequests) {
    try { await page.send('Fetch.continueRequest', { requestId: id }); } catch {}
  }
  await sleep(900);
  const afterRelease = await page.evaluate(stateExpr);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  const liveOk = await gotoLive(page, 8000);
  await sleep(200);
  const resumedLive = await page.evaluate(stateExpr);
  const geom = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const arrivedOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(200);
  const afterArrival = await page.evaluate(stateExpr);
  check('pause_during_loading_defers_start_until_resume', loadingOk && pausedRequests.length > 0 && loadingState.state === 'loading' && loadingState.canvasCount === 0 && pausedLoading.rootPaused === 'true' && pausedLoading.state === 'static' && pausedLoading.canvasCount === 0 && afterRelease.rootPaused === 'true' && afterRelease.state === 'static' && afterRelease.canvasCount === 0 && liveOk && resumedLive.state === 'live' && resumedLive.canvasCount === 1 && resumedLive.runtimeRoots === 1 && arrivedOk && afterArrival.phase === 'feature-grid-idle' && afterArrival.hop === 'settled', JSON.stringify({ loadingOk, pausedRequests: pausedRequests.length, loading: { state: loadingState.state, canvas: loadingState.canvasCount }, paused: { paused: pausedLoading.rootPaused, state: pausedLoading.state, canvas: pausedLoading.canvasCount }, afterRelease: { paused: afterRelease.rootPaused, state: afterRelease.state, canvas: afterRelease.canvasCount }, liveOk, resumed: { state: resumedLive.state, canvas: resumedLive.canvasCount, roots: resumedLive.runtimeRoots }, afterArrival: { phase: afterArrival.phase, hop: afterArrival.hop, hops: afterArrival.hops } }));
  check('loading_pause_no_console_or_runtime_errors', errors.length === 0, JSON.stringify(errors));
  await page.close();
  await closeChrome();
}

async function runRemountDispose() {
  await launchChrome(GPU_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails.text}:${e.exceptionDetails.exception?.description || ''}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.navigate(URL, 1000);
  const live = await gotoLive(page, 8000);
  check('remount_session_live', live && (await page.evaluate(stateExpr)).canvasCount === 1, '');

  // Feature Grid adapter dispose/re-init (remount bridge).
  const adapterUrl = await page.evaluate(`performance.getEntriesByType('resource').map(e => e.name).find(u => /\\/src\\/lib\\/mascot\\/feature-grid-adapter\\.ts(\\?|$)/.test(u)) || '/src/lib/mascot/feature-grid-adapter.ts'`);
  const adapterInfo = await page.evaluate(`(async () => {
    const m = await import(${JSON.stringify(adapterUrl)});
    const section = document.querySelector('[data-feature-grid]');
    const before = { ready: section.dataset.featureGridReady, keys: Object.keys(m) };
    m.disposeFeatureGridAdapter();
    await new Promise(r => setTimeout(r, 120));
    const disposed = { ready: section.dataset.featureGridReady || '', attention: section.dataset.featureGridAttention || '', journey: document.querySelector('[data-feature-grid-anchor]').dataset.featureGridJourney || '', canvas: document.querySelectorAll('.lunes-runtime__canvas').length, state: document.querySelector('[data-mascot-journey]').dataset.mascotJourneyState };
    m.initFeatureGridAdapter(section);
    await new Promise(r => setTimeout(r, 250));
    const reinit = { ready: section.dataset.featureGridReady || '', attention: section.dataset.featureGridAttention || '', canvas: document.querySelectorAll('.lunes-runtime__canvas').length, roots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length };
    return { before, disposed, reinit };
  })()`);
  const geom = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.triggerY)})`);
  const afterAdapterArrival = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(250);
  const centers = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: centers[0].x, y: centers[0].y, button: 'none' });
  await sleep(600);
  const hoverAfterAdapter = await page.evaluate(stateExpr);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await sleep(200);
  check('feature_grid_adapter_dispose_reinit_remounts_cleanly', adapterInfo.before.ready === 'true' && adapterInfo.disposed.ready === '' && adapterInfo.disposed.attention === '' && adapterInfo.disposed.journey === '' && adapterInfo.disposed.canvas === 1 && adapterInfo.disposed.state === 'live' && adapterInfo.reinit.ready === 'true' && adapterInfo.reinit.attention === 'none' && adapterInfo.reinit.canvas === 1 && adapterInfo.reinit.roots === 1 && afterAdapterArrival && hoverAfterAdapter.pointer === 'tracking' && hoverAfterAdapter.pointerCard === '0', JSON.stringify({ adapterUrl, adapterInfo, afterAdapterArrival, hover: { pointer: hoverAfterAdapter.pointer, card: hoverAfterAdapter.pointerCard, canvas: hoverAfterAdapter.canvasCount } }));

  // Hero motion controller dispose/remount (full page integration hook).
  const heroUrl = await page.evaluate(`performance.getEntriesByType('resource').map(e => e.name).find(u => /\\/src\\/lib\\/motion\\/hero-motion\\.ts(\\?|$)/.test(u)) || '/src/lib/motion/hero-motion.ts'`);
  const heroModule = await page.evaluate(`(async () => { const m = await import(${JSON.stringify(heroUrl)}); return { keys: Object.keys(m), types: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v])) }; })()`);
  const disposed = await page.evaluate(`(async () => {
    const m = await import(${JSON.stringify(heroUrl)});
    m.disposeHeroMotion();
    await new Promise(r => setTimeout(r, 400));
    return {
      state: document.querySelector('[data-mascot-journey]').dataset.mascotJourneyState,
      canvas: document.querySelectorAll('.lunes-runtime__canvas').length,
      runtimeChildren: document.querySelector('[data-mascot-journey-runtime]').childElementCount,
      pausedAttr: document.documentElement.dataset.motionPaused || '',
      heroState: document.querySelector('[data-hero]').dataset.heroMotionState || '',
    };
  })()`);
  await page.evaluate(`window.scrollTo(0, 0)`);
  await sleep(250);
  const remountStart = await page.evaluate(`(async () => { const m = await import(${JSON.stringify(heroUrl)}); const result = m.initHeroMotion(); return { called: true, hasController: !!result }; })()`);
  const remountLive = await gotoLive(page, 9000);
  await sleep(250);
  const remountedState = await page.evaluate(stateExpr);
  const geom2 = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom2.triggerY)})`);
  const remountArrived = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4500);
  await sleep(250);
  const remountEnd = await page.evaluate(stateExpr);
  const centers2 = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: centers2[3].x, y: centers2[3].y, button: 'none' });
  await sleep(600);
  const remountHover = await page.evaluate(stateExpr);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  check('hero_motion_dispose_remount_single_runtime_and_feature_grid', heroModule.types.disposeHeroMotion === 'function' && heroModule.types.initHeroMotion === 'function' && disposed.state === 'static' && disposed.canvas === 0 && disposed.runtimeChildren === 0 && disposed.pausedAttr === '' && remountStart.hasController && remountLive && remountedState.state === 'live' && remountedState.canvasCount === 1 && remountedState.runtimeRoots === 1 && remountArrived && remountEnd.phase === 'feature-grid-idle' && remountEnd.hop === 'settled' && remountEnd.hops === '1' && remountEnd.settles === '1' && remountEnd.canvasCount === 1 && remountEnd.runtimeRoots === 1 && remountHover.pointer === 'tracking' && remountHover.pointerCard === '3', JSON.stringify({ heroUrl, heroModule, disposed, remountStart, remountLive, remounted: { state: remountedState.state, canvas: remountedState.canvasCount, roots: remountedState.runtimeRoots }, remountEnd: { phase: remountEnd.phase, hop: remountEnd.hop, hops: remountEnd.hops, settles: remountEnd.settles, canvas: remountEnd.canvasCount }, hover: { pointer: remountHover.pointer, card: remountHover.pointerCard } }));
  check('remount_dispose_no_console_or_runtime_errors', errors.length === 0, JSON.stringify(errors));
  await page.close();
  await closeChrome();
}

async function runResponsiveNoJsZoom() {
  // No-JS static readability + screenshots.
  await launchChrome(GPU_ARGS);
  let page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails.text}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.send('Emulation.setScriptExecutionDisabled', { value: true });
  await page.navigate(URL, 400);
  const nojsDesktop = await page.evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const fg = q('#feature-grid'), shift = q('#shift');
    const cards = [...fg.querySelectorAll('article')];
    const h2 = fg.querySelector('h2');
    const firstCopy = cards[0].querySelector('.feature-copy p');
    return {
      canvas: document.querySelectorAll('.lunes-runtime__canvas').length,
      cards: cards.length,
      titles: cards.map(c => c.querySelector('h3')?.textContent.trim()),
      h2Text: h2?.textContent.replace(/\\s+/g, ' ').trim(),
      h2Visible: h2 ? h2.getBoundingClientRect().height > 0 : false,
      copyVisible: firstCopy ? firstCopy.getBoundingClientRect().height > 0 : false,
      anchorStaticDisplay: getComputedStyle(q('[data-feature-grid-mascot-static]')).display,
      journeyState: q('[data-mascot-journey]').dataset.mascotJourneyState,
      gridOpacity: getComputedStyle(q('.card-grid')).opacity,
      shiftText: shift.textContent.replace(/\\s+/g, ' ').trim().slice(0, 80),
      scrollWidth: document.documentElement.scrollWidth, innerWidth,
    };
  })()`);
  const fgY = await page.evaluate(`document.querySelector('#feature-grid').getBoundingClientRect().top + scrollY - 80`);
  await page.evaluate(`window.scrollTo(0, ${Math.max(0, Math.round(fgY))})`);
  await sleep(250);
  await page.screenshot(`${OUT}/cp06-nojs-desktop-feature-grid.png`);
  await page.setViewport(390, 844, { dpr: 1, mobile: true });
  await sleep(300);
  const nojsMobile = await page.evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const fg = q('#feature-grid');
    const cards = [...fg.querySelectorAll('article')];
    const rects = cards.map(c => { const r = c.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) }; });
    return {
      cards: cards.length,
      scrollWidth: document.documentElement.scrollWidth, innerWidth,
      singleColumn: rects.every(r => Math.abs(r.left - rects[0].left) <= 1),
      cardFits: rects.every(r => r.left >= 0 && r.right <= innerWidth + 1),
      copyVisible: cards.every(c => c.querySelector('.feature-copy p')?.getBoundingClientRect().height > 0),
      anchorStaticDisplay: getComputedStyle(q('[data-feature-grid-mascot-static]')).display,
      h2Visible: fg.querySelector('h2')?.getBoundingClientRect().height > 0,
      rects,
    };
  })()`);
  await page.screenshot(`${OUT}/cp06-nojs-mobile-feature-grid.png`);
  check('nojs_feature_grid_and_shift_readable_no_overflow', nojsDesktop.canvas === 0 && nojsDesktop.cards === 5 && nojsDesktop.titles.length === 5 && nojsDesktop.h2Text === 'Every detail. Working together.' && nojsDesktop.h2Visible && nojsDesktop.copyVisible && nojsDesktop.anchorStaticDisplay !== 'none' && nojsDesktop.journeyState === 'static' && nojsDesktop.gridOpacity === '0' && nojsDesktop.shiftText.includes('The shift') && nojsDesktop.scrollWidth <= nojsDesktop.innerWidth + 1 && nojsMobile.cards === 5 && nojsMobile.scrollWidth <= nojsMobile.innerWidth + 1 && nojsMobile.singleColumn && nojsMobile.cardFits && nojsMobile.copyVisible && nojsMobile.h2Visible && nojsMobile.anchorStaticDisplay !== 'none', JSON.stringify({ nojsDesktop, nojsMobile }));
  await page.close();
  page = null;

  // JS-enabled zoom/reflow (720 CSS px = 200% of 1440; 320 CSS px = 400% of 1280).
  page = await newPage();
  await page.enableDomains();
  const errorsZoom = [];
  page.on('Runtime.exceptionThrown', (e) => errorsZoom.push(`exception:${e.exceptionDetails.text}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errorsZoom.push(`console:${e.entry.text}`); });
  await page.setViewport(720, 900, { dpr: 1 });
  await page.navigate(URL, 1000);
  const live720 = await gotoLive(page, 8000);
  const zoom720 = await page.evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const fg = q('#feature-grid');
    const cards = [...fg.querySelectorAll('article')];
    const rects = cards.map(c => { const r = c.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, top: r.top, height: r.height }; });
    const copyFits = cards.every(c => { const cr = c.getBoundingClientRect(), pr = c.querySelector('.feature-copy').getBoundingClientRect(); return pr.left >= cr.left - 1 && pr.right <= cr.right + 1 && pr.bottom <= cr.bottom + 1; });
    return { vw: innerWidth, scrollWidth: document.documentElement.scrollWidth, cols: new Set(rects.map(r => Math.round(r.left))).size, copyFits, headingVisible: fg.querySelector('h2').getBoundingClientRect().height > 0, cards: cards.length, anchorW: q('[data-feature-grid-anchor]').getBoundingClientRect().width };
  })()`);
  await page.evaluate(`window.scrollTo(0, document.querySelector('#feature-grid').getBoundingClientRect().top + scrollY - 60)`);
  await sleep(300);
  await page.screenshot(`${OUT}/cp06-zoom-200-feature-grid.png`);
  await page.setViewport(320, 900, { dpr: 1 });
  await sleep(450);
  const zoom320 = await page.evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const fg = q('#feature-grid');
    const cards = [...fg.querySelectorAll('article')];
    const rects = cards.map(c => { const r = c.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, top: r.top, height: r.height }; });
    const copyFits = cards.every(c => { const cr = c.getBoundingClientRect(), pr = c.querySelector('.feature-copy').getBoundingClientRect(); return pr.left >= cr.left - 1 && pr.right <= cr.right + 1 && pr.bottom <= cr.bottom + 1; });
    return { vw: innerWidth, scrollWidth: document.documentElement.scrollWidth, singleColumn: rects.every(r => Math.abs(r.left - rects[0].left) <= 1), copyFits, cards: cards.length, cardFits: rects.every(r => r.left >= 0 && r.right <= innerWidth + 1), anchorW: q('[data-feature-grid-anchor]').getBoundingClientRect().width, live: q('[data-mascot-journey]').dataset.mascotJourneyState };
  })()`);
  await page.evaluate(`window.scrollTo(0, document.querySelector('#feature-grid').getBoundingClientRect().top + scrollY - 40)`);
  await sleep(300);
  await page.screenshot(`${OUT}/cp06-zoom-400-feature-grid.png`);
  check('zoom_200_and_400_reflow_no_horizontal_overflow', live720 && zoom720.vw === 720 && zoom720.scrollWidth <= 721 && zoom720.cols === 2 && zoom720.copyFits && zoom720.headingVisible && zoom720.cards === 5 && zoom320.vw === 320 && zoom320.scrollWidth <= 321 && zoom320.singleColumn && zoom320.copyFits && zoom320.cardFits && zoom320.cards === 5 && zoom320.live === 'live', JSON.stringify({ zoom720, zoom320 }));
  check('zoom_reflow_no_console_errors', errorsZoom.length === 0, JSON.stringify(errorsZoom));
  await page.close();
  page = null;
  await closeChrome();

  // Reduced motion initial load + precedence over data-motion expressive.
  await launchChrome(GPU_FINE_ARGS);
  page = await newPage();
  await page.enableDomains();
  const errorsReduced = [];
  page.on('Runtime.exceptionThrown', (e) => errorsReduced.push(`exception:${e.exceptionDetails.text}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errorsReduced.push(`console:${e.entry.text}`); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.navigate(URL, 900);
  const geomReduced = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geomReduced.triggerY)})`);
  await sleep(500);
  const reducedInitial = await page.evaluate(stateExpr);
  await page.evaluate(`document.documentElement.dataset.motion = 'expressive'`);
  await sleep(400);
  const reducedPrecedence = await page.evaluate(stateExpr);
  await page.send('Emulation.setEmulatedMedia', { features: [] });
  await page.evaluate(`delete document.documentElement.dataset.motion`);
  const liveReduced = await gotoLive(page, 8000);
  const geomReduced2 = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geomReduced2.triggerY)})`);
  const waitLoopReduced = await waitFor(page, `document.querySelectorAll('[data-feature-grid-card].ember-active').length === 1 && document.querySelector('.bento').classList.contains('ember-loop-on')`, 3500);
  await sleep(250);
  const afterReduced = await page.evaluate(stateExpr);
  check('reduced_motion_initial_static_and_precedence_then_live', reducedInitial.state === 'static' && reducedInitial.canvasCount === 0 && reducedInitial.fgActive.length === 0 && !reducedInitial.fgLoop && reducedInitial.fgGridDisplay === 'none' && reducedInitial.fgStaticDisplay !== 'none' && reducedPrecedence.state === 'static' && reducedPrecedence.canvasCount === 0 && reducedPrecedence.fgActive.length === 0 && liveReduced && waitLoopReduced && afterReduced.state === 'live' && afterReduced.canvasCount === 1 && afterReduced.fgLoop && afterReduced.fgActive.length === 1 && afterReduced.fgStaticDisplay === 'none', JSON.stringify({ initial: { state: reducedInitial.state, canvas: reducedInitial.canvasCount, active: reducedInitial.fgActive, loop: reducedInitial.fgLoop, display: reducedInitial.fgGridDisplay, static: reducedInitial.fgStaticDisplay }, precedence: { state: reducedPrecedence.state, canvas: reducedPrecedence.canvasCount, active: reducedPrecedence.fgActive }, after: { state: afterReduced.state, canvas: afterReduced.canvasCount, loop: afterReduced.fgLoop, active: afterReduced.fgActive, static: afterReduced.fgStaticDisplay } }));
  check('reduced_initial_no_console_errors', errorsReduced.length === 0, JSON.stringify(errorsReduced));
  await page.close();
  page = null;
  await closeChrome();

  // Coarse mobile: both loops suppressed, touch no hover attention, live mascot single canvas.
  await launchChrome(GPU_ARGS);
  page = await newPage();
  await page.enableDomains();
  const errorsCoarse = [];
  page.on('Runtime.exceptionThrown', (e) => errorsCoarse.push(`exception:${e.exceptionDetails.text}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errorsCoarse.push(`console:${e.entry.text}`); });
  await page.setViewport(390, 844, { dpr: 1, mobile: true, coarse: true });
  await page.navigate(URL, 1000);
  const liveCoarse = await gotoLive(page, 8000);
  const geomCoarse = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geomCoarse.triggerY)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 5000);
  await sleep(500);
  const centersC = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }))()`);
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: centersC[0].x, y: centersC[0].y }] });
  await sleep(70);
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(500);
  const coarseFg = await page.evaluate(stateExpr);
  const coarseMq = await page.evaluate(`({ fine: matchMedia('(hover: hover) and (pointer: fine)').matches, hover: matchMedia('(hover: hover)').matches })`);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geomCoarse.shift.top + 300)})`);
  await sleep(500);
  const coarseShift = await page.evaluate(stateExpr);
  check('coarse_mobile_both_loops_suppressed_touch_no_attention', liveCoarse && coarseMq.fine === false && coarseFg.phase === 'feature-grid-idle' && coarseFg.fgLoop === false && coarseFg.fgActive.length === 0 && coarseFg.fgGridOpacity === '0' && coarseFg.pointer === 'neutral' && coarseFg.fgAttention === 'none' && coarseFg.canvasCount === 1 && coarseFg.runtimeRoots === 1 && coarseFg.scrollWidth <= coarseFg.innerWidth + 1 && coarseShift.shiftLoop === false && coarseShift.shiftActive.length === 0 && coarseShift.shiftGridOpacity === '0', JSON.stringify({ coarseMq, fg: { phase: coarseFg.phase, loop: coarseFg.fgLoop, active: coarseFg.fgActive, opacity: coarseFg.fgGridOpacity, pointer: coarseFg.pointer, attention: coarseFg.fgAttention, canvas: coarseFg.canvasCount, scrollWidth: coarseFg.scrollWidth }, shift: { loop: coarseShift.shiftLoop, active: coarseShift.shiftActive, opacity: coarseShift.shiftGridOpacity } }));
  check('coarse_mobile_no_console_errors', errorsCoarse.length === 0, JSON.stringify(errorsCoarse));
  await page.close();
  await closeChrome();
}

try {
  await runDesktopLifecycle();
  await runThemeResizeFallback();
  await runLoadingPause();
  await runRemountDispose();
  await runResponsiveNoJsZoom();
  const passed = results.filter(r => r.pass).length;
  writeFileSync(`${OUT}/cp06-results.json`, JSON.stringify({ url: URL, timestamp: new Date().toISOString(), passed, total: results.length, results }, null, 2));
  console.log(`\nCP06: ${passed}/${results.length} passed`);
  if (passed !== results.length) process.exitCode = 1;
} catch (err) {
  console.error('CP06 fatal', err);
  try { await closeChrome(); } catch {}
  const passed = results.filter(r => r.pass).length;
  writeFileSync(`${OUT}/cp06-results.json`, JSON.stringify({ url: URL, timestamp: new Date().toISOString(), passed, total: results.length, fatal: String(err?.stack || err), results }, null, 2));
  process.exitCode = 1;
}
