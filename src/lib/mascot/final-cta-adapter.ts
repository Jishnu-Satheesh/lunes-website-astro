/** Copper Eclipse geometry and finite button attention; the page journey owns its one runtime. */
import type { FeatureGridMascotState } from './feature-grid-adapter';
export interface FinalCtaGeometry {
  sectionTop: number; sectionBottom: number; centerX: number; floorY: number; visibleWidth: number;
  buttonX: number; buttonY: number;
}
export interface FinalCtaAttention { x: number; y: number; startedAt: number; until: number }
export interface FinalCtaAdapter {
  section: HTMLElement;
  getGeometry(): FinalCtaGeometry | null;
  invalidateGeometry(): void;
  getAttention(): FinalCtaAttention | null;
  clearAttention(): void;
  setMascotState(state: FeatureGridMascotState): void;
  setJourneyState(phase: string, live: boolean): void;
  setFooterOwner(eligible: boolean): void;
  subscribe(listener: (type: 'geometry' | 'attention') => void): () => void;
}
let active: FinalCtaAdapter | null = null;
let current: {adapter: FinalCtaAdapter; dispose(): void} | null = null;
export const getFinalCtaAdapter = () => active;
export function initFinalCtaAdapter(section: HTMLElement) {
  if (current?.adapter.section === section) return current;
  current?.dispose();
  const anchor=section.querySelector<HTMLElement>('[data-cta-anchor]')!;
  const button=section.querySelector<HTMLAnchorElement>('[data-cta-primary]')!;
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(hover: hover) and (pointer: fine)');
  const abort=new AbortController();
  const listeners=new Set<(type:'geometry'|'attention')=>void>();
  let cache: FinalCtaGeometry | null=null, target: FinalCtaAttention | null=null;
  let timer=0, disposed=false, owner=false;
  const emit=(type:'geometry'|'attention')=>listeners.forEach(fn=>fn(type));
  const clearAttention=()=>{if(timer)clearTimeout(timer);timer=0;if(target){target=null;emit('attention');}};
  const allowed=()=>owner && !disposed && !document.hidden && !reduced.matches && root.dataset.motion!=='quiet' && root.dataset.motion!=='off' && root.dataset.motionPaused!=='true';
  const adapter: FinalCtaAdapter={
    section,
    getGeometry(){
      if(disposed)return null;
      if(!cache){const s=section.getBoundingClientRect(),a=anchor.getBoundingClientRect(),b=button.getBoundingClientRect();cache={sectionTop:s.top+scrollY,sectionBottom:s.bottom+scrollY,centerX:a.left+scrollX+a.width/2,floorY:a.bottom+scrollY,visibleWidth:a.width,buttonX:b.left+scrollX+b.width/2,buttonY:b.top+scrollY+b.height/2};}
      return cache;
    },
    invalidateGeometry(){cache=null;},
    getAttention(){return allowed()&&target&&performance.now()<target.until?target:null;},
    clearAttention,
    setMascotState(state){anchor.dataset.ctaMascotState=state;},
    setJourneyState(phase,live){owner=live&&phase==='cta-idle';if(!allowed())clearAttention();if(section.dataset.ctaJourney!==phase)section.dataset.ctaJourney=phase;},
    setFooterOwner(eligible){anchor.dataset.ctaFooterOwner=String(eligible);},
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
  };
  const invalidate=()=>{cache=null;emit('geometry');};
  const react=()=>{
    if(!allowed()||target)return;
    cache=null;
    const g=adapter.getGeometry();if(!g||g.floorY<=scrollY||g.floorY-g.visibleWidth>=scrollY+innerHeight)return;
    const now=performance.now();target={x:g.buttonX,y:g.buttonY,startedAt:now,until:now+650};
    timer=window.setTimeout(()=>{timer=0;clearAttention();},650);emit('attention');
  };
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&fine.matches)react();},{signal:abort.signal});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))react();},{signal:abort.signal});
  button.addEventListener('blur',clearAttention,{signal:abort.signal});
  const sync=()=>{if(!allowed())clearAttention();};
  const mo=new MutationObserver(sync);mo.observe(root,{attributes:true,attributeFilter:['data-motion','data-motion-paused']});
  const ro=new ResizeObserver(invalidate);ro.observe(section);ro.observe(anchor);ro.observe(button);
  window.addEventListener('resize',invalidate,{passive:true,signal:abort.signal});
  window.addEventListener('orientationchange',invalidate,{signal:abort.signal});
  document.addEventListener('visibilitychange',sync,{signal:abort.signal});
  document.fonts?.addEventListener('loadingdone',invalidate,{signal:abort.signal});
  reduced.addEventListener('change',sync,{signal:abort.signal});
  void document.fonts?.ready.then(()=>{if(!disposed)invalidate();});
  active=adapter;
  current={adapter,dispose(){if(disposed)return;clearAttention();disposed=true;abort.abort();mo.disconnect();ro.disconnect();listeners.clear();anchor.dataset.ctaMascotState='static';delete anchor.dataset.ctaFooterOwner;if(active===adapter)active=null;if(current?.adapter===adapter)current=null;}};
  window.dispatchEvent(new Event('lunes:final-cta-ready'));return current;
}
