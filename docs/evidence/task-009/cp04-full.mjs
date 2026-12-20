import { launchChrome, newPage, closeChrome } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const base='http://127.0.0.1:4173/';
const out={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fineArgs=['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2'];
await launchChrome(fineArgs);

async function makePage(viewport={width:1440,height:900}, opts={})
{
  const p=await newPage(); await p.enableDomains();
  const errs=[]; const logs=[];
  p.on('Runtime.exceptionThrown', e=>errs.push(e.exceptionDetails.text+' '+(e.exceptionDetails.exception?.description||'')));
  p.on('Runtime.consoleAPICalled', e=>{ if(e.type==='error') logs.push(e.args.map(a=>a.value??a.description).join(' ')); });
  if(opts.touch) await p.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  if(opts.touch) await p.send('Emulation.setEmitTouchEventsForMouse',{enabled:true});
  if(opts.reduced) await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  if(opts.preload) await p.send('Page.addScriptToEvaluateOnNewDocument',{source:opts.preload});
  await p.setViewport(viewport.width, viewport.height, {mobile:!!opts.mobile, coarse:!!opts.touch});
  await p.navigate(base, opts.wait??1000);
  p.errs=errs; p.logs=logs;
  return p;
}
const snapshot = p => p.evaluate(`(() => {
  const s=document.querySelector('#how-it-works');
  const tabs=[...s.querySelectorAll('[role=tab]')];
  const panels=[...s.querySelectorAll('[role=tabpanel]')];
  const active=panels[+s.dataset.howScenario];
  const steps=[...active.querySelectorAll('.how-step')];
  return {
    scenario:+s.dataset.howScenario, step:+s.dataset.howStep, state:s.dataset.howState,
    playing:s.dataset.howPlaying==='true', suspended:s.dataset.howSuspended==='true', intent:s.dataset.howIntent==='true',
    userPaused:s.dataset.howUserPaused==='true', completed:s.dataset.howCompleted==='true',
    activeVisible:s.dataset.howActiveStepVisible==='true', autoplay:s.dataset.howAutoplay,
    mode:s.dataset.howMode, sharedPaused:s.dataset.howSharedPaused==='true', docVisible:s.dataset.howDocumentVisible==='true',
    sequence:+s.dataset.howSequence, progress:tabs.map(t=>+t.style.getPropertyValue('--how-progress')||0),
    selectedTab:tabs.findIndex(t=>t.getAttribute('aria-selected')==='true'),
    roving:tabs.map(t=>t.tabIndex),
    panelHidden:panels.map(x=>x.hidden),
    activeStep:steps.findIndex(x=>x.dataset.active==='true'),
    currentCaption:[...active.querySelectorAll('.how-caption')].map(x=>x.getAttribute('aria-current')),
    status:s.querySelector('[data-how-status]').textContent,
    actions:[...s.querySelectorAll('[data-how-actions] span')].map(x=>x.textContent),
    scrollY:window.scrollY, vw:innerWidth, vh:innerHeight,
  };
})()`);
const scrollWorkflow = (p, offset=120) => p.evaluate(`(() => { const w=document.querySelector('[data-how-workflow]'); window.scrollTo(0, w.getBoundingClientRect().top + scrollY - ${offset}); return window.scrollY; })()`);
const clickTab = (p, i, real=false) => p.evaluate(`(() => { const t=document.querySelectorAll('#how-it-works [role=tab]')[${i}]; if(${real}) t.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1})); else t.click(); t.focus(); })()`);
const clickCaption = (p, j, real=false) => p.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const panel=s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario]; const c=panel.querySelectorAll('.how-caption')[${j}]; if(${real}) c.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1})); else c.click(); c.focus(); })()`);
const waitFor = async (p, fn, timeout=6000) => { const t=Date.now(); while(Date.now()-t<timeout){ if(await p.evaluate(fn)) return Date.now()-t; await sleep(50);} throw new Error('waitFor timeout: '+fn); };

// --- A. Desktop fine pointer basics, autoplay, pause, resume, scenario, caption, replay
let page=await makePage();
out.aristart=await page.evaluate(`(() => {
 const s=document.querySelector('#how-it-works'); const tl=s.querySelector('[data-how-scenario-list]'); const tabs=[...s.querySelectorAll('[role=tab]')];
 return {ready:s.dataset.howReady,enhanced:s.classList.contains('how-enhanced'),tablist:{role:tl.getAttribute('role'),label:tl.getAttribute('aria-label'),desc:tl.getAttribute('aria-describedby'),orientation:tl.getAttribute('aria-orientation'),hidden:tl.hidden}, tabs:tabs.map(t=>({role:t.getAttribute('role'),name:t.innerText.replace(/\\n/g,' '),selected:t.getAttribute('aria-selected'),tabIndex:t.tabIndex,controls:t.getAttribute('aria-controls'),describedby:t.getAttribute('aria-describedby'),w:t.getBoundingClientRect().width,h:t.getBoundingClientRect().height,radius:getComputedStyle(t).borderRadius})), panels:[...s.querySelectorAll('[role=tabpanel]')].map(p=>({id:p.id,role:p.getAttribute('role'),labelledby:p.getAttribute('aria-labelledby'),hidden:p.hidden})), captions:[...s.querySelectorAll('.how-caption')].map(c=>({tag:c.tagName,type:c.type,ariaCurrent:c.getAttribute('aria-current'),label:c.getAttribute('aria-label'),desc:c.getAttribute('aria-describedby'),h:c.getBoundingClientRect().height})), activeStep:[...s.querySelectorAll('.how-step')].map(x=>x.dataset.active), help:{hidden:s.querySelector('[data-how-help]').hidden,text:s.querySelector('[data-how-help]').textContent.trim(),id:s.querySelector('[data-how-help]').id}, actions:s.querySelectorAll('[data-how-actions] span').length, statusRole:s.querySelector('[data-how-status]').getAttribute('role'), statusLive:s.querySelector('[data-how-status]').getAttribute('aria-live')};
})()`);
await scrollWorkflow(page, 120);
await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`);
await sleep(300);
out.autoplay=await snapshot(page);
// pause selecting current scenario (real click event)
await clickTab(page, 0, true);
await sleep(120);
const paused1=await snapshot(page);
await sleep(700);
const paused2=await snapshot(page);
out.pause={paused1,paused2,drift:+(paused2.progress[0]-paused1.progress[0]).toFixed(6)};
// resume selecting current scenario
await clickTab(page, 0, true);
await sleep(150);
const resumed1=await snapshot(page);
await sleep(550);
const resumed2=await snapshot(page);
out.resume={resumed1,resumed2,advance:+(resumed2.progress[0]-resumed1.progress[0]).toFixed(5)};
// select different scenario 2
await clickTab(page, 2, true);
await sleep(150);
out.switchScenario=await snapshot(page);
await sleep(300);
const switchLater=await snapshot(page);
out.switchScenarioAfter=switchLater;
// click caption 2 (index1)
await clickCaption(page, 1, true);
await sleep(120);
out.caption2=await snapshot(page);
// pause → choose caption 3 → playback from its third; wait completion (~4.2s from elapsed0)
await clickCaption(page, 2, true);
await sleep(150);
const s3=await snapshot(page);
await sleep(4600);
const s3done=await snapshot(page);
out.thirdStep={start:s3, done:s3done};
// wait hold check
await sleep(500);
out.hold=await snapshot(page);
// replay via selected tab
await clickTab(page, 2, true);
await sleep(160);
out.replay=await snapshot(page);
// pause then keyboard toggles
await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[2].focus()`);
await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});
await page.send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});
await sleep(160);
out.spacePause=await snapshot(page);
await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
await page.send('Input.dispatchKeyEvent',{type:'char',key:'Enter',text:'\r'});
await page.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
await sleep(160);
out.enterResume=await snapshot(page);
// keyboard arrow navigation from scenario 2; focus moving + selection
await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[2].focus()`);
await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40,nativeVirtualKeyCode:40});
await page.send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40,nativeVirtualKeyCode:40});
await sleep(120);
out.arrowDown=await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const tabs=[...s.querySelectorAll('[role=tab]')]; return {scenario:+s.dataset.howScenario, selected:tabs.map(t=>t.getAttribute('aria-selected')), activeElement:tabs.indexOf(document.activeElement), tabIndex:tabs.map(t=>t.tabIndex), playing:s.dataset.howPlaying}; })()`);
await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Home',code:'Home',windowsVirtualKeyCode:36,nativeVirtualKeyCode:36});
await page.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Home',code:'Home',windowsVirtualKeyCode:36,nativeVirtualKeyCode:36});
await sleep(120);
out.home=await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const tabs=[...s.querySelectorAll('[role=tab]')]; return {scenario:+s.dataset.howScenario, activeElement:tabs.indexOf(document.activeElement)}; })()`);
out.errsA=page.errs; out.logsA=page.logs;
await page.close();

