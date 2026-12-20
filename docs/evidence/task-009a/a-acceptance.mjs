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
const expectedJourneys = [
  {
    name: 'Establish your brand',
    support: 'Give Lunes the context it needs.',
    steps: [
      ['Share your business context.', 'Describe your identity, audience, offers and voice.'],
      ['Review your Brand DNA.', 'Refine the proposed brand foundation until it reflects your business.'],
      ['Approve your foundation.', 'Confirm Brand DNA before operational marketing work begins.'],
    ],
  },
  {
    name: 'Run a campaign',
    support: 'Take an opportunity into action.',
    steps: [
      ['Find a direction.', 'Explore authorized signals and choose an opportunity to pursue.'],
      ['Plan and create.', 'Prepare a campaign proposal and brand-aware creative for review.'],
      ['Review and approve.', 'Approve supported publication and any spend separately before execution.'],
    ],
  },
  {
    name: 'Learn and improve',
    support: 'Make the next decision better informed.',
    steps: [
      ['Observe performance.', 'Review available performance signals from authorized channels.'],
      ['Understand what happened.', 'Consider the results, context and uncertainties before drawing conclusions.'],
      ['Shape the next move.', 'Use reviewed insights to guide the next marketing proposal.'],
    ],
  },
];
const out = { generatedAt: new Date().toISOString(), checks: {}, captures: {}, screenshots: [], errors: [] };
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1600)));
};
const waitFor = async (p, fn, t = 25000, label = '') => {
  const s = Date.now();
  while (Date.now() - s < t) {
    if (await p.evaluate(fn)) return Date.now() - s;
    await sleep(60);
  }
  throw new Error('timeout ' + label);
};
const readStyles = `(() => {
  const s = document.querySelector('#how-it-works');
  const tabs = [...s.querySelectorAll('[role=tab]')];
  const read = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName, text: el.textContent.trim(),
      scopeAttrs: [...el.attributes].filter(a => a.name.startsWith('data-astro-cid')).map(a => a.name),
      display: cs.display, position: cs.position, zIndex: cs.zIndex,
      fontSize: cs.fontSize, fontWeight: cs.fontWeight, lineHeight: cs.lineHeight, color: cs.color,
      marginTop: cs.marginTop, whiteSpace: cs.whiteSpace,
      rect: { top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2) },
    };
  };
  const tabsData = tabs.map((tab) => {
    const cs = getComputedStyle(tab);
    const before = getComputedStyle(tab, '::before');
    const r = tab.getBoundingClientRect();
    const strong = read(tab.querySelector('strong'));
    const small = read(tab.querySelector('small'));
    return {
      selected: tab.getAttribute('aria-selected'),
      rect: { width: +r.width.toFixed(2), height: +r.height.toFixed(2), top: +r.top.toFixed(2) },
      padding: cs.padding, minHeight: cs.minHeight, borderRadius: cs.borderRadius,
      backgroundColor: cs.backgroundColor, borderColor: cs.borderTopColor,
      transitionDuration: cs.transitionDuration,
      before: { backgroundImage: before.backgroundImage, opacity: before.opacity, transform: before.transform, borderRadius: before.borderRadius, zIndex: before.zIndex },
      strong, small,
      separateLines: strong.rect.bottom <= small.rect.top + 0.25,
      lineGap: +(small.rect.top - strong.rect.bottom).toFixed(2),
    };
  });
  const panels = [...s.querySelectorAll('[role=tabpanel]')];
  const activePanel = panels[+s.dataset.howScenario];
  const stepsData = [...activePanel.querySelectorAll('.how-step')].map((step) => {
    const demo = step.querySelector('.how-demo');
    const num = step.querySelector('.how-num');
    const caption = step.querySelector('.how-caption');
    const active = step.dataset.active === 'true';
    const dcs = getComputedStyle(demo);
    const ncs = getComputedStyle(num);
    const capcs = getComputedStyle(caption);
    return {
      active,
      demo: { borderColor: dcs.borderTopColor, boxShadow: dcs.boxShadow, filter: dcs.filter, animationName: dcs.animationName, transitionDuration: dcs.transitionDuration },
      num: { backgroundColor: ncs.backgroundColor, color: ncs.color, borderColor: ncs.borderTopColor, animationName: ncs.animationName },
      caption: { tag: caption.tagName, ariaCurrent: caption.getAttribute('aria-current'), ariaLabel: caption.getAttribute('aria-label'), ariaDescribedby: caption.getAttribute('aria-describedby'), outlineWidth: capcs.outlineWidth, minHeight: capcs.minHeight },
    };
  });
  const allCopy = panels.map((panel) => ({
    title: panel.querySelector('.how-panel-title')?.textContent.trim(),
    support: panel.querySelector('.how-panel-support')?.textContent.trim(),
    steps: [...panel.querySelectorAll('.how-step')].map((step) => ({
      num: step.querySelector('.how-num')?.textContent.trim(),
      title: step.querySelector('.how-caption')?.getAttribute('aria-label'),
      copy: step.querySelector('.how-step-copy')?.textContent.trim(),
      copyId: step.querySelector('.how-step-copy')?.id,
    })),
  }));
  return {
    viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, scrollW: document.documentElement.scrollWidth },
    theme: document.documentElement.dataset.theme || 'light',
    scenario: +s.dataset.howScenario,
    mode: s.dataset.howMode,
    state: s.dataset.howState,
    tabs: tabsData,
    steps: stepsData,
    allCopy,
    sectionAnimations: s.getAnimations({ subtree: true }).length,
    sectionSvgs: s.querySelectorAll('svg').length,
    buttons: {
      tabs: tabs.map(t => ({ role: t.getAttribute('role'), controls: t.getAttribute('aria-controls'), tabIndex: t.tabIndex, describedby: t.getAttribute('aria-describedby'), tag: t.tagName, type: t.type })),
      tablist: { role: s.querySelector('[role=tablist]')?.getAttribute('role'), label: s.querySelector('[role=tablist]')?.getAttribute('aria-label'), orientation: s.querySelector('[role=tablist]')?.getAttribute('aria-orientation') },
      help: { id: s.querySelector('[data-how-help]')?.id, hidden: s.querySelector('[data-how-help]')?.hidden, describedby: s.querySelector('[role=tablist]')?.getAttribute('aria-describedby') },
      status: { role: s.querySelector('[data-how-status]')?.getAttribute('role'), live: s.querySelector('[data-how-status]')?.getAttribute('aria-live'), atomic: s.querySelector('[data-how-status]')?.getAttribute('aria-atomic') },
      captions: [...activePanel.querySelectorAll('.how-caption')].map(c => ({ tag: c.tagName, type: c.type, ariaLabel: c.getAttribute('aria-label'), ariaDescribedby: c.getAttribute('aria-describedby'), ariaCurrent: c.getAttribute('aria-current'), minHeight: getComputedStyle(c).minHeight })),
    },
  };
})()`;

