// Real-time two-complete-loop evidence for both opted-in Ember Grid groups.
// Records active index sequence, dwell/fade timing, running tile counts and
// wraparound on the actual production page with no pointer hover.
import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage } from '../task-010/lib/cdp.mjs';

const URL = process.env.URL || 'http://127.0.0.1:4321/';
const OUT = 'docs/evidence/task-013';
const FINE_ARGS = [
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];

const results = { generatedAt: new Date().toISOString(), checks: [], details: {} };
const check = (name, pass, detail) => {
  results.checks.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ' ' + JSON.stringify(detail).slice(0, 2000)}`);
};
const approx = (v, target, tol) => Math.abs(v - target) <= tol;

async function waitFor(page, expression, timeout) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(expression)) return true;
    await page.wait(100);
  }
  return false;
}

function installLoopWatcher() {
  window.__loopState = null;
  window.__loopWatch = (sectionSelector, cardSelector) => {
    const root = document.querySelector(sectionSelector);
    const cards = [...root.querySelectorAll(cardSelector)];
    const group = root.querySelector('[data-ember-group]');
    const events = [];
    let activeCountMax = 0;
    let runningMax = 0;
    let overlapEvents = 0;
    const snapshot = (reason) => {
      const active = [];
      let running = 0;
      cards.forEach((card, index) => {
        if (card.classList.contains('ember-active')) active.push(index);
        running += [...card.querySelectorAll('.card-grid-tile')].filter(
          (tile) => getComputedStyle(tile, '::before').animationPlayState === 'running',
        ).length;
      });
      activeCountMax = Math.max(activeCountMax, active.length);
      runningMax = Math.max(runningMax, running);
      if (active.length > 1) overlapEvents += 1;
      events.push({
        t: performance.now(),
        reason,
        active,
        running,
        loop: group.classList.contains('ember-loop-on'),
        opacities: cards.map((c) => parseFloat(getComputedStyle(c.querySelector('.card-grid')).opacity)),
      });
    };
    const observer = new MutationObserver(() => snapshot('class'));
    cards.forEach((card) => observer.observe(card, { attributes: true, attributeFilter: ['class'] }));
    observer.observe(group, { attributes: true, attributeFilter: ['class'] });
    const interval = setInterval(() => snapshot('sample'), 50);
    snapshot('init');
    window.__loopState = {
      events,
      activeCountMax,
      runningMax,
      overlapEvents,
      cards: cards.length,
    };
    window.__loopStop = () => {
      observer.disconnect();
      clearInterval(interval);
      snapshot('end');
      return {
        events,
        activeCountMax,
        runningMax,
        overlapEvents,
        cards: cards.length,
      };
    };
  };
}

function analyzeLoop(state, expectedSequence, cycleMs, cardCount) {
  const events = state.events;
  const activations = [];
  let lastActive = null;
  for (const event of events) {
    if (event.active.length === 1) {
      const idx = event.active[0];
      if (lastActive !== idx) {
        activations.push({ idx, t: event.t, running: event.running });
        lastActive = idx;
      }
    } else if (event.active.length === 0) {
      lastActive = null;
    }
  }
  const fades = [];
  for (const activation of activations) {
    const fadeStart = events.find(
      (e) => e.t > activation.t && e.active.length === 0 && e.loop === true,
    );
    if (fadeStart) {
      const nextActivation = activations.find((a) => a.t > fadeStart.t);
      fades.push({
        card: activation.idx,
        dwell: fadeStart.t - activation.t,
        fade: nextActivation ? nextActivation.t - fadeStart.t : null,
        runningAtFadeStart: fadeStart.running,
        previousOpacityAtNext: nextActivation
          ? events.find((e) => e.t === nextActivation.t)?.opacities[activation.idx]
          : null,
      });
    }
  }
  const cycle = activations.length > cardCount ? activations[cardCount].t - activations[0].t : NaN;
  return {
    activations: activations.map((a) => ({ idx: a.idx, t: Math.round(a.t), running: a.running })),
    sequence: activations.map((a) => a.idx),
    fades: fades.map((f) => ({
      card: f.card,
      dwell: Math.round(f.dwell),
      fade: f.fade === null ? null : Math.round(f.fade),
      runningAtFadeStart: f.runningAtFadeStart,
      previousOpacityAtNext: f.previousOpacityAtNext,
    })),
    cycleMs: Math.round(cycle),
    expectedCycleMs: cycleMs,
    activeCountMax: state.activeCountMax,
    runningMax: state.runningMax,
    overlapEvents: state.overlapEvents,
    expectedSequence,
  };
}

await launchChrome(FINE_ARGS);
const page = await newPage();
await page.enableDomains();
await page.setViewport(1440, 900, { dpr: 1 });
await page.navigate(URL, 800);
await page.evaluate(`(() => {
  document.documentElement.dataset.theme = 'light';
  delete document.documentElement.dataset.motion;
  delete document.documentElement.dataset.motionPaused;
  window.scrollTo(0, 0);
})()`);
await page.evaluate(`(${installLoopWatcher.toString()})()`);

// ---------------- Shift: two complete loops + wrap ----------------
await page.evaluate(`window.__loopWatch('[data-shift]', '[data-shift-card]')`);
await page.evaluate(`(() => {
  const el = document.querySelector('[data-shift] .shift-cards');
  window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 320);
})()`);
await waitFor(page, `document.querySelector('.shift-cards').classList.contains('ember-loop-on')`, 4000);
// Wait until third cycle card 0 active: activations 0,1,2,3,0,1,2,3,0
const shiftEnough = await waitFor(
  page,
  `(() => {
    const s = window.__loopState;
    let count = 0; let last = null;
    for (const e of s.events) {
      if (e.active.length === 1) {
        if (last !== e.active[0]) { count += 1; last = e.active[0]; }
      } else if (e.active.length === 0) last = null;
    }
    return count >= 9;
  })()`,
  38000,
);
const shiftRaw = await page.evaluate(`window.__loopStop()`);
const shiftAnalysis = analyzeLoop(shiftRaw, [0, 1, 2, 3, 0, 1, 2, 3, 0], 16080, 4);
results.details.shift = shiftAnalysis;
check(
  'shift_two_loops_order_wrap',
  shiftEnough &&
    JSON.stringify(shiftAnalysis.sequence.slice(0, 9)) === JSON.stringify([0, 1, 2, 3, 0, 1, 2, 3, 0]),
  shiftAnalysis,
);
check(
  'shift_two_loops_cycle_16080ms',
  approx(shiftAnalysis.cycleMs, 16080, 600),
  { cycleMs: shiftAnalysis.cycleMs },
);
check(
  'shift_two_loops_max_one_active_16_tiles_no_overlap',
  shiftAnalysis.activeCountMax === 1 &&
    shiftAnalysis.runningMax === 16 &&
    shiftAnalysis.overlapEvents === 0,
  {
    activeCountMax: shiftAnalysis.activeCountMax,
    runningMax: shiftAnalysis.runningMax,
    overlapEvents: shiftAnalysis.overlapEvents,
  },
);
const shiftDwells = shiftAnalysis.fades.map((f) => f.dwell);
const shiftFades = shiftAnalysis.fades.filter((f) => f.fade !== null).map((f) => f.fade);
check(
  'shift_two_loops_dwell_3600_fade_420_nonoverlap',
  shiftDwells.length >= 7 &&
    shiftDwells.every((d) => approx(d, 3600, 300)) &&
    shiftFades.every((f) => approx(f, 420, 300)) &&
    shiftAnalysis.fades.every(
      (f) => f.runningAtFadeStart === 0 && (f.previousOpacityAtNext === null || f.previousOpacityAtNext <= 0.08),
    ),
  { dwells: shiftDwells, fades: shiftFades, fadesDetail: shiftAnalysis.fades },
);

// ---------------- Feature Grid: two complete loops + wrap ----------------
await page.evaluate(`window.__loopWatch('[data-feature-grid]', '.feature-card')`);
await page.evaluate(`(() => {
  const el = document.querySelector('[data-feature-grid] .bento');
  window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 260);
})()`);
await waitFor(page, `document.querySelector('[data-feature-grid] .bento').classList.contains('ember-loop-on')`, 4000);
// Wait until third cycle card 0 active: activations 0..4,0..4,0 = 11
const fgEnough = await waitFor(
  page,
  `(() => {
    const s = window.__loopState;
    let count = 0; let last = null;
    for (const e of s.events) {
      if (e.active.length === 1) {
        if (last !== e.active[0]) { count += 1; last = e.active[0]; }
      } else if (e.active.length === 0) last = null;
    }
    return count >= 11;
  })()`,
  46000,
);
const fgRaw = await page.evaluate(`window.__loopStop()`);
const fgAnalysis = analyzeLoop(fgRaw, [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0], 20100, 5);
results.details.featureGrid = fgAnalysis;
check(
  'feature_grid_two_loops_dom_order_wrap',
  fgEnough &&
    JSON.stringify(fgAnalysis.sequence.slice(0, 11)) === JSON.stringify([0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 0]),
  fgAnalysis,
);
check(
  'feature_grid_two_loops_cycle_20100ms',
  approx(fgAnalysis.cycleMs, 20100, 600),
  { cycleMs: fgAnalysis.cycleMs },
);
check(
  'feature_grid_two_loops_max_one_active_16_tiles_no_overlap',
  fgAnalysis.activeCountMax === 1 &&
    fgAnalysis.runningMax === 16 &&
    fgAnalysis.overlapEvents === 0,
  {
    activeCountMax: fgAnalysis.activeCountMax,
    runningMax: fgAnalysis.runningMax,
    overlapEvents: fgAnalysis.overlapEvents,
  },
);
const fgDwells = fgAnalysis.fades.map((f) => f.dwell);
const fgFades = fgAnalysis.fades.filter((f) => f.fade !== null).map((f) => f.fade);
check(
  'feature_grid_two_loops_dwell_3600_fade_420_nonoverlap',
  fgDwells.length >= 9 &&
    fgDwells.every((d) => approx(d, 3600, 300)) &&
    fgFades.every((f) => approx(f, 420, 300)) &&
    fgAnalysis.fades.every(
      (f) => f.runningAtFadeStart === 0 && (f.previousOpacityAtNext === null || f.previousOpacityAtNext <= 0.08),
    ),
  { dwells: fgDwells, fades: fgFades, fadesDetail: fgAnalysis.fades },
);

results.passed = results.checks.filter((c) => c.pass).length;
results.failed = results.checks.filter((c) => !c.pass).length;
results.pass = results.failed === 0;
writeFileSync(`${OUT}/cp03-loop-timing-results.json`, JSON.stringify(results, null, 2));
console.log(`\nCP03 loop timing: ${results.passed}/${results.checks.length} passed`);
await page.close();
await closeChrome();
process.exit(results.pass ? 0 : 1);
