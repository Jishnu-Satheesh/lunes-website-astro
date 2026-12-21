/**
 * Shared Sequential Ember Grid controller.
 *
 * Both The Shift (Concept 05) and Feature Grid (Concept 02) opt in through
 * `[data-ember-group]` / `[data-ember-card]`; each group has independent
 * sequence state while sharing this scheduler and lifecycle implementation.
 *
 * Activation contract:
 *   - automatic loop while eligible; fine-pointer card hover temporarily
 *     overrides the loop and illuminates the hovered card;
 *   - exactly one active card per eligible group, dwell 3600ms, then exit
 *     fade 420ms before the next card in DOM order becomes active;
 *   - fresh group starts at card 0; stop clears the pending timer and active
 *     classes while retaining the current index for eligible re-entry;
 *   - eligibility requires group visibility (IntersectionObserver), the owner
 *     motion class, fine hover-capable pointer, expressive motion (not
 *     reduced/off/quiet/paused), and a visible document;
 *   - no rAF: only one setTimeout per group at a time.
 */

const FINE_HOVER_QUERY = '(hover: hover) and (pointer: fine)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const EMBER_DWELL_MS = 3600;
export const EMBER_FADE_MS = 420;
export const EMBER_LOOP_CLASS = 'ember-loop-on';
export const EMBER_ACTIVE_CLASS = 'ember-active';
export const EMBER_HOVER_CLASS = 'ember-hover-on';

/**
 * Approved 4×4 Ember Grid stagger (row-major: animation delay, peak opacity).
 * Shared verbatim by The Shift (Concept 04/05) and Feature Grid (Concept 02).
 */
export const EMBER_TILE_STAGGER = [
  ['-0.9s', '0.18'],
  ['-2.7s', '0.1'],
  ['-1.4s', '0.13'],
  ['-3.1s', '0.08'],
  ['-2.5s', '0.1'],
  ['-0.3s', '0.14'],
  ['-1.15s', '0.19'],
  ['-2.1s', '0.12'],
  ['-0.6s', '0.08'],
  ['-2.9s', '0.15'],
  ['-1.9s', '0.1'],
  ['-0.1s', '0.07'],
  ['-2.2s', '0.11'],
  ['-0.8s', '0.07'],
  ['-3.3s', '0.09'],
  ['-1.65s', '0.06'],
] as const;

export interface EmberGridController {
  dispose(): void;
  refresh(): void;
}

export interface SequentialEmberGridOptions {
  /** Section/root whose motion class gates activation. */
  owner: HTMLElement;
  /** Observed group element carrying the loop class. */
  group: HTMLElement;
  /** Cards in sequence order (DOM order). */
  cards: readonly HTMLElement[];
  /** Motion class owned by this controller on `owner` (e.g. grid-motion / motion-on). */
  motionClass: string;
  dwellMs?: number;
  fadeMs?: number;
}

export interface InitEmberGridOptions {
  motionClass?: string;
}

function inViewport(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.top < viewportHeight &&
    rect.right > 0 &&
    rect.left < viewportWidth
  );
}

const NOOP_CONTROLLER: EmberGridController = {
  dispose() {},
  refresh() {},
};