function parseRgb(str) {
  const m = str.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1].split(/[, ]+/).filter(Boolean).map(Number);
  return parts.slice(0, 3);
}
function luminance(rgb) {
  const c = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return +((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)).toFixed(2);
}
function contrastReport(cap) {
  const selected = cap.tabs.find((t) => t.selected === 'true') || cap.tabs[0];
  const gradient = selected.before.backgroundImage;
  const stops = [...gradient.matchAll(/rgb\([^)]+\)/g)].map((m) => parseRgb(m[0])).filter(Boolean);
  const ink = parseRgb(selected.strong.color);
  const muted = parseRgb(selected.small.color);
  const canvas = parseRgb(getComputedStyleColorFromCap(cap));
  // Use selected tab background/canvas recorded separately via extra capture.
  const table = [];
  if (stops.length >= 2) {
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10;
      const bg = stops[0].map((v, k) => Math.round(v + (stops[1][k] - v) * t));
      table.push({ t, bg, ink: contrast(ink, bg), muted: contrast(muted, bg) });
    }
  }
  const minInk = table.length ? Math.min(...table.map((r) => r.ink)) : null;
  const minMuted = table.length ? Math.min(...table.map((r) => r.muted)) : null;
  const selectedBg = parseRgb(selected.backgroundColor);
  return {
    gradientStops: stops,
    inkColor: selected.strong.color,
    mutedColor: selected.small.color,
    selectedBackground: selected.backgroundColor,
    minInkOnFill: minInk,
    minMutedOnFill: minMuted,
    table,
    // active chip captured separately below
  };
}
function getComputedStyleColorFromCap() { return null; }

