// CP03 browser integration validation: shared Sequential Ember Grid on both
// The Shift (4 cards) and Feature Grid (5 cards), computed skins, hover
// isolation, themes, shared pause, motion modes, visibility and coarse input.
import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage } from './lib/cdp.mjs';

const URL = process.env.URL || 'http://127.0.0.1:4321/';
const OUT = 'docs/evidence/task-010';
const FINE_ARGS = [
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];
const EXPECTED_DELAYS = ['-0.9s', '-2.7s', '-1.4s', '-3.1s', '-2.5s', '-0.3s', '-1.15s', '-2.1s', '-0.6s', '-2.9s', '-1.9s', '-0.1s', '-2.2s', '-0.8s', '-3.3s', '-1.65s'];
const EXPECTED_PEAKS = ['0.18', '0.1', '0.13', '0.08', '0.1', '0.14', '0.19', '0.12', '0.08', '0.15', '0.1', '0.07', '0.11', '0.07', '0.09', '0.06'];

const results = { generatedAt: new Date().toISOString(), checks: [], details: {} };
const check = (name, pass, detail) => {
  results.checks.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)}`);
};
const approx = (value, target, tol) => Math.abs(value - target) <= tol;

async function waitFor(page, expression, timeout = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(expression)) return true;
    await page.wait(50);
  }
  return false;
}

async function scrollToGroup(page, selector, offset = 280) {
  await page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const top = el.getBoundingClientRect().top + scrollY - ${offset};
    window.scrollTo(0, Math.max(0, top));
  })()`);
}

async function hoverAtCenter(page, selector) {
  const point = await page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
  return point;
}

async function movePointerAway(page) {
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
}

function installWatcher() {
  window.__cp03Watchers = {};
  window.__cp03Watch = (key, sectionSelector, cardSelector) => {
    const root = document.querySelector(sectionSelector);
    const group = root.querySelector('[data-ember-group]');
    const cards = [...root.querySelectorAll(cardSelector)];
    const log = [];
    const record = (reason) => {
      const active = cards.map((c, i) => (c.classList.contains('ember-active') ? i : -1)).filter((i) => i >= 0);
      const runningTiles = cards.reduce(
        (n, c) =>
          n +
          [...c.querySelectorAll('.card-grid-tile')].filter(
            (t) => getComputedStyle(t, '::before').animationPlayState === 'running',
          ).length,
        0,
      );
      log.push({
        t: performance.now(),
        reason,
        active,
        runningTiles,
        loop: group.classList.contains('ember-loop-on'),
        opacities: cards.map((c) => getComputedStyle(c.querySelector('.card-grid')).opacity),
      });
    };
    const observer = new MutationObserver((mutations) => {
      record(mutations.map((m) => m.attributeName).join(','));
    });
    cards.forEach((card) => observer.observe(card, { attributes: true, attributeFilter: ['class'] }));
    observer.observe(group, { attributes: true, attributeFilter: ['class'] });
    record('init');
    window.__cp03Watchers[key] = {
      log,
      stop() {
        observer.disconnect();
        return log;
      },
    };
  };
}

async function loadPage(page, { width = 1440, height = 900, dpr = 1, mobile = false, coarse = false } = {}) {
  await page.setViewport(width, height, { dpr, mobile, coarse });
  await page.navigate(URL, 800);
  await page.evaluate(`(() => {
    document.documentElement.dataset.theme = 'light';
    delete document.documentElement.dataset.motion;
    delete document.documentElement.dataset.motionPaused;
    window.scrollTo(0, 0);
  })()`);
  await page.wait(250);
}

