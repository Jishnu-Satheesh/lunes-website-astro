/** SVG Living Horizon. One clock; no landscape canvas or second GPU context. */
export function initAfterglow(): void {
  const scene = document.querySelector<HTMLElement>('[data-landscape]');
  const word = document.querySelector<HTMLElement>('[data-afterglow-wordmark]');
  const rider = document.querySelector<HTMLElement>('[data-landscape-rider]');
  if (!scene || !word || !rider) return;
  const svg = scene.querySelector<SVGSVGElement>('.landscape-back');
  const front = scene.querySelector<SVGSVGElement>('.landscape-front');
  if (!svg || !front) return;
  const paths = [
    [svg.querySelector<SVGPathElement>('[data-back-fill]'),svg.querySelector<SVGPathElement>('[data-back-clip]'),svg.querySelector<SVGPathElement>('[data-back-sheen]')],
    [front.querySelector<SVGPathElement>('[data-mid-fill]'),front.querySelector<SVGPathElement>('[data-mid-clip]'),front.querySelector<SVGPathElement>('[data-mid-sheen]')],
    [front.querySelector<SVGPathElement>('[data-front-fill]'),front.querySelector<SVGPathElement>('[data-front-clip]'),front.querySelector<SVGPathElement>('[data-front-sheen]')],
  ];
  const ribbon = front.querySelector<SVGPathElement>('[data-front-ribbon]');
  const glows = [...scene.querySelectorAll<SVGRectElement>('[data-back-glow],[data-mid-glow],[data-front-glow]')];
  const wakeGradients = [...scene.querySelectorAll<SVGRadialGradientElement>('#ag-wake-back,#ag-wake-front')];
  const contact = front.querySelector<SVGGElement>('[data-contact]');
  const shadow = front.querySelector<SVGEllipseElement>('[data-contact-shadow]');
  const light = front.querySelector<SVGEllipseElement>('[data-contact-light]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let w = 0, h = 0, t = 0, wake = 0, wakeX = .72, targetX = .72, lightValue = 0, targetLight = 0, targetWake = 0, raf = 0, last = 0, inView = false, lean = 0;
  const root = document.documentElement;
  const eligible = () => inView && !document.hidden && !reduce.matches && root.dataset.motion !== 'off' && root.dataset.motionPaused !== 'true';
  const sample = (i: number, x: number): number => {
    const q = Math.max(0, Math.min(1, x / w));
    const wave = .66*Math.sin(q*2*Math.PI*(1.25+i*.13)+t*.22+i*1.7)+.34*Math.sin(q*2*Math.PI*2.1-t*.14+i*.9);
    const d=q-wakeX;
    const pulse=wake*Math.exp(-d*d/.044)*Math.sin(d*12-t*.68)*(.014+i*.004);
    const base=[.67,.79,.89][i], amp=[.078,.057,.038][i];
    const size=w<=740?72:96;
    const riderX=w*(w<=740?.68:.73)+Math.sin(t*.15)*Math.min(4,w*.006);
    const depression=i===1 && rider.dataset.visible==='true' && rider.dataset.presentation!=='false'?size*.065*Math.exp(-(((x-riderX)/(size*.48))**2)):0;
    return h*(base+amp*wave+pulse)+depression;
  };
  const curve = (points: number[], close: boolean): string => {
    const n=points.length-1, dx=w/n;
    let d=`M0 ${points[0].toFixed(2)}`;
    for(let k=0;k<n;k++){
      const x0=k*dx,x1=(k+1)*dx;
      const p0=points[Math.max(0,k-1)],p1=points[k],p2=points[k+1],p3=points[Math.min(n,k+2)];
      const c1=p1+(p2-p0)/6,c2=p2-(p3-p1)/6;
      d+=` C${(x0+dx/3).toFixed(2)} ${c1.toFixed(2)} ${(x1-dx/3).toFixed(2)} ${c2.toFixed(2)} ${x1.toFixed(2)} ${p2.toFixed(2)}`;
    }
    return close?`${d} V${h} H0 Z`:d;
  };
  const draw = (dt = 0) => {
    if(!w||!h)return;
    // Cubic interpolation preserves the silhouette at a wider sample spacing
    // while reducing SVG path parsing and paint work on each display frame.
    const n=Math.max(32,Math.ceil(w/24));
    for(let i=0;i<3;i++){
      const points=Array.from({length:n+1},(_,k)=>sample(i,k*w/n));
      const edge = curve(points,false);
      const fill = `${edge} V${h} H0 Z`;
      paths[i][0]?.setAttribute('d',fill);
      paths[i][1]?.setAttribute('d',fill);
      paths[i][2]?.setAttribute('d',edge);
      if(i===2 && ribbon)ribbon.setAttribute('d',curve(points.map(y=>y+Math.max(12,h*.052)),false));
    }
    const size=w<=740?72:96;
    const x=w*(w<=740?.68:.73)+Math.sin(t*.15)*Math.min(4,w*.006);
    const y=sample(1,x)+size*.1;
    const slope=Math.atan2(sample(1,Math.min(w,x+2))-sample(1,Math.max(0,x-2)),4);
    const targetLean=Math.max(-5,Math.min(5,slope*180/Math.PI*.45));
    lean+=(targetLean-lean)*(1-Math.exp(-dt*2.3));
    rider.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-98.6%) rotate(${lean.toFixed(2)}deg)`;
    if(contact&&shadow&&light){contact.style.display=rider.dataset.visible==='true' && rider.dataset.presentation!=='false'?'':'none';for(const [node,rx,ry,cy] of [[shadow,.39,.095,.025],[light,.56,.13,.075]] as const){node.setAttribute('cx',String(x));node.setAttribute('cy',String(y+size*cy));node.setAttribute('rx',String(size*rx));node.setAttribute('ry',String(size*ry));}}
    for(const glow of glows){glow.setAttribute('opacity',String(lightValue));}
    const gx=w*wakeX,gy=sample(1,gx),radius=Math.min(270,w*.27);
    for(const grad of wakeGradients){grad.setAttribute('cx',String(gx));grad.setAttribute('cy',String(gy));grad.setAttribute('r',String(radius));}
  };
  const measureWord=()=>{
    const ctx=document.createElement('canvas').getContext('2d');if(!ctx)return;
    let fs=w*.35;
    for(let i=0;i<3;i++){ctx.font=`700 ${fs}px MuseoModerno`;if('letterSpacing' in ctx)ctx.letterSpacing=`${-fs*.067}px`;const metric=ctx.measureText('Lunes.');const width=metric.actualBoundingBoxRight+metric.actualBoundingBoxLeft;fs*=w*1.008/Math.max(1,width);}
    word.style.fontSize=`${fs}px`;
    ctx.font=`700 ${fs}px MuseoModerno`;if('letterSpacing' in ctx)ctx.letterSpacing=`${-fs*.067}px`;
    const metric=ctx.measureText('Lunes.');word.style.setProperty('--ink-offset',`${(metric.actualBoundingBoxLeft-w*.0045).toFixed(2)}px`);
  };
  const resize=()=>{const rect=scene.getBoundingClientRect();w=rect.width;h=rect.height;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);front.setAttribute('viewBox',`0 0 ${w} ${h}`);measureWord();draw();};
  const frame=(now:number)=>{
    raf=0;
    if(!eligible()){last=0;return;}
    // Keep each integration step within the reference's 50 ms limit. A missed
    // display frame may need two steps so the surface does not visibly slow.
    let remaining=last?Math.min(.1,Math.max(0,(now-last)/1000)):0;
    const elapsed=remaining;
    last=now;
    while(remaining>0){
      const dt=Math.min(.05,remaining);
      t+=dt;
      const kx=1-Math.exp(-dt*1.25),kw=1-Math.exp(-dt*.9);
      wakeX+=(targetX-wakeX)*kx;
      lightValue+=(targetLight-lightValue)*kx;
      wake+=(targetWake-wake)*kw;
      remaining-=dt;
    }
    draw(elapsed);
    raf=requestAnimationFrame(frame);
  };
  const sync=()=>{if(eligible()){if(!raf){last=0;raf=requestAnimationFrame(frame);}}else{if(raf)cancelAnimationFrame(raf);raf=0;last=0;targetLight=0;targetWake=0;}};
  scene.addEventListener('pointermove',(event)=>{if(!fine.matches||event.pointerType!=='mouse')return;const rect=scene.getBoundingClientRect();targetX=Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width));targetLight=.75;targetWake=.65;});
  scene.addEventListener('pointerdown',(event)=>{if(event.pointerType==='mouse'&&fine.matches)targetWake=.85;});
  scene.addEventListener('pointerleave',()=>{targetLight=0;targetWake=0;});
  rider.dataset.visible='true';
  const observer=new IntersectionObserver(entries=>{inView=!!entries[0]?.isIntersecting;rider.dataset.visible=String(inView);sync();draw();});observer.observe(scene);
  const ro=new ResizeObserver(resize);ro.observe(scene);
  const mutation=new MutationObserver(sync);mutation.observe(root,{attributes:true,attributeFilter:['data-motion','data-motion-paused','data-theme']});
  const ownershipMutation=new MutationObserver(()=>draw());ownershipMutation.observe(rider,{attributes:true,attributeFilter:['data-presentation']});
  reduce.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',()=>{if(raf)cancelAnimationFrame(raf);raf=0;last=0;});
  window.addEventListener('pageshow',sync);
  rider.style.left='0px';rider.style.top='0px';
  document.fonts.ready.then(measureWord);resize();
}
