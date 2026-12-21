/**
 * Narrow host bridge between the Feature Grid section (Concept 02) and the
 * single page-level mascot journey controller.
 *
 * The adapter owns measured destination-anchor/bento geometry and the local
 * pointer-driven card attention state. It exposes those through a cached
 * read API so the journey controller (sole owner of the one MascotRuntime,
 * clipping, transforms, gaze/expression and arrival hops) does not re-measure
 * cards on the scroll hot path. The shared Ember Grid controller owns only
 * the decorative card loop and remains independent of this bridge.
 */

export type FeatureGridMascotState =
  | 'static'
  | 'loading'
  | 'live'
  | 'fallback'
  | 'runtime-fallback';

export interface FeatureGridCardGeometry {
  index: number;
  docLeft: number;
  docTop: number;
  docRight: number;
  docBottom: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface FeatureGridGeometry {
  vw: number;
  vh: number;
  small: boolean;
  mobile: boolean;
  headerClearance: number;
  sectionDocTop: number;
  sectionDocBottom: number;
  bentoDocLeft: number;
  bentoDocTop: number;
  bentoDocRight: number;
  bentoDocBottom: number;
  bentoWidth: number;
  bentoHeight: number;
  anchorDocLeft: number;
  anchorDocTop: number;
  anchorDocRight: number;
  anchorDocBottom: number;
  anchorWidth: number;
  anchorHeight: number;
  /** Visible silhouette width for the live square stage (96px desktop / 72px mobile). */
  anchorVisibleWidth: number;
  /** Desktop Card 04; tablet/mobile first card. */
  destinationCardIndex: number;
  destinationCardDocLeft: number;
  destinationCardDocTop: number;
  destinationCardDocRight: number;
  destinationCardDocBottom: number;
  cards: readonly FeatureGridCardGeometry[];
}

export interface FeatureGridAttention {
  index: number;
  /** Monotonic pointer-attention sequence (latest target wins). */
  sequence: number;
  changedAt: number;
  docCenterX: number;
  docCenterY: number;
  /** Restrained directional lean toward the hovered card (-3..3 degrees). */
  leanDeg: number;
}

export interface FeatureGridAdapterEvent {
  type: 'geometry' | 'attention';
  sequence: number;
}

export interface FeatureGridAdapter {
  readonly section: HTMLElement;
  readonly anchor: HTMLElement;
  readonly bento: HTMLElement;
  /** Cached measured bento/anchor/card geometry; invalidated on layout changes. */
  getGeometry(): FeatureGridGeometry | null;
  invalidateGeometry(): void;
  /** Current mouse-hovered card attention, or null after exit/touch. */
  getAttention(): Readonly<FeatureGridAttention> | null;
  setMascotState(state: FeatureGridMascotState): void;
  setJourneyState(phase: string | null, live: boolean): void;
  subscribe(listener: (event: FeatureGridAdapterEvent) => void): () => void;
}

export interface FeatureGridAdapterController {
  readonly adapter: FeatureGridAdapter;
  dispose(): void;
}

const SMALL_QUERY = '(max-width: 1000px)';
const MOBILE_QUERY = '(max-width: 640px)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

let activeFeatureGridAdapter: FeatureGridAdapter | null = null;
let activeController: FeatureGridAdapterController | null = null;

export function registerFeatureGridAdapter(
  adapter: FeatureGridAdapter,
): () => void {
  activeFeatureGridAdapter = adapter;
  window.dispatchEvent(new Event('lunes:feature-grid-ready'));
  return () => {
    if (activeFeatureGridAdapter === adapter) activeFeatureGridAdapter = null;
  };
}

export function getFeatureGridAdapter(): FeatureGridAdapter | null {
  return activeFeatureGridAdapter;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function setData(element: HTMLElement, key: string, value: string): void {
  const dataset = element.dataset as Record<string, string | undefined>;
  if (dataset[key] !== value) dataset[key] = value;
}

/**
 * Initialize the local Feature Grid adapter (geometry cache, pointer card
 * attention and adapter registration). Returns a disposable controller so
 * remounts do not leave duplicate observers/listeners behind.
 */
export function initFeatureGridAdapter(
  section: HTMLElement,
): FeatureGridAdapterController {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !section
  ) {
    return {
      adapter: {
        section: document.createElement('section'),
        anchor: document.createElement('div'),
        bento: document.createElement('div'),
        getGeometry: () => null,
        invalidateGeometry() {},
        getAttention: () => null,
        setMascotState() {},
        setJourneyState() {},
        subscribe: () => () => {},
      },
      dispose() {},
    };
  }

  if (
    activeController &&
    activeController.adapter.section === section &&
    section.isConnected
  ) {
    return activeController;
  }
  if (activeController) activeController.dispose();

  const anchor = section.querySelector<HTMLElement>('[data-feature-grid-anchor]');
  const bento =
    section.querySelector<HTMLElement>('.bento') ??
    section.querySelector<HTMLElement>('[data-ember-group]');
  const cards = Array.from(
    section.querySelectorAll<HTMLElement>('[data-feature-grid-card]'),
  );

  if (!anchor || !bento || cards.length === 0) {
    const noop: FeatureGridAdapterController = {
      adapter: {
        section,
        anchor: anchor ?? section,
        bento: bento ?? section,
        getGeometry: () => null,
        invalidateGeometry() {},
        getAttention: () => null,
        setMascotState() {},
        setJourneyState() {},
        subscribe: () => () => {},
      },
      dispose() {},
    };
    return noop;
  }

  const smallQuery = window.matchMedia(SMALL_QUERY);
  const mobileQuery = window.matchMedia(MOBILE_QUERY);
  const reduceQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  const root = document.documentElement;

  let disposed = false;
  let geometryCache: FeatureGridGeometry | null = null;
  let attention: FeatureGridAttention | null = null;
  let hoveredIndex: number | null = null;
  let attentionSequence = 0;
  let layoutObserver: ResizeObserver | null = null;
  let rootObserver: MutationObserver | null = null;
  let headerObserver: MutationObserver | null = null;
  let unregisterAdapter: (() => void) | null = null;
  const subscribers = new Set<(event: FeatureGridAdapterEvent) => void>();

  const notify = (event: FeatureGridAdapterEvent): void => {
    if (disposed) return;
    for (const listener of subscribers) {
      try {
        listener(event);
      } catch {
        /* one host listener must not break Feature Grid usability */
      }
    }
  };

  const motionAllowed = (): boolean => {
    if (disposed || document.hidden || reduceQuery.matches) return false;
    if (root.dataset.motion === 'off') return false;
    if (root.dataset.motionPaused === 'true') return false;
    return true;
  };

  const computeGeometry = (): FeatureGridGeometry | null => {
    if (disposed) return null;
    if (geometryCache) return geometryCache;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const sectionRect = section.getBoundingClientRect();
    const bentoRect = bento.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    if (
      sectionRect.width <= 0 ||
      bentoRect.width <= 0 ||
      bentoRect.height <= 0 ||
      anchorRect.width <= 0 ||
      anchorRect.height <= 0
    ) {
      return null;
    }
    const small = smallQuery.matches;
    const mobile = mobileQuery.matches;
    const destinationCardIndex = small ? 0 : 3;
    const cardGeometry = cards.map((card, index) => {
      const rect = card.getBoundingClientRect();
      const docLeft = rect.left + scrollX;
      const docTop = rect.top + scrollY;
      return {
        index,
        docLeft,
        docTop,
        docRight: rect.right + scrollX,
        docBottom: rect.bottom + scrollY,
        width: rect.width,
        height: rect.height,
        centerX: docLeft + rect.width / 2,
        centerY: docTop + rect.height / 2,
      };
    });
    const destination =
      cardGeometry[destinationCardIndex] ?? cardGeometry[0];
    if (!destination || destination.width <= 0 || destination.height <= 0) {
      return null;
    }
    let headerClearance = vw <= 640 ? 64 : 80;
    const header = document.querySelector<HTMLElement>('[data-site-header]');
    if (header) {
      const headerRect = header.getBoundingClientRect();
      if (headerRect.height > 0) headerClearance = Math.max(0, headerRect.bottom);
    }
    geometryCache = {
      vw,
      vh,
      small,
      mobile,
      headerClearance,
      sectionDocTop: sectionRect.top + scrollY,
      sectionDocBottom: sectionRect.bottom + scrollY,
      bentoDocLeft: bentoRect.left + scrollX,
      bentoDocTop: bentoRect.top + scrollY,
      bentoDocRight: bentoRect.right + scrollX,
      bentoDocBottom: bentoRect.bottom + scrollY,
      bentoWidth: bentoRect.width,
      bentoHeight: bentoRect.height,
      anchorDocLeft: anchorRect.left + scrollX,
      anchorDocTop: anchorRect.top + scrollY,
      anchorDocRight: anchorRect.right + scrollX,
      anchorDocBottom: anchorRect.bottom + scrollY,
      anchorWidth: anchorRect.width,
      anchorHeight: anchorRect.height,
      anchorVisibleWidth: anchorRect.width,
      destinationCardIndex,
      destinationCardDocLeft: destination.docLeft,
      destinationCardDocTop: destination.docTop,
      destinationCardDocRight: destination.docRight,
      destinationCardDocBottom: destination.docBottom,
      cards: cardGeometry,
    };
    return geometryCache;
  };

  const clearAttention = (): void => {
    if (!attention && hoveredIndex === null) return;
    hoveredIndex = null;
    if (!attention) return;
    attention = null;
    attentionSequence += 1;
    setData(section, 'featureGridAttention', 'none');
    notify({ type: 'attention', sequence: attentionSequence });
  };

  const setAttentionFor = (index: number): void => {
    if (disposed) return;
    if (!motionAllowed()) {
      clearAttention();
      return;
    }
    const geometry = computeGeometry();
    const card = geometry?.cards[index];
    if (!geometry || !card) {
      clearAttention();
      return;
    }
    if (attention && attention.index === index) return;
    const bentoCenter = geometry.bentoDocLeft + geometry.bentoWidth / 2;
    const normalizedX = clamp(
      (card.centerX - bentoCenter) / Math.max(1, geometry.bentoWidth / 2),
      -1,
      1,
    );
    attentionSequence += 1;
    attention = {
      index,
      sequence: attentionSequence,
      changedAt: performance.now(),
      docCenterX: card.centerX,
      docCenterY: card.centerY,
      leanDeg: normalizedX * 3,
    };
    hoveredIndex = index;
    setData(section, 'featureGridAttention', String(index));
    notify({ type: 'attention', sequence: attentionSequence });
  };

  const handleGeometryChange = (): void => {
    if (disposed) return;
    geometryCache = null;
    if (hoveredIndex !== null) {
      if (motionAllowed()) {
        const index = hoveredIndex;
        attention = null;
        hoveredIndex = null;
        setAttentionFor(index);
      } else {
        clearAttention();
      }
    }
    notify({ type: 'geometry', sequence: 0 });
  };

  const cardHandlers = cards.map((card, index) => {
    const onPointerEnter = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return;
      if (!motionAllowed()) return;
      hoveredIndex = index;
      setAttentionFor(index);
    };
    const onPointerLeave = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return;
      if (hoveredIndex !== index) return;
      const related = event.relatedTarget;
      if (
        related instanceof Element &&
        related.closest('[data-feature-grid-card]')
      ) {
        return;
      }
      clearAttention();
    };
    card.addEventListener('pointerenter', onPointerEnter);
    card.addEventListener('pointerleave', onPointerLeave);
    return { card, onPointerEnter, onPointerLeave };
  });

  const onSectionLeave = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') return;
    clearAttention();
  };
  const onSectionCancel = (): void => clearAttention();
  section.addEventListener('pointerleave', onSectionLeave);
  section.addEventListener('pointercancel', onSectionCancel);

  const onModeChange = (): void => {
    if (disposed) return;
    if (!motionAllowed()) clearAttention();
  };
  const onVisibilityChange = (): void => onModeChange();
  document.addEventListener('visibilitychange', onVisibilityChange);
  reduceQuery.addEventListener('change', onModeChange);
  rootObserver = new MutationObserver(onModeChange);
  rootObserver.observe(root, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-motion-paused'],
  });

  const onViewportChange = (): void => handleGeometryChange();
  const onFontsSettled = (): void => handleGeometryChange();
  window.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('orientationchange', onViewportChange, { passive: true });
  smallQuery.addEventListener('change', onViewportChange);
  mobileQuery.addEventListener('change', onViewportChange);

  const header = document.querySelector<HTMLElement>('[data-site-header]');
  if (header) {
    headerObserver = new MutationObserver(handleGeometryChange);
    headerObserver.observe(header, { attributes: true, attributeFilter: ['class'] });
  }
  if (typeof ResizeObserver !== 'undefined') {
    layoutObserver = new ResizeObserver(handleGeometryChange);
    layoutObserver.observe(section);
    layoutObserver.observe(bento);
    layoutObserver.observe(anchor);
    if (document.body) layoutObserver.observe(document.body);
    if (header) layoutObserver.observe(header);
    for (const card of cards) layoutObserver.observe(card);
  }
  if (typeof document.fonts?.ready?.then === 'function') {
    void document.fonts.ready
      .then(() => {
        if (!disposed) onFontsSettled();
      })
      .catch(() => {
        /* font readiness is only a layout refresh hint */
      });
  }
  if (document.fonts && typeof document.fonts.addEventListener === 'function') {
    document.fonts.addEventListener('loadingdone', onFontsSettled);
  }

  const adapter: FeatureGridAdapter = {
    section,
    anchor,
    bento,
    getGeometry(): FeatureGridGeometry | null {
      return disposed ? null : computeGeometry();
    },
    invalidateGeometry(): void {
      geometryCache = null;
    },
    getAttention(): Readonly<FeatureGridAttention> | null {
      return disposed ? null : attention;
    },
    setMascotState(state: FeatureGridMascotState): void {
      if (disposed) return;
      if (anchor.dataset.featureGridMascotState !== state) {
        anchor.dataset.featureGridMascotState = state;
      }
    },
    setJourneyState(phase: string | null, live: boolean): void {
      if (disposed) return;
      setData(section, 'featureGridJourneyPhase', phase ?? 'none');
      setData(section, 'featureGridJourneyLive', String(live));
      setData(anchor, 'featureGridJourney', phase ?? 'none');
    },
    subscribe(listener: (event: FeatureGridAdapterEvent) => void): () => void {
      if (disposed) return () => {};
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
  };

  unregisterAdapter = registerFeatureGridAdapter(adapter);
  setData(section, 'featureGridReady', 'true');
  setData(section, 'featureGridAttention', 'none');

  const controller: FeatureGridAdapterController = {
    adapter,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      hoveredIndex = null;
      attention = null;
      subscribers.clear();
      layoutObserver?.disconnect();
      layoutObserver = null;
      rootObserver?.disconnect();
      rootObserver = null;
      headerObserver?.disconnect();
      headerObserver = null;
      unregisterAdapter?.();
      unregisterAdapter = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery.removeEventListener('change', onModeChange);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
      smallQuery.removeEventListener('change', onViewportChange);
      mobileQuery.removeEventListener('change', onViewportChange);
      if (document.fonts && typeof document.fonts.removeEventListener === 'function') {
        document.fonts.removeEventListener('loadingdone', onFontsSettled);
      }
      for (const entry of cardHandlers) {
        entry.card.removeEventListener('pointerenter', entry.onPointerEnter);
        entry.card.removeEventListener('pointerleave', entry.onPointerLeave);
      }
      section.removeEventListener('pointerleave', onSectionLeave);
      section.removeEventListener('pointercancel', onSectionCancel);
      delete section.dataset.featureGridAttention;
      delete section.dataset.featureGridReady;
      delete section.dataset.featureGridJourneyPhase;
      delete section.dataset.featureGridJourneyLive;
      delete anchor.dataset.featureGridJourney;
      if (activeController === controller) activeController = null;
    },
  };
  activeController = controller;
  return controller;
}

export function disposeFeatureGridAdapter(): void {
  activeController?.dispose();
  activeController = null;
}
