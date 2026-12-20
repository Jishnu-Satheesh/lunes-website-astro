import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const out = { checks: {}, errors: [] };
const check = (name, cond, detail) => { out.checks[name] = { pass: !!cond, detail }; if (!cond) console.log('FAIL', name, JSON.stringify(detail)); else console.log('PASS', name); };
const waitFor = async (page, fn, timeout = 30000, label = '') => { const t = Date.now(); while (Date.now() - t < timeout) { if (await page.evaluate(fn)) return Date.now() - t; await sleep(100); } throw new Error('waitFor timeout ' + label + ' ' + fn); };

await launchChrome(['--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2']);
const page = await newPage();
await page.enableDomains();
await page.setViewport(1440, 900);
const errs = [];
page.on('Runtime.exceptionThrown', (e) => errs.push(e.exceptionDetails.text + ':' + (e.exceptionDetails.exception?.description || '')));
page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errs.push(e.entry.text); });
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  window.__dist = [];
  window.addEventListener('lunes:motion-ready', (e) => {
    const c = e.detail && e.detail.coordinator;
    if (!c || c.__patched) return;
    c.__patched = true;
    window.__coord = c;
    const orig = c.emitDisturbance.bind(c);
    c.emitDisturbance = (input) => { window.__dist.push({ x: input.x, y: input.y, strength: input.strength, source: input.source }); return orig(input); };
  });
})()` });

const state = (label) => page.evaluate(`(() => {
  const j = document.querySelector('[data-mascot-journey]');
  const how = document.querySelector('#how-it-works');
  const st = document.querySelector('[data-mascot-journey-stage]');
  const rt = document.querySelector('[data-mascot-journey-runtime]');
  const root = rt && rt.firstElementChild;
  const canvases = document.querySelectorAll('.lunes-runtime__canvas').length;
  const sr = st.getBoundingClientRect(); const ar = document.querySelector('[data-how-guide]').getBoundingClientRect(); const sel = document.querySelector('[data-how-scenarios]').getBoundingClientRect();
  const lensTabs = [...document.querySelectorAll('[data-product-tabs] [data-lens-tab]')];
  return {
    scrollY: Math.round(scrollY), phase: j.dataset.mascotJourneyPhase, zone: j.dataset.mascotJourneyZone,
    reveal: j.dataset.mascotJourneyReveal, gd: j.dataset.mascotJourneyGuideDeparture, gq: j.dataset.mascotJourneyGuideQ,
    clipTop: j.dataset.mascotJourneyClipTop, clipBottom: j.dataset.mascotJourneyClipBottom, clipSide: j.dataset.mascotJourneyClipSide,
    hop: j.dataset.mascotJourneyGuideHop, hops: +j.dataset.mascotJourneyGuideHops, settles: +j.dataset.mascotJourneyGuideSettles, blinks: +j.dataset.mascotJourneyGuideBlinks,
    lensHop: j.dataset.mascotJourneyLensHop, lensHops: +j.dataset.mascotJourneyLensHops, lensSettles: +j.dataset.mascotJourneyLensSettles,
    expr: j.dataset.mascotJourneyExpression, att: j.dataset.mascotJourneyAttention, tilt: (rt?.parentElement?.parentElement ? document.querySelector('[data-mascot-journey-runtime]').style.transform : ''),
    react: j.dataset.mascotJourneyGuideReaction, reactSeq: j.dataset.mascotJourneyGuideReactionSeq, proud: j.dataset.mascotJourneyGuideProud, proudSeq: j.dataset.mascotJourneyGuideProudSeq, pointer: j.dataset.mascotJourneyGuidePointer,
    route: how.dataset.howJourneyPhase, howState: how.dataset.howState, howScenario: +how.dataset.howScenario, howStep: +how.dataset.howStep,
    howSeq: +how.dataset.howSequence, autoplay: how.dataset.howAutoplay, howPlaying: how.dataset.howPlaying,
    guideVisible: j.dataset.mascotJourneyVisible, stageVis: st.style.visibility, stageStyleW: parseFloat(st.style.width || '0'),
    stageRect: { top: +sr.top.toFixed(3), left: +sr.left.toFixed(3), bottom: +sr.bottom.toFixed(3), w: +sr.width.toFixed(3), h: +sr.height.toFixed(3) },
    anchorRect: { top: +ar.top.toFixed(3), bottom: +ar.bottom.toFixed(3), left: +ar.left.toFixed(3), right: +ar.right.toFixed(3), w: +ar.width.toFixed(3), h: +ar.height.toFixed(3) },
    selectorTop: +sel.top.toFixed(3), selectorRight: +sel.right.toFixed(3),
    rtSusp: root?.dataset.suspended, rtMode: root?.dataset.mode, rtBuf: root?.dataset.buffer, rootW: root ? +(parseFloat(root.style.width)).toFixed(3) : 0,
    guideState: document.querySelector('[data-how-guide]').dataset.howGuideState,
    lensSelectedDataset: document.querySelector('[data-product-tabs]')?.dataset.lensSelected,
    lensTabsSel: lensTabs.map((b) => b.getAttribute('aria-selected')),
    canvases, rootSame: root === window.__rtRef,
    dist: window.__dist.length,
    docH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth,
  };
})()`).then((s) => ({ ...s, label }));

await page.navigate('http://127.0.0.1:4173/', 500);
await waitFor(page, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 30000, 'live');
await page.evaluate(`window.__rtRef = document.querySelector('[data-mascot-journey-runtime]').firstElementChild`);
const initial = await state('initial');
check('one_runtime_canvas_initial', initial.canvases === 1 && initial.rootSame, { canvases: initial.canvases, rootSame: initial.rootSame, rtBuf: initial.rtBuf });

// Hero landing-only 0.35 disturbance test
await page.evaluate(`document.querySelector('[data-hero-mascot-hop]')?.click()`);
try { await waitFor(page, `window.__dist.length >= 1`, 20000, 'hero dist'); } catch (e) { out.errors.push('hero dist timeout'); }
const distAfterHero = await page.evaluate(`window.__dist.slice()`);
check('hero_landing_disturbance_035', distAfterHero.length >= 1 && distAfterHero[0].strength === 0.35 && distAfterHero[0].source === 'mascot', distAfterHero);
await sleep(300);

// Product Lens selected tab state before guide
await page.evaluate(`window.scrollTo(0, 5050)`);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='lens-idle'`, 10000, 'lens idle');
await page.evaluate(`document.querySelectorAll('[data-product-tabs] [data-lens-tab]')[2].click()`);
await sleep(200);
const lensBefore = await state('lens-before');
check('product_tab_selected_before_guide', lensBefore.lensSelectedDataset === '2' && lensBefore.lensTabsSel.join(',') === 'false,false,true,false', { ds: lensBefore.lensSelectedDataset, sel: lensBefore.lensTabsSel });
const lensHopsBefore = lensBefore.lensHops;

