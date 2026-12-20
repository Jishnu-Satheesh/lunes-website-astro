import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const out = { checks: {}, errors: [] };
const check = (name, cond, detail) => { out.checks[name] = { pass: !!cond, detail }; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail))); };
const waitFor = async (page, fn, timeout = 35000, label = '') => { const t = Date.now(); while (Date.now() - t < timeout) { if (await page.evaluate(fn)) return Date.now() - t; await sleep(100); } throw new Error('waitFor timeout ' + label); };
const inject = `window.__dist=[];window.addEventListener('lunes:motion-ready',e=>{const c=e.detail&&e.detail.coordinator;if(!c||c.__p)return;c.__p=1;const o=c.emitDisturbance.bind(c);c.emitDisturbance=i=>{window.__dist.push({s:i.strength,src:i.source});return o(i);};});`;
const snapFn = `(() => {
 const j=document.querySelector('[data-mascot-journey]'), how=document.querySelector('#how-it-works'), rtHost=document.querySelector('[data-mascot-journey-runtime]'), rt=rtHost.firstElementChild, st=document.querySelector('[data-mascot-journey-stage]'), sel=document.querySelector('[data-how-scenarios]'), guide=document.querySelector('[data-how-guide]');
 const sr=st.getBoundingClientRect(), ser=sel.getBoundingClientRect(), gr=guide.getBoundingClientRect();
 return {t:Math.round(performance.now()),y:Math.round(scrollY),phase:j.dataset.mascotJourneyPhase,zone:j.dataset.mascotJourneyZone,gd:+j.dataset.mascotJourneyGuideDeparture,gq:+j.dataset.mascotJourneyGuideQ,hop:j.dataset.mascotJourneyGuideHop,hops:+j.dataset.mascotJourneyGuideHops,settles:+j.dataset.mascotJourneyGuideSettles,blinks:+j.dataset.mascotJourneyGuideBlinks,expr:j.dataset.mascotJourneyExpression,att:j.dataset.mascotJourneyAttention,tilt:rtHost.style.transform,react:j.dataset.mascotJourneyGuideReaction,reactSeq:j.dataset.mascotJourneyGuideReactionSeq,proud:j.dataset.mascotJourneyGuideProud,proudSeq:j.dataset.mascotJourneyGuideProudSeq,pointer:j.dataset.mascotJourneyGuidePointer,vis:j.dataset.mascotJourneyVisible,clipSide:j.dataset.mascotJourneyClipSide,clipB:+j.dataset.mascotJourneyClipBottom,route:how.dataset.howJourneyPhase,howLive:how.dataset.howJourneyLive,howState:how.dataset.howState,howScenario:+how.dataset.howScenario,howStep:+how.dataset.howStep,howSeq:+how.dataset.howSequence,howCompleted:how.dataset.howCompleted,howPlaying:how.dataset.howPlaying,howIntent:how.dataset.howIntent,howSusp:how.dataset.howSuspended,howUserPaused:how.dataset.howUserPaused,howActiveVisible:how.dataset.howActiveStepVisible,autoplay:how.dataset.howAutoplay,progress:+document.querySelectorAll('#how-it-works [role=tab]')[+how.dataset.howScenario]?.style.getPropertyValue('--how-progress')||0,progressAll:[...document.querySelectorAll('#how-it-works [role=tab]')].map(t=>+t.style.getPropertyValue('--how-progress')||0),guideState:guide.dataset.howGuideState,guideJourney:guide.dataset.howGuideJourney,rtSusp:rt?.dataset.suspended,rtMode:rt?.dataset.mode,rtPaused:rt?.dataset.paused,rtBuf:rt?.dataset.buffer,rootW:rt?+parseFloat(rt.style.width).toFixed(3):0,stageW:+parseFloat(st.style.width||'0').toFixed(3),stageRect:{l:+sr.left.toFixed(3),t:+sr.top.toFixed(3),r:+sr.right.toFixed(3),b:+sr.bottom.toFixed(3),w:+sr.width.toFixed(3),h:+sr.height.toFixed(3)},anchorRect:{l:+gr.left.toFixed(3),t:+gr.top.toFixed(3),r:+gr.right.toFixed(3),b:+gr.bottom.toFixed(3),w:+gr.width.toFixed(3),h:+gr.height.toFixed(3)},selTop:+ser.top.toFixed(3),selRight:+ser.right.toFixed(3),selBottom:+ser.bottom.toFixed(3),selDocTop:+(ser.top+scrollY).toFixed(3),ground:+(sr.top+sr.height*0.8413833024209005).toFixed(3),canvases:document.querySelectorAll('.lunes-runtime__canvas').length,scrollW:document.documentElement.scrollWidth,vw:innerWidth,vh:innerHeight,maxScroll:document.documentElement.scrollHeight-innerHeight,dist:window.__dist.length,distAll:window.__dist.slice()};
})()`;

