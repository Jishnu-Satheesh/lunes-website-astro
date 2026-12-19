/**
 * Page-level mascot journey controller: host bridge between the shared hero
 * MotionCoordinator and the single approved LUNES MascotRuntime.
 *
 * The runtime itself stays framework- and host-agnostic. This controller:
 *   - lazily imports the Three.js runtime only while live motion is eligible
 *     (never for off / reduced motion, hidden documents or offscreen hosts);
 *   - mounts exactly one runtime in the page-level journey layer and syncs the
 *     Hero and Learn anchor states (static fallback vs live/runtime fallback);
 *   - drives the scroll-based journey placement and geometric clipping from the
 *     hero product-preview upper edge, through the suspended hidden passage, to
 *     the Learn card edge, using a single scroll-scheduled update pass;
 *   - forwards host pointer state as mascot-normalised attention/proximity and
 *     maps journey phases to the runtime's approved expressions/gaze;
 *   - owns the single accessible hero hop control and deliberate activation;
 *   - triggers exactly one approved `A05_HOP_780` arrival hop after Learn
 *     eligibility (with a follow-up blink), suppressing quiet-mode hops;
 *   - maps a hero hop landing to one hero-local mascot disturbance (0.35);
 *   - mirrors pause, quiet mode, theme, visibility and teardown between both
 *     lifecycles, and cleans up timers/observers on dispose.
 */

import type { MotionCoordinator } from '../motion/motion-coordinator';
import type { MotionSnapshot } from '../motion/types';
import type { ExpressionName, MascotEvent, MascotRuntime } from './runtime/index';
import { getGalleryAdapter } from './gallery-adapter';

/** Approved framing: neutral silhouette width / orthographic view width. */
const NEUTRAL_VISIBLE_FRACTION = 1.99612 / 2.85;
/** Ground-contact row from the top of the square canvas (ortho camera top = 1.425). */
const GROUND_FRACTION_FROM_TOP = (1.425 - -0.9729424118995667) / 2.85;
const ATTENTION_LIMIT = 1.6;
const PROXIMITY_NEAR = 1.3;
const PROXIMITY_SPAN = 0.75;
const LANDING_DISTURBANCE_STRENGTH = 0.35;

const DEPARTURE_DURATION_MIN = 240;
const DEPARTURE_DURATION_MAX = 360;
const DEPARTURE_DURATION_FACTOR = 0.37;
const DEPARTURE_START_LEAD = 0.38;
const ARRIVAL_EDGE_LEAD = 0.95;
const ARRIVAL_SPAN_FACTOR = 0.36;
const ARRIVAL_TRIGGER_Q = 0.995;
const ARRIVAL_RESET_Q = 0.88;
const ARRIVAL_HOP_PHASE_MS = 900;
const OFFSCREEN_STAGE_X = -10000;

const DEPARTURE_EPSILON = 0.002;
const DEPARTURE_ANTICIPATION_RAW = 0.12;
const DEPARTURE_BOUNCE_RAW = 0.30;
const DEPARTURE_LEFT_RAW = 0.72;

type AnchorState = 'static' | 'loading' | 'live' | 'fallback' | 'runtime-fallback';
type StartPhase = 'idle' | 'importing' | 'mounting' | 'blocked';
type HopKind = 'hero' | 'arrival' | 'gallery' | 'card';
type JourneyPhase = 'hero' | 'departure' | 'hidden' | 'arrival' | 'arrival-hop' | 'learn'
  | 'learn-departure' | 'gallery-hidden' | 'gallery-reveal' | 'gallery-arrival' | 'gallery' | 'card-hop';
type JourneyZone = 'hero' | 'passage' | 'learn' | 'gallery';
type ClipSide = '' | 'top' | 'bottom' | 'none';

interface MascotGeometry {
  centerX: number;
  centerY: number;
  radius: number;
  groundX: number;
  groundY: number;
  visibleWidth: number;
  side: number;
}

interface JourneyLayout {
  vw: number;
  vh: number;
  heroDocLeft: number;
  heroDocTop: number;
  heroAnchorDocLeft: number;
  heroAnchorDocTop: number;
  heroWidth: number;
  heroHeight: number;
  side: number;
  stageTopOffset: number;
  previewDocTop: number;
  learnAnchorDocLeft: number;
  learnAnchorDocTop: number;
  learnCardDocTop: number;
  learnCardDocBottom: number;
  small: boolean;
  departureDuration: number;
  departureStart: number;
  arrivalEdgeDoc: number;
  arrivalSpan: number;
}

interface JourneyState {
  phase: JourneyPhase;
  zone: JourneyZone;
  raw: number;
  q: number;
  clipTop: number;
  clipBottom: number;
  clipSide: ClipSide;
  reveal: number;
  stageDocLeft: number;
  stageDocTop: number;
  side: number;
  visible: boolean;
}