// Compute guide scroll geometry
const geom = await page.evaluate(`(() => {
  const sy = scrollY; const frame = document.querySelector('[data-lens-showcase]').getBoundingClientRect(); const sel = document.querySelector('[data-how-scenarios]').getBoundingClientRect();
  return { frameTop: frame.top + sy, selectorTop: sel.top + sy, vh: innerHeight, maxScroll: document.documentElement.scrollHeight - innerHeight };
})()`);
const depWin = Math.max(150, geom.vh * 0.28);
const depStart = geom.frameTop - geom.vh * 0.42;
const depEnd = depStart + depWin;
const revStart = Math.max(geom.selectorTop - geom.vh * 0.92, depEnd + 24);
const revSpan = Math.max(1, Math.min(geom.vh * 0.38, geom.maxScroll - revStart));
const revEnd = revStart + revSpan;
out.geom = { ...geom, depStart, depEnd, revStart, revSpan, revEnd };

const scrollTo = async (y, wait = 160) => { await page.evaluate(`window.scrollTo(0, ${y})`); await sleep(wait); return state('scroll:' + Math.round(y)); };
const traces = [];
traces.push(await scrollTo(depStart - 30, 250));
traces.push(await scrollTo(depStart + depWin * 0.25));
traces.push(await scrollTo(depStart + depWin * 0.5));
traces.push(await scrollTo(depStart + depWin * 0.75));
traces.push(await scrollTo(depEnd - 4, 220));
traces.push(await scrollTo(depEnd + 10, 220));
traces.push(await scrollTo((depEnd + revStart) / 2, 220));
traces.push(await scrollTo(revStart + revSpan * 0.05, 220));
traces.push(await scrollTo(revStart + revSpan * 0.25, 220));
traces.push(await scrollTo(revStart + revSpan * 0.5, 220));
traces.push(await scrollTo(revStart + revSpan * 0.75, 220));
traces.push(await scrollTo(revStart + revSpan * 0.93, 220));
traces.push(await scrollTo(revEnd + 3, 250));
// wait for guide idle & hop settled after arrival
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'guide settled');
const arrived = await state('arrived');
traces.push(arrived);
out.traces = traces;
check('one_runtime_canvas_arrived', arrived.canvases === 1 && arrived.rootSame && arrived.rootW > 137 && arrived.rtBuf.startsWith('137'), { canvases: arrived.canvases, rootSame: arrived.rootSame, rootW: arrived.rootW, rtBuf: arrived.rtBuf });
check('guide_departure_exists_hidden_transfer', traces.some((t) => t.phase === 'guide-departure') && traces.some((t) => t.phase === 'guide-hidden' && t.stageStyleW < 140 && t.rtBuf.startsWith('137')), traces.map((t) => ({ s: t.scrollY, p: t.phase, w: t.stageStyleW, buf: t.rtBuf, gd: t.gd, gq: t.gq })));
const hiddenTrace = traces.find((t) => t.phase === 'guide-hidden');
check('guide_hidden_offscreen_suspended_and_resized', hiddenTrace && hiddenTrace.stageRect.left < -9000 && hiddenTrace.rtSusp === 'true' && Math.abs(hiddenTrace.stageStyleW - 137.066) < 0.05, { left: hiddenTrace?.stageRect.left, susp: hiddenTrace?.rtSusp, w: hiddenTrace?.stageStyleW });
const depEndTrace = traces.find((t) => t.phase === 'guide-departure' && t.gd > 0.9);
check('guide_departure_frame_edge_clip', depEndTrace && depEndTrace.clipSide === 'bottom' && Math.abs(depEndTrace.clipBottom - 157.047) < 0.1, { gd: depEndTrace?.gd, clip: depEndTrace?.clipBottom });
check('one_arrival_hop_settled_blink', arrived.hops === 1 && arrived.settles === 1 && arrived.blinks === 1 && arrived.hop === 'settled', { hops: arrived.hops, settles: arrived.settles, blinks: arrived.blinks, hop: arrived.hop });
check('guide_never_pulses_hero', (await page.evaluate(`window.__dist.length`)) === distAfterHero.length, await page.evaluate(`window.__dist`));
const ground = arrived.stageRect.top + arrived.stageRect.h * 0.8413833024209005;
check('guide_ground_aligned_to_selector_top', Math.abs(ground - arrived.selectorTop) < 0.12, { ground, selectorTop: arrived.selectorTop, diff: ground - arrived.selectorTop });
const stageCx = arrived.stageRect.left + arrived.stageRect.w / 2;
const anchorCx = arrived.anchorRect.left + arrived.anchorRect.w / 2;
check('guide_right_aligned_anchor', Math.abs(stageCx - anchorCx) < 0.08 && Math.abs(arrived.anchorRect.right - (arrived.selectorRight - 12)) < 0.08, { stageCx, anchorCx, anchorRight: arrived.anchorRect.right, selectorRight: arrived.selectorRight });
check('guide_live_size_96_137', Math.abs(arrived.rootW - 137.066) < 0.06 && Math.abs(arrived.stageStyleW - 137.066) < 0.06 && arrived.rtBuf === '137x137', { rootW: arrived.rootW, sw: arrived.stageStyleW, buf: arrived.rtBuf });
check('no_horizontal_overflow', arrived.scrollW === 1440, { scrollW: arrived.scrollW });

