// Checkpoint 05 — Bento Explorer (sixth persistent mascot destination).
// Real browser validation on production hardware WebGL path (Intel HD620).
import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage } from './lib/cdp.mjs';

const URL = process.env.URL || 'http://127.0.0.1:4321/';
const OUT = 'docs/evidence/task-010';
const HW_FINE_ARGS = [
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-gpu',
  '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2',
];

const results = [];
function check(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(page, expr, timeout = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await page.evaluate(expr)) return true;
    } catch {}
    await sleep(50);
  }
  return false;
}

const geometryExpr = `(() => {
  const q = (s) => document.querySelector(s);
  const r = (e) => { const b = e.getBoundingClientRect(); return { top: b.top + scrollY, left: b.left + scrollX, right: b.right + scrollX, bottom: b.bottom + scrollY, width: b.width, height: b.height }; };
  const sc = q('[data-how-scenarios]');
  const cards = [...document.querySelectorAll('[data-feature-grid-card]')];
  const anchor = q('[data-feature-grid-anchor]');
  const bento = q('.bento');
  const vh = innerHeight;
  const selectorDocTop = r(sc).top;
  const small = matchMedia('(max-width: 1000px)').matches;
  const destIndex = small ? 0 : 3;
  const dest = r(cards[destIndex]);
  const departSpan = Math.max(150, vh * .28);
  const departStart = selectorDocTop - vh * .25;
  const departEnd = departStart + departSpan;
  const revealStartRef = Math.max(dest.top - vh * .94, departEnd + Math.max(48, vh * .06));
  const revealStart = Math.min(revealStartRef, Math.max(0, document.documentElement.scrollHeight - innerHeight - 1));
  const revealSpan = Math.max(1, Math.min(Math.max(150, vh * .34), Math.max(1, document.documentElement.scrollHeight - innerHeight - revealStart)));
  return { vh, scrollHeight: document.documentElement.scrollHeight, maxScroll: document.documentElement.scrollHeight - innerHeight, selectorDocTop, departSpan, departStart, departEnd, revealStart, revealStartRef, revealSpan, small, destIndex, dest, anchor: r(anchor), bento: r(bento), cards: cards.map(r) };
})()`;

