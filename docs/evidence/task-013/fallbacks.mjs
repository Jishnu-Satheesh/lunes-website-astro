import {writeFileSync} from 'node:fs';import assert from 'node:assert/strict';import {launchChrome,closeChrome,newPage,sleep} from '../task-010/lib/cdp.mjs';
await launchChrome(['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-gpu']);const out=[];
try{for(const mode of ['direct','paused','quiet','reduced','off','failed','nojs']){
const p=await newPage();await p.enableDomains();await p.setViewport(390,844,{coarse:true,mobile:true});const assets=[];p.on('Network.requestWillBeSent',e=>{if(/mascot.*\.(glb|json)/.test(e.request.url))assets.push(e.request.url)});
await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('lunes-motion-paused')`});
if(mode==='paused')await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('lunes-motion-paused','true')`});
if(['quiet','off'].includes(mode))await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`new MutationObserver((_,o)=>{if(document.documentElement){document.documentElement.dataset.motion='${mode}';o.disconnect()}}).observe(document,{childList:true,subtree:true})`});
if(mode==='reduced')await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
if(mode==='failed')await p.send('Network.setBlockedURLs',{urls:['*mascot*.glb*','*lunes-rig*.json*']});
if(mode==='nojs')await p.send('Emulation.setScriptExecutionDisabled',{value:true});
await p.navigate('http://127.0.0.1:4173/?fallback='+mode+'#next-move',400);await sleep(mode==='failed'?2300:1000);
const read=()=>p.evaluate(`(()=>{const j=document.querySelector('[data-mascot-journey]'),a=document.querySelector('[data-cta-anchor]'),s=document.querySelector('[data-mascot-journey-stage]'),r=s.getBoundingClientRect();return{mode:'${mode}',phase:j.dataset.mascotJourneyPhase,state:j.dataset.mascotJourneyState,hops:+(j.dataset.mascotJourneyCtaHops||0),attention:j.dataset.mascotJourneyAttention,canvases:document.querySelectorAll('.lunes-runtime__canvas').length,runtimes:document.querySelectorAll('.lunes-runtime').length,runtimeMode:document.querySelector('.lunes-runtime')?.dataset.mode,anchor:a.dataset.ctaMascotState,static:getComputedStyle(a.querySelector('img')).visibility,light:document.querySelector('[data-eclipse-panel]').dataset.lightActive,footer:{...document.querySelector('[data-landscape-rider]').dataset,hidden:document.querySelector('[data-landscape-rider]').hidden},groundError:r.top+r.width*((1.425+.9729424118995667)/2.85)-a.getBoundingClientRect().bottom}})()`);
const row={initial:await read(),assets};out.push(row);writeFileSync('docs/evidence/task-013/fallbacks.json',JSON.stringify(out,null,2));assert.equal(row.initial.hops,0);
if(['paused','reduced','off','nojs'].includes(mode)){assert.equal(assets.length,0);assert.equal(row.initial.canvases,0);assert.equal(row.initial.static,'visible');}
if(mode==='failed')assert.equal(row.initial.static,'visible');
await p.screenshot(`docs/evidence/task-013/fallback-${mode}-390.png`);
if(mode==='direct'){
// The real mouse/focus and rapid/resize/context-loss cases run on this same single runtime.
await p.evaluate(`document.querySelector('#faq').scrollIntoView({behavior:'instant'});document.querySelector('#faq summary').click()`);await sleep(100);await p.evaluate(`document.querySelector('#next-move').scrollIntoView({behavior:'instant'})`);await sleep(150);await p.setViewport(821,650);await sleep(200);row.resized=await read();assert.notEqual(row.resized.phase,'cta-arrival');assert.equal(row.resized.canvases,1);
await p.evaluate(`document.documentElement.dataset.motionPaused='true'`);await sleep(100);row.paused=await read();assert.equal(row.paused.attention,'neutral');await p.evaluate(`delete document.documentElement.dataset.motionPaused`);
await p.evaluate(`window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))`);await sleep(500);assert.equal(await p.evaluate(`document.querySelector('#faq details').open`),true);row.restored=await read();assert.equal(row.restored.hops,0);
const loss=await p.evaluate(`(()=>{const gl=document.querySelector('.lunes-runtime__canvas')?.getContext('webgl2'),e=gl?.getExtension('WEBGL_lose_context');e?.loseContext();return !!e})()`);await sleep(350);row.loss=await read();assert.equal(loss,true);assert.equal(row.loss.runtimeMode,'fallback');assert.equal(row.loss.anchor,'runtime-fallback');assert.equal(row.loss.canvases,1);await p.screenshot('docs/evidence/task-013/context-loss.png');
}
if(mode!=='nojs'){await p.evaluate(`scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})`);await sleep(250);row.footer=await read();assert.equal(row.footer.footer.hidden,false);}
writeFileSync('docs/evidence/task-013/fallbacks.json',JSON.stringify(out,null,2));await p.close();}
console.log('PASS',out.length);}finally{await closeChrome()}
