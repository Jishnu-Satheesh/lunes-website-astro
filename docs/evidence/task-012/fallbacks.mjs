import {writeFileSync} from 'node:fs';import assert from 'node:assert/strict';import {launchChrome,closeChrome,newPage,sleep} from '../task-010/lib/cdp.mjs';
await launchChrome(['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-gpu']);const out=[];
try{for(const mode of ['direct','paused','reduced','off','quiet','failed','nojs']){
const p=await newPage();await p.enableDomains();await p.setViewport(390,844,{mobile:true,coarse:true});let assets=[];p.on('Network.requestWillBeSent',r=>{if(/mascot.*\.(glb|json)/.test(r.request.url))assets.push(r.request.url)});
if(mode==='reduced')await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
if(mode==='failed')await p.send('Network.setBlockedURLs',{urls:['*mascot*.glb*','*lunes-rig*.json*']});
if(mode==='nojs')await p.send('Emulation.setScriptExecutionDisabled',{value:true});
if(mode==='paused'||mode==='off'||mode==='quiet')await p.send('Page.addScriptToEvaluateOnNewDocument',{source:mode==='paused'?`localStorage.setItem('lunes-motion-paused','true')`:`new MutationObserver((_,o)=>{if(document.documentElement){document.documentElement.dataset.motion='${mode}';o.disconnect()}}).observe(document,{childList:true,subtree:true});`});
// Clear stored pause for this isolated case before route startup.
if(mode!=='paused')await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('lunes-motion-paused')`});
await p.navigate('http://127.0.0.1:4173/?fallback='+mode+'#faq',400);await sleep(mode==='failed'?2400:1200);
const read=()=>p.evaluate(`(()=>{const d=document.querySelector('[data-mascot-journey]'),s=document.querySelector('[data-faq-anchor]');return{mode:${JSON.stringify(mode)},phase:d.dataset.mascotJourneyPhase,state:d.dataset.mascotJourneyState,hops:+(d.dataset.mascotJourneyFaqHops||0),canvases:document.querySelectorAll('.lunes-runtime__canvas').length,runtimes:document.querySelectorAll('.lunes-runtime').length,anchor:s.dataset.faqMascotState,static:getComputedStyle(s.querySelector('img')).visibility,open:document.querySelectorAll('#faq details[open]').length,attention:d.dataset.mascotJourneyAttention}})()`);
let initial=await read();assert.equal(initial.hops,0,mode+' no arrival replay');
if(['paused','reduced','off','nojs'].includes(mode)){assert.equal(assets.length,0,mode+' no live asset request');assert.equal(initial.canvases,0);assert.equal(initial.static,'visible');}
if(mode==='failed'){assert.equal(initial.static,'visible');await p.screenshot('docs/evidence/task-012/fallback-390.png');}
await p.evaluate(`document.querySelector('#faq summary').click()`);await sleep(450);assert.equal((await read()).open,1);out.push({initial,assets,after:await read()});
if(mode==='direct'){
await p.evaluate(`document.querySelectorAll('#faq summary')[1].click();document.querySelectorAll('#faq summary')[2].click();document.querySelectorAll('#faq summary')[0].click()`);await sleep(100);let reaction=await read();assert.match(reaction.attention,/host:/);await p.evaluate(`document.documentElement.dataset.motionPaused='true'`);await sleep(100);assert.equal((await read()).attention,'neutral');await p.evaluate(`delete document.documentElement.dataset.motionPaused`);await sleep(700);assert.equal((await read()).hops,0);
await p.evaluate(`document.querySelector('#faq summary').click();document.querySelector('#faq summary').click();dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))`);await sleep(500);assert.equal((await read()).open,1);out.push({label:'rapid latest, pause clear, restored selection',after:await read()});
}
await p.close();}
writeFileSync('docs/evidence/task-012/fallbacks.json',JSON.stringify(out,null,2));console.log('PASS',out.length);
}finally{await closeChrome()}