async function runDesktop() {
  await launchChrome(HW_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  const requests = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails.text}:${e.exceptionDetails.exception?.description || ''}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  page.on('Network.requestWillBeSent', (e) => requests.push(e.request.url));
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.navigate(URL, 1500);

  const initial = await page.evaluate(`(() => {
    const layer = document.querySelector('[data-mascot-journey]');
    const roots = [...document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime')];
    const canvases = [...document.querySelectorAll('[data-mascot-journey-runtime] canvas')];
    return {
      state: layer?.dataset.mascotJourneyState,
      phase: layer?.dataset.mascotJourneyPhase,
      runtimeRoots: roots.length,
      canvases: canvases.length,
      gridStaticDisplay: getComputedStyle(document.querySelector('[data-feature-grid-mascot-static]')).display,
      gridAnchorState: document.querySelector('[data-feature-grid-anchor]')?.dataset.featureGridMascotState,
      adapterReady: document.querySelector('[data-feature-grid]')?.dataset.featureGridReady,
      webgl2: !!document.createElement('canvas').getContext('webgl2'),
      gpuRenderer: (() => { const c=document.createElement('canvas'); const gl=c.getContext('webgl2'); const d=gl&&gl.getExtension('WEBGL_debug_renderer_info'); return gl&&d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null; })(),
    };
  })()`);
  check('desktop_runtime_live_single_canvas', initial.state === 'live' && initial.runtimeRoots === 1 && initial.canvases === 1, JSON.stringify(initial));
  check('desktop_webgl_hardware_renderer', initial.webgl2 && /Intel|ANGLE/.test(initial.gpuRenderer || ''), initial.gpuRenderer);
  check('desktop_feature_grid_adapter_ready_and_static_hidden', initial.adapterReady === 'true' && initial.gridAnchorState === 'live' && initial.gridStaticDisplay === 'none', JSON.stringify({ready:initial.adapterReady,anchor:initial.gridAnchorState,display:initial.gridStaticDisplay}));

  const geom = await page.evaluate(geometryExpr);
  check('desktop_geometry_formula_exact', Math.abs(geom.departSpan - Math.max(150, 900 * .28)) < .01 && Math.abs(geom.departEnd - (geom.selectorDocTop - 900 * .25 + geom.departSpan)) < .01 && Math.abs(geom.revealStart - geom.revealStartRef) < .01 && Math.abs(geom.destIndex - 3) < .01, JSON.stringify({selectorDocTop:geom.selectorDocTop,departSpan:geom.departSpan,departEnd:geom.departEnd,revealStart:geom.revealStart,revealSpan:geom.revealSpan,destIndex:geom.destIndex}));
  check('desktop_destination_card04_and_anchor_right_offset_22', geom.destIndex === 3 && Math.abs((geom.bento.right - geom.anchor.right) - 22) < .5 && Math.abs(geom.dest.top - geom.anchor.bottom) < .5, JSON.stringify({anchorRight:geom.anchor.right,bentoRight:geom.bento.right,destTop:geom.dest.top,anchorBottom:geom.anchor.bottom}));
  check('desktop_hidden_passage_interval_present', geom.revealStart - geom.departEnd >= Math.max(48, 900 * .06) - .01, `gap=${geom.revealStart - geom.departEnd}`);

  // Guide arrival/idle first so departure starts from the actual guide anchor.
  const guideY = geom.selectorDocTop - 360;
  await page.evaluate(`window.scrollTo(0, ${guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 4000);
  await sleep(250);
  const guideIdle = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const layer=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const gr=q('[data-how-guide]').getBoundingClientRect(); const sr=stage.getBoundingClientRect(); return {phase:layer.dataset.mascotJourneyPhase, guideHop:layer.dataset.mascotJourneyGuideHop, guideHops:layer.dataset.mascotJourneyGuideHops, guideRect:{left:gr.left+scrollX,top:gr.top+scrollY,w:gr.width,h:gr.height}, stageRect:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height}, guideStatic:getComputedStyle(q('[data-how-guide-static]')).display, gridStatic:getComputedStyle(q('[data-feature-grid-mascot-static]')).display, gridAnchorState:q('[data-feature-grid-anchor]').dataset.featureGridMascotState}; })()`);
  check('guide_idle_before_departure_actual_guide_anchor', guideIdle.phase === 'guide-idle' && guideIdle.gridStatic === 'none' && guideIdle.gridAnchorState === 'live', JSON.stringify(guideIdle));

  // Departure mid-point
  const depY = Math.round(geom.departStart + geom.departSpan * .5);
  await page.evaluate(`window.scrollTo(0, ${depY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-departure'`, 2000);
  await sleep(120);
  const depState = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const layer=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const sr=stage.getBoundingClientRect(); const ar=q('[data-feature-grid-anchor]').getBoundingClientRect(); return {phase:layer.dataset.mascotJourneyPhase, zone:layer.dataset.mascotJourneyZone, dep:layer.dataset.mascotJourneyFeatureGridDeparture, clipSide:layer.dataset.mascotJourneyClipSide, clipBottom:layer.dataset.mascotJourneyClipBottom, visible:layer.dataset.mascotJourneyVisible, stage:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height,visibility:stage.style.visibility,clip:stage.style.clipPath}, guide:{left:q('[data-how-guide]').getBoundingClientRect().left+scrollX,top:q('[data-how-guide]').getBoundingClientRect().top+scrollY,w:q('[data-how-guide]').getBoundingClientRect().width,h:q('[data-how-guide]').getBoundingClientRect().height}, gridAnchor:{left:ar.left+scrollX,top:ar.top+scrollY,w:ar.width,h:ar.height}, gridStatic:getComputedStyle(q('[data-feature-grid-mascot-static]')).display, guideStatic:getComputedStyle(q('[data-how-guide-static]')).display, roots:document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length, canvases:document.querySelectorAll('[data-mascot-journey-runtime] canvas').length}; })()`);
  const depExpectedClip = Math.min(depState.stage.h, Math.max(0, depState.stage.top + depState.stage.h - geom.selectorDocTop));
  check('departure_phase_from_actual_guide_anchor', depState.phase === 'feature-grid-departure' && depState.zone === 'feature-grid' && depState.clipSide === 'bottom' && depState.visible === 'true' && Math.abs(depState.stage.left - (depState.guide.left - (depState.stage.w - depState.guide.w) / 2)) < 1 && Math.abs(depState.stage.w - 137.066) < .5 && Math.abs(parseFloat(depState.dep) - 0.5) < .08, JSON.stringify({phase:depState.phase,dep:depState.dep,stage:depState.stage,guide:depState.guide}));
  check('departure_geometric_clip_not_opacity', Math.abs(parseFloat(depState.clipBottom) - depExpectedClip) < .5 && depState.stage.clip.includes('inset(') && depState.gridStatic === 'none' && depState.guideStatic === 'none' && depState.roots === 1 && depState.canvases === 1, JSON.stringify({clipBottom:depState.clipBottom,expected:depExpectedClip,stageClip:depState.stage.clip}));
  await page.screenshot(`${OUT}/cp05-desktop-departure.png`);

  // Hidden passage midpoint
  const hiddenY = Math.round((geom.departEnd + geom.revealStart) / 2);
  await page.evaluate(`window.scrollTo(0, ${hiddenY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-hidden'`, 2000);
  await sleep(120);
  const hidden = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const layer=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const sr=stage.getBoundingClientRect(); return {phase:layer.dataset.mascotJourneyPhase, visible:layer.dataset.mascotJourneyVisible, stage:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height,visibility:stage.style.visibility,clip:stage.style.clipPath}, dep:layer.dataset.mascotJourneyFeatureGridDeparture, q:layer.dataset.mascotJourneyFeatureGridQ, staticVisible:[...document.querySelectorAll('[data-hero-mascot-static],[data-shift-mascot-static],[data-gallery-mascot-static],[data-lens-mascot-static],[data-how-guide-static],[data-feature-grid-mascot-static]')].filter(e=>getComputedStyle(e).display!=='none').length}; })()`);
  check('hidden_passage_invisible_offscreen_geometric', hidden.phase === 'feature-grid-hidden' && hidden.visible === 'false' && hidden.stage.left < -5000 && hidden.stage.visibility === 'hidden' && hidden.stage.clip.includes('inset(') && hidden.staticVisible === 0, JSON.stringify(hidden));

  // Reveal midpoint
  const revealY = Math.round(geom.revealStart + geom.revealSpan * .5);
  await page.evaluate(`window.scrollTo(0, ${revealY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2000);
  await sleep(120);
  const reveal = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const layer=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const sr=stage.getBoundingClientRect(); const ar=q('[data-feature-grid-anchor]').getBoundingClientRect(); const dest=q('[data-feature-grid-card][data-card="3"]').getBoundingClientRect(); return {phase:layer.dataset.mascotJourneyPhase, q:layer.dataset.mascotJourneyFeatureGridQ, clipSide:layer.dataset.mascotJourneyClipSide, clipBottom:layer.dataset.mascotJourneyClipBottom, visible:layer.dataset.mascotJourneyVisible, stage:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height,visibility:stage.style.visibility,clip:stage.style.clipPath}, anchor:{left:ar.left+scrollX,top:ar.top+scrollY,w:ar.width,h:ar.height}, destTop:dest.top+scrollY}; })()`);
  const expectedRevealLeft = reveal.anchor.left - (reveal.stage.w - reveal.anchor.w) / 2;
  const expectedRevealTop = reveal.anchor.top - reveal.anchor.w * 0.2230890427429213 + (1 - parseFloat(reveal.q)) * reveal.anchor.h * 1.12;
  const expectedRevealClip = Math.min(reveal.stage.h, Math.max(0, reveal.stage.top + reveal.stage.h - reveal.destTop));
  check('reveal_from_above_actual_card04_top', reveal.phase === 'feature-grid-reveal' && Math.abs(parseFloat(reveal.q) - 0.5) < .08 && Math.abs(reveal.stage.left - expectedRevealLeft) < .5 && Math.abs(reveal.stage.top - expectedRevealTop) < .6 && Math.abs(parseFloat(reveal.clipBottom) - expectedRevealClip) < .5 && reveal.clipSide === 'bottom', JSON.stringify({q:reveal.q,stage:reveal.stage,expectedLeft:expectedRevealLeft,expectedTop:expectedRevealTop,clip:reveal.clipBottom,expectedClip:expectedRevealClip}));
  await page.screenshot(`${OUT}/cp05-desktop-reveal.png`);

  // Install observer and trigger arrival.
  await page.evaluate(`(() => {
    const layer = document.querySelector('[data-mascot-journey]');
    window.__fgEvents = [];
    const t0 = performance.now();
    const snap = () => {
      const s = [layer.dataset.mascotJourneyPhase, layer.dataset.mascotJourneyFeatureGridHop, layer.dataset.mascotJourneyFeatureGridHops, layer.dataset.mascotJourneyFeatureGridSettles, layer.dataset.mascotJourneyFeatureGridBlinks].join('|');
      const last = window.__fgEvents[window.__fgEvents.length - 1];
      if (!last || last.s !== s) window.__fgEvents.push({ t: Math.round(performance.now() - t0), s });
    };
    snap();
    window.__fgObserver = new MutationObserver(snap);
    window.__fgObserver.observe(layer, { attributes: true, attributeFilter: ['data-mascot-journey-phase','data-mascot-journey-feature-grid-hop','data-mascot-journey-feature-grid-hops','data-mascot-journey-feature-grid-settles','data-mascot-journey-feature-grid-blinks'] });
  })()`);
  const triggerY = Math.round(geom.revealStart + geom.revealSpan + 20);
  await page.evaluate(`window.scrollTo(0, ${triggerY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-arrival'`, 1500);
  const arrivalCenters = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r=c.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; }))()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: arrivalCenters[3].x, y: arrivalCenters[3].y, button: 'none' });
  const arrived = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4000);
  await sleep(150);
  const duringArrival = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const l=q('[data-mascot-journey]'), rt=q('[data-mascot-journey-runtime]'); const rot=parseFloat((rt.style.transform.match(/rotate\\(([-0-9.]+)deg\\)/)||[])[1]||'0'); return {phase:l.dataset.mascotJourneyPhase, hop:l.dataset.mascotJourneyFeatureGridHop, hops:l.dataset.mascotJourneyFeatureGridHops, settles:l.dataset.mascotJourneyFeatureGridSettles, card:l.dataset.mascotJourneyFeatureGridCard, pointer:l.dataset.mascotJourneyFeatureGridPointer, expr:l.dataset.mascotJourneyExpression, rot}; })()`);
  check('pointer_during_arrival_tracks_card_no_extra_hop', duringArrival.hops === '1' && duringArrival.settles === '1' && duringArrival.card === '3' && duringArrival.pointer === 'tracking' && duringArrival.expr === 'curious' && duringArrival.rot > 0.5 && duringArrival.rot <= 3.1, JSON.stringify(duringArrival));
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await sleep(900);
  const arrival = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const layer=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const sr=stage.getBoundingClientRect(); const ar=q('[data-feature-grid-anchor]').getBoundingClientRect(); const dest=q('[data-feature-grid-card][data-card="3"]').getBoundingClientRect(); const rt=q('[data-mascot-journey-runtime]'); return {phase:layer.dataset.mascotJourneyPhase, hop:layer.dataset.mascotJourneyFeatureGridHop, hops:layer.dataset.mascotJourneyFeatureGridHops, settles:layer.dataset.mascotJourneyFeatureGridSettles, blinks:layer.dataset.mascotJourneyFeatureGridBlinks, events:window.__fgEvents, stage:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height}, anchor:{left:ar.left+scrollX,top:ar.top+scrollY,w:ar.width,h:ar.height}, destTop:dest.top+scrollY, groundContact:sr.top+scrollY+sr.height*((1.425 - -0.9729424118995667)/2.85), transform:rt.style.transform, roots:document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length, canvases:document.querySelectorAll('[data-mascot-journey-runtime] canvas').length, gridStatic:getComputedStyle(q('[data-feature-grid-mascot-static]')).display, staticVisible:[...document.querySelectorAll('[data-hero-mascot-static],[data-shift-mascot-static],[data-gallery-mascot-static],[data-lens-mascot-static],[data-how-guide-static],[data-feature-grid-mascot-static]')].filter(e=>getComputedStyle(e).display!=='none').length}; })()`);
  const eventStates = arrival.events.map(e => e.s);
  const hopEventOrder = ['feature-grid-arrival', 'feature-grid-idle'];
  const hopObserved = arrival.events.filter(e => e.s.includes('takeoff') || e.s.includes('apex') || e.s.includes('landing') || e.s.includes('settled'));
  check('arrival_one_authored_hop_events_and_counts', arrived && arrival.phase === 'feature-grid-idle' && arrival.hop === 'settled' && arrival.hops === '1' && arrival.settles === '1' && arrival.blinks === '1' && eventStates.some(s=>s.includes('takeoff')) && eventStates.some(s=>s.includes('apex')) && eventStates.some(s=>s.includes('landing')) && eventStates.some(s=>s.includes('settled')) && hopObserved.length >= 4, JSON.stringify({phase:arrival.phase,hop:arrival.hop,hops:arrival.hops,settles:arrival.settles,blinks:arrival.blinks,events:arrival.events}));
  check('arrival_stable_ground_at_card04_top', Math.abs(arrival.groundContact - arrival.destTop) < .6 && Math.abs(arrival.stage.top - (arrival.anchor.top - arrival.anchor.w * 0.2230890427429213)) < .6 && Math.abs(arrival.stage.left - (arrival.anchor.left - (arrival.stage.w - arrival.anchor.w) / 2)) < .6 && Math.abs(arrival.stage.w - 137.066) < .5, JSON.stringify({ground:arrival.groundContact,destTop:arrival.destTop,stage:arrival.stage,anchor:arrival.anchor}));
  check('arrival_single_runtime_canvas_no_duplicate_anchor', arrival.roots === 1 && arrival.canvases === 1 && arrival.gridStatic === 'none' && arrival.staticVisible === 0, JSON.stringify({roots:arrival.roots,canvases:arrival.canvases,staticVisible:arrival.staticVisible}));
  await page.screenshot(`${OUT}/cp05-desktop-card04-arrived.png`);

  // Tiny threshold oscillation cannot repeat the hop; genuine below-.82 passage re-arms.
  for (const y of [geom.revealStart + geom.revealSpan * .94, triggerY, geom.revealStart + geom.revealSpan * .96, triggerY, geom.revealStart + geom.revealSpan * .9, triggerY]) {
    await page.evaluate(`window.scrollTo(0, ${Math.round(y)})`);
    await sleep(90);
  }
  await sleep(300);
  const afterOsc = await page.evaluate(`(() => { const l=document.querySelector('[data-mascot-journey]'); return {phase:l.dataset.mascotJourneyPhase, q:l.dataset.mascotJourneyFeatureGridQ, hops:l.dataset.mascotJourneyFeatureGridHops, settles:l.dataset.mascotJourneyFeatureGridSettles}; })()`);
  check('tiny_scroll_oscillation_does_not_repeat_hop', afterOsc.hops === '1' && afterOsc.settles === '1', JSON.stringify(afterOsc));
  // reverse below .82 and cross again: legitimate new passage -> second hop
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealStart + geom.revealSpan * .5)})`);
  await sleep(220);
  const belowReset = await page.evaluate(`(() => { const l=document.querySelector('[data-mascot-journey]'); return {phase:l.dataset.mascotJourneyPhase, q:l.dataset.mascotJourneyFeatureGridQ, hop:l.dataset.mascotJourneyFeatureGridHop, hops:l.dataset.mascotJourneyFeatureGridHops}; })()`);
  await page.evaluate(`window.scrollTo(0, ${triggerY})`);
  const second = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHops === '2' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle'`, 4000);
  await sleep(200);
  const afterRearm = await page.evaluate(`(() => { const l=document.querySelector('[data-mascot-journey]'); return {phase:l.dataset.mascotJourneyPhase, hop:l.dataset.mascotJourneyFeatureGridHop, hops:l.dataset.mascotJourneyFeatureGridHops, settles:l.dataset.mascotJourneyFeatureGridSettles, blinks:l.dataset.mascotJourneyFeatureGridBlinks}; })()`);
  check('rearm_below_082_then_trigger_995_one_new_hop', belowReset.phase === 'feature-grid-reveal' && parseFloat(belowReset.q) < .82 && second && afterRearm.hops === '2' && afterRearm.settles === '2', JSON.stringify({belowReset,afterRearm}));

  // Pointer attention over feature cards (latest target wins, no queued reactions, no hopping).
  const cardCenters = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r=c.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; }))()`);
  const stageCenter = await page.evaluate(`(() => { const r=document.querySelector('[data-mascot-journey-stage]').getBoundingClientRect(); const c=document.querySelector('[data-mascot-journey-runtime]'); return { x: r.left + r.width/2, y: r.top + r.height/2, radius: r.width * (1.99612/2.85) / 2 }; })()`);
  const activeBefore = await page.evaluate(`(() => { const c=[...document.querySelectorAll('[data-feature-grid-card].ember-active')]; return c.map(x=>x.dataset.card); })()`);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardCenters[0].x, y: cardCenters[0].y, button: 'none' });
  await sleep(750);
  const att0 = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const l=q('[data-mascot-journey]'), fg=q('[data-feature-grid]'), rt=q('[data-mascot-journey-runtime]'); const active=[...document.querySelectorAll('[data-feature-grid-card].ember-active')].map(x=>x.dataset.card); const rot=parseFloat((rt.style.transform.match(/rotate\\(([-0-9.]+)deg\\)/)||[])[1]||'0'); return {att:l.dataset.mascotJourneyAttention, expr:l.dataset.mascotJourneyExpression, pointer:l.dataset.mascotJourneyFeatureGridPointer, card:l.dataset.mascotJourneyFeatureGridCard, fgAtt:fg.dataset.featureGridAttention, active, hops:l.dataset.mascotJourneyFeatureGridHops, rot}; })()`);
  const clampVec = (x, y) => { const m = Math.hypot(x, y); if (m > 1.6) { const s = 1.6 / m; return { x: x * s, y: y * s }; } return { x, y }; };
  const expAtt0 = clampVec((cardCenters[0].x - stageCenter.x) / stageCenter.radius, -(cardCenters[0].y - stageCenter.y) / stageCenter.radius);
  const parseAtt = (s) => { const m = /host:([-0-9.]+),([-0-9.]+)/.exec(s || ''); return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : null; };
  const parsed0 = parseAtt(att0.att);
  check('pointer_hover_card0_gaze_to_card_centre_and_negative_lean', att0.expr === 'curious' && att0.pointer === 'tracking' && att0.card === '0' && att0.fgAtt === '0' && parsed0 && Math.abs(parsed0.x - expAtt0.x) < .05 && Math.abs(parsed0.y - expAtt0.y) < .05 && att0.rot < -1 && att0.rot > -3.1 && att0.hops === '2' && att0.active.length <= 1, JSON.stringify({att0,expAtt0,activeBefore}));
  check('pointer_hover_does_not_alter_automatic_ember_sequence', att0.active.length === 1 && JSON.stringify(att0.active) === JSON.stringify(activeBefore), JSON.stringify({activeBefore,activeAfter:att0.active}));
  await page.screenshot(`${OUT}/cp05-desktop-pointer-card0.png`);
  // rapid latest-wins switch card 0 -> 3 -> 0 -> 3 (both visible at this scroll)
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardCenters[3].x, y: cardCenters[3].y, button: 'none' });
  await sleep(120);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardCenters[0].x, y: cardCenters[0].y, button: 'none' });
  await sleep(120);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardCenters[3].x, y: cardCenters[3].y, button: 'none' });
  await sleep(750);
  const att4 = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const l=q('[data-mascot-journey]'), fg=q('[data-feature-grid]'), rt=q('[data-mascot-journey-runtime]'); const rot=parseFloat((rt.style.transform.match(/rotate\\(([-0-9.]+)deg\\)/)||[])[1]||'0'); return {att:l.dataset.mascotJourneyAttention, expr:l.dataset.mascotJourneyExpression, pointer:l.dataset.mascotJourneyFeatureGridPointer, card:l.dataset.mascotJourneyFeatureGridCard, fgAtt:fg.dataset.featureGridAttention, hops:l.dataset.mascotJourneyFeatureGridHops, rot}; })()`);
  const parsed4 = parseAtt(att4.att);
  const expAtt4 = clampVec((cardCenters[3].x - stageCenter.x) / stageCenter.radius, -(cardCenters[3].y - stageCenter.y) / stageCenter.radius);
  check('pointer_latest_target_wins_card3_positive_lean_no_hop', att4.card === '3' && att4.fgAtt === '3' && parsed4 && Math.abs(parsed4.x - expAtt4.x) < .05 && Math.abs(parsed4.y - expAtt4.y) < .05 && att4.rot > 1 && att4.rot <= 3.1 && att4.hops === '2', JSON.stringify({att4,expAtt4}));
  // exit returns smoothly to neutral
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await sleep(900);
  const attNone = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const l=q('[data-mascot-journey]'), fg=q('[data-feature-grid]'), rt=q('[data-mascot-journey-runtime]'); const rot=parseFloat((rt.style.transform.match(/rotate\\(([-0-9.]+)deg\\)/)||[])[1]||'0'); return {att:l.dataset.mascotJourneyAttention, expr:l.dataset.mascotJourneyExpression, pointer:l.dataset.mascotJourneyFeatureGridPointer, card:l.dataset.mascotJourneyFeatureGridCard, fgAtt:fg.dataset.featureGridAttention, hops:l.dataset.mascotJourneyFeatureGridHops, rot}; })()`);
  check('pointer_exit_returns_neutral_no_hop', attNone.att === 'neutral' && attNone.expr === 'neutral' && attNone.pointer === 'neutral' && attNone.card === 'none' && attNone.fgAtt === 'none' && Math.abs(attNone.rot) < .15 && attNone.hops === '2', JSON.stringify(attNone));

  // Reverse to How It Works preserving selection, deliberate pause and eligible-time progress.
  await page.evaluate(`window.scrollTo(0, ${guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 3000);
  await sleep(350);
  const reverse = await page.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const q = (s) => document.querySelector(s);
    const sec = q('[data-how-it-works]'), layer = q('[data-mascot-journey]');
    const tabs = [...sec.querySelectorAll('[data-how-scenario]')];
    const snap = () => ({ howPhase: sec.dataset.howJourneyPhase, scenario: sec.dataset.howScenario, step: sec.dataset.howStep, playing: sec.dataset.howPlaying, intent: sec.dataset.howIntent, suspended: sec.dataset.howSuspended, userPaused: sec.dataset.howUserPaused, sequence: sec.dataset.howSequence, progress: tabs.find(t=>t.getAttribute('aria-selected')==='true')?.style.getPropertyValue('--how-progress'), phase: layer.dataset.mascotJourneyPhase, guideHop: layer.dataset.mascotJourneyGuideHop, guideHops: layer.dataset.mascotJourneyGuideHops, guideProud: layer.dataset.mascotJourneyGuideProud, guideReaction: layer.dataset.mascotJourneyGuideReaction, fgHops: layer.dataset.mascotJourneyFeatureGridHops });
    tabs[1].click(); await sleep(650);
    const chosen = snap();
    tabs[1].click(); await sleep(250);
    const paused = snap();
    const g = ${JSON.stringify(geom)};
    scrollTo(0, Math.round(g.revealStart + g.revealSpan + 20)); await sleep(1500);
    const atGrid = snap();
    scrollTo(0, ${guideY}); await sleep(1000);
    const back = snap();
    return { chosen, paused, atGrid, back };
  })()`);
  check('reverse_preserves_how_it_works_scenario_step_progress_and_pause', reverse.paused.scenario === '1' && reverse.atGrid.scenario === '1' && reverse.back.scenario === '1' && reverse.paused.userPaused === 'true' && reverse.atGrid.userPaused === 'true' && reverse.back.userPaused === 'true' && reverse.paused.intent === 'false' && reverse.atGrid.intent === 'false' && reverse.back.intent === 'false' && reverse.paused.progress === reverse.atGrid.progress && reverse.atGrid.progress === reverse.back.progress && reverse.paused.step === reverse.back.step, JSON.stringify(reverse));
  check('reverse_no_stale_guide_proud_or_hop_replay', reverse.back.phase === 'guide-idle' && reverse.back.guideProud === 'idle' && reverse.back.guideReaction === 'idle' && reverse.back.guideHop === 'suppressed' && reverse.back.guideHops === '1' && reverse.atGrid.fgHops === reverse.back.fgHops, JSON.stringify(reverse));

  // Temporary suspension (not deliberate pause) resumes on return without reset.
  const temp = await page.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const q = (s) => document.querySelector(s);
    const sec = q('[data-how-it-works]'), layer = q('[data-mascot-journey]');
    const tabs = [...sec.querySelectorAll('[data-how-scenario]')];
    const snap = () => ({ scenario: sec.dataset.howScenario, step: sec.dataset.howStep, playing: sec.dataset.howPlaying, intent: sec.dataset.howIntent, suspended: sec.dataset.howSuspended, userPaused: sec.dataset.howUserPaused, sequence: sec.dataset.howSequence, progress: tabs.find(t=>t.getAttribute('aria-selected')==='true')?.style.getPropertyValue('--how-progress'), phase: layer.dataset.mascotJourneyPhase, guideHop: layer.dataset.mascotJourneyGuideHop, guideHops: layer.dataset.mascotJourneyGuideHops, fgHops: layer.dataset.mascotJourneyFeatureGridHops });
    tabs[0].click(); await sleep(650);
    const playing = snap();
    const g = ${JSON.stringify(geom)};
    scrollTo(0, Math.round(g.revealStart + g.revealSpan + 20)); await sleep(1400);
    const atGrid = snap();
    scrollTo(0, ${guideY}); await sleep(900);
    const back = snap();
    return { playing, atGrid, back };
  })()`);
  check('temporary_suspension_preserves_intent_and_resumes_without_reset', temp.playing.intent === 'true' && temp.atGrid.intent === 'true' && temp.atGrid.userPaused === 'false' && temp.back.intent === 'true' && temp.back.userPaused === 'false' && temp.back.playing === 'true' && temp.back.scenario === temp.playing.scenario && temp.back.step === temp.playing.step && temp.back.sequence === temp.playing.sequence, JSON.stringify(temp));

  const initialRequests = [...requests];
  // Direct/restored scroll: reload at Feature Grid resolves anchor without replaying hop.
  const gridY = Math.round(geom.revealStart + geom.revealSpan + 20);
  await page.evaluate(`window.scrollTo(0, ${gridY})`); await sleep(1200);
  await page.evaluate(`location.reload()`); await sleep(1900);
  const restored = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const l=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const sr=stage.getBoundingClientRect(); const ar=q('[data-feature-grid-anchor]').getBoundingClientRect(); return {scrollY, state:l.dataset.mascotJourneyState, phase:l.dataset.mascotJourneyPhase, hop:l.dataset.mascotJourneyFeatureGridHop, hops:l.dataset.mascotJourneyFeatureGridHops, settles:l.dataset.mascotJourneyFeatureGridSettles, blinks:l.dataset.mascotJourneyFeatureGridBlinks, q:l.dataset.mascotJourneyFeatureGridQ, stage:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height}, anchor:{left:ar.left+scrollX,top:ar.top+scrollY,w:ar.width}, roots:document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length, canvases:document.querySelectorAll('[data-mascot-journey-runtime] canvas').length}; })()`);
  check('restored_scroll_resolves_feature_grid_idle_without_replay', restored.scrollY > 0 && restored.state === 'live' && restored.phase === 'feature-grid-idle' && restored.hop === 'suppressed' && restored.hops === '0' && restored.settles === '0' && restored.blinks === '0' && Math.abs(restored.stage.left - (restored.anchor.left - (restored.stage.w - restored.anchor.w) / 2)) < .7 && restored.roots === 1 && restored.canvases === 1, JSON.stringify(restored));

  // Previous journey segments still operate after trailing content (fresh page, top-to-bottom phases).
  await page.evaluate(`window.scrollTo(0, 0)`); await sleep(600);
  const segments = await page.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const q = (s) => document.querySelector(s);
    const l = q('[data-mascot-journey]');
    const snap = () => ({ phase: l.dataset.mascotJourneyPhase, zone: l.dataset.mascotJourneyZone });
    const out = { hero: snap() };
    const sc = q('[data-how-scenarios]').getBoundingClientRect().top + scrollY;
    scrollTo(0, sc - 360); await sleep(1100); out.guide = snap();
    const fg = q('[data-feature-grid]').getBoundingClientRect().top + scrollY;
    scrollTo(0, fg + 400); await sleep(900); out.featureGrid = snap();
    scrollTo(0, 0); await sleep(600); out.heroBack = snap();
    return out;
  })()`);
  check('previous_journey_segments_operate_after_trailing_content', segments.hero.phase === 'hero' && segments.heroBack.phase === 'hero' && ['guide-idle','guide-reveal','guide-arrival'].includes(segments.guide.phase) && ['feature-grid-idle','feature-grid-reveal','feature-grid-arrival'].includes(segments.featureGrid.phase), JSON.stringify(segments));

  // Asset / runtime integrity (initial document load only; reload above legitimately refetches)
  const origins = [...new Set(initialRequests.map((u) => { try { return new globalThis.URL(u).origin; } catch { return u; } }))];
  const coreAssetRequests = initialRequests.filter((u) => /\/mascot\/lunes-/.test(u));
  const runtimeAssets = coreAssetRequests.filter((u) => /lunes-(rig-v1\.json|clips-v1\.json|mascot-v1\.glb)$/.test(u));
  const duplicateAssets = runtimeAssets.filter((u, i) => runtimeAssets.indexOf(u) !== i);
  const runtimeEntryRequests = initialRequests.filter((u) => /mascot\/runtime\/index|runtime\/index/.test(u));
  check('no_external_runtime_requests', origins.every((o) => o === new globalThis.URL(URL).origin), JSON.stringify(origins));
  check('no_duplicate_core_mascot_asset_requests', new Set(runtimeAssets).size === 3 && duplicateAssets.length === 0 && coreAssetRequests.some((u) => /lunes-fallback-256\.png$/.test(u)) && runtimeEntryRequests.length === 1, JSON.stringify({coreAssetRequests:[...new Set(coreAssetRequests)],runtimeAssets,duplicates:duplicateAssets,runtimeEntryRequests}));
  check('no_console_or_runtime_errors_desktop', errors.length === 0, JSON.stringify(errors));
  await page.close();
  await closeChrome();
  return { geom, requestsCount: initialRequests.length, coreAssets: [...new Set(coreAssetRequests)] };
}

async function runResponsive(label, width, height, mobile) {
  await launchChrome(HW_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.text));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(e.entry.text); });
  await page.setViewport(width, height, { dpr: 1, mobile, coarse: false });
  await page.navigate(URL, 1200);
  const geom = await page.evaluate(geometryExpr);
  const expectedWidth = width <= 640 ? 72 : 96;
  const expectedStage = expectedWidth / (1.99612 / 2.85);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealStart + geom.revealSpan + 20)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 5000);
  await sleep(400);
  const state = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const l=q('[data-mascot-journey]'), stage=q('[data-mascot-journey-stage]'); const sr=stage.getBoundingClientRect(); const ar=q('[data-feature-grid-anchor]').getBoundingClientRect(); const first=q('[data-feature-grid-card][data-card="0"]').getBoundingClientRect(); const fourth=q('[data-feature-grid-card][data-card="3"]').getBoundingClientRect(); const bento=q('.bento').getBoundingClientRect(); const rt=q('[data-mascot-journey-runtime]'); return {phase:l.dataset.mascotJourneyPhase, hop:l.dataset.mascotJourneyFeatureGridHop, hops:l.dataset.mascotJourneyFeatureGridHops, settles:l.dataset.mascotJourneyFeatureGridSettles, blinks:l.dataset.mascotJourneyFeatureGridBlinks, stage:{left:sr.left+scrollX,top:sr.top+scrollY,w:sr.width,h:sr.height}, anchor:{left:ar.left+scrollX,top:ar.top+scrollY,right:ar.right+scrollX,w:ar.width,h:ar.height}, first:{top:first.top+scrollY,left:first.left+scrollX,right:first.right+scrollX}, fourth:{top:fourth.top+scrollY}, bentoRight:bento.right+scrollX, ground:sr.top+scrollY+sr.height*((1.425 - -0.9729424118995667)/2.85), staticVisible:[...document.querySelectorAll('[data-feature-grid-mascot-static]')].filter(e=>getComputedStyle(e).display!=='none').length, roots:document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length, canvases:document.querySelectorAll('[data-mascot-journey-runtime] canvas').length, transform:rt.style.transform}; })()`);
  const anchorRightGap = state.bentoRight - state.anchor.right;
  check(`${label}_destination_first_card_anchor_geometry`, geom.destIndex === 0 && Math.abs(state.anchor.w - expectedWidth) < .5 && Math.abs(state.stage.w - expectedStage) < .5 && Math.abs(state.ground - state.first.top) < .6 && Math.abs(state.stage.left - (state.anchor.left - (state.stage.w - state.anchor.w) / 2)) < .7 && state.stage.left < state.first.right && state.stage.left + state.stage.w > state.first.left, JSON.stringify({anchor:state.anchor,stage:state.stage,first:state.first,ground:state.ground,expectedStage,anchorRightGap}));
  check(`${label}_first_card_not_card04_and_right_offset`, state.fourth.top > state.first.top + 1 && (width <= 640 ? Math.abs(anchorRightGap - 16) < .7 : anchorRightGap > 16), JSON.stringify({fourthTop:state.fourth.top,firstTop:state.first.top,anchorRightGap}));
  check(`${label}_one_hop_settled_no_duplicate_runtime`, state.phase === 'feature-grid-idle' && state.hop === 'settled' && state.hops === '1' && state.settles === '1' && state.staticVisible === 0 && state.roots === 1 && state.canvases === 1, JSON.stringify(state));
  const overflow = await page.evaluate(`({ scrollWidth: document.documentElement.scrollWidth, innerWidth, bodyScrollWidth: document.body.scrollWidth })`);
  check(`${label}_no_horizontal_overflow`, overflow.scrollWidth <= overflow.innerWidth + 1 && overflow.bodyScrollWidth <= overflow.innerWidth + 1, JSON.stringify(overflow));
  check(`${label}_no_console_or_runtime_errors`, errors.length === 0, JSON.stringify(errors));
  await page.screenshot(`${OUT}/cp05-${label}-first-card-arrived.png`);
  await page.close();
  await closeChrome();
}

