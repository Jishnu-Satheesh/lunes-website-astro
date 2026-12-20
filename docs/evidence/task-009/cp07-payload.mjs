import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const OUT='/home/matrix/Documents/lunes-website/docs/evidence/task-009';
const out={checks:{},network:[]};
const check=(n,c,d)=>{out.checks[n]={pass:!!c,detail:d};console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(d).slice(0,700)));};
const waitFor=async(p,fn,t=40000)=>{const s=Date.now();while(Date.now()-s<t){if(await p.evaluate(fn))return;await sleep(80);}throw new Error('timeout');};
let page;
try{
 await launchChrome(['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2']);
 page=await newPage();await page.enableDomains();
 await page.send('Network.setCacheDisabled',{cacheDisabled:true});await page.send('Network.clearBrowserCache');
 const reqs=new Map();page.on('Network.requestWillBeSent',p=>{if(p.request.url.startsWith('http'))reqs.set(p.requestId,{url:p.request.url,method:p.request.method,type:p.type});});
 page.on('Network.responseReceived',p=>{const e=reqs.get(p.requestId);if(e){e.status=p.response.status;e.mime=p.response.mimeType;e.encodedHeaders=p.response.encodedDataLength;}});
 page.on('Network.loadingFinished',p=>{const e=reqs.get(p.requestId);if(e){e.encodedDataLength=p.encodedDataLength;out.network.push(e);}});
 await page.setViewport(1440,900);await page.navigate('http://127.0.0.1:4173/',300);
 await waitFor(page,`document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`,40000);
 await sleep(600);
 const metrics=await page.evaluate(`(()=>{const nav=performance.getEntriesByType('navigation')[0];const res=performance.getEntriesByType('resource').map(r=>({name:r.name.split('/').pop(),initiator:r.initiatorType,transferSize:r.transferSize,encodedBodySize:r.encodedBodySize,decodedBodySize:r.decodedBodySize,duration:Math.round(r.duration),startTime:Math.round(r.startTime)}));const sum=k=>res.reduce((a,b)=>a+b[k],0);return{nav:{transferSize:nav.transferSize,encodedBodySize:nav.encodedBodySize,decodedBodySize:nav.decodedBodySize,duration:Math.round(nav.duration)},resources:res,subresources:res.length,totals:{transferSize:res.reduce((a,b)=>a+b.transferSize,0)+nav.transferSize,encodedBodySize:sum('encodedBodySize')+nav.encodedBodySize,decodedBodySize:sum('decodedBodySize')+nav.decodedBodySize},canvases:document.querySelectorAll('.lunes-runtime__canvas').length,guideAssets:res.filter(r=>/runtime|mascot|rig|clips|fallback/.test(r.name))}})()`);
 out.metrics=metrics;
 const external=[...reqs.values()].filter(r=>!r.url.startsWith('http://127.0.0.1:4173/'));
 const core=['runtime.','lunes-mascot-v1.glb','lunes-clips-v1.json','lunes-rig-v1.json'].map(k=>out.network.filter(r=>r.url.includes(k)));
 out.coreRequests=core.map(list=>({match:list[0]?.url.split('/').pop(),count:list.length,status:list[0]?.status,encodedDataLength:list[0]?.encodedDataLength}));
 check('payload_cold_single_core_requests',external.length===0&&core.every(l=>l.length===1&&l[0].status===200)&&metrics.canvases===1&&out.network.every(r=>r.status>=200&&r.status<400),{external,core:out.coreRequests,totalNetworkBytes:out.network.reduce((a,b)=>a+(b.encodedDataLength||0),0)});
 check('payload_resource_timing_recorded',metrics.nav.encodedBodySize>0&&metrics.guideAssets.length>=5&&metrics.totals.encodedBodySize>metrics.nav.encodedBodySize, {nav:metrics.nav,subresources:metrics.subresources,guideAssets:metrics.guideAssets,totals:metrics.totals});
 await page.close();page=null;
}catch(e){out.fatal=String(e&&e.stack||e);console.error('FATAL',e);}finally{if(page)try{await page.close()}catch{}await closeChrome();writeFileSync(`${OUT}/cp07-payload-results.json`,JSON.stringify(out,null,2));console.log('SUMMARY',Object.keys(out.checks).length,'checks, failed:',Object.entries(out.checks).filter(([,v])=>!v.pass).map(([k])=>k),'fatal:',out.fatal||'none');}
