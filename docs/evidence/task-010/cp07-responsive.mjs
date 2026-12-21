// CP07 final responsive, visual and production screenshot verification.
// Runs against the production preview (http://127.0.0.1:4173/) with hardware
// WebGL + fine-pointer emulation where applicable.
import { writeFileSync, mkdirSync } from 'node:fs';
import { launchChrome, closeChrome, newPage, sleep } from './lib/cdp.mjs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-010';
const URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const FINE_ARGS = [
  '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const results = { generatedAt: new Date().toISOString(), checks: {}, rows: [], details: {} };
const check = (name, pass, detail) => {
  results.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 2200)));
};
const waitFor = async (page, expr, timeout = 12000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(expr)) return Date.now() - start;
    await sleep(60);
  }
  return -1;
};
const COPY = {
  kicker: 'Features',
  heading: 'Every detail. Working together.',
  intro: 'Brand context, relevant signals and human decisions stay connected from one move to the next.',
  numbers: ['01', '02', '03', '04', '05'],
  titles: [
    'Brand context, carried forward.',
    'Research with permission.',
    'The final say is yours.',
    'Creative that stays connected.',
    'Learning that carries forward.',
  ],
  descriptions: [
    'Bring reviewed Brand DNA into the work, so decisions start from your business rather than a blank prompt.',
    'Explore relevant signals from authorized sources to give opportunities a clearer context.',
    'Review proposed work before it moves forward. Supported publication and spend require separate approvals.',
    'Prepare campaign assets in the context of your brand and the proposed marketing direction.',
    'Use reviewed insights and available performance signals to inform the next proposal.',
  ],
};
const geomExpr = `(() => {
  const q = (s) => document.querySelector(s);
  const sel = q('[data-how-scenarios]');
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')];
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
  return { vh, maxScroll, selectorDocTop, departSpan, departStart, departEnd, bentoDocTop, revealStart, revealSpan, triggerY: Math.min(maxScroll, Math.round(revealStart + revealSpan + 20)) };
})()`;
const captureClip = async (page, path, rect) => {
  const { data } = await page.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: rect.width, height: rect.height, scale: 1 },
    captureBeyondViewport: true,
  });
  writeFileSync(path, Buffer.from(data, 'base64'));
};
const attachErrors = (page) => {
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push('exception:' + (e.exceptionDetails?.text || '')));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push('console:' + e.entry.text); });
  return errors;
};

await launchChrome(FINE_ARGS);
const page = await newPage();
await page.enableDomains();
const errors = attachErrors(page);

