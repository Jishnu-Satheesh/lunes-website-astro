/** One persisted explicit pause preference, separate from temporary eligibility. */
let initialized = false;
export function initGlobalMotion(): void {
  if (initialized) return;
  initialized = true;
  const button = document.querySelector<HTMLButtonElement>('[data-global-motion-toggle]');
  if (!button) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const sync = () => {
    const paused = root.dataset.motionPaused === 'true';
    const unavailable = reduced.matches;
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute('aria-label', unavailable ? 'Motion unavailable while reduced motion is enabled' : paused ? 'Resume motion' : 'Pause motion');
    button.title = button.getAttribute('aria-label') || '';
    button.disabled = unavailable;
  };
  const read = () => {
    try { return localStorage.getItem('lunes-motion-paused') === 'true'; } catch { return root.dataset.motionPaused === 'true'; }
  };
  const set = (paused: boolean, persist: boolean) => {
    if (paused) root.dataset.motionPaused = 'true';
    else delete root.dataset.motionPaused;
    if (persist) { try { localStorage.setItem('lunes-motion-paused', String(paused)); } catch {} }
    sync();
  };
  button.addEventListener('click', () => { if (!reduced.matches) set(root.dataset.motionPaused !== 'true', true); });
  window.addEventListener('storage', (event) => { if (event.key === 'lunes-motion-paused') set(read(), false); });
  window.addEventListener('pageshow', () => set(read(), false));
  reduced.addEventListener('change', sync);
  sync();
}
