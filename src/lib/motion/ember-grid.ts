/**
 * Ember Grid activation controller.
 *
 * The 4×4 tile field itself is CSS-only (no canvas/WebGL/rendering context);
 * this module only exposes host eligibility on each card:
 *   - fine hover pointers only (touch/coarse input stays static);
 *   - expressive and quiet motion modes;
 *   - never for off/reduced motion, paused motion, hidden documents, or
 *     cards outside the viewport;
 *   - pauses/suspends immediately and resumes from the suspended tile phase.
 */

const FINE_HOVER_QUERY = '(hover: hover) and (pointer: fine)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface EmberGridController {
  dispose(): void;
  refresh(): void;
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

export function initEmberGrid(section: HTMLElement): EmberGridController {
  const cards = Array.from(section.querySelectorAll<HTMLElement>('[data-shift-card]'));
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    cards.length === 0
  ) {
    return { dispose() {}, refresh() {} };
  }

  const root = document.documentElement;
  const hoverQuery = window.matchMedia(FINE_HOVER_QUERY);
  const reduceQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  const visible = new Map<HTMLElement, boolean>();
  let touchSuppressed = false;
  let disposed = false;

  const setActive = (card: HTMLElement, active: boolean): void => {
    const value = active ? 'true' : 'false';
    if (card.dataset.cardGridActive !== value) {
      card.dataset.cardGridActive = value;
    }
  };

  const motionBlocked = (): boolean =>
    disposed ||
    document.hidden ||
    reduceQuery.matches ||
    root.dataset.motion === 'off' ||
    root.dataset.motionPaused === 'true';

  const syncCard = (card: HTMLElement): void => {
    const active =
      !motionBlocked() &&
      hoverQuery.matches &&
      !touchSuppressed &&
      visible.get(card) === true;
    setActive(card, active);
  };

  const refresh = (): void => {
    for (const card of cards) {
      if (!visible.has(card)) visible.set(card, inViewport(card));
      syncCard(card);
    }
  };

  const observer =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.target instanceof HTMLElement) {
                visible.set(entry.target, entry.isIntersecting && entry.intersectionRatio > 0);
                syncCard(entry.target);
              }
            }
          },
          { threshold: 0 },
        )
      : null;

  for (const card of cards) {
    visible.set(card, inViewport(card));
    observer?.observe(card);
  }
  refresh();

  const onVisibilityChange = (): void => refresh();
  const onMotionModeChange = (): void => refresh();
  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') {
      touchSuppressed = true;
      refresh();
    }
  };
  const onPointerMove = (event: PointerEvent): void => {
    if (
      touchSuppressed &&
      (event.pointerType === 'mouse' || event.pointerType === 'pen')
    ) {
      touchSuppressed = false;
      refresh();
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  reduceQuery.addEventListener('change', onMotionModeChange);
  hoverQuery.addEventListener('change', onMotionModeChange);
  section.addEventListener('pointerdown', onPointerDown, { passive: true });
  section.addEventListener('pointermove', onPointerMove, { passive: true });

  const mutationObserver = new MutationObserver(onMotionModeChange);
  mutationObserver.observe(root, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-motion-paused'],
  });

  return {
    refresh,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      mutationObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery.removeEventListener('change', onMotionModeChange);
      hoverQuery.removeEventListener('change', onMotionModeChange);
      section.removeEventListener('pointerdown', onPointerDown);
      section.removeEventListener('pointermove', onPointerMove);
      for (const card of cards) setActive(card, false);
    },
  };
}