// ---------------------------------------------------------------------------
// 1. Width / breakpoint matrix (both themes, Feature Grid arrival + layout)
// ---------------------------------------------------------------------------
const matrix = [
  { w: 319, h: 844, coarse: true, mobile: true },
  { w: 390, h: 844, coarse: true, mobile: true },
  { w: 390, h: 844, coarse: false, mobile: true, tag: '390-fine' },
  { w: 640, h: 844, coarse: true, mobile: true },
  { w: 768, h: 900, coarse: false },
  { w: 1000, h: 900, coarse: false },
  { w: 1001, h: 900, coarse: false },
  { w: 1440, h: 900, coarse: false },
  { w: 1920, h: 900, coarse: false },
];
const matrixExpr = `(() => {
  const q = (s) => document.querySelector(s);
  const qa = (s) => [...document.querySelectorAll(s)];
  const section = q('[data-feature-grid]');
  const scs = getComputedStyle(section);
  const bento = q('.bento');
  const wrap = q('.bento-wrap');
  const br = bento.getBoundingClientRect();
  const cards = qa('[data-feature-grid-card]').map((a, i) => {
    const r = a.getBoundingClientRect();
    const v = a.querySelector('.feature-visual').getBoundingClientRect();
    const grid = a.querySelector('.card-grid');
    return {
      i, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, right: r.right + scrollX, bottom: r.bottom + scrollY,
      radius: getComputedStyle(a).borderRadius, padding: getComputedStyle(a).padding,
      minH: getComputedStyle(a).minHeight, visualW: v.width, visualH: v.height,
      visualMinH: getComputedStyle(a.querySelector('.feature-visual')).minHeight,
      visualPadding: getComputedStyle(a.querySelector('.feature-visual')).padding,
      visualRatio: +(v.width / v.height).toFixed(4),
      copyMinH: getComputedStyle(a.querySelector('.feature-copy')).minHeight,
      h3Size: getComputedStyle(a.querySelector('h3')).fontSize,
      pSize: getComputedStyle(a.querySelector('p')).fontSize,
      tiles: a.querySelectorAll('.card-grid-tile').length,
      gridDisplay: getComputedStyle(grid).display,
      gridOpacity: +getComputedStyle(grid).opacity,
      blankChildren: a.querySelector('.feature-blank').children.length,
      blankBg: getComputedStyle(a.querySelector('.feature-blank')).backgroundColor,
      blankBorder: getComputedStyle(a.querySelector('.feature-blank')).borderTopColor,
      active: a.classList.contains('ember-active'),
      gridAria: grid.getAttribute('aria-hidden'),
      visualAria: a.querySelector('.feature-visual').getAttribute('aria-hidden'),
      text: a.textContent.replace(/\\s+/g, ' ').trim(),
    };
  });
  const anchor = q('[data-feature-grid-anchor]');
  const ar = anchor.getBoundingClientRect();
  const stage = q('[data-mascot-journey-stage]');
  const sr = stage.getBoundingClientRect();
  const layer = q('[data-mascot-journey]');
  const heading = q('.feature-heading h2');
  const intro = q('.feature-intro');
  const hr = heading.getBoundingClientRect();
  const ir = intro.getBoundingClientRect();
  const kcs = getComputedStyle(q('.feature-kicker'));
  const hcs = getComputedStyle(heading);
  const ics = getComputedStyle(intro);
  const groundFrac = (1.425 - -0.9729424118995667) / 2.85;
  const intersection = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const theme = document.documentElement.dataset.theme || 'light';
  const tokens = {
    card: scs.getPropertyValue('--grid-card').trim().toUpperCase(),
    edge: scs.getPropertyValue('--grid-edge').trim().toUpperCase(),
    blank: scs.getPropertyValue('--grid-blank').trim().toUpperCase(),
    copper: scs.getPropertyValue('--grid-copper').trim().toUpperCase(),
    glow: scs.getPropertyValue('--grid-glow').trim().toUpperCase(),
    stone: scs.getPropertyValue('--grid-stone').trim().toUpperCase(),
  };
  const activeCard = cards.find((c) => c.active);
  return {
    vw: innerWidth, vh: innerHeight, scrollY: Math.round(scrollY), maxScroll: document.documentElement.scrollHeight - innerHeight,
    docW: document.documentElement.scrollWidth, bodyW: document.body.scrollWidth,
    section: { padding: scs.padding, scrollMargin: scs.scrollMarginTop, display: scs.display, overflowX: scs.overflowX, align: getComputedStyle(q('.feature-heading')).textAlign },
    heading: { text: heading.textContent.replace(/\\s+/g, ' ').trim(), font: hcs.fontFamily, size: hcs.fontSize, weight: hcs.fontWeight, lh: hcs.lineHeight, ls: hcs.letterSpacing, color: hcs.color, spanColor: getComputedStyle(heading.querySelector('span')).color, maxW: getComputedStyle(q('.feature-heading')).maxWidth },
    kicker: { text: q('.feature-kicker').textContent.trim(), size: kcs.fontSize, weight: kcs.fontWeight, marginBottom: kcs.marginBottom },
    intro: { text: intro.textContent.trim(), size: ics.fontSize, lh: ics.lineHeight, marginTop: ics.marginTop, color: ics.color, maxW: ics.maxWidth },
    bento: { cols: getComputedStyle(bento).gridTemplateColumns, rows: getComputedStyle(bento).gridTemplateRows, gap: getComputedStyle(bento).gap, marginTop: getComputedStyle(wrap).marginTop, x: br.left + scrollX, y: br.top + scrollY, w: br.width, h: br.height, right: br.right + scrollX },
    cards,
    anchor: { x: ar.left + scrollX, y: ar.top + scrollY, w: ar.width, h: ar.height, right: ar.right + scrollX, bottom: ar.bottom + scrollY, state: anchor.dataset.featureGridMascotState, aria: anchor.getAttribute('aria-hidden') },
    anchorOverlapHeading: intersection(ar, hr), anchorOverlapIntro: intersection(ar, ir),
    stage: { x: sr.left + scrollX, y: sr.top + scrollY, w: sr.width, h: sr.height, right: sr.right + scrollX, bottom: sr.bottom + scrollY, ground: sr.top + scrollY + sr.height * groundFrac, visibility: stage.style.visibility, clip: stage.style.clipPath },
    headingRect: { left: hr.left + scrollX, top: hr.top + scrollY, right: hr.right + scrollX, bottom: hr.bottom + scrollY },
    introRect: { left: ir.left + scrollX, top: ir.top + scrollY, right: ir.right + scrollX, bottom: ir.bottom + scrollY },
    stageOverlapHeading: intersection(sr, hr), stageOverlapIntro: intersection(sr, ir),
    phase: layer.dataset.mascotJourneyPhase, hop: layer.dataset.mascotJourneyFeatureGridHop, hops: +layer.dataset.mascotJourneyFeatureGridHops || 0, settles: +layer.dataset.mascotJourneyFeatureGridSettles || 0,
    loop: bento.classList.contains('ember-loop-on'), activeIdx: activeCard ? activeCard.i : -1, activeCount: cards.filter((c) => c.active).length,
    ownerMotion: section.classList.contains('grid-motion'), fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
    runningTiles: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    canvases: document.querySelectorAll('.lunes-runtime__canvas').length, roots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length,
    staticAnchorVisible: getComputedStyle(q('[data-feature-grid-mascot-static]')).display !== 'none',
    interactive: section.querySelectorAll('button,a,input,select,textarea,[tabindex],[role="button"],[role="link"]').length,
    svgs: section.querySelectorAll('svg').length, imgs: section.querySelectorAll('img').length,
    anchorImgAlt: q('[data-feature-grid-mascot-static]').getAttribute('alt'),
    theme, tokens,
    blankBg: activeCard ? activeCard.blankBg : cards[0].blankBg,
    blankBorder: cards[0].blankBorder,
    cardFont: getComputedStyle(qa('[data-feature-grid-card] h3')[0]).fontFamily,
    headingText: heading.textContent.replace(/\\s+/g, ' ').trim(),
    introText: intro.textContent.trim(),
    kickerText: q('.feature-kicker').textContent.trim(),
    numbers: qa('.feature-number').map((n) => n.textContent.trim()),
    titles: qa('.feature-copy h3').map((n) => n.textContent.trim()),
    descriptions: qa('.feature-copy p').map((n) => n.textContent.trim()),
    descriptionsText: cards.map((c) => c.text),
  };
})()`;