export function initSequentialEmberGrid(
  options: SequentialEmberGridOptions,
): EmberGridController {
  const { owner, group, cards, motionClass } = options;
  const dwellMs = options.dwellMs ?? EMBER_DWELL_MS;
  const fadeMs = options.fadeMs ?? EMBER_FADE_MS;

  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !owner ||
    !group ||
    cards.length === 0
  ) {
    return { dispose() {}, refresh() {} };
  }

  const root = document.documentElement;
  const fineQuery = window.matchMedia(FINE_HOVER_QUERY);
  const reduceQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  const canObserveIntersection =
    typeof window.IntersectionObserver === 'function';

  let disposed = false;
  let visible = inViewport(group);
  let running = false;
  let index = 0;
  let timer = 0;
  let epoch = 0;
  let ownerMotionApplied: boolean | null = null;
  let hoveredIndex: number | null = null;

  const motionAllowed = (): boolean =>
    !disposed &&
    !document.hidden &&
    !reduceQuery.matches &&
    root.dataset.motionPaused !== 'true' &&
    root.dataset.motion !== 'off' &&
    root.dataset.motion !== 'quiet';

  const eligible = (): boolean =>
    !disposed &&
    cards.length > 0 &&
    visible &&
    owner.classList.contains(motionClass) &&
    fineQuery.matches &&
    !reduceQuery.matches &&
    !document.hidden &&
    root.dataset.motionPaused !== 'true' &&
    root.dataset.motion !== 'off' &&
    root.dataset.motion !== 'quiet';

  const clearTimer = (): void => {
    if (timer !== 0) {
      window.clearTimeout(timer);
      timer = 0;
    }
  };

  const clearActive = (): void => {
    for (const card of cards) card.classList.remove(EMBER_ACTIVE_CLASS);
  };

  const clearHover = (): void => {
    hoveredIndex = null;
    group.classList.remove(EMBER_HOVER_CLASS);
    clearActive();
  };

  const stopLoop = (): void => {
    epoch += 1;
    clearTimer();
    running = false;
    group.classList.remove(EMBER_LOOP_CLASS);
    clearActive();
  };

  const stop = (): void => {
    stopLoop();
    clearHover();
  };

  const hoverAllowed = (): boolean => eligible();

  const onCardEnter = (cardIndex: number, event: PointerEvent): void => {
    if (
      disposed ||
      event.pointerType !== 'mouse' ||
      !hoverAllowed()
    ) {
      return;
    }

    stopLoop();
    hoveredIndex = cardIndex;
    group.classList.add(EMBER_HOVER_CLASS);
    cards[cardIndex]?.classList.add(EMBER_ACTIVE_CLASS);
  };

  const onCardLeave = (cardIndex: number, event: PointerEvent): void => {
    if (
      disposed ||
      event.pointerType !== 'mouse' ||
      hoveredIndex !== cardIndex
    ) {
      return;
    }

    index = cardIndex;
    clearHover();
    sync();
  };

  const activate = (): void => {
    if (disposed || !eligible()) {
      stop();
      return;
    }
    const card = cards[index];
    if (!card) {
      stop();
      return;
    }
    // Guarantee one active card even if external code touched classes.
    for (const other of cards) {
      if (other !== card) other.classList.remove(EMBER_ACTIVE_CLASS);
    }
    card.classList.add(EMBER_ACTIVE_CLASS);

    const dwellEpoch = ++epoch;
    timer = window.setTimeout(() => {
      timer = 0;
      if (disposed || !running || dwellEpoch !== epoch) return;
      card.classList.remove(EMBER_ACTIVE_CLASS);
      // Complete the exit fade before the next card becomes active.
      const fadeEpoch = ++epoch;
      timer = window.setTimeout(() => {
        timer = 0;
        if (disposed || !running || fadeEpoch !== epoch) return;
        index = (index + 1) % cards.length;
        activate();
      }, fadeMs);
    }, dwellMs);
  };

  const sync = (): void => {
    if (disposed) return;

    const allowed = motionAllowed();
    if (ownerMotionApplied !== allowed) {
      ownerMotionApplied = allowed;
      if (allowed) owner.classList.add(motionClass);
      else owner.classList.remove(motionClass);
    }

    if (!eligible()) {
      const hasLoopClass = group.classList.contains(EMBER_LOOP_CLASS);
      if (
        running ||
        hasLoopClass ||
        group.classList.contains(EMBER_HOVER_CLASS) ||
        cards.some((card) => card.classList.contains(EMBER_ACTIVE_CLASS))
      ) {
        stop();
      }
      return;
    }

    if (group.classList.contains(EMBER_HOVER_CLASS)) return;
    if (running) return;
    running = true;
    group.classList.add(EMBER_LOOP_CLASS);
    activate();
  };

  let intersectionObserver: IntersectionObserver | null = null;
  if (canObserveIntersection) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    intersectionObserver.observe(group);
  }

  const onViewportChange = (): void => {
    if (canObserveIntersection || disposed) return;
    visible = inViewport(group);
    sync();
  };
  const onVisibilityChange = (): void => sync();
  const onMotionQueryChange = (): void => sync();

  document.addEventListener('visibilitychange', onVisibilityChange);
  fineQuery.addEventListener('change', onMotionQueryChange);
  reduceQuery.addEventListener('change', onMotionQueryChange);
  if (!canObserveIntersection) {
    window.addEventListener('scroll', onViewportChange, { passive: true });
    window.addEventListener('resize', onViewportChange, { passive: true });
  }

  const cardEnterListeners = cards.map((card, cardIndex) => {
    const onEnter = (event: Event): void => {
      onCardEnter(cardIndex, event as PointerEvent);
    };
    const onLeave = (event: Event): void => {
      onCardLeave(cardIndex, event as PointerEvent);
    };
    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointerleave', onLeave);
    return { card, onEnter, onLeave };
  });

  const rootObserver = new MutationObserver(sync);
  rootObserver.observe(root, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-motion-paused'],
  });

  // The owner motion class is also a real gate: external removal stops the
  // loop without this controller immediately re-adding it.
  const ownerObserver = new MutationObserver(sync);
  ownerObserver.observe(owner, {
    attributes: true,
    attributeFilter: ['class'],
  });

  // Initial sync starts a fresh group at its first card when already visible.
  sync();

  return {
    refresh(): void {
      if (disposed) return;
      if (!canObserveIntersection) visible = inViewport(group);
      sync();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      epoch += 1;
      clearTimer();
      running = false;
      intersectionObserver?.disconnect();
      intersectionObserver = null;
      rootObserver.disconnect();
      ownerObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      fineQuery.removeEventListener('change', onMotionQueryChange);
      reduceQuery.removeEventListener('change', onMotionQueryChange);
      if (!canObserveIntersection) {
        window.removeEventListener('scroll', onViewportChange);
        window.removeEventListener('resize', onViewportChange);
      }
      group.classList.remove(EMBER_LOOP_CLASS);
      group.classList.remove(EMBER_HOVER_CLASS);
      clearActive();
      for (const { card, onEnter, onLeave } of cardEnterListeners) {
        card.removeEventListener('pointerenter', onEnter);
        card.removeEventListener('pointerleave', onLeave);
      }
      owner.classList.remove(motionClass);
      ownerMotionApplied = null;
    },
  };
}

