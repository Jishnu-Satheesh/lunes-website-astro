/** FAQ geometry/finite selection attention only. The page journey owns rendering. */
import type { FaqSelection } from '../motion/faq';
import type { FeatureGridMascotState } from './feature-grid-adapter';
export interface FaqGeometry {
  sectionTop: number; sectionBottom: number;
  anchorLeft: number; anchorTop: number; side: number; visibleWidth: number;
  ledgeY: number; footerTop: number; footerBottom: number;
}
export interface FaqAttention { x: number; y: number; startedAt: number; until: number; sequence: number }
export interface FaqAdapter {
  section: HTMLElement;
  getGeometry(): FaqGeometry | null;
  invalidateGeometry(): void;
  getAttention(): FaqAttention | null;
  clearAttention(): void;
  setMascotState(state: FeatureGridMascotState): void;
  setJourneyState(phase: string, live: boolean): void;
  subscribe(listener: (type: 'geometry' | 'attention') => void): () => void;
}
let active: FaqAdapter | null = null;
let current: {adapter: FaqAdapter; dispose(): void} | null = null;
export const getFaqAdapter = () => active;
export function initFaqAdapter(section: HTMLElement) {
  if (current?.adapter.section === section) return current;
  current?.dispose();
  const anchor = section.querySelector<HTMLElement>('[data-faq-anchor]')!;
  const ledge = section.querySelector<HTMLElement>('[data-faq-ledge]')!;
  const summaries = [...section.querySelectorAll<HTMLElement>('summary')];
  const footer = document.querySelector<HTMLElement>('[data-landscape]');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const listeners = new Set<(type:'geometry'|'attention')=>void>();
  let cache: FaqGeometry | null = null, target: FaqAttention | null = null;
  let selected: number | null = null, sequence = 0, timer = 0, disposed = false;
  let owner = false;
  const emit = (type:'geometry'|'attention') => listeners.forEach(fn=>fn(type));
  const clearAttention = () => { if(timer) clearTimeout(timer); timer=0; if(target){target=null;emit('attention');} };
  const allowed = () => {
    if (!owner || document.hidden || reduced.matches || root.dataset.motion === 'off' || root.dataset.motion === 'quiet' || root.dataset.motionPaused === 'true') return false;
    const geometry = adapter.getGeometry();
    return !!geometry && geometry.anchorTop + geometry.side > scrollY && geometry.anchorTop < scrollY + innerHeight;
  };
  const measureTarget = () => {
    if (!target || selected === null) return;
    const r = summaries[selected].getBoundingClientRect();
    target = {...target,x:r.left+scrollX+r.width/2,y:r.top+scrollY+r.height/2};
  };
  const adapter: FaqAdapter = {
    section,
    getGeometry() {
      if (disposed) return null;
      if (!cache) {
        const s=section.getBoundingClientRect(), a=anchor.getBoundingClientRect(), l=ledge.getBoundingClientRect(), f=footer?.getBoundingClientRect();
        cache={sectionTop:s.top+scrollY,sectionBottom:s.bottom+scrollY,anchorLeft:a.left+scrollX,anchorTop:a.top+scrollY,side:a.width,visibleWidth:innerWidth<=820?72:96,ledgeY:l.top+scrollY+l.height/2,footerTop:f?f.top+scrollY:Infinity,footerBottom:f?f.bottom+scrollY:Infinity};
        measureTarget();
      }
      return cache;
    },
    invalidateGeometry() { cache=null; },
    getAttention() { return allowed() && target && performance.now()<target.until ? target : null; },
    clearAttention,
    setMascotState(state) { anchor.dataset.faqMascotState=state; },
    setJourneyState(phase,live) {
      owner=live && phase==='faq-idle';
      if (!owner || !allowed()) clearAttention();
      if(section.dataset.faqJourney!==phase) section.dataset.faqJourney=phase;
    },
    subscribe(fn) { listeners.add(fn); return()=>listeners.delete(fn); },
  };
  const invalidate = () => { cache=null;emit('geometry'); };
  section.addEventListener('lunes:faq-selection',event=>{
    const detail=(event as CustomEvent<FaqSelection>).detail;
    selected=detail.index;clearAttention();invalidate();
    if(selected===null || !detail.genuine || !allowed())return;
    const r=summaries[selected].getBoundingClientRect();
    if(r.bottom<=0 || r.top>=innerHeight)return;
    const now=performance.now();target={x:r.left+scrollX+r.width/2,y:r.top+scrollY+r.height/2,startedAt:now,until:now+650,sequence:++sequence};
    timer=window.setTimeout(()=>{timer=0;clearAttention();},650);
    emit('attention');
  },{signal:abort.signal});
  const sync = () => { if(!allowed())clearAttention(); };
  const mo=new MutationObserver(sync);mo.observe(root,{attributes:true,attributeFilter:['data-motion','data-motion-paused']});
  const ro=new ResizeObserver(invalidate);ro.observe(section);ro.observe(anchor);
  window.addEventListener('resize',invalidate,{signal:abort.signal,passive:true});
  window.addEventListener('orientationchange',invalidate,{signal:abort.signal});
  document.addEventListener('visibilitychange',sync,{signal:abort.signal});
  reduced.addEventListener('change',sync,{signal:abort.signal});
  document.fonts?.addEventListener('loadingdone',invalidate,{signal:abort.signal});
  void document.fonts?.ready.then(()=>{if(!disposed)invalidate();});
  active=adapter;
  current={adapter,dispose(){if(disposed)return;clearAttention();disposed=true;abort.abort();ro.disconnect();mo.disconnect();listeners.clear();anchor.dataset.faqMascotState='static';if(active===adapter)active=null;if(current?.adapter===adapter)current=null;}};
  window.dispatchEvent(new Event('lunes:faq-ready'));
  return current;
}
