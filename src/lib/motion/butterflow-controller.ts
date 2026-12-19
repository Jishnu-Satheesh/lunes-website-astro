/**
 * Butterflow rail controller for the Feature Carousel (Concept 03).
 *
 * Owns one measured, scroll-linked native horizontal rail:
 *   - cached layout/anchor geometry (no per-frame rect reads on the hot path);
 *   - sticky stage + measured scroll track (with a non-pinned short-viewport
 *     fallback and manual native browsing when motion is off/reduced);
 *   - the single grid of card destinations `cardTarget(i) = railMax*i/(n-1)`;
 *   - closed-form critically damped spring (omega 15, settle < 0.35 px and
 *     |v| < 3 px/s, geometry writes only beyond 0.02 px, bounded dt);
 *   - native horizontal rail input, top-right chevrons, keyboard Arrow/Home/End
 *     scoped to the carousel region, and disabled endpoint state;
 *   - one requestAnimationFrame scheduler shared by the rail spring and the
 *     adjacent card-hopper timeline (implemented by feature-carousel.ts).
 *
 * It never captures wheel/touch scrolling, never locks page scroll, never
 * stacks CSS smooth-scroll/transition motion, and stops scheduling at rest,
 * offscreen, paused, or when the document is hidden.
 */

import type { GalleryGeometry } from '../mascot/gallery-adapter';

export interface ButterflowHopState {
  cardIndex: number;
  active: boolean;
  /** True only when the hero/gallery journey phase permits adjacent card hops. */
  canHop: boolean;
  visual: {
    active: boolean;
    position: number;
    lift: number;
    tilt: number;
    from: number;
    to: number;
    progress: number;
  };
}

export interface ButterflowOptions {
  gallery: HTMLElement;
  track: HTMLElement;
  stage: HTMLElement;
  rail: HTMLElement;
  cards: HTMLElement[];
  anchor: HTMLElement;
  prevButton: HTMLButtonElement;
  nextButton: HTMLButtonElement;
  isLinked(): boolean;
  frozen(): boolean;
  /** Advance/finish/start the adjacent card-hopper timeline for this frame. */
  prepareStep(now: number, requestedIndex: number): void;
  getHopState(now: number): ButterflowHopState;
  /** Reset the hopper + card index to the nearest card (config/mode/offscreen). */
  resetHops(nearestIndex: number): void;
  /** Rail geometry/state changed; hosts refresh adapter snapshot + journey. */
  onChange(geometry: GalleryGeometry | null): void;
}

export interface ButterflowController {
  getGeometry(): GalleryGeometry | null;
  getRailState(): {
    linked: boolean;
    pinned: boolean;
    railMax: number;
    railVisual: number;
    railTarget: number;
    requestedIndex: number;
    startY: number;
    endY: number;
  };
  getCardAnchorDocLeft(index: number, visibleWidth: number): number;
  getStageDocTop(scrollY: number): number;
  refreshGeometry(): void;
  schedule(): void;
  go(delta: number): void;
  goTo(x: number): void;
  dispose(): void;
}