const activeEmberControllers = new WeakMap<HTMLElement, EmberGridController>();

/**
 * Opt-in entry point for an existing section. Reads the opted-in group/cards
 * from data attributes and owns the owner motion class:
 *   - The Shift (`[data-shift]`): `motion-on`
 *   - Feature Grid (`[data-feature-grid]`): `grid-motion`
 */
export function initEmberGrid(
  owner: HTMLElement,
  options: InitEmberGridOptions = {},
): EmberGridController {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return NOOP_CONTROLLER;
  }

  const previous = activeEmberControllers.get(owner);
  if (previous) previous.dispose();

  const group = owner.querySelector<HTMLElement>('[data-ember-group]');
  const cards = group
    ? Array.from(group.querySelectorAll<HTMLElement>('[data-ember-card]'))
    : [];
  if (!group || cards.length === 0) return NOOP_CONTROLLER;

  const motionClass =
    options.motionClass ??
    (owner.hasAttribute('data-shift') ? 'motion-on' : 'grid-motion');
  const controller = initSequentialEmberGrid({
    owner,
    group,
    cards,
    motionClass,
  });
  const wrapped: EmberGridController = {
    refresh(): void {
      controller.refresh();
    },
    dispose(): void {
      controller.dispose();
      if (activeEmberControllers.get(owner) === wrapped) {
        activeEmberControllers.delete(owner);
      }
    },
  };
  activeEmberControllers.set(owner, wrapped);
  return wrapped;
}