// Manual step reactions/tilt (without hops)
await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const p=s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario]; p.querySelectorAll('.how-caption')[1].click(); })()`);
await sleep(150);
const step2 = await state('manual-step2');
await page.evaluate(`(() => { const s=document.querySelector('#how-it-works'); const p=s.querySelectorAll('[role=tabpanel]')[+s.dataset.howScenario]; p.querySelectorAll('.how-caption')[2].click(); })()`);
await sleep(150);
const step3 = await state('manual-step3');
check('manual_step_focus_tilt_no_hop', step2.howStep === 1 && step2.expr === 'focused' && /rotate\(0deg\)|rotate\(-?0(\.0+)?deg\)/.test(step2.tilt) === false && step2.hops === 1 && step3.howStep === 2 && step3.expr === 'curious' && /rotate\(1\.4deg\)/.test(step3.tilt) && step3.hops === 1, { s2: { step: step2.howStep, expr: step2.expr, tilt: step2.tilt, hops: step2.hops }, s3: { step: step3.howStep, expr: step3.expr, tilt: step3.tilt, hops: step3.hops } });
check('manual_step_gaze_targets_change', step2.att !== arrived.att && step3.att !== step2.att, { step0: arrived.att, step2: step2.att, step3: step3.att });

// Pointer attention
await page.evaluate(`(() => { const sec=document.querySelector('#how-it-works'); const r=sec.querySelector('[data-how-stage]').getBoundingClientRect(); sec.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:r.left+30,clientY:r.top+60})); })()`);
await sleep(180);
const pointerOn = await state('pointer-on');
check('guide_pointer_attention_direct', pointerOn.pointer === 'tracking' && pointerOn.att.includes('scripted:'), { pointer: pointerOn.pointer, att: pointerOn.att });
await sleep(2300);
const pointerOff = await state('pointer-off');
check('guide_pointer_returns_to_step', pointerOff.pointer === 'neutral' && pointerOff.att === step3.att, { pointer: pointerOff.pointer, att: pointerOff.att, expected: step3.att });

// Reverse to Product Lens restores selected tab, no replay
const reverseTrace = [];
for (const frac of [0.75, 0.4, 0.05]) { reverseTrace.push(await scrollTo(revStart + revSpan * frac, 220)); }
reverseTrace.push(await scrollTo(depEnd + 5, 220));
reverseTrace.push(await scrollTo(depEnd - 15, 220));
reverseTrace.push(await scrollTo(depStart + depWin * 0.5, 220));
reverseTrace.push(await scrollTo(depStart - 30, 300));
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='lens-idle'`, 10000, 'lens restored');
const lensRestored = await state('lens-restored');
out.reverseTrace = reverseTrace;
check('reverse_restores_lens_without_hop_replay', lensRestored.phase === 'lens-idle' && lensRestored.lensHops === lensHopsBefore && lensRestored.lensSelectedDataset === '2' && lensRestored.lensTabsSel.join(',') === 'false,false,true,false' && lensRestored.canvases === 1 && lensRestored.rootSame, { phase: lensRestored.phase, lensHopsBefore, lensHopsAfter: lensRestored.lensHops, ds: lensRestored.lensSelectedDataset, sel: lensRestored.lensTabsSel });
check('reverse_no_disturbance', (await page.evaluate(`window.__dist.length`)) === distAfterHero.length, await page.evaluate(`window.__dist`));

