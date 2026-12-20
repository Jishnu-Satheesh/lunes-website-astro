import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const out = { checks: {}, errors: [] };
const check = (name, cond, detail) => { out.checks[name] = { pass: !!cond, detail }; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail))); };
const waitFor = async (page, fn, timeout = 30000, label = '') => { const t = Date.now(); while (Date.now() - t < timeout) { if (await page.evaluate(fn)) return Date.now() - t; await sleep(80); } throw new Error('waitFor timeout ' + label); };
const inject = `window.__dist=[];window.__req=[];window.addEventListener('lunes:motion-ready',e=>{const c=e.detail&&e.detail.coordinator;if(!c||c.__p)return;c.__p=1;const o=c.emitDisturbance.bind(c);c.emitDisturbance=i=>{window.__dist.push({s:i.strength,src:i.source});return o(i);};});`;
const snapFn = `(() => {
 const j=document.querySelector('[data-mascot-journey]'), how=document.querySelector('#how-it-works'), rtHost=document.querySelector('[data-mascot-journey-runtime]'), rt=rtHost.firstElementChild, st=document.querySelector('[data-mascot-journey-stage]'), sel=document.querySelector('[data-how-scenarios]'), guide=document.querySelector('[data-how-guide]');
 const sr=st.getBoundingClientRect(), ser=sel.getBoundingClientRect(), gr=guide.getBoundingClientRect();
 const activeStep=how.querySelectorAll('[role=tabpanel]')[+how.dataset.howScenario]?.querySelectorAll('.how-step')[+how.dataset.howStep];
 const asr=activeStep?.getBoundingClientRect();
 return {t:Math.round(performance.now()),y:Math.round(scrollY),anchor:j.dataset.mascotJourneyState,phase:j.dataset.mascotJourneyPhase,zone:j.dataset.mascotJourneyZone,gd:+j.dataset.mascotJourneyGuideDeparture,gq:+j.dataset.mascotJourneyGuideQ,hop:j.dataset.mascotJourneyGuideHop,hops:+j.dataset.mascotJourneyGuideHops,settles:+j.dataset.mascotJourneyGuideSettles,blinks:+j.dataset.mascotJourneyGuideBlinks,expr:j.dataset.mascotJourneyExpression,att:j.dataset.mascotJourneyAttention,tilt:rtHost.style.transform,react:j.dataset.mascotJourneyGuideReaction,reactSeq:j.dataset.mascotJourneyGuideReactionSeq,proud:j.dataset.mascotJourneyGuideProud,pointer:j.dataset.mascotJourneyGuidePointer,vis:j.dataset.mascotJourneyVisible,clipSide:j.dataset.mascotJourneyClipSide,clipB:+j.dataset.mascotJourneyClipBottom,route:how.dataset.howJourneyPhase,howState:how.dataset.howState,howScenario:+how.dataset.howScenario,howStep:+how.dataset.howStep,howSeq:+how.dataset.howSequence,howCompleted:how.dataset.howCompleted,howPlaying:how.dataset.howPlaying,howIntent:how.dataset.howIntent,howSusp:how.dataset.howSuspended,howUserPaused:how.dataset.howUserPaused,howActiveVisible:how.dataset.howActiveStepVisible,autoplay:how.dataset.howAutoplay,progress:+document.querySelectorAll('#how-it-works [role=tab]')[+how.dataset.howScenario]?.style.getPropertyValue('--how-progress')||0,guideState:guide.dataset.howGuideState,rtSusp:rt?.dataset.suspended,rtMode:rt?.dataset.mode,rtPaused:rt?.dataset.paused,rtBuf:rt?.dataset.buffer,rootW:rt?+parseFloat(rt.style.width).toFixed(3):0,stageW:+parseFloat(st.style.width||'0').toFixed(3),stageRect:{l:+sr.left.toFixed(3),t:+sr.top.toFixed(3),r:+sr.right.toFixed(3),b:+sr.bottom.toFixed(3),w:+sr.width.toFixed(3),h:+sr.height.toFixed(3)},anchorRect:{l:+gr.left.toFixed(3),t:+gr.top.toFixed(3),r:+gr.right.toFixed(3),b:+gr.bottom.toFixed(3),w:+gr.width.toFixed(3),h:+gr.height.toFixed(3)},selTop:+ser.top.toFixed(3),selRight:+ser.right.toFixed(3),ground:+(sr.top+sr.height*0.8413833024209005).toFixed(3),activeStepTop:asr?+asr.top.toFixed(3):null,activeStepBottom:asr?+asr.bottom.toFixed(3):null,canvases:document.querySelectorAll('.lunes-runtime__canvas').length,scrollW:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,maxScroll:document.documentElement.scrollHeight-innerHeight,dist:window.__dist.length,distAll:window.__dist.slice(),reqs:window.__req.slice()};
})()`;
let page;
try {
  await launchChrome(['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2']);
  page = await newPage(); await page.enableDomains(); await page.setViewport(1440, 900);
  const errs = []; page.on('Runtime.exceptionThrown', e => errs.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || ''))); page.on('Log.entryAdded', e => { if (e.entry.level === 'error') errs.push(e.entry.text); });
  page.on('Network.requestWillBeSent', e => { const u=e.request.url; if (/\.(glb|json|png)(\?|$)/.test(u) || /runtime\.[^/]+\.js/.test(u)) page.__reqs = (page.__reqs||[]).concat(u.replace('http://127.0.0.1:4173','')); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: inject });
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 35000, 'live');
  await page.evaluate(`window.__rtRef = document.querySelector('[data-mascot-journey-runtime]').firstElementChild; window.__canvasRef = document.querySelector('.lunes-runtime__canvas')`);
  const initial = await page.evaluate(snapFn);
  const initialReqs = await page.evaluate(`(() => performance.getEntriesByType('resource').map(e=>e.name).filter(u=>/\\.(glb|json|png)(\\?|$)/.test(u)||/runtime\\.[^/]+\\.js/.test(u)).map(u=>u.replace(location.origin,'')))()`);
  const geom = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const f=q('[data-lens-showcase]').getBoundingClientRect(), s=q('[data-how-scenarios]').getBoundingClientRect(); return {frameTop:f.top+scrollY,selectorTop:s.top+scrollY,vh:innerHeight,maxScroll:document.documentElement.scrollHeight-innerHeight}; })()`);
  const depWin=Math.max(150,geom.vh*.28), depStart=geom.frameTop-geom.vh*.42, depEnd=depStart+depWin;
  const revStart=Math.max(geom.selectorTop-geom.vh*.92,depEnd+24), revSpan=Math.max(1,Math.min(geom.vh*.38,geom.maxScroll-revStart)), revEnd=revStart+revSpan;
  out.geom={...geom,depWin,depStart,depEnd,revStart,revSpan,revEnd};
  const scrollTo = async (y, wait=200) => { await page.evaluate(`window.scrollTo(0, ${y})`); await sleep(wait); return page.evaluate(snapFn); };
  // Rapid forward/reverse/skip scroll passes
  const rapidTrace=[];
  for (const y of [5000,0,3000,0,6500,5000,6500,5200,revEnd+3,depEnd+10,revEnd+3]) { rapidTrace.push(await scrollTo(y, 60)); }
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle'`, 30000, 'rapid idle');
  await sleep(1200);
  const rapid = await page.evaluate(snapFn);
  check('rapid_scroll_single_runtime_no_errors', rapid.canvases===1 && (await page.evaluate(`window.__canvasRef === document.querySelector('.lunes-runtime__canvas')`)) && errs.length===0 && rapid.hops>=1 && rapid.settles<=rapid.hops && rapid.phase==='guide-idle' && (rapid.hop==='settled'||rapid.hop==='suppressed') && rapid.blinks===rapid.settles && rapid.scrollW===1440, { canvases:rapid.canvases, hops:rapid.hops, settles:rapid.settles, blinks:rapid.blinks, phase:rapid.phase, hop:rapid.hop, scrollW:rapid.scrollW, errs:errs.slice(0,3) });
  check('rapid_scroll_no_asset_duplicates', initialReqs.filter(u=>/\.glb$/.test(u)).length===1 && initialReqs.filter(u=>/lunes-rig-v1\.json$/.test(u)).length===1 && initialReqs.filter(u=>/lunes-clips-v1\.json$/.test(u)).length===1 && initialReqs.filter(u=>/runtime\.[^/]+\.js$/.test(u)).length===1, { initialReqs });
  // Cross-breakpoint resize after arrival
  await page.evaluate(`window.scrollTo(0, ${revEnd+3})`); await sleep(200);
  const beforeResize = await page.evaluate(snapFn);
  await page.setViewport(1000, 900);
  await sleep(700);
  const resized = await page.evaluate(snapFn);
  check('resize_breakpoint_recomputes_single_runtime', resized.canvases===1 && resized.scrollW===1000 && resized.phase!=='guide-arrival' && resized.guideState==='live', { before:{phase:beforeResize.phase,w:beforeResize.stageW}, after:{phase:resized.phase,w:resized.stageW,buf:resized.rtBuf,scrollW:resized.scrollW,guideState:resized.guideState,canvases:resized.canvases} });
  await page.setViewport(640, 900); await sleep(650);
  const mobileWidth = await page.evaluate(snapFn);
  check('breakpoint_640_guide_72_live_102', mobileWidth.vw===640 && mobileWidth.canvases===1 && Math.abs(mobileWidth.anchorRect.w-72)<0.05 && (mobileWidth.phase==='guide-hidden' || (Math.abs(mobileWidth.rootW-102.8)<0.06 && Math.abs(mobileWidth.stageW-102.8)<0.06)), { vw:mobileWidth.vw, anchorW:mobileWidth.anchorRect.w, rootW:mobileWidth.rootW, stageW:mobileWidth.stageW, phase:mobileWidth.phase, canvases:mobileWidth.canvases });
  await page.setViewport(641, 900); await sleep(650);
  const tabletWidth = await page.evaluate(snapFn);
  check('breakpoint_641_guide_96_live_137', tabletWidth.vw===641 && tabletWidth.canvases===1 && Math.abs(tabletWidth.anchorRect.w-96)<0.05 && (tabletWidth.phase==='guide-hidden' || (Math.abs(tabletWidth.rootW-137.066)<0.06 && Math.abs(tabletWidth.stageW-137.066)<0.06)), { vw:tabletWidth.vw, anchorW:tabletWidth.anchorRect.w, rootW:tabletWidth.rootW, stageW:tabletWidth.stageW, phase:tabletWidth.phase });
  await page.setViewport(1440, 900); await sleep(600);
  // Theme change while guide
  const lightTheme = await page.evaluate(snapFn);
  await page.evaluate(`document.documentElement.dataset.theme='dark'`); await sleep(250);
  const darkTheme = await page.evaluate(snapFn);
  const darkColors = await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); return {canvas:getComputedStyle(s).backgroundColor, demo:getComputedStyle(s.querySelector('.how-demo')).backgroundImage, rootTheme:document.querySelector('.lunes-runtime')?.dataset.theme, theme:document.documentElement.dataset.theme}; })()`);
  check('theme_change_keeps_runtime_and_guide', darkTheme.canvases===1 && darkColors.theme==='dark' && darkColors.rootTheme==='dark' && Math.abs(darkTheme.stageRect.w-lightTheme.stageRect.w)<0.1 && darkTheme.hops===lightTheme.hops, { darkColors, lightW:lightTheme.stageRect.w, darkW:darkTheme.stageRect.w, hops:darkTheme.hops });
  await page.evaluate(`document.documentElement.dataset.theme='light'`); await sleep(200);
  // Guide is still settled at 1440? if scroll moved due to layout, navigate back to full reveal
  await page.evaluate(`window.scrollTo(0, ${revEnd+3})`); await sleep(300);
  // Shared pause during a fresh guide arrival flight: genuinely leave the guide
  // corridor below the departure threshold so the next reveal re-arms once.
  await scrollTo(depStart - 30, 250);
  await page.evaluate(`window.scrollTo(0, ${revEnd+3})`);
  const flightWait = await page.evaluate(`(async () => {
    const j=document.querySelector('[data-mascot-journey]'); const t0=performance.now();
    while (performance.now()-t0 < 10000) {
      const phase=j.dataset.mascotJourneyPhase, hop=j.dataset.mascotJourneyGuideHop;
      if (phase==='guide-arrival' && (hop==='hopstart'||hop==='takeoff'||hop==='apex')) return {phase,hop,t:Math.round(performance.now()-t0)};
      if (phase==='guide-idle' && hop==='settled') return {phase,hop,t:Math.round(performance.now()-t0)};
      await new Promise(r=>setTimeout(r,25));
    }
    return {phase:j.dataset.mascotJourneyPhase,hop:j.dataset.mascotJourneyGuideHop,timeout:true};
  })()`);
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await sleep(200);
  const pausedFlight = await page.evaluate(snapFn);
  const pausedPaused = await page.evaluate(`document.documentElement.dataset.motionPaused`);
  await sleep(700);
  const pausedFlightLater = await page.evaluate(snapFn);
  check('shared_pause_freezes_arrival_flight', flightWait.phase==='guide-arrival' && flightWait.hop!=='settled' && (pausedPaused==='true') && pausedFlight.rtPaused==='true' && pausedFlight.howState==='suspended' && pausedFlightLater.hop===pausedFlight.hop && pausedFlightLater.settles===pausedFlight.settles && pausedFlightLater.hops===pausedFlight.hops, { flightWait, pausedPaused, hopA:pausedFlight.hop, hopB:pausedFlightLater.hop, settlesA:pausedFlight.settles, settlesB:pausedFlightLater.settles, hopsA:pausedFlight.hops, hopsB:pausedFlightLater.hops, howState:pausedFlight.howState, rtPaused:pausedFlight.rtPaused });
  await page.evaluate(`document.querySelector('[data-hero-motion-toggle]').click()`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'flight resume');
  const resumedFlight = await page.evaluate(snapFn);
  check('shared_pause_resume_finishes_one_arrival', resumedFlight.settles===pausedFlight.settles+1 && resumedFlight.hops===pausedFlight.hops && resumedFlight.blinks===pausedFlight.blinks+1 && resumedFlight.phase==='guide-idle' && resumedFlight.hop==='settled' && resumedFlight.canvases===1, { before:{hops:pausedFlight.hops,settles:pausedFlight.settles,blinks:pausedFlight.blinks}, after:{hops:resumedFlight.hops,settles:resumedFlight.settles,blinks:resumedFlight.blinks,phase:resumedFlight.phase,hop:resumedFlight.hop,canvases:resumedFlight.canvases} });
  // Context loss/restore while guide is idle
  const beforeContext = await page.evaluate(snapFn);
  await page.evaluate(`document.querySelector('.lunes-runtime__canvas').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))`);
  await sleep(500);
  const lost = await page.evaluate(snapFn);
  const fallbackInfo = await page.evaluate(`(() => { const img=document.querySelector('.lunes-runtime__fallback'); return {hidden:img?.hidden, src:img?.getAttribute('src'), mode:document.querySelector('.lunes-runtime')?.dataset.mode, context:document.querySelector('.lunes-runtime')?.dataset.context, guideStatic:getComputedStyle(document.querySelector('.how-guide-static')).display}; })()`);
  // Walkthrough remains functional while runtime fallback
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[2].click()`); await sleep(250);
  const fallbackSelect = await page.evaluate(snapFn);
  await page.evaluate(`document.querySelector('.lunes-runtime__canvas').dispatchEvent(new Event('webglcontextrestored'))`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyState==='live'`, 30000, 'context restore live');
  await sleep(300);
  const restored = await page.evaluate(snapFn);
  check('context_loss_fallback_and_restore_same_canvas', lost.anchor==='runtime-fallback' && fallbackInfo.hidden===false && fallbackInfo.mode==='fallback' && fallbackInfo.context==='lost' && fallbackInfo.guideStatic==='none' && fallbackSelect.howScenario===2 && fallbackSelect.howStep===0 && fallbackSelect.howState!=='static' && restored.anchor==='live' && restored.canvases===1 && restored.hops===beforeContext.hops && restored.settles===beforeContext.settles && restored.hop==='suppressed' && (await page.evaluate(`document.querySelector('.lunes-runtime__canvas')===window.__canvasRef`)), { lost:{phase:lost.phase,anchor:lost.anchor,guideState:lost.guideState,canvases:lost.canvases}, fallbackInfo, fallbackSelect:{scenario:fallbackSelect.howScenario,step:fallbackSelect.howStep,state:fallbackSelect.howState}, restored:{phase:restored.phase,anchor:restored.anchor,canvases:restored.canvases,hops:restored.hops,settles:restored.settles,hop:restored.hop,guideState:restored.guideState}, beforeHops:beforeContext.hops });
  // Dispose and remount through exported integration hook
  const moduleInfo = await page.evaluate(`(async () => { const u=performance.getEntriesByType('resource').map(e=>e.name).find(n=>/hero-motion\\.[^/]+\\.js/.test(n)); if(!u) return {error:'no module url'}; const m=await import(u); return {url:u,keys:Object.keys(m),types:Object.fromEntries(Object.entries(m).map(([k,v])=>[k,typeof v]))}; })()`);
  let disposed=null, remounted=null;
  if (moduleInfo.keys) {
    disposed = await page.evaluate(`(async () => { const u=performance.getEntriesByType('resource').map(e=>e.name).find(n=>/hero-motion\\.[^/]+\\.js/.test(n)); const m=await import(u); const active=m.t(); if(active&&typeof active.dispose==='function') active.dispose(); await new Promise(r=>setTimeout(r,300)); return {state:document.querySelector('[data-mascot-journey]').dataset.mascotJourneyState, canvases:document.querySelectorAll('.lunes-runtime__canvas').length, runtimeChildren:document.querySelector('[data-mascot-journey-runtime]').childElementCount}; })()`);
    await page.evaluate(`window.scrollTo(0, 0)`); await sleep(250);
    const remountStart = await page.evaluate(`(async () => { const u=performance.getEntriesByType('resource').map(e=>e.name).find(n=>/hero-motion\\.[^/]+\\.js/.test(n)); const m=await import(u); const fn=m.n; if(typeof fn==='function') fn(); return {called:true}; })()`);
    await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 35000, 'remount live');
    await page.evaluate(`window.scrollTo(0, ${revEnd+3})`);
    await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'remount guide settle');
    remounted = await page.evaluate(snapFn);
    remounted.remountStart = remountStart;
  }
  check('dispose_remount_idempotent_single_canvas', moduleInfo.keys && disposed.state==='static' && disposed.canvases===0 && disposed.runtimeChildren===0 && remounted.canvases===1 && remounted.hops===1 && remounted.phase==='guide-idle' && remounted.scrollW===1440 && remounted.anchor==='live', { moduleInfo, disposed, remounted: remounted&&{canvases:remounted.canvases,hops:remounted.hops,phase:remounted.phase,scrollW:remounted.scrollW} });
  check('no_page_errors', errs.length===0, errs.slice(0,8));
  out.desktop = { initial, initialReqs, geom:out.geom, rapidTrace, rapid, beforeResize, resized, mobileWidth, tabletWidth, lightTheme, darkTheme, darkColors, flightWait, pausedFlight, pausedFlightLater, resumedFlight, beforeContext, lost, fallbackInfo, fallbackSelect, restored, moduleInfo, disposed, remounted, errs };
  await page.close(); page=null;
} catch(e) {
  out.fatal = String(e && e.stack || e); console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  writeFileSync('/tmp/opencode/cp06-lifecycle-results.json', JSON.stringify(out,null,2));
  const failed=Object.entries(out.checks).filter(([,v])=>!v.pass).map(([k])=>k);
  console.log('SUMMARY',Object.keys(out.checks).length,'checks, failed:',failed,'fatal:',out.fatal||'none');
}