async function runResize() {
  await launchChrome(HW_FINE_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails?.text}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  await page.setViewport(1440, 900, { dpr: 1 });
  await page.navigate(URL, 1200);
  const geom = await page.evaluate(geometryExpr);
  const guideY = geom.selectorDocTop - 360;
  await page.evaluate(`window.scrollTo(0, ${guideY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'guide-idle'`, 4000);
  const revealY = Math.round(geom.revealStart + geom.revealSpan * .5);
  await page.evaluate(`window.scrollTo(0, ${revealY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-reveal'`, 2000);
  await sleep(150);

  const snapExpr = `(() => {
    const q = (s) => document.querySelector(s);
    const layer = q('[data-mascot-journey]'), stage = q('[data-mascot-journey-stage]');
    const sr = stage.getBoundingClientRect(), ar = q('[data-feature-grid-anchor]').getBoundingClientRect();
    const cards = [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r=c.getBoundingClientRect(); return { top:r.top+scrollY, left:r.left+scrollX, right:r.right+scrollX, bottom:r.bottom+scrollY }; });
    const bento = q('.bento').getBoundingClientRect();
    return {
      phase: layer.dataset.mascotJourneyPhase, zone: layer.dataset.mascotJourneyZone,
      hop: layer.dataset.mascotJourneyFeatureGridHop, hops: layer.dataset.mascotJourneyFeatureGridHops,
      settles: layer.dataset.mascotJourneyFeatureGridSettles, q: layer.dataset.mascotJourneyFeatureGridQ,
      clipBottom: layer.dataset.mascotJourneyClipBottom,
      stage: { left: sr.left + scrollX, top: sr.top + scrollY, w: sr.width, h: sr.height, clip: stage.style.clipPath, visibility: stage.style.visibility },
      anchor: { left: ar.left + scrollX, top: ar.top + scrollY, right: ar.right + scrollX, w: ar.width, h: ar.height },
      bentoRight: bento.right + scrollX, cards,
      ground: sr.top + scrollY + sr.height * ((1.425 - -0.9729424118995667) / 2.85),
      roots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length,
      canvases: document.querySelectorAll('[data-mascot-journey-runtime] canvas').length,
      scrollWidth: document.documentElement.scrollWidth, innerWidth,
    };
  })()`;

  const before = await page.evaluate(snapExpr);
  await page.setViewport(1600, 900, { dpr: 1 });
  await sleep(350);
  const clipped = await page.evaluate(snapExpr);
  const expLeftClip = clipped.anchor.left - (clipped.stage.w - clipped.anchor.w) / 2;
  const expClip = Math.min(clipped.stage.h, Math.max(0, clipped.stage.top + clipped.stage.h - clipped.cards[3].top));
  check('resize_while_clipped_recalculates_reveal_stage_and_clip', clipped.phase === 'feature-grid-reveal' && clipped.zone === 'feature-grid' && Math.abs(clipped.stage.left - before.stage.left) > 5 && Math.abs(clipped.stage.left - expLeftClip) < .7 && Math.abs(parseFloat(clipped.clipBottom) - expClip) < .6 && clipped.roots === 1 && clipped.canvases === 1, JSON.stringify({before:{left:before.stage.left,clip:before.clipBottom},after:{left:clipped.stage.left,expectedLeft:expLeftClip,clip:clipped.clipBottom,expectedClip:expClip},phase:clipped.phase}));

  const geom2 = await page.evaluate(geometryExpr);
  const triggerY = Math.round(geom2.revealStart + geom2.revealSpan + 20);
  await page.evaluate(`window.scrollTo(0, ${triggerY})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-arrival'`, 1500);
  await page.setViewport(1440, 900, { dpr: 1 });
  await sleep(200);
  const landedOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 4000);
  await sleep(350);
  const landed = await page.evaluate(snapExpr);
  const expLeftLanded = landed.anchor.left - (landed.stage.w - landed.anchor.w) / 2;
  check('resize_while_airborne_lands_at_recalculated_destination', landedOk && landed.phase === 'feature-grid-idle' && landed.hop === 'settled' && landed.hops === '1' && landed.settles === '1' && Math.abs(landed.stage.left - expLeftLanded) < .7 && Math.abs(landed.ground - landed.cards[3].top) < .7 && Math.abs(landed.stage.w - 137.066) < .5 && landed.roots === 1 && landed.canvases === 1, JSON.stringify({phase:landed.phase,hop:landed.hop,hops:landed.hops,stage:landed.stage,anchor:landed.anchor,ground:landed.ground,destTop:landed.cards[3].top}));
  const hopsAfterLanding = landed.hops;

  await page.setViewport(768, 1024, { dpr: 1 });
  await sleep(400);
  const tablet = await page.evaluate(snapExpr);
  const expLeftTablet = tablet.anchor.left - (tablet.stage.w - tablet.anchor.w) / 2;
  check('breakpoint_resize_to_tablet_recalculates_first_card_anchor', tablet.phase === 'feature-grid-idle' && tablet.hops === hopsAfterLanding && Math.abs(tablet.anchor.w - 96) < .5 && Math.abs(tablet.stage.w - 137.066) < .5 && Math.abs(tablet.stage.left - expLeftTablet) < .7 && Math.abs(tablet.ground - tablet.cards[0].top) < .7 && tablet.anchor.top < tablet.cards[0].top && tablet.scrollWidth <= tablet.innerWidth + 1, JSON.stringify({phase:tablet.phase,hops:tablet.hops,anchor:tablet.anchor,stage:tablet.stage,firstTop:tablet.cards[0].top,ground:tablet.ground,scrollWidth:tablet.scrollWidth,innerWidth:tablet.innerWidth}));

  await page.setViewport(390, 844, { dpr: 1, mobile: true });
  await sleep(400);
  const afterMobileResize = await page.evaluate(snapExpr);
  const mobileGeom = await page.evaluate(geometryExpr);
  const reArmedOnMobile =
    afterMobileResize.phase === 'feature-grid-hidden' ||
    afterMobileResize.phase === 'feature-grid-reveal' ||
    parseFloat(afterMobileResize.q) < 0.82;
  const targetHops = reArmedOnMobile ? String(Number(hopsAfterLanding) + 1) : hopsAfterLanding;
  await page.evaluate(`window.scrollTo(0, ${Math.round(mobileGeom.revealStart + mobileGeom.revealSpan + 20)})`);
  const mobileOk = await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHops === '${targetHops}'`, 4000);
  await sleep(350);
  const mobile = await page.evaluate(snapExpr);
  const expLeftMobile = mobile.anchor.left - (mobile.stage.w - mobile.anchor.w) / 2;
  const anchorRightGapMobile = mobile.bentoRight - mobile.anchor.right;
  check('breakpoint_resize_to_mobile_recalculates_72px_anchor_16px_offset', mobileOk && mobile.phase === 'feature-grid-idle' && mobile.hops === targetHops && mobile.settles === targetHops && Math.abs(mobile.anchor.w - 72) < .5 && Math.abs(mobile.stage.w - 102.8) < .5 && Math.abs(mobile.stage.left - expLeftMobile) < .7 && Math.abs(mobile.ground - mobile.cards[0].top) < .7 && Math.abs(anchorRightGapMobile - 16) < .7 && mobile.scrollWidth <= mobile.innerWidth + 1, JSON.stringify({reArmedOnMobile,afterMobileResize:{phase:afterMobileResize.phase,q:afterMobileResize.q,hops:afterMobileResize.hops},phase:mobile.phase,hops:mobile.hops,settles:mobile.settles,anchor:mobile.anchor,stage:mobile.stage,firstTop:mobile.cards[0].top,ground:mobile.ground,anchorRightGap:anchorRightGapMobile}));

  await page.setViewport(1200, 900, { dpr: 1 });
  await sleep(400);
  const back = await page.evaluate(snapExpr);
  const expLeftBack = back.anchor.left - (back.stage.w - back.anchor.w) / 2;
  const anchorRightGapBack = back.bentoRight - back.anchor.right;
  check('breakpoint_resize_back_to_desktop_restores_card04_22px_offset', back.phase === 'feature-grid-idle' && back.hops === targetHops && Math.abs(back.anchor.w - 96) < .5 && Math.abs(back.stage.w - 137.066) < .5 && Math.abs(back.stage.left - expLeftBack) < .7 && Math.abs(back.ground - back.cards[3].top) < .7 && Math.abs(anchorRightGapBack - 22) < .7 && back.scrollWidth <= back.innerWidth + 1, JSON.stringify({phase:back.phase,hops:back.hops,anchor:back.anchor,stage:back.stage,destTop:back.cards[3].top,ground:back.ground,anchorRightGap:anchorRightGapBack}));
  check('resize_no_console_or_runtime_errors', errors.length === 0, JSON.stringify(errors));
  await page.screenshot(`${OUT}/cp05-desktop-after-resize.png`);
  await page.close();
  await closeChrome();
}

async function runCoarse() {
  const GPU_ARGS = ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--enable-gpu'];
  await launchChrome(GPU_ARGS);
  const page = await newPage();
  await page.enableDomains();
  const errors = [];
  page.on('Runtime.exceptionThrown', (e) => errors.push(`exception:${e.exceptionDetails?.text}`));
  page.on('Log.entryAdded', (e) => { if (e.entry.level === 'error') errors.push(`console:${e.entry.text}`); });
  await page.setViewport(390, 844, { dpr: 1, mobile: true, coarse: true });
  await page.navigate(URL, 1200);
  const mq = await page.evaluate(`({ fine: matchMedia('(hover: hover) and (pointer: fine)').matches, hover: matchMedia('(hover: hover)').matches, pointerFine: matchMedia('(pointer: fine)').matches })`);
  const geom = await page.evaluate(geometryExpr);
  await page.evaluate(`window.scrollTo(0, ${Math.round(geom.revealStart + geom.revealSpan + 20)})`);
  await waitFor(page, `document.querySelector('[data-mascot-journey]').dataset.mascotJourneyPhase === 'feature-grid-idle' && document.querySelector('[data-mascot-journey]').dataset.mascotJourneyFeatureGridHop === 'settled'`, 5000);
  await sleep(400);
  const centers = await page.evaluate(`(() => [...document.querySelectorAll('[data-feature-grid-card]')].map(c => { const r=c.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; }))()`);
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: centers[0].x, y: centers[0].y }] });
  await sleep(80);
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(600);
  const coarse = await page.evaluate(`(() => { const q=s=>document.querySelector(s); const fg=q('[data-feature-grid]'), bento=q('.bento'), l=q('[data-mascot-journey]'); return {
    fine: matchMedia('(hover: hover) and (pointer: fine)').matches,
    phase: l.dataset.mascotJourneyPhase,
    pointer: l.dataset.mascotJourneyFeatureGridPointer,
    card: l.dataset.mascotJourneyFeatureGridCard,
    fgAttention: fg.dataset.featureGridAttention,
    attention: l.dataset.mascotJourneyAttention,
    motionClass: fg.classList.contains('grid-motion'),
    loopClass: bento.classList.contains('ember-loop-on'),
    activeCount: document.querySelectorAll('[data-feature-grid-card].ember-active').length,
    gridOpacity: getComputedStyle(bento.querySelector('.card-grid')).opacity,
    gridDisplay: getComputedStyle(bento.querySelector('.card-grid')).display,
    roots: document.querySelectorAll('[data-mascot-journey-runtime] .lunes-runtime').length,
    canvases: document.querySelectorAll('[data-mascot-journey-runtime] canvas').length,
  }; })()`);
  check('coarse_pointer_no_ember_loop_or_hover_attention', mq.fine === false && coarse.fine === false && coarse.loopClass === false && coarse.activeCount === 0 && coarse.gridOpacity === '0' && coarse.pointer === 'neutral' && coarse.card === 'none' && coarse.fgAttention === 'none' && coarse.attention === 'neutral' && coarse.roots === 1 && coarse.canvases === 1, JSON.stringify({mq,coarse}));
  check('coarse_pointer_no_console_or_runtime_errors', errors.length === 0, JSON.stringify(errors));
  await page.screenshot(`${OUT}/cp05-mobile-coarse-first-card.png`);
  await page.close();
  await closeChrome();
}

try {
  const desktop = await runDesktop();
  await runResponsive('tablet', 768, 1024, false);
  await runResponsive('mobile', 390, 844, true);
  await runResize();
  await runCoarse();
  await runResponsive('tablet', 768, 1024, false);
  await runResponsive('mobile', 390, 844, true);
  const passed = results.filter((r) => r.pass).length;
  writeFileSync(`${OUT}/cp05-results.json`, JSON.stringify({ url: URL, timestamp: new Date().toISOString(), passed, total: results.length, desktop: { geometry: desktop.geom, requestsCount: desktop.requestsCount, coreAssets: desktop.coreAssets }, results }, null, 2));
  console.log(`\nCP05: ${passed}/${results.length} passed`);
  if (passed !== results.length) process.exitCode = 1;
} catch (err) {
  console.error('CP05 fatal', err);
  try { await closeChrome(); } catch {}
  process.exitCode = 1;
}