// Re-enter guide (genuine re-entry) -> second hop allowed once
await scrollTo(revEnd + 3, 200);
await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase==='guide-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyGuideHop==='settled'`, 30000, 'guide second');
const arrived2 = await state('arrived2');
check('genuine_reentry_rearms_once', arrived2.hops === 2 && arrived2.settles === 2 && arrived2.blinks === 2 && arrived2.phase === 'guide-idle', { hops: arrived2.hops, settles: arrived2.settles, blinks: arrived2.blinks });
// Oscillation around reveal threshold + hidden-within-corridor must not replay
for (let i = 0; i < 4; i++) {
  await scrollTo(revStart + revSpan * 0.965, 120);
  await scrollTo(revEnd + 4, 120);
}
await scrollTo((depEnd + revStart) / 2, 150);
await scrollTo(revEnd + 4, 250);
await sleep(300);
const oscillated = await state('oscillated');
check('threshold_oscillation_no_replay', oscillated.hops === 2 && oscillated.settles === 2 && oscillated.phase === 'guide-idle', { hops: oscillated.hops, settles: oscillated.settles, phase: oscillated.phase, hop: oscillated.hop });

out.pageErrors = errs;
writeFileSync('/tmp/opencode/cp05-core-results.json', JSON.stringify(out, null, 2));
console.log('errors', errs.slice(0, 5), 'dist', await page.evaluate(`window.__dist`));
await page.close();