export interface MascotJourneyController {
  dispose(): void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstepValue(value: number): number {
  const x = clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
}

function roundPx(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isLiveMotionMode(snapshot: Readonly<MotionSnapshot>): boolean {
  return snapshot.motionMode === 'expressive' || snapshot.motionMode === 'quiet';
}

function resolveAssetBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}mascot`;
}

export function createMascotJourneyController(
  coordinator: MotionCoordinator,
): MascotJourneyController {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { dispose() {} };
  }

  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const heroPreview = document.querySelector<HTMLElement>('[data-hero-preview]');
  const heroAnchor = document.querySelector<HTMLElement>('[data-hero-mascot]');
  const heroStage =
    heroAnchor?.querySelector<HTMLElement>('[data-hero-mascot-stage]') ?? null;
  const button =
    heroAnchor?.querySelector<HTMLButtonElement>('[data-hero-mascot-hop]') ?? null;
  const shift = document.querySelector<HTMLElement>('[data-shift]');
  const learnCard = document.querySelector<HTMLElement>('[data-learn-card]');
  const learnAnchor = document.querySelector<HTMLElement>('[data-shift-mascot]');
  const galleryHost = document.querySelector<HTMLElement>('[data-feature-carousel]');
  const galleryAnchor = document.querySelector<HTMLElement>('[data-gallery-anchor]');
  const journeyLayer = document.querySelector<HTMLElement>('[data-mascot-journey]');
  const journeyStage =
    journeyLayer?.querySelector<HTMLElement>('[data-mascot-journey-stage]') ?? null;
  const runtimeMount =
    journeyStage?.querySelector<HTMLElement>('[data-mascot-journey-runtime]') ?? null;

  if (
    !hero ||
    !heroPreview ||
    !heroAnchor ||
    !heroStage ||
    !button ||
    !shift ||
    !learnCard ||
    !learnAnchor ||
    !journeyLayer ||
    !journeyStage ||
    !runtimeMount
  ) {
    return { dispose() {} };
  }

  const smallQuery = window.matchMedia('(max-width: 1000px)');

  let disposed = false;
  let runtime: MascotRuntime | null = null;
  /** Runtime loaded and currently in live mode. */
  let runtimeReady = false;
  /** Host has activated the runtime as the visible mascot (hop/live ownership). */
  let liveReady = false;
  /** True once this runtime reached its first live frame; context loss can recover. */
  let runtimeWasLive = false;
  let phase: StartPhase = 'idle';
  let generation = 0;
  let auxiliaryActive = false;

  let geometry: MascotGeometry | null = null;
  let journeyLayout: JourneyLayout | null = null;
  let geometryDirty = true;
  let measuredHeroWidth = -1;
  let measuredHeroHeight = -1;
  let lastRuntimeVisibleWidth = 0;
  let lastStageWidth = Number.NaN;
  let lastStageDocumentLeft = Number.NaN;
  let lastStageDocumentTop = Number.NaN;

  let attentionApplied = false;
  let lastAttentionX = Number.NaN;
  let lastAttentionY = Number.NaN;
  let lastProximity = 0;
  let lastQuiet: boolean | null = null;
  let lastTheme = '';
  let lastDevicePixelRatio =
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  let lastSnapshotPaused: boolean | null = null;
  let lastSnapshotMode = '';

  let journeyRaf = 0;
  let journeyState: JourneyState | null = null;
  let learnPointer: { x: number; y: number } | null = null;
  let lastExpressionApplied: ExpressionName = 'neutral';

  /** Physical hop intent, used only to keep hero deliberate hops pulsing the hero. */
  let activeHopKind: HopKind | null = null;
  let requestedHopKind: HopKind | null = null;

  // Arrival cycle state (one authored hop/blink per eligibility; hysteresis re-arms).
  let arrived = false;
  let arrivalStart: number | null = null;
  let arrivalPending = false;
  let arrivalSuppressed = false;
  let arrivalHopTriggered = false;
  let arrivalHopSettled = false;
  let arrivalBlinkRequested = false;
  let arrivalHopState = 'idle';
  let arrivalHops = 0;
  let arrivalSettles = 0;
  let arrivalBlinks = 0;
  let arrivalIdleTimer = 0;
  let arrivalCycle = 0;
  let galleryArrived = false;
  let gallerySettleTimer = 0;
  const clearGallerySettle = (): void => {
    window.clearTimeout(gallerySettleTimer);
    gallerySettleTimer = 0;
  };
  let cardInFlight = false;
  let galleryTimer = 0;
  let galleryPointer: { x: number; y: number } | null = null;
  let idleGlance = false;

  const clearGalleryTimer = (): void => {
    window.clearTimeout(galleryTimer);
    galleryTimer = 0;
    idleGlance = false;
  };

  let layoutObserver: ResizeObserver | null = null;

  const setData = (
    el: HTMLElement,
    key: string,
    value: string,
  ): void => {
    const dataset = el.dataset as Record<string, string | undefined>;
    if (dataset[key] !== value) dataset[key] = value;
  };

  const isArrivalEngaged = (): boolean =>
    arrived ||
    arrivalPending ||
    arrivalStart !== null ||
    arrivalHopTriggered ||
    arrivalSuppressed;

  const setArrivalHopState = (state: string): void => {
    arrivalHopState = state;
    setData(journeyLayer, 'mascotJourneyArrivalHop', state);
  };

  const syncArrivalCounts = (): void => {
    setData(journeyLayer, 'mascotJourneyArrivalHops', String(arrivalHops));
    setData(journeyLayer, 'mascotJourneyArrivalSettles', String(arrivalSettles));
    setData(journeyLayer, 'mascotJourneyArrivalBlinks', String(arrivalBlinks));
  };

  const clearArrivalIdleTimer = (): void => {
    if (arrivalIdleTimer) {
      window.clearTimeout(arrivalIdleTimer);
      arrivalIdleTimer = 0;
    }
  };

  const resetArrivalCycleState = (): void => {
    arrivalCycle += 1;
    clearArrivalIdleTimer();
    arrived = false;
    arrivalStart = null;
    arrivalPending = false;
    arrivalSuppressed = false;
    arrivalHopTriggered = false;
    arrivalHopSettled = false;
    arrivalBlinkRequested = false;
    setArrivalHopState('idle');
  };

  const scheduleArrivalIdleTimer = (now: number): void => {
    clearArrivalIdleTimer();
    const startedAt = arrivalStart ?? now;
    const cycle = arrivalCycle;
    const remaining = Math.max(
      20,
      ARRIVAL_HOP_PHASE_MS - (now - startedAt) + 20,
    );
    arrivalIdleTimer = window.setTimeout(() => {
      arrivalIdleTimer = 0;
      if (disposed || cycle !== arrivalCycle || !arrived) return;
      scheduleJourney();
    }, remaining);
  };

  const resetAttentionTracking = (): void => {
    attentionApplied = false;
    lastAttentionX = Number.NaN;
    lastAttentionY = Number.NaN;
    lastProximity = 0;
  };

  const resetRuntimeFlagsCache = (): void => {
    lastQuiet = null;
    lastTheme = '';
    lastRuntimeVisibleWidth = 0;
  };

  const setAnchorState = (state: AnchorState, reason?: string): void => {
    if (galleryAnchor) setData(galleryAnchor, 'galleryMascotState', state);
    if (state !== 'live') getGalleryAdapter()?.setJourneyState(null, false);
    if (heroAnchor.dataset.heroMascotState !== state) {
      heroAnchor.dataset.heroMascotState = state;
    }
    if (learnAnchor.dataset.shiftMascotState !== state) {
      learnAnchor.dataset.shiftMascotState = state;
    }
    if (journeyLayer.dataset.mascotJourneyState !== state) {
      journeyLayer.dataset.mascotJourneyState = state;
    }
    if (reason) {
      if (heroAnchor.dataset.heroMascotReason !== reason) {
        heroAnchor.dataset.heroMascotReason = reason;
      }
      if (learnAnchor.dataset.shiftMascotReason !== reason) {
        learnAnchor.dataset.shiftMascotReason = reason;
      }
    } else {
      delete heroAnchor.dataset.heroMascotReason;
      delete learnAnchor.dataset.shiftMascotReason;
    }
  };

  const syncAuxiliary = (active: boolean): void => {
    if (auxiliaryActive === active) return;
    auxiliaryActive = active;
    coordinator.setAuxiliaryMotion(active);
  };

  const inViewport = (element: HTMLElement): boolean => {
    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.right > 0 &&
      rect.left < viewportWidth &&
      rect.bottom > 0 &&
      rect.top < viewportHeight
    );
  };

  const canStartLive = (snapshot: Readonly<MotionSnapshot>): boolean => {
    if (disposed || !isLiveMotionMode(snapshot)) return false;
    if (snapshot.paused) return false;
    if (!snapshot.documentVisible || document.hidden) return false;
    if (!(snapshot.heroSize.width > 0 && snapshot.heroSize.height > 0)) return false;
    const gallery = getGalleryAdapter();
    return (snapshot.heroVisible && inViewport(hero)) || inViewport(learnCard) ||
      inViewport(learnAnchor) || (!!gallery && inViewport(gallery.stage));
  };

  const canActivateRuntime = (
    snapshot: Readonly<MotionSnapshot>,
    instance: MascotRuntime,
  ): boolean => {
    if (disposed || !isLiveMotionMode(snapshot)) return false;
    if (snapshot.paused) return false;
    if (!snapshot.documentVisible || document.hidden) return false;
    if (!(snapshot.heroSize.width > 0 && snapshot.heroSize.height > 0)) return false;
    if (runtimeWasLive) {
      return instance.getMode() === 'live' && instance.isReady();
    }
    return canStartLive(snapshot);
  };

  const refreshLayout = (): JourneyLayout | null => {
    geometryDirty = false;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const heroRect = hero.getBoundingClientRect();
    const previewRect = heroPreview.getBoundingClientRect();
    const anchorRect = heroAnchor.getBoundingClientRect();
    const stageRect = heroStage.getBoundingClientRect();
    const learnAnchorRect = learnAnchor.getBoundingClientRect();
    const learnCardRect = learnCard.getBoundingClientRect();

    if (
      heroRect.width <= 0 ||
      heroRect.height <= 0 ||
      previewRect.width <= 0 ||
      previewRect.height <= 0 ||
      anchorRect.width <= 0 ||
      anchorRect.height <= 0 ||
      stageRect.width <= 0 ||
      stageRect.height <= 0 ||
      learnAnchorRect.width <= 0 ||
      learnAnchorRect.height <= 0 ||
      learnCardRect.width <= 0 ||
      learnCardRect.height <= 0
    ) {
      geometry = null;
      journeyLayout = null;
      return null;
    }

    const side = stageRect.width;
    const visibleWidth = anchorRect.width;
    const heroDocLeft = heroRect.left + scrollX;
    const heroDocTop = heroRect.top + scrollY;
    const heroAnchorDocLeft = anchorRect.left + scrollX;
    const heroAnchorDocTop = anchorRect.top + scrollY;
    const stageDocLeft = stageRect.left + scrollX;
    const stageDocTop = stageRect.top + scrollY;
    const stageTopOffset = stageDocTop - heroAnchorDocTop;
    const previewDocTop = previewRect.top + scrollY;
    const learnAnchorDocLeft = learnAnchorRect.left + scrollX;
    const learnAnchorDocTop = learnAnchorRect.top + scrollY;
    const learnCardDocTop = learnCardRect.top + scrollY;
    const learnCardDocBottom = learnCardRect.bottom + scrollY;
    const small = smallQuery.matches;

    const departureDuration = clamp(
      vh * DEPARTURE_DURATION_FACTOR,
      DEPARTURE_DURATION_MIN,
      DEPARTURE_DURATION_MAX,
    );
    const departureStart = Math.max(0, previewDocTop - vh * DEPARTURE_START_LEAD);
    const arrivalEdgeDoc = small ? learnCardDocBottom : learnCardDocTop;
    const maxScroll = Math.max(
      0,
      Math.max(
        document.documentElement.scrollHeight,
        document.body?.scrollHeight ?? 0,
      ) - vh,
    );
    const edgeAtMax = arrivalEdgeDoc - maxScroll;
    const reachableArrival = vh * ARRIVAL_EDGE_LEAD - edgeAtMax;
    // When the page has enough trailing scroll (desktop), keep the Concept 04
    // span; on shorter bottom-of-page layouts (mobile), fit the remaining scroll
    // so Learn eligibility is actually reachable instead of stalling near 0.77.
    const arrivalSpan = Math.max(
      48,
      Math.min(vh * ARRIVAL_SPAN_FACTOR, reachableArrival),
    );

    geometry = {
      centerX: stageDocLeft + side / 2 - heroDocLeft,
      centerY: stageDocTop + side / 2 - heroDocTop,
      radius: Math.max(1, (side * NEUTRAL_VISIBLE_FRACTION) / 2),
      groundX: stageDocLeft + side / 2 - heroDocLeft,
      groundY:
        stageDocTop + stageRect.height * GROUND_FRACTION_FROM_TOP - heroDocTop,
      visibleWidth,
      side,
    };

    journeyLayout = {
      vw,
      vh,
      heroDocLeft,
      heroDocTop,
      heroAnchorDocLeft,
      heroAnchorDocTop,
      heroWidth: anchorRect.width,
      heroHeight: anchorRect.height,
      side,
      stageTopOffset,
      previewDocTop,
      learnAnchorDocLeft,
      learnAnchorDocTop,
      learnCardDocTop,
      learnCardDocBottom,
      small,
      departureDuration,
      departureStart,
      arrivalEdgeDoc,
      arrivalSpan,
    };

    if (runtime && Math.abs(visibleWidth - lastRuntimeVisibleWidth) > 0.5) {
      lastRuntimeVisibleWidth = visibleWidth;
      runtime.setSize(visibleWidth);
    }
    return journeyLayout;
  };

  const applyStagePlacement = (
    documentLeft: number,
    documentTop: number,
    side: number,
  ): void => {
    const width = roundPx(side);
    const dataLeft = roundPx(documentLeft);
    const dataTop = roundPx(documentTop);
    if (lastStageWidth !== width) {
      lastStageWidth = width;
      const px = `${width}px`;
      journeyStage.style.width = px;
      journeyStage.style.height = px;
    }
    if (lastStageDocumentLeft !== dataLeft || lastStageDocumentTop !== dataTop) {
      lastStageDocumentLeft = dataLeft;
      lastStageDocumentTop = dataTop;
      journeyStage.style.transform = `translate3d(${dataLeft}px, ${dataTop}px, 0)`;
    }
  };

  const resetJourneyVisuals = (): void => {
    clearGalleryTimer();
    clearGallerySettle();
    galleryArrived = false;
    cardInFlight = false;
    galleryPointer = null;
    runtimeMount.style.transform = '';
    if (journeyRaf) {
      cancelAnimationFrame(journeyRaf);
      journeyRaf = 0;
    }
    resetArrivalCycleState();
    learnPointer = null;
    arrivalHops = 0;
    arrivalSettles = 0;
    arrivalBlinks = 0;
    arrivalHopState = 'idle';
    journeyState = null;
    lastExpressionApplied = 'neutral';
    resetAttentionTracking();
    activeHopKind = null;
    requestedHopKind = null;
    journeyStage.style.clipPath = '';
    journeyStage.style.visibility = '';
    journeyStage.style.width = '';
    journeyStage.style.height = '';
    journeyStage.style.transform = '';
    lastStageWidth = Number.NaN;
    lastStageDocumentLeft = Number.NaN;
    lastStageDocumentTop = Number.NaN;
    setData(journeyLayer, 'mascotJourneyPhase', 'hero');
    setData(journeyLayer, 'mascotJourneyZone', 'hero');
    setData(journeyLayer, 'mascotJourneyReveal', '1.0000');
    setData(journeyLayer, 'mascotJourneyVisible', 'false');
    setData(journeyLayer, 'mascotJourneyClipTop', '0');
    setData(journeyLayer, 'mascotJourneyClipBottom', '0');
    setData(journeyLayer, 'mascotJourneyClipSide', 'none');
    setData(journeyLayer, 'mascotJourneyArrivalHop', 'idle');
    setData(journeyLayer, 'mascotJourneyArrivalHops', '0');
    setData(journeyLayer, 'mascotJourneyArrivalSettles', '0');
    setData(journeyLayer, 'mascotJourneyArrivalBlinks', '0');
    setData(journeyLayer, 'mascotJourneyClip', '');
    setData(journeyLayer, 'mascotJourneyExpression', 'neutral');
    setData(journeyLayer, 'mascotJourneyAttention', 'neutral');
  };

  const syncButton = (snapshot: Readonly<MotionSnapshot>): void => {
    const live =
      !disposed &&
      liveReady &&
      journeyState?.phase === 'hero' &&
      runtime !== null &&
      runtime.getMode() === 'live' &&
      runtime.isReady();
    const allowed =
      live &&
      snapshot.canAnimate &&
      !snapshot.paused &&
      isLiveMotionMode(snapshot);
    if (button.hidden !== !live) button.hidden = !live;
    if (button.disabled !== !allowed) button.disabled = !allowed;
  };

  const syncRuntimeFlags = (
    instance: MascotRuntime,
    snapshot: Readonly<MotionSnapshot>,
  ): void => {
    if (disposed || runtime !== instance) return;
    const quiet = snapshot.motionMode === 'quiet';
    if (lastQuiet !== quiet) {
      lastQuiet = quiet;
      instance.setQuiet(quiet);
    }
    if (lastTheme !== snapshot.theme) {
      lastTheme = snapshot.theme;
      instance.getElement().dataset.theme = snapshot.theme;
    }
    if (snapshot.paused && !instance.isPaused()) {
      instance.pause();
    } else if (!snapshot.paused && instance.isPaused()) {
      instance.resume();
    }
  };

  const resetLiveRuntimeState = (instance: MascotRuntime): void => {
    if (disposed || runtime !== instance) return;
    try {
      instance.reset();
    } catch {
      /* already disposed */
    }
    activeHopKind = null;
    requestedHopKind = null;
    lastExpressionApplied = 'neutral';
    resetAttentionTracking();
    setData(journeyLayer, 'mascotJourneyExpression', 'neutral');
    setData(journeyLayer, 'mascotJourneyAttention', 'neutral');
    setData(journeyLayer, 'mascotJourneyClip', '');
  };

  const applyExpression = (instance: MascotRuntime, name: ExpressionName): void => {
    if (lastExpressionApplied === name) return;
    lastExpressionApplied = name;
    try {
      instance.setExpression(name, { interruptClip: false });
    } catch {
      /* runtime unavailable while context is recovering */
    }
    setData(journeyLayer, 'mascotJourneyExpression', name);
  };

  const applyAttentionDesired = (
    instance: MascotRuntime,
    x: number | null,
    y: number,
    proximity: number,
    mode: 'neutral' | 'host' | 'scripted',
  ): void => {
    if (x === null) {
      if (attentionApplied) {
        try {
          instance.setAttentionTarget(null);
        } catch {
          /* runtime unavailable */
        }
        attentionApplied = false;
        lastAttentionX = Number.NaN;
        lastAttentionY = Number.NaN;
      }
    } else if (
      !attentionApplied ||
      x !== lastAttentionX ||
      y !== lastAttentionY
    ) {
      try {
        instance.setAttentionTarget(x, y);
      } catch {
        /* runtime unavailable */
      }
      attentionApplied = true;
      lastAttentionX = x;
      lastAttentionY = y;
    }
    if (proximity !== lastProximity) {
      lastProximity = proximity;
      try {
        instance.setProximity(proximity);
      } catch {
        /* runtime unavailable */
      }
    }
    const label =
      x === null ? 'neutral' : `${mode}:${x.toFixed(3)},${y.toFixed(3)}`;
    setData(journeyLayer, 'mascotJourneyAttention', label);
  };

  const syncJourneyPose = (
    instance: MascotRuntime,
    snapshot: Readonly<MotionSnapshot>,
    state: JourneyState,
  ): void => {
    if (
      disposed ||
      runtime !== instance ||
      !liveReady ||
      instance.getMode() !== 'live' ||
      !instance.isReady()
    ) {
      return;
    }
    if (!state.visible || snapshot.paused) return;
    const layout = journeyLayout;
    if (!layout) return;

    let expression: ExpressionName = 'neutral';
    let attentionX: number | null = null;
    let attentionY = 0;

    if (state.phase === 'learn-departure') {
      expression = 'focused';
      attentionX = 0;
      attentionY = layout.small ? 1 : -1;
    } else if (state.phase === 'gallery-reveal') {
      expression = state.q < .76 ? 'discovery' : 'curious';
      attentionX = state.q < .38 ? 0 : -1;
      attentionY = state.q < .38 ? 1 : 0;
    } else if (state.phase === 'card-hop') {
      const hop = getGalleryAdapter()?.getHopVisual(performance.now());
      if (hop && hop.progress < .46) attentionX = Math.sign(hop.to - hop.from);
      else if (hop && hop.progress < .78) {
        attentionX = 0;
        attentionY = -1;
      }
    } else if (state.phase === 'gallery' && idleGlance && !galleryPointer) {
      attentionX = .85;
      attentionY = -.45;
    } else if (state.phase === 'departure') {
      expression = 'focused';
      const leftPhase =
        state.raw >= DEPARTURE_BOUNCE_RAW && state.raw < DEPARTURE_LEFT_RAW;
      attentionX = leftPhase ? 0.2 : 0.81;
      attentionY = leftPhase ? -0.95 : -1;
    } else if (state.phase === 'arrival') {
      if (state.q < 0.38) {
        expression = 'surprised';
        attentionX = 0;
        attentionY = 0.55;
      } else if (state.q < 0.76) {
        expression = 'discovery';
        attentionX = -1.5;
        attentionY = 0.2;
      } else {
        expression = 'curious';
        attentionX = null;
      }
    } else if (state.phase === 'arrival-hop') {
      expression = 'curious';
      attentionX = null;
    } else {
      expression = 'neutral';
    }

    applyExpression(instance, expression);

    if (state.phase === 'hero' || state.phase === 'learn' ||
        (state.phase === 'gallery' && !idleGlance)) {
      // The coordinator's coordinates and input listeners are Hero-local.
      // Learn uses viewport input from The Shift, even when Hero has stopped.
      const isLearn = state.phase !== 'hero';
      const pointer = state.phase === 'gallery' ? galleryPointer : isLearn ? learnPointer :
        snapshot.pointerInside && (snapshot.pointerType === 'mouse' || snapshot.pointerType === 'pen')
          ? snapshot.rawPosition : null;
      if (pointer) {
        const centerX =
          state.stageDocLeft + state.side / 2 - (isLearn ? window.scrollX : layout.heroDocLeft);
        const centerY =
          state.stageDocTop + state.side / 2 - (isLearn ? window.scrollY : layout.heroDocTop);
        const radius = Math.max(
          1,
          (state.side * NEUTRAL_VISIBLE_FRACTION) / 2,
        );
        const nx = (pointer.x - centerX) / radius;
        const ny = -(pointer.y - centerY) / radius;
        const ax = clamp(nx, -ATTENTION_LIMIT, ATTENTION_LIMIT);
        const ay = clamp(ny, -ATTENTION_LIMIT, ATTENTION_LIMIT);
        const proximity = clamp(
          (PROXIMITY_NEAR - Math.hypot(nx, ny)) / PROXIMITY_SPAN,
          0,
          1,
        );
        applyAttentionDesired(instance, ax, ay, proximity, 'host');
      } else {
        applyAttentionDesired(instance, null, 0, 0, 'neutral');
      }
    } else {
      applyAttentionDesired(
        instance,
        attentionX,
        attentionY,
        0,
        attentionX === null ? 'neutral' : 'scripted',
      );
    }
  };

  const requestHop = (instance: MascotRuntime, kind: HopKind, duration = 780): boolean => {
    const previousRequest = requestedHopKind;
    requestedHopKind = kind;
    let ok = false;
    try {
      ok = instance.hop({ playbackRate: 780 / duration, followGaze: kind === 'card' });
    } catch {
      ok = false;
    }
    requestedHopKind = previousRequest;
    if (!ok) return false;
    activeHopKind = kind;
    if (kind === 'arrival') {
      arrivalHopTriggered = true;
      arrivalHops += 1;
      syncArrivalCounts();
      if (arrivalHopState === 'eligible' || arrivalHopState === 'pending') {
        setArrivalHopState('hopstart');
      }
    }
    return ok;
  };

  const maybeRequestArrivalBlink = (instance: MascotRuntime): void => {
    if (
      arrivalBlinkRequested ||
      !arrivalHopTriggered ||
      !arrivalHopSettled ||
      !arrived
    ) {
      return;
    }
    if (
      disposed ||
      runtime !== instance ||
      !liveReady ||
      instance.getMode() !== 'live' ||
      !instance.isReady()
    ) {
      return;
    }
    const snapshot = coordinator.getSnapshot();
    if (
      snapshot.paused ||
      instance.isPaused() ||
      !snapshot.documentVisible ||
      document.hidden ||
      snapshot.motionMode !== 'expressive'
    ) {
      return;
    }
    arrivalBlinkRequested = true;
    try {
      instance.requestBlink('both');
    } catch {
      arrivalBlinkRequested = false;
      return;
    }
    arrivalBlinks += 1;
    syncArrivalCounts();
  };

  const tryStartArrival = (
    instance: MascotRuntime,
    snapshot: Readonly<MotionSnapshot>,
    now: number,
  ): void => {
    if (disposed || runtime !== instance || !arrived || !arrivalPending) return;
    if (!liveReady || instance.getMode() !== 'live' || !instance.isReady()) return;
    if (
      snapshot.paused ||
      instance.isPaused() ||
      !snapshot.documentVisible ||
      document.hidden
    ) {
      return;
    }
    if (snapshot.motionMode === 'quiet') {
      arrivalPending = false;
      arrivalSuppressed = true;
      arrivalHopTriggered = false;
      arrivalStart = now;
      setArrivalHopState('suppressed');
      scheduleArrivalIdleTimer(now);
      return;
    }
    if (snapshot.motionMode !== 'expressive') return;
    if (instance.getStats().suspended) return;
    if (requestHop(instance, 'arrival')) {
      arrivalPending = false;
      arrivalHopTriggered = true;
      arrivalSuppressed = false;
      arrivalStart = now;
      if (arrivalHopState === 'eligible' || arrivalHopState === 'pending') {
        setArrivalHopState('hopstart');
      }
      scheduleArrivalIdleTimer(now);
    }
  };

  const updateJourney = (now: number, forceRefresh = false): void => {
    if (disposed) return;
    if (forceRefresh) geometryDirty = true;
    if (geometryDirty || !journeyLayout || !geometry) refreshLayout();
    const layout = journeyLayout;
    const instance = runtime;
    if (!layout) return;
    if (!instance) {
      maybeStart(coordinator.getSnapshot());
      return;
    }
    const layerState = journeyLayer.dataset.mascotJourneyState;
    const activePlacement = liveReady || layerState === 'runtime-fallback';
    if (!activePlacement) return;

    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const raw = clamp(
      (scrollY - layout.departureStart) / layout.departureDuration,
      0,
      1,
    );
    const edgeViewport = layout.arrivalEdgeDoc - scrollY;
    const qRaw = clamp(
      (layout.vh * ARRIVAL_EDGE_LEAD - edgeViewport) / layout.arrivalSpan,
      0,
      1,
    );
    let q = smoothstepValue(qRaw);
    const gallery = getGalleryAdapter();
    const g = gallery?.getGeometry();
    const departure = clamp((layout.vh * .42 - edgeViewport) / Math.max(180, layout.vh * .32), 0, 1);
    const onward = gallery && g && raw >= 1 && departure > DEPARTURE_EPSILON;

    const side = layout.side;
    const heroAnchorLeft = layout.heroAnchorDocLeft;
    const heroAnchorTop = layout.heroAnchorDocTop;
    const learnAnchorLeft = layout.learnAnchorDocLeft;
    const learnAnchorTop = layout.learnAnchorDocTop;
    const heroHeight = layout.heroHeight;
    const heroWidth = layout.heroWidth;

    let phaseNow: JourneyPhase;
    let stageLeft = heroAnchorLeft - (side - heroWidth) / 2;
    let stageTop = heroAnchorTop + layout.stageTopOffset;
    let clipTop = 0;
    let clipBottom = 0;
    let clipSide: ClipSide = '';
    let plane: number | null = null;
    let visible = true;

    let tilt = 0;
    if (onward) {
      const edge = gallery.getStageDocTop(scrollY);
      // On tall screens the two reference intervals can overlap. Finish
      // concealment before opening the second plane, even on reverse scroll.
      const concealedAt = layout.arrivalEdgeDoc - layout.vh * .42 + Math.max(180, layout.vh * .32);
      const begin = Math.max(concealedAt + 24, g.trackDocTop - layout.vh * .95);
      const span = Math.min(layout.vh * (g.pinned ? .36 : .13), Math.max(1, g.startY - begin));
      q = smoothstepValue((scrollY - begin) / span);
      if (departure < 1) {
        phaseNow = 'learn-departure';
        const sign = layout.small ? -1 : 1;
        const conceal = smoothstepValue((departure - .30) / .70);
        stageLeft = learnAnchorLeft - (side - heroWidth) / 2;
        stageTop = learnAnchorTop + layout.stageTopOffset + sign * (heroHeight + 14) * conceal;
        if (lastSnapshotMode === 'expressive') {
          tilt = sign * 3 * Math.sin(Math.PI * departure);
          stageTop -= heroHeight * .1 * Math.sin(Math.PI * clamp((departure - .12) / .18, 0, 1));
        }
        clipSide = layout.small ? 'top' : 'bottom';
        if (layout.small) clipTop = clamp(layout.arrivalEdgeDoc - stageTop, 0, side);
        else clipBottom = clamp(stageTop + side - layout.arrivalEdgeDoc, 0, side);
        q = 1 - conceal;
      } else if (q > 0 && edge - scrollY > g.headerHeight) {
        phaseNow = 'gallery-reveal';
        const visual = gallery.getHopVisual(now);
        stageLeft = gallery.getCardAnchorDocLeft(visual.position, heroWidth) - (side - heroWidth) / 2;
        stageTop = edge - heroHeight * q + layout.stageTopOffset;
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - edge, 0, side);
      } else {
        phaseNow = 'gallery-hidden';
        visible = false;
        stageLeft = OFFSCREEN_STAGE_X - side;
        stageTop = 0;
        clipTop = side;
        q = 0;
      }
    } else if (raw < 1) {
      if (raw > DEPARTURE_EPSILON) {
        phaseNow = 'departure';
        const d = smoothstepValue(
          (raw - DEPARTURE_BOUNCE_RAW) / (1 - DEPARTURE_BOUNCE_RAW),
        );
        let anchorY =
          heroAnchorTop +
          (layout.previewDocTop -
            heroAnchorTop +
            heroHeight * 0.08) *
            d;
        if (lastSnapshotMode === 'expressive' && raw >= DEPARTURE_ANTICIPATION_RAW && raw < DEPARTURE_BOUNCE_RAW) {
          const r =
            (raw - DEPARTURE_ANTICIPATION_RAW) /
            (DEPARTURE_BOUNCE_RAW - DEPARTURE_ANTICIPATION_RAW);
          anchorY += -heroHeight * 0.1 * Math.sin(Math.PI * r);
        }
        stageLeft = heroAnchorLeft - (side - heroWidth) / 2;
        stageTop = anchorY + layout.stageTopOffset;
        plane =
          layout.previewDocTop +
          Math.max(
            0,
            heroAnchorTop + heroHeight - layout.previewDocTop,
          ) *
            (1 - d);
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - plane, 0, side);
        if (clipTop + clipBottom >= side - 0.1) visible = false;
      } else {
        phaseNow = 'hero';
        stageLeft = heroAnchorLeft - (side - heroWidth) / 2;
        stageTop = heroAnchorTop + layout.stageTopOffset;
        clipSide = 'none';
      }
    } else if (q > 0) {
      phaseNow = 'arrival';
      const anchorY = layout.small
        ? learnAnchorTop - (heroHeight + 10) * (1 - q)
        : learnAnchorTop + heroHeight * (1 - q);
      stageLeft = learnAnchorLeft - (side - heroWidth) / 2;
      stageTop = anchorY + layout.stageTopOffset;
      plane = layout.small
        ? layout.learnCardDocBottom
        : layout.learnCardDocTop;
      clipSide = layout.small ? 'top' : 'bottom';
      if (clipSide === 'top') {
        clipTop = clamp(plane - stageTop, 0, side);
      } else {
        clipBottom = clamp(stageTop + side - plane, 0, side);
      }
      if (clipTop + clipBottom >= side - 0.1) visible = false;
    } else {
      phaseNow = 'hidden';
      visible = false;
      stageLeft = OFFSCREEN_STAGE_X - side;
      stageTop = 0;
      clipTop = side;
      clipBottom = 0;
      clipSide = 'none';
    }

    // Move/place the stage before any runtime reset or arrival hop trigger so
    // offscreen passage placement and Learn relocation are already coherent.
    if (!onward) applyStagePlacement(stageLeft, stageTop, side);

    const snapshot = coordinator.getSnapshot();
    const runtimeLiveNow =
      liveReady &&
      instance.getMode() === 'live' &&
      instance.isReady();
    const prevPhase = journeyState?.phase ?? null;
    let resetRuntimeNow = false;

    const expressive = runtimeLiveNow && snapshot.motionMode === 'expressive';
    const playing = expressive && !snapshot.paused && snapshot.documentVisible;
    if (phaseNow !== 'gallery-reveal' || q < ARRIVAL_RESET_Q) {
      clearGallerySettle();
      galleryArrived = false;
      if (activeHopKind === 'gallery' || activeHopKind === 'card') resetRuntimeNow = true;
    }
    if (onward) {
      if (!arrived || arrivalPending || activeHopKind === 'arrival' || activeHopKind === 'hero') {
        resetArrivalCycleState();
        // Scrolling back to Learn must not replay its consumed arrival.
        arrived = arrivalSuppressed = true;
        arrivalStart = now - ARRIVAL_HOP_PHASE_MS;
        if (runtimeLiveNow) resetLiveRuntimeState(instance);
      }
      if (phaseNow === 'gallery-reveal' && q >= ARRIVAL_RESET_Q) {
        if (!expressive) {
          galleryArrived = true;
          if (activeHopKind) resetRuntimeNow = true;
        }
        if (!galleryArrived && q >= ARRIVAL_TRIGGER_Q && playing &&
            instance.root.dataset.suspended !== 'true') {
          galleryArrived = requestHop(instance, 'gallery');
        }
        if (galleryArrived) phaseNow = (activeHopKind === 'gallery' || gallerySettleTimer) && expressive
          ? 'gallery-arrival' : 'gallery';
      }
    } else if (raw < 1) {
      if (phaseNow === 'departure' && activeHopKind === 'hero') resetRuntimeNow = true;
      const wasArrival =
        prevPhase === 'arrival' ||
        prevPhase === 'arrival-hop' ||
        prevPhase === 'learn';
      if (wasArrival || isArrivalEngaged()) {
        if (
          runtimeLiveNow &&
          (wasArrival || arrived || arrivalPending || arrivalHopTriggered || arrivalSuppressed)
        ) {
          resetRuntimeNow = true;
        }
        resetArrivalCycleState();
      }
    } else if (q > 0) {
      if (
        prevPhase === 'hero' ||
        prevPhase === 'departure' ||
        prevPhase === null
      ) {
        resetArrivalCycleState();
        if (runtimeLiveNow && prevPhase !== null) resetRuntimeNow = true;
      }
      if (resetRuntimeNow) {
        resetRuntimeNow = false;
        resetLiveRuntimeState(instance);
      }

      if (q < ARRIVAL_RESET_Q && isArrivalEngaged()) {
        if (arrivalHopTriggered || arrivalPending) resetRuntimeNow = true;
        resetArrivalCycleState();
      }
      if (runtimeLiveNow) {
        if (q >= ARRIVAL_TRIGGER_Q) {
          if (!arrived) {
            arrivalCycle += 1;
            clearArrivalIdleTimer();
            arrived = true;
            arrivalPending = true;
            arrivalSuppressed = false;
            arrivalHopTriggered = false;
            arrivalHopSettled = false;
            arrivalBlinkRequested = false;
            arrivalStart = null;
            setArrivalHopState('eligible');
          }
          if (arrivalPending) tryStartArrival(instance, snapshot, now);
          const blocked =
            snapshot.paused ||
            instance.isPaused() ||
            !snapshot.documentVisible ||
            document.hidden ||
            instance.getStats().suspended;
          const t = arrivalStart === null ? 0 : now - arrivalStart;
          if (arrivalHopTriggered) {
            phaseNow =
              t >= ARRIVAL_HOP_PHASE_MS && arrivalHopSettled && !blocked
                ? 'learn'
                : 'arrival-hop';
          } else if (arrivalSuppressed) {
            phaseNow =
              t >= ARRIVAL_HOP_PHASE_MS && !blocked
                ? 'learn'
                : 'arrival';
          } else {
            phaseNow = 'arrival';
          }
        }
      }
      if (phaseNow === 'learn' && arrivalHopTriggered && arrivalHopSettled) {
        setArrivalHopState('complete');
      }
    } else {
      if (prevPhase !== 'hidden') {
        if (runtimeLiveNow && prevPhase !== null) resetRuntimeNow = true;
        resetArrivalCycleState();
      }
      phaseNow = 'hidden';
    }

    if (resetRuntimeNow) {
      resetRuntimeNow = false;
      if (runtime === instance && instance.getMode() === 'live') {
        resetLiveRuntimeState(instance);
      }
    }

    const hop = gallery?.hop;
    if (phaseNow === 'gallery' && hop && expressive && gallery) {
      phaseNow = 'card-hop';
      if (!cardInFlight && playing) cardInFlight = requestHop(instance, 'card', hop.duration);
      const visual = gallery.getHopVisual(now);
      // The clip already lifts the root in orthographic world units. Supply
      // only the remainder of the target silhouette-height parabola.
      const authored = (instance.getPose()?.rootZ ?? 0) * side / 2.85;
      stageTop -= Math.max(0, visual.lift * heroHeight - authored);
      tilt = visual.tilt;
      clipBottom = clamp(stageTop + side - gallery.getStageDocTop(scrollY), 0, side);
    } else {
      cardInFlight = false;
      if (activeHopKind === 'card' && (phaseNow !== 'gallery' || snapshot.paused))
        resetLiveRuntimeState(instance);
    }
    if (onward) applyStagePlacement(stageLeft, stageTop, side);
    if (phaseNow !== 'gallery' || !playing) {
      clearGalleryTimer();
      galleryPointer = null;
    } else if (!galleryTimer) {
      galleryTimer = window.setTimeout(() => {
        galleryTimer = 0;
        galleryPointer = null;
        idleGlance = !idleGlance;
        scheduleJourney();
      }, idleGlance ? 700 : galleryPointer ? 2000 : 1600);
    }
    runtimeMount.style.transformOrigin = `50% ${GROUND_FRACTION_FROM_TOP * 100}%`;
    runtimeMount.style.transform = tilt ? `rotate(${roundPx(tilt)}deg)` : '';
    gallery?.setJourneyState(phaseNow, runtimeLiveNow);
    // Keep the stage geometrically clipped to the occluding edge and hidden
    // during the offscreen suspended passage.
    const showStage = visible && phaseNow !== 'hidden';
    journeyStage.style.clipPath = `inset(${roundPx(clipTop)}px 0px ${roundPx(clipBottom)}px 0px)`;
    journeyStage.style.visibility = showStage ? 'visible' : 'hidden';

    const zone: JourneyZone =
      phaseNow === 'hero' || phaseNow === 'departure'
        ? 'hero'
        : phaseNow === 'hidden' || phaseNow === 'gallery-hidden'
          ? 'passage'
          : onward && phaseNow !== 'learn-departure' ? 'gallery' : 'learn';
    const reveal =
      phaseNow === 'hidden'
        ? 0
        : raw < 1
          ? plane === null
            ? 1
            : 1 - clamp(clipBottom / side, 0, 1)
          : q;

    setData(journeyLayer, 'mascotJourneyPhase', phaseNow);
    setData(journeyLayer, 'mascotJourneyZone', zone);
    setData(journeyLayer, 'mascotJourneyReveal', reveal.toFixed(4));
    setData(journeyLayer, 'mascotJourneyVisible', showStage ? 'true' : 'false');
    setData(journeyLayer, 'mascotJourneyClipTop', String(roundPx(clipTop)));
    setData(
      journeyLayer,
      'mascotJourneyClipBottom',
      String(roundPx(clipBottom)),
    );
    setData(journeyLayer, 'mascotJourneyClipSide', clipSide || 'none');

    journeyState = {
      phase: phaseNow,
      zone,
      raw,
      q,
      clipTop,
      clipBottom,
      clipSide,
      reveal,
      stageDocLeft: roundPx(stageLeft),
      stageDocTop: roundPx(stageTop),
      side,
      visible: showStage,
    };

    syncButton(snapshot);
    if (runtimeLiveNow) {
      syncJourneyPose(instance, snapshot, journeyState);
    }
  };

  const scheduleJourney = (): void => {
    if (disposed || journeyRaf) return;
    journeyRaf = requestAnimationFrame(() => {
      journeyRaf = 0;
      updateJourney(performance.now());
    });
  };

  const teardownSession = (state: AnchorState): void => {
    generation += 1;
    phase = 'idle';
    const old = runtime;
    runtime = null;
    runtimeReady = false;
    liveReady = false;
    runtimeWasLive = false;
    resetAttentionTracking();
    resetRuntimeFlagsCache();
    if (old) {
      try {
        old.dispose();
      } catch {
        /* already disposed */
      }
    }
    if (runtimeMount.childElementCount > 0) runtimeMount.replaceChildren();
    resetJourneyVisuals();
    setAnchorState(state);
    syncAuxiliary(false);
    syncButton(coordinator.getSnapshot());
  };

  /** Pre-live failure or non-recoverable runtime fallback: static host image stays. */
  const failSession = (reason: string, expected?: MascotRuntime): void => {
    if (disposed) return;
    if (expected && runtime !== expected) return;
    generation += 1;
    phase = 'blocked';
    const old = runtime;
    runtime = null;
    runtimeReady = false;
    liveReady = false;
    runtimeWasLive = false;
    resetAttentionTracking();
    resetRuntimeFlagsCache();
    if (old) {
      try {
        old.dispose();
      } catch {
        /* already disposed */
      }
    }
    if (runtimeMount.childElementCount > 0) runtimeMount.replaceChildren();
    resetJourneyVisuals();
    setAnchorState('fallback', reason);
    syncAuxiliary(false);
    syncButton(coordinator.getSnapshot());
  };

  const activateLive = (
    instance: MascotRuntime,
    snapshot: Readonly<MotionSnapshot>,
  ): void => {
    if (disposed || runtime !== instance || liveReady) return;
    if (instance.getMode() !== 'live' || !instance.isReady()) return;
    if (!canActivateRuntime(snapshot, instance)) return;
    runtimeReady = true;
    liveReady = true;
    runtimeWasLive = true;
    phase = 'idle';
    resetAttentionTracking();
    lastExpressionApplied = instance.getExpression();
    setData(journeyLayer, 'mascotJourneyExpression', lastExpressionApplied);
    syncRuntimeFlags(instance, snapshot);
    setAnchorState('live');
    updateJourney(performance.now(), true);
    syncButton(snapshot);
    syncAuxiliary(true);
  };

  /** GPU context loss after a live frame: runtime stays mounted with its own fallback. */
  const enterContextFallback = (
    instance: MascotRuntime,
    eventGeneration: number,
  ): void => {
    if (disposed || runtime !== instance || eventGeneration !== generation) return;
    if (!runtimeWasLive) {
      failSession('context-lost', instance);
      return;
    }
    runtimeReady = false;
    liveReady = false;
    activeHopKind = null;
    requestedHopKind = null;
    // A lost context cancels the arc but does not create another arrival.
    const consumed = arrived;
    resetArrivalCycleState();
    if (consumed) {
      arrived = arrivalSuppressed = true;
      arrivalStart = performance.now() - ARRIVAL_HOP_PHASE_MS;
      setArrivalHopState('suppressed');
    }
    resetAttentionTracking();
    lastExpressionApplied = 'neutral';
    setData(journeyLayer, 'mascotJourneyExpression', 'neutral');
    setData(journeyLayer, 'mascotJourneyAttention', 'neutral');
    setData(journeyLayer, 'mascotJourneyClip', '');
    try {
      instance.reset();
    } catch {
      /* context is already gone */
    }
    setAnchorState('runtime-fallback', 'context-lost');
    syncAuxiliary(false);
    scheduleJourney();
    syncButton(coordinator.getSnapshot());
  };

  const handleLanding = (
    instance: MascotRuntime,
    eventGeneration: number,
  ): void => {
    if (disposed || runtime !== instance || eventGeneration !== generation) return;
    if (!liveReady || instance.getMode() !== 'live' || !instance.isReady()) return;
    // Only a deliberate hero hop pulses the hero background at 0.35; the Shift
    // arrival hop never emits a hero disturbance.
    if (activeHopKind !== 'hero' || journeyState?.phase !== 'hero') return;
    const snapshot = coordinator.getSnapshot();
    if (!snapshot.running || !snapshot.canAnimate || snapshot.paused) return;
    if (!isLiveMotionMode(snapshot)) return;
    if (!snapshot.heroVisible || !snapshot.documentVisible || document.hidden) return;
    refreshLayout();
    const geo = geometry;
    if (!geo || !(geo.visibleWidth > 0)) return;
    coordinator.emitDisturbance({
      x: geo.groundX,
      y: geo.groundY,
      strength: LANDING_DISTURBANCE_STRENGTH,
      source: 'mascot',
    });
  };

  const handleRuntimeEvent = (
    instance: MascotRuntime,
    eventGeneration: number,
    event: MascotEvent,
  ): void => {
    if (disposed || runtime !== instance || eventGeneration !== generation) return;
    switch (event.type) {
      case 'ready': {
        if (instance.getMode() === 'live' && instance.isReady()) {
          runtimeReady = true;
          const snapshot = coordinator.getSnapshot();
          if (liveReady) {
            syncRuntimeFlags(instance, snapshot);
            scheduleJourney();
          } else if (canActivateRuntime(snapshot, instance)) {
            activateLive(instance, snapshot);
          } else {
            teardownSession('static');
          }
        } else {
          failSession(instance.getFallbackReason() ?? 'ready-fallback', instance);
        }
        syncButton(coordinator.getSnapshot());
        break;
      }
      case 'resumed': {
        if (instance.getMode() === 'live' && instance.isReady()) {
          runtimeReady = true;
          const snapshot = coordinator.getSnapshot();
          if (!liveReady) {
            if (canActivateRuntime(snapshot, instance)) {
              activateLive(instance, snapshot);
            }
          } else {
            syncRuntimeFlags(instance, snapshot);
            scheduleJourney();
          }
        }
        syncButton(coordinator.getSnapshot());
        break;
      }
      case 'suspended':
        break;
      case 'contextlost':
        enterContextFallback(instance, eventGeneration);
        break;
      case 'fallback': {
        const reason = event.reason ?? 'fallback';
        if (reason === 'context-lost' && runtimeWasLive) {
          enterContextFallback(instance, eventGeneration);
        } else {
          failSession(reason, instance);
        }
        break;
      }
      case 'clipstart': {
        if (event.clipId) setData(journeyLayer, 'mascotJourneyClip', event.clipId);
        break;
      }
      case 'clipend': {
        if (event.clipId && journeyLayer.dataset.mascotJourneyClip === event.clipId) {
          setData(journeyLayer, 'mascotJourneyClip', '');
        }
        break;
      }
      case 'hopstart': {
        if (activeHopKind === null) {
          activeHopKind = requestedHopKind;
        }
        if (activeHopKind === 'arrival') setArrivalHopState('hopstart');
        break;
      }
      case 'takeoff': {
        if (activeHopKind === 'arrival') setArrivalHopState('takeoff');
        break;
      }
      case 'apex': {
        if (activeHopKind === 'arrival') setArrivalHopState('apex');
        break;
      }
      case 'landing': {
        if (activeHopKind === 'arrival') setArrivalHopState('landing');
        handleLanding(instance, eventGeneration);
        break;
      }
      case 'settled': {
        const kind = activeHopKind;
        if (kind === 'arrival') {
          arrivalHopSettled = true;
          arrivalSettles += 1;
          syncArrivalCounts();
          setArrivalHopState('settled');
          maybeRequestArrivalBlink(instance);
          scheduleJourney();
        } else if (kind === 'gallery' || kind === 'card') {
          instance.requestBlink('both');
          if (kind === 'gallery') {
            // Leave the final 120ms of the 900ms entrance for the blink.
            clearGallerySettle();
            gallerySettleTimer = window.setTimeout(() => {
              gallerySettleTimer = 0;
              if (eventGeneration === generation && galleryArrived) scheduleJourney();
            }, ARRIVAL_HOP_PHASE_MS - 780);
          }
          scheduleJourney();
        } else if (arrivalPending) {
          // A deliberate hero hop was still airborne when Learn eligibility was
          // reached; retry the pending arrival hop now that the arc is free.
          scheduleJourney();
        }
        activeHopKind = null;
        break;
      }
      default:
        break;
    }
  };

  const maybeStart = (snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed || runtime || phase !== 'idle') return;
    if (!canStartLive(snapshot)) return;
    const startGeneration = generation;
    phase = 'importing';
    setAnchorState('loading');
    syncButton(snapshot);

    void import('./runtime/index')
      .then((mod) => {
        if (disposed || startGeneration !== generation || phase !== 'importing') return;
        const fresh = coordinator.getSnapshot();
        const layout = refreshLayout();
        const heroGeo = geometry;
        if (!canStartLive(fresh) || !layout || !heroGeo) {
          phase = 'idle';
          setAnchorState('static');
          syncButton(fresh);
          return;
        }
        const visibleWidth = heroGeo.visibleWidth;
        let instance: MascotRuntime;
        try {
          instance = new mod.MascotRuntime({
            container: runtimeMount,
            baseUrl: resolveAssetBase(),
            visibleWidth,
            interactive: false,
            hostControlled: true,
            decorative: true,
            quiet: fresh.motionMode === 'quiet',
            theme: fresh.theme,
          });
        } catch {
          runtimeMount.replaceChildren();
          phase = 'blocked';
          setAnchorState('fallback', 'runtime-init-failed');
          syncButton(coordinator.getSnapshot());
          return;
        }
        runtime = instance;
        runtimeReady = false;
        liveReady = false;
        runtimeWasLive = false;
        activeHopKind = null;
        requestedHopKind = null;
        phase = 'mounting';
        lastRuntimeVisibleWidth = visibleWidth;
        lastQuiet = null;
        lastTheme = '';
        geometryDirty = true;
        resetAttentionTracking();
        resetArrivalCycleState();
        arrivalHops = 0;
        arrivalSettles = 0;
        arrivalBlinks = 0;
        syncArrivalCounts();
        setData(journeyLayer, 'mascotJourneyClip', '');
        setData(journeyLayer, 'mascotJourneyExpression', 'neutral');
        setData(journeyLayer, 'mascotJourneyAttention', 'neutral');

        instance.on('*', (event) => handleRuntimeEvent(instance, startGeneration, event));
        syncRuntimeFlags(instance, fresh);

        let mounted: Promise<void>;
        try {
          mounted = instance.mount();
        } catch {
          failSession('mount-failed', instance);
          return;
        }

        void mounted
          .then(() => {
            if (disposed || startGeneration !== generation || runtime !== instance) return;
            if (phase === 'mounting') phase = 'idle';
            if (journeyLayer.dataset.mascotJourneyState === 'runtime-fallback') {
              syncButton(coordinator.getSnapshot());
              return;
            }
            const latest = coordinator.getSnapshot();
            if (instance.getMode() === 'live' && instance.isReady()) {
              runtimeReady = true;
              if (liveReady) {
                syncRuntimeFlags(instance, latest);
                scheduleJourney();
              } else if (canActivateRuntime(latest, instance)) {
                activateLive(instance, latest);
              } else {
                teardownSession('static');
              }
            } else if (!liveReady) {
              failSession(instance.getFallbackReason() ?? 'mount-fallback', instance);
            }
            syncButton(coordinator.getSnapshot());
          })
          .catch(() => {
            if (disposed || startGeneration !== generation || runtime !== instance) return;
            if (!liveReady) failSession('mount-failed', instance);
            syncButton(coordinator.getSnapshot());
          });
      })
      .catch(() => {
        if (disposed || startGeneration !== generation || phase !== 'importing') return;
        phase = 'blocked';
        setAnchorState('fallback', 'import-failed');
        syncButton(coordinator.getSnapshot());
      });
  };

  const syncDevicePixelRatio = (): void => {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    if (dpr === lastDevicePixelRatio && !runtime) return;
    lastDevicePixelRatio = dpr;
    if (!runtime || runtime.getMode() === 'fallback') {
      if (runtime) {
        try {
          runtime.resize();
        } catch {
          /* resize is best-effort while the runtime owns fallback/context recovery */
        }
      }
      return;
    }
    try {
      runtime.resize();
    } catch {
      /* runtime render failure handling owns fatal errors */
    }
  };

  const handleSnapshot = (snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    if (dpr !== lastDevicePixelRatio) {
      lastDevicePixelRatio = dpr;
      geometryDirty = true;
      if (runtime) {
        try {
          runtime.resize();
        } catch {
          /* runtime render failure handling owns fatal errors */
        }
      }
      scheduleJourney();
    }

    if (
      snapshot.heroSize.width !== measuredHeroWidth ||
      snapshot.heroSize.height !== measuredHeroHeight
    ) {
      measuredHeroWidth = snapshot.heroSize.width;
      measuredHeroHeight = snapshot.heroSize.height;
      geometryDirty = true;
      scheduleJourney();
    }

    const pausedChanged = lastSnapshotPaused !== snapshot.paused;
    const modeChanged = lastSnapshotMode !== snapshot.motionMode;
    lastSnapshotPaused = snapshot.paused;
    lastSnapshotMode = snapshot.motionMode;

    if (!isLiveMotionMode(snapshot)) {
      if (
        runtime ||
        phase !== 'idle' ||
        journeyLayer.dataset.mascotJourneyState !== 'static'
      ) {
        teardownSession('static');
      }
      syncButton(snapshot);
      return;
    }

    if (phase === 'importing') {
      if (!canStartLive(snapshot)) {
        teardownSession('static');
      }
      syncButton(snapshot);
      return;
    }

    if (phase === 'blocked') {
      if (!canStartLive(snapshot)) {
        phase = 'idle';
        setAnchorState('static');
      }
      syncButton(snapshot);
      return;
    }

    if (runtime && phase === 'mounting') {
      if (!canStartLive(snapshot) && !runtimeWasLive) {
        teardownSession('static');
        syncButton(snapshot);
        return;
      }
      syncRuntimeFlags(runtime, snapshot);
      syncButton(snapshot);
      return;
    }

    if (runtime) {
      syncRuntimeFlags(runtime, snapshot);
      if (liveReady) {
        if (journeyState) {
          syncJourneyPose(runtime, snapshot, journeyState);
        }
        if (snapshot.motionMode === 'expressive' && !snapshot.paused) {
          maybeRequestArrivalBlink(runtime);
        }
        if (
          pausedChanged ||
          modeChanged ||
          geometryDirty ||
          arrivalPending
        ) {
          scheduleJourney();
        }
      } else if (runtimeReady && canActivateRuntime(snapshot, runtime)) {
        activateLive(runtime, snapshot);
      }
      syncButton(snapshot);
      return;
    }

    if (phase === 'idle' && canStartLive(snapshot)) {
      maybeStart(snapshot);
    }
    syncButton(snapshot);
  };

  const onHopClick = (): void => {
    if (disposed) return;
    const instance = runtime;
    if (!instance || !liveReady || journeyState?.phase !== 'hero') return;
    if (instance.getMode() !== 'live' || !instance.isReady()) return;
    const snapshot = coordinator.getSnapshot();
    if (!isLiveMotionMode(snapshot) || snapshot.paused || !snapshot.canAnimate) return;
    if (!snapshot.heroVisible || !snapshot.documentVisible || document.hidden) return;
    if (!(snapshot.heroSize.width > 0 && snapshot.heroSize.height > 0)) return;
    // Returns false while an arc is already airborne, so activations never queue.
    requestHop(instance, 'hero');
  };

  const onWindowResize = (): void => {
    if (disposed) return;
    geometryDirty = true;
    syncDevicePixelRatio();
    scheduleJourney();
  };

  const onBreakpointChange = (): void => {
    if (disposed) return;
    geometryDirty = true;
    scheduleJourney();
  };

  const onWindowScroll = (): void => {
    if (disposed || !isLiveMotionMode(coordinator.getSnapshot())) return;
    scheduleJourney();
  };

  const onShiftPointer = (event: PointerEvent): void => {
    if (!liveReady) return;
    learnPointer = event.type === 'pointermove' &&
      (event.pointerType === 'mouse' || event.pointerType === 'pen')
      ? { x: event.clientX, y: event.clientY } : null;
    if (journeyState?.phase === 'learn') scheduleJourney();
  };

  const pointerEvents = ['pointermove', 'pointerleave', 'pointercancel', 'pointerdown'] as const;
  const onGalleryPointer = (event: PointerEvent): void => {
    if (journeyState?.phase !== 'gallery') return;
    clearGalleryTimer();
    galleryPointer = event.type === 'pointermove' && event.pointerType !== 'touch'
      ? { x: event.clientX, y: event.clientY } : null;
    scheduleJourney();
  };
  let unsubscribeGallery: (() => void) | undefined;
  const bindGallery = (): void => {
    unsubscribeGallery?.();
    unsubscribeGallery = getGalleryAdapter()?.subscribe(() => {
      if (window.devicePixelRatio !== lastDevicePixelRatio) syncDevicePixelRatio();
      if (runtime && journeyLayout && window.scrollY > journeyLayout.arrivalEdgeDoc - journeyLayout.vh * .45)
        updateJourney(performance.now());
    });
    scheduleJourney();
  };
  bindGallery();
  window.addEventListener('lunes:gallery-ready', bindGallery);
  for (const type of pointerEvents) galleryHost?.addEventListener(type, onGalleryPointer, { passive: true });
  for (const type of pointerEvents) shift.addEventListener(type, onShiftPointer, { passive: true });
  button.addEventListener('click', onHopClick);
  window.addEventListener('resize', onWindowResize, { passive: true });
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  smallQuery.addEventListener('change', onBreakpointChange);

  if (typeof ResizeObserver !== 'undefined') {
    layoutObserver = new ResizeObserver(() => {
      if (disposed) return;
      geometryDirty = true;
      scheduleJourney();
    });
    layoutObserver.observe(hero);
    layoutObserver.observe(heroPreview);
    layoutObserver.observe(shift);
    layoutObserver.observe(learnCard);
    if (document.body) layoutObserver.observe(document.body);
  }

  setAnchorState('static');
  resetJourneyVisuals();
  refreshLayout();
  if (typeof document.fonts?.ready?.then === 'function') {
    void document.fonts.ready
      .then(() => {
        if (disposed) return;
        geometryDirty = true;
        scheduleJourney();
      })
      .catch(() => {
        /* font readiness is only a layout refresh hint */
      });
  }
  const unsubscribe = coordinator.subscribe(handleSnapshot);
  syncButton(coordinator.getSnapshot());

  return {
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unsubscribeGallery?.();
      window.removeEventListener('lunes:gallery-ready', bindGallery);
      for (const type of pointerEvents) galleryHost?.removeEventListener(type, onGalleryPointer);
      for (const type of pointerEvents) shift.removeEventListener(type, onShiftPointer);
      button.removeEventListener('click', onHopClick);
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('scroll', onWindowScroll);
      smallQuery.removeEventListener('change', onBreakpointChange);
      layoutObserver?.disconnect();
      layoutObserver = null;
      unsubscribe();
      teardownSession('static');
      if (button.hidden !== true) button.hidden = true;
      if (button.disabled !== true) button.disabled = true;
    },
  };
}
