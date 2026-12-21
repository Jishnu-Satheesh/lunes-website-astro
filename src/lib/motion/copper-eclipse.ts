/** CTA-local illumination. CSS owns the 16s breath; JS runs only to converge pointer light. */
const controllers = new WeakMap<HTMLElement, {dispose(): void}>();
export function initCopperEclipse(panel: HTMLElement) {
  const existing = controllers.get(panel);
  if (existing) return existing;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const abort = new AbortController();
  let visible = false, disposed = false, raf = 0, last = 0;
  let x = .75, y = .48, tx = x, ty = y, opacity = 0, targetOpacity = 0;
  let rect: {left: number; top: number; width: number; height: number} | null = null;
  const enabled = () => !disposed && visible && !document.hidden && !reduced.matches &&
    root.dataset.motion !== 'quiet' && root.dataset.motion !== 'off' && root.dataset.motionPaused !== 'true';
  const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
  const write = () => {
    panel.style.setProperty('--pointer-x', `${(100*x).toFixed(2)}%`);
    panel.style.setProperty('--pointer-y', `${(100*y).toFixed(2)}%`);
    panel.style.setProperty('--pointer-opacity', opacity.toFixed(3));
  };
  const schedule = () => {
    if (!raf && enabled() && Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(targetOpacity-opacity) > .002)
      raf = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    raf = 0;
    if (!enabled()) { last = 0; return; }
    const dt = last ? Math.min((now-last)/1000,.05) : 1/60;
    last = now;
    const k = 1-Math.exp(-dt*2.1);
    x += (tx-x)*k; y += (ty-y)*k; opacity += (targetOpacity-opacity)*k;
    write(); schedule(); if (!raf) last = 0;
  }
  const sync = () => {
    panel.dataset.lightActive = String(enabled());
    if (!fine.matches) { stop(); tx=x; ty=y; opacity=targetOpacity=0; write(); }
    if (!enabled()) {
      stop(); tx=x; ty=y; targetOpacity=0;
      // Explicit pause freezes the illumination; static/ineligible modes clear a stale hover.
      if (root.dataset.motionPaused !== 'true') { opacity=0; write(); }
    } else schedule();
  };
  const invalidate = () => { rect=null; };
  const io = new IntersectionObserver(entries => { visible=!!entries[0]?.isIntersecting; sync(); }, {threshold:.01});
  io.observe(panel);
  const ro = new ResizeObserver(invalidate); ro.observe(panel);
  const mo = new MutationObserver(sync);
  mo.observe(root, {attributes:true,attributeFilter:['data-motion','data-motion-paused','data-theme']});
  panel.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !fine.matches || !enabled()) return;
    if (!rect) { const r=panel.getBoundingClientRect(); rect={left:r.left+scrollX,top:r.top+scrollY,width:r.width,height:r.height}; }
    tx=Math.max(0,Math.min(1,(event.clientX+scrollX-rect.left)/rect.width));
    ty=Math.max(0,Math.min(1,(event.clientY+scrollY-rect.top)/rect.height));
    targetOpacity=.85; schedule();
  }, {passive:true,signal:abort.signal});
  panel.addEventListener('pointerleave', () => { targetOpacity=0; schedule(); }, {signal:abort.signal});
  window.addEventListener('scroll',invalidate,{passive:true,signal:abort.signal});
  window.addEventListener('resize',invalidate,{passive:true,signal:abort.signal});
  document.addEventListener('visibilitychange',sync,{signal:abort.signal});
  document.fonts?.addEventListener('loadingdone',invalidate,{signal:abort.signal});
  reduced.addEventListener('change',sync,{signal:abort.signal});
  fine.addEventListener('change',sync,{signal:abort.signal});
  const controller = {dispose() {
    if (disposed) return;
    disposed=true; stop(); abort.abort(); io.disconnect(); ro.disconnect(); mo.disconnect();
    panel.dataset.lightActive='false'; controllers.delete(panel);
  }};
  controllers.set(panel,controller); sync(); return controller;
}