for (const cfg of matrix) {
  const tag = cfg.tag || String(cfg.w);
  await page.setViewport(cfg.w, cfg.h, { dpr: 1, mobile: !!cfg.mobile, coarse: !!cfg.coarse });
  await page.navigate(URL, 700);
  const liveWait = await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 35000);
  const geom = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${geom.triggerY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 7000);
  await sleep(650);
  const light = await page.evaluate(matrixExpr);
  const expectedMargin = cfg.w > 1000 ? Math.max(90, Math.min(116, cfg.w * 0.074)) : cfg.w > 640 ? 104 : 90;
  const copyOk = light.kickerText === COPY.kicker && light.headingText === COPY.heading && light.introText === COPY.intro &&
    JSON.stringify(light.numbers) === JSON.stringify(COPY.numbers) &&
    JSON.stringify(light.titles) === JSON.stringify(COPY.titles) &&
    JSON.stringify(light.descriptions) === JSON.stringify(COPY.descriptions) &&
    light.cards.length === 5 && light.cards.every((c) => c.tiles === 16 && c.blankChildren === 0 && c.gridAria === 'true' && c.visualAria === 'true' && c.gridOpacity === (c.active ? 1 : 0)) &&
    light.interactive === 0 && light.svgs === 0 && light.imgs === 1 && light.anchorImgAlt === '' && light.anchor.aria === 'true';
  const noOverflow = light.docW <= cfg.w && light.bodyW <= cfg.w;
  const marginOk = Math.abs(parseFloat(light.bento.marginTop) - expectedMargin) < 0.6;
  let layoutOk = false;
  let layoutDetail = {};
  const cards = light.cards;
  if (cfg.w > 1000) {
    const gap = parseFloat(light.bento.gap);
    const colW = parseFloat(light.bento.cols.split(' ')[0]);
    const col2 = parseFloat(light.bento.cols.split(' ')[1]);
    const col3 = parseFloat(light.bento.cols.split(' ')[2]);
    layoutOk = light.bento.cols.split(' ').length === 3 && light.bento.gap === '16px' &&
      Math.abs(colW - col2) < 0.6 && Math.abs(col2 - col3) < 0.6 &&
      Math.abs(cards[0].x - cards[1].x) < 0.6 && Math.abs(cards[0].y - cards[3].y) < 0.6 && Math.abs(cards[1].y - cards[4].y) < 0.6 &&
      Math.abs(cards[2].x - (cards[0].right + gap)) < 0.7 && Math.abs(cards[3].x - (cards[2].right + gap)) < 0.7 &&
      Math.abs(cards[3].x - cards[4].x) < 0.6 && Math.abs(cards[2].y - cards[0].y) < 0.6 &&
      Math.abs(cards[2].h - (cards[0].h + gap + cards[1].h)) < 1.2 && cards[0].h >= 277.5 && cards[2].minH === '278px';
    layoutDetail = { cols: light.bento.cols, gap: light.bento.gap, cardH: cards.map((c) => +c.h.toFixed(2)) };
  } else if (cfg.w > 640) {
    layoutOk = light.bento.cols.split(' ').length === 2 && light.bento.gap === '14px' &&
      Math.abs(cards[0].y - cards[1].y) < 0.7 && Math.abs(cards[0].x - cards[1].x) > 100 &&
      Math.abs(cards[2].x - cards[0].x) < 0.7 && Math.abs(cards[2].w - light.bento.w) < 1 &&
      cards[2].y > cards[0].bottom && cards[3].y > cards[2].bottom &&
      Math.abs(cards[3].y - cards[4].y) < 0.7 && Math.abs(cards[3].x - cards[0].x) < 0.7 && cards[4].x > cards[3].x &&
      cards[2].minH === '340px' && cards[2].visualMinH === '220px';
    layoutDetail = { cols: light.bento.cols, gap: light.bento.gap, card2MinH: cards[2].minH, visualMinH: cards[2].visualMinH };
  } else {
    layoutOk = light.bento.cols.split(' ').length === 1 && light.bento.gap === '14px' &&
      cards.every((c, i) => (i === 0 || c.y > cards[i - 1].bottom) && Math.abs(c.w - light.bento.w) < 0.7 &&
        c.radius === '20px' && c.padding === '16px' && c.copyMinH === '0px' && c.visualMinH === '0px' &&
        Math.abs(c.visualRatio - (i === 2 ? 4 / 3 : 16 / 9)) < 0.03) &&
      cards[2].h3Size === '21px' && light.section.padding === '76px 20px 88px' && light.section.scrollMargin === '110px' && light.section.align === 'left';
    layoutDetail = { cols: light.bento.cols, gap: light.bento.gap, padding: light.section.padding, ratios: cards.map((c) => c.visualRatio) };
  }
  const destIndex = cfg.w > 1000 ? 3 : 0;
  const dest = cards[destIndex];
  const expectedAnchorW = cfg.w <= 640 ? 72 : 96;
  const expectedStageW = cfg.w <= 640 ? 102.8 : 137.066;
  const anchorRightGap = dest.right - light.anchor.right;
  const expectedAnchorRightGap = cfg.w > 1000 ? 22 : cfg.w > 640 ? 16 : 16;
  const anchorOk = light.phase === 'feature-grid-idle' && light.hop === 'settled' &&
    Math.abs(light.anchor.w - expectedAnchorW) < 0.5 && Math.abs(light.anchor.h - expectedAnchorW * 0.9782126885656006) < 0.5 &&
    Math.abs(light.stage.w - expectedStageW) < 0.5 && Math.abs(light.stage.ground - dest.y) < 0.7 &&
    Math.abs(anchorRightGap - expectedAnchorRightGap) < 0.7 &&
    Math.abs((dest.y - light.anchor.bottom) - 0) < 0.7 &&
    light.stage.visibility === 'visible' && light.stageOverlapHeading === 0 &&
    light.anchorOverlapHeading === 0 && light.anchorOverlapIntro === 0 &&
    (cfg.w > 640 || light.stage.y >= light.introRect.bottom - 0.6) &&
    light.roots === 1 && light.canvases === 1 && light.staticAnchorVisible === false;
  const loopOk = cfg.coarse
    ? light.loop === false && light.activeCount === 0 && light.cards.every((c) => c.gridOpacity === 0) && light.ownerMotion === true && light.fine === false && light.runningTiles === 0
    : light.loop === true && light.activeCount === 1 && light.runningTiles === 16 && light.ownerMotion === true && light.fine === true;
  const lightTokensOk = JSON.stringify(light.tokens) === JSON.stringify({ card: '#FDFBF8', edge: '#D9D2CA', blank: '#F9F6F2', copper: '#F1C5AA', glow: '#F7B78F55', stone: '#E8E1DA' });
  const lightThemeOk = lightTokensOk && light.theme === 'light';
  const shotName = `cp07-width-${tag}-light.png`;
  await page.screenshot(`${OUT}/${shotName}`);
  // Dark theme
  await page.evaluate(`document.documentElement.dataset.theme = 'dark'`);
  await sleep(220);
  const dark = await page.evaluate(matrixExpr);
  const darkTokensOk = JSON.stringify(dark.tokens) === JSON.stringify({ card: '#292625', edge: '#514944', blank: '#242322', copper: '#5A392D', glow: '#E66A3626', stone: '#39332F' }) &&
    dark.theme === 'dark' && dark.blankBg === 'rgb(36, 35, 34)' && dark.blankBorder === 'rgb(81, 73, 68)';
  const darkOverflowOk = dark.docW <= cfg.w;
  await page.screenshot(`${OUT}/cp07-width-${tag}-dark.png`);
  const row = {
    tag, w: cfg.w, h: cfg.h, coarse: !!cfg.coarse, liveWait,
    light: { copyOk, noOverflow, marginOk, layoutOk, anchorOk, loopOk, lightThemeOk, docW: light.docW, scrollY: light.scrollY, activeIdx: light.activeIdx, anchorW: light.anchor.w, stageW: light.stage.w, dest: destIndex, anchorRightGap: +anchorRightGap.toFixed(2), marginTop: light.bento.marginTop, layoutDetail },
    dark: { darkTokensOk, darkOverflowOk, docW: dark.docW },
  };
  results.rows.push(row);
  check(`responsive_${tag}_copy_semantics_blank`, copyOk, { numbers: light.numbers, titles: light.titles, interactive: light.interactive, cards: cards.length });
  check(`responsive_${tag}_layout_${cfg.w > 1000 ? 'desktop3' : cfg.w > 640 ? 'tablet2' : 'mobile1'}`, layoutOk && noOverflow && marginOk, { layoutDetail, docW: light.docW, bodyW: light.bodyW, marginTop: light.bento.marginTop, expectedMargin });
  check(`responsive_${tag}_mascot_anchor_ground_clearance`, anchorOk, { phase: light.phase, hop: light.hop, destIndex, anchorW: light.anchor.w, stageW: light.stage.w, ground: light.stage.ground, destTop: dest.y, anchorRightGap: +anchorRightGap.toFixed(2), stageY: light.stage.y, anchorY: light.anchor.y, introBottom: light.introRect.bottom, overlaps: [light.stageOverlapHeading, light.anchorOverlapHeading, light.anchorOverlapIntro], roots: light.roots, canvases: light.canvases });
  check(`responsive_${tag}_ember_eligibility`, loopOk, { coarse: !!cfg.coarse, fine: light.fine, loop: light.loop, activeCount: light.activeCount, runningTiles: light.runningTiles, gridOpacity: light.gridOpacity, ownerMotion: light.ownerMotion });
  check(`responsive_${tag}_themes_tokens_overflow`, lightThemeOk && darkTokensOk && darkOverflowOk, { light: light.tokens, dark: dark.tokens, blankBg: dark.blankBg, blankBorder: dark.blankBorder, docW: dark.docW });
}

