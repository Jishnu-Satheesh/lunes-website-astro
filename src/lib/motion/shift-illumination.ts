/**
 * Scroll-driven editorial illumination for The Shift statement.
 *
 * Computes a continuous per-line color emphasis from the approved Concept 04
 * thresholds and exposes it through one CSS custom property per line. It never
 * pins, transforms, captures wheel/touch scrolling, or runs a continuous loop;
 * work is scheduled only for scroll/resize/layout/theme-mode changes.
 *
 * Static contracts:
 *   - no JS: CSS defaults --emphasis to 1 (final emphasized readable state);
 *   - prefers-reduced-motion: reduce or html[data-motion="off"]: emphasis 1,
 *     no transition and no scroll requests;
 *   - paused motion: scroll-coherent emphasis continues (time is frozen, the
 *     scroll input still maps to the same continuous curve).
 */

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface ShiftIllumination {
  refresh(): void;
  dispose(): void;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(value: number): number {
  const clamped = clamp01(value);
  return clamped * clamped * (3 - 2 * clamped);
}

export function initShiftIllumination(statement: HTMLElement): ShiftIllumination {
  const lines = Array.from(statement.querySelectorAll<HTMLElement>(':scope > span'));
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    lines.length === 0
  ) {
    return { refresh() {}, dispose() {} };
  }

  const root = document.documentElement;
  const reduceQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  const lastValues = new Array<string>(lines.length).fill('');
  let rafId = 0;
  let disposed = false;

  const isStatic = (): boolean =>
    reduceQuery.matches || root.dataset.motion === 'off';

  const writeLine = (index: number, value: number): void => {
    const next = clamp01(value).toFixed(4);
    if (lastValues[index] === next) return;
    lastValues[index] = next;
    lines[index].style.setProperty('--emphasis', next);
  };

  const compute = (): void => {
    rafId = 0;
    if (disposed) return;
    if (isStatic()) {
      for (let i = 0; i < lines.length; i += 1) writeLine(i, 1);
      return;
    }
    const viewportHeight =
      window.innerHeight || document.documentElement.clientHeight || 0;
    if (viewportHeight <= 0) return;
    for (let i = 0; i < lines.length; i += 1) {
      const top = lines[i].getBoundingClientRect().top;
      const progress = clamp01(
        (viewportHeight * 0.88 - top) / (viewportHeight * 0.43),
      );
      writeLine(i, smoothstep(progress));
    }
  };

  const schedule = (): void => {
    if (disposed || isStatic()) return;
    if (!rafId) rafId = requestAnimationFrame(compute);
  };

  const syncMode = (): void => {
    if (disposed) return;
    if (isStatic()) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      compute();
      return;
    }
    compute();
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  reduceQuery.addEventListener('change', syncMode);

  const mutationObserver = new MutationObserver(syncMode);
  mutationObserver.observe(root, {
    attributes: true,
    attributeFilter: ['data-motion'],
  });

  const resizeObserver =
    'ResizeObserver' in window
      ? new ResizeObserver(() => {
          if (!isStatic()) schedule();
        })
      : null;
  resizeObserver?.observe(statement);

  // Fonts can change line boxes after initial layout. Recompute once ready.
  if (document.fonts?.ready) {
    void document.fonts.ready.then(schedule).catch(() => {});
  }

  // Apply the initial state synchronously before first paint.
  compute();

  return {
    refresh: schedule,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduceQuery.removeEventListener('change', syncMode);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
    },
  };
}