async function runFineTests() {
  await launchChrome(FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) =>
    errors.push(`exception:${e.exceptionDetails.text}:${e.exceptionDetails.exception?.description || ''}`),
  );
  page.on('Log.entryAdded', (e) => {
    if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`);
  });

  await loadPage(page);
  await page.evaluate(`(${installWatcher.toString()})()`);

  const initial = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const shift = document.querySelector('[data-shift]');
    const runningEmber = [...document.getAnimations()].filter(
      (a) => a.animationName === 'ember-grid-tile' && a.playState === 'running',
    ).length;
    return {
      fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
      reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
      fgOwner: fg.className,
      fgLoop: fg.querySelector('[data-ember-group]').className,
      fgActive: fg.querySelectorAll('.ember-active').length,
      shiftOwner: shift.className,
      shiftLoop: shift.querySelector('[data-ember-group]').className,
      shiftActive: shift.querySelectorAll('.ember-active').length,
      runningEmber,
      fgGroups: document.querySelectorAll('[data-feature-grid] [data-ember-group]').length,
      shiftGroups: document.querySelectorAll('[data-shift] [data-ember-group]').length,
      fgCards: fg.querySelectorAll('.feature-card').length,
      shiftCards: shift.querySelectorAll('[data-shift-card]').length,
      fgTiles: [...fg.querySelectorAll('.card-grid')].map((g) => g.querySelectorAll('.card-grid-tile').length),
      shiftTiles: [...shift.querySelectorAll('.card-grid')].map((g) => g.querySelectorAll('.card-grid-tile').length),
    };
  })()`);
  results.details.initial = initial;
  check(
    'initial_both_groups_offscreen_static_expressive_owner',
    initial.fine &&
      !initial.reduce &&
      initial.fgOwner.includes('grid-motion') &&
      initial.shiftOwner.includes('motion-on') &&
      !initial.fgLoop.includes('ember-loop-on') &&
      !initial.shiftLoop.includes('ember-loop-on') &&
      initial.fgActive === 0 &&
      initial.shiftActive === 0 &&
      initial.runningEmber === 0 &&
      initial.fgGroups === 1 &&
      initial.shiftGroups === 1 &&
      initial.fgCards === 5 &&
      initial.shiftCards === 4 &&
      initial.fgTiles.every((n) => n === 16) &&
      initial.shiftTiles.every((n) => n === 16),
    initial,
  );

  // ---------------- The Shift ----------------
  await page.evaluate(`window.__cp03Watch('shift', '[data-shift]', '[data-shift-card]')`);
  await scrollToGroup(page, '[data-shift] .shift-cards', 320);
  const shiftStarted = await waitFor(page, `document.querySelector('.shift-cards').classList.contains('ember-loop-on')`);
  await page.wait(520);
  const shiftSkin = await page.evaluate(`(() => {
    const shift = document.querySelector('[data-shift]');
    const cards = [...shift.querySelectorAll('[data-shift-card]')];
    const activeIdx = cards.findIndex((c) => c.classList.contains('ember-active'));
    const active = cards[activeIdx];
    const inactive = cards[3];
    const tile = active.querySelector('.card-grid-tile');
    const tiles = [...active.querySelectorAll('.card-grid-tile')];
    const before = getComputedStyle(tile, '::before');
    const third = getComputedStyle(tiles[2], '::before');
    const grid = getComputedStyle(active.querySelector('.card-grid'));
    const gridTiles = getComputedStyle(active.querySelector('.card-grid-tiles'));
    const cardStyle = getComputedStyle(active);
    const inactiveGrid = getComputedStyle(inactive.querySelector('.card-grid'));
    const running = [...document.getAnimations()].filter(
      (a) => a.animationName === 'ember-grid-tile' && a.playState === 'running',
    ).length;
    return {
      owner: shift.className,
      activeIdx,
      activeCount: cards.filter((c) => c.classList.contains('ember-active')).length,
      tiles: tiles.length,
      delays: tiles.map((t) => getComputedStyle(t, '::before').animationDelay),
      peaks: tiles.map((t) => t.style.getPropertyValue('--tile-peak')),
      animName: before.animationName,
      animDuration: before.animationDuration,
      animTiming: before.animationTimingFunction,
      animIteration: before.animationIterationCount,
      play: before.animationPlayState,
      primaryBg: before.backgroundColor,
      thirdBg: third.backgroundColor,
      tileBorder: getComputedStyle(tiles[0]).borderRightColor,
      gridOpacity: grid.opacity,
      gridMask: grid.maskImage,
      gridBg: grid.backgroundImage,
      gridTransition: grid.transition,
      gridTilesPosition: gridTiles.position,
      gridTilesTop: gridTiles.top,
      gridHeight: grid.height,
      gridTilesAspect: gridTiles.aspectRatio,
      gridTilesCols: gridTiles.gridTemplateColumns,
      gridTilesRows: gridTiles.gridTemplateRows,
      cardBorder: cardStyle.borderTopColor,
      cardShadow: cardStyle.boxShadow,
      inactiveOpacity: inactiveGrid.opacity,
      running,
      ariaHidden: active.querySelector('.card-grid').getAttribute('aria-hidden'),
      cardTag: active.tagName,
      cardTabIndex: active.tabIndex,
      buttonsInside: active.querySelectorAll('button, a').length,
      text: active.textContent.replace(/\\s+/g, ' ').trim(),
    };
  })()`);
  results.details.shiftSkin = shiftSkin;
  check('shift_loop_started_active_0', shiftStarted && shiftSkin.owner.includes('motion-on') && shiftSkin.activeIdx === 0 && shiftSkin.activeCount === 1 && shiftSkin.running === 16, shiftSkin);
  check(
    'shift_tile_stagger_verbatim_16',
    JSON.stringify(shiftSkin.delays) === JSON.stringify(EXPECTED_DELAYS) &&
      JSON.stringify(shiftSkin.peaks) === JSON.stringify(EXPECTED_PEAKS) &&
      shiftSkin.tiles === 16 &&
      shiftSkin.animName === 'ember-grid-tile' &&
      shiftSkin.animDuration === '3.6s' &&
      shiftSkin.animTiming === 'ease-in-out' &&
      shiftSkin.animIteration === 'infinite' &&
      shiftSkin.play === 'running',
    { delays: shiftSkin.delays, peaks: shiftSkin.peaks, anim: shiftSkin.animName, dur: shiftSkin.animDuration },
  );
  check(
    'shift_skin_primary_third_and_existing_mask',
    shiftSkin.primaryBg === 'rgb(230, 106, 54)' &&
      shiftSkin.thirdBg === 'rgb(247, 183, 143)' &&
      shiftSkin.tileBorder.startsWith('rgba(247, 183, 143') &&
      shiftSkin.gridOpacity === '1' &&
      shiftSkin.gridMask.includes('46%') &&
      shiftSkin.gridMask.includes('88%') &&
      shiftSkin.gridBg.includes('rgba(230, 106, 54') &&
      approx(parseFloat(shiftSkin.gridTilesTop), -0.12 * parseFloat(shiftSkin.gridHeight), 0.5) &&
      shiftSkin.gridTilesAspect === '1 / 1' &&
      shiftSkin.gridTilesCols.split(' ').length === 4 &&
      shiftSkin.gridTilesRows.split(' ').length === 4,
    shiftSkin,
  );
  const shiftBorderOk = shiftSkin.cardBorder.startsWith('rgba(247, 183, 143') && approx(parseFloat(shiftSkin.cardBorder.split(',')[3]), 0.314, 0.01);
  const shiftShadowOk = shiftSkin.cardShadow.includes('9px 24px') && shiftSkin.cardShadow.includes('inset');
  check('shift_active_border_shadow_concept05', shiftBorderOk && shiftShadowOk, { border: shiftSkin.cardBorder, shadow: shiftSkin.cardShadow });
  check(
    'shift_card_semantics_unchanged',
    shiftSkin.ariaHidden === 'true' &&
      shiftSkin.cardTag === 'LI' &&
      shiftSkin.cardTabIndex === -1 &&
      shiftSkin.buttonsInside === 0 &&
      shiftSkin.text.includes('Understand') &&
      shiftSkin.inactiveOpacity === '0',
    shiftSkin,
  );

  // Native pointer hover over an inactive Shift card cannot add an active card.
  await hoverAtCenter(page, '[data-shift] [data-shift-card]:nth-child(4)');
  await page.wait(280);
  const shiftHover = await page.evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-shift-card]')];
    const hovered = cards[3];
    const running = [...document.getAnimations()].filter(
      (a) => a.animationName === 'ember-grid-tile' && a.playState === 'running',
    ).length;
    return {
      hoveredMatches: hovered.matches(':hover'),
      active: cards.map((c, i) => (c.classList.contains('ember-active') ? i : -1)).filter((i) => i >= 0),
      hoveredBorder: getComputedStyle(hovered).borderTopColor,
      hoveredOpacity: getComputedStyle(hovered.querySelector('.card-grid')).opacity,
      hoveredTilePlay: getComputedStyle(hovered.querySelector('.card-grid-tile'), '::before').animationPlayState,
      running,
    };
  })()`);
  results.details.shiftHover = shiftHover;
  check(
    'shift_hover_inactive_no_second_active',
    shiftHover.hoveredMatches &&
      JSON.stringify(shiftHover.active) === '[0]' &&
      shiftHover.hoveredOpacity === '0' &&
      shiftHover.hoveredTilePlay === 'paused' &&
      !shiftHover.hoveredBorder.startsWith('rgba(247, 183, 143') &&
      shiftHover.running === 16,
    shiftHover,
  );
  await movePointerAway(page);

  // Wait for one real Shift handoff (card 0 -> fade -> card 1).
  const shiftHandoffSeen = await waitFor(
    page,
    `(() => { const l = window.__cp03Watchers.shift.log; return l.some(e => JSON.stringify(e.active)==='[1]'); })()`,
    6500,
  );
  const shiftLog = await page.evaluate(`window.__cp03Watchers.shift.stop()`);
  results.details.shiftLog = shiftLog;
  const shiftStart = shiftLog.find((e) => JSON.stringify(e.active) === '[0]');
  const shiftFadeStart = shiftLog.find((e) => e.t > (shiftStart?.t || 0) && JSON.stringify(e.active) === '[]');
  const shiftNext = shiftLog.find((e) => e.t > (shiftFadeStart?.t || 0) && JSON.stringify(e.active) === '[1]');
  const shiftDwell = shiftFadeStart && shiftStart ? shiftFadeStart.t - shiftStart.t : NaN;
  const shiftFade = shiftNext && shiftFadeStart ? shiftNext.t - shiftFadeStart.t : NaN;
  const shiftPrevOpacityAtNext = shiftNext ? parseFloat(shiftNext.opacities[0]) : NaN;
  check(
    'shift_real_handoff_dwell_fade_no_overlap',
    shiftHandoffSeen &&
      approx(shiftDwell, 3600, 220) &&
      approx(shiftFade, 420, 220) &&
      shiftFadeStart.runningTiles === 0 &&
      shiftFadeStart.active.length === 0 &&
      shiftNext.runningTiles === 16 &&
      shiftNext.active.length === 1 &&
      shiftPrevOpacityAtNext <= 0.05 &&
      shiftLog.every((e) => e.active.length <= 1),
    { shiftDwell, shiftFade, shiftFadeStart, shiftNext, shiftPrevOpacityAtNext },
  );
  const shiftRetainedIndex = shiftNext ? 1 : 0;

  // ---------------- Feature Grid ----------------
  await page.evaluate(`window.__cp03Watch('fg', '[data-feature-grid]', '.feature-card')`);
  await scrollToGroup(page, '[data-feature-grid] .bento', 260);
  const fgStarted = await waitFor(page, `document.querySelector('[data-feature-grid] .bento').classList.contains('ember-loop-on')`);
  await page.wait(520);
  const fgSkin = await page.evaluate(`(() => {
    const section = document.querySelector('[data-feature-grid]');
    const cards = [...section.querySelectorAll('.feature-card')];
    const activeIdx = cards.findIndex((c) => c.classList.contains('ember-active'));
    const active = cards[activeIdx];
    const inactive = cards[4];
    const tile = active.querySelector('.card-grid-tile');
    const tiles = [...active.querySelectorAll('.card-grid-tile')];
    const before = getComputedStyle(tile, '::before');
    const third = getComputedStyle(tiles[2], '::before');
    const grid = getComputedStyle(active.querySelector('.card-grid'));
    const gridTiles = getComputedStyle(active.querySelector('.card-grid-tiles'));
    const cardStyle = getComputedStyle(active);
    const sectionStyle = getComputedStyle(section);
    const running = [...document.getAnimations()].filter(
      (a) => a.animationName === 'ember-grid-tile' && a.playState === 'running',
    ).length;
    return {
      owner: section.className,
      loop: section.querySelector('.bento').className,
      activeIdx,
      activeCount: cards.filter((c) => c.classList.contains('ember-active')).length,
      tiles: tiles.length,
      delays: tiles.map((t) => getComputedStyle(t, '::before').animationDelay),
      peaks: tiles.map((t) => t.style.getPropertyValue('--tile-peak')),
      animName: before.animationName,
      animDuration: before.animationDuration,
      animTiming: before.animationTimingFunction,
      animIteration: before.animationIterationCount,
      play: before.animationPlayState,
      primaryBg: before.backgroundColor,
      thirdBg: third.backgroundColor,
      tileBorderRight: getComputedStyle(tiles[0]).borderRightColor,
      tileBorderBottom: getComputedStyle(tiles[0]).borderBottomColor,
      gridOpacity: grid.opacity,
      gridMask: grid.maskImage,
      gridBg: grid.backgroundImage,
      gridTransition: grid.transition,
      gridPosition: grid.position,
      gridInset: [grid.top, grid.right, grid.bottom, grid.left].join(','),
      gridZIndex: grid.zIndex,
      gridRadius: grid.borderRadius,
      gridPointerEvents: grid.pointerEvents,
      gridTilesCols: gridTiles.gridTemplateColumns,
      gridTilesRows: gridTiles.gridTemplateRows,
      cardRadius: cardStyle.borderRadius,
      cardBorder: cardStyle.borderTopColor,
      cardShadow: cardStyle.boxShadow,
      inactiveOpacity: getComputedStyle(inactive.querySelector('.card-grid')).opacity,
      inactiveTilePlay: getComputedStyle(inactive.querySelector('.card-grid-tile'), '::before').animationPlayState,
      running,
      ariaHidden: active.querySelector('.card-grid').getAttribute('aria-hidden'),
      cardTag: active.tagName,
      cardTabIndex: active.tabIndex,
      buttonsInside: active.querySelectorAll('button, a').length,
      cardCount: cards.length,
      tokens: {
        card: sectionStyle.getPropertyValue('--grid-card').trim(),
        edge: sectionStyle.getPropertyValue('--grid-edge').trim(),
        blank: sectionStyle.getPropertyValue('--grid-blank').trim(),
        copper: sectionStyle.getPropertyValue('--grid-copper').trim(),
        glow: sectionStyle.getPropertyValue('--grid-glow').trim(),
        stone: sectionStyle.getPropertyValue('--grid-stone').trim(),
      },
      order: cards.map((c) => c.querySelector('.feature-number').textContent.trim()),
    };
  })()`);
  results.details.fgSkin = fgSkin;
  check('feature_grid_loop_started_active_0', fgStarted && fgSkin.owner.includes('grid-motion') && fgSkin.loop.includes('ember-loop-on') && fgSkin.activeIdx === 0 && fgSkin.activeCount === 1 && fgSkin.running === 16, fgSkin);
  check(
    'feature_grid_tile_stagger_verbatim_16',
    JSON.stringify(fgSkin.delays) === JSON.stringify(EXPECTED_DELAYS) &&
      JSON.stringify(fgSkin.peaks) === JSON.stringify(EXPECTED_PEAKS) &&
      fgSkin.tiles === 16 &&
      fgSkin.animName === 'ember-grid-tile' &&
      fgSkin.animDuration === '3.6s' &&
      fgSkin.animTiming === 'ease-in-out' &&
      fgSkin.animIteration === 'infinite' &&
      fgSkin.play === 'running',
    { delays: fgSkin.delays, peaks: fgSkin.peaks, anim: fgSkin.animName },
  );
  check(
    'feature_grid_skin_concept02',
    fgSkin.primaryBg === 'rgb(230, 106, 54)' &&
      fgSkin.thirdBg === 'rgb(247, 183, 143)' &&
      fgSkin.tileBorderRight.startsWith('rgba(230, 106, 54') &&
      parseFloat(fgSkin.gridOpacity) >= 0.99 &&
      fgSkin.gridMask.includes('65%') &&
      fgSkin.gridBg.includes('rgba(230, 106, 54') &&
      fgSkin.gridTransition.includes('0.42s') &&
      fgSkin.gridTransition.includes('cubic-bezier(0.22, 0.61, 0.36, 1)') &&
      fgSkin.gridPosition === 'absolute' &&
      fgSkin.gridInset === '0px,0px,0px,0px' &&
      fgSkin.gridZIndex === '-1' &&
      fgSkin.gridPointerEvents === 'none' &&
      fgSkin.gridRadius === fgSkin.cardRadius &&
      fgSkin.gridTilesCols.split(' ').length === 4 &&
      fgSkin.gridTilesRows.split(' ').length === 4,
    fgSkin,
  );
  const fgBorderOk = fgSkin.cardBorder.startsWith('rgba(230, 106, 54') && approx(parseFloat(fgSkin.cardBorder.split(',')[3]), 0.4, 0.01);
  const fgShadowMatch = fgSkin.cardShadow.match(/\)\s+([0-9.]+)px\s+([0-9.]+)px\s+([0-9.]+)px/);
  const fgShadowOk = !!fgShadowMatch && approx(parseFloat(fgShadowMatch[2]), 12, 0.5) && approx(parseFloat(fgShadowMatch[3]), 32, 0.5) && fgSkin.cardShadow.startsWith('rgba(230, 106, 54');
  check('feature_grid_active_border_shadow_concept02', fgBorderOk && fgShadowOk, { border: fgSkin.cardBorder, shadow: fgSkin.cardShadow });
  check(
    'feature_grid_tokens_order_semantics',
    fgSkin.tokens.card.toUpperCase() === '#FDFBF8' &&
      fgSkin.tokens.edge.toUpperCase() === '#D9D2CA' &&
      fgSkin.tokens.blank.toUpperCase() === '#F9F6F2' &&
      fgSkin.tokens.copper.toUpperCase() === '#F1C5AA' &&
      fgSkin.tokens.glow.toUpperCase() === '#F7B78F55' &&
      fgSkin.tokens.stone.toUpperCase() === '#E8E1DA' &&
      JSON.stringify(fgSkin.order) === JSON.stringify(['01', '02', '03', '04', '05']) &&
      fgSkin.ariaHidden === 'true' &&
      fgSkin.cardTag === 'ARTICLE' &&
      fgSkin.cardTabIndex === -1 &&
      fgSkin.buttonsInside === 0 &&
      fgSkin.inactiveOpacity === '0' &&
      fgSkin.inactiveTilePlay === 'paused',
    fgSkin,
  );

  // Native pointer hover over inactive Feature Grid card cannot activate it.
  await hoverAtCenter(page, '[data-feature-grid] .feature-card:nth-child(5)');
  await page.wait(280);
  const fgHover = await page.evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-feature-grid] .feature-card')];
    const hovered = cards[4];
    const running = [...document.getAnimations()].filter(
      (a) => a.animationName === 'ember-grid-tile' && a.playState === 'running',
    ).length;
    return {
      hoveredMatches: hovered.matches(':hover'),
      active: cards.map((c, i) => (c.classList.contains('ember-active') ? i : -1)).filter((i) => i >= 0),
      hoveredBorder: getComputedStyle(hovered).borderTopColor,
      hoveredOpacity: getComputedStyle(hovered.querySelector('.card-grid')).opacity,
      hoveredTilePlay: getComputedStyle(hovered.querySelector('.card-grid-tile'), '::before').animationPlayState,
      running,
    };
  })()`);
  results.details.fgHover = fgHover;
  check(
    'feature_grid_hover_inactive_no_second_active',
    fgHover.hoveredMatches &&
      JSON.stringify(fgHover.active) === '[0]' &&
      fgHover.hoveredOpacity === '0' &&
      fgHover.hoveredTilePlay === 'paused' &&
      !fgHover.hoveredBorder.startsWith('rgba(230, 106, 54') &&
      fgHover.running === 16,
    fgHover,
  );
  await movePointerAway(page);

  const fgHandoffSeen = await waitFor(
    page,
    `(() => { const l = window.__cp03Watchers.fg.log; return l.some(e => JSON.stringify(e.active)==='[1]'); })()`,
    6500,
  );
  const fgLog = await page.evaluate(`window.__cp03Watchers.fg.stop()`);
  results.details.fgLog = fgLog;
  const fgStart = fgLog.find((e) => JSON.stringify(e.active) === '[0]');
  const fgFadeStart = fgLog.find((e) => e.t > (fgStart?.t || 0) && JSON.stringify(e.active) === '[]');
  const fgNext = fgLog.find((e) => e.t > (fgFadeStart?.t || 0) && JSON.stringify(e.active) === '[1]');
  const fgDwell = fgFadeStart && fgStart ? fgFadeStart.t - fgStart.t : NaN;
  const fgFade = fgNext && fgFadeStart ? fgNext.t - fgFadeStart.t : NaN;
  const fgPrevOpacityAtNext = fgNext ? parseFloat(fgNext.opacities[0]) : NaN;
  check(
    'feature_grid_real_handoff_dwell_fade_no_overlap',
    fgHandoffSeen &&
      approx(fgDwell, 3600, 220) &&
      approx(fgFade, 420, 220) &&
      fgFadeStart.runningTiles === 0 &&
      fgFadeStart.active.length === 0 &&
      fgNext.runningTiles === 16 &&
      fgNext.active.length === 1 &&
      fgPrevOpacityAtNext <= 0.05 &&
      fgLog.every((e) => e.active.length <= 1),
    { fgDwell, fgFade, fgFadeStart, fgNext, fgPrevOpacityAtNext },
  );
  const fgRetainedIndex = fgNext ? 1 : 0;

  // ---------------- Theme switch preserves sequence/eligibility ----------------
  const themeBefore = await page.evaluate(`(() => {
    const section = document.querySelector('[data-feature-grid]');
    const active = section.querySelector('.feature-card.ember-active');
    return { activeIdx: [...section.querySelectorAll('.feature-card')].indexOf(active), running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length };
  })()`);
  await page.evaluate(`document.documentElement.dataset.theme = 'dark'`);
  await page.wait(260);
  const themeAfter = await page.evaluate(`(() => {
    const section = document.querySelector('[data-feature-grid]');
    const cards = [...section.querySelectorAll('.feature-card')];
    const active = section.querySelector('.feature-card.ember-active');
    const cs = getComputedStyle(section);
    const blank = getComputedStyle(section.querySelector('.feature-blank'));
    const running = [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length;
    return {
      activeIdx: cards.indexOf(active),
      activeCount: cards.filter((c) => c.classList.contains('ember-active')).length,
      loop: section.querySelector('.bento').classList.contains('ember-loop-on'),
      owner: section.className,
      tokens: { card: cs.getPropertyValue('--grid-card').trim(), edge: cs.getPropertyValue('--grid-edge').trim(), blank: cs.getPropertyValue('--grid-blank').trim(), copper: cs.getPropertyValue('--grid-copper').trim(), glow: cs.getPropertyValue('--grid-glow').trim(), stone: cs.getPropertyValue('--grid-stone').trim() },
      blankBg: blank.backgroundColor,
      blankBorder: blank.borderTopColor,
      running,
    };
  })()`);
  results.details.theme = { themeBefore, themeAfter };
  check(
    'theme_dark_preserves_sequence_no_duplicate',
    themeAfter.activeCount === 1 &&
      themeAfter.activeIdx === themeBefore.activeIdx &&
      themeAfter.loop &&
      themeAfter.owner.includes('grid-motion') &&
      themeAfter.running === 16 &&
      themeAfter.tokens.card.toUpperCase() === '#292625' &&
      themeAfter.tokens.edge.toUpperCase() === '#514944' &&
      themeAfter.tokens.blank.toUpperCase() === '#242322' &&
      themeAfter.tokens.copper.toUpperCase() === '#5A392D' &&
      themeAfter.tokens.glow.toUpperCase() === '#E66A3626' &&
      themeAfter.tokens.stone.toUpperCase() === '#39332F' &&
      themeAfter.blankBg === 'rgb(36, 35, 34)' &&
      themeAfter.blankBorder === 'rgb(81, 73, 68)',
    { themeBefore, themeAfter },
  );
  await page.evaluate(`document.documentElement.dataset.theme = 'light'`);

  // ---------------- Shared Pause/Resume via existing Hero control (keyboard) ----------------
  const prePauseIndex = await page.evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-feature-grid] .feature-card')];
    return cards.findIndex((c) => c.classList.contains('ember-active'));
  })()`);
  const toggleReady = await waitFor(page, `(() => { const b = document.querySelector('[data-hero-motion-toggle]'); return b && !b.hidden && !b.disabled; })()`, 5000);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').focus({ preventScroll: true })`);
  const pressEnter = async () => {
    await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await page.send('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', text: '\r' });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
  };
  await pressEnter();
  await page.wait(180);
  const paused = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const shift = document.querySelector('[data-shift]');
    const btn = document.querySelector('[data-hero-motion-toggle]');
    const running = [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length;
    return {
      rootPaused: document.documentElement.dataset.motionPaused,
      btnPressed: btn.getAttribute('aria-pressed'),
      btnText: btn.textContent.trim(),
      fgOwner: fg.className,
      fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      fgActive: fg.querySelectorAll('.ember-active').length,
      fgGridOpacity: getComputedStyle(fg.querySelector('.feature-card .card-grid')).opacity,
      fgTilePlay: getComputedStyle(fg.querySelector('.feature-card .card-grid-tile'), '::before').animationPlayState,
      shiftOwner: shift.className,
      shiftLoop: shift.querySelector('.shift-cards').classList.contains('ember-loop-on'),
      shiftActive: shift.querySelectorAll('.ember-active').length,
      running,
    };
  })()`);
  results.details.paused = paused;
  check(
    'shared_keyboard_pause_stops_both_sequences_immediately',
    toggleReady &&
      paused.rootPaused === 'true' &&
      paused.btnPressed === 'true' &&
      paused.btnText === 'Resume motion' &&
      !paused.fgOwner.includes('grid-motion') &&
      !paused.fgLoop &&
      paused.fgActive === 0 &&
      paused.fgGridOpacity === '0' &&
      paused.fgTilePlay === 'paused' &&
      !paused.shiftOwner.includes('motion-on') &&
      !paused.shiftLoop &&
      paused.shiftActive === 0 &&
      paused.running === 0,
    { toggleReady, paused },
  );
  await page.wait(900);
  const pausedStill = await page.evaluate(`({ active: document.querySelectorAll('.ember-active').length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length, paused: document.documentElement.dataset.motionPaused })`);
  await pressEnter();
  await page.wait(260);
  const resumed = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const cards = [...fg.querySelectorAll('.feature-card')];
    const btn = document.querySelector('[data-hero-motion-toggle]');
    return {
      rootPaused: document.documentElement.dataset.motionPaused || null,
      btnPressed: btn.getAttribute('aria-pressed'),
      btnText: btn.textContent.trim(),
      fgOwner: fg.className,
      fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      activeIdx: cards.findIndex((c) => c.classList.contains('ember-active')),
      activeCount: cards.filter((c) => c.classList.contains('ember-active')).length,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    };
  })()`);
  results.details.resumed = resumed;
  check(
    'shared_keyboard_resume_retains_feature_grid_index',
    pausedStill.active === 0 &&
      pausedStill.running === 0 &&
      pausedStill.paused === 'true' &&
      resumed.rootPaused === null &&
      resumed.btnPressed === 'false' &&
      resumed.btnText === 'Pause motion' &&
      resumed.fgOwner.includes('grid-motion') &&
      resumed.fgLoop &&
      resumed.activeIdx === prePauseIndex &&
      resumed.activeCount === 1 &&
      resumed.running === 16,
    { pausedStill, resumed, prePauseIndex },
  );
  const currentFgIndex = resumed.activeIdx;

  // ---------------- Motion modes: off / quiet / paused attr / reduced / hidden ----------------
  async function modeCheck(name, applyExpr, restoreExpr, expectOwnerClass) {
    await page.evaluate(applyExpr);
    await page.wait(140);
    const state = await page.evaluate(`(() => {
      const fg = document.querySelector('[data-feature-grid]');
      const shift = document.querySelector('[data-shift]');
      const grid = fg.querySelector('.feature-card .card-grid');
      const tile = fg.querySelector('.feature-card .card-grid-tile');
      const gcs = getComputedStyle(grid);
      const tcs = getComputedStyle(tile, '::before');
      return {
        fgOwner: fg.className,
        fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
        fgActive: fg.querySelectorAll('.ember-active').length,
        fgGridOpacity: gcs.opacity,
        fgGridDisplay: gcs.display,
        fgGridTransition: gcs.transitionDuration,
        fgTileName: tcs.animationName,
        fgTilePlay: tcs.animationPlayState,
        shiftOwner: shift.className,
        shiftLoop: shift.querySelector('.shift-cards').classList.contains('ember-loop-on'),
        shiftActive: shift.querySelectorAll('.ember-active').length,
        running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
      };
    })()`);
    await page.evaluate(restoreExpr);
    await page.wait(260);
    const after = await page.evaluate(`(() => {
      const fg = document.querySelector('[data-feature-grid]');
      const cards = [...fg.querySelectorAll('.feature-card')];
      return {
        fgOwner: fg.className,
        fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
        activeIdx: cards.findIndex((c) => c.classList.contains('ember-active')),
        activeCount: cards.filter((c) => c.classList.contains('ember-active')).length,
        running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
      };
    })()`);
    const expectedInactive =
      state.fgLoop === false &&
      state.fgActive === 0 &&
      state.shiftLoop === false &&
      state.shiftActive === 0 &&
      state.running === 0 &&
      state.fgOwner.includes('grid-motion') === expectOwnerClass &&
      state.shiftOwner.includes('motion-on') === expectOwnerClass;
    const expectedResume =
      after.fgOwner.includes('grid-motion') &&
      after.fgLoop &&
      after.activeIdx === currentFgIndex &&
      after.activeCount === 1 &&
      after.running === 16;
    check(`mode_${name}_stops_and_resumes_retained_index`, expectedInactive && expectedResume, { state, after, currentFgIndex });
    return state;
  }

  const offState = await modeCheck(
    'off',
    `document.documentElement.dataset.motion = 'off'`,
    `delete document.documentElement.dataset.motion`,
    false,
  );
  check('mode_off_css_grid_none_animation_none', offState.fgGridDisplay === 'none' && offState.fgTileName === 'none', offState);

  const quietState = await modeCheck(
    'quiet',
    `document.documentElement.dataset.motion = 'quiet'`,
    `delete document.documentElement.dataset.motion`,
    false,
  );
  check(
    'mode_quiet_hides_unsolicited_decoration_immediately',
    quietState.fgGridOpacity === '0' && quietState.fgGridTransition === '0s' && quietState.fgTilePlay === 'paused',
    quietState,
  );

  const pausedAttrState = await modeCheck(
    'paused_attr',
    `document.documentElement.dataset.motionPaused = 'true'`,
    `delete document.documentElement.dataset.motionPaused`,
    false,
  );
  check('mode_paused_attr_hides_immediately', pausedAttrState.fgGridOpacity === '0' && pausedAttrState.fgGridTransition === '0s', pausedAttrState);

  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.wait(140);
  const reducedState = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const grid = fg.querySelector('.feature-card .card-grid');
    const tile = fg.querySelector('.feature-card .card-grid-tile');
    return {
      fgOwner: fg.className,
      fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      fgActive: fg.querySelectorAll('.ember-active').length,
      display: getComputedStyle(grid).display,
      tileName: getComputedStyle(tile, '::before').animationName,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    };
  })()`);
  await page.send('Emulation.setEmulatedMedia', { features: [] });
  await page.wait(260);
  const reducedAfter = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const cards = [...fg.querySelectorAll('.feature-card')];
    return { loop: fg.querySelector('.bento').classList.contains('ember-loop-on'), activeIdx: cards.findIndex((c) => c.classList.contains('ember-active')), activeCount: cards.filter((c) => c.classList.contains('ember-active')).length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length };
  })()`);
  results.details.reduced = { reducedState, reducedAfter };
  check(
    'mode_reduced_static_and_release_resumes_retained',
    !reducedState.fgOwner.includes('grid-motion') &&
      !reducedState.fgLoop &&
      reducedState.fgActive === 0 &&
      reducedState.display === 'none' &&
      reducedState.tileName === 'none' &&
      reducedState.running === 0 &&
      reducedAfter.loop &&
      reducedAfter.activeIdx === currentFgIndex &&
      reducedAfter.activeCount === 1 &&
      reducedAfter.running === 16,
    { reducedState, reducedAfter, currentFgIndex },
  );

  await page.evaluate(`(() => {
    window.__cp03OrigHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await page.wait(140);
  const hiddenState = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const shift = document.querySelector('[data-shift]');
    return {
      fgOwner: fg.className,
      fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      fgActive: fg.querySelectorAll('.ember-active').length,
      shiftOwner: shift.className,
      shiftLoop: shift.querySelector('.shift-cards').classList.contains('ember-loop-on'),
      shiftActive: shift.querySelectorAll('.ember-active').length,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    };
  })()`);
  await page.evaluate(`(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await page.wait(260);
  const hiddenAfter = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const cards = [...fg.querySelectorAll('.feature-card')];
    return { loop: fg.querySelector('.bento').classList.contains('ember-loop-on'), activeIdx: cards.findIndex((c) => c.classList.contains('ember-active')), activeCount: cards.filter((c) => c.classList.contains('ember-active')).length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length };
  })()`);
  results.details.hidden = { hiddenState, hiddenAfter };
  check(
    'mode_hidden_document_stops_and_resumes_retained',
    !hiddenState.fgOwner.includes('grid-motion') &&
      !hiddenState.fgLoop &&
      hiddenState.fgActive === 0 &&
      !hiddenState.shiftOwner.includes('motion-on') &&
      !hiddenState.shiftLoop &&
      hiddenState.shiftActive === 0 &&
      hiddenState.running === 0 &&
      hiddenAfter.loop &&
      hiddenAfter.activeIdx === currentFgIndex &&
      hiddenAfter.activeCount === 1 &&
      hiddenAfter.running === 16,
    { hiddenState, hiddenAfter, currentFgIndex },
  );

  // ---------------- Offscreen both groups, retained indexes ----------------
  await page.evaluate(`window.scrollTo(0, 0)`);
  await page.wait(300);
  const offscreen = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    const shift = document.querySelector('[data-shift]');
    return {
      fgOwner: fg.className,
      fgLoop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      fgActive: fg.querySelectorAll('.ember-active').length,
      shiftOwner: shift.className,
      shiftLoop: shift.querySelector('.shift-cards').classList.contains('ember-loop-on'),
      shiftActive: shift.querySelectorAll('.ember-active').length,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
      anyEmberPlay: [...document.querySelectorAll('.card-grid-tile')].map((t) => getComputedStyle(t, '::before').animationPlayState).filter((s) => s === 'running').length,
    };
  })()`);
  results.details.offscreen = offscreen;
  check(
    'offscreen_both_groups_stop_no_running_tiles',
    !offscreen.fgLoop &&
      offscreen.fgActive === 0 &&
      !offscreen.shiftLoop &&
      offscreen.shiftActive === 0 &&
      offscreen.running === 0 &&
      offscreen.anyEmberPlay === 0 &&
      offscreen.fgOwner.includes('grid-motion') &&
      offscreen.shiftOwner.includes('motion-on'),
    offscreen,
  );
  await page.wait(700);
  const offscreenIdle = await page.evaluate(`({ running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length, active: document.querySelectorAll('.ember-active').length })`);
  await scrollToGroup(page, '[data-shift] .shift-cards', 320);
  const shiftReentry = await waitFor(page, `document.querySelector('.shift-cards').classList.contains('ember-loop-on')`);
  await page.wait(200);
  const shiftAfterReentry = await page.evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-shift-card]')];
    return { activeIdx: cards.findIndex((c) => c.classList.contains('ember-active')), activeCount: cards.filter((c) => c.classList.contains('ember-active')).length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length };
  })()`);
  check(
    'offscreen_retained_shift_reentry_restarts_index',
    offscreenIdle.running === 0 &&
      offscreenIdle.active === 0 &&
      shiftReentry &&
      shiftAfterReentry.activeIdx === shiftRetainedIndex &&
      shiftAfterReentry.activeCount === 1 &&
      shiftAfterReentry.running === 16,
    { offscreenIdle, shiftReentry, shiftAfterReentry, shiftRetainedIndex },
  );

  // ---------------- Narrow fine-pointer desktop window may animate ----------------
  await page.setViewport(390, 844, { dpr: 1, mobile: false, coarse: false });
  await page.wait(300);
  await scrollToGroup(page, '[data-feature-grid] .bento', 240);
  const narrowFine = await waitFor(page, `document.querySelector('[data-feature-grid] .bento').classList.contains('ember-loop-on')`, 4000);
  await page.wait(200);
  const narrowFineState = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    return {
      fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
      loop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      active: fg.querySelectorAll('.ember-active').length,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
    };
  })()`);
  results.details.narrowFine = { narrowFine, narrowFineState };
  check(
    'narrow_fine_pointer_desktop_animates',
    narrowFine && narrowFineState.fine && narrowFineState.loop && narrowFineState.active === 1 && narrowFineState.running === 16,
    narrowFineState,
  );

  results.details.errors = errors;
  check('no_console_or_runtime_errors_fine_run', errors.length === 0, errors);

  await page.close();
  await closeChrome();
}

async function runCoarseTests() {
  // Default headless Chrome (no fine pointer/hover blink settings) emulates
  // touch/coarse-only input at a desktop-sized viewport.
  await launchChrome();
  const page = await newPage();
  await page.enableDomains();
  await page.setViewport(1440, 900, { dpr: 1, mobile: false, coarse: true });
  await page.navigate(URL, 800);
  await page.evaluate(`(() => {
    document.documentElement.dataset.theme = 'light';
    delete document.documentElement.dataset.motion;
    window.scrollTo(0, 0);
  })()`);
  await page.wait(250);
  await scrollToGroup(page, '[data-shift] .shift-cards', 320);
  await page.wait(300);
  const coarseShift = await page.evaluate(`(() => {
    const shift = document.querySelector('[data-shift]');
    return {
      fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
      coarse: matchMedia('(pointer: coarse)').matches,
      owner: shift.className,
      loop: shift.querySelector('.shift-cards').classList.contains('ember-loop-on'),
      active: shift.querySelectorAll('.ember-active').length,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
      anyPlaying: [...document.querySelectorAll('[data-shift] .card-grid-tile')].filter((t) => getComputedStyle(t, '::before').animationPlayState === 'running').length,
      gridOpacity: getComputedStyle(shift.querySelector('.card-grid')).opacity,
    };
  })()`);
  await scrollToGroup(page, '[data-feature-grid] .bento', 240);
  await page.wait(300);
  const coarseFg = await page.evaluate(`(() => {
    const fg = document.querySelector('[data-feature-grid]');
    return {
      owner: fg.className,
      loop: fg.querySelector('.bento').classList.contains('ember-loop-on'),
      active: fg.querySelectorAll('.ember-active').length,
      running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length,
      anyPlaying: [...fg.querySelectorAll('.card-grid-tile')].filter((t) => getComputedStyle(t, '::before').animationPlayState === 'running').length,
      gridOpacity: getComputedStyle(fg.querySelector('.card-grid')).opacity,
    };
  })()`);
  await page.wait(4500);
  const coarseStill = await page.evaluate(`({ active: document.querySelectorAll('.ember-active').length, running: [...document.getAnimations()].filter((a) => a.animationName === 'ember-grid-tile' && a.playState === 'running').length })`);
  results.details.coarse = { coarseShift, coarseFg, coarseStill };
  check(
    'coarse_desktop_static_both_groups_no_tiles_no_timers_advance',
    !coarseShift.fine &&
      !coarseShift.loop &&
      coarseShift.active === 0 &&
      coarseShift.running === 0 &&
      coarseShift.anyPlaying === 0 &&
      coarseShift.gridOpacity === '0' &&
      !coarseFg.loop &&
      coarseFg.active === 0 &&
      coarseFg.running === 0 &&
      coarseFg.anyPlaying === 0 &&
      coarseFg.gridOpacity === '0' &&
      coarseStill.active === 0 &&
      coarseStill.running === 0,
    { coarseShift, coarseFg, coarseStill },
  );
  await page.close();
  await closeChrome();
}

await runFineTests();
await runCoarseTests();

results.passed = results.checks.filter((c) => c.pass).length;
results.failed = results.checks.filter((c) => !c.pass).length;
results.pass = results.failed === 0;
writeFileSync(`${OUT}/cp03-browser-results.json`, JSON.stringify(results, null, 2));
console.log(`\nCP03 browser: ${results.passed}/${results.checks.length} passed`);
process.exit(results.pass ? 0 : 1);
