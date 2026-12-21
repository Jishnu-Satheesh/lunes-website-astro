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
import { getFinalCtaAdapter, type FinalCtaAdapter } from './final-cta-adapter';
import { getFaqAdapter, type FaqAdapter } from './faq-adapter';
import { getGalleryAdapter } from './gallery-adapter';
import { getProductTabsAdapter, type ProductTabsAdapter, type ProductTabsGeometry } from './product-tabs-adapter';
import {
  getHowItWorksAdapter,
  type HowItWorksAdapter,
  type HowItWorksAdapterEvent,
} from './how-it-works-adapter';
import {
  getFeatureGridAdapter,
  type FeatureGridAdapter,
  type FeatureGridAdapterEvent,
  type FeatureGridGeometry,
} from './feature-grid-adapter';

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
const LENS_DEPARTURE_VIEWPORT_FRACTION = 0.62;
const LENS_DEPARTURE_WINDOW_FACTOR = 0.28;
const LENS_DEPARTURE_WINDOW_MIN = 150;
const LENS_REVEAL_VIEWPORT_FRACTION = 0.94;
const LENS_REVEAL_SPAN_FACTOR = 0.36;
const LENS_REVEAL_RESET_Q = 0.82;
const LENS_REVEAL_TRIGGER_Q = 0.995;
const LENS_HOP_PHASE_MS = 780;
const LENS_TAB_REACTION_MS = 700;
const LENS_DEPARTURE_EPSILON = 0.0001;
const LENS_DEPARTURE_CONCEAL_START = 0.22;
const LENS_DEPARTURE_LIFT_END = 0.24;
const LENS_DEPARTURE_LIFT_RATIO = 0.09;
const LENS_DEPARTURE_LEAN_DEG = 3;
const LENS_ARRIVAL_LEAN_DEG = 3;
const LENS_ARRIVAL_WOBBLE_START = 580;
const LENS_ARRIVAL_WOBBLE_END = 780;
const LENS_REACTION_LEAN_DEG = 3;
const LENS_IDLE_POINTER_MS = 1800;

const GUIDE_DEPARTURE_VIEWPORT_FRACTION = 0.42;
const GUIDE_DEPARTURE_WINDOW_FACTOR = 0.28;
const GUIDE_DEPARTURE_WINDOW_MIN = 150;
const GUIDE_DEPARTURE_TRANSLATION_FACTOR = 1.12;
const GUIDE_STAGE_TOP_FACTOR = 0.2230890427429213;
const GUIDE_REVEAL_VIEWPORT_FRACTION = 0.92;
const GUIDE_REVEAL_SPAN_FACTOR = 0.38;
const GUIDE_REVEAL_TRIGGER_Q = 0.995;
const GUIDE_REVEAL_RESET_Q = 0.82;
const GUIDE_HOP_PHASE_MS = 780;
const GUIDE_ARRIVAL_WOBBLE_START = 580;
const GUIDE_ARRIVAL_WOBBLE_END = 780;
const GUIDE_ARRIVAL_LEAN_DEG = 2.5;
const GUIDE_DEPARTURE_LEAN_DEG = 3;
const GUIDE_REVEAL_LEAN_DEG = 3;
const GUIDE_STEP_TILT_DEG = 1.4;
const GUIDE_SCENARIO_LEAN_DEG = 1.1;
const GUIDE_SCENARIO_GLANCE_MS = 900;
const GUIDE_IDLE_POINTER_MS = 1800;
const GUIDE_PROUD_MS = 1200;
const GUIDE_DEPARTURE_EPSILON = 0.0001;

const FEATURE_GRID_DEPARTURE_VIEWPORT_FRACTION = 0.25;
const FEATURE_GRID_DEPARTURE_WINDOW_FACTOR = 0.28;
const FEATURE_GRID_DEPARTURE_WINDOW_MIN = 150;
const FEATURE_GRID_DEPARTURE_TRANSLATION_FACTOR = 1.12;
const FEATURE_GRID_REVEAL_VIEWPORT_FRACTION = 0.94;
const FEATURE_GRID_REVEAL_SPAN_FACTOR = 0.34;
const FEATURE_GRID_REVEAL_SPAN_MIN = 150;
const FEATURE_GRID_REVEAL_TRIGGER_Q = 0.995;
const FEATURE_GRID_REVEAL_RESET_Q = 0.82;
const FEATURE_GRID_HOP_PHASE_MS = 780;
const FEATURE_GRID_ARRIVAL_WOBBLE_START = 580;
const FEATURE_GRID_ARRIVAL_WOBBLE_END = 780;
const FEATURE_GRID_ARRIVAL_LEAN_DEG = 2.3;
const FEATURE_GRID_DEPARTURE_LEAN_DEG = 3;
const FEATURE_GRID_REVEAL_LEAN_DEG = 3;
const FEATURE_GRID_REACTION_LEAN_DEG = 3;
const FEATURE_GRID_DEPARTURE_EPSILON = 0.0001;

const OFFSCREEN_STAGE_X = -10000;

const DEPARTURE_EPSILON = 0.002;
const DEPARTURE_ANTICIPATION_RAW = 0.12;
const DEPARTURE_BOUNCE_RAW = 0.30;
const DEPARTURE_LEFT_RAW = 0.72;

type AnchorState = 'static' | 'loading' | 'live' | 'fallback' | 'runtime-fallback';
type StartPhase = 'idle' | 'importing' | 'mounting' | 'blocked';
type HopKind = 'hero' | 'arrival' | 'gallery' | 'card' | 'lens-arrival' | 'guide-arrival' | 'feature-grid-arrival' | 'faq-arrival' | 'cta-arrival';
type JourneyPhase = 'hero' | 'departure' | 'hidden' | 'arrival' | 'arrival-hop' | 'learn'
  | 'learn-departure' | 'gallery-hidden' | 'gallery-reveal' | 'gallery-arrival' | 'gallery' | 'card-hop'
  | 'lens-departure' | 'lens-hidden' | 'lens-reveal' | 'lens-arrival' | 'lens-idle'
  | 'guide-departure' | 'guide-hidden' | 'guide-reveal' | 'guide-arrival' | 'guide-idle'
  | 'feature-grid-departure' | 'feature-grid-hidden' | 'feature-grid-reveal' | 'feature-grid-arrival' | 'feature-grid-idle'
  | 'faq-departure' | 'faq-hidden' | 'faq-reveal' | 'faq-arrival' | 'faq-idle' | 'cta-departure' | 'cta-hidden' | 'cta-reveal' | 'cta-arrival' | 'cta-idle' | 'cta-exit' | 'footer';
type JourneyZone = 'hero' | 'passage' | 'learn' | 'gallery' | 'lens' | 'guide' | 'feature-grid' | 'faq' | 'cta' | 'footer';
type ClipSide = '' | 'top' | 'bottom' | 'none';

function isLensPhase(phase: JourneyPhase | string | null): boolean {
  return phase === 'lens-departure' || phase === 'lens-hidden' || phase === 'lens-reveal'
    || phase === 'lens-arrival' || phase === 'lens-idle';
}

function isGuidePhase(phase: JourneyPhase | string | null): boolean {
  return phase === 'guide-departure' || phase === 'guide-hidden' || phase === 'guide-reveal'
    || phase === 'guide-arrival' || phase === 'guide-idle';
}

function isFeatureGridPhase(phase: JourneyPhase | string | null): boolean {
  return phase === 'feature-grid-departure' || phase === 'feature-grid-hidden'
    || phase === 'feature-grid-reveal' || phase === 'feature-grid-arrival'
    || phase === 'feature-grid-idle';
}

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
  maxScroll: number;
  lens: ProductTabsGeometry | null;
  featureGrid: FeatureGridGeometry | null;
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
  lensQ: number;
  lensDeparture: number;
  guideQ: number;
  guideDeparture: number;
  featureGridQ: number;
  featureGridDeparture: number;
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

