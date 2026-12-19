/**
 * Feature Carousel (Concept 03) host controller.
 *
 * Wires the measured Butterflow rail to its top-right chevrons, mode/pause/
 * reduced-motion lifecycle, single gallery scheduler and the adjacent-card
 * Card Hopper timeline. Heavy scene/mascot work stays in the one page-level
 * MascotJourney controller; this module only exposes cached gallery anchors/
 * hop state through `gallery-adapter.ts` and reports its journey phase back.
 */

import { getHeroMotion } from './hero-motion';
import { createButterflowController } from './butterflow-controller';
import type { ButterflowController, ButterflowHopState } from './butterflow-controller';
import type { MotionCoordinator } from './motion-coordinator';
import type { MotionSnapshot } from './types';
import {
  registerGalleryAdapter,
  type GalleryAdapter,
  type GalleryCardHopState,
  type GalleryCardHopVisual,
  type GalleryGeometry,
  type GalleryOccupiedCard,
} from '../mascot/gallery-adapter';

type GalleryMode = 'expressive' | 'quiet' | 'off' | 'reduced';

interface CarouselModeState {
  mode: GalleryMode;
  paused: boolean;
  documentVisible: boolean;
  dpr: number;
}

export interface FeatureCarouselController {
  readonly gallery: HTMLElement;
  dispose(): void;
}

const HOP_ANTICIPATION_END = 0.14;
const HOP_AIRBORNE_END = 0.78;
const POST_HOP_DELAY_MS = 36;
const HOP_DISTANCE_2_MS = 440;
const HOP_DISTANCE_3_MS = 340;
const HOP_BASE_MS = 620;


function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function ease(value: number): number {
  const v = clamp01(value);
  return v * v * (3 - 2 * v);
}

function setData(element: HTMLElement, key: string, value: string): void {
  const dataset = element.dataset as Record<string, string | undefined>;
  if (dataset[key] !== value) dataset[key] = value;
}

function isLiveMode(mode: GalleryMode): boolean {
  return mode === 'expressive' || mode === 'quiet';
}

function readFallbackState(): CarouselModeState {
  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const raw = root.dataset.motion;
  const mode: GalleryMode = reduceQuery.matches
    ? 'reduced'
    : raw === 'off'
      ? 'off'
      : raw === 'quiet'
        ? 'quiet'
        : 'expressive';
  return {
    mode,
    paused: root.dataset.motionPaused === 'true',
    documentVisible: !document.hidden,
    dpr: window.devicePixelRatio || 1,
  };
}

function fromSnapshot(snapshot: Readonly<MotionSnapshot>): CarouselModeState {
  return {
    mode: snapshot.motionMode,
    paused: snapshot.paused,
    documentVisible: snapshot.documentVisible && !document.hidden,
    dpr: window.devicePixelRatio || 1,
  };
}

let activeCarousel: FeatureCarouselController | null = null;

