import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage, sleep } from '../task-010/lib/cdp.mjs';
process.env.CDP_PORT ||= '9441';
process.env.CHROME_PROFILE ||= '/tmp/lunes-task-011-chrome';
await launchChrome();
const results=[];
for(const width of [319,390,740,741,1000,1001,1440]){
  const page=await newPage('http://127.0.0.1:4173/pricing/');
  await page.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<741});
  for(let i=0;i<40;i++){if(await page.evaluate(`!!document.querySelector('.billing-pill')?.style.left`))break;await sleep(100);}
  const initial=await page.evaluate(`(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,plans:document.querySelectorAll('.plan').length,rows:document.querySelectorAll('.table-stage tbody tr:not(.group)').length,faqs:document.querySelectorAll('.faq-list details').length,active:document.querySelectorAll('[aria-current="page"]').length,billing:document.querySelector('[data-billing]')?.textContent,mascots:document.querySelectorAll('.plan-mascot').length}))()`);
  await page.evaluate(`document.querySelector('[data-period="Annual"]').click()`); await sleep(750);
  initial.annual=await page.evaluate(`document.querySelector('[data-billing]')?.textContent`); initial.pill=await page.evaluate(`(()=>{let r=document.querySelector('.billing-pill').getBoundingClientRect();let b=document.querySelector('[data-period=\"Annual\"]').getBoundingClientRect();return [r.x,r.width,b.x,b.width]})()`);
  results.push(initial);
  if(width===1440 || width===390){const {data}=await page.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(`docs/evidence/task-011/plans-${width}.png`,Buffer.from(data,'base64'));}
  await page.close();
}
writeFileSync('docs/evidence/task-011/cp04-smoke.json',JSON.stringify(results,null,2));
console.log(results);
await closeChrome();
