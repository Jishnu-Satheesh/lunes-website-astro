import {writeFileSync} from 'node:fs';
import {launchChrome,closeChrome,newPage,sleep} from '../task-010/lib/cdp.mjs';
await launchChrome(['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-gpu']);
const results=[];
try {const p=await newPage();await p.enableDomains();
for(const [width,height] of [[1440,1000],[390,844],[360,844],[361,844],[820,1000],[821,1000]]) for(const theme of ['light','dark']) {
await p.setViewport(width,height);await p.navigate('http://127.0.0.1:4173/?composition='+width+theme+'#faq',300);await p.evaluate(`document.documentElement.dataset.theme='${theme}'`);await sleep(400);
results.push(await p.evaluate(`(()=>{const f=document.querySelector('#faq'),r=f.getBoundingClientRect(),a=f.querySelector('[data-faq-anchor]').getBoundingClientRect();return {width:innerWidth,theme:document.documentElement.dataset.theme,questions:f.querySelectorAll('details').length,opened:f.querySelectorAll('details[open]').length,h1:document.querySelectorAll('h1').length,overflow:document.documentElement.scrollWidth-innerWidth,sectionTop:r.top,headerBottom:document.querySelector('[data-site-header]').getBoundingClientRect().bottom,anchor:{left:a.left,right:a.right,width:a.width},columns:getComputedStyle(f.querySelector('.faq-inner')).gridTemplateColumns,links:[...f.querySelectorAll('a')].map(a=>a.getAttribute('href'))}})()`));
await p.screenshot(`docs/evidence/task-012/composition-${width}-${theme}.png`);
}await p.close();}finally{await closeChrome()}
writeFileSync('docs/evidence/task-012/composition.json',JSON.stringify(results,null,2));console.log(results);
