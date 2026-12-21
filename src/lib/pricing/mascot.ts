/** One pricing runtime moves between the Plan 02 and Afterglow destinations. */
export function initPricingMascot(): void {
  const anchor = document.querySelector<HTMLElement>('.plan-mascot');
  const interaction = anchor?.querySelector<HTMLButtonElement>('.plan-mascot-interact');
  const rider = document.querySelector<HTMLElement>('[data-landscape-rider]');
  const landscape = document.querySelector<HTMLElement>('[data-landscape]');
  if (!anchor || !interaction || !rider || !landscape) return;
  let runtime: import('../mascot/runtime').MascotRuntime | null = null;
  let mount: HTMLElement | null = null;
  let generation = 0;
  let entryToken = 0;
  let hoppedToken = 0;
  let lastOwner: 'plan' | 'footer' | null = null;
  let revealTimer = 0;
  let loading = false;
  let failed = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const allowed = () => !document.hidden && !reduced.matches && document.documentElement.dataset.motion !== 'off' && document.documentElement.dataset.motionPaused !== 'true';
  const visible = (node: HTMLElement) => { const r = node.getBoundingClientRect(); return r.bottom > -30 && r.top < innerHeight + 30; };
  const owner = (): 'plan' | 'footer' | null => {
    const planVisible = visible(anchor);
    const footerVisible = visible(landscape);
    if (planVisible && footerVisible) {
      const a = anchor.getBoundingClientRect(), b = landscape.getBoundingClientRect();
      return Math.abs(a.top - innerHeight / 2) <= Math.abs(b.top - innerHeight / 2) ? 'plan' : 'footer';
    }
    return planVisible ? 'plan' : footerVisible ? 'footer' : null;
  };
  const maybeHop = () => {
    if (!runtime || owner() !== 'plan' || anchor.dataset.entry !== 'revealed' || hoppedToken === entryToken || !allowed()) return;
    if (document.documentElement.dataset.motion === 'quiet') { hoppedToken = entryToken; return; }
    if (runtime.getMode() === 'live' && runtime.isReady() && runtime.hop({ followGaze: true })) {
      hoppedToken = entryToken;
      anchor.dataset.pricingEntryHops = String(Number(anchor.dataset.pricingEntryHops || 0) + 1);
    }
  };
  const updateEntry = (destination: 'plan' | 'footer' | null) => {
    if (lastOwner === destination) {
      if (destination === 'plan' && !allowed() && anchor.dataset.entry !== 'revealed') {
        window.clearTimeout(revealTimer);
        anchor.dataset.entry = 'revealed';
        hoppedToken = entryToken;
      }
      return;
    }
    lastOwner = destination;
    window.clearTimeout(revealTimer);
    if (destination !== 'plan') { anchor.dataset.entry = 'pending'; runtime?.setAttentionTarget(null); runtime?.setProximity(0); return; }
    entryToken += 1;
    if (!allowed()) { anchor.dataset.entry = 'revealed'; hoppedToken = entryToken; return; }
    anchor.dataset.entry = 'pending';
    requestAnimationFrame(() => {
      if (lastOwner !== 'plan' || !allowed()) return;
      anchor.dataset.entry = 'revealing';
      revealTimer = window.setTimeout(() => {
        if (lastOwner !== 'plan') return;
        anchor.dataset.entry = 'revealed';
        show('plan');
        maybeHop();
      }, 520);
    });
  };
  const show = (destination: 'plan' | 'footer' | null) => {
    anchor.style.visibility = destination === 'plan' ? 'visible' : 'hidden';
    rider.style.visibility = destination === 'footer' ? 'visible' : 'hidden';
    rider.dataset.presentation = String(destination === 'footer');
    const displayLive = runtime?.getMode() === 'live' && (allowed() || document.documentElement.dataset.motionPaused === 'true');
    const planLive = destination === 'plan' && displayLive && anchor.dataset.entry === 'revealed';
    anchor.dataset.live = String(planLive);
    rider.dataset.live = String(destination === 'footer' && displayLive);
    interaction.hidden = !planLive || !allowed();
    interaction.disabled = interaction.hidden;
    if (!mount || !runtime) return;
    const parent = destination === 'footer' ? rider : anchor;
    if (mount.parentElement !== parent) { parent.append(mount); runtime.resize(); }
    mount.style.visibility = destination && displayLive && (destination === 'footer' || anchor.dataset.entry === 'revealed') ? 'visible' : 'hidden';
    if (destination && allowed()) runtime.resume(); else runtime.pause();
  };
  const sync = async () => {
    const destination = owner();
    const current = ++generation;
    updateEntry(destination);
    show(destination);
    if (!destination) { show(null); return; }
    if (!allowed()) { show(destination); return; }
    if (runtime) { maybeHop(); return; }
    if (loading || failed) return;
    loading = true;
    let stale = false;
    try {
      const { MascotRuntime } = await import('../mascot/runtime');
      if (current !== generation || !owner() || !allowed()) { stale = true; return; }
      const size = matchMedia('(max-width: 740px)').matches ? 72 : 96;
      mount = document.createElement('span');
      mount.className = 'pricing-runtime-mount';
      (owner() === 'footer' ? rider : anchor).append(mount);
      const instance = new MascotRuntime({ container: mount, baseUrl: `${import.meta.env.BASE_URL}mascot`, visibleWidth: size, interactive: false, hostControlled: true, decorative: true, quiet: document.documentElement.dataset.motion === 'quiet' });
      runtime = instance;
      await instance.mount();
      if (runtime !== instance) { instance.dispose(); return; }
      show(owner());
      maybeHop();
    } catch { failed = true; /* Static images remain visible. */ }
    finally { loading = false; if (stale) queueMicrotask(() => { void sync(); }); }
  };
  const observer = new IntersectionObserver(() => { void sync(); }, { rootMargin: '80px 0px 80px 0px' });
  observer.observe(anchor); observer.observe(landscape);
  window.addEventListener('scroll', () => { void sync(); }, { passive: true });
  window.addEventListener('resize', () => { runtime?.setSize(matchMedia('(max-width: 740px)').matches ? 72 : 96); void sync(); });
  const mutation = new MutationObserver(() => { void sync(); });
  mutation.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion', 'data-motion-paused'] });
  reduced.addEventListener('change', () => { void sync(); });
  document.addEventListener('visibilitychange', () => { void sync(); });
  window.addEventListener('pagehide', () => { generation++; runtime?.pause(); });
  window.addEventListener('pageshow', () => { void sync(); });
  interaction.addEventListener('pointermove', (event) => {
    if ((event.pointerType !== 'mouse' && event.pointerType !== 'pen') || !runtime || runtime.getMode() !== 'live' || !allowed()) return;
    const rect = interaction.getBoundingClientRect();
    const radius = rect.width * (1.99612 / 2.85) / 2;
    const x = Math.max(-1.6, Math.min(1.6, (event.clientX - rect.left - rect.width / 2) / radius));
    const y = Math.max(-1.6, Math.min(1.6, -(event.clientY - rect.top - rect.height / 2) / radius));
    runtime.setAttentionTarget(x, y);
    runtime.setProximity(Math.max(0, Math.min(1, (1.3 - Math.hypot(x, y)) / .75)));
  }, { passive: true });
  interaction.addEventListener('pointerleave', () => { runtime?.setAttentionTarget(null); runtime?.setProximity(0); });
  interaction.addEventListener('click', () => {
    if (runtime?.getMode() === 'live' && allowed() && runtime.hop({ followGaze: true })) {
      anchor.dataset.pricingClickHops = String(Number(anchor.dataset.pricingClickHops || 0) + 1);
    }
  });
  void sync();
}