// ---------------------------------------------------------------------------
// 2. Special responsive configurations: short desktop, landscape, DPR2, coarse desktop
// ---------------------------------------------------------------------------
const specials = [
  { name: 'short-desktop', w: 1440, h: 600, dpr: 1, coarse: false, mobile: false },
  { name: 'landscape', w: 844, h: 390, dpr: 1, coarse: true, mobile: true },
  { name: 'dpr2', w: 1440, h: 900, dpr: 2, coarse: false, mobile: false },
  { name: 'coarse-desktop', w: 1440, h: 900, dpr: 1, coarse: true, mobile: false },
];
for (const cfg of specials) {
  await page.setViewport(cfg.w, cfg.h, { dpr: cfg.dpr, mobile: cfg.mobile, coarse: cfg.coarse });
  await page.navigate(URL, 700);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 35000);
  const geom = await page.evaluate(geomExpr);
  await page.evaluate(`window.scrollTo(0, ${geom.triggerY})`);
  const spWait = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 15000);
  await sleep(350);
  const s = await page.evaluate(matrixExpr);
  const rtBuf = await page.evaluate(`(() => { const rt = document.querySelector('[data-mascot-journey-runtime]').firstElementChild; const r = rt.getBoundingClientRect(); return { buf: rt.dataset.buffer, rectW: +r.width.toFixed(2), rectH: +r.height.toFixed(2), canvasW: rt.querySelector('canvas')?.width || 0, canvasH: rt.querySelector('canvas')?.height || 0, dpr: devicePixelRatio }; })()`);
  const dest = s.cards[s.vw > 1000 ? 3 : 0];
  const groundOk = Math.abs(s.stage.ground - dest.y) < 0.8 && s.canvases === 1 && s.roots === 1 && s.docW <= s.vw && s.bodyW <= s.vw;
  const bufSquare = rtBuf.buf.split('x').map(Number);
  const specialOk = groundOk && (cfg.coarse ? s.loop === false && s.activeCount === 0 && s.fine === false : s.loop === true && s.activeCount === 1) &&
    (cfg.name === 'dpr2' ? rtBuf.dpr === 2 && bufSquare[0] === bufSquare[1] && bufSquare[0] >= 272 && bufSquare[0] <= 290 && rtBuf.canvasW === bufSquare[0] : true);
  await page.screenshot(`${OUT}/cp07-${cfg.name}-light.png`);
  check(`special_${cfg.name}`, specialOk, { spWait, phase: s.phase, hop: s.hop, loop: s.loop, active: s.activeCount, fine: s.fine, ground: s.stage.ground, destTop: dest.y, docW: s.docW, bodyW: s.bodyW, vw: s.vw, roots: s.roots, canvases: s.canvases, rtBuf });
}

