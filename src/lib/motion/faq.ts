/** Native disclosures first; enhancement owns only selection and finite height transitions. */
export interface FaqSelection { index: number | null; genuine: boolean }
export interface FaqController { dispose(): void }
const controllers = new WeakMap<HTMLElement, FaqController>();

export function initFaq(section: HTMLElement): FaqController {
  const previous = controllers.get(section);
  if (previous) return previous;
  const items = [...section.querySelectorAll<HTMLDetailsElement>('.faq-question')];
  const summaries = items.map(item => item.querySelector<HTMLElement>('summary')!);
  const answers = items.map(item => item.querySelector<HTMLElement>('.faq-answer')!);
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const animations = new Map<HTMLDetailsElement, Animation>();
  let selected: HTMLDetailsElement | null = items.find(item => item.open) ?? null;
  let disposed = false;
  let intersecting = false;
  const eligible = () => !disposed && intersecting && !document.hidden && !reduced.matches &&
    root.dataset.motion !== 'quiet' && root.dataset.motion !== 'off' && root.dataset.motionPaused !== 'true';
  const finish = (item: HTMLDetailsElement) => {
    const animation = animations.get(item);
    animations.delete(item);
    if (animation) { animation.onfinish = null; animation.cancel(); }
    item.open = item === selected;
    item.style.height = '';
    item.style.overflow = '';
    const answer = answers[items.indexOf(item)];
    answer.inert = item !== selected;
    answer.removeAttribute('aria-hidden');
  };
  const settle = () => items.forEach(finish);
  const change = (item: HTMLDetailsElement) => {
    const from = item.getBoundingClientRect().height;
    const prior = animations.get(item);
    animations.delete(item);
    if (prior) { prior.onfinish = null; prior.cancel(); }
    const index = items.indexOf(item);
    const open = item === selected;
    if (!open && answers[index].contains(document.activeElement)) summaries[index].focus({preventScroll:true});
    answers[index].inert = !open;
    if (!open) answers[index].setAttribute('aria-hidden', 'true');
    else answers[index].removeAttribute('aria-hidden');
    if (!eligible() || typeof item.animate !== 'function') { finish(item); return; }
    item.style.height = '';
    item.open = true;
    const border = parseFloat(getComputedStyle(item).borderTopWidth) + parseFloat(getComputedStyle(item).borderBottomWidth);
    const to = open ? item.getBoundingClientRect().height : summaries[index].getBoundingClientRect().height + border;
    item.style.overflow = 'hidden';
    const animation = item.animate([{height:`${from}px`},{height:`${to}px`}], {
      duration:380, easing:'cubic-bezier(.22,.61,.36,1)', fill:'both',
    });
    animations.set(item, animation);
    animation.onfinish = () => { if (!disposed && animations.get(item) === animation) finish(item); };
  };
  summaries.forEach((summary,index) => summary.addEventListener('click', event => {
    if (disposed || event.defaultPrevented || (event.target instanceof Element && event.target.closest('a'))) return;
    event.preventDefault();
    selected = selected === items[index] ? null : items[index];
    items.forEach(item => { if (item === selected || item.open || animations.has(item)) change(item); });
    section.dispatchEvent(new CustomEvent<FaqSelection>('lunes:faq-selection', {detail:{index:selected ? items.indexOf(selected) : null,genuine:true}}));
  }, {signal:abort.signal}));
  const syncEligibility = () => { if (!eligible()) settle(); };
  const io = new IntersectionObserver(entries => { intersecting = !!entries[0]?.isIntersecting; syncEligibility(); });
  io.observe(section);
  const mutation = new MutationObserver(syncEligibility);
  mutation.observe(root,{attributes:true,attributeFilter:['data-motion','data-motion-paused']});
  reduced.addEventListener('change',syncEligibility,{signal:abort.signal});
  document.addEventListener('visibilitychange',syncEligibility,{signal:abort.signal});
  window.addEventListener('resize',settle,{signal:abort.signal,passive:true});
  window.addEventListener('orientationchange',settle,{signal:abort.signal});
  document.fonts?.addEventListener('loadingdone',settle,{signal:abort.signal});
  void document.fonts?.ready.then(() => { if (!disposed) settle(); });
  // Remove native grouping only once all enhancement handlers are installed.
  items.forEach(item => item.removeAttribute('name'));
  settle();
  const controller: FaqController = {dispose() {
    if (disposed) return;
    settle(); disposed = true;
    abort.abort(); io.disconnect(); mutation.disconnect();
    items.forEach((item,index) => { item.setAttribute('name','lunes-home-faq'); answers[index].inert=false; answers[index].removeAttribute('aria-hidden'); });
    controllers.delete(section);
  }};
  controllers.set(section,controller);
  return controller;
}
