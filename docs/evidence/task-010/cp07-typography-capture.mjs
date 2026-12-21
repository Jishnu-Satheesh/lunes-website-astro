import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-010';
const TAG = process.argv[2] || 'after-010';
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const out = { tag: TAG, generatedAt: new Date().toISOString(), shots: [], captures: {} };

const styleFn = `(() => {
  const section = document.querySelector('#how-it-works');
  const tabs = [...section.querySelectorAll('[role=tab]')];
  const read = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const scope = [...el.attributes].filter(a => a.name.startsWith('data-astro-cid')).map(a => a.name);
    return {
      text: el.textContent.trim(),
      tag: el.tagName,
      scopeAttrs: scope,
      display: cs.display,
      position: cs.position,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      color: cs.color,
      marginTop: cs.marginTop,
      zIndex: cs.zIndex,
      rect: { top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), left: +r.left.toFixed(2), right: +r.right.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2) },
    };
  };
  const scenarios = tabs.map((tab) => {
    const cs = getComputedStyle(tab);
    const r = tab.getBoundingClientRect();
    const strong = tab.querySelector('strong');
    const small = tab.querySelector('small');
    const s = read(strong);
    const m = read(small);
    return {
      selected: tab.getAttribute('aria-selected'),
      rect: { width: +r.width.toFixed(2), height: +r.height.toFixed(2), top: +r.top.toFixed(2) },
      padding: cs.padding,
      minHeight: cs.minHeight,
      borderRadius: cs.borderRadius,
      background: cs.backgroundColor,
      tabScope: [...tab.attributes].filter(a => a.name.startsWith('data-astro-cid')).map(a => a.name),
      strong: s,
      small: m,
      separateLines: s.rect.bottom <= m.rect.top + 0.5,
      verticalGap: +(m.rect.top - s.rect.bottom).toFixed(2),
      smallMarginTop: cs ? m.marginTop : null,
    };
  });
  const activePanel = section.querySelectorAll('[role=tabpanel]')[+section.dataset.howScenario];
  return {
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    scrollWidth: document.documentElement.scrollWidth,
    sectionRect: (() => { const r = section.getBoundingClientRect(); return { top: +r.top.toFixed(2), height: +r.height.toFixed(2) }; })(),
    tabs: scenarios,
    activeStepTitles: activePanel ? [...activePanel.querySelectorAll('.how-caption strong')].map(e => e.textContent.trim()) : [],
    stepDescriptions: activePanel ? [...activePanel.querySelectorAll('.how-step-copy')].map(e => e.textContent.trim()) : [],
    scenarioTexts: tabs.map(t => t.innerText.replace(/\\n+/g, ' | ')),
    theme: document.documentElement.dataset.theme || 'light',
  };
})()`;

const waitFor = async (p, fn, t = 30000, l = '') => {
  const s = Date.now();
  while (Date.now() - s < t) {
    if (await p.evaluate(fn)) return Date.now() - s;
    await sleep(80);
  }
  throw new Error('timeout ' + l);
};

let page;
try {
  await launchChrome([
    '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
  ]);
  for (const cfg of [
    { name: 'desktop', w: 1440, h: 900, coarse: false },
    { name: 'mobile', w: 390, h: 844, coarse: true },
  ]) {
    page = await newPage();
    await page.enableDomains();
    await page.setViewport(cfg.w, cfg.h, { coarse: cfg.coarse });
    const errs = [];
    page.on('Runtime.exceptionThrown', (e) => errs.push(e.exceptionDetails.text));
    page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errs.push(e.entry.text); });
    await page.navigate(BASE, 500);
    await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, cfg.name + ' ready');
    await page.evaluate(`document.fonts.ready.then(() => true)`);
    await sleep(600);
    // Scroll so the scenario list and first step card are in view.
    await page.evaluate(`(() => {
      const s = document.querySelector('[data-how-scenarios]');
      const y = s.getBoundingClientRect().top + scrollY - ${cfg.name === 'mobile' ? 150 : 160};
      window.scrollTo(0, Math.max(0, y));
    })()`);
    await sleep(500);
    for (const theme of ['light', 'dark']) {
      await page.evaluate(`document.documentElement.dataset.theme='${theme}'`);
      await sleep(250);
      const data = await page.evaluate(styleFn);
      out.captures[`${cfg.name}-${theme}`] = data;
      const file = `typography-${TAG}-${cfg.name}-${theme}.png`;
      await page.screenshot(`${OUT}/${file}`);
      out.shots.push(file);
    }
    out.captures[`${cfg.name}-errors`] = errs;
    await page.close();
    page = null;
  }
  // Narrow width 319 check (typo wrapping, overflow)
  page = await newPage();
  await page.enableDomains();
  await page.setViewport(319, 844, { coarse: true });
  await page.navigate(BASE, 500);
  await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, '319 ready');
  await page.evaluate(`document.fonts.ready.then(() => true)`);
  await sleep(500);
  await page.evaluate(`(() => { const s=document.querySelector('[data-how-scenarios]'); window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + scrollY - 140)); })()`);
  await sleep(300);
  const narrow = await page.evaluate(styleFn);
  const overflow = await page.evaluate(`(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth,
    bodyScrollWidth: document.body.scrollWidth,
    tabs: [...document.querySelectorAll('#how-it-works [role=tab]')].map(t => {
      const r = t.getBoundingClientRect();
      const strong = t.querySelector('strong').getBoundingClientRect();
      const small = t.querySelector('small').getBoundingClientRect();
      return { w: +r.width.toFixed(2), scrollW: t.scrollWidth, clientW: t.clientWidth, strongW: +strong.width.toFixed(2), strongH: +strong.height.toFixed(2), smallW: +small.width.toFixed(2), smallH: +small.height.toFixed(2), text: t.innerText.replace(/\\n+/g,' | ') };
    }),
    lineBoxes: [...document.querySelectorAll('#how-it-works [role=tab] strong')].map(el => {
      const range = document.createRange(); range.selectNodeContents(el);
      const rects = [...range.getClientRects()].map(r => ({ top: +r.top.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), width: +r.width.toFixed(1) }));
      return { text: el.textContent, rects, lines: new Set(rects.map(r => Math.round(r.top))).size };
    }),
  }))()`);
  out.narrow319 = { ...narrow, overflow };
  const file = `typography-${TAG}-319-light.png`;
  await page.screenshot(`${OUT}/${file}`);
  out.shots.push(file);
  await page.close();
  page = null;
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  console.error('FATAL', e);
} finally {
  if (page) try { await page.close(); } catch {}
  await closeChrome();
  writeFileSync(`${OUT}/typography-${TAG}-results.json`, JSON.stringify(out, null, 2));
  console.log('WROTE', `${OUT}/typography-${TAG}-results.json`, 'shots', out.shots.length, 'fatal', out.fatal || 'none');
}
