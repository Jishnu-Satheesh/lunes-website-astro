import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launchChrome,closeChrome,newPage,sleep} from '../task-013a/cdp.mjs';
const dir='docs/evidence/navbar-button-size-2026-12-22',results=[];
await launchChrome();
try{const p=await newPage();await p.enableDomains();const errors=[];p.on('Runtime.exceptionThrown',e=>errors.push(e));
for(const width of [1001,1440,1920])for(const theme of ['light','dark'])for(const route of ['/','/pricing/']){
await p.setViewport(width,900);const seed=await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('lunes-motion-paused','true');localStorage.setItem('lunes-theme','${theme}')`});await p.navigate(`http://127.0.0.1:4173${route}?navsize=${width}${theme}`,100);await p.evaluate('document.fonts.ready');
for(const scroll of [0,180]){
await p.evaluate(`scrollTo({top:${scroll},behavior:'instant'})`);await sleep(400);
const row=await p.evaluate(`(()=>{const h=document.querySelector('[data-site-header]'),b=h.querySelector('.header-cta'),a=b.querySelector('.cta-arrow'),svg=a.querySelector('svg'),rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}},hr=rect(h),br=rect(b);return{width:innerWidth,theme:document.documentElement.dataset.theme,route:location.pathname,scroll:scrollY,floating:h.classList.contains('is-floating'),header:hr,button:br,orb:rect(a),svg:rect(svg),gradient:getComputedStyle(b).backgroundImage,overflow:document.documentElement.scrollWidth-innerWidth,contained:br.x>=hr.x&&br.right<=hr.right&&br.y>=hr.y&&br.bottom<=hr.bottom}})()`);
assert.equal(row.button.height,44);assert.equal(row.orb.width,28);assert.equal(row.orb.height,28);assert.equal(row.svg.width,16);assert.equal(row.contained,true);assert.equal(row.floating,scroll>0);assert.equal(row.overflow,0);assert.match(row.gradient,/linear-gradient\(155deg/);if(scroll>0){assert.equal(row.header.height,64);assert.ok(row.button.y-row.header.y>=9);assert.ok(row.header.bottom-row.button.bottom>=9);}results.push(row);
if(width===1440&&route==='/')await p.screenshot(`${dir}/navbar-${scroll?'floating':'top'}-${theme}.png`);
}
if(route==='/'){await p.evaluate(`document.querySelector('#next-move').scrollIntoView({behavior:'instant'})`);await sleep(100);assert.equal(await p.evaluate(`document.querySelector('[data-cta-primary]').getBoundingClientRect().height`),54);assert.equal(await p.evaluate(`document.querySelector('[data-cta-primary] .cta-arrow').getBoundingClientRect().width`),36);}
await p.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});}
assert.equal(errors.length,0);writeFileSync(`${dir}/browser-results.json`,JSON.stringify({results,errors},null,2));await p.close();console.log('PASS',results.length,'navbar size/containment cases; banner remains54px');}finally{await closeChrome()}