let page;
try {
  await launchChrome(HW_ARGS);
  for (const cfg of [
    { name: 'desktop', w: 1440, h: 900, coarse: false },
    { name: 'mobile', w: 390, h: 844, coarse: true },
  ]) {
    for (const theme of ['light', 'dark']) {
      page = await newPage();
      await page.enableDomains();
      await page.setViewport(cfg.w, cfg.h, { coarse: cfg.coarse });
      const errs = [];
      page.on('Runtime.exceptionThrown', (e) => errs.push(e.exceptionDetails.text));
      page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errs.push(e.entry.text); });
      await page.navigate(BASE, 400);
      await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, cfg.name + ' ready');
      await page.evaluate(`document.fonts.ready.then(() => true)`);
      await page.evaluate(`document.documentElement.dataset.theme='${theme}'`);
      await sleep(450);
      // Pause if playing to capture stable active-step/selection appearance.
      await page.evaluate(`(() => {
        const s = document.querySelector('#how-it-works');
        if (s.dataset.howPlaying === 'true') {
          const tabs = [...s.querySelectorAll('[role=tab]')];
          tabs[+s.dataset.howScenario].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        }
      })()`);
      await page.evaluate(`(() => { const s=document.querySelector('[data-how-scenarios]'); window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + scrollY - ${cfg.name === 'mobile' ? 150 : 160})); })()`);
      await sleep(300);
      const cap = await page.evaluate(readStyles);
      // extra computed colors for contrast and focus testing
      const extras = await page.evaluate(`(() => {
        const s = document.querySelector('#how-it-works');
        const tabs = [...s.querySelectorAll('[role=tab]')];
        const cur = +s.dataset.howScenario;
        const panel = s.querySelectorAll('[role=tabpanel]')[cur];
        const activeStep = panel.querySelector('.how-step[data-active="true"]');
        const activeNum = activeStep?.querySelector('.how-num');
        const inactiveDemo = [...panel.querySelectorAll('.how-step')].find(x => x.dataset.active !== 'true')?.querySelector('.how-demo');
        const canvas = getComputedStyle(document.body).backgroundColor;
        function keywordColor(el, prop) {
          const probe = document.createElement('div');
          probe.style.color = getComputedStyle(el)[prop];
          document.body.append(probe);
          const computed = getComputedStyle(probe).color;
          probe.remove();
          return computed;
        }
        return {
          bodyBackground: canvas,
          activeNum: activeNum ? { background: getComputedStyle(activeNum).backgroundColor, color: getComputedStyle(activeNum).color, border: getComputedStyle(activeNum).borderTopColor } : null,
          inactiveDemoFilter: inactiveDemo ? getComputedStyle(inactiveDemo).filter : null,
          selectedTab: { background: getComputedStyle(tabs[cur]).backgroundColor, border: getComputedStyle(tabs[cur]).borderTopColor, text: getComputedStyle(tabs[cur]).color },
          inactiveTab: (() => { const t = tabs.find((_, i) => i !== cur); const cs = getComputedStyle(t); return { background: cs.backgroundColor, text: cs.color, beforeOpacity: getComputedStyle(t, '::before').opacity, beforeTransform: getComputedStyle(t, '::before').transform }; })(),
          aria: {
            tabs: tabs.map(t => ({ role: t.getAttribute('role'), selected: t.getAttribute('aria-selected'), tabIndex: t.tabIndex, controls: t.getAttribute('aria-controls'), describedby: t.getAttribute('aria-describedby') })),
            tablist: { role: s.querySelector('[role=tablist]')?.getAttribute('role'), label: s.querySelector('[role=tablist]')?.getAttribute('aria-label'), orientation: s.querySelector('[role=tablist]')?.getAttribute('aria-orientation'), describedby: s.querySelector('[role=tablist]')?.getAttribute('aria-describedby') },
            panels: [...s.querySelectorAll('[role=tabpanel]')].map(p => ({ role: p.getAttribute('role'), labelledby: p.getAttribute('aria-labelledby'), hidden: p.hidden })),
            captions: [...panel.querySelectorAll('.how-caption')].map(c => ({ tag: c.tagName, type: c.type, ariaLabel: c.getAttribute('aria-label'), ariaDescribedby: c.getAttribute('aria-describedby'), ariaCurrent: c.getAttribute('aria-current'), minHeight: getComputedStyle(c).minHeight })),
            status: { role: s.querySelector('[data-how-status]')?.getAttribute('role'), live: s.querySelector('[data-how-status]')?.getAttribute('aria-live'), atomic: s.querySelector('[data-how-status]')?.getAttribute('aria-atomic') },
            help: { id: s.querySelector('[data-how-help]')?.id, hidden: s.querySelector('[data-how-help]')?.hidden },
          },
        };
      })()`);
      cap.extras = extras;
      // Contrast computation using actual captured colors.
      const selected = cap.tabs.find((t) => t.selected === 'true') || cap.tabs[0];
      const stops = [...selected.before.backgroundImage.matchAll(/rgb\([^)]+\)/g)].map((m) => parseRgb(m[0])).filter(Boolean);
      const ink = parseRgb(selected.strong.color);
      const muted = parseRgb(selected.small.color);
      const fillContrast = [];
      if (stops.length >= 2) {
        for (let i = 0; i <= 20; i += 1) {
          const t = i / 20;
          const bg = stops[0].map((v, k) => Math.round(v + (stops[1][k] - v) * t));
          fillContrast.push({ t, bg, ink: contrast(ink, bg), muted: contrast(muted, bg) });
        }
      }
      const bodyBg = parseRgb(extras.bodyBackground) || [0, 0, 0];
      const activeNum = extras.activeNum;
      const chipColors = activeNum ? { bg: parseRgb(activeNum.background), text: parseRgb(activeNum.color) } : null;
      const contrastSummary = {
        fillStops: stops,
        inkColor: selected.strong.color,
        mutedColor: selected.small.color,
        minInkOnFill: Math.min(...fillContrast.map((r) => r.ink)),
        minMutedOnFill: Math.min(...fillContrast.map((r) => r.muted)),
        inkOnCanvas: contrast(parseRgb(selected.strong.color), bodyBg),
        mutedOnCanvas: contrast(parseRgb(selected.small.color), bodyBg),
        inkOnSelectedBg: contrast(parseRgb(selected.strong.color), parseRgb(selected.backgroundColor)),
        mutedOnSelectedBg: contrast(parseRgb(selected.small.color), parseRgb(selected.backgroundColor)),
        activeChip: chipColors ? { ...activeNum, contrast: contrast(chipColors.text, chipColors.bg) } : null,
        fillSamples: fillContrast,
      };
      cap.contrast = contrastSummary;
      out.captures[`${cfg.name}-${theme}`] = cap;

      // Copy verification for all journeys and nine steps.
      const copyMatches = cap.allCopy.length === 3 && cap.allCopy.every((journey, i) => {
        const exp = expectedJourneys[i];
        return journey.title === exp.name && journey.support === exp.support && journey.steps.length === 3 &&
          journey.steps.every((st, j) => st.title === `${String(j + 1).padStart(2, '0')} ${exp.steps[j][0]}` && st.copy === exp.steps[j][1]);
      });
      const errKey = `${cfg.name}-${theme}-errors`;
      out.captures[errKey] = errs;
      const desktop = cfg.name === 'desktop';
      const t = cap.tabs[0];
      const stylePass = cap.tabs.every((tab) => {
        const expStrongSize = desktop ? '17px' : '15px';
        const expSmallSize = desktop ? '13px' : '12px';
        return tab.strong.display === 'block' && tab.small.display === 'block' &&
          tab.strong.fontSize === expStrongSize && tab.strong.fontWeight === '650' &&
          tab.small.fontSize === expSmallSize && tab.small.marginTop === '5px' &&
          tab.separateLines && Math.abs(tab.lineGap - 5) < 0.5 &&
          tab.rect && tab.borderRadius === '18px' &&
          tab.padding === (desktop ? '19px 18px' : '12px 14px') &&
          tab.minHeight === (desktop ? '92px' : '64px') &&
          tab.strong.scopeAttrs.length === 1 && tab.small.scopeAttrs.length === 1 &&
          tab.strong.zIndex === '1' && tab.small.zIndex === '1';
      });
      const expectedStrongLh = desktop ? 22.1 : 19.5;
      const expectedSmallLh = desktop ? 18.85 : 17.4;
      const lineHeightPass = cap.tabs.every((tab) => Math.abs(parseFloat(tab.strong.lineHeight) - expectedStrongLh) < 0.02 && Math.abs(parseFloat(tab.small.lineHeight) - expectedSmallLh) < 0.02);
      const mutedColorExpected = theme === 'light' ? 'rgb(85, 80, 76)' : 'rgb(209, 203, 198)';
      const inkColorExpected = theme === 'light' ? 'rgb(34, 33, 32)' : 'rgb(251, 245, 239)';
      const colorPass = cap.tabs.every((tab) => tab.small.color === mutedColorExpected && tab.strong.color === inkColorExpected);
      const gradientExpected = theme === 'light'
        ? 'linear-gradient(105deg, rgb(242, 200, 172), rgb(246, 216, 196))'
        : 'linear-gradient(105deg, rgb(98, 64, 49), rgb(80, 54, 43))';
      const active = cap.steps.find((s) => s.active);
      const inactive = cap.steps.find((s) => !s.active);
      const activeChipColor = theme === 'light' ? 'rgb(167, 72, 33)' : 'rgb(247, 183, 143)';
      const activePass = !!active && active.demo.borderColor === 'rgb(230, 106, 54)' &&
        active.demo.boxShadow.includes('rgba(230, 106, 54') &&
        active.num.backgroundColor === activeChipColor &&
        active.caption.ariaCurrent === 'step' && active.caption.tag === 'BUTTON' &&
        !!inactive && inactive.demo.filter === 'saturate(0.68)' && inactive.caption.ariaCurrent === null &&
        cap.sectionAnimations === 0 && cap.sectionSvgs === 0;
      const inactiveTab = extras.inactiveTab;
      const selectedTab = selected;
      const appearancePass = selectedTab.before.backgroundImage === gradientExpected &&
        selectedTab.before.opacity === '1' &&
        parseFloat(selectedTab.rect.height) >= (desktop ? 92 : 64) - 0.1 &&
        (inactiveTab.beforeOpacity === '0' || inactiveTab.beforeOpacity === '0.0') &&
        inactiveTab.background === 'rgba(0, 0, 0, 0)' &&
        selectedTab.transitionDuration !== '0s' &&
        cap.extras.aria.tablist.role === 'tablist' && cap.extras.aria.tablist.label === 'Marketing journeys' &&
        cap.extras.aria.tablist.describedby === 'how-journey-help' &&
        cap.extras.aria.help.hidden === false &&
        cap.extras.aria.tabs.every((tab, i) => tab.role === 'tab' && tab.selected === String(i === cap.scenario) && tab.controls === `how-scenario-panel-${i}` && tab.describedby === `how-scenario-action-${i}`) &&
        cap.extras.aria.tabs.filter((tab) => tab.tabIndex === 0).length === 1 &&
        cap.extras.aria.panels.every((panel, i) => panel.role === 'tabpanel' && panel.labelledby === `how-scenario-tab-${i}` && panel.hidden === (i !== cap.scenario)) &&
        cap.extras.aria.captions.every((c) => c.tag === 'BUTTON' && c.type === 'button' && c.ariaLabel && c.ariaDescribedby && c.minHeight === '44px' && c.ariaCurrent !== undefined) &&
        cap.extras.aria.status.role === 'status' && cap.extras.aria.status.live === 'polite' && cap.extras.aria.status.atomic === 'true';
      const contrastPass = contrastSummary.minInkOnFill >= 4.5 && contrastSummary.minMutedOnFill >= 4.5 &&
        contrastSummary.inkOnCanvas >= 4.5 && contrastSummary.mutedOnCanvas >= 4.5 &&
        contrastSummary.inkOnSelectedBg >= 4.5 && contrastSummary.mutedOnSelectedBg >= 4.5 &&
        contrastSummary.activeChip && contrastSummary.activeChip.contrast >= 4.5;
      const overflowPass = cap.viewport.scrollW === cap.viewport.w && cap.viewport.scrollW === cap.viewport.w;
      const key = `${cfg.name}_${theme}`;
      check(`a_${key}_computed_typography`, stylePass && lineHeightPass && colorPass, {
        scenarioTexts: cap.tabs.map((tab) => ({ strong: { text: tab.strong.text, display: tab.strong.display, fontSize: tab.strong.fontSize, fontWeight: tab.strong.fontWeight, lineHeight: tab.strong.lineHeight, color: tab.strong.color }, small: { text: tab.small.text, display: tab.small.display, fontSize: tab.small.fontSize, lineHeight: tab.small.lineHeight, color: tab.small.color, marginTop: tab.small.marginTop }, separateLines: tab.separateLines, lineGap: tab.lineGap, padding: tab.padding, minHeight: tab.minHeight, borderRadius: tab.borderRadius })),
      });
      check(`a_${key}_copy_all_journeys_nine_steps`, copyMatches, { copy: cap.allCopy });
      check(`a_${key}_active_inactive_and_aria`, activePass && appearancePass, {
        active, inactive, selected: { background: selectedTab.backgroundColor, border: selectedTab.borderColor, before: selectedTab.before },
        inactiveTab, aria: cap.extras.aria, animations: cap.sectionAnimations, svgs: cap.sectionSvgs,
      });
      check(`a_${key}_contrast_ember_fill`, contrastPass, { ...contrastSummary, fillSamples: contrastSummary.fillSamples.length });
      check(`a_${key}_no_horizontal_overflow`, overflowPass, cap.viewport);
      await page.screenshot(`${OUT}/a-check-${cfg.name}-${theme}.png`);
      out.screenshots.push(`a-check-${cfg.name}-${theme}.png`);
      await page.close();
      page = null;
    }
  }

  // Narrow width 319 check and keyboard focus visible check at 1440 light.
  page = await newPage();
  await page.enableDomains();
  await page.setViewport(319, 844, { coarse: true });
  await page.navigate(BASE, 400);
  await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, '319 ready');
  await page.evaluate(`document.fonts.ready.then(() => true)`);
  await sleep(350);
  await page.evaluate(`(() => { const s=document.querySelector('[data-how-scenarios]'); window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + scrollY - 140)); })()`);
  await sleep(250);
  const narrow = await page.evaluate(`(() => {
    const s = document.querySelector('#how-it-works');
    const tabs = [...s.querySelectorAll('[role=tab]')];
    return {
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth, bodyScrollW: document.body.scrollWidth,
      whiteSpace: tabs.map(t => ({ strong: getComputedStyle(t.querySelector('strong')).whiteSpace, small: getComputedStyle(t.querySelector('small')).whiteSpace, overflowWrap: getComputedStyle(t.querySelector('small')).overflowWrap })),
      tabs: tabs.map(t => {
        const r = t.getBoundingClientRect();
        const sr = t.querySelector('strong').getBoundingClientRect();
        const mr = t.querySelector('small').getBoundingClientRect();
        return {
          text: t.innerText.replace(/\\n+/g, ' | '), w: +r.width.toFixed(2), scrollW: t.scrollWidth, clientW: t.clientWidth,
          strong: { text: t.querySelector('strong').textContent, h: +sr.height.toFixed(2), w: +sr.width.toFixed(2), lines: Math.max(1, Math.round(sr.height / parseFloat(getComputedStyle(t.querySelector('strong')).lineHeight))) },
          small: { h: +mr.height.toFixed(2), w: +mr.width.toFixed(2), lines: Math.max(1, Math.round(mr.height / parseFloat(getComputedStyle(t.querySelector('small')).lineHeight))) },
          separate: sr.bottom <= mr.top + 0.25,
        };
      }),
    };
  })()`);
  out.narrow319 = narrow;
  check('a_narrow_319_no_overflow_natural_wrapping', narrow.scrollW === 319 && narrow.innerW === 319 && narrow.bodyScrollW === 319 && narrow.tabs.every((t) => t.scrollW <= t.clientW && t.separate && t.strong.h > 0 && t.small.h > 0) && narrow.whiteSpace.every((w) => w.strong === 'normal' && w.small === 'normal'), narrow);
  await page.close();
  page = null;

  page = await newPage();
  await page.enableDomains();
  await page.setViewport(1440, 900);
  await page.navigate(BASE, 400);
  await waitFor(page, `document.querySelector('#how-it-works')?.dataset.howReady==='true'`, 25000, 'focus ready');
  await page.evaluate(`(() => { const s=document.querySelector('[data-how-scenarios]'); window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + scrollY - 160)); })()`);
  await sleep(200);
  // Keyboard ArrowRight enters keyboard modality, moves roving focus/selection.
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].focus()`);
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, nativeVirtualKeyCode: 39 });
  await sleep(150);
  const keyboard = await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const tabs=[...s.querySelectorAll('[role=tab]')]; return { scenario:+s.dataset.howScenario, activeId: document.activeElement?.id, tabIndex: tabs.map(t=>t.tabIndex), selected: tabs.map(t=>t.getAttribute('aria-selected')), focusVisible: document.activeElement?.matches(':focus-visible') }; })()`);
  const focusTab = await page.evaluate(`(() => {
    const tab = document.activeElement;
    const cs = getComputedStyle(tab);
    return { activeId: document.activeElement?.id, focusVisible: tab.matches(':focus-visible'), outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset };
  })()`);
  // Focus active caption while keyboard modality is active and check its outline.
  const focusCaption = await page.evaluate(`(() => {
    const s = document.querySelector('#how-it-works');
    const panel = s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario];
    const cap = panel.querySelector('.how-caption');
    cap.focus();
    const cs = getComputedStyle(cap);
    return { tag: cap.tagName, focusVisible: cap.matches(':focus-visible'), outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset };
  })()`);
  out.focus = { focusTab, focusCaption, keyboard };
  check('a_keyboard_focus_and_roving_tabs', focusTab.focusVisible && focusTab.outlineWidth === '2px' && focusTab.outlineStyle === 'solid' && focusTab.outlineOffset === '3px' && focusCaption.focusVisible && focusCaption.outlineWidth === '2px' && focusCaption.outlineStyle === 'solid' && focusCaption.outlineOffset === '4px' && keyboard.scenario === 1 && keyboard.activeId === 'how-scenario-tab-1' && keyboard.selected[1] === 'true' && keyboard.tabIndex.filter((x) => x === 0).length === 1 && keyboard.focusVisible, out.focus);
  await page.close();
  page = null;
  out.errors = out.errors;
  check('a_acceptance_no_errors', out.errors.length === 0, { errors: out.errors });
} catch (e) {
  out.fatal = String((e && e.stack) || e);
  console.error('FATAL', e);
} finally {
  if (page) try { await page.close(); } catch {}
  await closeChrome();
  writeFileSync(`${OUT}/a-acceptance-results.json`, JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
}
