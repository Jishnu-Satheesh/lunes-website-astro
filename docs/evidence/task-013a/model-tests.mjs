import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source=readFileSync('src/lib/motion/living-signal.ts','utf8');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const {LivingSignalField,surface,SIGNAL_PRESET,hash,noise,fb}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const results={tolerance:1e-12,reference:'Functions extracted verbatim from supplied HTML, executed independently in VM with recording Canvas2D',checks:[],samples:[]};
function record(name,fn){fn();results.checks.push({name,pass:true});}
function context(){let current=[],draws=[];const ctx={globalAlpha:1,fillStyle:'',clearRect(){draws=[]},setTransform(...v){this.transform=v},beginPath(){current=[]},rect(...v){current.push(v)},fill(){draws.push({color:this.fillStyle,alpha:this.globalAlpha,rects:current})}};return{ctx,get draws(){return draws}};}
function env(){const c=context();const canvas={style:{},dataset:{},width:0,height:0,hidden:false,setAttribute(){},addEventListener(){},removeEventListener(){},remove(){},getContext(){return c.ctx}};const mount={dataset:{},append(){},getBoundingClientRect(){return{top:0,bottom:900}}};globalThis.document={createElement:()=>canvas};globalThis.window={devicePixelRatio:1,innerHeight:900};return{c,canvas,mount};}
function reference(kind,w,h,dpr){const html=readFileSync(`references/task-013a/lunes-${kind==='hero'?'hero':'cta'}-halftone-founder-preset.html`,'utf8'),script=kind==='hero'?html.split('<script>')[1].split('</script>')[0]:html.split('<script>').at(-1).split('</script>')[0];
const functions=['hash','noise','fb','envelope','rebuild','draw'].map(n=>script.match(new RegExp('^function '+n+'\\([^\\n]+','m'))[0]).join('\n');
const c=context(),canvas={style:{},width:0,height:0},hero={clientWidth:w,clientHeight:h,dataset:{}};
const v=vm.createContext({ctx:c.ctx,canvas,hero,panel:hero,performance,devicePixelRatio:dpr});
vm.runInContext(`const clamp=(a,l=0,h=1)=>Math.min(h,Math.max(l,a)),smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;let W=0,H=0,PH=0,dpr=1,cells=[],t=0,ptr={x:0,y:0,tx:0,ty:0,a:0,target:0},pulse=null,pitch=7,density=.5,response=.8,frames=0,renderTotal=0,dirty=true;const dark=()=>DARK;let DARK=false;const schedule=()=>{};${functions};rebuild();`,v);
return{v,c,canvas};}
function compare(a,b){assert.equal(a.length,b.length);for(let i=0;i<a.length;i++){assert.equal(a[i].color,b[i].color);assert.equal(a[i].alpha,b[i].alpha);assert.equal(a[i].rects.length,b[i].rects.length);for(let j=0;j<a[i].rects.length;j++)for(let k=0;k<4;k++)assert.ok(Math.abs(a[i].rects[j][k]-b[i].rects[j][k])<=1e-12,`${i}/${j}/${k}: ${a[i].rects[j][k]} vs ${b[i].rects[j][k]}`);}}
record('Founder preset fixed typed constants',()=>assert.deepEqual(SIGNAL_PRESET,{speed:1,response:.8,intensity:.5,desktopPitch:7,mobilePitch:6,drawHz:30}));
for(const kind of ['hero','cta'])for(const [w,h,dpr]of [[390,900,2],[640,1100,1],[641,1100,2],[1440,1700,1],[1920,1500,2]]){
const r=reference(kind,w,h,dpr),e=env(),f=new LivingSignalField(e.mount,kind);f.setTheme('light');f.resize(w,h,dpr);f.render();
record(`${kind} ${w} cells/grid/envelope and light t=0 bins/width`,()=>{assert.equal(f.cellCount,vm.runInContext('cells.length',r.v));compare(e.c.draws,r.c.draws);});
results.samples.push({kind,w,h,dpr,pitch:surface(kind,w,h,dpr).pitch,cells:f.cellCount,backing:[e.canvas.width,e.canvas.height]});
for(const [t,a,pulse]of [[1,.6,null],[7.3,.9,kind==='hero'?{x:100,y:250,age:.4}:null]]){
Object.assign(f.pointer,{x:125,y:200,a});f.phase=t;f.setTheme('dark');if(pulse)f.setPulses([{...pulse,bornAt:10-pulse.age,strength:1,source:'pointer'}],10);
vm.runInContext(`t=${t};DARK=true;ptr.x=125;ptr.y=200;ptr.a=${a};pulse=${JSON.stringify(pulse)};draw()`,r.v);f.render(true);
record(`${kind} ${w} dark t=${t} pointer/pulse palette/bin/path parity`,()=>compare(e.c.draws,r.c.draws));
}
f.dispose();
}
const ref=reference('hero',640,1100,1);
for(const [x,y]of [[0,0],[-3.7,2.8],[199,300],[.42,.91]])for(const [name,fn]of [['hash',hash],['noise',noise],['fb',fb]])record(`${name} ${x},${y} exact deterministic reference`,()=>assert.equal(fn(x,y),vm.runInContext(`${name}(${x},${y})`,ref.v)));
for(const kind of ['hero','cta'])for(const w of [319,640,641,1440,1920,8192])for(const dpr of [1,2,4])record(`${kind} strict pixel cap ${w} DPR${dpr}`,()=>{const s=surface(kind,w,9000,dpr);assert.ok(s.backingWidth*s.backingHeight<=(kind==='hero'?1250000:950000));assert.equal(s.pitch,w<=640?6:7);});
for(const hz of [30,60,120,144]){const e=env(),f=new LivingSignalField(e.mount,'hero');f.resize(390,900,2);f.render();let draws=0;for(let i=0;i<hz;i++)if(f.advance(1/hz))draws++;record(`Actual eligible model clock 1s at ${hz}Hz`,()=>{assert.ok(Math.abs(f.phase-1)<1e-12);assert.equal(draws,30);});f.stop();const phase=f.phase;f.render(true);record(`Frozen redraw preserves ${hz}Hz phase`,()=>assert.equal(f.phase,phase));f.advance(10);record(`Delta bounded to .05 at ${hz}Hz`,()=>assert.ok(Math.abs(f.phase-phase-.05)<1e-12));f.dispose();}
{
const e=env(),f=new LivingSignalField(e.mount,'hero');f.resize(641,900,2);f.render();const data=f.canvas.width;record('Stable resize does not reset canvas',()=>{assert.equal(f.resize(641,900,2),false);assert.equal(f.canvas.width,data);});f.resize(0,0);record('Zero-size clears readiness and hides canvas',()=>{assert.equal(e.mount.dataset.signalReady,undefined);assert.equal(f.canvas.hidden,true);});f.resize(640,900,2);f.render();record('Positive resize restores usable canvas',()=>assert.equal(f.backend,'canvas2d'));f.dispose();f.dispose();record('Dispose is idempotent, buffers released',()=>{assert.equal(f.cellCount,0);assert.equal(f.advance(1/30),false);});
}
for(const failure of ['null','throw','draw']){const e=env();if(failure==='null')e.canvas.getContext=()=>null;if(failure==='throw')e.canvas.getContext=()=>{throw Error('test')};if(failure==='draw')e.c.ctx.fill=()=>{throw Error('test draw')};const f=new LivingSignalField(e.mount,'hero');f.resize(390,900);f.render(true);record(`Canvas ${failure} fail-safe fallback`,()=>{assert.equal(f.backend,'unavailable');assert.equal(e.mount.dataset.signalReady,undefined);assert.equal(f.advance(1/30),false);});f.dispose();}
writeFileSync('docs/evidence/task-013a/model-test-results.json',JSON.stringify(results,null,2));console.log('PASS',results.checks.length,'independent model assertions');
{
const e=env(),f=new LivingSignalField(e.mount,'hero');f.resize(390,900);f.setPointer(150,300,true);for(let i=0;i<20;i++)f.advance(.05);record('Pointer 3.0/s location and 1.7/s amplitude damping over actual eligible second',()=>{assert.ok(Math.abs(f.pointer.x-150*(1-Math.exp(-3)))<1e-12);assert.ok(Math.abs(f.pointer.y-300*(1-Math.exp(-3)))<1e-12);assert.ok(Math.abs(f.pointer.a-(1-Math.exp(-1.7)))<1e-12);});f.dispose();
}
const heroSource=ts.transpileModule(readFileSync('src/lib/motion/living-signal-hero.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText.replace("'./living-signal'",JSON.stringify('data:text/javascript;base64,'+Buffer.from(js).toString('base64')));
const {LivingSignalHero}=await import('data:text/javascript;base64,'+Buffer.from(heroSource).toString('base64'));
{
const e=env(),listeners=new Map();window.addEventListener=(name,fn)=>listeners.set(name,fn);window.removeEventListener=name=>listeners.delete(name);
const state={heroVisible:true,documentVisible:true,canAnimate:true,motionMode:'expressive',paused:false,theme:'light',heroSize:{width:390,height:900},frame:{delta:0,interactionTime:0,ambientTime:0},rawPosition:null,pointerInside:false,decorative:false,finePointer:true,pointerType:'mouse',pulses:[]};
e.mount.getBoundingClientRect=()=>({top:-1500,bottom:-600});
let notifications=0;const h=new LivingSignalHero(e.mount,()=>{notifications++;h.render(state)});h.render(state);h.init();record('Offscreen optimistic initial snapshot retains fallback without allocating cells',()=>assert.equal(h.field.cellCount,0));e.mount.getBoundingClientRect=()=>({top:0,bottom:900});h.render(state);
for(let i=1;i<=60;i++){state.frame.interactionTime=i/60;state.frame.delta=1/60;state.frame.ambientTime=i/60*.25;h.render(state);h.render(state);h.render(state);}
record('Hero snapshot publications consume clock once; shared .25 ambient unchanged',()=>{assert.ok(Math.abs(h.field.phase-1)<1e-12);assert.equal(state.frame.ambientTime,.25);assert.equal(notifications,2);});
state.paused=true;state.canAnimate=false;h.render(state);state.frame.interactionTime+=10;h.render(state);record('Hero explicit pause freezes renderer phase',()=>assert.ok(Math.abs(h.field.phase-1)<1e-12));
state.paused=false;state.canAnimate=true;h.render(state);record('Hero resume has no wall-time catchup',()=>assert.ok(Math.abs(h.field.phase-1)<1e-12));
listeners.get('pagehide')();state.frame.interactionTime+=3;h.render(state);record('BFCache suspension has no field advancement',()=>assert.ok(Math.abs(h.field.phase-1)<1e-12));listeners.get('pageshow')();record('BFCache restore resets eligible timestamp',()=>assert.ok(Math.abs(h.field.phase-1)<1e-12));
h.dispose();h.dispose();record('Hero disposal removes lifecycle listeners/canvas and cannot notify again',()=>{assert.equal(listeners.size,0);h.render(state);assert.equal(notifications,2);});
}
writeFileSync('docs/evidence/task-013a/model-test-results.json',JSON.stringify(results,null,2));console.log('PASS total',results.checks.length,'independent assertions including actual adapter clocks');
{
const e=env(),f=new LivingSignalField(e.mount,'hero');f.resize(390,900);f.render();for(let i=0;i<20;i++)f.advance(.05);let extra=0;for(let i=0;i<20;i++)if(f.advance(0))extra++;
record('Dropped frames never create draw debt on duplicate zero-delta publications',()=>assert.equal(extra,0));let draws=0;for(let i=0;i<60;i++)if(f.advance(1/60))draws++;
record('Recovering display cadence returns to 30Hz without catch-up burst',()=>{assert.equal(draws,30);assert.ok(Math.abs(f.phase-2)<1e-12);});f.dispose();
}
writeFileSync('docs/evidence/task-013a/model-test-results.json',JSON.stringify(results,null,2));console.log('PASS final',results.checks.length,'independent assertions including slow-frame recovery');

{
const e=env(),f=new LivingSignalField(e.mount,'hero');f.resize(390,1700,2);f.setPointer(900,2000,true);
record('Reference pointer target clips to CSS surface width and pattern height',()=>{assert.equal(f.pointer.tx,390);assert.equal(f.pointer.ty,1100);f.setPointer(-10,-20,true);assert.equal(f.pointer.tx,0);assert.equal(f.pointer.ty,0);});f.dispose();
}
writeFileSync('docs/evidence/task-013a/model-test-results.json',JSON.stringify(results,null,2));console.log('PASS complete',results.checks.length,'reference and lifecycle assertions');