function clampAttentionVector(x: number, y: number): { x: number; y: number } {
  const magnitude = Math.hypot(x, y);
  if (magnitude > ATTENTION_LIMIT && magnitude > 0) {
    const scale = ATTENTION_LIMIT / magnitude;
    return { x: x * scale, y: y * scale };
  }
  return { x, y };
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
  const lensSection = document.querySelector<HTMLElement>('[data-product-tabs]');
  const lensShowcase = document.querySelector<HTMLElement>('[data-lens-showcase]');
  const lensAnchor = document.querySelector<HTMLElement>('[data-lens-anchor]');
  const guideSection = document.querySelector<HTMLElement>('[data-how-it-works]');
  const featureGridSection = document.querySelector<HTMLElement>('[data-feature-grid]');
  const featureGridAnchor = document.querySelector<HTMLElement>('[data-feature-grid-anchor]');
  const faqSection = document.querySelector<HTMLElement>('[data-home-faq]');
  const footerLandscape = document.querySelector<HTMLElement>('[data-landscape]');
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
  let updatingJourney = false;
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

  // Product Lens / Curious Inspector state (one live journey; no second runtime).
  let currentAnchorState: AnchorState = 'static';
  let lensArmed = true;
  let lensEpoch: number | null = null;
  let lensArrivalPending = false;
  let lensArrivalStarted = false;
  let lensArrivalSettled = false;
  let lensArrivalSuppressed = false;
  let lensArrivalHops = 0;
  let lensArrivalSettles = 0;
  let lensArrivalBlinks = 0;
  let lensArrivalBlinkRequested = false;
  let lensTabReaction: {
    start: number;
    until: number;
    sequence: number;
    ax: number;
    ay: number;
  } | null = null;
  let lensLastSelectionSequence = -1;
  let lensPointer: { x: number; y: number; t: number } | null = null;
  let lensOwnsPrev = false;
  let lensReactionTimer = 0;
  let lensPointerTimer = 0;
  let lensArrivalTimer = 0;

  // How It Works / Workflow Guide state (fifth destination; same live runtime).
  let boundHowItWorks: HowItWorksAdapter | null = null;
  let unsubscribeHowItWorks: (() => void) | null = null;
  let guideCorridorPrev = false;
  let guideOwned = false;
  let guideArmed = true;
  let guideEpoch: number | null = null;
  let guideArrivalPending = false;
  let guideArrivalStarted = false;
  let guideArrivalSettled = false;
  let guideArrivalSuppressed = false;
  let guideArrivalHops = 0;
  let guideArrivalSettles = 0;
  let guideArrivalBlinks = 0;
  let guideArrivalBlinkRequested = false;
  let guideArrivalTimer = 0;
  let guideScenarioReaction: {
    start: number;
    until: number;
    sequence: number;
    scenarioAx: number;
    scenarioAy: number;
    stepAx: number;
    stepAy: number;
  } | null = null;
  let guideReactionTimer = 0;
  let guidePointer: { x: number; y: number; t: number } | null = null;
  let guidePointerTimer = 0;
  let guideProudUntil = 0;
  let guideProudTimer = 0;
  let guideLastEventSequence = -1;

  // Bento Explorer / Feature Grid state (sixth destination; same live runtime).
  let boundFeatureGrid: FeatureGridAdapter | null = null;
  let unsubscribeFeatureGrid: (() => void) | null = null;
  let featureGridCorridorPrev = false;
  let featureGridOwned = false;
  let featureGridArmed = true;
  let featureGridEpoch: number | null = null;
  let featureGridEpochPassage = -1;
  let featureGridPassage = 0;
  let featureGridArrivalPending = false;
  let featureGridArrivalStarted = false;
  let featureGridArrivalSettled = false;
  let featureGridArrivalSuppressed = false;
  let featureGridArrivalHops = 0;
  let featureGridArrivalSettles = 0;
  let featureGridArrivalBlinks = 0;
  let featureGridArrivalBlinkRequested = false;
  let featureGridArrivalTimer = 0;
  let featureGridLean = 0;
  let boundFaq: FaqAdapter | null = null;
  let unsubscribeFaq: (() => void) | undefined;
  let faqPreviousQ: number | null = null;
  let faqPreviousScroll: number | null = null;
  let faqArmed = false;
  let faqHopSettled = true;
  let faqHops = 0;
  let boundFinalCta: FinalCtaAdapter | null = null;
  let unsubscribeFinalCta: (() => void) | undefined;
  let ctaPreviousQ: number | null = null, ctaPreviousScroll: number | null = null;
  let ctaArmed = false, ctaHopSettled = true, ctaHops = 0;


  // Host motion clock freezes for pause / hidden document so transient lens motion resumes cleanly.
  let motionClockFrozenAt: number | null = null;
  let motionClockPausedTotal = 0;
  const freezeMotionClockNow = (
    snapshot: Readonly<MotionSnapshot>,
    suspended = false,
  ): void => {
    const now = performance.now();
    const freeze =
      snapshot.paused || !snapshot.documentVisible || document.hidden || suspended;
    if (freeze && motionClockFrozenAt === null) {
      motionClockFrozenAt = now;
    } else if (!freeze && motionClockFrozenAt !== null) {
      motionClockPausedTotal += now - motionClockFrozenAt;
      motionClockFrozenAt = null;
    }
  };
  const motionNow = (rawNow: number): number =>
    (motionClockFrozenAt !== null ? motionClockFrozenAt : rawNow) - motionClockPausedTotal;

  const setLensHopData = (state: string): void => {
    setData(journeyLayer, 'mascotJourneyLensHop', state);
  };
  const syncLensCounts = (): void => {
    setData(journeyLayer, 'mascotJourneyLensHops', String(lensArrivalHops));
    setData(journeyLayer, 'mascotJourneyLensSettles', String(lensArrivalSettles));
    setData(journeyLayer, 'mascotJourneyLensBlinks', String(lensArrivalBlinks));
  };
  const clearLensReaction = (): void => {
    if (lensReactionTimer) {
      window.clearTimeout(lensReactionTimer);
      lensReactionTimer = 0;
    }
    if (!lensTabReaction) return;
    lensTabReaction = null;
    setData(journeyLayer, 'mascotJourneyLensReaction', 'idle');
    setData(journeyLayer, 'mascotJourneyLensReactionSeq', '0');
  };
  const resetLensArrivalCycle = (arm: boolean): void => {
    if (lensArrivalTimer) {
      window.clearTimeout(lensArrivalTimer);
      lensArrivalTimer = 0;
    }
    lensArmed = arm;
    lensEpoch = null;
    lensArrivalPending = false;
    lensArrivalStarted = false;
    lensArrivalSettled = false;
    lensArrivalSuppressed = false;
    lensArrivalBlinkRequested = false;
    setLensHopData('idle');
  };
  const resetLensTransient = (): void => {
    lensTabReaction = null;
    lensPointer = null;
    if (lensReactionTimer) {
      window.clearTimeout(lensReactionTimer);
      lensReactionTimer = 0;
    }
    if (lensPointerTimer) {
      window.clearTimeout(lensPointerTimer);
      lensPointerTimer = 0;
    }
    setData(journeyLayer, 'mascotJourneyLensReaction', 'idle');
    setData(journeyLayer, 'mascotJourneyLensReactionSeq', '0');
    setData(journeyLayer, 'mascotJourneyLensPointer', 'neutral');
  };

  let layoutObserver: ResizeObserver | null = null;

  const setGuideHopData = (state: string): void => {
    setData(journeyLayer, 'mascotJourneyGuideHop', state);
  };
  const syncGuideCounts = (): void => {
    setData(journeyLayer, 'mascotJourneyGuideHops', String(guideArrivalHops));
    setData(journeyLayer, 'mascotJourneyGuideSettles', String(guideArrivalSettles));
    setData(journeyLayer, 'mascotJourneyGuideBlinks', String(guideArrivalBlinks));
  };
  const clearGuideReactionTimer = (): void => {
    if (guideReactionTimer) {
      window.clearTimeout(guideReactionTimer);
      guideReactionTimer = 0;
    }
  };
  const clearGuideProudTimer = (): void => {
    if (guideProudTimer) {
      window.clearTimeout(guideProudTimer);
      guideProudTimer = 0;
    }
  };
  const clearGuidePointerTimer = (): void => {
    if (guidePointerTimer) {
      window.clearTimeout(guidePointerTimer);
      guidePointerTimer = 0;
    }
  };
  const clearGuideScenarioReaction = (): void => {
    clearGuideReactionTimer();
    if (!guideScenarioReaction) return;
    guideScenarioReaction = null;
    setData(journeyLayer, 'mascotJourneyGuideReaction', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideReactionSeq', '0');
  };
  const clearGuideProud = (): void => {
    clearGuideProudTimer();
    guideProudUntil = 0;
    setData(journeyLayer, 'mascotJourneyGuideProud', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideProudSeq', '0');
  };
  const resetGuideTransient = (): void => {
    clearGuideReactionTimer();
    clearGuideProudTimer();
    clearGuidePointerTimer();
    guideScenarioReaction = null;
    guidePointer = null;
    guideProudUntil = 0;
    setData(journeyLayer, 'mascotJourneyGuideReaction', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideReactionSeq', '0');
    setData(journeyLayer, 'mascotJourneyGuideProud', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideProudSeq', '0');
    setData(journeyLayer, 'mascotJourneyGuidePointer', 'neutral');
  };
  const resetGuideArrivalCycle = (arm: boolean): void => {
    if (guideArrivalTimer) {
      window.clearTimeout(guideArrivalTimer);
      guideArrivalTimer = 0;
    }
    guideArmed = arm;
    guideEpoch = null;
    guideArrivalPending = false;
    guideArrivalStarted = false;
    guideArrivalSettled = false;
    guideArrivalSuppressed = false;
    guideArrivalBlinkRequested = false;
    setGuideHopData('idle');
  };

  const setFeatureGridHopData = (state: string): void => {
    setData(journeyLayer, 'mascotJourneyFeatureGridHop', state);
  };
  const syncFeatureGridCounts = (): void => {
    setData(journeyLayer, 'mascotJourneyFeatureGridHops', String(featureGridArrivalHops));
    setData(journeyLayer, 'mascotJourneyFeatureGridSettles', String(featureGridArrivalSettles));
    setData(journeyLayer, 'mascotJourneyFeatureGridBlinks', String(featureGridArrivalBlinks));
  };
  const resetFeatureGridTransient = (): void => {
    featureGridLean = 0;
    setData(journeyLayer, 'mascotJourneyFeatureGridPointer', 'neutral');
    setData(journeyLayer, 'mascotJourneyFeatureGridCard', 'none');
  };
  const resetFeatureGridArrivalCycle = (arm: boolean): void => {
    if (featureGridArrivalTimer) {
      window.clearTimeout(featureGridArrivalTimer);
      featureGridArrivalTimer = 0;
    }
    featureGridPassage += 1;
    featureGridArmed = arm;
    featureGridEpoch = null;
    featureGridEpochPassage = -1;
    featureGridArrivalPending = false;
    featureGridArrivalStarted = false;
    featureGridArrivalSettled = false;
    featureGridArrivalSuppressed = false;
    featureGridArrivalBlinkRequested = false;
    setFeatureGridHopData('idle');
  };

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
    currentAnchorState = state;
    if (galleryAnchor) setData(galleryAnchor, 'galleryMascotState', state);
    const lens = getProductTabsAdapter();
    if (lens) {
      lens.setMascotState(state);
      if (state !== 'live') lens.setJourneyState(null, false);
    } else if (lensAnchor) {
      setData(lensAnchor, 'lensMascotState', state);
    }
    if (galleryAnchor && state !== 'live') getGalleryAdapter()?.setJourneyState(null, false);
    const guide = getHowItWorksAdapter();
    if (guide) {
      guide.setMascotState(state);
      if (state !== 'live') guide.setJourneyState(null, false);
    }
    getFaqAdapter()?.setMascotState(state);
    getFinalCtaAdapter()?.setMascotState(state);
    const featureGrid = getFeatureGridAdapter();
    if (featureGrid) {
      featureGrid.setMascotState(state);
      if (state !== 'live') featureGrid.setJourneyState(null, false);
    } else if (featureGridAnchor) {
      setData(featureGridAnchor, 'featureGridMascotState', state);
    }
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
    const lens = getProductTabsAdapter();
    return (snapshot.heroVisible && inViewport(hero)) || inViewport(learnCard) ||
      inViewport(learnAnchor) || (!!gallery && inViewport(gallery.stage)) ||
      (!!lens && (inViewport(lens.section) || inViewport(lens.frame))) ||
      (!!lensShowcase && inViewport(lensShowcase)) ||
      (!!lensSection && inViewport(lensSection)) ||
      (!!guideSection && inViewport(guideSection)) ||
      (!!featureGridSection && inViewport(featureGridSection)) ||
      (!!featureGridAnchor && inViewport(featureGridAnchor)) ||
      (!!faqSection && inViewport(faqSection)) ||
      (!!getFinalCtaAdapter() && inViewport(getFinalCtaAdapter()!.section)) ||
      (!!footerLandscape && inViewport(footerLandscape));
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
    const lens = getProductTabsAdapter()?.getGeometry() ?? null;
    const featureGrid = getFeatureGridAdapter()?.getGeometry() ?? null;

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
      maxScroll,
      lens,
      featureGrid,
    };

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

  const syncRuntimeVisibleWidth = (visibleWidth: number): void => {
    if (!runtime || visibleWidth <= 0) return;
    if (Math.abs(visibleWidth - lastRuntimeVisibleWidth) <= 0.5) return;
    lastRuntimeVisibleWidth = visibleWidth;
    try {
      runtime.setSize(visibleWidth);
    } catch {
      /* runtime resize is best-effort while context is recovering */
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
    getFaqAdapter()?.clearAttention();
    getFinalCtaAdapter()?.clearAttention();
    ctaPreviousQ = null; ctaPreviousScroll = null; ctaArmed = false; ctaHopSettled = true; ctaHops = 0;
    faqPreviousQ = null; faqPreviousScroll = null; faqArmed = false; faqHopSettled = true; faqHops = 0;
    learnPointer = null;
    arrivalHops = 0;
    arrivalSettles = 0;
    arrivalBlinks = 0;
    arrivalHopState = 'idle';
    lensArrivalHops = 0;
    lensArrivalSettles = 0;
    lensArrivalBlinks = 0;
    lensOwnsPrev = false;
    resetLensArrivalCycle(true);
    resetLensTransient();
    guideCorridorPrev = false;
    guideOwned = false;
    guideArrivalHops = 0;
    guideArrivalSettles = 0;
    guideArrivalBlinks = 0;
    guideLastEventSequence = -1;
    resetGuideArrivalCycle(true);
    resetGuideTransient();
    syncGuideCounts();
    featureGridCorridorPrev = false;
    featureGridOwned = false;
    featureGridArrivalHops = 0;
    featureGridArrivalSettles = 0;
    featureGridArrivalBlinks = 0;
    resetFeatureGridArrivalCycle(true);
    resetFeatureGridTransient();
    syncFeatureGridCounts();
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
    setData(journeyLayer, 'mascotJourneyLensDeparture', '0.0000');
    setData(journeyLayer, 'mascotJourneyLensQ', '0.0000');
    setData(journeyLayer, 'mascotJourneyLensHop', 'idle');
    setData(journeyLayer, 'mascotJourneyLensHops', '0');
    setData(journeyLayer, 'mascotJourneyLensSettles', '0');
    setData(journeyLayer, 'mascotJourneyLensBlinks', '0');
    setData(journeyLayer, 'mascotJourneyLensReaction', 'idle');
    setData(journeyLayer, 'mascotJourneyLensReactionSeq', '0');
    setData(journeyLayer, 'mascotJourneyGuideDeparture', '0.0000');
    setData(journeyLayer, 'mascotJourneyGuideQ', '0.0000');
    setData(journeyLayer, 'mascotJourneyGuideHop', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideHops', '0');
    setData(journeyLayer, 'mascotJourneyGuideSettles', '0');
    setData(journeyLayer, 'mascotJourneyGuideBlinks', '0');
    setData(journeyLayer, 'mascotJourneyGuideReaction', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideReactionSeq', '0');
    setData(journeyLayer, 'mascotJourneyGuideProud', 'idle');
    setData(journeyLayer, 'mascotJourneyGuideProudSeq', '0');
    setData(journeyLayer, 'mascotJourneyGuidePointer', 'neutral');
    setData(journeyLayer, 'mascotJourneyFeatureGridDeparture', '0.0000');
    setData(journeyLayer, 'mascotJourneyFeatureGridQ', '0.0000');
    setData(journeyLayer, 'mascotJourneyFeatureGridHop', 'idle');
    setData(journeyLayer, 'mascotJourneyFeatureGridHops', '0');
    setData(journeyLayer, 'mascotJourneyFeatureGridSettles', '0');
    setData(journeyLayer, 'mascotJourneyFeatureGridBlinks', '0');
    setData(journeyLayer, 'mascotJourneyFeatureGridPointer', 'neutral');
    setData(journeyLayer, 'mascotJourneyFeatureGridCard', 'none');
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
    if (!state.visible || snapshot.paused) {
      // Adapter attention is cleared while paused; mirror the neutral label
      // without advancing the frozen runtime pose until resume.
      if (snapshot.paused) {
        setData(journeyLayer, 'mascotJourneyAttention', 'neutral');
      }
      return;
    }
    const layout = journeyLayout;
    if (!layout) return;

    const guideAdapter = isGuidePhase(state.phase)
      ? boundHowItWorks ?? getHowItWorksAdapter()
      : null;
    const featureGridAdapter = isFeatureGridPhase(state.phase)
      ? boundFeatureGrid ?? getFeatureGridAdapter()
      : null;
    const stageCenterX = state.stageDocLeft + state.side / 2 - window.scrollX;
    const stageCenterY = state.stageDocTop + state.side / 2 - window.scrollY;
    const guideRadius = Math.max(
      1,
      (state.side * NEUTRAL_VISIBLE_FRACTION) / 2,
    );
    const guideTargetFromRect = (
      rect: DOMRect | null,
    ): { x: number; y: number } | null => {
      if (!rect) return null;
      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const left = Math.max(0, rect.left);
      const right = Math.min(vw, rect.right);
      const top = Math.max(0, rect.top);
      const bottom = Math.min(vh, rect.bottom);
      if (right <= left || bottom <= top) return null;
      return clampAttentionVector(
        (left + (right - left) / 2 - stageCenterX) / guideRadius,
        -(top + (bottom - top) / 2 - stageCenterY) / guideRadius,
      );
    };

    let expression: ExpressionName = 'neutral';
    let attentionX: number | null = null;
    let attentionY = 0;
    let attentionModeOverride: 'neutral' | 'host' | 'scripted' | null = null;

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
    } else if (state.phase === 'lens-departure') {
      expression = 'focused';
      attentionX = state.lensDeparture < LENS_DEPARTURE_CONCEAL_START ? 0.45 : 0;
      attentionY = state.lensDeparture < LENS_DEPARTURE_CONCEAL_START ? -1 : -0.35;
    } else if (state.phase === 'lens-reveal') {
      expression = state.lensQ < 0.42 ? 'discovery' : 'curious';
      attentionX = 0;
      attentionY = state.lensQ < 0.42 ? 1 : 0.25;
    } else if (state.phase === 'lens-arrival') {
      const clock = motionNow(performance.now());
      const lt = lensEpoch === null ? 0 : clock - lensEpoch;
      expression = 'curious';
      attentionX = 0;
      attentionY = lt < 345 ? 1 : -1;
    } else if (state.phase === 'lens-idle') {
      const clock = motionNow(performance.now());
      if (lensTabReaction && clock < lensTabReaction.until) {
        expression = 'curious';
        attentionX = lensTabReaction.ax;
        attentionY = lensTabReaction.ay;
      } else if (lensPointer && clock - lensPointer.t < LENS_IDLE_POINTER_MS) {
        expression = 'curious';
        const centerX = state.stageDocLeft + state.side / 2 - window.scrollX;
        const centerY = state.stageDocTop + state.side / 2 - window.scrollY;
        const radius = Math.max(
          1,
          (state.side * NEUTRAL_VISIBLE_FRACTION) / 2,
        );
        attentionX = clamp(
          (lensPointer.x - centerX) / radius,
          -ATTENTION_LIMIT,
          ATTENTION_LIMIT,
        );
        attentionY = clamp(
          -(lensPointer.y - centerY) / radius,
          -ATTENTION_LIMIT,
          ATTENTION_LIMIT,
        );
      } else {
        expression = 'neutral';
      }
    } else if (state.phase === 'guide-departure') {
      expression = 'focused';
      attentionX = 0.2;
      attentionY = -0.95;
    } else if (state.phase === 'guide-reveal') {
      expression = state.guideQ < 0.46 ? 'discovery' : 'curious';
      attentionX = state.guideQ < 0.5 ? -0.38 : 0.26;
      attentionY = state.guideQ < 0.5 ? -0.42 : 0.12;
    } else if (state.phase === 'guide-arrival') {
      expression = 'curious';
      const stepTarget = guideTargetFromRect(
        guideAdapter?.getActiveStepDemoRect() ?? null,
      );
      if (stepTarget) {
        attentionX = stepTarget.x * 0.6;
        attentionY = stepTarget.y * 0.6;
      } else {
        attentionX = 0;
        attentionY = 0.5;
      }
    } else if (state.phase === 'guide-idle') {
      const clock = motionNow(performance.now());
      const quiet = snapshot.motionMode !== 'expressive';
      const stepIndex = guideAdapter?.getState().step ?? 0;
      const stepTarget = guideTargetFromRect(
        guideAdapter?.getActiveStepDemoRect() ?? null,
      );
      const pointerFresh =
        !!guidePointer && clock - guidePointer.t < GUIDE_IDLE_POINTER_MS;
      const pointerTarget = pointerFresh && guidePointer
        ? clampAttentionVector(
            (guidePointer.x - stageCenterX) / guideRadius,
            -(guidePointer.y - stageCenterY) / guideRadius,
          )
        : null;
      let target: { x: number; y: number } | null = null;
      expression = 'neutral';
      if (quiet) {
        // Quiet: ambient/idle only; no choreography reactions or step tilt.
        // Direct pointer attention from the visitor remains allowed.
        if (pointerTarget) {
          expression = 'curious';
          target = pointerTarget;
        }
      } else {
        expression = stepIndex === 1 ? 'focused' : 'curious';
        target = stepTarget;
        if (guideScenarioReaction && clock < guideScenarioReaction.until) {
          const span = Math.max(
            1,
            guideScenarioReaction.until - guideScenarioReaction.start,
          );
          const firstPhase =
            clock < guideScenarioReaction.start + span * 0.42;
          target = firstPhase
            ? {
                x: guideScenarioReaction.scenarioAx,
                y: guideScenarioReaction.scenarioAy,
              }
            : { x: guideScenarioReaction.stepAx, y: guideScenarioReaction.stepAy };
          expression = firstPhase
            ? 'curious'
            : stepIndex === 1
              ? 'focused'
              : 'curious';
        } else if (guideProudUntil > clock) {
          expression = 'proud';
          target = stepTarget ?? { x: 0, y: 0 };
        } else if (pointerTarget) {
          target = pointerTarget;
        }
      }
      if (target) {
        attentionX = target.x;
        attentionY = target.y;
      }
    } else if (state.phase === 'feature-grid-departure') {
      expression = 'focused';
      attentionX = 0.2;
      attentionY = -0.95;
    } else if (state.phase === 'feature-grid-reveal') {
      expression = state.featureGridQ < 0.46 ? 'discovery' : 'curious';
      attentionX = state.featureGridQ < 0.5 ? -0.25 : 0.15;
      attentionY = state.featureGridQ < 0.5 ? -0.5 : 0.1;
    } else if (state.phase === 'feature-grid-arrival' || state.phase === 'feature-grid-idle') {
      const attentionNow = featureGridAdapter?.getAttention() ?? null;
      if (attentionNow) {
        expression = 'curious';
        const target = clampAttentionVector(
          (attentionNow.docCenterX - window.scrollX - stageCenterX) / guideRadius,
          -(attentionNow.docCenterY - window.scrollY - stageCenterY) / guideRadius,
        );
        attentionX = target.x;
        attentionY = target.y;
        attentionModeOverride = 'host';
      } else if (state.phase === 'feature-grid-arrival') {
        expression = 'curious';
        attentionX = 0;
        attentionY = -0.25;
      } else {
        expression = 'neutral';
      }
    } else if (state.phase === 'faq-idle' || state.phase === 'cta-idle') {
      const target = state.phase === 'cta-idle' ? getFinalCtaAdapter()?.getAttention() : getFaqAdapter()?.getAttention();
      expression = target ? 'curious' : 'neutral';
      if (target && snapshot.motionMode === 'expressive') {
        const vector = clampAttentionVector(
          (target.x - window.scrollX - stageCenterX) / guideRadius,
          -(target.y - window.scrollY - stageCenterY) / guideRadius,
        );
        attentionX = vector.x; attentionY = vector.y;
        attentionModeOverride = 'host';
      }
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
        attentionModeOverride ??
          (attentionX === null ? 'neutral' : 'scripted'),
      );
    }
  };

  const requestHop = (
    instance: MascotRuntime,
    kind: HopKind,
    duration = 780,
    followGaze = false,
  ): boolean => {
    const previousRequest = requestedHopKind;
    requestedHopKind = kind;
    let ok = false;
    try {
      ok = instance.hop({
        playbackRate: 780 / duration,
        followGaze: followGaze || kind === 'card',
      });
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
    if (kind === 'lens-arrival') {
      lensArrivalHops += 1;
      syncLensCounts();
      setLensHopData('hopstart');
    }
    if (kind === 'guide-arrival') {
      guideArrivalHops += 1;
      syncGuideCounts();
      setGuideHopData('hopstart');
    }
    if (kind === 'feature-grid-arrival') {
      featureGridArrivalHops += 1;
      syncFeatureGridCounts();
      setFeatureGridHopData('hopstart');
    }
    if (kind === 'cta-arrival') {
      ctaHops += 1;
      setData(journeyLayer, 'mascotJourneyCtaHops', String(ctaHops));
    }
    if (kind === 'faq-arrival') {
      faqHops += 1;
      setData(journeyLayer, 'mascotJourneyFaqHops', String(faqHops));
    }
    return ok;
  };

  const maybeRequestLensBlink = (instance: MascotRuntime): void => {
    if (
      lensArrivalBlinkRequested ||
      !lensArrivalStarted ||
      !lensArrivalSettled ||
      lensArrivalSuppressed
    ) {
      return;
    }
    if (
      disposed ||
      runtime !== instance ||
      !liveReady ||
      instance.getMode() !== 'live' ||
      !instance.isReady() ||
      instance.getStats().suspended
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
    lensArrivalBlinkRequested = true;
    try {
      instance.requestBlink('both');
    } catch {
      lensArrivalBlinkRequested = false;
      return;
    }
    lensArrivalBlinks += 1;
    syncLensCounts();
  };

  const maybeRequestGuideBlink = (instance: MascotRuntime): void => {
    if (
      guideArrivalBlinkRequested ||
      !guideArrivalStarted ||
      !guideArrivalSettled ||
      guideArrivalSuppressed
    ) {
      return;
    }
    if (
      disposed ||
      runtime !== instance ||
      !liveReady ||
      instance.getMode() !== 'live' ||
      !instance.isReady() ||
      instance.getStats().suspended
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
    guideArrivalBlinkRequested = true;
    try {
      instance.requestBlink('both');
    } catch {
      guideArrivalBlinkRequested = false;
      return;
    }
    guideArrivalBlinks += 1;
    syncGuideCounts();
  };

  const maybeRequestFeatureGridBlink = (instance: MascotRuntime): void => {
    if (
      featureGridArrivalBlinkRequested ||
      !featureGridArrivalStarted ||
      !featureGridArrivalSettled ||
      featureGridArrivalSuppressed ||
      !featureGridCorridorPrev ||
      featureGridEpochPassage !== featureGridPassage
    ) {
      return;
    }
    if (
      disposed ||
      runtime !== instance ||
      !liveReady ||
      instance.getMode() !== 'live' ||
      !instance.isReady() ||
      instance.getStats().suspended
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
    featureGridArrivalBlinkRequested = true;
    try {
      instance.requestBlink('both');
    } catch {
      featureGridArrivalBlinkRequested = false;
      return;
    }
    featureGridArrivalBlinks += 1;
    syncFeatureGridCounts();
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

  const updateJourneyInner = (now: number, forceRefresh = false): void => {
    if (disposed) return;
    if (forceRefresh) geometryDirty = true;
    if (geometryDirty || !journeyLayout || !geometry) refreshLayout();
    const layout = journeyLayout;
    const instance = runtime;
    if (!layout) return;
    const ctaAdapter = getFinalCtaAdapter();
    const ctaGeom = ctaAdapter?.getGeometry();
    const ctaFaq = getFaqAdapter()?.getGeometry();
    const gridForCta = getFeatureGridAdapter()?.getGeometry();
    const ctaScroll = window.scrollY || 0;
    const faqDepartureEndForCta = gridForCta
      ? gridForCta.destinationCardDocTop - layout.vh * .54 + Math.max(130, layout.vh * .26) : Infinity;
    const faqRevealEndForCta = ctaFaq ? Math.max(ctaFaq.sectionTop - layout.vh * .86, faqDepartureEndForCta + 24) + Math.max(125, layout.vh * .53, ctaFaq.ledgeY - layout.vh * .91 - Math.max(ctaFaq.sectionTop - layout.vh * .86, faqDepartureEndForCta + 24)) : Infinity;
    const ctaDepartureStart = ctaFaq ? Math.max(ctaFaq.anchorTop - layout.vh * .25, faqRevealEndForCta + 24) : Infinity;
    const ctaDepartureSpan = Math.max(130, layout.vh * .25);
    const ctaDepartureRaw = clamp((ctaScroll-ctaDepartureStart)/ctaDepartureSpan,0,1);
    const ctaRevealStart = ctaGeom ? Math.max(ctaGeom.floorY-layout.vh*.90,ctaDepartureStart+ctaDepartureSpan+24) : Infinity;
    const ctaRevealSpan = Math.max(125,layout.vh*.22);
    const ctaQ = smoothstepValue((ctaScroll-ctaRevealStart)/ctaRevealSpan);
    // Reserve a complete concealment before the existing footer handoff even
    // when a tall viewport reaches the document end earlier than the lab does.
    const ctaExitEnd = ctaGeom ? Math.min(layout.maxScroll, ctaGeom.floorY-layout.vh*.25+Math.max(130,layout.vh*.22)) : Infinity;
    const ctaExitSpan = Math.max(1,Math.min(Math.max(130,layout.vh*.22),ctaExitEnd-(ctaRevealStart+ctaRevealSpan+24)));
    const ctaExitStart = ctaExitEnd-ctaExitSpan;
    const ctaExit = smoothstepValue((ctaScroll-ctaExitStart)/ctaExitSpan);
    const ctaPlaced = !!ctaGeom && !!ctaFaq && ctaDepartureRaw > .0001;
    const ctaFooterEligible = !ctaGeom || ctaExit >= .9999;
    setData(journeyLayer, 'mascotFooterEligible', String(ctaFooterEligible));
    ctaAdapter?.setFooterOwner(ctaFooterEligible);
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
    const lensAdapter = getProductTabsAdapter();
    const lensGeom = layout.lens;
    const galleryStageTop = g && gallery ? gallery.getStageDocTop(scrollY) : 0;
    const galleryStageBottom = g && gallery
      ? gallery.getStageDocTop(layout.maxScroll) + g.stageHeight
      : 0;
    const departureStart = galleryStageBottom - layout.vh * LENS_DEPARTURE_VIEWPORT_FRACTION;
    const departureSpan = Math.max(
      LENS_DEPARTURE_WINDOW_MIN,
      layout.vh * LENS_DEPARTURE_WINDOW_FACTOR,
    );
    const lensDeparture =
      g && gallery
        ? clamp((scrollY - departureStart) / departureSpan, 0, 1)
        : 0;
    // Tall viewports can expose the frame before the card has concealed the
    // mascot. Keep a hidden interval on both passes and fit the remaining rise.
    const revealStart = Math.max(
      (lensGeom?.frameDocTop ?? 0) - layout.vh * LENS_REVEAL_VIEWPORT_FRACTION,
      departureStart + departureSpan + 24,
    );
    const revealSpan = Math.max(1, Math.min(
      layout.vh * LENS_REVEAL_SPAN_FACTOR,
      layout.maxScroll - revealStart,
    ));
    const lensQ = lensGeom
      ? smoothstepValue((scrollY - revealStart) / revealSpan)
      : 0;
    const lensOwns = !!(
      onward &&
      lensGeom &&
      lensAdapter &&
      gallery &&
      g &&
      lensDeparture > LENS_DEPARTURE_EPSILON
    );
    if (lensOwns && !lensOwnsPrev && gallery) {
      // Cancel any in-flight/requested card hop and bump its generation before
      // the departure reads the occupied card, so no stale card hop can resume.
      gallery.invalidateHops();
    }
    const lensInitial = lensOwns && journeyState === null && lensQ >= LENS_REVEAL_TRIGGER_Q;

    // How It Works guide geometry: departure begins when the real Product
    // Lens frame top crosses 42% of the viewport; reveal starts near 92% and
    // fits the remaining document scroll so full reveal is reachable at the
    // real document end without any artificial trailing spacer.
    const guideAdapter = getHowItWorksAdapter();
    const guideGeom = guideAdapter?.getGeometry() ?? null;
    const guideVisibleWidth = guideGeom ? guideGeom.guideVisibleWidth : 0;
    const guideSide = guideVisibleWidth > 0
      ? guideVisibleWidth / NEUTRAL_VISIBLE_FRACTION
      : 0;
    const guideDepartureWindow = Math.max(
      GUIDE_DEPARTURE_WINDOW_MIN,
      layout.vh * GUIDE_DEPARTURE_WINDOW_FACTOR,
    );
    const guideDepartureRaw = guideGeom && lensGeom
      ? clamp(
          (
            layout.vh * GUIDE_DEPARTURE_VIEWPORT_FRACTION -
            (lensGeom.frameDocTop - scrollY)
          ) / guideDepartureWindow,
          0,
          1,
        )
      : 0;
    const guideDeparture = smoothstepValue(guideDepartureRaw);
    const guideDepartureEndDoc = lensGeom
      ? lensGeom.frameDocTop -
        layout.vh * GUIDE_DEPARTURE_VIEWPORT_FRACTION +
        guideDepartureWindow
      : 0;
    const guideReferenceStart = guideGeom
      ? guideGeom.selectorDocTop - layout.vh * GUIDE_REVEAL_VIEWPORT_FRACTION
      : 0;
    const guideMinimumStart = Math.max(0, guideDepartureEndDoc + 24);
    let guideRevealStart = guideGeom
      ? Math.max(guideReferenceStart, guideMinimumStart)
      : 0;
    if (guideGeom && guideRevealStart > layout.maxScroll - 1) {
      guideRevealStart = Math.max(
        0,
        Math.min(guideReferenceStart, layout.maxScroll - 1),
      );
    }
    const guideRevealSpan = guideGeom
      ? Math.max(
          1,
          Math.min(
            layout.vh * GUIDE_REVEAL_SPAN_FACTOR,
            layout.maxScroll - guideRevealStart,
          ),
        )
      : 1;
    const guideQ = guideGeom
      ? smoothstepValue((scrollY - guideRevealStart) / guideRevealSpan)
      : 0;
    const guideCorridor = !!(
      guideAdapter &&
      guideGeom &&
      lensGeom &&
      guideDeparture > GUIDE_DEPARTURE_EPSILON
    );
    const guideInitial =
      guideCorridor &&
      journeyState === null &&
      guideQ >= GUIDE_REVEAL_TRIGGER_Q;

    // Bento Explorer geometry (Concept 02): depart from the actual Workflow
    // Guide anchor when the scenario-selector top approaches 25% of the
    // viewport; reveal above the actual destination card (desktop Card 04,
    // tablet/mobile first card) after a fully concealed passage. Reachable
    // document scroll limits the reveal span rather than adding a spacer.
    const featureGridAdapter = getFeatureGridAdapter();
    const featureGridGeom = featureGridAdapter?.getGeometry() ?? layout.featureGrid;
    const featureGridDepartureWindow = Math.max(
      FEATURE_GRID_DEPARTURE_WINDOW_MIN,
      layout.vh * FEATURE_GRID_DEPARTURE_WINDOW_FACTOR,
    );
    const featureGridDepartureRaw = featureGridGeom && guideGeom
      ? clamp(
          (
            layout.vh * FEATURE_GRID_DEPARTURE_VIEWPORT_FRACTION -
            (guideGeom.selectorDocTop - scrollY)
          ) / featureGridDepartureWindow,
          0,
          1,
        )
      : 0;
    const featureGridDeparture = smoothstepValue(featureGridDepartureRaw);
    const featureGridDepartureEndDoc = guideGeom
      ? guideGeom.selectorDocTop -
        layout.vh * FEATURE_GRID_DEPARTURE_VIEWPORT_FRACTION +
        featureGridDepartureWindow
      : 0;
    let featureGridRevealStart = 0;
    let featureGridRevealSpan = 1;
    if (featureGridGeom && guideGeom) {
      const minimumStart =
        featureGridDepartureEndDoc + Math.max(48, layout.vh * 0.06);
      const referenceStart = Math.max(
        featureGridGeom.destinationCardDocTop -
          layout.vh * FEATURE_GRID_REVEAL_VIEWPORT_FRACTION,
        minimumStart,
      );
      featureGridRevealStart = referenceStart;
      if (featureGridRevealStart > layout.maxScroll - 1) {
        featureGridRevealStart = Math.max(
          0,
          Math.min(referenceStart, layout.maxScroll - 1),
        );
      }
      const desiredSpan = Math.max(
        FEATURE_GRID_REVEAL_SPAN_MIN,
        layout.vh * FEATURE_GRID_REVEAL_SPAN_FACTOR,
      );
      featureGridRevealSpan = Math.max(
        1,
        Math.min(desiredSpan, layout.maxScroll - featureGridRevealStart),
      );
    }
    const featureGridQ = featureGridGeom && guideGeom
      ? smoothstepValue(
          (scrollY - featureGridRevealStart) / featureGridRevealSpan,
        )
      : 0;
    const featureGridCorridor = !!(
      featureGridAdapter &&
      featureGridGeom &&
      guideGeom &&
      featureGridDepartureRaw > FEATURE_GRID_DEPARTURE_EPSILON
    );
    const featureGridInitial =
      featureGridCorridor &&
      journeyState === null &&
      featureGridQ >= FEATURE_GRID_REVEAL_TRIGGER_Q;

    const faqAdapter = getFaqAdapter();
    const faqGeom = faqAdapter?.getGeometry();
    const faqDepartureSpan = Math.max(130, layout.vh * .26);
    const faqDepartureStart = featureGridGeom
      ? featureGridGeom.destinationCardDocTop - layout.vh * .54 : Infinity;
    const faqDepartureRaw = faqGeom && featureGridGeom
      ? clamp((scrollY - faqDepartureStart) / faqDepartureSpan, 0, 1) : 0;
    const faqDeparture = smoothstepValue(faqDepartureRaw);
    const faqRevealStart = faqGeom
      ? Math.max(faqGeom.sectionTop - layout.vh * .86, faqDepartureStart + faqDepartureSpan + 24) : Infinity;
    // Ledge must be on screen at settle, including tall desktop viewports.
    const faqRevealSpan = faqGeom
      ? Math.max(125, layout.vh * .53, faqGeom.ledgeY - layout.vh * .91 - faqRevealStart) : 1;
    const faqQ = smoothstepValue((scrollY - faqRevealStart) / faqRevealSpan);
    const faqPlaced = !!faqGeom && !!featureGridGeom && faqDepartureRaw > .0001;
    const footerOwns = ctaFooterEligible && !!faqGeom && faqPlaced && faqGeom.footerTop < scrollY + layout.vh && faqGeom.footerBottom > scrollY;

    let side = layout.side;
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
      } else if (q > 0 && (lensGeom || edge - scrollY > g.headerHeight)) {
        // The card can pass under the header before its bottom reaches the
        // Lens departure threshold. Keep the occupied anchor and consumed
        // entrance through that gap, including on a slow reverse pass.
        if (edge - scrollY <= g.headerHeight) galleryArrived = true;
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

    // Product Lens / Curious Inspector ownership (Concept 01). Once the
    // gallery stage bottom passes ~62% of the viewport, the single mascot
    // leaves the actually occupied card, conceals behind its real top edge,
    // moves offscreen only while hidden, and reveals at the Lens showcase
    // anchor (neutral ground contact aligned to the frame top edge).
    if (lensOwns && lensGeom && gallery && g) {
      clipTop = 0;
      clipBottom = 0;
      visible = true;
      if (lensDeparture < 1) {
        phaseNow = 'lens-departure';
        const occupied = gallery.getOccupiedCard(now, scrollY, heroWidth);
        const visual = gallery.getHopVisual(now);
        const anchorLeft =
          occupied?.anchorDocLeft ??
          gallery.getCardAnchorDocLeft(visual.position, heroWidth);
        const cardTop =
          occupied?.cardDocTop ?? galleryStageTop + (g.cardTopOffset ?? 0);
        const conceal = smoothstepValue(
          (lensDeparture - LENS_DEPARTURE_CONCEAL_START) /
            (1 - LENS_DEPARTURE_CONCEAL_START),
        );
        stageLeft = anchorLeft - (side - heroWidth) / 2;
        stageTop =
          cardTop - heroHeight + layout.stageTopOffset + heroHeight * conceal;
        if (lastSnapshotMode === 'expressive') {
          tilt = LENS_DEPARTURE_LEAN_DEG * Math.sin(Math.PI * lensDeparture);
          if (lensDeparture < LENS_DEPARTURE_LIFT_END) {
            stageTop -=
              heroHeight *
              LENS_DEPARTURE_LIFT_RATIO *
              Math.sin(
                Math.PI *
                  clamp(lensDeparture / LENS_DEPARTURE_LIFT_END, 0, 1),
              );
          }
        }
        plane = cardTop;
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - plane, 0, side);
        if (clipBottom >= side - 0.1) visible = false;
      } else if (lensQ > 0) {
        phaseNow = 'lens-reveal';
        stageLeft = lensGeom.anchorDocLeft - (side - lensGeom.anchorWidth) / 2;
        stageTop =
          lensGeom.anchorDocTop +
          layout.stageTopOffset +
          lensGeom.anchorHeight * (1 - lensQ);
        plane = lensGeom.frameDocTop;
        clipSide = 'bottom';
        clipBottom = clamp(
          stageTop + side - lensGeom.frameDocTop,
          0,
          side,
        );
        if (clipBottom >= side - 0.1) visible = false;
      } else {
        phaseNow = 'lens-hidden';
        visible = false;
        stageLeft = OFFSCREEN_STAGE_X - side;
        stageTop = 0;
        clipTop = side;
        clipBottom = 0;
        clipSide = 'none';
      }
    }

    // Workflow Guide (fifth destination): depart from the actual Product Lens
    // anchor at its unchanged 110px/80px size, concealed behind the real lens
    // frame top; swap anchor/size only during the hidden passage, then reveal
    // 96px/72px behind the scenario-selector top edge. Reverse mirrors the
    // concealment without disturbing Liquid Selection or prior arrivals.
    const guidePlaced = guideCorridor && !!guideGeom && !featureGridCorridor;
    if (guidePlaced && guideGeom) {
      clipTop = 0;
      clipBottom = 0;
      visible = true;
      if (guideDeparture < 1) {
        phaseNow = 'guide-departure';
        side = layout.side;
        stageLeft = lensGeom!.anchorDocLeft - (side - lensGeom!.anchorWidth) / 2;
        stageTop =
          lensGeom!.anchorDocTop +
          layout.stageTopOffset +
          guideDeparture * side * GUIDE_DEPARTURE_TRANSLATION_FACTOR;
        plane = lensGeom!.frameDocTop;
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - plane, 0, side);
        if (clipBottom >= side - 0.1) visible = false;
      } else if (guideQ > 0) {
        phaseNow = 'guide-reveal';
        side = guideSide > 0 ? guideSide : layout.side;
        stageLeft = guideGeom.anchorDocLeft - (side - guideGeom.anchorWidth) / 2;
        const guideBaseTop =
          guideGeom.anchorDocTop - guideGeom.guideVisibleWidth * GUIDE_STAGE_TOP_FACTOR;
        stageTop =
          guideBaseTop +
          (1 - guideQ) * side * GUIDE_DEPARTURE_TRANSLATION_FACTOR;
        plane = guideGeom.selectorDocTop;
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - plane, 0, side);
        if (clipBottom >= side - 0.1) visible = false;
      } else {
        phaseNow = 'guide-hidden';
        side = guideSide > 0 ? guideSide : layout.side;
        visible = false;
        stageLeft = OFFSCREEN_STAGE_X - side;
        stageTop = 0;
        clipTop = side;
        clipBottom = 0;
        clipSide = 'none';
      }
    }

    // Bento Explorer (sixth destination): depart from the actual Workflow
    // Guide anchor, conceal geometrically behind the scenario-selector top,
    // transfer while hidden, then reveal from above the actual destination
    // card top (Card 04 desktop, first card tablet/mobile). The live framing
    // keeps the approved 96px/72px visible silhouette width.
    const featureGridPlaced = featureGridCorridor && !!featureGridGeom && !faqPlaced;
    if (featureGridPlaced && featureGridGeom) {
      clipTop = 0;
      clipBottom = 0;
      visible = true;
      const gridSide =
        featureGridGeom.anchorVisibleWidth > 0
          ? featureGridGeom.anchorVisibleWidth / NEUTRAL_VISIBLE_FRACTION
          : layout.side;
      if (featureGridDepartureRaw < 1) {
        phaseNow = 'feature-grid-departure';
        side = guideSide > 0 ? guideSide : layout.side;
        const guideBaseTop =
          guideGeom!.anchorDocTop -
          guideGeom!.anchorWidth * GUIDE_STAGE_TOP_FACTOR;
        stageLeft =
          guideGeom!.anchorDocLeft - (side - guideGeom!.anchorWidth) / 2;
        stageTop =
          guideBaseTop +
          featureGridDeparture *
            guideGeom!.anchorHeight *
            FEATURE_GRID_DEPARTURE_TRANSLATION_FACTOR;
        plane = guideGeom!.selectorDocTop;
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - plane, 0, side);
      } else if (featureGridQ > 0) {
        phaseNow = 'feature-grid-reveal';
        side = gridSide;
        const gridBaseTop =
          featureGridGeom.anchorDocTop -
          featureGridGeom.anchorWidth * GUIDE_STAGE_TOP_FACTOR;
        stageLeft =
          featureGridGeom.anchorDocLeft -
          (side - featureGridGeom.anchorWidth) / 2;
        stageTop =
          gridBaseTop +
          (1 - featureGridQ) *
            featureGridGeom.anchorHeight *
            FEATURE_GRID_DEPARTURE_TRANSLATION_FACTOR;
        plane = featureGridGeom.destinationCardDocTop;
        clipSide = 'bottom';
        clipBottom = clamp(stageTop + side - plane, 0, side);
        if (clipBottom >= side - 0.1) visible = false;
      } else {
        phaseNow = 'feature-grid-hidden';
        side = gridSide;
        visible = false;
        stageLeft = OFFSCREEN_STAGE_X - side;
        stageTop = 0;
        clipTop = side;
        clipBottom = 0;
        clipSide = 'none';
      }
    }

    if (faqPlaced && faqGeom && featureGridGeom) {
      clipTop = 0; clipBottom = 0; visible = true;
      side = faqGeom.side;
      stageLeft = faqGeom.anchorLeft;
      stageTop = faqGeom.ledgeY - side * GROUND_FRACTION_FROM_TOP;
      plane = faqGeom.ledgeY;
      clipSide = 'bottom';
      if (footerOwns) {
        phaseNow = 'footer'; visible = false;
      } else if (faqDepartureRaw < 1) {
        phaseNow = 'faq-departure';
        side = featureGridGeom.anchorVisibleWidth / NEUTRAL_VISIBLE_FRACTION;
        stageLeft = featureGridGeom.anchorDocLeft - (side - featureGridGeom.anchorWidth) / 2;
        stageTop = featureGridGeom.anchorDocTop - featureGridGeom.anchorWidth * GUIDE_STAGE_TOP_FACTOR + faqDeparture * side * 1.12;
        plane = featureGridGeom.destinationCardDocTop;
      } else if (faqQ > 0) {
        phaseNow = 'faq-reveal';
        stageTop += (1 - faqQ) * side;
      } else {
        phaseNow = 'faq-hidden'; visible = false;
        stageLeft = OFFSCREEN_STAGE_X - side; stageTop = 0; plane = null;
      }
      clipBottom = plane === null ? side : clamp(stageTop + side - plane, 0, side);
      if (clipBottom >= side - .1) visible = false;
    }

    if (ctaPlaced && ctaGeom && faqGeom) {
      clipTop=0; clipBottom=0; visible=true; clipSide='bottom';
      side=ctaGeom.visibleWidth/NEUTRAL_VISIBLE_FRACTION;
      stageLeft=ctaGeom.centerX-side/2;
      stageTop=ctaGeom.floorY-side*GROUND_FRACTION_FROM_TOP;
      plane=ctaGeom.floorY;
      if (footerOwns) { phaseNow='footer'; visible=false; }
      else if (ctaDepartureRaw < 1) {
        phaseNow='cta-departure'; side=faqGeom.side;
        stageLeft=faqGeom.anchorLeft;
        stageTop=faqGeom.ledgeY-side*GROUND_FRACTION_FROM_TOP+smoothstepValue(ctaDepartureRaw)*side*1.12;
        plane=faqGeom.ledgeY;
      } else if (ctaQ > 0 && ctaExit < .9999) {
        phaseNow=ctaExit>0?'cta-exit':'cta-reveal';
        stageTop+=(ctaQ>=.995?0:1-ctaQ)*side+ctaExit*side*1.12;
      } else {
        phaseNow='cta-hidden'; visible=false;
        stageLeft=OFFSCREEN_STAGE_X-side;stageTop=0;plane=null;
      }
      clipBottom=plane===null?side:clamp(stageTop+side-plane,0,side);
      if(clipBottom>=side-.1)visible=false;
    }

    // Move/place the stage before any runtime reset or arrival hop trigger so
    // offscreen passage placement and Learn relocation are already coherent.
    if (!onward || lensOwns) applyStagePlacement(stageLeft, stageTop, side);

    const snapshot = coordinator.getSnapshot();
    const runtimeLiveNow =
      liveReady &&
      instance.getMode() === 'live' &&
      instance.isReady();
    const runtimeSuspendedNow = instance.getStats().suspended;
    const prevPhase = journeyState?.phase ?? null;
    freezeMotionClockNow(snapshot, runtimeSuspendedNow);
    const clockNow = motionNow(now);
    let resetRuntimeNow = false;

    if (lensOwns && !lensOwnsPrev) {
      resetLensTransient();
      resetLensArrivalCycle(true);
    } else if (!lensOwns && lensOwnsPrev) {
      if (
        activeHopKind === 'lens-arrival' ||
        (lensArrivalStarted && !lensArrivalSettled)
      ) {
        resetRuntimeNow = true;
      }
      resetLensArrivalCycle(true);
      resetLensTransient();
      lensLastSelectionSequence = lensAdapter?.getSelection().sequence ?? -1;
    }
    lensOwnsPrev = lensOwns;

    if (guideCorridor && !guideCorridorPrev) {
      // Stop Product Lens reactions and consume its arrival so the handoff
      // cannot replay a stale lens hop or tab reaction.
      resetLensTransient();
      lensArmed = false;
      lensEpoch = clockNow - LENS_HOP_PHASE_MS;
      lensArrivalPending = false;
      lensArrivalStarted = true;
      lensArrivalSettled = true;
      lensArrivalSuppressed = true;
      setLensHopData('suppressed');
      resetGuideArrivalCycle(true);
      resetGuideTransient();
      guideOwned = false;
    } else if (!guideCorridor && guideCorridorPrev) {
      if (
        activeHopKind === 'guide-arrival' ||
        (guideArrivalStarted && !guideArrivalSettled)
      ) {
        resetRuntimeNow = true;
      }
      resetGuideArrivalCycle(true);
      resetGuideTransient();
      guideOwned = false;
    }
    guideCorridorPrev = guideCorridor;

    if (featureGridCorridor && !featureGridCorridorPrev) {
      // Consume the Guide arrival and clear transient reactions on handoff
      // without resetting How It Works scenario, step, playback intent or its
      // corrected eligible-time clock.
      resetGuideArrivalCycle(true);
      resetGuideTransient();
      if (
        activeHopKind === 'guide-arrival' ||
        (guideArrivalStarted && !guideArrivalSettled)
      ) {
        resetRuntimeNow = true;
      }
      guideArmed = false;
      guideEpoch = clockNow - GUIDE_HOP_PHASE_MS;
      guideArrivalPending = false;
      guideArrivalStarted = true;
      guideArrivalSettled = true;
      guideArrivalSuppressed = true;
      setGuideHopData('suppressed');
      resetFeatureGridArrivalCycle(true);
      resetFeatureGridTransient();
      featureGridOwned = false;
    } else if (!featureGridCorridor && featureGridCorridorPrev) {
      if (
        activeHopKind === 'feature-grid-arrival' ||
        (featureGridArrivalStarted && !featureGridArrivalSettled)
      ) {
        resetRuntimeNow = true;
      }
      resetFeatureGridArrivalCycle(true);
      resetFeatureGridTransient();
      featureGridOwned = false;
    }
    featureGridCorridorPrev = featureGridCorridor;

    const expressive = runtimeLiveNow && snapshot.motionMode === 'expressive';
    const playing = expressive && !snapshot.paused && snapshot.documentVisible;
    const lensActive = lensOwns && !guideCorridor && !featureGridCorridor;
    if (lensOwns) {
      // The lens owns the stage now; keep the gallery's consumed entrance
      // state so reversing returns to the occupied card without replaying it.
      clearGallerySettle();
      galleryArrived = true;
      cardInFlight = false;
      if (activeHopKind === 'gallery' || activeHopKind === 'card') resetRuntimeNow = true;
    } else if (phaseNow !== 'gallery-reveal' || q < ARRIVAL_RESET_Q) {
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

    if (lensActive) {
      const flushRuntimeReset = (): void => {
        if (!resetRuntimeNow) return;
        resetRuntimeNow = false;
        if (runtime === instance && instance.getMode() === 'live') {
          resetLiveRuntimeState(instance);
        }
      };
      flushRuntimeReset();
      if (phaseNow === 'lens-departure' || phaseNow === 'lens-hidden') {
        if (
          !lensArmed ||
          lensEpoch !== null ||
          lensArrivalStarted ||
          lensArrivalPending
        ) {
          if (lensArrivalStarted && !lensArrivalSettled) resetRuntimeNow = true;
          resetLensArrivalCycle(true);
        }
        if (phaseNow === 'lens-hidden') clearLensReaction();
      } else if (phaseNow === 'lens-reveal') {
        if (lensQ < LENS_REVEAL_RESET_Q) {
          // .82 hysteresis: only a genuine passage below the reset threshold
          // re-arms the one-shot arrival and discards any stale epoch.
          if (
            !lensArmed ||
            lensEpoch !== null ||
            lensArrivalStarted ||
            lensArrivalPending
          ) {
            if (lensArrivalStarted && !lensArrivalSettled) resetRuntimeNow = true;
            resetLensArrivalCycle(true);
            clearLensReaction();
          }
        }
        flushRuntimeReset();
        if (lensQ >= LENS_REVEAL_TRIGGER_Q) {
          if (lensInitial && lensArmed) {
            // Direct/restored load resolves immediately without replay.
            lensArmed = false;
            lensEpoch = clockNow - LENS_HOP_PHASE_MS;
            lensArrivalPending = false;
            lensArrivalStarted = true;
            lensArrivalSettled = true;
            lensArrivalSuppressed = true;
            setLensHopData('suppressed');
          } else if (lensArmed) {
            if (
              !snapshot.paused &&
              snapshot.documentVisible &&
              !document.hidden &&
              snapshot.motionMode === 'quiet'
            ) {
              lensArmed = false;
              lensEpoch = clockNow;
              lensArrivalPending = false;
              lensArrivalStarted = true;
              lensArrivalSettled = true;
              lensArrivalSuppressed = true;
              setLensHopData('suppressed');
            } else if (playing && runtimeLiveNow && !instance.getStats().suspended) {
              const started = requestHop(instance, 'lens-arrival');
              lensArmed = false;
              lensEpoch = clockNow;
              lensArrivalPending = !started;
              lensArrivalStarted = started;
              lensArrivalSettled = false;
              lensArrivalSuppressed = false;
              if (started) {
                if (lensArrivalTimer) window.clearTimeout(lensArrivalTimer);
                lensArrivalTimer = window.setTimeout(() => {
                  lensArrivalTimer = 0;
                  if (!disposed) scheduleJourney();
                }, LENS_HOP_PHASE_MS + 160);
              }
            }
          } else if (
            lensArrivalPending &&
            playing &&
            runtimeLiveNow &&
            !instance.getStats().suspended
          ) {
            if (requestHop(instance, 'lens-arrival')) {
              lensArrivalPending = false;
              lensArrivalStarted = true;
              lensEpoch = clockNow;
              lensArrivalSettled = false;
              lensArrivalSuppressed = false;
              if (lensArrivalTimer) window.clearTimeout(lensArrivalTimer);
              lensArrivalTimer = window.setTimeout(() => {
                lensArrivalTimer = 0;
                if (!disposed) scheduleJourney();
              }, LENS_HOP_PHASE_MS + 160);
            }
          }
          if (
            lensArrivalStarted &&
            !lensArrivalSettled &&
            lensEpoch !== null &&
            clockNow - lensEpoch >= LENS_HOP_PHASE_MS + 80
          ) {
            lensArrivalSettled = true;
            lensArrivalSettles += 1;
            syncLensCounts();
            setLensHopData('settled');
            maybeRequestLensBlink(instance);
          }
          phaseNow =
            lensArrivalStarted &&
            !lensArrivalSettled &&
            lensEpoch !== null &&
            clockNow - lensEpoch < LENS_HOP_PHASE_MS + 80
              ? 'lens-arrival'
              : 'lens-idle';
        } else {
          phaseNow = 'lens-reveal';
        }
      }
      if (
        phaseNow === 'lens-arrival' &&
        lensEpoch !== null &&
        lensArrivalStarted &&
        !lensArrivalSettled &&
        playing &&
        runtimeLiveNow &&
        !runtimeSuspendedNow &&
        snapshot.documentVisible &&
        !document.hidden
      ) {
        // Drive the peek/look-around switch and post-landing wobble across the
        // 780ms arrival window only; settle ends the schedule.
        scheduleJourney();
      }
      if (lensTabReaction) {
        if (clockNow >= lensTabReaction.until) {
          clearLensReaction();
        } else {
          if (
            !snapshot.paused &&
            !runtimeSuspendedNow &&
            !lensReactionTimer
          ) {
            lensReactionTimer = window.setTimeout(() => {
              lensReactionTimer = 0;
              if (!disposed) scheduleJourney();
            }, Math.max(20, lensTabReaction.until - clockNow + 30));
          }
          // Animate the restrained lean and gaze toward the selected button
          // only for the short reaction window; scheduling stops at `until`.
          if (
            playing &&
            runtimeLiveNow &&
            !runtimeSuspendedNow &&
            snapshot.documentVisible &&
            !document.hidden
          ) {
            scheduleJourney();
          }
        }
      }
      if (lensPointer) {
        const pointerAge = clockNow - lensPointer.t;
        if (pointerAge >= LENS_IDLE_POINTER_MS) {
          lensPointer = null;
          setData(journeyLayer, 'mascotJourneyLensPointer', 'neutral');
          scheduleJourney();
        } else if (
          !snapshot.paused &&
          !runtimeSuspendedNow &&
          !lensPointerTimer
        ) {
          lensPointerTimer = window.setTimeout(() => {
            lensPointerTimer = 0;
            if (!disposed) scheduleJourney();
          }, Math.max(20, LENS_IDLE_POINTER_MS - pointerAge + 30));
        }
      }
    }

    if (guidePlaced && guideGeom) {
      if (guideDeparture >= 1) guideOwned = true;
      if (guideDeparture < 1) {
        if (guideArrivalTimer) {
          window.clearTimeout(guideArrivalTimer);
          guideArrivalTimer = 0;
        }
        clearGuideScenarioReaction();
        clearGuideProud();
        if (guidePointer) {
          guidePointer = null;
          setData(journeyLayer, 'mascotJourneyGuidePointer', 'neutral');
        }
        clearGuidePointerTimer();
      } else if (guideQ >= GUIDE_REVEAL_RESET_Q) {
        if (guideQ >= GUIDE_REVEAL_TRIGGER_Q) {
          if (guideInitial && guideArmed) {
            // Direct/restored load resolves immediately without replay.
            guideArmed = false;
            guideOwned = true;
            guideEpoch = clockNow - GUIDE_HOP_PHASE_MS;
            guideArrivalPending = false;
            guideArrivalStarted = true;
            guideArrivalSettled = true;
            guideArrivalSuppressed = true;
            setGuideHopData('suppressed');
          } else if (guideArmed) {
            if (
              !snapshot.paused &&
              snapshot.documentVisible &&
              !document.hidden &&
              snapshot.motionMode === 'quiet'
            ) {
              guideArmed = false;
              guideEpoch = clockNow;
              guideArrivalPending = false;
              guideArrivalStarted = true;
              guideArrivalSettled = true;
              guideArrivalSuppressed = true;
              setGuideHopData('suppressed');
            } else if (
              guideOwned &&
              playing &&
              runtimeLiveNow &&
              !instance.getStats().suspended &&
              !runtimeSuspendedNow &&
              !!guideAdapter &&
              isGuideOnScreen(guideAdapter)
            ) {
              const started = requestHop(instance, 'guide-arrival');
              guideArmed = false;
              guideEpoch = clockNow;
              guideArrivalPending = !started;
              guideArrivalStarted = started;
              guideArrivalSettled = false;
              guideArrivalSuppressed = false;
              if (started) {
                if (guideArrivalTimer) window.clearTimeout(guideArrivalTimer);
                guideArrivalTimer = window.setTimeout(() => {
                  guideArrivalTimer = 0;
                  if (!disposed) scheduleJourney();
                }, GUIDE_HOP_PHASE_MS + 160);
              }
            }
          } else if (
            guideArrivalPending &&
            playing &&
            runtimeLiveNow &&
            !instance.getStats().suspended &&
            !runtimeSuspendedNow &&
            !!guideAdapter &&
            isGuideOnScreen(guideAdapter)
          ) {
            if (requestHop(instance, 'guide-arrival')) {
              guideArrivalPending = false;
              guideArrivalStarted = true;
              guideEpoch = clockNow;
              guideArrivalSettled = false;
              guideArrivalSuppressed = false;
              if (guideArrivalTimer) window.clearTimeout(guideArrivalTimer);
              guideArrivalTimer = window.setTimeout(() => {
                guideArrivalTimer = 0;
                if (!disposed) scheduleJourney();
              }, GUIDE_HOP_PHASE_MS + 160);
            }
          }
          // The runtime emits `settled` when the authored 780ms clip actually
          // lands; never synthesize it from wall time (low-FPS frames advance
          // both clips more slowly than the host clock).
          phaseNow =
            guideArrivalStarted &&
            !guideArrivalSettled &&
            guideEpoch !== null
              ? 'guide-arrival'
              : 'guide-idle';
        } else {
          phaseNow = 'guide-reveal';
        }
      } else {
        // Reverse below the reset threshold cancels any in-flight arrival but
        // keeps it consumed; only genuine corridor departure re-arms it.
        if (
          guideArrivalPending ||
          (guideArrivalStarted && !guideArrivalSettled)
        ) {
          resetRuntimeNow = true;
          guideArrivalPending = false;
          guideArrivalStarted = false;
          guideArrivalSettled = true;
          guideArrivalSuppressed = true;
          guideArmed = false;
          setGuideHopData('suppressed');
        }
        clearGuideScenarioReaction();
        clearGuideProud();
        if (guideQ <= 0) {
          if (guidePointer) {
            guidePointer = null;
            setData(journeyLayer, 'mascotJourneyGuidePointer', 'neutral');
          }
          clearGuidePointerTimer();
        }
        phaseNow = guideQ > 0 ? 'guide-reveal' : 'guide-hidden';
      }

      if (phaseNow === 'guide-idle' && guideQ >= GUIDE_REVEAL_TRIGGER_Q) {
        if (guideScenarioReaction) {
          if (clockNow >= guideScenarioReaction.until) {
            clearGuideScenarioReaction();
          } else {
            if (
              !snapshot.paused &&
              !runtimeSuspendedNow &&
              !guideReactionTimer
            ) {
              guideReactionTimer = window.setTimeout(() => {
                guideReactionTimer = 0;
                if (!disposed) scheduleJourney();
              }, Math.max(20, guideScenarioReaction.until - clockNow + 30));
            }
            if (
              playing &&
              runtimeLiveNow &&
              !runtimeSuspendedNow &&
              snapshot.documentVisible &&
              !document.hidden
            ) {
              scheduleJourney();
            }
          }
        }
        if (guideProudUntil > 0) {
          if (clockNow >= guideProudUntil) {
            guideProudUntil = 0;
            clearGuideProudTimer();
            setData(journeyLayer, 'mascotJourneyGuideProud', 'idle');
            scheduleJourney();
          } else if (
            !snapshot.paused &&
            !runtimeSuspendedNow &&
            !guideProudTimer
          ) {
            guideProudTimer = window.setTimeout(() => {
              guideProudTimer = 0;
              if (!disposed) scheduleJourney();
            }, Math.max(20, guideProudUntil - clockNow + 30));
          }
        }
        if (guidePointer) {
          const pointerAge = clockNow - guidePointer.t;
          if (pointerAge >= GUIDE_IDLE_POINTER_MS) {
            guidePointer = null;
            setData(journeyLayer, 'mascotJourneyGuidePointer', 'neutral');
            scheduleJourney();
          } else if (
            !snapshot.paused &&
            !runtimeSuspendedNow &&
            !guidePointerTimer
          ) {
            guidePointerTimer = window.setTimeout(() => {
              guidePointerTimer = 0;
              if (!disposed) scheduleJourney();
            }, Math.max(20, GUIDE_IDLE_POINTER_MS - pointerAge + 30));
          }
        }
      }
      if (
        phaseNow === 'guide-arrival' &&
        guideEpoch !== null &&
        guideArrivalStarted &&
        !guideArrivalSettled &&
        playing &&
        runtimeLiveNow &&
        !runtimeSuspendedNow &&
        snapshot.documentVisible &&
        !document.hidden
      ) {
        scheduleJourney();
      }
    }

    if (featureGridPlaced && featureGridGeom) {
      if (featureGridDepartureRaw >= 1) featureGridOwned = true;
      if (featureGridDepartureRaw < 1) {
        if (
          featureGridArrivalPending ||
          (featureGridArrivalStarted && !featureGridArrivalSettled)
        ) {
          resetRuntimeNow = true;
        }
        if (
          !featureGridArmed ||
          featureGridEpoch !== null ||
          featureGridArrivalPending ||
          featureGridArrivalStarted ||
          featureGridArrivalSettled ||
          featureGridArrivalSuppressed
        ) {
          resetFeatureGridArrivalCycle(true);
        }
        resetFeatureGridTransient();
      } else if (featureGridQ >= FEATURE_GRID_REVEAL_RESET_Q) {
        if (featureGridQ >= FEATURE_GRID_REVEAL_TRIGGER_Q) {
          if (featureGridInitial && featureGridArmed) {
            // Direct/restored load resolves immediately without replay.
            featureGridArmed = false;
            featureGridOwned = true;
            featureGridEpoch = clockNow - FEATURE_GRID_HOP_PHASE_MS;
            featureGridEpochPassage = featureGridPassage;
            featureGridArrivalPending = false;
            featureGridArrivalStarted = true;
            featureGridArrivalSettled = true;
            featureGridArrivalSuppressed = true;
            setFeatureGridHopData('suppressed');
          } else if (featureGridArmed) {
            if (
              !snapshot.paused &&
              snapshot.documentVisible &&
              !document.hidden &&
              snapshot.motionMode === 'quiet'
            ) {
              featureGridArmed = false;
              featureGridOwned = true;
              featureGridEpoch = clockNow;
              featureGridEpochPassage = featureGridPassage;
              featureGridArrivalPending = false;
              featureGridArrivalStarted = true;
              featureGridArrivalSettled = true;
              featureGridArrivalSuppressed = true;
              setFeatureGridHopData('suppressed');
            } else if (
              featureGridOwned &&
              playing &&
              runtimeLiveNow &&
              !instance.getStats().suspended &&
              !runtimeSuspendedNow
            ) {
              const started = requestHop(instance, 'feature-grid-arrival');
              featureGridArmed = false;
              featureGridEpoch = clockNow;
              featureGridEpochPassage = featureGridPassage;
              featureGridArrivalPending = !started;
              featureGridArrivalStarted = started;
              featureGridArrivalSettled = false;
              featureGridArrivalSuppressed = false;
              if (started) {
                if (featureGridArrivalTimer) {
                  window.clearTimeout(featureGridArrivalTimer);
                }
                const passage = featureGridPassage;
                featureGridArrivalTimer = window.setTimeout(() => {
                  featureGridArrivalTimer = 0;
                  if (!disposed && passage === featureGridPassage) {
                    scheduleJourney();
                  }
                }, FEATURE_GRID_HOP_PHASE_MS + 160);
              }
            }
          } else if (
            featureGridArrivalPending &&
            featureGridOwned &&
            playing &&
            runtimeLiveNow &&
            !instance.getStats().suspended &&
            !runtimeSuspendedNow
          ) {
            if (requestHop(instance, 'feature-grid-arrival')) {
              featureGridArrivalPending = false;
              featureGridArrivalStarted = true;
              featureGridEpoch = clockNow;
              featureGridEpochPassage = featureGridPassage;
              featureGridArrivalSettled = false;
              featureGridArrivalSuppressed = false;
              if (featureGridArrivalTimer) {
                window.clearTimeout(featureGridArrivalTimer);
              }
              const passage = featureGridPassage;
              featureGridArrivalTimer = window.setTimeout(() => {
                featureGridArrivalTimer = 0;
                if (!disposed && passage === featureGridPassage) {
                  scheduleJourney();
                }
              }, FEATURE_GRID_HOP_PHASE_MS + 160);
            }
          }
          phaseNow =
            featureGridArrivalStarted &&
            !featureGridArrivalSettled &&
            featureGridEpoch !== null &&
            featureGridEpochPassage === featureGridPassage
              ? 'feature-grid-arrival'
              : 'feature-grid-idle';
        } else {
          phaseNow = 'feature-grid-reveal';
        }
      } else {
        // Reverse below the .82 reset threshold cancels any in-flight arrival
        // and re-arms only for a genuine new passage; .995 is guarded by the
        // passage epoch/ownership so tiny oscillations cannot repeat the hop.
        if (
          featureGridArrivalPending ||
          (featureGridArrivalStarted && !featureGridArrivalSettled)
        ) {
          resetRuntimeNow = true;
        }
        if (
          !featureGridArmed ||
          featureGridEpoch !== null ||
          featureGridArrivalPending ||
          featureGridArrivalStarted ||
          featureGridArrivalSettled ||
          featureGridArrivalSuppressed
        ) {
          resetFeatureGridArrivalCycle(true);
        }
        resetFeatureGridTransient();
        phaseNow = featureGridQ > 0 ? 'feature-grid-reveal' : 'feature-grid-hidden';
      }
      if (
        phaseNow === 'feature-grid-arrival' &&
        featureGridEpoch !== null &&
        featureGridArrivalStarted &&
        !featureGridArrivalSettled &&
        featureGridEpochPassage === featureGridPassage &&
        playing &&
        runtimeLiveNow &&
        !runtimeSuspendedNow &&
        snapshot.documentVisible &&
        !document.hidden
      ) {
        scheduleJourney();
      }
    }

    if (faqPlaced && faqGeom && !ctaPlaced) {
      if (activeHopKind && activeHopKind !== 'faq-arrival') resetRuntimeNow = true;
      if (featureGridArrivalPending || (featureGridArrivalStarted && !featureGridArrivalSettled)) {
        // FAQ takes ownership of the outgoing grid presentation. Consume its
        // interrupted arrival epoch so reversing cannot wait for a canceled hop.
        resetFeatureGridArrivalCycle(false);
        resetFeatureGridTransient();
        setFeatureGridHopData('suppressed');
      }
      const forward = faqPreviousScroll !== null && scrollY > faqPreviousScroll && scrollY - faqPreviousScroll < layout.vh * 1.2;
      if (faqPreviousQ === null) faqArmed = faqQ < .995;
      if (faqQ < .82) {
        faqArmed = true;
        if (activeHopKind === 'faq-arrival') resetRuntimeNow = true;
        faqHopSettled = true;
      }
      if (footerOwns) {
        faqArmed = false; faqHopSettled = true; faqAdapter?.clearAttention();
        if (!snapshot.paused) { applyAttentionDesired(instance, null, 0, 0, 'neutral'); applyExpression(instance, 'neutral'); }
        if (activeHopKind === 'faq-arrival') resetRuntimeNow = true;
      } else if (faqDepartureRaw >= 1 && faqQ >= .995) {
        if (faqArmed) {
          // Real forward crossing only. Direct hash/restoration/large jumps settle.
          faqArmed = false;
          if (forward && faqPreviousQ !== null && faqPreviousQ < .995 && expressive && playing && runtimeLiveNow && !runtimeSuspendedNow && visible && snapshot.documentVisible && !document.hidden) {
            if (resetRuntimeNow) { resetLiveRuntimeState(instance); resetRuntimeNow = false; }
            faqHopSettled = !requestHop(instance, 'faq-arrival');
          } else faqHopSettled = true;
        }
        phaseNow = activeHopKind === 'faq-arrival' && !faqHopSettled ? 'faq-arrival' : 'faq-idle';
      }
      if (phaseNow === 'faq-idle' && expressive && playing && visible) {
        const target = faqAdapter?.getAttention();
        if (target) {
          const elapsed = clamp((now - target.startedAt) / 650, 0, 1);
          tilt = Math.sign(target.x - (stageLeft + side/2)) * 4 * Math.sin(Math.PI * elapsed);
          scheduleJourney();
        }
      } else faqAdapter?.clearAttention();
    } else {
      if (activeHopKind === 'faq-arrival') resetRuntimeNow = true;
      faqArmed = true; faqHopSettled = true;
      faqAdapter?.clearAttention();
    }
    faqPreviousQ = faqQ; faqPreviousScroll = scrollY;
    setData(journeyLayer, 'mascotJourneyFaqQ', faqQ.toFixed(4));
    setData(journeyLayer, 'mascotJourneyFaqDeparture', faqDeparture.toFixed(4));
    setData(journeyLayer, 'mascotJourneyFaqHops', String(faqHops));

    if (ctaPlaced && ctaGeom) {
      if (activeHopKind && activeHopKind !== 'cta-arrival') resetRuntimeNow=true;
      // FAQ's outgoing arrival is consumed by its existing cancellation branch.
      const forward=ctaPreviousScroll!==null && scrollY>ctaPreviousScroll && scrollY-ctaPreviousScroll<layout.vh*1.2;
      if(ctaPreviousQ===null)ctaArmed=ctaQ<.995;
      if(ctaQ<.78){ctaArmed=true;ctaHopSettled=true;if(activeHopKind==='cta-arrival')resetRuntimeNow=true;}
      if(ctaExit>0 || footerOwns){
        ctaArmed=false;ctaHopSettled=true;ctaAdapter?.clearAttention();
        if(activeHopKind==='cta-arrival')resetRuntimeNow=true;
      } else if(ctaDepartureRaw>=1 && ctaQ>=.995){
        if(ctaArmed){
          ctaArmed=false;
          if(forward && ctaPreviousQ!==null && ctaPreviousQ<.995 && expressive && playing && runtimeLiveNow && !runtimeSuspendedNow && visible && snapshot.documentVisible && !document.hidden){
            if(resetRuntimeNow){resetLiveRuntimeState(instance);resetRuntimeNow=false;}
            ctaHopSettled=!requestHop(instance,'cta-arrival');
          }else ctaHopSettled=true;
        }
        phaseNow=activeHopKind==='cta-arrival'&&!ctaHopSettled?'cta-arrival':'cta-idle';
      }
      if(phaseNow==='cta-idle' && expressive && playing && visible){
        const target=ctaAdapter?.getAttention();
        if(target){tilt=Math.sign(target.x-(stageLeft+side/2))*3*Math.sin(Math.PI*clamp((now-target.startedAt)/650,0,1));scheduleJourney();}
      }else ctaAdapter?.clearAttention();
    }else{
      if(activeHopKind==='cta-arrival')resetRuntimeNow=true;
      ctaArmed=true;ctaHopSettled=true;ctaAdapter?.clearAttention();
    }
    ctaPreviousQ=ctaQ;ctaPreviousScroll=scrollY;
    setData(journeyLayer,'mascotJourneyCtaQ',ctaQ.toFixed(4));
    setData(journeyLayer,'mascotJourneyCtaDeparture',ctaDepartureRaw.toFixed(4));
    setData(journeyLayer,'mascotJourneyCtaExit',ctaExit.toFixed(4));
    setData(journeyLayer,'mascotJourneyCtaHops',String(ctaHops));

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
    if (lensActive) {
      if (lensTabReaction) {
        const remaining = clamp(
          (lensTabReaction.until - clockNow) / LENS_TAB_REACTION_MS,
          0,
          1,
        );
        tilt = -LENS_REACTION_LEAN_DEG * Math.sin(Math.PI * remaining);
      } else if (phaseNow === 'lens-arrival' && lensEpoch !== null) {
        const lt = clockNow - lensEpoch;
        if (lt >= LENS_ARRIVAL_WOBBLE_START && lt < LENS_ARRIVAL_WOBBLE_END) {
          const v =
            (lt - LENS_ARRIVAL_WOBBLE_START) /
            (LENS_ARRIVAL_WOBBLE_END - LENS_ARRIVAL_WOBBLE_START);
          tilt =
            LENS_ARRIVAL_LEAN_DEG * Math.sin(v * Math.PI * 3) * (1 - v);
        }
      }
    }
    if (guidePlaced) {
      if (phaseNow === 'guide-departure' && expressive) {
        tilt = GUIDE_DEPARTURE_LEAN_DEG * guideDeparture;
      } else if (phaseNow === 'guide-reveal' && expressive) {
        tilt = -GUIDE_REVEAL_LEAN_DEG * (1 - guideQ);
      } else if (
        phaseNow === 'guide-arrival' &&
        expressive &&
        guideEpoch !== null
      ) {
        const gt = clockNow - guideEpoch;
        if (gt >= GUIDE_ARRIVAL_WOBBLE_START && gt < GUIDE_ARRIVAL_WOBBLE_END) {
          const v =
            (gt - GUIDE_ARRIVAL_WOBBLE_START) /
            (GUIDE_ARRIVAL_WOBBLE_END - GUIDE_ARRIVAL_WOBBLE_START);
          tilt = GUIDE_ARRIVAL_LEAN_DEG * Math.sin(v * Math.PI * 3) * (1 - v);
        }
      } else if (phaseNow === 'guide-idle' && expressive) {
        const gState = guideAdapter?.getState();
        const stepIndex = gState?.step ?? 0;
        let desired = (stepIndex - 1) * GUIDE_STEP_TILT_DEG;
        if (guideScenarioReaction && clockNow < guideScenarioReaction.until) {
          const span = Math.max(
            1,
            guideScenarioReaction.until - guideScenarioReaction.start,
          );
          const p = clamp(
            (clockNow - guideScenarioReaction.start) / span,
            0,
            1,
          );
          const env =
            smoothstepValue(clamp((p - 0.08) / 0.5, 0, 1)) *
            (1 - smoothstepValue(clamp((p - 0.76) / 0.24, 0, 1)));
          desired +=
            GUIDE_SCENARIO_LEAN_DEG *
            clamp(guideScenarioReaction.scenarioAx, -1, 1) *
            env;
        }
        tilt = desired;
      }
    }
    if (featureGridPlaced) {
      if (phaseNow === 'feature-grid-departure' && expressive) {
        tilt = FEATURE_GRID_DEPARTURE_LEAN_DEG * featureGridDeparture;
      } else if (phaseNow === 'feature-grid-reveal' && expressive) {
        tilt = -FEATURE_GRID_REVEAL_LEAN_DEG * (1 - featureGridQ);
      } else if (
        phaseNow === 'feature-grid-arrival' &&
        expressive &&
        featureGridEpoch !== null &&
        featureGridEpochPassage === featureGridPassage
      ) {
        const gt = clockNow - featureGridEpoch;
        if (
          gt >= FEATURE_GRID_ARRIVAL_WOBBLE_START &&
          gt < FEATURE_GRID_ARRIVAL_WOBBLE_END
        ) {
          const v =
            (gt - FEATURE_GRID_ARRIVAL_WOBBLE_START) /
            (FEATURE_GRID_ARRIVAL_WOBBLE_END - FEATURE_GRID_ARRIVAL_WOBBLE_START);
          tilt =
            FEATURE_GRID_ARRIVAL_LEAN_DEG * Math.sin(v * Math.PI * 2);
        }
      } else if (phaseNow === 'feature-grid-idle' && expressive) {
        const attentionNow = featureGridAdapter?.getAttention() ?? null;
        const desired = attentionNow
          ? clamp(
              attentionNow.leanDeg,
              -FEATURE_GRID_REACTION_LEAN_DEG,
              FEATURE_GRID_REACTION_LEAN_DEG,
            )
          : 0;
        const diff = desired - featureGridLean;
        if (Math.abs(diff) <= 0.01) featureGridLean = desired;
        else featureGridLean += diff * 0.17;
        tilt = featureGridLean;
        if (
          Math.abs(desired - featureGridLean) > 0.01 &&
          playing &&
          runtimeLiveNow &&
          !runtimeSuspendedNow &&
          snapshot.documentVisible &&
          !document.hidden
        ) {
          scheduleJourney();
        }
      } else if (phaseNow === 'feature-grid-idle') {
        featureGridLean = 0;
      } else {
        featureGridLean = 0;
      }
      const attentionNow = featureGridAdapter?.getAttention() ?? null;
      const pointerRelevant =
        (phaseNow === 'feature-grid-idle' || phaseNow === 'feature-grid-arrival') &&
        !!attentionNow;
      setData(
        journeyLayer,
        'mascotJourneyFeatureGridPointer',
        pointerRelevant ? 'tracking' : 'neutral',
      );
      setData(
        journeyLayer,
        'mascotJourneyFeatureGridCard',
        pointerRelevant ? String(attentionNow!.index) : 'none',
      );
    }
    const guideSizing =
      guidePlaced &&
      (phaseNow === 'guide-hidden' ||
        phaseNow === 'guide-reveal' ||
        phaseNow === 'guide-arrival' ||
        phaseNow === 'guide-idle');
    const featureGridSizing =
      featureGridPlaced &&
      (phaseNow === 'feature-grid-hidden' ||
        phaseNow === 'feature-grid-reveal' ||
        phaseNow === 'feature-grid-arrival' ||
        phaseNow === 'feature-grid-idle');
    const featureGridDepartureSizing =
      featureGridPlaced && phaseNow === 'feature-grid-departure';
    syncRuntimeVisibleWidth(
      ctaPlaced && ctaGeom
        ? (phaseNow === 'cta-departure' ? faqGeom!.visibleWidth : ctaGeom.visibleWidth)
        : faqPlaced && faqGeom
        ? (phaseNow === 'faq-departure' ? featureGridGeom!.anchorVisibleWidth : faqGeom.visibleWidth)
        : featureGridSizing
        ? (featureGridGeom?.anchorVisibleWidth ?? layout.heroWidth)
        : featureGridDepartureSizing
          ? (guideGeom?.guideVisibleWidth ?? layout.heroWidth)
          : guideSizing
            ? (guideGeom?.guideVisibleWidth ?? layout.heroWidth)
            : lensOwns && lensGeom
              ? lensGeom.anchorWidth
              : layout.heroWidth,
    );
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
    lensAdapter?.setJourneyState(phaseNow, runtimeLiveNow);
    guideAdapter?.setJourneyState(phaseNow, runtimeLiveNow);
    featureGridAdapter?.setJourneyState(phaseNow, runtimeLiveNow);
    faqAdapter?.setJourneyState(phaseNow, runtimeLiveNow);
    ctaAdapter?.setJourneyState(phaseNow, runtimeLiveNow);
    // Keep the stage geometrically clipped to the occluding edge and hidden
    // during the offscreen suspended passage.
    const showStage =
      visible &&
      phaseNow !== 'hidden' &&
      phaseNow !== 'lens-hidden' &&
      phaseNow !== 'guide-hidden' &&
      phaseNow !== 'feature-grid-hidden' && phaseNow !== 'faq-hidden' && phaseNow !== 'cta-hidden' && phaseNow !== 'footer';
    journeyStage.style.clipPath = `inset(${roundPx(clipTop)}px 0px ${roundPx(clipBottom)}px 0px)`;
    journeyStage.style.visibility = showStage ? 'visible' : 'hidden';

    const lensPhase = isLensPhase(phaseNow);
    const guidePhase = isGuidePhase(phaseNow);
    const featureGridPhase = isFeatureGridPhase(phaseNow);
    const zone: JourneyZone = phaseNow === 'footer' ? 'footer' : ctaPlaced ? 'cta' : faqPlaced ? 'faq' : featureGridPhase
      ? 'feature-grid'
      : guidePhase
        ? 'guide'
        : lensPhase
          ? 'lens'
          : phaseNow === 'hero' || phaseNow === 'departure'
            ? 'hero'
            : phaseNow === 'hidden' || phaseNow === 'gallery-hidden'
              ? 'passage'
              : onward && phaseNow !== 'learn-departure' ? 'gallery' : 'learn';
    const reveal = ctaPlaced ? (phaseNow === 'cta-departure' ? 1-smoothstepValue(ctaDepartureRaw) : ctaQ*(1-ctaExit)) :
      phaseNow === 'hidden' ||
      phaseNow === 'lens-hidden' ||
      phaseNow === 'guide-hidden' ||
      phaseNow === 'feature-grid-hidden'
        ? 0
        : featureGridPhase
          ? phaseNow === 'feature-grid-departure'
            ? featureGridDeparture
            : featureGridQ
          : guidePhase
            ? phaseNow === 'guide-departure'
              ? guideDeparture
              : guideQ
            : lensPhase
              ? phaseNow === 'lens-departure'
                ? lensDeparture
                : lensQ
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
    setData(
      journeyLayer,
      'mascotJourneyLensDeparture',
      lensDeparture.toFixed(4),
    );
    setData(journeyLayer, 'mascotJourneyLensQ', lensQ.toFixed(4));
    setData(journeyLayer, 'mascotJourneyGuideDeparture', guideDeparture.toFixed(4));
    setData(journeyLayer, 'mascotJourneyGuideQ', guideQ.toFixed(4));
    setData(journeyLayer, 'mascotJourneyFeatureGridDeparture', featureGridDeparture.toFixed(4));
    setData(journeyLayer, 'mascotJourneyFeatureGridQ', featureGridQ.toFixed(4));

    const nextState: JourneyState = {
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
      lensQ,
      lensDeparture,
      guideQ,
      guideDeparture,
      featureGridQ,
      featureGridDeparture,
    };
    journeyState = nextState;

    syncButton(snapshot);
    if (runtimeLiveNow) {
      syncJourneyPose(instance, snapshot, nextState);
    }
  };

  const updateJourney = (now: number, forceRefresh = false): void => {
    if (disposed || updatingJourney) return;
    updatingJourney = true;
    try {
      updateJourneyInner(now, forceRefresh);
    } finally {
      updatingJourney = false;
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
    const lensConsumed =
      lensEpoch !== null ||
      lensArrivalStarted ||
      lensArrivalPending ||
      lensArrivalSuppressed;
    resetLensArrivalCycle(!lensConsumed);
    resetLensTransient();
    if (lensConsumed) {
      lensArmed = false;
      lensEpoch = performance.now() - LENS_HOP_PHASE_MS;
      lensArrivalStarted = true;
      lensArrivalSettled = true;
      lensArrivalSuppressed = true;
      setLensHopData('suppressed');
    }
    const guideConsumed =
      guideEpoch !== null ||
      guideArrivalStarted ||
      guideArrivalPending ||
      guideArrivalSuppressed ||
      !guideArmed;
    resetGuideArrivalCycle(!guideConsumed);
    resetGuideTransient();
    if (guideConsumed) {
      guideArmed = false;
      guideEpoch = performance.now() - GUIDE_HOP_PHASE_MS;
      guideArrivalPending = false;
      guideArrivalStarted = true;
      guideArrivalSettled = true;
      guideArrivalSuppressed = true;
      setGuideHopData('suppressed');
    }
    const featureGridConsumed =
      featureGridEpoch !== null ||
      featureGridArrivalStarted ||
      featureGridArrivalPending ||
      featureGridArrivalSuppressed ||
      !featureGridArmed;
    resetFeatureGridArrivalCycle(!featureGridConsumed);
    resetFeatureGridTransient();
    if (featureGridConsumed) {
      featureGridArmed = false;
      featureGridEpoch = performance.now() - FEATURE_GRID_HOP_PHASE_MS;
      featureGridEpochPassage = featureGridPassage;
      featureGridArrivalPending = false;
      featureGridArrivalStarted = true;
      featureGridArrivalSettled = true;
      featureGridArrivalSuppressed = true;
      setFeatureGridHopData('suppressed');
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
        freezeMotionClockNow(coordinator.getSnapshot(), false);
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
        freezeMotionClockNow(coordinator.getSnapshot(), true);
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
        if (activeHopKind === 'lens-arrival') setLensHopData('hopstart');
        if (activeHopKind === 'guide-arrival') setGuideHopData('hopstart');
        if (activeHopKind === 'feature-grid-arrival') setFeatureGridHopData('hopstart');
        if (activeHopKind === 'faq-arrival') setData(journeyLayer, 'mascotJourneyFaqHop', 'hopstart');
        if (activeHopKind === 'cta-arrival') setData(journeyLayer, 'mascotJourneyCtaHop', 'hopstart');
        break;
      }
      case 'takeoff': {
        if (activeHopKind === 'arrival') setArrivalHopState('takeoff');
        if (activeHopKind === 'lens-arrival') setLensHopData('takeoff');
        if (activeHopKind === 'guide-arrival') setGuideHopData('takeoff');
        if (activeHopKind === 'feature-grid-arrival') setFeatureGridHopData('takeoff');
        if (activeHopKind === 'faq-arrival') setData(journeyLayer, 'mascotJourneyFaqHop', 'takeoff');
        if (activeHopKind === 'cta-arrival') setData(journeyLayer, 'mascotJourneyCtaHop', 'takeoff');
        break;
      }
      case 'apex': {
        if (activeHopKind === 'arrival') setArrivalHopState('apex');
        if (activeHopKind === 'lens-arrival') setLensHopData('apex');
        if (activeHopKind === 'guide-arrival') setGuideHopData('apex');
        if (activeHopKind === 'feature-grid-arrival') setFeatureGridHopData('apex');
        if (activeHopKind === 'faq-arrival') setData(journeyLayer, 'mascotJourneyFaqHop', 'apex');
        if (activeHopKind === 'cta-arrival') setData(journeyLayer, 'mascotJourneyCtaHop', 'apex');
        break;
      }
      case 'landing': {
        if (activeHopKind === 'arrival') setArrivalHopState('landing');
        if (activeHopKind === 'lens-arrival') setLensHopData('landing');
        if (activeHopKind === 'guide-arrival') setGuideHopData('landing');
        if (activeHopKind === 'feature-grid-arrival') setFeatureGridHopData('landing');
        if (activeHopKind === 'faq-arrival') setData(journeyLayer, 'mascotJourneyFaqHop', 'landing');
        if (activeHopKind === 'cta-arrival') setData(journeyLayer, 'mascotJourneyCtaHop', 'landing');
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
        } else if (kind === 'lens-arrival') {
          lensArrivalPending = false;
          if (!lensArrivalSettled) {
            lensArrivalSettled = true;
            lensArrivalSettles += 1;
            syncLensCounts();
            setLensHopData('settled');
            maybeRequestLensBlink(instance);
          }
          scheduleJourney();
        } else if (kind === 'guide-arrival') {
          guideArrivalPending = false;
          if (!guideArrivalSettled) {
            guideArrivalSettled = true;
            guideArrivalSettles += 1;
            syncGuideCounts();
            setGuideHopData('settled');
            maybeRequestGuideBlink(instance);
          }
          scheduleJourney();
        } else if (kind === 'feature-grid-arrival') {
          if (
            featureGridCorridorPrev &&
            featureGridEpochPassage === featureGridPassage
          ) {
            featureGridArrivalPending = false;
            if (!featureGridArrivalSettled) {
              featureGridArrivalSettled = true;
              featureGridArrivalSettles += 1;
              syncFeatureGridCounts();
              setFeatureGridHopData('settled');
              maybeRequestFeatureGridBlink(instance);
            }
            scheduleJourney();
          }
        } else if (kind === 'cta-arrival') {
          ctaHopSettled=true;
          setData(journeyLayer,'mascotJourneyCtaHop','settled');
          scheduleJourney();
        } else if (kind === 'faq-arrival') {
          faqHopSettled = true;
          setData(journeyLayer, 'mascotJourneyFaqHop', 'settled');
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
        const startGuideGeom = getHowItWorksAdapter()?.getGeometry() ?? null;
        const startScroll = window.scrollY || 0;
        const startVh =
          window.innerHeight || document.documentElement.clientHeight || 0;
        const guideStartWidth =
          startGuideGeom &&
          startScroll >
            startGuideGeom.selectorDocTop -
              startVh * GUIDE_REVEAL_VIEWPORT_FRACTION
            ? startGuideGeom.guideVisibleWidth
            : 0;
        const startFeatureGeom =
          getFeatureGridAdapter()?.getGeometry() ?? layout.featureGrid;
        let featureStartWidth = 0;
        if (startFeatureGeom && startGuideGeom) {
          const featureDepartSpan = Math.max(
            FEATURE_GRID_DEPARTURE_WINDOW_MIN,
            startVh * FEATURE_GRID_DEPARTURE_WINDOW_FACTOR,
          );
          const featureDepartRaw = clamp(
            (
              startVh * FEATURE_GRID_DEPARTURE_VIEWPORT_FRACTION -
              (startGuideGeom.selectorDocTop - startScroll)
            ) / featureDepartSpan,
            0,
            1,
          );
          if (featureDepartRaw >= 1) {
            const featureDepartEnd =
              startGuideGeom.selectorDocTop -
              startVh * FEATURE_GRID_DEPARTURE_VIEWPORT_FRACTION +
              featureDepartSpan;
            const featureRevealStart = Math.max(
              startFeatureGeom.destinationCardDocTop -
                startVh * FEATURE_GRID_REVEAL_VIEWPORT_FRACTION,
              featureDepartEnd + Math.max(48, startVh * 0.06),
            );
            if (startScroll > featureRevealStart) {
              featureStartWidth = startFeatureGeom.anchorVisibleWidth;
            }
          }
        }
        const visibleWidth =
          featureStartWidth > 0
            ? featureStartWidth
            : guideStartWidth > 0
              ? guideStartWidth
              : heroGeo.visibleWidth;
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
        lensArrivalHops = 0;
        lensArrivalSettles = 0;
        lensArrivalBlinks = 0;
        lensOwnsPrev = false;
        resetLensArrivalCycle(true);
        resetLensTransient();
        syncLensCounts();
        guideCorridorPrev = false;
        guideOwned = false;
        guideArrivalHops = 0;
        guideArrivalSettles = 0;
        guideArrivalBlinks = 0;
        guideLastEventSequence =
          boundHowItWorks?.getState().sequence ?? -1;
        resetGuideArrivalCycle(true);
        resetGuideTransient();
        syncGuideCounts();
        featureGridCorridorPrev = false;
        featureGridOwned = false;
        featureGridArrivalHops = 0;
        featureGridArrivalSettles = 0;
        featureGridArrivalBlinks = 0;
        resetFeatureGridArrivalCycle(true);
        resetFeatureGridTransient();
        syncFeatureGridCounts();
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
    freezeMotionClockNow(
      snapshot,
      !!runtime && liveReady && runtime.getStats().suspended,
    );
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
          maybeRequestLensBlink(runtime);
          maybeRequestGuideBlink(runtime);
          maybeRequestFeatureGridBlink(runtime);
        }
        if (
          pausedChanged ||
          modeChanged ||
          geometryDirty ||
          arrivalPending ||
          lensArrivalPending ||
          lensTabReaction ||
          guideArrivalPending ||
          guideScenarioReaction ||
          guideProudUntil > 0 ||
          featureGridArrivalPending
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

  // Layout changes can deliver a ResizeObserver/layout update before the
  // window resize listeners registered by section adapters have run. Clear
  // their cached document geometry here so a transient mix of stale desktop
  // coordinates and the newly clamped scroll position cannot be mistaken for
  // a genuine reverse through the Feature Grid passage.
  const invalidateResponsiveAdapters = (): void => {
    getHowItWorksAdapter()?.invalidateGeometry();
    getFeatureGridAdapter()?.invalidateGeometry();
    getFaqAdapter()?.invalidateGeometry();
    getFinalCtaAdapter()?.invalidateGeometry();
  };

  const onWindowResize = (): void => {
    if (disposed) return;
    invalidateResponsiveAdapters();
    geometryDirty = true;
    syncDevicePixelRatio();
    if (activeHopKind === 'cta-arrival' && runtime) { resetLiveRuntimeState(runtime); ctaHopSettled = true; ctaArmed = false; }
    getFinalCtaAdapter()?.clearAttention();
    if (activeHopKind === 'faq-arrival' && runtime) { resetLiveRuntimeState(runtime); faqHopSettled = true; faqArmed = false; }
    getFaqAdapter()?.clearAttention();
    scheduleJourney();
  };

  const onBreakpointChange = (): void => {
    if (disposed) return;
    invalidateResponsiveAdapters();
    geometryDirty = true;
    scheduleJourney();
  };

  const onWindowScroll = (): void => {
    if (disposed || (!isLiveMotionMode(coordinator.getSnapshot()) && !getFinalCtaAdapter())) return;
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
  const onLensPointer = (event: PointerEvent): void => {
    if (disposed || !lensSection) return;
    if (event.type === 'pointermove' && event.pointerType !== 'touch') {
      lensPointer = {
        x: event.clientX,
        y: event.clientY,
        t: motionNow(performance.now()),
      };
      if (lensPointerTimer) window.clearTimeout(lensPointerTimer);
      lensPointerTimer = window.setTimeout(() => {
        lensPointerTimer = 0;
        if (!disposed) scheduleJourney();
      }, LENS_IDLE_POINTER_MS + 40);
      setData(journeyLayer, 'mascotJourneyLensPointer', 'tracking');
      if (journeyState?.phase === 'lens-idle') scheduleJourney();
    } else {
      lensPointer = null;
      setData(journeyLayer, 'mascotJourneyLensPointer', 'neutral');
      if (journeyState?.phase === 'lens-idle') scheduleJourney();
    }
  };

  const onLensSelection = (adapter: ProductTabsAdapter): void => {
    if (disposed || !liveReady) return;
    // Even an immediate selection while paused supersedes the previous gaze.
    clearLensReaction();
    const snapshot = coordinator.getSnapshot();
    if (
      !isLiveMotionMode(snapshot) ||
      snapshot.paused ||
      !snapshot.documentVisible ||
      document.hidden ||
      !runtime ||
      runtime.getStats().suspended
    ) {
      return;
    }
    const state = journeyState;
    if (!state || state.phase !== 'lens-idle' || !state.visible) return;
    const selection = adapter.getSelection();
    if (selection.sequence === lensLastSelectionSequence) return;
    const tabRect = adapter.getSelectedTabRect();
    if (!tabRect) return;
    const centerX = state.stageDocLeft + state.side / 2 - window.scrollX;
    const centerY = state.stageDocTop + state.side / 2 - window.scrollY;
    const radius = Math.max(1, (state.side * NEUTRAL_VISIBLE_FRACTION) / 2);
    const dx = tabRect.left + tabRect.width / 2 - centerX;
    // Rig coordinates: +Y is up in the runtime's attention frame.
    const dy = -(tabRect.top + tabRect.height / 2 - centerY);
    const ax = clamp(dx / radius, -ATTENTION_LIMIT, ATTENTION_LIMIT);
    const ay = clamp(dy / radius, -ATTENTION_LIMIT, ATTENTION_LIMIT);
    const clock = motionNow(performance.now());
    lensLastSelectionSequence = selection.sequence;
    lensPointer = null;
    if (lensPointerTimer) {
      window.clearTimeout(lensPointerTimer);
      lensPointerTimer = 0;
    }
    setData(journeyLayer, 'mascotJourneyLensPointer', 'neutral');
    lensTabReaction = {
      start: clock,
      until: clock + LENS_TAB_REACTION_MS,
      sequence: selection.sequence,
      ax,
      ay,
    };
    setData(journeyLayer, 'mascotJourneyLensReaction', 'active');
    setData(
      journeyLayer,
      'mascotJourneyLensReactionSeq',
      String(selection.sequence),
    );
    if (lensReactionTimer) window.clearTimeout(lensReactionTimer);
    lensReactionTimer = window.setTimeout(() => {
      lensReactionTimer = 0;
      if (!disposed) scheduleJourney();
    }, LENS_TAB_REACTION_MS + 40);
    scheduleJourney();
  };

  const guideAttentionTarget = (
    state: JourneyState,
    rect: DOMRect | null,
  ): { x: number; y: number } | null => {
    if (!rect) return null;
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const left = Math.max(0, rect.left);
    const right = Math.min(vw, rect.right);
    const top = Math.max(0, rect.top);
    const bottom = Math.min(vh, rect.bottom);
    if (right <= left || bottom <= top) return null;
    const centerX = state.stageDocLeft + state.side / 2 - (window.scrollX || 0);
    const centerY = state.stageDocTop + state.side / 2 - (window.scrollY || 0);
    const radius = Math.max(1, (state.side * NEUTRAL_VISIBLE_FRACTION) / 2);
    return clampAttentionVector(
      (left + (right - left) / 2 - centerX) / radius,
      -(top + (bottom - top) / 2 - centerY) / radius,
    );
  };

  const isGuideOnScreen = (adapter: HowItWorksAdapter): boolean => {
    const geom = adapter.getGeometry();
    if (!geom) return false;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const selectorTop = geom.selectorDocTop - scrollY;
    const anchorLeft = geom.anchorDocLeft - scrollX;
    return (
      selectorTop - geom.anchorHeight > geom.headerClearance &&
      selectorTop < vh &&
      anchorLeft + geom.anchorWidth > 0 &&
      anchorLeft < vw
    );
  };

  const canGuideReact = (adapter: HowItWorksAdapter): boolean => {
    if (disposed || !liveReady || !runtime) return false;
    const state = journeyState;
    if (!state || state.phase !== 'guide-idle' || !state.visible) return false;
    const snapshot = coordinator.getSnapshot();
    if (
      !isLiveMotionMode(snapshot) ||
      snapshot.motionMode !== 'expressive' ||
      snapshot.paused ||
      !snapshot.documentVisible ||
      document.hidden
    ) {
      return false;
    }
    if (
      runtime.getMode() !== 'live' ||
      !runtime.isReady() ||
      runtime.isPaused() ||
      runtime.getStats().suspended
    ) {
      return false;
    }
    return isGuideOnScreen(adapter);
  };

  const onGuideEvent = (
    adapter: HowItWorksAdapter,
    event: HowItWorksAdapterEvent,
  ): void => {
    if (disposed) return;
    if (event.type === 'geometry') {
      invalidateResponsiveAdapters();
      geometryDirty = true;
      scheduleJourney();
      return;
    }
    if (event.sequence <= guideLastEventSequence) return;
    guideLastEventSequence = event.sequence;
    if (!canGuideReact(adapter)) return;
    const state = journeyState;
    if (!state) return;
    const clock = motionNow(performance.now());
    if (event.type === 'scenario') {
      // Latest relevant reaction wins: replace any transient glance/proud.
      clearGuideProud();
      const scenarioTarget = guideAttentionTarget(
        state,
        adapter.getSelectedScenarioRect(),
      );
      const stepTarget = guideAttentionTarget(
        state,
        adapter.getActiveStepDemoRect(),
      );
      clearGuideScenarioReaction();
      guideScenarioReaction = {
        start: clock,
        until: clock + GUIDE_SCENARIO_GLANCE_MS,
        sequence: event.sequence,
        scenarioAx: scenarioTarget?.x ?? 0,
        scenarioAy: scenarioTarget?.y ?? -0.35,
        stepAx: stepTarget?.x ?? 0,
        stepAy: stepTarget?.y ?? 0,
      };
      setData(journeyLayer, 'mascotJourneyGuideReaction', 'scenario');
      setData(
        journeyLayer,
        'mascotJourneyGuideReactionSeq',
        String(event.sequence),
      );
      scheduleJourney();
    } else if (event.type === 'complete') {
      clearGuideScenarioReaction();
      guideProudUntil = clock + GUIDE_PROUD_MS;
      setData(journeyLayer, 'mascotJourneyGuideProud', 'active');
      setData(
        journeyLayer,
        'mascotJourneyGuideProudSeq',
        String(event.sequence),
      );
      clearGuideProudTimer();
      guideProudTimer = window.setTimeout(() => {
        guideProudTimer = 0;
        if (!disposed) scheduleJourney();
      }, GUIDE_PROUD_MS + 40);
      scheduleJourney();
    } else if (event.type === 'step') {
      clearGuideProud();
      clearGuideScenarioReaction();
      scheduleJourney();
    }
  };

  const onGuidePointer = (event: PointerEvent): void => {
    if (disposed || !guideSection || !liveReady) return;
    if (event.type === 'pointermove' && event.pointerType !== 'touch') {
      guidePointer = {
        x: event.clientX,
        y: event.clientY,
        t: motionNow(performance.now()),
      };
      clearGuidePointerTimer();
      guidePointerTimer = window.setTimeout(() => {
        guidePointerTimer = 0;
        if (!disposed) scheduleJourney();
      }, GUIDE_IDLE_POINTER_MS + 40);
      setData(journeyLayer, 'mascotJourneyGuidePointer', 'tracking');
      if (journeyState?.phase === 'guide-idle') scheduleJourney();
    } else {
      guidePointer = null;
      clearGuidePointerTimer();
      setData(journeyLayer, 'mascotJourneyGuidePointer', 'neutral');
      if (journeyState?.phase === 'guide-idle') scheduleJourney();
    }
  };

  const onGalleryPointer = (event: PointerEvent): void => {
    if (journeyState?.phase !== 'gallery') return;
    clearGalleryTimer();
    galleryPointer = event.type === 'pointermove' && event.pointerType !== 'touch'
      ? { x: event.clientX, y: event.clientY } : null;
    scheduleJourney();
  };
  const onFeatureGridEvent = (
    adapter: FeatureGridAdapter,
    event: FeatureGridAdapterEvent,
  ): void => {
    if (disposed || adapter !== boundFeatureGrid) return;
    if (event.type === 'geometry') {
      invalidateResponsiveAdapters();
      geometryDirty = true;
      scheduleJourney();
    } else if (event.type === 'attention') {
      if (
        journeyState?.phase === 'feature-grid-idle' ||
        journeyState?.phase === 'feature-grid-arrival'
      ) {
        scheduleJourney();
      }
    }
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
  let unsubscribeProductTabs: (() => void) | undefined;
  let boundProductTabs: ProductTabsAdapter | null = null;
  const bindProductTabs = (): void => {
    const adapter = getProductTabsAdapter();
    if (!adapter || adapter === boundProductTabs) return;
    unsubscribeProductTabs?.();
    boundProductTabs = adapter;
    lensLastSelectionSequence = adapter.getSelection().sequence;
    adapter.setMascotState(currentAnchorState);
    if (journeyState) adapter.setJourneyState(journeyState.phase, liveReady);
    unsubscribeProductTabs = adapter.subscribe((event) => {
      if (disposed) return;
      if (event.type === 'selection') {
        onLensSelection(adapter);
      } else if (event.type === 'geometry') {
        geometryDirty = true;
        scheduleJourney();
      }
    });
    geometryDirty = true;
    scheduleJourney();
  };
  bindProductTabs();
  window.addEventListener('lunes:product-tabs-ready', bindProductTabs);
  const bindHowItWorks = (): void => {
    const adapter = getHowItWorksAdapter();
    if (!adapter || adapter === boundHowItWorks) return;
    unsubscribeHowItWorks?.();
    boundHowItWorks = adapter;
    guideLastEventSequence = adapter.getState().sequence;
    adapter.setMascotState(currentAnchorState);
    if (journeyState) adapter.setJourneyState(journeyState.phase, liveReady);
    unsubscribeHowItWorks = adapter.subscribe((event) => {
      if (disposed) return;
      onGuideEvent(adapter, event);
    });
    geometryDirty = true;
    scheduleJourney();
  };
  bindHowItWorks();
  window.addEventListener('lunes:how-it-works-ready', bindHowItWorks);
  const bindFeatureGrid = (): void => {
    const adapter = getFeatureGridAdapter();
    if (!adapter || adapter === boundFeatureGrid) return;
    unsubscribeFeatureGrid?.();
    boundFeatureGrid = adapter;
    adapter.setMascotState(currentAnchorState);
    if (journeyState) adapter.setJourneyState(journeyState.phase, liveReady);
    unsubscribeFeatureGrid = adapter.subscribe((event) => {
      onFeatureGridEvent(adapter, event);
    });
    geometryDirty = true;
    scheduleJourney();
  };
  bindFeatureGrid();
  window.addEventListener('lunes:feature-grid-ready', bindFeatureGrid);
  const bindFaq = (): void => {
    const adapter = getFaqAdapter();
    if (!adapter || adapter === boundFaq) return;
    unsubscribeFaq?.(); boundFaq = adapter;
    adapter.setMascotState(currentAnchorState);
    unsubscribeFaq = adapter.subscribe(type => {
      if (disposed) return;
      if (type === 'geometry') { geometryDirty = true; getFinalCtaAdapter()?.invalidateGeometry(); }
      scheduleJourney();
    });
    geometryDirty = true; scheduleJourney();
  };
  bindFaq();
  window.addEventListener('lunes:faq-ready', bindFaq);
  const bindFinalCta = (): void => {
    const adapter=getFinalCtaAdapter();
    if(!adapter || adapter===boundFinalCta)return;
    unsubscribeFinalCta?.();boundFinalCta=adapter;
    adapter.setMascotState(currentAnchorState);
    unsubscribeFinalCta=adapter.subscribe(type=>{
      if(disposed)return;
      if(type==='geometry')geometryDirty=true;
      scheduleJourney();
    });
    geometryDirty=true;scheduleJourney();
  };
  bindFinalCta();
  window.addEventListener('lunes:final-cta-ready',bindFinalCta);
  for (const type of pointerEvents) galleryHost?.addEventListener(type, onGalleryPointer, { passive: true });
  for (const type of pointerEvents) shift.addEventListener(type, onShiftPointer, { passive: true });
  for (const type of pointerEvents) lensSection?.addEventListener(type, onLensPointer, { passive: true });
  for (const type of pointerEvents) guideSection?.addEventListener(type, onGuidePointer, { passive: true });
  button.addEventListener('click', onHopClick);
  window.addEventListener('resize', onWindowResize, { passive: true });
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  smallQuery.addEventListener('change', onBreakpointChange);

  if (typeof ResizeObserver !== 'undefined') {
    layoutObserver = new ResizeObserver(() => {
      if (disposed) return;
      invalidateResponsiveAdapters();
      geometryDirty = true;
      scheduleJourney();
    });
    layoutObserver.observe(hero);
    layoutObserver.observe(heroPreview);
    layoutObserver.observe(shift);
    layoutObserver.observe(learnCard);
    if (featureGridSection) layoutObserver.observe(featureGridSection);
    if (featureGridAnchor) layoutObserver.observe(featureGridAnchor);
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
      unsubscribeFinalCta?.(); boundFinalCta=null;
      window.removeEventListener('lunes:final-cta-ready',bindFinalCta);
      getFinalCtaAdapter()?.clearAttention();
      delete journeyLayer.dataset.mascotFooterEligible;
      unsubscribeFaq?.(); boundFaq = null;
      window.removeEventListener('lunes:faq-ready', bindFaq);
      getFaqAdapter()?.clearAttention();
      unsubscribeGallery?.();
      unsubscribeProductTabs?.();
      unsubscribeHowItWorks?.();
      unsubscribeHowItWorks = null;
      boundHowItWorks = null;
      unsubscribeFeatureGrid?.();
      unsubscribeFeatureGrid = null;
      boundFeatureGrid = null;
      window.removeEventListener('lunes:gallery-ready', bindGallery);
      window.removeEventListener('lunes:product-tabs-ready', bindProductTabs);
      window.removeEventListener('lunes:how-it-works-ready', bindHowItWorks);
      window.removeEventListener('lunes:feature-grid-ready', bindFeatureGrid);
      if (lensReactionTimer) {
        window.clearTimeout(lensReactionTimer);
        lensReactionTimer = 0;
      }
      if (lensPointerTimer) {
        window.clearTimeout(lensPointerTimer);
        lensPointerTimer = 0;
      }
      if (lensArrivalTimer) {
        window.clearTimeout(lensArrivalTimer);
        lensArrivalTimer = 0;
      }
      if (guideArrivalTimer) {
        window.clearTimeout(guideArrivalTimer);
        guideArrivalTimer = 0;
      }
      if (guideReactionTimer) {
        window.clearTimeout(guideReactionTimer);
        guideReactionTimer = 0;
      }
      if (guideProudTimer) {
        window.clearTimeout(guideProudTimer);
        guideProudTimer = 0;
      }
      if (guidePointerTimer) {
        window.clearTimeout(guidePointerTimer);
        guidePointerTimer = 0;
      }
      if (featureGridArrivalTimer) {
        window.clearTimeout(featureGridArrivalTimer);
        featureGridArrivalTimer = 0;
      }
      for (const type of pointerEvents) galleryHost?.removeEventListener(type, onGalleryPointer);
      for (const type of pointerEvents) shift.removeEventListener(type, onShiftPointer);
      for (const type of pointerEvents) lensSection?.removeEventListener(type, onLensPointer);
      for (const type of pointerEvents) guideSection?.removeEventListener(type, onGuidePointer);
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