// Direct/restored load at guide (hash)
const page2 = await newPage(); await page2.enableDomains(); await page2.setViewport(1440, 900);
const errs2 = []; page2.on('Runtime.exceptionThrown', (e) => errs2.push(e.exceptionDetails.text));
await page2.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__dist=[];window.addEventListener('lunes:motion-ready',e=>{const c=e.detail&&e.detail.coordinator;if(!c||c.__p)return;c.__p=1;const o=c.emitDisturbance.bind(c);c.emitDisturbance=i=>{window.__dist.push({s:i.strength,src:i.source});return o(i);};});` });
await page2.navigate('http://127.0.0.1:4173/#how-it-works', 400);
await waitFor(page2, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 30000, 'direct live');
await sleep(500);
const direct = await page2.evaluate(`(() => {
 const j=document.querySelector('[data-mascot-journey]'), how=document.querySelector('#how-it-works'), st=document.querySelector('[data-mascot-journey-stage]'), rt=document.querySelector('[data-mascot-journey-runtime]').firstElementChild; const sr=st.getBoundingClientRect(), sel=document.querySelector('[data-how-scenarios]').getBoundingClientRect();
 return {scrollY:Math.round(scrollY),phase:j.dataset.mascotJourneyPhase,gq:+j.dataset.mascotJourneyGuideQ,gd:j.dataset.mascotJourneyGuideDeparture,hop:j.dataset.mascotJourneyGuideHop,hops:+j.dataset.mascotJourneyGuideHops,settles:+j.dataset.mascotJourneyGuideSettles,blinks:+j.dataset.mascotJourneyGuideBlinks,expr:j.dataset.mascotJourneyExpression,route:how.dataset.howJourneyPhase,autoplay:how.dataset.howAutoplay,guideVisible:j.dataset.mascotJourneyVisible,rtBuf:rt.dataset.buffer,rootW:+parseFloat(rt.style.width).toFixed(3),stageW:+parseFloat(st.style.width).toFixed(3),ground:+(sr.top+sr.height*0.8413833024209005).toFixed(3),selectorTop:+sel.top.toFixed(3),clipBottom:+j.dataset.mascotJourneyClipBottom,dist:window.__dist.length,canvases:document.querySelectorAll('.lunes-runtime__canvas').length};
})()`);
const bufSide = (b) => +String(b).split('x')[0];
check('direct_hash_entry_resolves_immediately', direct.scrollY > 5000 && direct.phase === 'guide-reveal' && direct.gd === '1.0000' && direct.hops === 0 && direct.dist === 0 && direct.canvases === 1 && Math.abs(direct.rootW - 137.066) < 0.06 && Math.abs(direct.stageW - 137.066) < 0.06 && bufSide(direct.rtBuf) >= 136 && bufSide(direct.rtBuf) <= 141 && direct.gq > 0.1 && direct.gq < 0.995, direct);
out.direct = direct;
out.directErrors = errs2;
writeFileSync('/tmp/opencode/cp05-direct-results.json', JSON.stringify({ direct, errs2 }, null, 2));
console.log('direct', JSON.stringify(direct));
await page2.close();

// Restored scroll at guide full reveal before runtime initializes -> suppressed no replay
const page3 = await newPage(); await page3.enableDomains(); await page3.setViewport(1440, 900);
const errs3 = []; page3.on('Runtime.exceptionThrown', (e) => errs3.push(e.exceptionDetails.text));
await page3.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__dist=[];window.addEventListener('lunes:motion-ready',e=>{const c=e.detail&&e.detail.coordinator;if(!c||c.__p)return;c.__p=1;const o=c.emitDisturbance.bind(c);c.emitDisturbance=i=>{window.__dist.push({s:i.strength,src:i.source});return o(i);};});` });
await page3.navigate('http://127.0.0.1:4173/', 20);
// restore scroll to guide full reveal before lazy runtime import resolves
await page3.evaluate(`window.scrollTo(0, 6438)`);
await waitFor(page3, `document.querySelector('[data-mascot-journey]')?.dataset.mascotJourneyState==='live'`, 30000, 'restore live');
await sleep(600);
const restored = await page3.evaluate(`(() => {
 const j=document.querySelector('[data-mascot-journey]'), how=document.querySelector('#how-it-works'), st=document.querySelector('[data-mascot-journey-stage]'), rt=document.querySelector('[data-mascot-journey-runtime]').firstElementChild; const sr=st.getBoundingClientRect(), sel=document.querySelector('[data-how-scenarios]').getBoundingClientRect();
 return {scrollY:Math.round(scrollY),phase:j.dataset.mascotJourneyPhase,gq:+j.dataset.mascotJourneyGuideQ,gd:j.dataset.mascotJourneyGuideDeparture,hop:j.dataset.mascotJourneyGuideHop,hops:+j.dataset.mascotJourneyGuideHops,settles:+j.dataset.mascotJourneyGuideSettles,blinks:+j.dataset.mascotJourneyGuideBlinks,expr:j.dataset.mascotJourneyExpression,route:how.dataset.howJourneyPhase,guideVisible:j.dataset.mascotJourneyVisible,rtBuf:rt.dataset.buffer,rootW:+parseFloat(rt.style.width).toFixed(3),stageW:+parseFloat(st.style.width).toFixed(3),ground:+(sr.top+sr.height*0.8413833024209005).toFixed(3),selectorTop:+sel.top.toFixed(3),dist:window.__dist.length,canvases:document.querySelectorAll('.lunes-runtime__canvas').length};
})()`);
check('restored_scroll_suppressed_no_replay', restored.scrollY > 6000 && restored.phase === 'guide-idle' && restored.hop === 'suppressed' && restored.hops === 0 && restored.settles === 0 && restored.blinks === 0 && Math.abs(restored.rootW - 137.066) < 0.06 && bufSide(restored.rtBuf) >= 136 && bufSide(restored.rtBuf) <= 141 && Math.abs(restored.ground - restored.selectorTop) < 0.12 && restored.dist === 0 && restored.canvases === 1, restored);
out.restored = restored;
out.restoredErrors = errs3;
writeFileSync('/tmp/opencode/cp05-restored-results.json', JSON.stringify({ restored, errs3 }, null, 2));
console.log('restored', JSON.stringify(restored));
await page3.close();
await closeChrome();
