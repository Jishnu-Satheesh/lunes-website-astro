// Controlled-timer unit tests for the shared Sequential Ember Grid controller.
// Uses a minimal fake DOM/timer harness so exact dwell/fade boundaries,
// retained-index re-entry, invalidation and lifecycle can be asserted without
// real-time jitter. Browser computed-style/integration evidence is separate.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import {
  EMBER_ACTIVE_CLASS,
  EMBER_DWELL_MS,
  EMBER_FADE_MS,
  EMBER_LOOP_CLASS,
  EMBER_TILE_STAGGER,
  initSequentialEmberGrid,
} from '../../../src/lib/motion/ember-grid.ts';

const results = { generatedAt: new Date().toISOString(), checks: [] };
const record = (name, pass, detail) => {
  results.checks.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ' ' + JSON.stringify(detail)}`);
  if (!pass) results.failed = (results.failed || 0) + 1;
};

async function flushMicrotasks() {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
}

class FakeClassList {
  constructor(element) {
    this.element = element;
    this.set = new Set();
  }
  add(...names) {
    let changed = false;
    for (const name of names) {
      if (!this.set.has(name)) {
        this.set.add(name);
        changed = true;
      }
    }
    if (changed) this.element.notifyClass();
  }
  remove(...names) {
    let changed = false;
    for (const name of names) {
      if (this.set.has(name)) {
        this.set.delete(name);
        changed = true;
      }
    }
    if (changed) this.element.notifyClass();
  }
  toggle(name, force) {
    const next = force === undefined ? !this.set.has(name) : !!force;
    if (next) this.add(name);
    else this.remove(name);
    return next;
  }
  contains(name) {
    return this.set.has(name);
  }
  toString() {
    return [...this.set].join(' ');
  }
}

class FakeElement {
  constructor({ rect } = {}) {
    this.classList = new FakeClassList(this);
    this.observers = new Set();
    this.rect = rect || {
      width: 100,
      height: 100,
      top: 10,
      bottom: 110,
      left: 10,
      right: 110,
    };
  }
  notifyClass() {
    for (const observer of [...this.observers]) {
      observer.queue([{ target: this, attributeName: 'class' }]);
    }
  }
  getBoundingClientRect() {
    return this.rect;
  }
  setRect(rect) {
    this.rect = rect;
  }
}

class FakeRoot extends FakeElement {
  constructor() {
    super();
    this.dataset = {};
  }
  notifyAttr(name) {
    for (const observer of [...this.observers]) {
      observer.queue([{ target: this, attributeName: name }]);
    }
  }
}

class FakeMutationObserver {
  constructor(callback) {
    this.callback = callback;
    this.targets = new Set();
    this.pending = [];
    this.scheduled = false;
  }
  observe(target) {
    this.targets.add(target);
    target.observers.add(this);
  }
  disconnect() {
    for (const target of this.targets) target.observers.delete(this);
    this.targets.clear();
    this.pending = [];
  }
  queue(records) {
    this.pending.push(...records);
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      const recordsNow = this.pending;
      this.pending = [];
      if (this.targets.size > 0) this.callback(recordsNow, this);
    });
  }
}

class FakeClock {
  constructor() {
    this.now = 0;
    this.nextId = 1;
    this.timers = new Map();
    this.fired = [];
  }
  setTimeout(fn, ms) {
    const id = this.nextId++;
    const delay = Number.isFinite(ms) ? Math.max(0, ms) : 0;
    this.timers.set(id, { id, time: this.now + delay, delay, fn });
    return id;
  }
  clearTimeout(id) {
    this.timers.delete(id);
  }
  pendingCount() {
    return this.timers.size;
  }
  advance(ms) {
    const target = this.now + ms;
    for (;;) {
      let next = null;
      for (const timer of this.timers.values()) {
        if (timer.time <= target && (!next || timer.time < next.time || (timer.time === next.time && timer.id < next.id))) {
          next = timer;
        }
      }
      if (!next) break;
      this.timers.delete(next.id);
      this.now = next.time;
      this.fired.push({ id: next.id, time: next.time, delay: next.delay });
      next.fn();
    }
    this.now = target;
  }
}

class FakeMediaQuery {
  constructor(query, matches) {
    this.query = query;
    this.matches = matches;
    this.listeners = new Set();
  }
  addEventListener(type, listener) {
    if (type === 'change') this.listeners.add(listener);
  }
  removeEventListener(type, listener) {
    if (type === 'change') this.listeners.delete(listener);
  }
  set(value) {
    const next = !!value;
    if (this.matches === next) return;
    this.matches = next;
    for (const listener of [...this.listeners]) listener({ matches: next, media: this.query });
  }
}

class FakeIntersectionObserver {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.targets = new Map();
    this.disconnected = false;
    if (globalThis.__env) globalThis.__env.ios.push(this);
  }
  observe(target) {
    this.targets.set(target, false);
  }
  unobserve(target) {
    this.targets.delete(target);
  }
  disconnect() {
    this.disconnected = true;
    this.targets.clear();
  }
  trigger(target, isIntersecting) {
    if (!this.targets.has(target)) return;
    this.targets.set(target, isIntersecting);
    this.callback([{ target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }], this);
  }
}

function createEnv(options = {}) {
  const clock = new FakeClock();
  const root = new FakeRoot();
  const docListeners = new Map();
  let hidden = options.hidden === true;

  const fine = new FakeMediaQuery('(hover: hover) and (pointer: fine)', options.fine !== false);
  const reduced = new FakeMediaQuery('(prefers-reduced-motion: reduce)', options.reduced === true);

  const document = {
    documentElement: root,
    get hidden() {
      return hidden;
    },
    addEventListener(type, listener) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      docListeners.get(type)?.delete(listener);
    },
    listenerCount(type) {
      return docListeners.get(type)?.size || 0;
    },
  };

  const window = {
    innerWidth: 1440,
    innerHeight: 900,
    matchMedia(query) {
      if (query === '(hover: hover) and (pointer: fine)') return fine;
      if (query === '(prefers-reduced-motion: reduce)') return reduced;
      throw new Error(`Unexpected media query: ${query}`);
    },
    setTimeout: (fn, ms) => clock.setTimeout(fn, ms),
    clearTimeout: (id) => clock.clearTimeout(id),
    addEventListener() {},
    removeEventListener() {},
    IntersectionObserver: FakeIntersectionObserver,
  };

  const env = {
    clock,
    root,
    document,
    window,
    fine,
    reduced,
    ios: [],
    setMotion(value) {
      if (value === undefined || value === null) delete root.dataset.motion;
      else root.dataset.motion = value;
      root.notifyAttr('data-motion');
    },
    setPaused(value) {
      if (value) root.dataset.motionPaused = 'true';
      else delete root.dataset.motionPaused;
      root.notifyAttr('data-motion-paused');
    },
    setTheme(value) {
      root.dataset.theme = value;
    },
    setHidden(value) {
      hidden = !!value;
      for (const listener of [...(docListeners.get('visibilitychange') || [])]) listener();
    },
    triggerVisibility(target, isIntersecting) {
      for (const io of env.ios) io.trigger(target, isIntersecting);
    },
  };

  globalThis.__env = env;
  globalThis.window = window;
  globalThis.document = document;
  globalThis.MutationObserver = FakeMutationObserver;
  globalThis.IntersectionObserver = FakeIntersectionObserver;
  return env;
}

function makeGroup(cardCount, { visible = true, rect } = {}) {
  const owner = new FakeElement({ rect: { width: 1000, height: 500, top: 0, bottom: 500, left: 0, right: 1000 } });
  const group = new FakeElement({
    rect: rect || (visible
      ? { width: 1000, height: 300, top: 100, bottom: 400, left: 0, right: 1000 }
      : { width: 1000, height: 300, top: 1200, bottom: 1500, left: 0, right: 1000 }),
  });
  const cards = Array.from({ length: cardCount }, () => new FakeElement());
  return { owner, group, cards };
}

function activeIndexes(cards) {
  const indexes = [];
  cards.forEach((card, index) => {
    if (card.classList.contains(EMBER_ACTIVE_CLASS)) indexes.push(index);
  });
  return indexes;
}

function maxActiveDuring(env, cards, from, to, step = 10) {
  let max = activeIndexes(cards).length;
  const start = env.clock.now;
  const end = start + (to - from);
  let current = start;
  while (current < end) {
    const delta = Math.min(step, end - current);
    env.clock.advance(delta);
    current += delta;
    max = Math.max(max, activeIndexes(cards).length);
  }
  return max;
}

// ---------------------------------------------------------------------------
// 1. Constants and shared stagger data
// ---------------------------------------------------------------------------
record(
  'constants_dwell_fade_cycle',
  EMBER_DWELL_MS === 3600 &&
    EMBER_FADE_MS === 420 &&
    EMBER_DWELL_MS + EMBER_FADE_MS === 4020 &&
    5 * 4020 === 20100 &&
    4 * 4020 === 16080 &&
    EMBER_TILE_STAGGER.length === 16 &&
    EMBER_TILE_STAGGER[0][0] === '-0.9s' &&
    EMBER_TILE_STAGGER[0][1] === '0.18' &&
    EMBER_TILE_STAGGER[15][0] === '-1.65s' &&
    EMBER_TILE_STAGGER[15][1] === '0.06',
  { dwell: EMBER_DWELL_MS, fade: EMBER_FADE_MS, tiles: EMBER_TILE_STAGGER.length },
);

// ---------------------------------------------------------------------------
// 2. Fresh group, exact dwell/fade, full Feature Grid loop + wrap
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const { owner, group, cards } = makeGroup(5);
  const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
  await flushMicrotasks();

  const activations = [];
  const boundaries = [];
  activations.push({ t: env.clock.now, active: activeIndexes(cards) });
  record(
    'fresh_group_starts_card_0',
    owner.classList.contains('grid-motion') &&
      group.classList.contains(EMBER_LOOP_CLASS) &&
      JSON.stringify(activeIndexes(cards)) === '[0]' &&
      env.clock.pendingCount() === 1,
    { owner: owner.classList.toString(), group: group.classList.toString(), active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );

  // Dwell boundary exactly 3600ms: active removed immediately, fade pending.
  env.clock.advance(EMBER_DWELL_MS - 1);
  record('dwell_3599_still_active', JSON.stringify(activeIndexes(cards)) === '[0]', activeIndexes(cards));
  env.clock.advance(1);
  boundaries.push({ t: env.clock.now, active: activeIndexes(cards), pending: env.clock.pendingCount() });
  record(
    'dwell_3600_exit_fade_started',
    activeIndexes(cards).length === 0 &&
      group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );
  env.clock.advance(EMBER_FADE_MS - 1);
  record('fade_419_no_next_card', activeIndexes(cards).length === 0, activeIndexes(cards));
  env.clock.advance(1);
  activations.push({ t: env.clock.now, active: activeIndexes(cards) });
  record('fade_420_next_card_1', JSON.stringify(activeIndexes(cards)) === '[1]', activeIndexes(cards));

  // Advance through the rest of the 5-card loop and wrap to 0.
  const expected = [2, 3, 4, 0];
  for (const nextIndex of expected) {
    env.clock.advance(EMBER_DWELL_MS - 1);
    if (activeIndexes(cards).length !== 1) {
      record(`loop_before_${nextIndex}_unexpected_gap`, false, activeIndexes(cards));
    }
    env.clock.advance(1);
    if (activeIndexes(cards).length !== 0) {
      record(`loop_fade_start_${nextIndex}_unexpected_overlap`, false, activeIndexes(cards));
    }
    env.clock.advance(EMBER_FADE_MS - 1);
    if (activeIndexes(cards).length !== 0) {
      record(`loop_fade_419_${nextIndex}_unexpected_active`, false, activeIndexes(cards));
    }
    env.clock.advance(1);
    activations.push({ t: env.clock.now, active: activeIndexes(cards) });
    if (JSON.stringify(activeIndexes(cards)) !== JSON.stringify([nextIndex])) {
      record(`loop_activate_${nextIndex}`, false, activeIndexes(cards));
    }
  }
  const activationTimes = activations.map((entry) => entry.t);
  const expectedTimes = [0, 4020, 8040, 12060, 16080, 20100];
  record(
    'feature_grid_cycle_20100ms_dom_order_wrap',
    JSON.stringify(activationTimes) === JSON.stringify(expectedTimes) &&
      activations.every((entry) => entry.active.length === 1),
    { activations, expectedTimes },
  );
  record(
    'only_one_active_and_no_overlap_full_loop',
    activations.every((entry) => entry.active.length === 1) &&
      boundaries.every((entry) => entry.active.length === 0),
    { activations, boundaries },
  );

  // Delayed/burst check: advancing past several periods must not skip cards.
  env.clock.advance(20100 * 2 + 5000);
  record(
    'delayed_timers_do_not_burst',
    activeIndexes(cards).length === 1 && env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );

  controller.dispose();
  await flushMicrotasks();
}

// ---------------------------------------------------------------------------
// 3. Shift 4-card cycle
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const { owner, group, cards } = makeGroup(4);
  const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'motion-on' });
  await flushMicrotasks();
  const times = [0];
  for (let i = 0; i < 4; i += 1) {
    env.clock.advance(EMBER_DWELL_MS + EMBER_FADE_MS);
    times.push(env.clock.now);
  }
  record(
    'shift_cycle_16080ms_order_wrap',
    JSON.stringify(times) === JSON.stringify([0, 4020, 8040, 12060, 16080]) &&
      owner.classList.contains('motion-on') &&
      group.classList.contains(EMBER_LOOP_CLASS) &&
      JSON.stringify(activeIndexes(cards)) === '[0]',
    { times, active: activeIndexes(cards), owner: owner.classList.toString() },
  );
  controller.dispose();
  await flushMicrotasks();
}

// ---------------------------------------------------------------------------
// 4. Retained index on stop / offscreen re-entry, including suspension during fade
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const { owner, group, cards } = makeGroup(5);
  const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
  await flushMicrotasks();
  // Move to card 2 active at t=8040.
  env.clock.advance(8040);
  assert.deepEqual(activeIndexes(cards), [2]);
  env.clock.advance(1000); // 1000ms into card 2's dwell
  env.triggerVisibility(group, false);
  await flushMicrotasks();
  record(
    'offscreen_stop_clears_timer_and_classes',
    activeIndexes(cards).length === 0 &&
      !group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 0 &&
      owner.classList.contains('grid-motion'),
    { active: activeIndexes(cards), loop: group.classList.toString(), pending: env.clock.pendingCount(), owner: owner.classList.toString() },
  );
  env.clock.advance(30000);
  await flushMicrotasks();
  record('offscreen_no_advance_or_timer', activeIndexes(cards).length === 0 && env.clock.pendingCount() === 0, { pending: env.clock.pendingCount() });
  env.triggerVisibility(group, true);
  await flushMicrotasks();
  record(
    'reentry_restarts_retained_card_2',
    JSON.stringify(activeIndexes(cards)) === '[2]' &&
      group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );
  env.clock.advance(EMBER_DWELL_MS - 1);
  record('reentry_dwell_restarted_full', JSON.stringify(activeIndexes(cards)) === '[2]', activeIndexes(cards));
  env.clock.advance(1);
  record('reentry_dwell_end_fade', activeIndexes(cards).length === 0, activeIndexes(cards));

  // Suspend during fade: retained index must still be card 2, not card 3.
  env.clock.advance(100);
  env.triggerVisibility(group, false);
  await flushMicrotasks();
  record('fade_suspend_clears', activeIndexes(cards).length === 0 && env.clock.pendingCount() === 0, { pending: env.clock.pendingCount() });
  env.clock.advance(5000);
  env.triggerVisibility(group, true);
  await flushMicrotasks();
  record(
    'fade_suspend_reentry_restarts_retained_index_2',
    JSON.stringify(activeIndexes(cards)) === '[2]' && env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );
  env.clock.advance(EMBER_DWELL_MS + EMBER_FADE_MS);
  record('after_reentry_advances_to_3', JSON.stringify(activeIndexes(cards)) === '[3]', activeIndexes(cards));
  controller.dispose();
  await flushMicrotasks();
}

// ---------------------------------------------------------------------------
// 5. Owner motion class gate + no duplicate timers + theme isolation
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const { owner, group, cards } = makeGroup(5);
  const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
  await flushMicrotasks();
  env.clock.advance(4020);
  assert.deepEqual(activeIndexes(cards), [1]);
  env.clock.advance(500);
  const timerBefore = [...env.clock.timers.values()][0]?.id;
  controller.refresh();
  controller.refresh();
  await flushMicrotasks();
  record(
    'refresh_no_duplicate_timers',
    env.clock.pendingCount() === 1 && [...env.clock.timers.values()][0]?.id === timerBefore,
    { pending: env.clock.pendingCount(), before: timerBefore, after: [...env.clock.timers.values()][0]?.id },
  );

  // External removal of owner motion class must stop and be a real gate.
  owner.classList.remove('grid-motion');
  await flushMicrotasks();
  record(
    'owner_class_external_removal_stops',
    activeIndexes(cards).length === 0 &&
      !group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 0 &&
      !owner.classList.contains('grid-motion'),
    { active: activeIndexes(cards), loop: group.classList.toString(), pending: env.clock.pendingCount(), owner: owner.classList.toString() },
  );
  env.clock.advance(10000);
  await flushMicrotasks();
  record('owner_class_gate_no_advance', activeIndexes(cards).length === 0 && env.clock.pendingCount() === 0, { pending: env.clock.pendingCount() });
  owner.classList.add('grid-motion');
  await flushMicrotasks();
  record(
    'owner_class_restored_restarts_retained_index_1',
    JSON.stringify(activeIndexes(cards)) === '[1]' && env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );

  // Theme switch must not restart/duplicate timers or change index.
  const idBeforeTheme = [...env.clock.timers.values()][0]?.id;
  env.setTheme('dark');
  env.setTheme('light');
  await flushMicrotasks();
  record(
    'theme_switch_preserves_loop_timer_index',
    env.clock.pendingCount() === 1 &&
      [...env.clock.timers.values()][0]?.id === idBeforeTheme &&
      JSON.stringify(activeIndexes(cards)) === '[1]',
    { pending: env.clock.pendingCount(), idBeforeTheme, idAfter: [...env.clock.timers.values()][0]?.id, active: activeIndexes(cards) },
  );
  controller.dispose();
  await flushMicrotasks();
}

// ---------------------------------------------------------------------------
// 6. Motion modes, fine pointer, reduced, hidden document
// ---------------------------------------------------------------------------
{
  const scenarios = [
    { name: 'off', apply: (env) => env.setMotion('off'), ownerClassExpected: false },
    { name: 'quiet', apply: (env) => env.setMotion('quiet'), ownerClassExpected: false },
    { name: 'paused', apply: (env) => env.setPaused(true), ownerClassExpected: false },
    { name: 'reduced', apply: (env) => env.reduced.set(true), ownerClassExpected: false },
    { name: 'hidden', apply: (env) => env.setHidden(true), ownerClassExpected: false },
    { name: 'coarse', apply: (env) => env.fine.set(false), ownerClassExpected: true },
  ];
  for (const scenario of scenarios) {
    const env = createEnv();
    const { owner, group, cards } = makeGroup(5);
    const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
    await flushMicrotasks();
    env.clock.advance(8040 + 1000); // card 2 active
    assert.deepEqual(activeIndexes(cards), [2]);
    scenario.apply(env);
    await flushMicrotasks();
    const stopped =
      activeIndexes(cards).length === 0 &&
      !group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 0 &&
      owner.classList.contains('grid-motion') === scenario.ownerClassExpected;
    env.clock.advance(15000);
    await flushMicrotasks();
    const stayedIdle = activeIndexes(cards).length === 0 && env.clock.pendingCount() === 0;
    // Restore eligibility; retained index must restart card 2 dwell.
    if (scenario.name === 'off' || scenario.name === 'quiet') env.setMotion(undefined);
    if (scenario.name === 'paused') env.setPaused(false);
    if (scenario.name === 'reduced') env.reduced.set(false);
    if (scenario.name === 'hidden') env.setHidden(false);
    if (scenario.name === 'coarse') env.fine.set(true);
    await flushMicrotasks();
    const resumed =
      JSON.stringify(activeIndexes(cards)) === '[2]' &&
      group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 1;
    env.clock.advance(EMBER_DWELL_MS - 1);
    const fullDwell = JSON.stringify(activeIndexes(cards)) === '[2]';
    record(
      `mode_${scenario.name}_disable_and_resume_retained`,
      stopped && stayedIdle && resumed && fullDwell,
      { stopped, stayedIdle, resumed, fullDwell, active: activeIndexes(cards), pending: env.clock.pendingCount() },
    );
    controller.dispose();
    await flushMicrotasks();
  }
}

// ---------------------------------------------------------------------------
// 7. Reduced precedence over data-motion expressive + initial off/quiet/hidden
// ---------------------------------------------------------------------------
{
  const env = createEnv({ reduced: true });
  env.root.dataset.motion = 'expressive';
  const { owner, group, cards } = makeGroup(5);
  const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
  await flushMicrotasks();
  record(
    'reduced_precedence_initial_no_loop',
    activeIndexes(cards).length === 0 &&
      !group.classList.contains(EMBER_LOOP_CLASS) &&
      !owner.classList.contains('grid-motion') &&
      env.clock.pendingCount() === 0,
    { active: activeIndexes(cards), owner: owner.classList.toString(), pending: env.clock.pendingCount() },
  );
  env.reduced.set(false);
  await flushMicrotasks();
  record(
    'reduced_release_starts_fresh_card_0',
    JSON.stringify(activeIndexes(cards)) === '[0]' && env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );
  controller.dispose();
  await flushMicrotasks();

  for (const initial of [
    { name: 'off', setup: (e) => e.setMotion('off') },
    { name: 'quiet', setup: (e) => e.setMotion('quiet') },
    { name: 'paused', setup: (e) => e.setPaused(true) },
    { name: 'hidden', setup: (e) => e.setHidden(true) },
    { name: 'coarse', setup: (e) => e.fine.set(false) },
  ]) {
    const env2 = createEnv();
    initial.setup(env2);
    const g = makeGroup(5);
    const c2 = initSequentialEmberGrid({ owner: g.owner, group: g.group, cards: g.cards, motionClass: 'grid-motion' });
    await flushMicrotasks();
    record(
      `initial_${initial.name}_no_loop_no_timer`,
      activeIndexes(g.cards).length === 0 &&
        !g.group.classList.contains(EMBER_LOOP_CLASS) &&
        env2.clock.pendingCount() === 0,
      { active: activeIndexes(g.cards), pending: env2.clock.pendingCount(), owner: g.owner.classList.toString() },
    );
    c2.dispose();
    await flushMicrotasks();
  }
}

// ---------------------------------------------------------------------------
// 8. Dispose invalidation, remount fresh index, observers/listeners removed
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const { owner, group, cards } = makeGroup(5);
  const controller = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
  await flushMicrotasks();
  env.clock.advance(8040 + 500); // card 2 dwell
  const pendingTimers = [...env.clock.timers.values()].map((t) => ({ ...t }));
  controller.dispose();
  await flushMicrotasks();
  record(
    'dispose_clears_classes_timers_observers_listeners',
    activeIndexes(cards).length === 0 &&
      !group.classList.contains(EMBER_LOOP_CLASS) &&
      !owner.classList.contains('grid-motion') &&
      env.clock.pendingCount() === 0 &&
      env.ios.every((io) => io.disconnected) &&
      env.document.listenerCount('visibilitychange') === 0 &&
      env.fine.listeners.size === 0 &&
      env.reduced.listeners.size === 0,
    {
      active: activeIndexes(cards),
      group: group.classList.toString(),
      owner: owner.classList.toString(),
      pending: env.clock.pendingCount(),
      ios: env.ios.map((io) => io.disconnected),
      visListeners: env.document.listenerCount('visibilitychange'),
      fineListeners: env.fine.listeners.size,
      reducedListeners: env.reduced.listeners.size,
    },
  );

  // Manually invoke captured stale callback; disposed/epoch guard must ignore it.
  for (const stale of pendingTimers) stale.fn();
  await flushMicrotasks();
  env.triggerVisibility(group, false);
  env.triggerVisibility(group, true);
  env.setMotion('off');
  env.setMotion(undefined);
  await flushMicrotasks();
  record(
    'dispose_stale_callbacks_and_observers_ignored',
    activeIndexes(cards).length === 0 &&
      !group.classList.contains(EMBER_LOOP_CLASS) &&
      !owner.classList.contains('grid-motion') &&
      env.clock.pendingCount() === 0,
    { active: activeIndexes(cards), pending: env.clock.pendingCount(), owner: owner.classList.toString() },
  );

  // Remount fresh controller on same elements starts at card 0 with fresh timer.
  const remounted = initSequentialEmberGrid({ owner, group, cards, motionClass: 'grid-motion' });
  await flushMicrotasks();
  record(
    'remount_starts_fresh_card_0',
    JSON.stringify(activeIndexes(cards)) === '[0]' &&
      group.classList.contains(EMBER_LOOP_CLASS) &&
      owner.classList.contains('grid-motion') &&
      env.clock.pendingCount() === 1,
    { active: activeIndexes(cards), pending: env.clock.pendingCount() },
  );
  remounted.dispose();
  await flushMicrotasks();
}

// ---------------------------------------------------------------------------
// 9. Two independent groups keep isolated state and timers
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const a = makeGroup(5, { visible: true });
  const b = makeGroup(4, { visible: false });
  const ca = initSequentialEmberGrid({ owner: a.owner, group: a.group, cards: a.cards, motionClass: 'grid-motion' });
  const cb = initSequentialEmberGrid({ owner: b.owner, group: b.group, cards: b.cards, motionClass: 'motion-on' });
  await flushMicrotasks();
  record(
    'groups_isolated_initial',
    JSON.stringify(activeIndexes(a.cards)) === '[0]' &&
      activeIndexes(b.cards).length === 0 &&
      a.group.classList.contains(EMBER_LOOP_CLASS) &&
      !b.group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 1,
    {
      a: activeIndexes(a.cards),
      b: activeIndexes(b.cards),
      aLoop: a.group.classList.contains(EMBER_LOOP_CLASS),
      bLoop: b.group.classList.contains(EMBER_LOOP_CLASS),
      pending: env.clock.pendingCount(),
    },
  );
  env.clock.advance(8040); // group A card 2
  assert.deepEqual(activeIndexes(a.cards), [2]);
  env.triggerVisibility(a.group, false);
  env.triggerVisibility(b.group, true);
  await flushMicrotasks();
  record(
    'groups_isolated_switch_visibility',
    activeIndexes(a.cards).length === 0 &&
      JSON.stringify(activeIndexes(b.cards)) === '[0]' &&
      !a.group.classList.contains(EMBER_LOOP_CLASS) &&
      b.group.classList.contains(EMBER_LOOP_CLASS) &&
      env.clock.pendingCount() === 1,
    { a: activeIndexes(a.cards), b: activeIndexes(b.cards), pending: env.clock.pendingCount() },
  );
  env.clock.advance(4020);
  assert.deepEqual(activeIndexes(b.cards), [1]);
  env.triggerVisibility(b.group, false);
  env.triggerVisibility(a.group, true);
  await flushMicrotasks();
  record(
    'groups_isolated_retained_indexes',
    JSON.stringify(activeIndexes(a.cards)) === '[2]' &&
      activeIndexes(b.cards).length === 0 &&
      env.clock.pendingCount() === 1,
    { a: activeIndexes(a.cards), b: activeIndexes(b.cards), pending: env.clock.pendingCount() },
  );
  ca.dispose();
  cb.dispose();
  await flushMicrotasks();
}

// ---------------------------------------------------------------------------
// 10. Empty/invalid configuration returns safe no-op
// ---------------------------------------------------------------------------
{
  const env = createEnv();
  const { owner, group } = makeGroup(0);
  const controller = initSequentialEmberGrid({ owner, group, cards: [], motionClass: 'grid-motion' });
  controller.refresh();
  controller.dispose();
  await flushMicrotasks();
  record(
    'empty_cards_safe_noop',
    !owner.classList.contains('grid-motion') && !group.classList.contains(EMBER_LOOP_CLASS) && env.clock.pendingCount() === 0,
    { owner: owner.classList.toString(), pending: env.clock.pendingCount() },
  );
}

results.passed = results.checks.filter((c) => c.pass).length;
results.failed = results.checks.filter((c) => !c.pass).length;
results.pass = results.failed === 0;
writeFileSync(new URL('./cp03-controller-results.json', import.meta.url), JSON.stringify(results, null, 2));
console.log(`\nCP03 controller: ${results.passed}/${results.checks.length} passed`);
process.exit(results.pass ? 0 : 1);