// ---------------------------------------------------------------------------
// 3. 1000 / 1001 live resize transition: columns, no overlap, anchor swap, single runtime
// ---------------------------------------------------------------------------
await page.setViewport(1001, 900, { dpr: 1 });
await page.navigate(URL, 700);
await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 35000);
let g = await page.evaluate(geomExpr);
await page.evaluate(`window.scrollTo(0, ${g.triggerY})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
await sleep(250);
const snapResize = () => page.evaluate(`(() => {
  const q = (s) => document.querySelector(s);
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')].map((c) => { const r = c.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  let overlaps = 0;
  for (let i = 0; i < cards.length; i += 1) for (let j = i + 1; j < cards.length; j += 1) if (overlap(cards[i], cards[j]) > 0.5) overlaps += 1;
  const layer = q('[data-mascot-journey]');
  const ar = q('[data-feature-grid-anchor]').getBoundingClientRect();
  const stage = q('[data-mascot-journey-stage]').getBoundingClientRect();
  const dest = cards[innerWidth > 1000 ? 3 : 0];
  return {
    vw: innerWidth, scrollW: document.documentElement.scrollWidth, cols: getComputedStyle(q('.bento')).gridTemplateColumns.split(' ').length,
    overlaps, phase: layer.dataset.mascotJourneyPhase, hop: layer.dataset.mascotJourneyFeatureGridHop, hops: +layer.dataset.mascotJourneyFeatureGridHops || 0,
    anchorW: +ar.width.toFixed(2), stageW: +stage.width.toFixed(2), groundGap: +(stage.top + stage.height * ((1.425 - -0.9729424118995667) / 2.85) - dest.t).toFixed(2),
    canvases: document.querySelectorAll('.lunes-runtime__canvas').length, roots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length,
    activeCount: document.querySelectorAll('[data-feature-grid-card].ember-active').length,
  };
})()`);
const r1001a = await snapResize();
await page.setViewport(1000, 900, { dpr: 1 });
await sleep(400);
const r1000pre = await snapResize();
const g1000 = await page.evaluate(geomExpr);
await page.evaluate(`window.scrollTo(0, ${g1000.triggerY})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
await sleep(350);
const r1000 = await snapResize();
await page.setViewport(1001, 900, { dpr: 1 });
await sleep(400);
const r1001pre = await snapResize();
const g1001 = await page.evaluate(geomExpr);
await page.evaluate(`window.scrollTo(0, ${g1001.triggerY})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
await sleep(350);
const r1001b = await snapResize();
const resizeOk = r1001a.cols === 3 && r1000pre.cols === 2 && r1000.cols === 2 && r1001pre.cols === 3 && r1001b.cols === 3 &&
  [r1001a, r1000pre, r1000, r1001pre, r1001b].every((x) => x.overlaps === 0 && x.canvases === 1 && x.roots === 1 && x.scrollW <= x.vw) &&
  [r1000, r1001b].every((x) => x.phase === 'feature-grid-idle' && x.hop === 'settled' && x.activeCount === 1 && x.anchorW === 96 && x.stageW > 137 && x.stageW < 137.1 && Math.abs(x.groundGap) < 0.8);
check('resize_1001_1000_1001_no_overlap_anchor_recalc_single_runtime', resizeOk, { r1001a, r1000pre, r1000, r1001pre, r1001b });
results.details.resize = { r1001a, r1000pre, r1000, r1001pre, r1001b };

// ---------------------------------------------------------------------------
// 4. Partial departure / reveal and arrival screenshots (desktop)
// ---------------------------------------------------------------------------
await page.setViewport(1440, 900, { dpr: 1 });
await page.navigate(URL, 700);
await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 35000);
g = await page.evaluate(geomExpr);
await page.evaluate(`window.scrollTo(0, ${Math.round(g.departStart + g.departSpan * 0.55)})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-departure'`, 5000);
await sleep(200);
const departState = await page.evaluate(`(() => { const l = document.querySelector('[data-mascot-journey]'); return { phase: l.dataset.mascotJourneyPhase, q: +l.dataset.mascotJourneyFeatureGridDeparture, clip: l.dataset.mascotJourneyClipBottom, guidePhase: document.querySelector('[data-how-guide]')?.dataset.howGuideState, stage: document.querySelector('[data-mascot-journey-stage]').getBoundingClientRect().toJSON() }; })()`);
await page.screenshot(`${OUT}/cp07-departure-partial-light.png`);
await page.evaluate(`window.scrollTo(0, ${Math.round(g.revealStart + g.revealSpan * 0.45)})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 5000);
await sleep(200);
const revealState = await page.evaluate(`(() => { const l = document.querySelector('[data-mascot-journey]'); const st = document.querySelector('[data-mascot-journey-stage]'); return { phase: l.dataset.mascotJourneyPhase, q: +l.dataset.mascotJourneyFeatureGridQ, clip: l.dataset.mascotJourneyClipBottom, visibility: st.style.visibility, clipPath: st.style.clipPath }; })()`);
await page.screenshot(`${OUT}/cp07-reveal-partial-light.png`);
await page.evaluate(`window.scrollTo(0, ${g.triggerY})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
await sleep(250);
await page.screenshot(`${OUT}/cp07-card04-arrival-light.png`);
await page.evaluate(`document.documentElement.dataset.theme = 'dark'`);
await sleep(200);
await page.screenshot(`${OUT}/cp07-card04-arrival-dark.png`);
await page.evaluate(`document.documentElement.dataset.theme = 'light'`);
check('partial_departure_geometric_clip_and_reveal', departState.phase === 'feature-grid-departure' && departState.q > 0.3 && departState.q < 0.8 && revealState.phase === 'feature-grid-reveal' && revealState.q > 0.2 && revealState.q < 0.8 && revealState.visibility === 'visible', { departState, revealState });

// ---------------------------------------------------------------------------
// 5. Feature Grid active cycle screenshots (all five states) + full section light/dark
// ---------------------------------------------------------------------------
await page.evaluate(`window.scrollTo(0, document.querySelector('#feature-grid').getBoundingClientRect().top + scrollY - 80)`);
await waitFor(page, `document.querySelector('[data-feature-grid] .bento').classList.contains('ember-loop-on')`, 5000);
const cycleShots = [];
const seenIdx = new Set();
let prevIdx = -1;
for (let guard = 0; guard < 12 && seenIdx.size < 5; guard += 1) {
  const got = await waitFor(page, `(() => { const cards = [...document.querySelectorAll('[data-feature-grid-card]')]; const active = cards.filter((c) => c.classList.contains('ember-active')); if (active.length !== 1) return false; const idx = cards.indexOf(active[0]); return idx !== ${prevIdx}; })()`, 9000);
  if (got < 0) break;
  await sleep(520);
  const info = await page.evaluate(`(() => { const cards = [...document.querySelectorAll('[data-feature-grid-card]')]; const active = cards.filter((c) => c.classList.contains('ember-active')); if (active.length !== 1) return { idx: -1 }; const idx = cards.indexOf(active[0]); const a = active[0]; const cs = getComputedStyle(a); return { idx, border: cs.borderTopColor, shadow: cs.boxShadow, gridOpacity: +getComputedStyle(a.querySelector('.card-grid')).opacity, running: [...document.getAnimations()].filter((x) => x.animationName === 'ember-grid-tile' && x.playState === 'running').length }; })()`);
  if (info.idx < 0 || seenIdx.has(info.idx)) { prevIdx = info.idx; continue; }
  seenIdx.add(info.idx);
  prevIdx = info.idx;
  await page.screenshot(`${OUT}/cp07-feature-grid-active-0${info.idx + 1}-light.png`);
  cycleShots.push(info);
}
check('feature_grid_all_five_active_states_captured', cycleShots.length === 5 && new Set(cycleShots.map((c) => c.idx)).size === 5 && cycleShots.every((c) => c.gridOpacity === 1 && c.running === 16 && c.border === 'rgba(230, 106, 54, 0.4)' && c.shadow === 'rgba(230, 106, 54, 0.11) 0px 12px 32px 0px'), cycleShots);
results.details.cycleShots = cycleShots;
// Full section screenshots light/dark via clip
for (const theme of ['light', 'dark']) {
  await page.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
  await sleep(150);
  const rect = await page.evaluate(`(() => { const r = document.querySelector('#feature-grid').getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`);
  await captureClip(page, `${OUT}/cp07-feature-grid-desktop-${theme}-full.png`, rect);
}
await page.evaluate(`document.documentElement.dataset.theme = 'light'`);

// Shift updated loop screenshots + motion-off comparison captures
await page.evaluate(`window.scrollTo(0, document.querySelector('[data-shift-sequence]').getBoundingClientRect().top + scrollY - 140)`);
await waitFor(page, `document.querySelector('.shift-cards').classList.contains('ember-loop-on')`, 5000);
await waitFor(page, `document.querySelectorAll('[data-shift-card].ember-active').length === 1`, 5000);
await sleep(250);
const shiftActiveLight = await page.evaluate(`(() => { const cards = [...document.querySelectorAll('[data-shift-card]')]; const i = cards.findIndex((c) => c.classList.contains('ember-active')); const cs = getComputedStyle(cards[i]); return { idx: i, border: cs.borderTopColor, shadow: cs.boxShadow, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length, activeCount: document.querySelectorAll('[data-shift-card].ember-active').length }; })()`);
await page.screenshot(`${OUT}/cp07-shift-loop-active-light.png`);
await page.evaluate(`document.documentElement.dataset.theme = 'dark'`);
await sleep(200);
await page.screenshot(`${OUT}/cp07-shift-loop-active-dark.png`);
await page.evaluate(`document.documentElement.dataset.theme = 'light'`);
check('shift_loop_active_screenshot_state', shiftActiveLight.activeCount === 1 && shiftActiveLight.running === 16, shiftActiveLight);
// Motion-off pixel comparison captures at baseline scroll positions
await page.evaluate(`(() => { document.documentElement.dataset.motion = 'off'; const seq = document.querySelector('[data-shift-sequence]'); const top = seq.getBoundingClientRect().top + window.scrollY - 140; window.scrollTo(0, top); })()`);
await sleep(500);
await page.screenshot(`${OUT}/cp07-shift-motion-off-light.png`);
await page.evaluate(`document.documentElement.dataset.theme = 'dark'`);
await sleep(350);
await page.screenshot(`${OUT}/cp07-shift-motion-off-dark.png`);
await page.evaluate(`document.documentElement.dataset.theme = 'light'; delete document.documentElement.dataset.motion;`);

// ---------------------------------------------------------------------------
// 6. Mobile full-section screenshots (light/dark) and tablet arrival
// ---------------------------------------------------------------------------
await page.setViewport(390, 844, { dpr: 1, mobile: true, coarse: true });
await page.navigate(URL, 700);
await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState === 'live'`, 35000);
g = await page.evaluate(geomExpr);
await page.evaluate(`window.scrollTo(0, ${g.triggerY})`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 8000);
await sleep(250);
for (const theme of ['light', 'dark']) {
  await page.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
  await sleep(160);
  const rect = await page.evaluate(`(() => { const r = document.querySelector('#feature-grid').getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`);
  await captureClip(page, `${OUT}/cp07-feature-grid-mobile-${theme}-full.png`, rect);
}
await page.evaluate(`document.documentElement.dataset.theme = 'light'`);

// ---------------------------------------------------------------------------
// 7. No-JS and reduced-motion final production states
// ---------------------------------------------------------------------------
for (const cfg of [{ name: 'desktop', w: 1440, h: 900, mobile: false }, { name: 'mobile', w: 390, h: 844, mobile: true }]) {
  // No-JS
  const nj = await newPage();
  await nj.enableDomains();
  const njErrs = attachErrors(nj);
  await nj.setViewport(cfg.w, cfg.h, { dpr: 1, mobile: cfg.mobile, coarse: cfg.mobile });
  await nj.send('Emulation.setScriptExecutionDisabled', { value: true });
  await nj.navigate(URL, 350);
  const ny = await nj.evaluate(`document.querySelector('#feature-grid').getBoundingClientRect().top + scrollY - 70`);
  await nj.evaluate(`window.scrollTo(0, ${Math.max(0, ny)})`);
  await sleep(300);
  await nj.screenshot(`${OUT}/cp07-feature-grid-nojs-${cfg.name}.png`);
  const nojs = await nj.evaluate(`(() => { const s = document.querySelector('#feature-grid'); const cards = [...s.querySelectorAll('article')]; const anchor = s.querySelector('[data-feature-grid-anchor]'); return { cards: cards.length, titles: [...s.querySelectorAll('.feature-copy h3')].map((h) => h.textContent.trim()), heading: s.querySelector('h2')?.textContent.replace(/\\s+/g, ' ').trim(), headingVisible: s.querySelector('h2').getBoundingClientRect().height > 0, cardRects: cards.map((c) => { const r = c.getBoundingClientRect(); return { w: r.width, h: r.height }; }), gridOpacity: [...s.querySelectorAll('.card-grid')].map((g) => getComputedStyle(g).opacity), anchorImg: getComputedStyle(anchor.querySelector('img')).display, canvases: document.querySelectorAll('.lunes-runtime__canvas').length, scrollW: document.documentElement.scrollWidth, vw: innerWidth }; })()`);
  const nojsOk = nojs.cards === 5 && nojs.titles.length === 5 && nojs.heading === COPY.heading && nojs.headingVisible &&
    nojs.cardRects.every((r) => r.w > 200 && r.h > 200) && nojs.gridOpacity.every((o) => o === '0') && nojs.anchorImg !== 'none' && nojs.canvases === 0 && nojs.scrollW <= cfg.w && njErrs.length === 0;
  check(`nojs_feature_grid_${cfg.name}_readable_static`, nojsOk, { nojs, errors: njErrs });
  await nj.close();

  // Reduced motion
  const rd = await newPage();
  await rd.enableDomains();
  const rdErrs = attachErrors(rd);
  await rd.setViewport(cfg.w, cfg.h, { dpr: 1, mobile: cfg.mobile, coarse: cfg.mobile });
  await rd.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await rd.navigate(URL, 500);
  const ry = await rd.evaluate(`document.querySelector('#feature-grid').getBoundingClientRect().top + scrollY - 70`);
  await rd.evaluate(`window.scrollTo(0, ${Math.max(0, ry)})`);
  await sleep(350);
  await rd.screenshot(`${OUT}/cp07-feature-grid-reduced-${cfg.name}.png`);
  const reduced = await rd.evaluate(`(() => { const s = document.querySelector('#feature-grid'); const anchor = s.querySelector('[data-feature-grid-anchor]'); const layer = document.querySelector('[data-mascot-journey]'); return { state: layer.dataset.mascotJourneyState, phase: layer.dataset.mascotJourneyPhase, canvases: document.querySelectorAll('.lunes-runtime__canvas').length, loop: s.querySelector('.bento').classList.contains('ember-loop-on'), active: s.querySelectorAll('.ember-active').length, gridDisplay: [...s.querySelectorAll('.card-grid')].map((g) => getComputedStyle(g).display), tileName: getComputedStyle(s.querySelector('.card-grid-tile'), '::before').animationName, anchorImg: getComputedStyle(anchor.querySelector('img')).display, cards: s.querySelectorAll('article').length, scrollW: document.documentElement.scrollWidth, vw: innerWidth }; })()`);
  const reducedOk = reduced.state === 'static' && reduced.canvases === 0 && reduced.loop === false && reduced.active === 0 &&
    reduced.gridDisplay.every((d) => d === 'none') && reduced.tileName === 'none' && reduced.anchorImg !== 'none' && reduced.cards === 5 && reduced.scrollW <= cfg.w && rdErrs.length === 0;
  check(`reduced_feature_grid_${cfg.name}_static_readable`, reducedOk, { reduced, errors: rdErrs });
  await rd.close();
}

check('responsive_zero_console_or_runtime_errors', errors.length === 0, errors.slice(0, 5));
results.passed = Object.values(results.checks).filter((c) => c.pass).length;
results.failed = Object.values(results.checks).filter((c) => !c.pass).length;
results.pass = results.failed === 0;
writeFileSync(`${OUT}/cp07-responsive-results.json`, JSON.stringify(results, null, 2));
console.log(`\nCP07 responsive/visual: ${results.passed}/${Object.keys(results.checks).length} passed`);
await page.close();
await closeChrome();
process.exit(results.pass ? 0 : 1);
