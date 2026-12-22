import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {launchChrome,closeChrome,newPage,sleep} from '../task-013a/cdp.mjs';
const dir='docs/evidence/button-correction-2026-12-22',out={cases:[],errors:[]};
await launchChrome();
try{const p=await newPage();await p.enableDomains();p.on('Runtime.exceptionThrown',e=>out.errors.push(e));
for(const w of [1440,1001,1000,390,319])for(const theme of ['light','dark'])for(const route of ['/','/pricing/']){
await p.setViewport(w,w<1001?844:900);const seed=await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('lunes-theme','${theme}');localStorage.setItem('lunes-motion-paused','true')`});
await p.navigate(`http://127.0.0.1:4173${route}?button=${w}${theme}`,100);await p.evaluate('document.fonts.ready');
const selector=w>1000?'.header-cta':'.mobile-cta';if(w<=1000)await p.evaluate(`document.querySelector('[data-menu-toggle]').click()`);
const nav=await p.evaluate(`(()=>{const a=document.querySelector('${selector}'),s=getComputedStyle(a),o=getComputedStyle(a.querySelector('.cta-arrow')),r=a.getBoundingClientRect(),header=document.querySelector('[data-site-header]').getBoundingClientRect();return{label:a.textContent.trim(),href:a.getAttribute('href'),gradient:s.backgroundImage,height:r.height,width:r.width,display:s.display,radius:s.borderRadius,orb:{width:o.width,height:o.height,radius:o.borderRadius,color:o.backgroundColor},right:r.right,headerRight:header.right,overflow:document.documentElement.scrollWidth-innerWidth}})()`);
assert.match(nav.gradient,/linear-gradient\(155deg, rgb\(247, 183, 143\), rgb\(230, 106, 54\)\)/);assert.equal(nav.label,'Explore Lunes');assert.equal(nav.href,'/#product');assert.equal(nav.height,54);assert.equal(nav.orb.width,'36px');assert.equal(nav.orb.height,'36px');assert.equal(nav.orb.radius,'50%');assert.notEqual(nav.orb.color,'rgba(0, 0, 0, 0)');assert.equal(nav.overflow,0);assert.notEqual(nav.display,'none');if(w>1000)assert.ok(Math.abs(nav.headerRight-nav.right)<=2);
if(w===1440||w===390)await p.screenshot(`${dir}/nav-${route==='/'?'home':'pricing'}-${w}-${theme}.png`);
let cta=null;
if(route==='/'){
if(w<=1000)await p.evaluate(`document.querySelector('[data-menu-toggle]').click()`);await p.evaluate(`document.querySelector('#next-move').scrollIntoView({behavior:'instant'})`);await sleep(70);
cta=await p.evaluate(`(()=>{const a=document.querySelector('[data-cta-primary]'),s=getComputedStyle(a),o=getComputedStyle(a.querySelector('.cta-arrow')),r=a.getBoundingClientRect(),b=document.querySelector('[data-cta-anchor]').getBoundingClientRect();return{label:a.textContent.trim(),href:a.getAttribute('href'),gradient:s.backgroundImage,height:r.height,width:r.width,color:s.color,orb:{width:o.width,height:o.height,radius:o.borderRadius,color:o.backgroundColor},overlap:r.x<b.right&&r.right>b.x&&r.top<b.bottom&&r.bottom>b.top,transform:s.transform}})()`);
assert.equal(cta.label,'Explore Lunes');assert.equal(cta.href,'/pricing');assert.equal(cta.gradient,nav.gradient);assert.deepEqual(cta.orb,nav.orb);assert.equal(cta.height,54);assert.equal(cta.overlap,false);assert.equal(cta.transform,'none');
if(w===1440||w===390)await p.screenshot(`${dir}/cta-${w}-${theme}.png`);
}
out.cases.push({w,theme,route,nav,cta});writeFileSync(`${dir}/browser-results.json`,JSON.stringify(out,null,2));await p.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
}
assert.equal(out.errors.length,0);await p.close();console.log('PASS',out.cases.length,'responsive/theme/route cases');
}finally{await closeChrome();writeFileSync(`${dir}/browser-results.json`,JSON.stringify(out,null,2))}