export function initFeatureCarousel(): FeatureCarouselController {
  if (activeCarousel && activeCarousel.gallery.isConnected) {
    return activeCarousel;
  }

  const gallery = document.querySelector<HTMLElement>('[data-feature-carousel]');
  if (!gallery) {
    return { gallery: document.createElement('div'), dispose() {} };
  }

  const track = gallery.querySelector<HTMLElement>('[data-gallery-track]');
  const stage = gallery.querySelector<HTMLElement>('[data-gallery-stage]');
  const rail = gallery.querySelector<HTMLElement>('[data-gallery-rail]');
  const anchor = gallery.querySelector<HTMLElement>('[data-gallery-anchor]');
  const prevButton = gallery.querySelector<HTMLButtonElement>('[data-gallery-prev]');
  const nextButton = gallery.querySelector<HTMLButtonElement>('[data-gallery-next]');
  const cards = rail
    ? Array.from(rail.querySelectorAll<HTMLElement>('[data-gallery-card]'))
    : [];

  if (
    !track ||
    !stage ||
    !rail ||
    !anchor ||
    !prevButton ||
    !nextButton ||
    cards.length === 0
  ) {
    gallery.dataset.galleryReady = 'true';
    return { gallery, dispose() {} };
  }

  let disposed = false;
  let modeState: CarouselModeState = readFallbackState();
  let butterflow: ButterflowController | null = null;
  let coordinatorRef: MotionCoordinator | null = null;
  let unsubscribeCoordinator: (() => void) | null = null;
  let unregisterAdapter: (() => void) | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let mutationObserver: MutationObserver | null = null;

  // --- Adjacent-card hopper timeline (one hop at a time, never skip) --------
  let hopCardIndex = 0;
  let hopperRequestedIndex = 0;
  let cardHop: GalleryCardHopState | null = null;
  let postHopUntil = 0;
  let journeyPhase: string | null = null;
  let journeyLive = false;
  let hopEpoch = 0;

  const subscribers = new Set<() => void>();

  const isLinkedNow = (): boolean => isLiveMode(modeState.mode);
  const frozen = (): boolean => modeState.paused || !modeState.documentVisible;
  let frozenAt: number | null = frozen() ? performance.now() : null;

  const isHopperPhaseEligible = (): boolean =>
    journeyLive && (journeyPhase === 'gallery' || journeyPhase === 'card-hop');

  const canHopNow = (): boolean =>
    isLinkedNow() &&
    !frozen() &&
    modeState.mode === 'expressive' &&
    isHopperPhaseEligible() &&
    !document.hidden;

  const getHopVisual = (now: number): GalleryCardHopVisual => {
    const a = cardHop;
    if (!a) {
      return {
        active: false,
        position: hopCardIndex,
        lift: 0,
        tilt: 0,
        from: hopCardIndex,
        to: hopCardIndex,
        progress: 1,
      };
    }
    const mobile =
      butterflow?.getGeometry()?.mobile ?? window.innerWidth <= 640;
    const t = clamp01(((frozenAt ?? now) - a.start) / a.duration);
    const u = clamp01((t - HOP_ANTICIPATION_END) / (HOP_AIRBORNE_END - HOP_ANTICIPATION_END));
    const dir = Math.sign(a.to - a.from) || 1;
    const position = a.from + (a.to - a.from) * ease(u);
    let lift = 0;
    let tilt = 0;
    if (t < HOP_ANTICIPATION_END) {
      tilt = (-dir * 3 * t) / HOP_ANTICIPATION_END;
    } else if (t < HOP_AIRBORNE_END) {
      lift = (mobile ? 0.24 : 0.26) * 4 * u * (1 - u);
      tilt = dir * 6 * Math.sin(2 * Math.PI * u);
    } else {
      const v = (t - HOP_AIRBORNE_END) / (1 - HOP_AIRBORNE_END);
      tilt = dir * 4 * Math.sin(v * Math.PI * 3) * (1 - v);
    }
    return {
      active: true,
      position,
      lift,
      tilt,
      from: a.from,
      to: a.to,
      progress: t,
    };
  };

  const resetHops = (nearest: number): void => {
    hopCardIndex = nearest;
    hopperRequestedIndex = nearest;
    cardHop = null;
    postHopUntil = 0;
    hopEpoch += 1;
  };

  const getOccupiedCard = (
    now: number,
    scrollY: number,
    visibleWidth: number,
  ): GalleryOccupiedCard | null => {
    const geom = butterflow?.getGeometry();
    if (!geom) return null;
    const railState = butterflow?.getRailState();
    const railVisual = railState?.railVisual ?? 0;
    const visual = getHopVisual(now);
    const maxIndex = Math.max(0, cards.length - 1);
    const railPosition =
      geom.railMax > 1
        ? clamp01(railVisual / geom.railMax) * maxIndex
        : 0;
    // The occupied card must be the card actually in front of the rail. After
    // a large scroll jump the hopper target can update before the rail has
    // sprung there, which would otherwise anchor to a card still thousands of
    // pixels offscreen. Keep the hopper visual only while it is coherent with
    // the rail's real position; otherwise follow the rail.
    let position = Math.min(maxIndex, Math.max(0, visual.position));
    if (Math.abs(position - railPosition) > 1.25) {
      position = Math.min(maxIndex, Math.max(0, railPosition));
    }
    const cardDocLeft =
      geom.card0DocLeftBase - railVisual + position * geom.cardStep;
    const anchorDocLeft =
      butterflow?.getCardAnchorDocLeft(position, visibleWidth) ?? cardDocLeft;
    const cardDocTop =
      (butterflow?.getStageDocTop(scrollY) ?? 0) + geom.cardTopOffset;
    return {
      position,
      index: Math.min(maxIndex, Math.max(0, Math.round(position))),
      anchorDocLeft,
      cardDocTop,
      cardDocBottom: cardDocTop + geom.cardHeight,
      cardDocLeft,
      cardDocRight: cardDocLeft + geom.cardWidth,
      cardWidth: geom.cardWidth,
      cardHeight: geom.cardHeight,
      hopping: visual.active,
    };
  };

  const invalidateHops = (): void => {
    if (disposed) return;
    const occupied = getOccupiedCard(performance.now(), window.scrollY || 0, butterflow?.getGeometry()?.mascotWidth ?? 0);
    hopEpoch += 1;
    const nextIndex = occupied?.index ?? hopCardIndex;
    hopCardIndex = nextIndex;
    hopperRequestedIndex = nextIndex;
    cardHop = null;
    postHopUntil = 0;
    syncGalleryData();
    notifySubscribers();
  };

  const prepareStep = (now: number, requestedIndex: number): void => {
    hopperRequestedIndex = requestedIndex;

    // Finish the current adjacent landing before any retargeting.
    if (cardHop && now >= cardHop.start + cardHop.duration) {
      hopCardIndex = cardHop.to;
      cardHop = null;
      postHopUntil = now + POST_HOP_DELAY_MS;
    }

    // Quiet/restrained expressiveness never performs elaborate card hops.
    if (modeState.mode === 'quiet' || !journeyLive ||
        (journeyPhase !== 'gallery-arrival' && !isHopperPhaseEligible())) {
      if (hopCardIndex !== requestedIndex || cardHop) {
        hopCardIndex = requestedIndex;
        cardHop = null;
        postHopUntil = 0;
      }
      return;
    }

    if (!canHopNow() || cardHop) return;
    if (hopCardIndex === requestedIndex) return;
    if (now < postHopUntil) return;

    const distance = Math.abs(requestedIndex - hopCardIndex);
    const direction = Math.sign(requestedIndex - hopCardIndex);
    if (direction === 0) return;
    const from = hopCardIndex;
    const to = hopCardIndex + direction;
    const duration =
      distance > 2
        ? HOP_DISTANCE_3_MS
        : distance > 1
          ? HOP_DISTANCE_2_MS
          : HOP_BASE_MS;
    cardHop = { from, to, start: now, duration };
  };

  const getHopState = (now: number): ButterflowHopState => ({
    cardIndex: hopCardIndex,
    active: cardHop !== null,
    canHop: canHopNow(),
    visual: getHopVisual(now),
  });

  const syncGalleryData = (): void => {
    const railState = butterflow?.getRailState();
    const geom = butterflow?.getGeometry() ?? null;
    if (railState) {
      setData(gallery, 'galleryLinked', String(railState.linked));
      setData(gallery, 'galleryPinned', String(railState.pinned));
    }
    if (geom) {
      setData(gallery, 'galleryRailMax', String(geom.railMax));
      setData(gallery, 'galleryStageTop', String(geom.top));
    }
    setData(gallery, 'galleryCard', String(hopCardIndex + 1));
    setData(gallery, 'galleryRequestedCard', String(hopperRequestedIndex + 1));
    setData(
      gallery,
      'galleryHop',
      cardHop ? `${cardHop.from + 1}>${cardHop.to + 1}` : 'idle',
    );
    setData(gallery, 'galleryHopping', cardHop ? 'true' : 'false');
    setData(gallery, 'galleryHopEpoch', String(hopEpoch));
  };

  const notifySubscribers = (): void => {
    if (disposed) return;
    for (const listener of subscribers) {
      try {
        listener();
      } catch {
        /* one journey listener must not break the gallery */
      }
    }
  };

  const handleRailChange = (): void => {
    if (disposed) return;
    syncGalleryData();
    notifySubscribers();
  };

  // Create hopper closures first; butterflow's initial configure calls these.
  butterflow = createButterflowController({
    gallery,
    track,
    stage,
    rail,
    cards,
    anchor,
    prevButton,
    nextButton,
    isLinked: isLinkedNow,
    frozen,
    prepareStep,
    getHopState,
    resetHops,
    onChange: handleRailChange,
  });

  const adapter: GalleryAdapter = {
    stage,
    get hop() { return cardHop; },
    getGeometry(): GalleryGeometry | null {
      return butterflow?.getGeometry() ?? null;
    },
    getHopVisual(now: number): GalleryCardHopVisual {
      return getHopVisual(now);
    },
    getCardAnchorDocLeft(index: number, visibleWidth: number): number {
      return butterflow?.getCardAnchorDocLeft(index, visibleWidth) ?? 0;
    },
    getOccupiedCard(now: number, scrollY: number, visibleWidth: number): GalleryOccupiedCard | null {
      return getOccupiedCard(now, scrollY, visibleWidth);
    },
    invalidateHops,
    getStageDocTop(scrollY: number): number {
      return butterflow?.getStageDocTop(scrollY) ?? 0;
    },
    setJourneyState(phase: string | null, live: boolean): void {
      if (journeyPhase === phase && journeyLive === live) return;
      journeyPhase = phase;
      journeyLive = live;
      if (!isHopperPhaseEligible() && cardHop) {
        const occupied = getOccupiedCard(
          performance.now(),
          window.scrollY || 0,
          butterflow?.getGeometry()?.mascotWidth ?? 0,
        );
        resetHops(occupied?.index ?? hopperRequestedIndex);
      }
      setData(gallery, 'galleryJourneyPhase', phase ?? 'none');
      setData(gallery, 'galleryJourneyLive', String(live));
      syncGalleryData();
      butterflow?.schedule();
    },
    subscribe(listener: () => void): () => void {
      if (disposed) return () => {};
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
  };
  unregisterAdapter = registerGalleryAdapter(adapter);

  const applyModeState = (next: CarouselModeState): void => {
    if (disposed) return;
    const changed =
      next.mode !== modeState.mode ||
      next.paused !== modeState.paused ||
      next.documentVisible !== modeState.documentVisible ||
      next.dpr !== modeState.dpr;
    if (!changed) return;
    const remeasure = next.mode !== modeState.mode || next.dpr !== modeState.dpr;
    modeState = next;
    if (frozen()) frozenAt ??= performance.now();
    else if (frozenAt !== null) {
      if (cardHop) cardHop.start += performance.now() - frozenAt;
      frozenAt = null;
    }
    const linked = isLinkedNow();
    setData(gallery, 'galleryMode', modeState.mode);
    setData(gallery, 'galleryPaused', String(modeState.paused));
    setData(gallery, 'galleryDocumentVisible', String(modeState.documentVisible));
    setData(gallery, 'galleryLinked', String(linked));
    if (remeasure) butterflow?.refreshGeometry();
    else butterflow?.schedule();
  };

  const applySnapshot = (snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed) return;
    applyModeState(fromSnapshot(snapshot));
  };

  const updateFallbackState = (): void => {
    if (disposed || coordinatorRef) return;
    applyModeState(readFallbackState());
  };

  const bindCoordinator = (coordinator: MotionCoordinator): void => {
    if (disposed) return;
    coordinatorRef = coordinator;
    mutationObserver?.disconnect();
    mutationObserver = null;
    unsubscribeCoordinator?.();
    unsubscribeCoordinator = coordinator.subscribe(applySnapshot);
  };

  const onMotionReady = (event: Event): void => {
    const detail = (event as CustomEvent<{ coordinator?: MotionCoordinator }>).detail;
    const coordinator = detail?.coordinator;
    if (!coordinator || coordinator === coordinatorRef) return;
    bindCoordinator(coordinator);
  };

  window.addEventListener('lunes:motion-ready', onMotionReady);
  const heroMotion = getHeroMotion();
  if (heroMotion) {
    bindCoordinator(heroMotion.coordinator);
  } else {
    mutationObserver = new MutationObserver(() => updateFallbackState());
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion', 'data-motion-paused'],
    });
  }

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const smallQuery = window.matchMedia('(max-width: 1000px)');
  const mobileQuery = window.matchMedia('(max-width: 640px)');
  const onResize = (): void => {
    if (disposed) return;
    updateFallbackState();
    butterflow?.refreshGeometry();
  };
  const onBreakpoint = (): void => {
    if (disposed) return;
    updateFallbackState();
    butterflow?.refreshGeometry();
  };
  const onReduceChange = (): void => {
    if (disposed) return;
    updateFallbackState();
  };
  const onVisibilityChange = (): void => {
    if (disposed) return;
    updateFallbackState();
  };
  let resolution = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  const onResolution = (): void => {
    resolution = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolution.addEventListener('change', onResolution, { once: true });
    onResize();
  };
  resolution.addEventListener('change', onResolution, { once: true });

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  smallQuery.addEventListener('change', onBreakpoint);
  mobileQuery.addEventListener('change', onBreakpoint);
  reduceQuery.addEventListener('change', onReduceChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(stage);
    resizeObserver.observe(document.body);
  }

  if (typeof document.fonts?.ready?.then === 'function') {
    void document.fonts.ready
      .then(() => {
        if (!disposed) butterflow?.refreshGeometry();
      })
      .catch(() => {
        /* font readiness is only a geometry refresh hint */
      });
  }

  setData(gallery, 'galleryMode', modeState.mode);
  setData(gallery, 'galleryPaused', String(modeState.paused));
  setData(gallery, 'galleryDocumentVisible', String(modeState.documentVisible));
  setData(gallery, 'galleryLinked', String(isLinkedNow()));
  syncGalleryData();

  // Initial geometry refresh in case state was applied before butterflow.
  butterflow.refreshGeometry();
  gallery.dataset.galleryReady = 'true';

  const controller: FeatureCarouselController = {
    gallery,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('resize', onResize);
      resolution.removeEventListener('change', onResolution);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('lunes:motion-ready', onMotionReady);
      smallQuery.removeEventListener('change', onBreakpoint);
      mobileQuery.removeEventListener('change', onBreakpoint);
      reduceQuery.removeEventListener('change', onReduceChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver?.disconnect();
      resizeObserver = null;
      mutationObserver?.disconnect();
      mutationObserver = null;
      unsubscribeCoordinator?.();
      unsubscribeCoordinator = null;
      unregisterAdapter?.();
      unregisterAdapter = null;
      butterflow?.dispose();
      butterflow = null;
      subscribers.clear();
      if (gallery.dataset.galleryReady === 'true') {
        delete gallery.dataset.galleryReady;
      }
      if (activeCarousel === controller) activeCarousel = null;
    },
  };

  activeCarousel = controller;
  return controller;
}

export function disposeFeatureCarousel(): void {
  activeCarousel?.dispose();
}
