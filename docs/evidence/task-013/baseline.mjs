import {writeFileSync} from 'node:fs';
import {launchChrome,closeChrome,newPage,sleep} from '../task-010/lib/cdp.mjs';
await launchChrome(['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-gpu']);
const results=[];
try {const p=await newPage();await p.enableDomains();
for(const [w,h] of [[1440,900],[390,844]])for(const theme of ['light','dark'])for(const route of ['/','/pricing/']){
await p.setViewport(w,h);await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('lunes-motion-paused','true');localStorage.setItem('lunes-theme','${theme}')`});await p.navigate('http://127.0.0.1:4173'+route,700);await p.evaluate('document.fonts.ready');
for(const target of (route==='/'?['#faq','#footer']:['#footer'])){
await p.evaluate(`document.querySelector('${target}').scrollIntoView({block:'start',behavior:'instant'})`);await sleep(250);
const data=await p.evaluate(`(()=>{const f=document.querySelector('footer'),r=f.getBoundingClientRect(),l=document.querySelector('[data-landscape]').getBoundingClientRect();return{w:innerWidth,theme:document.documentElement.dataset.theme,route:location.pathname,target:'${target}',overflow:document.documentElement.scrollWidth-innerWidth,noindex:document.querySelector('meta[name=robots]').content,runtimes:document.querySelectorAll('.lunes-runtime').length,canvas:document.querySelectorAll('.lunes-runtime__canvas').length,footer:{height:r.height,width:r.width,landscapeOffset:l.top-r.top,landscapeHeight:l.height},faq:document.querySelectorAll('#faq details').length,paused:document.documentElement.dataset.motionPaused}})()`);results.push(data);
await p.screenshot(`docs/evidence/task-013/baseline-${route==='/'?'home':'pricing'}-${target.slice(1)}-${w}-${theme}.png`);
}
if(route==='/'){await p.evaluate(`document.querySelector('#faq').scrollIntoView({behavior:'instant'});document.querySelector('#faq summary').click()`);await sleep(400);results.push({faqSelected:await p.evaluate(`document.querySelector('#faq details').open`),w,theme});}
}await p.close();}finally{await closeChrome()}
writeFileSync('docs/evidence/task-013/baseline-smoke.json',JSON.stringify(results,null,2));console.log(results);
