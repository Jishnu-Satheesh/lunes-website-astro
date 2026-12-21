import {writeFileSync} from 'node:fs';
import {launchChrome,closeChrome,newPage,sleep} from '../task-010/lib/cdp.mjs';
await launchChrome();
for(const route of ['pricing/',''])for(const width of [390,1440]){
 const p=await newPage('http://127.0.0.1:4173/'+route);await p.send('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:900,deviceScaleFactor:1,mobile:width===390});
 for(let i=0;i<80;i++){if(await p.evaluate(`!!document.querySelector('[data-landscape]')`))break;await sleep(100)}
 await p.evaluate(`window.scrollTo(0,document.documentElement.scrollHeight)`);await sleep(1100);
 const info=await p.evaluate(`(()=>{let r=document.querySelector('[data-landscape]').getBoundingClientRect(),w=document.querySelector('[data-afterglow-wordmark]').getBoundingClientRect();return {scrollWidth:document.documentElement.scrollWidth,landscape:[r.x,r.y,r.width,r.height],word:[w.x,w.y,w.width,w.height],rider:document.querySelector('[data-landscape-rider]').dataset.visible,canvas:document.querySelectorAll('canvas').length}})()`);
 console.log(route,width,info);
 const {data}=await p.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(`docs/evidence/task-011/footer-${route?'pricing':'home'}-${width}.png`,Buffer.from(data,'base64'));
 await p.close();
}await closeChrome();