// --- B. Offscreen suspend/resume, no catch-up, no auto replay on re-entry
page=await makePage();
await scrollWorkflow(page, 120);
await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`);
await sleep(700);
const offBefore=await snapshot(page);
await page.evaluate(`window.scrollTo(0, 0)`);
await sleep(400);
const offAway1=await snapshot(page);
const yAway=await page.evaluate(`window.scrollY`);
await sleep(900);
const offAway2=await snapshot(page);
await scrollWorkflow(page, 120);
await sleep(700);
const offBack=await snapshot(page);
out.offscreen={offBefore,offAway1,offAway2,offBack,awayDrift:+(offAway2.progress[0]-offAway1.progress[0]).toFixed(6),backAdvance:+(offBack.progress[0]-offAway2.progress[0]).toFixed(5), scrollYAtTop:yAway};
// no re-autoplay after completion: let complete via step3 then away/back
await clickCaption(page, 2, true);
await sleep(120);
await clickTab(page, 0, true); // pause (selected scenario) at step3
await sleep(120);
const pausedStep3=await snapshot(page);
await clickCaption(page, 2, true); // starts from step3 -> completes in ~4.2s
await sleep(4500);
const completed=await snapshot(page);
await page.evaluate(`window.scrollTo(0,0)`);
await sleep(300);
await scrollWorkflow(page, 120);
await sleep(600);
out.reentry={pausedStep3,completed,afterReentry:await snapshot(page)};
out.errsB=page.errs; out.logsB=page.logs;
await page.close();

// --- C. Hidden document simulation
page=await makePage();
await scrollWorkflow(page, 120);
await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`);
await sleep(400);
const hidBefore=await snapshot(page);
await page.evaluate(`(() => { Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange')); })()`);
await sleep(250);
const hid1=await snapshot(page);
await sleep(800);
const hid2=await snapshot(page);
await page.evaluate(`(() => { Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange')); })()`);
await sleep(350);
const hidBack=await snapshot(page);
out.hidden={hidBefore,hid1,hid2,hidBack,hiddenDrift:+(hid2.progress[0]-hid1.progress[0]).toFixed(6),resumeAdvance:+(hidBack.progress[0]-hid2.progress[0]).toFixed(5)};
out.errsC=page.errs; out.logsC=page.logs;
await page.close();

