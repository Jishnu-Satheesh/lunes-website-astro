import {writeFileSync} from 'node:fs';
import {launchChrome,closeChrome,newPage,sleep} from './cdp.mjs';
const stage=process.env.STAGE||'baseline', dir='docs/evidence/task-013a';
await launchChrome(['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--enable-gpu'],{headless:false});
const out=[],errors=[];
try{const p=await newPage();await p.enableDomains();p.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails));
for(const [w,h] of [[1440,900],[390,844]])for(const theme of ['light','dark']){
await p.setViewport(w,h);const seed=await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('lunes-motion-paused','true');localStorage.setItem('lunes-theme','${theme}')`});
await p.navigate('http://127.0.0.1:4173/',300);await p.evaluate('document.fonts.ready');
for(const target of ['#hero','#next-move','#faq','#footer']){
await p.evaluate(`document.querySelector('${target}').scrollIntoView({block:'start',behavior:'instant'})`);await sleep(150);
if(target==='#footer')for(let i=0;i<40;i++){if(await p.evaluate(`document.querySelector('[data-mascot-journey]').dataset.mascotFooterEligible==='true'`))break;await sleep(50)}
const d=await p.evaluate(`(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,top:r.top+scrollY,bottom:r.bottom+scrollY}};return{w:innerWidth,h:innerHeight,theme:document.documentElement.dataset.theme,target:'${target}',fontReady:document.fonts.status,displayFont:document.fonts.check('600 60px MuseoModerno'),uiFont:document.fonts.check('400 17px "TASA Orbiter"'),overflow:document.documentElement.scrollWidth-innerWidth,hero:rect('#hero'),copy:rect('.hero-copy'),preview:rect('[data-hero-preview]'),mascot:rect('[data-hero-mascot]'),cta:rect('#next-move'),panel:rect('[data-eclipse-panel]'),footer:rect('#footer'),heroText:document.querySelector('.hero-copy').innerText,links:[...document.querySelectorAll('.hero-copy a')].map(a=>[a.textContent,a.getAttribute('href')]),footerPresentation:{...document.querySelector('[data-landscape-rider]').dataset,hidden:document.querySelector('[data-landscape-rider]').hidden},runtimeCount:document.querySelectorAll('.lunes-runtime').length}})()`);out.push(d);
await p.screenshot(`${dir}/${stage}-${target.slice(1)}-${w}-${theme}.png`);
if(target==='#footer'){const r=d.footer;const {data}=await p.send('Page.captureScreenshot',{format:'png',clip:{x:0,y:r.top,width:w,height:r.height,scale:1},captureBeyondViewport:true});writeFileSync(`${dir}/${stage}-footer-isolated-${w}-${theme}.png`,Buffer.from(data,'base64'));}
}
await p.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed.identifier});
}
await p.close();}finally{await closeChrome()}
writeFileSync(`${dir}/${stage}-captures.json`,JSON.stringify({out,errors},null,2));console.log(stage,out.length,'captures; errors',errors.length);
