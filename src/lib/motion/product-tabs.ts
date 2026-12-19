/**
 * Product Tabs (Concept 01) host controller.
 *
 * Owns the single Liquid Selection authority for the Product Lens section:
 *   - progressive enhancement: native buttons stay hidden without JS and all
 *     four panels remain visible/readable in the initial HTML;
 *   - ARIA tablist/tab/tabpanel wiring with roving tabindex, unique IDs,
 *     hidden inactive panels and auto-activation keyboard navigation
 *     (ArrowLeft/Right/Home/End plus Up/Down in the two-row mobile layout);
 *   - measured pill geometry relative to the bordered tab track (includes the
 *     track borders) with X/Y transforms, retargeting from the current
 *     presentation, instant initial/font/resize/breakpoint alignment, and no
 *     continuous animation loop;
 *   - one caption crossfade authority using Web Animations (340ms, opacity
 *     0..1 + Y 5px..0), cancelling stale animations and keeping the frame
 *     stationary;
 *   - shared MotionCoordinator preference/pause/visibility gating (paused,
 *     reduced motion, off and hidden documents switch immediately; quiet stays
 *     restrained/usable);
 *   - the Product Tabs adapter exposing cached frame/anchor/selection geometry
 *     to the single page-level mascot journey controller.
 */

import { getHeroMotion } from './hero-motion';
import type { MotionCoordinator } from './motion-coordinator';
import type { MotionSnapshot } from './types';
import {
  registerProductTabsAdapter,
  type ProductTabsAdapter,
  type ProductTabsAdapterEvent,
  type ProductTabsGeometry,
  type ProductTabsMascotState,
  type ProductTabsSelectionSource,
  type ProductTabsSelectionState,
} from '../mascot/product-tabs-adapter';

type LensMode = 'expressive' | 'quiet' | 'off' | 'reduced';

interface LensModeState {
  mode: LensMode;
  paused: boolean;
  documentVisible: boolean;
}

export interface ProductTabsController {
  readonly section: HTMLElement;
  dispose(): void;
}

const TABLIST_LABEL = 'Explore Lunes capabilities';
const CAPTION_DURATION_MS = 340;
const CAPTION_EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const CAPTION_OFFSET_Y = '5px';

function setData(element: HTMLElement, key: string, value: string): void {
  const dataset = element.dataset as Record<string, string | undefined>;
  if (dataset[key] !== value) dataset[key] = value;
}

function isLiveUiMode(mode: LensMode): boolean {
  return mode === 'expressive' || mode === 'quiet';
}

function readFallbackState(): LensModeState {
  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const raw = root.dataset.motion;
  const mode: LensMode = reduceQuery.matches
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
  };
}

function fromSnapshot(snapshot: Readonly<MotionSnapshot>): LensModeState {
  return {
    mode: snapshot.motionMode,
    paused: snapshot.paused,
    documentVisible: snapshot.documentVisible && !document.hidden,
  };
}

let activeProductTabs: ProductTabsController | null = null;