// --- D. Shared pause via hero motion toggle
page=await makePage();
await scrollWorkflow(page, 120);
await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`);
await sleep(300);
const sharedBefore=await snapshot(page);
const toggleExists=await page.evaluate(`(() => { const b=document.querySelector('[data-hero-motion-toggle]'); return b?{hidden:b.hidden,text:b.textContent,pressed:b.getAttribute('aria-pressed')}:null; })()`);
await page.evaluate(`document.querySelector('[data-hero-motion-toggle]')?.click()`);
await sleep(250);
const sharedPaused1=await snapshot(page);
const rootPaused=await page.evaluate(`document.documentElement.dataset.motionPaused`);
await sleep(700);
const sharedPaused2=await snapshot(page);
// manual selection allowed while shared paused
await clickTab(page, 1, true);
await sleep(200);
const sharedSelect=await snapshot(page);
await page.evaluate(`document.querySelector('[data-hero-motion-toggle]')?.click()`);
await sleep(350);
const sharedResumed=await snapshot(page);
out.sharedPause={sharedBefore,toggleExists,sharedPaused1,rootPaused,sharedPaused2,sharedSelect,sharedResumed, drift:+(sharedPaused2.progress[0]-sharedPaused1.progress[0]).toFixed(6)};
out.errsD=page.errs; out.logsD=page.logs;
await page.close();

// --- E. Quiet, off, reduced modes on fresh pages
page=await makePage();
await page.evaluate(`document.documentElement.dataset.motion='quiet'`);
await sleep(150);
await scrollWorkflow(page, 120);
await sleep(500);
out.quietIdle=await snapshot(page);
await clickTab(page,0,true); await sleep(500);
out.quietStarted=await snapshot(page);
await page.close();

page=await makePage();
await page.evaluate(`document.documentElement.dataset.motion='off'`);
await sleep(150);
await scrollWorkflow(page, 120);
await sleep(350);
out.offIdle=await snapshot(page);
await clickTab(page,0,true); await sleep(120);
out.offClicked=await snapshot(page);
await clickCaption(page,1,true); await sleep(120);
const offStep=await snapshot(page);
await sleep(600);
out.off={idle:out.offIdle,clicked:out.offClicked,step:offStep,stepLater:await snapshot(page),transitions:await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const cs=getComputedStyle(s.querySelector('.how-scenario')); const cs2=getComputedStyle(s.querySelector('.how-demo')); return {scenario:cs.transitionDuration, demo:cs2.transitionDuration}; })()`)};
delete out.offIdle; delete out.offClicked;
await page.close();

