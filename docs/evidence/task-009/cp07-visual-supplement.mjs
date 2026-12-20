import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-009';
const out = { checks: {}, shots: [] };
const check = (n, c, d) => { out.checks[n] = { pass: !!c, detail: d }; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(d).slice(0, 800))); };
const waitFor = async (p, fn, t = 40000, l = '') => { const s = Date.now(); while (Date.now() - s < t) { if (await p.evaluate(fn)) return Date.now() - s; await sleep(80); } throw new Error('timeout ' + l); };
const snap = (p) => p.evaluate(`(()=>{const j=document.querySelector('[data-mascot-journey]'),h=document.querySelector('#how-it-works'),rt=document.querySelector('[data-mascot-journey-runtime]')?.firstElementChild,st=document.querySelector('[data-mascot-journey-stage]'),sel=document.querySelector('[data-how-scenarios]');const sr=st.getBoundingClientRect(),ser=sel.getBoundingClientRect();const tabs=[...document.querySelectorAll('#how-it-works [role=tab]')];return{y:Math.round(scrollY),theme:document.documentElement.dataset.theme,phase:j?.dataset.mascotJourneyPhase,gd:+j?.dataset.mascotJourneyGuideDeparture,gq:+j?.dataset.mascotJourneyGuideQ,hop:j?.dataset.mascotJourneyGuideHop,howState:h?.dataset.howState,howScenario:h?+h.dataset.howScenario:null,howStep:h?+h.dataset.howStep:null,howPlaying:h?.dataset.howPlaying,completed:h?.dataset.howCompleted,progress:+tabs[+h?.dataset.howScenario]?.style.getPropertyValue('--how-progress')||0,selected:tabs.map(t=>t.getAttribute('aria-selected')),canvases:document.querySelectorAll('.lunes-runtime__canvas').length,buffer:rt?.dataset.buffer,stageW:+parseFloat(st.style.width||'0').toFixed(2),ground:+(sr.top+sr.height*0.8413833024209005).toFixed(2),selTop:+ser.top.toFixed(2),scrollW:document.documentElement.scrollWidth}})()`);
const shot = async (p, name) => { await p.screenshot(`${OUT}/${name}`); out.shots.push(name); };
const geomFn = `(()=>{const f=document.querySelector('[data-lens-showcase]').getBoundingClientRect(),s=document.querySelector('[data-how-scenarios]').getBoundingClientRect();const frameTop=f.top+scrollY,selectorTop=s.top+scrollY,vh=innerHeight,maxScroll=document.documentElement.scrollHeight-innerHeight;const dw=Math.max(150,vh*.28),ds=frameTop-vh*.42,de=ds+dw,rs=Math.max(selectorTop-vh*.92,de+24),rsp=Math.max(1,Math.min(vh*.38,maxScroll-rs)),re=rs+rsp;return{frameTop,selectorTop,vh,maxScroll,dw,ds,de,rs,rsp,re,guideY:Math.round(Math.min(maxScroll,re+3))}})()`;
let page;
try {
  await launchChrome(['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2']);
  // Desktop dark midfill / static active step / partial departure + reveal
  page = await newPage(); await page.enableDomains(); await page.setViewport(1440, 900);
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 40000, 'desktop live');
  const gd = await page.evaluate(geomFn);
  await page.evaluate(`window.scrollTo(0,${gd.guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'&&document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'desktop guide');
  await page.evaluate(`document.documentElement.dataset.theme='dark'`);
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[1].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
  await waitFor(page, `(()=>{const h=document.querySelector('#how-it-works');const t=document.querySelectorAll('#how-it-works [role=tab]')[+h.dataset.howScenario];const p=parseFloat(t.style.getPropertyValue('--how-progress')||'0');return p>=0.14&&p<0.85;})()`, 15000, 'dark midfill');
  const darkMid = await snap(page);
  await shot(page, 'cp07-desktop-dark-midfill.png');
  // Static active step: select step 2 then pause via selected scenario
  await page.evaluate(`(()=>{const h=document.querySelector('#how-it-works');const s=+h.dataset.howScenario;h.querySelectorAll('[role=tabpanel]')[s].querySelectorAll('.how-caption')[1].click();})()`);
  await sleep(180);
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[+document.querySelector('#how-it-works').dataset.howScenario].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))`);
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howState==='paused'`, 8000, 'dark paused');
  await sleep(200);
  const darkStatic = await snap(page);
  await shot(page, 'cp07-desktop-dark-static-step.png');
  // Partial departure + reveal in dark
  await page.evaluate(`window.scrollTo(0,${Math.round(gd.ds + gd.dw * 0.5)})`);
  await sleep(350);
  const darkDep = await snap(page);
  await shot(page, 'cp07-desktop-dark-partial-departure.png');
  await page.evaluate(`window.scrollTo(0,${Math.round(gd.rs + gd.rsp * 0.55)})`);
  await sleep(350);
  const darkRev = await snap(page);
  await shot(page, 'cp07-desktop-dark-partial-reveal.png');
  const darkOk = darkMid.theme === 'dark' && darkMid.howScenario === 1 && darkMid.progress >= 0.14 && darkMid.progress < 0.85 && darkMid.selected[1] === 'true' && darkMid.canvases === 1 && darkStatic.howState === 'paused' && darkStatic.howStep === 1 && Math.abs(darkStatic.progress - 1/3) < 0.05 && darkStatic.canvases === 1 && ['guide-departure', 'guide-hidden'].includes(darkDep.phase) && ['guide-reveal', 'guide-arrival', 'guide-idle'].includes(darkRev.phase) && darkDep.canvases === 1 && darkRev.canvases === 1 && darkMid.scrollW === 1440;
  check('visual_desktop_dark_fill_static_partials', darkOk, { darkMid, darkStatic, darkDep: { phase: darkDep.phase, gd: darkDep.gd, stageW: darkDep.stageW }, darkRev: { phase: darkRev.phase, gq: darkRev.gq, stageW: darkRev.stageW } });
  await page.close(); page = null;
  // Mobile completion light + dark
  page = await newPage(); await page.enableDomains(); await page.setViewport(390, 844, { coarse: true });
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 40000, 'mobile live');
  const gm = await page.evaluate(geomFn);
  await page.evaluate(`window.scrollTo(0,${gm.maxScroll})`);
  await sleep(700);
  // select scenario 0 and click step 3 caption; wait for its active demo to be visible at bottom
  await page.evaluate(`(()=>{const h=document.querySelector('#how-it-works');document.querySelectorAll('#how-it-works [role=tab]')[0].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));const p=h.querySelectorAll('[role=tabpanel]')[0];const b=p.querySelectorAll('.how-caption')[2];b.scrollIntoView({block:'center'});})()`);
  await sleep(350);
  await page.evaluate(`(()=>{const h=document.querySelector('#how-it-works');const s=+h.dataset.howScenario;const p=h.querySelectorAll('[role=tabpanel]')[s];p.querySelectorAll('.how-caption')[2].click();})()`);
  await waitFor(page, `(()=>{const h=document.querySelector('#how-it-works');return h.dataset.howState==='playing'&&h.dataset.howPlaying==='true'&&h.dataset.howActiveStepVisible==='true';})()`, 15000, 'mobile play step3');
  await waitFor(page, `document.querySelector('#how-it-works').dataset.howCompleted==='true'`, 45000, 'mobile completed');
  await sleep(250);
  const mCompleteLight = await snap(page);
  await shot(page, 'cp07-mobile-light-complete.png');
  await page.evaluate(`document.documentElement.dataset.theme='dark'`);
  await sleep(150);
  const mCompleteDark = await snap(page);
  await shot(page, 'cp07-mobile-dark-complete.png');
  check('visual_mobile_complete_light_and_dark', mCompleteLight.completed === 'true' && Math.abs(mCompleteLight.progress - 1) < 0.001 && mCompleteLight.howStep === 2 && mCompleteLight.howScenario === 0 && mCompleteLight.theme === 'light' && mCompleteLight.canvases === 1 && mCompleteLight.scrollW === 390 && mCompleteDark.completed === 'true' && mCompleteDark.theme === 'dark' && mCompleteDark.progress === 1 && mCompleteDark.canvases === 1, { mCompleteLight, mCompleteDark });
  await page.close(); page = null;
} catch (e) {
  out.fatal = String(e && e.stack || e); console.error('FATAL', e);
} finally {
  if (page) try { await page.close(); } catch {}
  await closeChrome();
  writeFileSync(`${OUT}/cp07-visual-supplement-results.json`, JSON.stringify(out, null, 2));
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k), 'shots:', out.shots.length, 'fatal:', out.fatal || 'none');
}
