/** Move the existing homepage runtime root into the landscape; never create another. */
export function initHomepageFooterRider(): void {
  const origin = document.querySelector<HTMLElement>('[data-mascot-journey-runtime]');
  const rider = document.querySelector<HTMLElement>('[data-landscape-rider]');
  const landscape = document.querySelector<HTMLElement>('[data-landscape]');
  if (!origin || !rider || !landscape) return;
  let inView = false;
  let syncing = false;
  const sync = () => {
    if (syncing) return;
    syncing = true;
    try {
      const root = rider.querySelector<HTMLElement>('.lunes-runtime') ?? origin.querySelector<HTMLElement>('.lunes-runtime');
      const live = !!root && root.dataset.mode === 'live' && document.documentElement.dataset.motion !== 'off';
      if (root && inView && live && root.parentElement !== rider) rider.append(root);
      else if (root && (!inView || !live) && root.parentElement !== origin) origin.append(root);
      rider.dataset.live = String(inView && live && root?.parentElement === rider);
    } finally { syncing = false; }
  };
  const io = new IntersectionObserver(entries => { inView = !!entries[0]?.isIntersecting; sync(); });
  io.observe(landscape);
  const mo = new MutationObserver(sync);
  mo.observe(origin, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-mode'] });
  mo.observe(rider, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-mode'] });
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('pageshow', sync);
  sync();
}