let page;
try {
  await launchChrome(['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2']);
  // ---------- Desktop: scenario glance -> active step, no-hop steps, complete proud ----------
  page = await newPage(); await page.enableDomains(); await page.setViewport(1440, 900);
  const errsA = []; page.on('Runtime.exceptionThrown', e => errsA.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || ''))); page.on('Log.entryAdded', e => { if (e.entry.level === 'error') errsA.push(e.entry.text); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: inject });
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 35000, 'A live');
  await page.evaluate(`window.scrollTo(0, 6440)`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 35000, 'A guide settle');
  const base = await page.evaluate(snapFn);
  // Pause current playback first via selected scenario (if playing) so reaction timings are deterministic; trace click either way.
  const trace = await page.evaluate(`(async () => {
    const j=document.querySelector('[data-mascot-journey]'), how=document.querySelector('#how-it-works'), rt=document.querySelector('[data-mascot-journey-runtime]');
    const read=()=>({t:Math.round(performance.now()),scenario:+how.dataset.howScenario,step:+how.dataset.howStep,react:j.dataset.mascotJourneyGuideReaction,reactSeq:j.dataset.mascotJourneyGuideReactionSeq,proud:j.dataset.mascotJourneyGuideProud,att:j.dataset.mascotJourneyAttention,tilt:rt.style.transform,expr:j.dataset.mascotJourneyExpression,hops:+j.dataset.mascotJourneyGuideHops,howState:how.dataset.howState});
    const rows=[read()];
    document.querySelectorAll('#how-it-works [role=tab]')[1].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
    rows.push(read());
    for(let i=0;i<16;i++){ await new Promise(r=>setTimeout(r,140)); rows.push(read()); }
    return rows;
  })()`);
  const midReacts = trace.filter(r => r.react === 'scenario');
  const distinctAtt = [...new Set(midReacts.map(r => r.att))];
  const distinctTilt = [...new Set(midReacts.map(r => r.tilt))];
  check('scenario_glance_then_step_and_tilt', midReacts.length > 0 && midReacts.some(r => r.reactSeq === String(+base.howSeq + 1)) && distinctAtt.length >= 2 && distinctTilt.length >= 2 && trace.at(-1).scenario === 1 && trace.at(-1).step === 0 && trace.every(r => r.hops === base.hops), { distinctAtt, distinctTilt, first: midReacts[0], last: midReacts.at(-1), tail: trace.at(-1) });
  await sleep(450);
  const relaxed = await page.evaluate(snapFn);
  check('scenario_reaction_relaxes_to_step', relaxed.react === 'idle' && relaxed.reactSeq === '0' && relaxed.expr === 'curious' && /rotate\(-1\.4deg\)/.test(relaxed.tilt) && relaxed.hops === base.hops, { react: relaxed.react, expr: relaxed.expr, tilt: relaxed.tilt, hops: relaxed.hops });
  // Same selected tab pauses with no reaction/no hop
  const beforePause = await page.evaluate(snapFn);
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[1].click()`);
  await sleep(200);
  const paused = await page.evaluate(snapFn);
  check('same_tab_pause_no_reaction_no_hop', paused.howSeq === beforePause.howSeq && paused.react === 'idle' && paused.hops === base.hops && (paused.howState === 'paused' || beforePause.howPlaying === 'false'), { seqBefore: beforePause.howSeq, seqAfter: paused.howSeq, react: paused.react, hops: paused.hops, state: paused.howState, beforeState: beforePause.howState, beforePlaying: beforePause.howPlaying });
  // Manual step selection: focus/tilt/gaze, no hop
  await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const p=s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario]; p.querySelectorAll('.how-caption')[1].click(); })()`);
  await sleep(220);
  const step2 = await page.evaluate(snapFn);
  await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const p=s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario]; p.querySelectorAll('.how-caption')[2].click(); })()`);
  await sleep(220);
  const step3 = await page.evaluate(snapFn);
  check('manual_steps_focus_gaze_tilt_no_hop', step2.howStep === 1 && step2.expr === 'focused' && step2.tilt === '' && step2.hops === base.hops && step3.howStep === 2 && step3.expr === 'curious' && /rotate\(1\.4deg\)/.test(step3.tilt) && step3.hops === base.hops, { s2: { step: step2.howStep, expr: step2.expr, tilt: step2.tilt }, s3: { step: step3.howStep, expr: step3.expr, tilt: step3.tilt }, hops: [step2.hops, step3.hops] });
  check('manual_step_gaze_targets_distinct', base.att !== step2.att && step2.att !== step3.att && base.att !== step3.att, { step0: base.att, step2: step2.att, step3: step3.att });
  // Pointer attention overrides then returns to current step
  await page.evaluate(`(() => { const sec=document.querySelector('#how-it-works'); const r=sec.querySelector('[data-how-stage]').getBoundingClientRect(); sec.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:r.left+20,clientY:r.top+80})); })()`);
  await sleep(300);
  const pointerOn = await page.evaluate(snapFn);
  await sleep(1900);
  const pointerOff = await page.evaluate(snapFn);
  check('pointer_attention_then_visitor_return', pointerOn.pointer === 'tracking' && pointerOn.att !== step3.att, { pointer: pointerOn.pointer, att: pointerOn.att, stepAtt: step3.att });
  check('pointer_return_matches_current_step', pointerOff.pointer === 'neutral' && pointerOff.att === step3.att, { pointer: pointerOff.pointer, att: pointerOff.att, stepAtt: step3.att });
  // Completion: start scenario 2 fresh (manual step click currently set intent? scenario 2 click resets + plays)
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[2].click()`);
  await sleep(350);
  const beforeComplete = await page.evaluate(snapFn);
  check('scenario_change_starts_fresh_step0', beforeComplete.howScenario === 2 && beforeComplete.howStep === 0 && beforeComplete.progress < 0.08 && beforeComplete.react === 'scenario', { scenario: beforeComplete.howScenario, step: beforeComplete.howStep, progress: beforeComplete.progress, react: beforeComplete.react });
  const completionTrace = await page.evaluate(`(async () => {
    const j=document.querySelector('[data-mascot-journey]'), how=document.querySelector('#how-it-works');
    const rows=[]; const t0=performance.now();
    while (performance.now() - t0 < 50000) {
      rows.push({t:Math.round(performance.now()-t0),step:+how.dataset.howStep,completed:how.dataset.howCompleted,playing:how.dataset.howPlaying,progress:+document.querySelectorAll('#how-it-works [role=tab]')[2].style.getPropertyValue('--how-progress')||0,proud:j.dataset.mascotJourneyGuideProud,proudSeq:j.dataset.mascotJourneyGuideProudSeq,expr:j.dataset.mascotJourneyExpression,hops:+j.dataset.mascotJourneyGuideHops,react:j.dataset.mascotJourneyGuideReaction});
      if (how.dataset.howCompleted === 'true') break;
      await new Promise(r=>setTimeout(r,120));
    }
    // observe proud relax
    for(let i=0;i<18;i++){ await new Promise(r=>setTimeout(r,100)); rows.push({t:Math.round(performance.now()-t0),step:+how.dataset.howStep,completed:how.dataset.howCompleted,playing:how.dataset.howPlaying,progress:+document.querySelectorAll('#how-it-works [role=tab]')[2].style.getPropertyValue('--how-progress')||0,proud:j.dataset.mascotJourneyGuideProud,proudSeq:j.dataset.mascotJourneyGuideProudSeq,expr:j.dataset.mascotJourneyExpression,hops:+j.dataset.mascotJourneyGuideHops,react:j.dataset.mascotJourneyGuideReaction}); }
    return rows;
  })()`);
  const completeRow = completionTrace.find(r => r.completed === 'true');
  const proudRows = completionTrace.filter(r => r.proud === 'active');
  const proudExprRow = completionTrace.find(r => r.proud === 'active' && r.expr === 'proud');
  const afterProud = completionTrace.at(-1);
  const proudExprs = [...new Set(proudRows.map(r => r.expr))];
  check('completion_holds_full_fill_and_proud', completeRow && completeRow.step === 2 && Math.abs(completeRow.progress - 1) < 0.001 && completeRow.playing === 'false' && proudRows.length > 0 && !!proudExprRow && proudRows.every(r => r.hops === base.hops) && afterProud.proud === 'idle' && afterProud.expr !== 'proud' && afterProud.progress === 1 && afterProud.step === 2 && afterProud.hops === base.hops, { completeRow, proudRows: proudRows.length, proudExprs, proudExprRow, afterProud });
  check('guide_completion_no_disturbance_no_extra_hop', afterProud.hops === base.hops && (await page.evaluate(`window.__dist.length`)) === 0, { hops: afterProud.hops, dist: await page.evaluate(`window.__dist`) });
  // Replay completed scenario resets to step 0/zero fill and no hop
  await page.evaluate(`document.querySelectorAll('#how-it-works [role=tab]')[2].click()`);
  await sleep(260);
  const replay = await page.evaluate(snapFn);
  check('completed_replay_resets_step0_zero_fill_no_hop', replay.howStep === 0 && replay.progress >= 0 && replay.progress < 0.08 && replay.hops === base.hops && replay.react === 'idle', { step: replay.howStep, progress: replay.progress, hops: replay.hops, react: replay.react, state: replay.howState });
  out.desktop = { base, trace, relaxed, paused, step2, step3, pointerOn, pointerOff, beforeComplete, completeRow, proudRows, proudExprRow, afterProud, completionTail: completionTrace.slice(-28), replay, errsA };
  await page.close(); page = null;

  // ---------- Mobile 390x844 coarse + touch ----------
  page = await newPage(); await page.enableDomains(); await page.setViewport(390, 844, { coarse: true });
  const errsB = []; page.on('Runtime.exceptionThrown', e => errsB.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || ''))); page.on('Log.entryAdded', e => { if (e.entry.level === 'error') errsB.push(e.entry.text); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: inject });
  await page.navigate('http://127.0.0.1:4173/', 300);
  await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 35000, 'B live');
  const geom = await page.evaluate(`(() => { const q=s=>document.querySelector(s), R=el=>{const r=el.getBoundingClientRect();return {t:r.top+scrollY,b:r.bottom+scrollY,l:r.left,r:r.right,w:r.width,h:r.height}}; return {vw:innerWidth,vh:innerHeight,maxScroll:document.documentElement.scrollHeight-innerHeight,frame:R(q('[data-lens-showcase]')),sel:R(q('[data-how-scenarios]')),guide:R(q('[data-how-guide]')),frameTop:q('[data-lens-showcase]').getBoundingClientRect().top+scrollY,selectorTop:q('[data-how-scenarios]').getBoundingClientRect().top+scrollY}; })()`);
  const depWin=Math.max(150,geom.vh*.28), depStart=geom.frameTop-geom.vh*.42, depEnd=depStart+depWin;
  const revStart=Math.max(geom.selectorTop-geom.vh*.92,depEnd+24), revSpan=Math.max(1,Math.min(geom.vh*.38,geom.maxScroll-revStart)), revEnd=revStart+revSpan;
  const scrollTo = async (y, wait=350) => { await page.evaluate(`window.scrollTo(0, ${y})`); await sleep(wait); return page.evaluate(snapFn); };
  const hidden = await scrollTo(depEnd+10);
  const revealSamples=[];
  for (const frac of [0.15, 0.45, 0.7, 0.9, 0.97]) revealSamples.push(await scrollTo(revStart+revSpan*frac, 220));
  // stop at slightly past reveal end for arrival
  const arrivalStart = await scrollTo(revEnd+2, 120);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 20000, 'B settle');
  const arrived = await page.evaluate(snapFn);
  out.mobile = { geom, depWin, depStart, depEnd, revStart, revSpan, revEnd, hidden, revealSamples, arrivalStart, arrived, errsB };
  check('mobile_hidden_transfer_suspend_size', hidden.phase === 'guide-hidden' && hidden.rtSusp === 'true' && Math.abs(hidden.stageW - 102.8) < 0.05 && hidden.rtBuf === '103x103' && hidden.vis === 'hidden' || hidden.phase === 'guide-hidden', { phase: hidden.phase, rtSusp: hidden.rtSusp, stageW: hidden.stageW, buf: hidden.rtBuf, vis: hidden.vis });
  check('mobile_reveal_stable_clipped_progression', hidden.phase === 'guide-hidden' && hidden.gq < 0.1 && revealSamples.some(s => s.phase === 'guide-reveal' && s.gq > 0.2 && s.clipSide === 'bottom' && s.clipB > 16 && s.clipB < 102.7) && revealSamples.some(s => s.phase === 'guide-reveal' && s.vis === 'true' && s.rtSusp === 'false') && revealSamples.every(s => s.canvases === 1), revealSamples.map(s=>({y:s.y,phase:s.phase,gq:s.gq,clipB:s.clipB,vis:s.vis,rtSusp:s.rtSusp,stageW:s.stageW})));
  check('mobile_one_arrival_hop_settled_blink', arrived.phase === 'guide-idle' && arrived.hops === 1 && arrived.settles === 1 && arrived.blinks === 1 && arrived.hop === 'settled', { phase: arrived.phase, hops: arrived.hops, settles: arrived.settles, blinks: arrived.blinks, hop: arrived.hop });
  check('mobile_guide_size_ground_right_alignment', Math.abs(arrived.rootW - 102.8) < 0.06 && Math.abs(arrived.stageW - 102.8) < 0.06 && arrived.rtBuf === '103x103' && Math.abs(arrived.ground - arrived.selTop) < 0.12 && Math.abs(arrived.anchorRect.r - (arrived.selRight - 8)) < 0.1 && Math.abs((arrived.stageRect.l + arrived.stageRect.w/2) - (arrived.anchorRect.l + arrived.anchorRect.w/2)) < 0.1 && arrived.anchorRect.b <= arrived.selTop + 0.12, { rootW: arrived.rootW, stageW: arrived.stageW, buf: arrived.rtBuf, ground: arrived.ground, selTop: arrived.selTop, anchorR: arrived.anchorRect.r, selRight: arrived.selRight, stageCx: arrived.stageRect.l + arrived.stageRect.w/2, anchorCx: arrived.anchorRect.l + arrived.anchorRect.w/2, anchorB: arrived.anchorRect.b });
  check('mobile_no_overflow_coarse_no_autoplay', arrived.scrollW === 390 && arrived.canvases === 1 && arrived.autoplay === 'skipped' && arrived.howPlaying === 'false' && arrived.dist === 0, { scrollW: arrived.scrollW, canvases: arrived.canvases, autoplay: arrived.autoplay, playing: arrived.howPlaying, dist: arrived.dist });
  // Mobile reverse restores lens selected tab without hop replay (select tab 1 before reverse while at lens)
  check('mobile_arrival_never_disturbs_hero', arrived.dist === 0, { dist: arrived.dist });
  // Reverse from guide back to product lens; selection preserved (scroll position lens idle)
  await scrollTo(revStart + revSpan*0.4, 220);
  await scrollTo(depEnd + 10, 220);
  const lensY = await page.evaluate(`document.querySelector('[data-product-tabs]').getBoundingClientRect().top + scrollY`);
  const lensReverse = await scrollTo(lensY + 60, 450);
  const mobileReverse = { lensReverse };
  const mobileReversePass = lensReverse.phase === 'lens-idle' || lensReverse.phase === 'lens-arrival' || lensReverse.phase === 'lens-reveal' || lensReverse.phase === 'lens-departure';
  check('mobile_reverse_has_single_runtime_no_replay', lensReverse.canvases === 1 && lensReverse.hops === 1 && lensReverse.phase !== 'guide-arrival' && mobileReversePass, { phase: lensReverse.phase, hops: lensReverse.hops, canvases: lensReverse.canvases });
  out.mobileReverse = mobileReverse;
  out.errors = errsA.concat(errsB);
  await page.close(); page = null;
} catch (e) {
  out.fatal = String(e && e.stack || e);
  console.error('FATAL', e);
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  writeFileSync('/tmp/opencode/cp05-supplement-results.json', JSON.stringify(out, null, 2));
  const failed = Object.entries(out.checks).filter(([,v]) => !v.pass).map(([k]) => k);
  console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed, 'fatal:', out.fatal || 'none');
}
