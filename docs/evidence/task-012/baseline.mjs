import {writeFileSync,readdirSync,statSync} from 'node:fs';
import {launchChrome,closeChrome,newPage,sleep} from '../task-010/lib/cdp.mjs';
await launchChrome(['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-gpu']);
const out=[];
try { for(const route of ['/','#footer','/pricing/']) {
 const p=await newPage();await p.enableDomains();await p.setViewport(1440,900);await p.navigate('http://127.0.0.1:4173/'+(route==='#footer'?route:route.slice(1)),800);await sleep(1600);
 out.push(await p.evaluate(`({route:location.pathname+location.hash,noindex:document.querySelector('meta[name="robots"]').content,canvases:document.querySelectorAll('.lunes-runtime__canvas').length,runtimes:document.querySelectorAll('.lunes-runtime').length,footer:document.querySelector('[data-landscape-rider]').dataset.live,pricingQuestions:document.querySelectorAll('#pricing-faq details').length,overflow:document.documentElement.scrollWidth-innerWidth})`));await p.close();
} }finally{await closeChrome()}
const sizes={};function walk(dir){for(const f of readdirSync(dir)){const p=dir+'/'+f;const s=statSync(p);if(s.isDirectory())walk(p);else sizes[p]=s.size}}walk('dist');
writeFileSync('docs/evidence/task-012/baseline-smoke.json',JSON.stringify(out,null,2));writeFileSync('docs/evidence/task-012/baseline-payload.json',JSON.stringify(sizes,null,2));console.log(out);