export function initProductTabs(): ProductTabsController {
  if (activeProductTabs && activeProductTabs.section.isConnected) {
    return activeProductTabs;
  }

  const section = document.querySelector<HTMLElement>('[data-product-tabs]');
  if (!section) {
    return { section: document.createElement('section'), dispose() {} };
  }

  const list = section.querySelector<HTMLElement>('[data-lens-tabs]');
  const pill = section.querySelector<HTMLElement>('[data-lens-pill]');
  const showcase = section.querySelector<HTMLElement>('[data-lens-showcase]');
  const anchor = section.querySelector<HTMLElement>('[data-lens-anchor]');
  const tabs = list
    ? Array.from(list.querySelectorAll<HTMLButtonElement>('[data-lens-tab]'))
    : [];
  const panels = Array.from(section.querySelectorAll<HTMLElement>('[data-lens-panel]'));

  if (
    !list ||
    !pill ||
    !showcase ||
    !anchor ||
    tabs.length === 0 ||
    tabs.length !== panels.length
  ) {
    section.dataset.lensReady = 'false';
    return { section, dispose() {} };
  }

  let disposed = false;
  let selected = -1;
  let modeState: LensModeState = readFallbackState();
  let captionAnimation: Animation | null = null;
  let coordinatorRef: MotionCoordinator | null = null;
  let unsubscribeCoordinator: (() => void) | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let mutationObserver: MutationObserver | null = null;
  let unregisterAdapter: (() => void) | null = null;

  const subscribers = new Set<(event: ProductTabsAdapterEvent) => void>();
  let geometryCache: ProductTabsGeometry | null = null;
  let selectionState: ProductTabsSelectionState = {
    index: 0,
    sequence: 0,
    changedAt: 0,
    source: 'init',
  };
  let journeyPhase: string | null = null;
  let journeyLive = false;

  const animateNow = (): boolean =>
    !disposed &&
    isLiveUiMode(modeState.mode) &&
    !modeState.paused &&
    modeState.documentVisible &&
    !document.hidden;

  const notify = (event: ProductTabsAdapterEvent): void => {
    if (disposed) return;
    for (const listener of subscribers) {
      try {
        listener(event);
      } catch {
        /* one host listener must not break tab usability */
      }
    }
  };

  const invalidateGeometry = (): void => {
    geometryCache = null;
  };

  // --- Liquid Selection: one pill, measured against the bordered track -------

  const measurePill = (index: number): {
    width: number;
    height: number;
    x: number;
    y: number;
  } | null => {
    const tab = tabs[index];
    if (!tab) return null;
    // Batch the reads before any style writes.
    const tabRect = tab.getBoundingClientRect();
    const listRect = list.getBoundingClientRect();
    if (tabRect.width <= 0 || tabRect.height <= 0 || listRect.width <= 0) {
      return null;
    }
    return {
      width: tabRect.width,
      height: tabRect.height,
      // The absolutely positioned pill's containing block is the tablist
      // padding box; subtracting clientLeft/clientTop accounts for borders.
      x: tabRect.left - listRect.left - list.clientLeft,
      y: tabRect.top - listRect.top - list.clientTop,
    };
  };

  const writePill = (
    metrics: { width: number; height: number; x: number; y: number },
    animate: boolean,
  ): void => {
    if (!animate) pill.style.transition = 'none';
    pill.style.width = `${metrics.width}px`;
    pill.style.height = `${metrics.height}px`;
    pill.style.transform = `translate(${metrics.x}px, ${metrics.y}px)`;
    if (!animate) {
      // Commit the un-transitioned geometry before restoring the stylesheet
      // transition so the next selection retargets smoothly from this state.
      void pill.getBoundingClientRect();
      pill.style.removeProperty('transition');
    }
  };

  const alignPill = (instant: boolean): void => {
    if (disposed || selected < 0) return;
    const metrics = measurePill(selected);
    if (!metrics) return;
    writePill(metrics, !instant);
  };

  const cancelCaptionAnimation = (): void => {
    if (!captionAnimation) return;
    const animation = captionAnimation;
    captionAnimation = null;
    animation.cancel();
  };

  const animateCaption = (panel: HTMLElement): void => {
    cancelCaptionAnimation();
    const caption = panel.querySelector<HTMLElement>('.lens-caption');
    if (!caption || typeof caption.animate !== 'function') return;
    let animation: Animation;
    try {
      animation = caption.animate(
        [
          { opacity: 0, transform: `translateY(${CAPTION_OFFSET_Y})` },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: CAPTION_DURATION_MS, easing: CAPTION_EASING },
      );
    } catch {
      return;
    }
    captionAnimation = animation;
    const clear = (): void => {
      if (captionAnimation === animation) captionAnimation = null;
    };
    animation.addEventListener('finish', clear);
    animation.addEventListener('cancel', clear);
  };

  const selectTab = (
    index: number,
    options: {
      animate: boolean;
      source: ProductTabsSelectionSource;
      force?: boolean;
    },
  ): void => {
    if (disposed) return;
    const count = tabs.length;
    const next = ((index % count) + count) % count;
    const wasInitial = selected < 0;
    const changed = next !== selected;
    if (!options.force && !changed && options.animate) return;

    // Batch reads first: target pill geometry is independent of the semantic
    // attribute/panel writes (hidden panels sit below the showcase).
    const metrics = measurePill(next);
    const animate = options.animate && animateNow();

    selected = next;

    // Writes: semantic state, roving tabindex, hidden inactive panels.
    for (let i = 0; i < count; i += 1) {
      const active = i === next;
      const tab = tabs[i];
      const panel = panels[i];
      if (tab.getAttribute('aria-selected') !== String(active)) {
        tab.setAttribute('aria-selected', String(active));
      }
      const tabIndex = active ? 0 : -1;
      if (tab.tabIndex !== tabIndex) tab.tabIndex = tabIndex;
      if (panel.hidden !== !active) panel.hidden = !active;
    }

    // Cancel any stale caption animation before writing the new target.
    cancelCaptionAnimation();
    if (metrics) writePill(metrics, animate);
    if (animate) animateCaption(panels[next]);

    setData(section, 'lensSelected', String(next));
    if (changed) invalidateGeometry();

    if (!wasInitial && changed) {
      selectionState = {
        index: next,
        sequence: selectionState.sequence + 1,
        changedAt: performance.now(),
        source: options.source,
      };
      notify({ type: 'selection' });
    } else if (wasInitial) {
      selectionState = {
        index: next,
        sequence: selectionState.sequence,
        changedAt: selectionState.changedAt,
        source: 'init',
      };
    }
  };

  // --- Geometry and adapter --------------------------------------------------

  const computeGeometry = (): ProductTabsGeometry | null => {
    if (geometryCache) return geometryCache;
    if (selected < 0) return null;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const sectionRect = section.getBoundingClientRect();
    const frameRect = showcase.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const tabRect = tabs[selected]?.getBoundingClientRect();
    if (
      sectionRect.width <= 0 ||
      frameRect.width <= 0 ||
      frameRect.height <= 0 ||
      anchorRect.width <= 0 ||
      anchorRect.height <= 0 ||
      !tabRect
    ) {
      return null;
    }
    const geometry: ProductTabsGeometry = {
      vw: window.innerWidth || document.documentElement.clientWidth,
      vh: window.innerHeight || document.documentElement.clientHeight,
      mobile: window.matchMedia('(max-width: 640px)').matches,
      sectionDocTop: sectionRect.top + scrollY,
      sectionDocBottom: sectionRect.bottom + scrollY,
      frameDocLeft: frameRect.left + scrollX,
      frameDocTop: frameRect.top + scrollY,
      frameDocBottom: frameRect.bottom + scrollY,
      frameWidth: frameRect.width,
      frameHeight: frameRect.height,
      anchorDocLeft: anchorRect.left + scrollX,
      anchorDocTop: anchorRect.top + scrollY,
      anchorWidth: anchorRect.width,
      anchorHeight: anchorRect.height,
      selectedTabDocLeft: tabRect.left + scrollX,
      selectedTabDocTop: tabRect.top + scrollY,
      selectedTabWidth: tabRect.width,
      selectedTabHeight: tabRect.height,
      selectedTabCenterDocX: tabRect.left + scrollX + tabRect.width / 2,
      selectedTabCenterDocY: tabRect.top + scrollY + tabRect.height / 2,
    };
    geometryCache = geometry;
    return geometry;
  };

  const adapter: ProductTabsAdapter = {
    section,
    frame: showcase,
    anchor,
    getGeometry(): ProductTabsGeometry | null {
      return disposed ? null : computeGeometry();
    },
    getSelection(): Readonly<ProductTabsSelectionState> {
      return selectionState;
    },
    getSelectedTabRect(): DOMRect | null {
      if (disposed || selected < 0) return null;
      return tabs[selected]?.getBoundingClientRect() ?? null;
    },
    setJourneyState(phase: string | null, live: boolean): void {
      if (journeyPhase === phase && journeyLive === live) return;
      journeyPhase = phase;
      journeyLive = live;
      setData(section, 'lensJourneyPhase', phase ?? 'none');
      setData(section, 'lensJourneyLive', String(live));
    },
    setMascotState(state: ProductTabsMascotState): void {
      const next = state;
      if (anchor.dataset.lensMascotState !== next) {
        anchor.dataset.lensMascotState = next;
      }
    },
    subscribe(listener: (event: ProductTabsAdapterEvent) => void): () => void {
      if (disposed) return () => {};
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
  };

  // --- Preference/pause lifecycle -------------------------------------------

  const applyModeState = (next: LensModeState): void => {
    if (disposed) return;
    const changed =
      next.mode !== modeState.mode ||
      next.paused !== modeState.paused ||
      next.documentVisible !== modeState.documentVisible;
    if (!changed) return;
    modeState = next;
    setData(section, 'lensMode', modeState.mode);
    setData(section, 'lensPaused', String(modeState.paused));
    setData(section, 'lensDocumentVisible', String(modeState.documentVisible));
    if (!animateNow()) {
      // Paused, reduced, off or hidden: settle immediately.
      cancelCaptionAnimation();
      alignPill(true);
    }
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

  // The journey may remount while this section remains connected.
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

  // --- Interaction -----------------------------------------------------------

  const onClick = (event: Event): void => {
    const button = (event.currentTarget as HTMLButtonElement) || null;
    if (!button) return;
    const index = tabs.indexOf(button);
    if (index < 0) return;
    selectTab(index, { animate: true, source: 'click' });
  };

  const isTwoRowLayout = (): boolean => {
    if (tabs.length < 2) return false;
    // One batched read of row tops; mobile 2x2 grid produces two rows.
    const firstTop = tabs[0].getBoundingClientRect().top;
    for (let i = 1; i < tabs.length; i += 1) {
      if (Math.abs(tabs[i].getBoundingClientRect().top - firstTop) > 1) return true;
    }
    return false;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.currentTarget as HTMLButtonElement | null;
    const current = target ? tabs.indexOf(target) : selected;
    if (current < 0) return;
    const count = tabs.length;
    let next: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
        next = (current + 1) % count;
        break;
      case 'ArrowLeft':
        next = (current + count - 1) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      case 'ArrowDown':
        if (!isTwoRowLayout()) return;
        next = (current + 1) % count;
        break;
      case 'ArrowUp':
        if (!isTwoRowLayout()) return;
        next = (current + count - 1) % count;
        break;
      default:
        return;
    }
    event.preventDefault();
    selectTab(next, { animate: true, source: 'keyboard' });
    tabs[next].focus({ preventScroll: true });
  };

  for (const tab of tabs) {
    tab.addEventListener('click', onClick);
    tab.addEventListener('keydown', onKeyDown);
  }

  // --- Enhancement / ARIA ----------------------------------------------------

  section.classList.add('lens-enhanced');
  list.setAttribute('role', 'tablist');
  if (!list.hasAttribute('aria-label') && !list.hasAttribute('aria-labelledby')) {
    list.setAttribute('aria-label', TABLIST_LABEL);
  }
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    if (!tab.id) tab.id = `product-tabs-tab-${index}`;
    if (!panel.id) panel.id = `product-tabs-panel-${index}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
  });

  // Reveal the enhanced selector, then perform the batch-initial alignment.
  list.hidden = false;
  setData(section, 'lensMode', modeState.mode);
  setData(section, 'lensPaused', String(modeState.paused));
  setData(section, 'lensDocumentVisible', String(modeState.documentVisible));
  selectTab(0, { animate: false, source: 'init', force: true });
  setData(section, 'lensReady', 'true');

  unregisterAdapter = registerProductTabsAdapter(adapter);

  // --- Recalculation triggers (event-driven; no continuous loop) -------------

  const onLayoutMaybeChanged = (): void => {
    if (disposed) return;
    invalidateGeometry();
    alignPill(true);
    notify({ type: 'geometry' });
  };

  const onResize = (): void => {
    if (disposed) return;
    updateFallbackState();
    onLayoutMaybeChanged();
  };

  const onBreakpoint = (): void => {
    if (disposed) return;
    updateFallbackState();
    onLayoutMaybeChanged();
  };

  const onReduceChange = (): void => {
    if (disposed) return;
    updateFallbackState();
  };

  const onVisibilityChange = (): void => {
    if (disposed) return;
    updateFallbackState();
    if (!animateNow()) {
      cancelCaptionAnimation();
      alignPill(true);
    }
  };

  const onFontsSettled = (): void => {
    if (disposed) return;
    onLayoutMaybeChanged();
  };

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 640px)');
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  mobileQuery.addEventListener('change', onBreakpoint);
  reduceQuery.addEventListener('change', onReduceChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      // Pill geometry is re-measured after fonts/breakpoints/content changes.
      invalidateGeometry();
      alignPill(true);
      notify({ type: 'geometry' });
    });
    resizeObserver.observe(list);
    resizeObserver.observe(showcase);
    resizeObserver.observe(section);
    // Gallery pinning can shift the entire section without resizing it.
    resizeObserver.observe(document.body);
    for (const tab of tabs) resizeObserver.observe(tab);
  }

  if (typeof document.fonts?.ready?.then === 'function') {
    void document.fonts.ready
      .then(() => {
        if (!disposed) onFontsSettled();
      })
      .catch(() => {
        /* font readiness is only a geometry refresh hint */
      });
  }
  if (document.fonts && typeof document.fonts.addEventListener === 'function') {
    document.fonts.addEventListener('loadingdone', onFontsSettled);
  }

  const controller: ProductTabsController = {
    section,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('lunes:motion-ready', onMotionReady);
      mobileQuery.removeEventListener('change', onBreakpoint);
      reduceQuery.removeEventListener('change', onReduceChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (document.fonts && typeof document.fonts.removeEventListener === 'function') {
        document.fonts.removeEventListener('loadingdone', onFontsSettled);
      }
      resizeObserver?.disconnect();
      resizeObserver = null;
      mutationObserver?.disconnect();
      mutationObserver = null;
      unsubscribeCoordinator?.();
      unsubscribeCoordinator = null;
      coordinatorRef = null;
      cancelCaptionAnimation();
      for (const tab of tabs) {
        tab.removeEventListener('click', onClick);
        tab.removeEventListener('keydown', onKeyDown);
      }
      unregisterAdapter?.();
      unregisterAdapter = null;
      subscribers.clear();
      // Restore the progressive-enhancement state for clean remounts.
      section.classList.remove('lens-enhanced');
      list.hidden = true;
      list.removeAttribute('role');
      if (list.getAttribute('aria-label') === TABLIST_LABEL) {
        list.removeAttribute('aria-label');
      }
      tabs.forEach((tab, index) => {
        tab.removeAttribute('role');
        tab.removeAttribute('aria-selected');
        tab.removeAttribute('aria-controls');
        tab.removeAttribute('tabindex');
        panels[index].removeAttribute('role');
        panels[index].removeAttribute('aria-labelledby');
        panels[index].removeAttribute('tabindex');
        panels[index].hidden = false;
      });
      pill.style.removeProperty('transition');
      pill.style.removeProperty('width');
      pill.style.removeProperty('height');
      pill.style.removeProperty('transform');
      delete section.dataset.lensReady;
      delete section.dataset.lensSelected;
      delete section.dataset.lensMode;
      delete section.dataset.lensPaused;
      delete section.dataset.lensDocumentVisible;
      delete section.dataset.lensJourneyPhase;
      delete section.dataset.lensJourneyLive;
      if (activeProductTabs === controller) activeProductTabs = null;
    },
  };

  activeProductTabs = controller;
  return controller;
}

export function disposeProductTabs(): void {
  activeProductTabs?.dispose();
}