const MASCOT_HEIGHT_RATIO = 0.9782126885656006;
const SPRING_OMEGA = 15;
const SPRING_SETTLE_DISTANCE = 0.35;
const SPRING_SETTLE_VELOCITY = 3;
const WRITE_EPSILON = 0.02;
const MAX_DT = 0.05;
const MIN_DT = 0.001;
const CARD_GAP_FALLBACK = 18;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function roundPx(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function createButterflowController(
  options: ButterflowOptions,
): ButterflowController {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      getGeometry: () => null,
      getRailState: () => ({
        linked: false,
        pinned: false,
        railMax: 0,
        railVisual: 0,
        railTarget: 0,
        requestedIndex: 0,
        startY: 0,
        endY: 1,
      }),
      getCardAnchorDocLeft: () => 0,
      getStageDocTop: () => 0,
      refreshGeometry() {},
      schedule() {},
      go() {},
      goTo() {},
      dispose() {},
    };
  }

  const {
    gallery,
    track,
    stage,
    rail,
    cards,
    anchor,
    prevButton,
    nextButton,
    isLinked,
    prepareStep,
    getHopState,
    resetHops,
    onChange,
  } = options;

  const cardCount = cards.length;
  const headerSlot = document.querySelector<HTMLElement>('.site-header-slot');
  let disposed = false;
  let configured = false;
  let geometry: GalleryGeometry | null = null;

  let linked = false;
  let pinned = false;
  let railMax = 0;
  let startY = 0;
  let endY = 1;
  let railTarget = 0;
  let railVisual = 0;
  let railVelocity = 0;
  let previousTime = 0;
  let lastY = 0;
  let requestedIndex = 0;
  let ownX: number | null = null;
  let nativeInput = false;
  let manual: { p: number; x: number } | null = null;
  let rafId = 0;
  let lastAnchorLeft = '';
  let lastPrevDisabled: boolean | null = null;
  let lastNextDisabled: boolean | null = null;

  const bounded = (value: number): number => clamp(value, 0, railMax);

  const nearestCard = (x: number): number => {
    if (!(railMax > 1) || cardCount <= 1) return 0;
    return clamp(
      Math.round((x / railMax) * (cardCount - 1)),
      0,
      cardCount - 1,
    );
  };

  const cardTarget = (index: number): number =>
    (railMax * index) / Math.max(1, cardCount - 1);

  const currentProgress = (): number =>
    clamp01((window.scrollY - startY) / Math.max(1, endY - startY));

  const targetAt = (progress: number): number => {
    if (!manual) return progress * railMax;
    const a = manual;
    if (progress < a.p && a.p > 0) {
      return (a.x * progress) / a.p;
    }
    if (progress > a.p && a.p < 1) {
      return a.x + ((railMax - a.x) * (progress - a.p)) / (1 - a.p);
    }
    return a.x;
  };

  const writeRail = (x: number): void => {
    const target = bounded(x);
    ownX = target;
    rail.scrollLeft = target;
    railVisual = target;
  };

  const getCardAnchorDocLeft = (index: number, visibleWidth: number): number => {
    const g = geometry;
    if (!g) return 0;
    return (
      g.card0DocLeftBase -
      railVisual +
      index * g.cardStep +
      g.cardWidth / 2 -
      visibleWidth / 2 -
      (g.mobile ? 12 : 0)
    );
  };

  const getStageDocTop = (scrollY: number): number => {
    const g = geometry;
    if (!g) return 0;
    if (!g.pinned) return g.stageStaticDocTop;
    const maxTop = g.trackDocTop + g.railMax; // track bottom - stage height
    const stickyTop = scrollY + g.top;
    return Math.min(maxTop, Math.max(g.stageStaticDocTop, stickyTop));
  };

  const isStageInView = (scrollY: number): boolean => {
    const g = geometry;
    if (!g) return false;
    const stageViewportTop = getStageDocTop(scrollY) - scrollY;
    const stageViewportBottom = stageViewportTop + g.stageHeight;
    return (
      stageViewportBottom > g.headerHeight && stageViewportTop < g.vh
    );
  };

  const syncRail = (): void => {
    const g = geometry;
    if (!linked || anchor.dataset.galleryMascotState === 'fallback') {
      if (!linked) railVisual = rail.scrollLeft;
      if (g) {
        const index = nearestCard(railVisual);
        const left = roundPx(
          getCardAnchorDocLeft(index, g.mascotWidth) - g.stageDocLeft,
        );
        const value = `${left}px`;
        if (lastAnchorLeft !== value) {
          lastAnchorLeft = value;
          anchor.style.left = value;
        }
      }
    } else if (lastAnchorLeft !== '') {
      lastAnchorLeft = '';
      anchor.style.removeProperty('left');
    }

    const max = g ? g.railMax : Math.max(0, rail.scrollWidth - rail.clientWidth);
    const scrollLeft = rail.scrollLeft;
    const prevDisabled =
      max <= 1 || (linked ? requestedIndex === 0 : scrollLeft <= 1);
    const nextDisabled =
      max <= 1 ||
      (linked ? requestedIndex === cardCount - 1 : scrollLeft >= max - 1);
    if (lastPrevDisabled !== prevDisabled) {
      lastPrevDisabled = prevDisabled;
      prevButton.disabled = prevDisabled;
    }
    if (lastNextDisabled !== nextDisabled) {
      lastNextDisabled = nextDisabled;
      nextButton.disabled = nextDisabled;
    }
  };

  const notify = (): void => {
    if (!disposed) onChange(geometry);
  };

  const cancelRaf = (): void => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const configure = (): void => {
    if (disposed) return;
    const oldLinked = linked;
    const oldPinned = pinned;
    const oldStart = startY;
    const oldEnd = endY;
    const oldProgress = clamp01(
      (window.scrollY - oldStart) / Math.max(1, oldEnd - oldStart),
    );
    const oldX = rail.scrollLeft;
    const destination = railMax > 0 ? railTarget / railMax : 0;

    linked = isLinked();
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const dpr = window.devicePixelRatio || 1;
    const small = vw <= 1000;
    const mobile = vw <= 640;

    const headerRect = headerSlot?.getBoundingClientRect();
    const headerHeight = headerRect && headerRect.height > 0 ? headerRect.height : small ? 64 : 80;
    const anchorRect = anchor.getBoundingClientRect();
    const galleryStyle = getComputedStyle(gallery);
    const cssMascot = parseFloat(galleryStyle.getPropertyValue('--gallery-mascot'));
    const mascotWidth =
      anchorRect.width > 0
        ? anchorRect.width
        : Number.isFinite(cssMascot) && cssMascot > 0
          ? cssMascot
          : mobile
            ? 80
            : 110;
    const mascotHeight =
      anchorRect.height > 0
        ? anchorRect.height
        : mascotWidth * MASCOT_HEIGHT_RATIO;
    const top = Math.ceil(headerHeight + Math.max(62, mascotWidth) + 38);
    const stageHeight = stage.offsetHeight;
    const newRailMax = Math.max(0, rail.scrollWidth - rail.clientWidth);
    const newPinned = linked && newRailMax > 1 && top + stageHeight + 20 <= vh;

    gallery.classList.toggle('is-linked', linked);
    gallery.classList.toggle('is-pinned', newPinned);
    gallery.style.setProperty('--stage-top', `${top}px`);
    gallery.style.setProperty('--track-height', `${stageHeight + newRailMax}px`);

    const trackRect = track.getBoundingClientRect();
    const trackDocTop = trackRect.top + scrollY;
    const trackHeight = stageHeight + newRailMax;
    // Sticky offsetTop includes the current displacement, even during resize.
    const stageStaticDocTop = trackDocTop;
    const stageRect = stage.getBoundingClientRect();
    const stageDocLeft = stageRect.left + scrollX;
    const railRect = rail.getBoundingClientRect();
    const railDocLeft = railRect.left + scrollX;
    const railClientWidth = rail.clientWidth;

    const card0Rect = cards[0]?.getBoundingClientRect();
    const card1Rect = cards[1]?.getBoundingClientRect();
    const cardWidth = card0Rect?.width ?? 0;
    const cardHeight = card0Rect?.height ?? 0;
    const railStyle = getComputedStyle(rail);
    const cssGap = parseFloat(railStyle.columnGap || railStyle.gap || '');
    const gap =
      cardCount > 1 && card0Rect && card1Rect
        ? Math.max(0, card1Rect.left - card0Rect.left - cardWidth)
        : Number.isFinite(cssGap)
          ? cssGap
          : CARD_GAP_FALLBACK;
    const cardStep =
      cardCount > 1 && card0Rect && card1Rect
        ? card1Rect.left - card0Rect.left
        : cardWidth + gap;
    const card0DocLeftBase =
      (card0Rect?.left ?? stageDocLeft) + scrollX + rail.scrollLeft;
    const cardTopOffset = card0Rect ? card0Rect.top - stageRect.top : 0;

    const newStartY = newPinned
      ? trackDocTop - top
      : trackDocTop - vh * 0.82;
    let newEndY = newPinned
      ? newStartY + newRailMax
      : trackDocTop - Math.max(headerHeight + 24, vh * 0.14);
    newEndY = Math.min(newEndY, document.documentElement.scrollHeight - vh);
    newEndY = Math.max(newStartY + 1, newEndY);

    railMax = newRailMax;
    pinned = newPinned;
    startY = newStartY;
    endY = newEndY;

    geometry = {
      vw,
      vh,
      dpr,
      small,
      mobile,
      linked,
      pinned,
      headerHeight,
      top,
      stageHeight,
      trackHeight,
      railMax,
      startY,
      endY,
      trackDocTop,
      stageStaticDocTop,
      stageDocLeft,
      railDocLeft,
      railClientWidth,
      card0DocLeftBase,
      card0DocTopBase: stageStaticDocTop,
      cardStep,
      cardWidth,
      cardHeight,
      cardTopOffset,
      mascotWidth,
      mascotHeight,
      gap,
    };

    const preserve = configured && (manual !== null || !oldLinked || oldPinned !== pinned);
    configured = true;
    lastY = window.scrollY;
    railVelocity = 0;
    previousTime = 0;
    // A pending scroll event from the last spring write can arrive after
    // layout clamps scrollLeft. It is not a new manual destination.
    ownX = rail.scrollLeft;
    manual = null;
    railVisual = bounded(rail.scrollLeft);
    railTarget = linked ? currentProgress() * railMax : railVisual;

    if (
      linked &&
      preserve && isStageInView(lastY) &&
      (oldX > 0 || oldProgress > 0 || destination > 0)
    ) {
      manual = {
        p: currentProgress(),
        x: bounded(destination * railMax),
      };
      railTarget = manual.x;
    }

    const nearest = nearestCard(railVisual);
    requestedIndex = nearestCard(railTarget);
    if (!linked || !oldLinked || !isStageInView(lastY)) resetHops(nearest);
    syncRail();
    notify();

    if (linked) schedule();
    else cancelRaf();
  };

  const updateRail = (now: number): boolean => {
    if (!linked || disposed) {
      previousTime = 0;
      return false;
    }
    const dt = previousTime
      ? Math.min(MAX_DT, Math.max(MIN_DT, (now - previousTime) / 1000))
      : 1 / 60;
    previousTime = now;

    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const y = scrollY;
    const progress = currentProgress();
    if (y !== lastY) {
      nativeInput = false;
      if (y < startY || y > endY) manual = null;
      railTarget = targetAt(progress);
      lastY = y;
    }
    railTarget = bounded(railTarget);
    requestedIndex = nearestCard(railTarget);

    const g = geometry;
    if (!g) return false;

    if (!isStageInView(scrollY)) {
      writeRail(railTarget);
      railVelocity = 0;
      resetHops(requestedIndex);
      syncRail();
      notify();
      return false;
    }

    prepareStep(now, requestedIndex);
    let wanted = railTarget;
    const hopState = getHopState(now);
    if (!nativeInput && (hopState.canHop || gallery.dataset.galleryJourneyPhase === 'gallery-arrival')) {
      const w = g.mascotWidth;
      const smallOffset = g.mobile ? 12 : 0;
      const center =
        g.card0DocLeftBase -
        g.railDocLeft +
        hopState.visual.position * g.cardStep +
        g.cardWidth / 2 -
        smallOffset;
      const leftBound = w / 2 + 12;
      const rightBound = Math.max(
        leftBound + 10,
        g.railClientWidth - w / 2 - 16,
      );
      wanted = Math.max(
        center - rightBound,
        Math.min(center - leftBound, wanted),
      );
      wanted = bounded(wanted);
    }

    const dx = railVisual - wanted;
    const k = railVelocity + SPRING_OMEGA * dx;
    const decay = Math.exp(-SPRING_OMEGA * dt);
    let x = wanted + (dx + k * dt) * decay;
    railVelocity = (railVelocity - SPRING_OMEGA * k * dt) * decay;
    if (
      Math.abs(x - wanted) < SPRING_SETTLE_DISTANCE &&
      Math.abs(railVelocity) < SPRING_SETTLE_VELOCITY
    ) {
      x = wanted;
      railVelocity = 0;
    }
    if (Math.abs(x - railVisual) > WRITE_EPSILON) {
      writeRail(x);
    }

    syncRail();
    notify();

    const latestHop = getHopState(now);
    return (
      latestHop.active ||
      latestHop.visual.active ||
      (latestHop.canHop && latestHop.cardIndex !== requestedIndex) ||
      Math.abs(railVisual - wanted) > SPRING_SETTLE_DISTANCE ||
      Math.abs(railVelocity) > SPRING_SETTLE_VELOCITY
    );
  };

  const frame = (now: number): void => {
    rafId = 0;
    if (disposed || options.frozen()) {
      previousTime = 0;
      return;
    }
    if (linked !== isLinked()) {
      configure();
      return;
    }
    if (!linked) {
      previousTime = 0;
      return;
    }
    const busy = updateRail(now);
    if (busy && linked && !disposed) schedule();
    else previousTime = 0;
  };

  function schedule(): void {
    if (disposed || rafId || !linked || options.frozen()) return;
    rafId = requestAnimationFrame(frame);
  }

  const goTo = (x: number): void => {
    if (disposed) return;
    nativeInput = false;
    if (linked !== isLinked()) configure();
    const target = bounded(x);
    if (linked && !options.frozen()) {
      manual = { p: currentProgress(), x: target };
      railTarget = target;
      requestedIndex = nearestCard(target);
      syncRail();
      notify();
      schedule();
      return;
    }
    ownX = null;
    try {
      rail.scrollTo({ left: target, behavior: 'instant' as ScrollBehavior });
    } catch {
      rail.scrollLeft = target;
    }
    railVisual = bounded(rail.scrollLeft);
    requestedIndex = nearestCard(railVisual);
    manual = { p: currentProgress(), x: railVisual };
    railTarget = railVisual;
    railVelocity = 0;
    resetHops(requestedIndex);
    syncRail();
    notify();
  };

  const go = (delta: number): void => {
    if (disposed) return;
    if (linked !== isLinked()) configure();
    const next = clamp(requestedIndex + delta, 0, cardCount - 1);
    goTo(cardTarget(next));
  };

  const refreshGeometry = (): void => {
    if (disposed) return;
    configure();
  };

  const onWindowScroll = (): void => {
    if (disposed) return;
    if (linked !== isLinked()) {
      configure();
      return;
    }
    if (linked) schedule();
  };

  const onRailScroll = (): void => {
    if (disposed) return;
    const actual = rail.scrollLeft;
    if (ownX !== null && Math.abs(actual - ownX) <= 1.5) return;
    nativeInput = true;
    ownX = null;
    railVisual = actual;
    railVelocity = 0;
    railTarget = actual;
    manual = { p: currentProgress(), x: actual };
    requestedIndex = nearestCard(actual);
    if (!linked || options.frozen()) resetHops(requestedIndex);
    syncRail();
    notify();
    schedule();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (disposed || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof Node && !gallery.contains(target)) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      go(event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      goTo(event.key === 'Home' ? 0 : railMax);
    }
  };

  const onPrevClick = (): void => go(-1);
  const onNextClick = (): void => go(1);

  window.addEventListener('scroll', onWindowScroll, { passive: true });
  rail.addEventListener('scroll', onRailScroll, { passive: true });
  gallery.addEventListener('keydown', onKeyDown);
  prevButton.addEventListener('click', onPrevClick);
  nextButton.addEventListener('click', onNextClick);

  configure();

  return {
    getGeometry: () => geometry,
    getRailState: () => ({
      linked,
      pinned,
      railMax,
      railVisual,
      railTarget,
      requestedIndex,
      startY,
      endY,
    }),
    getCardAnchorDocLeft,
    getStageDocTop,
    refreshGeometry,
    schedule,
    go,
    goTo,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      cancelRaf();
      window.removeEventListener('scroll', onWindowScroll);
      rail.removeEventListener('scroll', onRailScroll);
      gallery.removeEventListener('keydown', onKeyDown);
      prevButton.removeEventListener('click', onPrevClick);
      nextButton.removeEventListener('click', onNextClick);
    },
  };
}
