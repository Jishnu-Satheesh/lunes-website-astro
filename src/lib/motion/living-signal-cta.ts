import { LivingSignalField } from './living-signal';

const controllers = new WeakMap<HTMLElement, { dispose(): void }>();
/** Section-scoped lifecycle; shares the global preference, never owns a mascot. */
export function initLivingSignalCta(panel: HTMLElement) {
  const existing = controllers.get(panel);
  if (existing) return existing;
  const mount = panel.querySelector<HTMLElement>('.eclipse-material')!;
  const field = new LivingSignalField(mount, 'cta');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const abort = new AbortController();
  let visible = false, disposed = false, raf = 0, last = 0, active = false, geometryDirty = true;
  let rect: { left: number; top: number } | null = null;
  const enabled = () => !disposed && visible && !document.hidden && !reduced.matches
    && root.dataset.motion !== 'quiet' && root.dataset.motion !== 'off'
    && root.dataset.motionPaused !== 'true' && field.backend !== 'unavailable'
    && panel.clientWidth > 0 && panel.clientHeight > 0;
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; field.stop(); };
  const schedule = () => { if (!raf && active) raf = requestAnimationFrame(tick); };
  function tick(now: number) {
    raf = 0;
    if (!active || disposed) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now; field.advance(dt);
    if (field.backend === 'unavailable') { active = false; stop(); return; }
    schedule();
  }
  function sync() {
    if (disposed) return;
    const wasActive = active;
    if (visible && !document.hidden) {
      if (geometryDirty) {
        geometryDirty = false;
        field.resize(panel.clientWidth, panel.clientHeight);
      }
      field.setTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
      if (reduced.matches || root.dataset.motion === 'quiet' || root.dataset.motion === 'off') field.staticFrame();
    }
    active = enabled();
    if (!active) {
      stop(); rect = null;
      if (root.dataset.motionPaused !== 'true') field.clearPointer();
    } else {
      if (!wasActive) { last = 0; rect = null; field.clearPointer(); }
      schedule();
    }
    if (visible && !document.hidden) field.render();
  }
  const invalidate = () => { rect = null; geometryDirty = true; sync(); };
  const clearPointer = () => { field.pointer.target = 0; };
  // If observers are unavailable, retain semantic HTML and the CSS material fallback.
  const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    visible = !!entries[entries.length - 1]?.isIntersecting; sync();
  }, { threshold: .01 });
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(invalidate);
  const mo = new MutationObserver(sync);
  mo.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-motion-paused', 'data-theme'] });
  io?.observe(panel); ro?.observe(panel);
  panel.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !fine.matches || !active) return;
    if (!rect) { const r = panel.getBoundingClientRect(); rect = { left: r.left + scrollX, top: r.top + scrollY }; }
    const target = event.target instanceof Element ? event.target : null;
    field.setPointer(event.clientX + scrollX - rect.left, event.clientY + scrollY - rect.top,
      !target?.closest('a,button,input,select,textarea,label,summary,[role="button"],[role="link"],[contenteditable="true"]'));
  }, { passive: true, signal: abort.signal });
  panel.addEventListener('pointerleave', clearPointer, { signal: abort.signal });
  panel.addEventListener('pointercancel', clearPointer, { signal: abort.signal });
  window.addEventListener('scroll', () => { rect = null; }, { passive: true, signal: abort.signal });
  window.addEventListener('resize', invalidate, { passive: true, signal: abort.signal });
  window.addEventListener('pageshow', invalidate, { signal: abort.signal });
  document.addEventListener('visibilitychange', sync, { signal: abort.signal });
  document.fonts?.addEventListener('loadingdone', invalidate, { signal: abort.signal });
  reduced.addEventListener('change', sync, { signal: abort.signal });
  fine.addEventListener('change', () => { field.clearPointer(); rect = null; }, { signal: abort.signal });
  const controller = { dispose() {
    if (disposed) return;
    disposed = true; active = false; stop(); abort.abort(); io?.disconnect(); ro?.disconnect(); mo.disconnect();
    field.dispose(); controllers.delete(panel);
  } };
  controllers.set(panel, controller); sync(); return controller;
}
