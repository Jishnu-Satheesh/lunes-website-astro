import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage } from './lib/cdp.mjs';

const URL = process.env.URL || 'http://127.0.0.1:4321/';
const OUT = 'docs/evidence/task-010';
const results = { generatedAt: new Date().toISOString(), checks: [], details: {} };
const check = (name, pass, detail) => {
  results.checks.push({ name, pass: !!pass, detail });
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : JSON.stringify(detail).slice(0, 1200)));
};

await launchChrome();
const page = await newPage();
await page.enableDomains();

async function captureElement(selector, path) {
  const rect = await page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const r = el.getBoundingClientRect();
    return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
  })()`);
  const { data } = await page.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: rect.width, height: rect.height, scale: 1 },
    captureBeyondViewport: true,
  });
  writeFileSync(path, Buffer.from(data, 'base64'));
  return rect;
}

async function load({ width, height, dpr = 1, mobile = false, coarse = false, theme = 'light', js = true }) {
  await page.send('Emulation.setScriptExecutionDisabled', { value: !js });
  await page.setViewport(width, height, { dpr, mobile, coarse });
  await page.navigate(URL, 500);
  await page.evaluate(`(() => {
    document.documentElement.dataset.theme = ${JSON.stringify(theme)};
    document.documentElement.dataset.motion = 'off';
  })()`);
  await page.wait(400);
}

// ---------- Desktop 1440x900 light ----------
await load({ width: 1440, height: 900, theme: 'light' });
const desktop = await page.evaluate(`(() => {
  const section = document.querySelector('[data-feature-grid]');
  const heading = section.querySelector('.feature-heading h2');
  const kicker = section.querySelector('.feature-kicker');
  const intro = section.querySelector('.feature-intro');
  const articles = [...section.querySelectorAll('article')];
  const bento = section.querySelector('.bento');
  const anchor = section.querySelector('[data-feature-grid-anchor]');
  const cards = articles.map((a) => {
    const r = a.getBoundingClientRect();
    const cs = getComputedStyle(a);
    const visual = a.querySelector('.feature-visual');
    const vr = visual.getBoundingClientRect();
    const blank = a.querySelector('.feature-blank');
    const bcs = getComputedStyle(blank);
    const copy = a.querySelector('.feature-copy');
    const h3 = a.querySelector('h3');
    const p = a.querySelector('p');
    const num = a.querySelector('.feature-number');
    return {
      cls: a.className,
      card: a.dataset.card,
      title: h3.textContent.trim(),
      desc: p.textContent.trim(),
      num: num.textContent.trim(),
      rect: { x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom },
      visual: { x: vr.left, y: vr.top, w: vr.width, h: vr.height, minH: cs.minHeight },
      blankBg: bcs.backgroundColor,
      blankBorder: bcs.borderTopColor,
      copyMinH: getComputedStyle(copy).minHeight,
      h3: { font: getComputedStyle(h3).fontFamily, size: getComputedStyle(h3).fontSize, weight: getComputedStyle(h3).fontWeight, lh: getComputedStyle(h3).lineHeight, ls: getComputedStyle(h3).letterSpacing },
      p: { size: getComputedStyle(p).fontSize, lh: getComputedStyle(p).lineHeight, color: getComputedStyle(p).color },
      bg: cs.backgroundColor,
      bgImage: cs.backgroundImage,
      borderColor: cs.borderTopColor,
      radius: cs.borderRadius,
      padding: cs.padding,
      minHeight: cs.minHeight,
      gridArea: cs.gridArea,
    };
  });
  const br = bento.getBoundingClientRect();
  const ar = anchor.getBoundingClientRect();
  const sr = section.getBoundingClientRect();
  const cs = getComputedStyle(section);
  const hcs = getComputedStyle(heading);
  const acs = getComputedStyle(anchor.querySelector('img'));
  const tiles = section.querySelectorAll('.card-grid-tile');
  return {
    section: { rect: { x: sr.left, y: sr.top, w: sr.width, h: sr.height }, bg: cs.backgroundImage, bgColor: cs.backgroundColor, padding: cs.padding, overflow: cs.overflow, scrollMargin: cs.scrollMarginTop, tokens: { card: cs.getPropertyValue('--grid-card').trim(), edge: cs.getPropertyValue('--grid-edge').trim(), blank: cs.getPropertyValue('--grid-blank').trim(), copper: cs.getPropertyValue('--grid-copper').trim(), glow: cs.getPropertyValue('--grid-glow').trim(), stone: cs.getPropertyValue('--grid-stone').trim() } },
    kicker: { text: kicker.textContent.trim(), size: getComputedStyle(kicker).fontSize, weight: getComputedStyle(kicker).fontWeight, marginBottom: getComputedStyle(kicker).marginBottom },
    heading: { text: heading.textContent.trim(), spanColor: getComputedStyle(heading.querySelector('span')).color, color: hcs.color, font: hcs.fontFamily, size: hcs.fontSize, weight: hcs.fontWeight, lh: hcs.lineHeight, ls: hcs.letterSpacing, align: getComputedStyle(section.querySelector('.feature-heading')).textAlign, maxWidth: getComputedStyle(section.querySelector('.feature-heading')).maxWidth },
    intro: { text: intro.textContent.trim(), size: getComputedStyle(intro).fontSize, lh: getComputedStyle(intro).lineHeight, maxWidth: getComputedStyle(intro).maxWidth, marginTop: getComputedStyle(intro).marginTop, color: getComputedStyle(intro).color },
    bento: { rect: { x: br.left, y: br.top, w: br.width, h: br.height }, cols: getComputedStyle(bento).gridTemplateColumns, rows: getComputedStyle(bento).gridTemplateRows, gap: getComputedStyle(bento).gap, marginTop: getComputedStyle(section.querySelector('.bento-wrap')).marginTop },
    headingToBento: br.top - (intro.getBoundingClientRect().bottom),
    anchor: { x: ar.left, y: ar.top, w: ar.width, h: ar.height, rightGapToCard4: cards[3].rect.x + cards[3].rect.w - (ar.left + ar.width), bottomToBentoTop: br.top - (ar.top + ar.height), imgW: acs.width, imgH: acs.height, imgTop: acs.top },
    cards,
    counts: { articles: articles.length, tilesPerCard: [...section.querySelectorAll('.card-grid')].map((g) => g.querySelectorAll('.card-grid-tile').length), buttons: section.querySelectorAll('button, a').length, totalTiles: tiles.length },
    doc: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight },
  };
})()`);
results.details.desktop = desktop;

check('desktop_section_labelled', await page.evaluate(`document.querySelector('[data-feature-grid]').getAttribute('aria-labelledby') === 'feature-grid-title' && document.querySelector('#feature-grid-title')?.textContent.trim() === 'Every detail. Working together.'`), null);
check('desktop_copy_exact', JSON.stringify({
  kicker: desktop.kicker.text,
  heading: desktop.heading.text,
  intro: desktop.intro.text,
  cards: desktop.cards.map((c) => ({ n: c.num, t: c.title, d: c.desc })),
}) === JSON.stringify({
  kicker: 'Features',
  heading: 'Every detail. Working together.',
  intro: 'Brand context, relevant signals and human decisions stay connected from one move to the next.',
  cards: [
    { n: '01', t: 'Brand context, carried forward.', d: 'Bring reviewed Brand DNA into the work, so decisions start from your business rather than a blank prompt.' },
    { n: '02', t: 'Research with permission.', d: 'Explore relevant signals from authorized sources to give opportunities a clearer context.' },
    { n: '03', t: 'The final say is yours.', d: 'Review proposed work before it moves forward. Supported publication and spend require separate approvals.' },
    { n: '04', t: 'Creative that stays connected.', d: 'Prepare campaign assets in the context of your brand and the proposed marketing direction.' },
    { n: '05', t: 'Learning that carries forward.', d: 'Use reviewed insights and available performance signals to inform the next proposal.' },
  ],
}), desktop.cards);
check('desktop_counts', desktop.counts.articles === 5 && desktop.counts.totalTiles === 80 && desktop.counts.tilesPerCard.every((n) => n === 16) && desktop.counts.buttons === 0, desktop.counts);
// Grid positions: three columns, central card spans rows.
const xs = desktop.cards.map((c) => Math.round(c.rect.x));
const ys = desktop.cards.map((c) => Math.round(c.rect.y));
check('desktop_grid_positions', xs[0] === xs[1] && xs[3] === xs[4] && xs[0] < xs[2] && xs[2] < xs[3] && ys[0] === ys[2] && ys[2] === ys[3] && ys[1] === ys[4] && desktop.cards[2].rect.h > desktop.cards[0].rect.h, { xs, ys, h: desktop.cards.map((c) => c.rect.h) });
check('desktop_gap_16', desktop.bento.gap === '16px', desktop.bento.gap);
check('desktop_heading_style', desktop.heading.size === '59px' && desktop.heading.weight === '600' && desktop.heading.lh === '64.9px' && desktop.heading.ls === '-2.655px' && desktop.heading.align === 'center' && desktop.heading.font.includes('MuseoModerno'), desktop.heading);
check('desktop_kicker', desktop.kicker.size === '14px' && desktop.kicker.weight === '550' && desktop.kicker.marginBottom === '18px', desktop.kicker);
check('desktop_intro', desktop.intro.size === '17px' && desktop.intro.lh === '27.2px' && desktop.intro.maxWidth === '580px' && desktop.intro.marginTop === '20px', desktop.intro);
check('desktop_card_skin', desktop.cards.every((c) => c.radius === '22px' && c.padding === '20px' && c.minHeight === '278px' && c.copyMinH === '104px' && c.blankBg === 'rgb(249, 246, 242)' && c.blankBorder === 'rgb(217, 210, 202)'), desktop.cards.map((c) => ({ r: c.radius, p: c.padding, m: c.minHeight, c: c.copyMinH, b: c.blankBg, bb: c.blankBorder })));
check('desktop_card_typography', desktop.cards[0].h3.font.includes('TASA Orbiter') && desktop.cards[0].h3.size === '17px' && desktop.cards[0].h3.weight === '650' && desktop.cards[0].h3.lh === '21.76px' && desktop.cards[0].p.size === '14px' && desktop.cards[2].h3.size === '23px' && desktop.cards[2].p.size === '15px', { h3: desktop.cards[0].h3, p: desktop.cards[0].p, centralH3: desktop.cards[2].h3, centralP: desktop.cards[2].p });
check('desktop_heading_to_bento', Math.abs(parseFloat(desktop.bento.marginTop) - Math.max(90, Math.min(116, 1440 * 0.074))) < 0.5, desktop.bento.marginTop);
check('desktop_anchor_card04', Math.abs(desktop.anchor.rightGapToCard4 - 22) < 0.6 && Math.abs(desktop.anchor.bottomToBentoTop) < 0.6 && Math.abs(parseFloat(desktop.anchor.w) - 96) < 0.1 && Math.abs(parseFloat(desktop.anchor.imgW) - 96 * 1.4277698735546962) < 0.2, desktop.anchor);
check('desktop_no_overflow', desktop.doc.scrollWidth === desktop.doc.clientWidth, desktop.doc);

await captureElement('#feature-grid', `${OUT}/cp02-feature-grid-desktop-light.png`);

// ---------- Desktop dark ----------
await load({ width: 1440, height: 900, theme: 'dark' });
const dark = await page.evaluate(`(() => {
  const section = document.querySelector('[data-feature-grid]');
  const cs = getComputedStyle(section);
  const card = section.querySelector('.feature-card');
  const ccs = getComputedStyle(card);
  const blank = section.querySelector('.feature-blank');
  const bcs = getComputedStyle(blank);
  const h2 = section.querySelector('h2');
  return {
    tokens: { card: cs.getPropertyValue('--grid-card').trim(), edge: cs.getPropertyValue('--grid-edge').trim(), blank: cs.getPropertyValue('--grid-blank').trim(), copper: cs.getPropertyValue('--grid-copper').trim(), glow: cs.getPropertyValue('--grid-glow').trim(), stone: cs.getPropertyValue('--grid-stone').trim() },
    cardBg: ccs.backgroundColor, blankBg: bcs.backgroundColor, blankBorder: bcs.borderTopColor,
    headingColor: getComputedStyle(h2).color, mutedColor: getComputedStyle(h2.querySelector('span')).color,
    sectionBgColor: cs.backgroundColor,
  };
})()`);
results.details.dark = dark;
check('dark_tokens', JSON.stringify(Object.fromEntries(Object.entries(dark.tokens).map(([k, v]) => [k, v.toUpperCase()]))) === JSON.stringify({ card: '#292625', edge: '#514944', blank: '#242322', copper: '#5A392D', glow: '#E66A3626', stone: '#39332F' }), dark.tokens);
check('dark_surfaces', dark.blankBg === 'rgb(36, 35, 34)' && dark.blankBorder === 'rgb(81, 73, 68)' && dark.headingColor === 'rgb(251, 245, 239)' && dark.mutedColor === 'rgb(209, 203, 198)', dark);
await captureElement('#feature-grid', `${OUT}/cp02-feature-grid-desktop-dark.png`);

// ---------- Tablet 768 ----------
await load({ width: 768, height: 1024, theme: 'light' });
const tablet = await page.evaluate(`(() => {
  const section = document.querySelector('[data-feature-grid]');
  const bento = section.querySelector('.bento');
  const cards = [...section.querySelectorAll('article')].map((a) => { const r = a.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right }; });
  const anchor = section.querySelector('[data-feature-grid-anchor]').getBoundingClientRect();
  const wrap = section.querySelector('.bento-wrap');
  const br = bento.getBoundingClientRect();
  return {
    cols: getComputedStyle(bento).gridTemplateColumns, gap: getComputedStyle(bento).gap, marginTop: getComputedStyle(wrap).marginTop,
    cards, bento: { x: br.left, y: br.top, w: br.width },
    anchor: { x: anchor.left, y: anchor.top, w: anchor.width, h: anchor.height },
    anchorRightToFirstCard: cards[0].right - (anchor.left + anchor.width),
    centralVisualMinH: getComputedStyle(section.querySelector('.feature-3 .feature-visual')).minHeight,
    centralMinH: getComputedStyle(section.querySelector('.feature-3')).minHeight,
    doc: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth },
  };
})()`);
results.details.tablet = tablet;
check('tablet_columns_order', tablet.cols.split(' ').length === 2 && tablet.gap === '14px' && tablet.marginTop === '104px' && Math.abs(tablet.cards[0].y - tablet.cards[1].y) < 1 && tablet.cards[2].w > tablet.cards[0].w * 1.9 && tablet.cards[3].y > tablet.cards[2].y && Math.abs(tablet.cards[3].y - tablet.cards[4].y) < 1, tablet);
check('tablet_central_sizes', tablet.centralMinH === '340px' && tablet.centralVisualMinH === '220px', { c: tablet.centralMinH, v: tablet.centralVisualMinH });
check('tablet_anchor_first_card', Math.abs(tablet.anchorRightToFirstCard - 16) < 0.7 && Math.abs((tablet.bento.y) - (tablet.anchor.y + tablet.anchor.h)) < 0.7, { right: tablet.anchorRightToFirstCard, anchor: tablet.anchor, bento: tablet.bento });
check('tablet_no_overflow', tablet.doc.scrollWidth === tablet.doc.clientWidth, tablet.doc);
await captureElement('#feature-grid', `${OUT}/cp02-feature-grid-tablet-light.png`);

// ---------- 1001 vs 1000 ----------
await load({ width: 1001, height: 900, theme: 'light' });
const at1001 = await page.evaluate(`(() => { const b = document.querySelector('.feature-grid .bento'); return { cols: getComputedStyle(b).gridTemplateColumns, marginTop: getComputedStyle(document.querySelector('.feature-grid .bento-wrap')).marginTop, rows: getComputedStyle(b).gridTemplateRows }; })()`);
await load({ width: 1000, height: 900, theme: 'light' });
const at1000 = await page.evaluate(`(() => { const b = document.querySelector('.feature-grid .bento'); return { cols: getComputedStyle(b).gridTemplateColumns, marginTop: getComputedStyle(document.querySelector('.feature-grid .bento-wrap')).marginTop, rows: getComputedStyle(b).gridTemplateRows }; })()`);
results.details.breakpoint = { at1001, at1000 };
check('breakpoint_1001_3col_1000_2col', at1001.cols.split(' ').length === 3 && at1001.marginTop === '90px' && at1000.cols.split(' ').length === 2 && at1000.marginTop === '104px', { at1001, at1000 });

// ---------- Mobile 390 ----------
await load({ width: 390, height: 844, mobile: true, coarse: true, theme: 'light' });
const mobile = await page.evaluate(`(() => {
  const section = document.querySelector('[data-feature-grid]');
  const cs = getComputedStyle(section);
  const bento = section.querySelector('.bento');
  const cards = [...section.querySelectorAll('article')].map((a) => {
    const r = a.getBoundingClientRect();
    const v = a.querySelector('.feature-visual').getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, radius: getComputedStyle(a).borderRadius, padding: getComputedStyle(a).padding, visualW: v.width, visualH: v.height, visualMinH: getComputedStyle(a.querySelector('.feature-visual')).minHeight, visualPadding: getComputedStyle(a.querySelector('.feature-visual')).padding, copyMinH: getComputedStyle(a.querySelector('.feature-copy')).minHeight, h3Size: getComputedStyle(a.querySelector('h3')).fontSize };
  });
  const heading = section.querySelector('.feature-heading h2');
  const wrap = section.querySelector('.bento-wrap');
  const anchor = section.querySelector('[data-feature-grid-anchor]').getBoundingClientRect();
  const br = bento.getBoundingClientRect();
  return {
    padding: cs.padding, scrollMargin: cs.scrollMarginTop, tokens: { size: cs.getPropertyValue('--grid-size').trim() },
    align: getComputedStyle(section.querySelector('.feature-heading')).textAlign,
    headingSize: getComputedStyle(heading).fontSize,
    introSize: getComputedStyle(section.querySelector('.feature-intro')).fontSize,
    introMarginTop: getComputedStyle(section.querySelector('.feature-intro')).marginTop,
    marginTop: getComputedStyle(wrap).marginTop, gap: getComputedStyle(bento).gap, cols: getComputedStyle(bento).gridTemplateColumns,
    cards,
    anchor: { x: anchor.left, y: anchor.top, w: anchor.width, h: anchor.height },
    anchorRightToFirstCard: cards[0].x + cards[0].w - (anchor.left + anchor.width),
    anchorBottomToFirstCardTop: cards[0].y - (anchor.top + anchor.height),
    doc: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, bodyScrollWidth: document.body.scrollWidth },
  };
})()`);
results.details.mobile = mobile;
check('mobile_layout', mobile.cols === mobile.cards[0].w + 'px' && mobile.gap === '14px' && mobile.marginTop === '90px' && mobile.padding === '76px 20px 88px' && mobile.scrollMargin === '110px' && mobile.align === 'left' && mobile.headingSize === '35.1px' && mobile.introSize === '15px' && mobile.introMarginTop === '17px', mobile);
check('mobile_cards', mobile.cards.every((c, i) => c.radius === '20px' && c.padding === '16px' && c.copyMinH === '0px' && (i === 0 || c.y > mobile.cards[i - 1].y)) && mobile.cards.every((c) => Math.abs(c.visualW / c.visualH - (c === mobile.cards[2] ? 4 / 3 : 16 / 9)) < 0.02) && mobile.cards[2].h3Size === '21px' && mobile.cards.every((c) => c.visualMinH === '0px'), mobile.cards);
check('mobile_anchor_first_card', Math.abs(mobile.anchorRightToFirstCard - 16) < 0.7 && Math.abs(mobile.anchorBottomToFirstCardTop) < 0.7 && Math.abs(parseFloat(mobile.anchor.w) - 72) < 0.1, mobile.anchor);
check('mobile_no_overflow', mobile.doc.scrollWidth === mobile.doc.clientWidth && mobile.doc.bodyScrollWidth <= mobile.doc.clientWidth, mobile.doc);
await captureElement('#feature-grid', `${OUT}/cp02-feature-grid-mobile-light.png`);

// mobile dark
await load({ width: 390, height: 844, mobile: true, coarse: true, theme: 'dark' });
await captureElement('#feature-grid', `${OUT}/cp02-feature-grid-mobile-dark.png`);

// ---------- No-JS 1440 ----------
await load({ width: 1440, height: 900, theme: 'light', js: false });
const nojs = await page.evaluate(`(() => {
  const section = document.querySelector('[data-feature-grid]');
  const cards = [...section.querySelectorAll('article')];
  return {
    heading: section.querySelector('h2')?.textContent.trim(),
    cards: cards.map((a) => ({ title: a.querySelector('h3')?.textContent.trim(), desc: a.querySelector('p')?.textContent.trim(), rect: (() => { const r = a.getBoundingClientRect(); return { w: r.width, h: r.height }; })() })),
    gridOpacity: cards.map((a) => getComputedStyle(a.querySelector('.card-grid')).opacity),
    anchorState: section.querySelector('[data-feature-grid-anchor]')?.dataset.featureGridMascotState,
    anchorImgDisplay: getComputedStyle(section.querySelector('.grid-anchor-static')).display,
  };
})()`);
results.details.nojs = nojs;
check('nojs_content_readable', nojs.heading === 'Every detail. Working together.' && nojs.cards.length === 5 && nojs.cards.every((c) => c.title && c.desc && c.rect.w > 200 && c.rect.h > 200) && nojs.gridOpacity.every((o) => o === '0'), nojs);
await page.send('Emulation.setScriptExecutionDisabled', { value: false });
await page.setViewport(1440, 900, { dpr: 1 });
await page.navigate(URL, 400);
await page.evaluate(`(() => { document.documentElement.dataset.theme = 'light'; document.documentElement.dataset.motion = 'off'; const s = document.querySelector('[data-feature-grid]'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 90); })()`);
await page.wait(300);
await page.screenshot(`${OUT}/cp02-nojs-feature-grid.png`);

results.pass = results.checks.every((c) => c.pass);
results.passed = results.checks.filter((c) => c.pass).length;
results.failed = results.checks.filter((c) => !c.pass).length;
writeFileSync(`${OUT}/cp02-results.json`, JSON.stringify(results, null, 2));
console.log(`\nCP02: ${results.passed}/${results.checks.length} passed`);
await page.close();
await closeChrome();
process.exit(results.pass ? 0 : 1);