page=await makePage({width:1440,height:900},{reduced:true});
await page.evaluate(`document.documentElement.dataset.motion='expressive'`);
await sleep(100);
await scrollWorkflow(page, 120);
await sleep(350);
out.reducedIdle=await snapshot(page);
await clickTab(page,1,true); await sleep(150);
out.reducedSelect=await snapshot(page);
await clickCaption(page,2,true); await sleep(150);
const reducedStep=await snapshot(page);
await sleep(500);
const reducedLater=await snapshot(page);
await page.send('Emulation.setEmulatedMedia',{features:[]});
await sleep(300);
const afterReducedOff=await snapshot(page);
await clickTab(page,1,true); await sleep(250);
out.reduced={idle:out.reducedIdle,select:out.reducedSelect,step:reducedStep,stepLater:reducedLater,afterReducedOff,clickAfter:await snapshot(page),transitions:await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); return {scenario:getComputedStyle(s.querySelector('.how-scenario')).transitionDuration,demo:getComputedStyle(s.querySelector('.how-demo')).transitionDuration}; })()`)};
await page.close();

// --- F. Mobile/coarse manual playback and active-step visibility
page=await makePage({width:390,height:844},{touch:true,mobile:true});
out.mobileMedia=await page.evaluate(`({hover:matchMedia('(hover: hover)').matches,fine:matchMedia('(pointer: fine)').matches,coarse:matchMedia('(pointer: coarse)').matches})`);
await scrollWorkflow(page, 300);
await sleep(450);
out.mobileIdle=await snapshot(page);
await clickTab(page,0,true); await sleep(250);
const mobPlay=await snapshot(page);
// scroll so selector stays near bottom but active step is below fold: scroll backwards above workflow a bit? find position where active step not visible but workflow intersecting
const pos=await page.evaluate(`(() => { const w=document.querySelector('[data-how-workflow]'); const step=document.querySelector('#how-it-works .how-step[data-active=true]'); const top=w.getBoundingClientRect().top+scrollY; const sRect=step.getBoundingClientRect(); const need=(sRect.top+scrollY) - (innerHeight - 10); const inViewY = scrollY; window.scrollTo(0, Math.max(0, need)); return {need, top, newY:scrollY, wfTop:w.getBoundingClientRect().top, stepTop:step.getBoundingClientRect().top, stepBottom:step.getBoundingClientRect().bottom}; })()`);
await sleep(300);
const mobBelow=await snapshot(page);
const scrollBeforeWait=await page.evaluate(`scrollY`);
await sleep(600);
const mobBelow2=await snapshot(page);
// scroll back so active step visible; ensure controller did not auto-scroll by itself
const backY=await page.evaluate(`(() => { const step=document.querySelector('#how-it-works .how-step[data-active=true]'); const y=step.getBoundingClientRect().top+scrollY-300; window.scrollTo(0,y); return scrollY; })()`);
await sleep(500);
out.mobile={media:out.mobileMedia,idle:out.mobileIdle,play:mobPlay,pos,below:mobBelow,belowLater:mobBelow2,scrollBeforeWait,backY,resumed:await snapshot(page),driftBelow:+(mobBelow2.progress[0]-mobBelow.progress[0]).toFixed(6),noAutoScroll:Math.abs(scrollBeforeWait-pos.newY)<1};
// mobile keyboard horizontal ArrowRight layout
await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[0].focus()`);
await page.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39,nativeVirtualKeyCode:39});
await page.send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39,nativeVirtualKeyCode:39});
await sleep(120);
out.mobileArrow=await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const tabs=[...s.querySelectorAll('[role=tab]')]; return {scenario:+s.dataset.howScenario,orientation:s.querySelector('[role=tablist]').getAttribute('aria-orientation'),activeElement:tabs.indexOf(document.activeElement),playing:s.dataset.howPlaying,activeVisible:s.dataset.howActiveStepVisible}; })()`);
out.errsF=page.errs; out.logsF=page.logs;
await page.close();

// --- G. Coarse pointer desktop width (no autoplay)
page=await makePage({width:1200,height:800},{touch:true});
await scrollWorkflow(page, 100);
await sleep(450);
out.coarseIdle=await snapshot(page);
await clickTab(page,1,true); await sleep(400);
out.coarsePlay=await snapshot(page);
await page.close();

// --- H. Resize while playing (desktop -> mobile -> desktop)
page=await makePage();
await scrollWorkflow(page, 120);
await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`);
await sleep(300);
await page.setViewport(390,844);
await sleep(400);
out.resizeMobile=await snapshot(page);
await page.setViewport(1440,900);
await sleep(400);
out.resizeDesktop=await snapshot(page);
out.resizeArrows=await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const panels=[...s.querySelectorAll('[role=tabpanel]')]; return {docW:document.documentElement.scrollWidth, vw:innerWidth, stageMin:s.querySelector('[data-how-stage]').style.minHeight, panelHeights:panels.map(p=>p.getBoundingClientRect().height)}; })()`);
await page.close();

// --- I. Status announcement mutation count during one step (resume at step1 wait ~4.2s)
page=await makePage();
await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); window.__statusMuts=0; new MutationObserver(ms=>{ window.__statusMuts+=ms.length; }).observe(s.querySelector('[data-how-status]'),{childList:true,subtree:true,characterData:true}); })()`);
await scrollWorkflow(page, 120);
await waitFor(page, `document.querySelector('#how-it-works').dataset.howPlaying==='true'`);
await sleep(4700);
out.statusMutations=await page.evaluate(`({muts:window.__statusMuts,status:document.querySelector('#how-it-works [data-how-status]').textContent,step:document.querySelector('#how-it-works').dataset.howStep})`);
await page.close();

writeFileSync('/tmp/opencode/cp04-results.json', JSON.stringify(out,null,2));
console.log(JSON.stringify(out,null,2));
await closeChrome();
