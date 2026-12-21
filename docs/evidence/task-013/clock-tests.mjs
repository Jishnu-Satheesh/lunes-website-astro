import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import {
  EligiblePlaybackClock,
  STEP_DURATION_MS,
  TOTAL_DURATION_MS,
  getPlaybackPosition,
  getStepStartMs,
  resolvePlaybackAdvance,
} from '../../../src/lib/motion/how-it-works-clock.ts';

const results = { generatedAt: new Date().toISOString(), fixedFrameRates: [], checks: [] };
after(() => {
  writeFileSync(
    new URL('./clock-test-results.json', import.meta.url),
    JSON.stringify(results, null, 2),
  );
});

function record(name, detail) {
  results.checks.push({ name, pass: true, detail });
}

function makeSim(visibility = [true, true, true]) {
  const clock = new EligiblePlaybackClock();
  const events = { step: [], complete: 0 };
  const eventLog = [];
  function resolveAt(now, kind = 'frame') {
    if (!clock.isRunning) return null;
    const before = clock.totalElapsed;
    const res = resolvePlaybackAdvance(
      before,
      clock.peek(now),
      (stepIndex) => visibility[stepIndex],
    );
    if (res.heldAtBoundary) {
      clock.hold(res.totalElapsed);
      eventLog.push({ type: 'hold', kind, at: now, heldStep: res.heldStep, total: clock.totalElapsed });
      if (res.stepChanged) {
        events.step.push(res.position.step);
        eventLog.push({ type: 'step', kind, at: now, step: res.position.step, total: clock.totalElapsed, held: true });
      }
      return res;
    }
    if (res.completedNow) {
      clock.finish();
      events.complete += 1;
      eventLog.push({ type: 'complete', kind, at: now, total: clock.totalElapsed });
      return res;
    }
    clock.advance(now, res.totalElapsed);
    if (res.stepChanged) {
      events.step.push(res.position.step);
      eventLog.push({ type: 'step', kind, at: now, step: res.position.step, total: clock.totalElapsed });
    }
    return res;
  }
  function closeAt(now) {
    if (!clock.isRunning) return null;
    const res = resolveAt(now, 'close');
    if (res && !res.heldAtBoundary && !res.completedNow) clock.close(now);
    return res;
  }
  return { clock, events, eventLog, resolveAt, closeAt };
}

function simulateFixedFps(fps) {
  const sim = makeSim();
  sim.clock.open(0);
  let presentedAt = null;
  let frames = 0;
  for (let n = 1; n <= 100000; n += 1) {
    const timestamp = (n * 1000) / fps;
    frames += 1;
    const res = sim.resolveAt(timestamp);
    if (res?.completedNow) {
      presentedAt = timestamp;
      break;
    }
  }
  const frameInterval = 1000 / fps;
  return {
    fps,
    frameIntervalMs: Math.round(frameInterval * 1000) / 1000,
    logicalCompletionMs: sim.clock.totalElapsed,
    presentedCompletionFrameMs: presentedAt,
    presentationOverheadMs: Math.round((presentedAt - TOTAL_DURATION_MS) * 1000) / 1000,
    withinOneFrame: presentedAt >= TOTAL_DURATION_MS - 1e-6 && presentedAt <= TOTAL_DURATION_MS + frameInterval + 1e-6,
    framesToObserve: frames,
    stepEvents: [...sim.events.step],
    completionEvents: sim.events.complete,
    position: sim.clock.position(),
  };
}

test('position mapping derives step, local elapsed and progress from authoritative total', () => {
  assert.deepEqual(getPlaybackPosition(0), {
    totalElapsed: 0, step: 0, elapsed: 0, progress: 0, completed: false,
  });
  const near1 = getPlaybackPosition(4199.999);
  assert.equal(near1.step, 0);
  assert.ok(Math.abs(near1.elapsed - 4199.999) < 1e-9);
  assert.ok(Math.abs(near1.progress - 4199.999 / 12600) < 1e-12);
  assert.deepEqual(getPlaybackPosition(STEP_DURATION_MS), {
    totalElapsed: 4200, step: 1, elapsed: 0, progress: 1 / 3, completed: false,
  });
  const nearBoundary = getPlaybackPosition(8399.999);
  assert.equal(nearBoundary.step, 1);
  assert.ok(Math.abs(nearBoundary.elapsed - 4199.999) < 1e-9);
  assert.deepEqual(getPlaybackPosition(8400), {
    totalElapsed: 8400, step: 2, elapsed: 0, progress: 2 / 3, completed: false,
  });
  const nearComplete = getPlaybackPosition(12599.999);
  assert.equal(nearComplete.step, 2);
  assert.equal(nearComplete.completed, false);
  assert.ok(nearComplete.progress < 1);
  assert.deepEqual(getPlaybackPosition(12600), {
    totalElapsed: 12600, step: 2, elapsed: 4200, progress: 1, completed: true,
  });
  assert.deepEqual(getPlaybackPosition(99999), getPlaybackPosition(12600));
  assert.deepEqual(getPlaybackPosition(-5), getPlaybackPosition(0));
  assert.deepEqual(getPlaybackPosition(Number.NaN), getPlaybackPosition(0));
  record('position_mapping', {
    boundaries: [0, 4200, 8400, 12600].map((ms) => getPlaybackPosition(ms)),
  });
});

test('eligible clock accumulates only while open and resets anchor at boundaries', () => {
  const clock = new EligiblePlaybackClock();
  assert.equal(clock.isRunning, false);
  clock.open(100);
  clock.open(200); // already open: anchor unchanged
  assert.equal(clock.anchor, 100);
  assert.equal(clock.peek(150), 50);
  assert.equal(clock.totalElapsed, 0); // peek does not mutate
  assert.equal(clock.close(150), 50);
  assert.equal(clock.anchor, null);
  assert.equal(clock.isRunning, false);
  assert.equal(clock.close(900), 50); // closed interval cannot re-accumulate
  clock.open(300); // fresh anchor after resume
  assert.equal(clock.anchor, 300);
  assert.equal(clock.peek(250), 50); // negative delta cannot move backwards
  assert.equal(clock.advance(500), 250);
  assert.equal(clock.totalElapsed, 250);
  assert.equal(clock.anchor, 500);
  clock.hold(4200);
  assert.equal(clock.totalElapsed, 4200);
  assert.equal(clock.anchor, null);
  clock.setTotal(0);
  assert.equal(clock.totalElapsed, 0);
  assert.equal(clock.anchor, null);
  const finished = new EligiblePlaybackClock();
  finished.open(0);
  finished.finish();
  assert.equal(finished.totalElapsed, 12600);
  assert.equal(finished.isRunning, false);
  record('clock_interval_anchors', { verified: 'open/close/fresh-resume/hold/setTotal/finish' });
});

test('frame-rate independent completion for 60/30/15/10/5/4 fps', async (t) => {
  for (const fps of [60, 30, 15, 10, 5, 4]) {
    const row = simulateFixedFps(fps);
    results.fixedFrameRates.push(row);
    await t.test(`${fps}fps`, () => {
      assert.equal(row.logicalCompletionMs, 12600);
      assert.equal(row.position.completed, true);
      assert.equal(row.position.step, 2);
      assert.equal(row.position.elapsed, 4200);
      assert.equal(row.position.progress, 1);
      assert.deepEqual(row.stepEvents, [1, 2]);
      assert.equal(row.fps, fps);
      assert.equal(row.completionEvents, 1);
      assert.ok(row.withinOneFrame, `presentation overhead ${row.presentationOverheadMs}ms exceeds one frame (${row.frameIntervalMs}ms)`);
      record(`fixed_fps_${fps}`, row);
    });
  }
});

test('irregular frame intervals preserve authoritative elapsed time and single events', () => {
  const sim = makeSim();
  sim.clock.open(0);
  let t = 0;
  let i = 0;
  const deltas = [7, 41, 13, 120, 3, 87, 16, 250, 33, 5, 400, 61, 19, 700, 2, 130, 55, 310];
  let presentedAt = null;
  while (t < 14000) {
    t += deltas[i % deltas.length];
    i += 1;
    const res = sim.resolveAt(t);
    if (res?.completedNow) { presentedAt = t; break; }
  }
  assert.equal(sim.clock.totalElapsed, 12600);
  assert.equal(sim.clock.position().completed, true);
  assert.deepEqual(sim.events.step, [1, 2]);
  assert.equal(sim.events.complete, 1);
  assert.ok(presentedAt >= 12600 && presentedAt <= 12600 + Math.max(...deltas));
  const prevTotal = sim.clock.totalElapsed;
  assert.equal(sim.resolveAt(presentedAt + 5000), null);
  assert.equal(sim.clock.totalElapsed, prevTotal);
  assert.equal(sim.events.complete, 1);
  record('irregular_intervals', { presentedAt, events: sim.events, eventsLogLength: sim.eventLog.length });
});

test('long main-thread stalls and multiple crossed boundaries resolve final state once', () => {
  // Stall crossing one boundary: only final active step reaction emitted.
  const a = makeSim();
  a.clock.open(0);
  a.resolveAt(300);
  const resA = a.resolveAt(6000); // crosses 4200 into step 1
  assert.equal(resA.totalElapsed, 6000);
  assert.equal(resA.position.step, 1);
  assert.equal(resA.position.elapsed, 1800);
  assert.deepEqual(a.events.step, [1]);
  assert.equal(a.events.complete, 0);

  // Stall crossing two boundaries: jump 0 -> 2, only step 2 event (no stale step 1).
  const b = makeSim();
  b.clock.open(0);
  b.resolveAt(300);
  const resB = b.resolveAt(9000);
  assert.equal(resB.totalElapsed, 9000);
  assert.equal(resB.position.step, 2);
  assert.equal(resB.position.elapsed, 600);
  assert.deepEqual(b.events.step, [2]);
  assert.equal(b.events.complete, 0);
  assert.equal(b.eventLog.length, 1);

  // Stall from step 0 directly to completion: one genuine completion, no stale step events.
  const c = makeSim();
  c.clock.open(0);
  c.resolveAt(300);
  const resC = c.resolveAt(15000);
  assert.equal(resC.completedNow, true);
  assert.equal(c.clock.totalElapsed, 12600);
  assert.equal(c.clock.position().progress, 1);
  assert.equal(c.clock.position().step, 2);
  assert.deepEqual(c.events.step, []);
  assert.equal(c.events.complete, 1);
  assert.equal(c.eventLog.length, 1);
  record('stalls_and_multiple_boundaries', {
    oneBoundary: { total: resA.totalElapsed, step: resA.position.step, events: a.events },
    twoBoundaries: { total: resB.totalElapsed, step: resB.position.step, events: b.events },
    directCompletion: { total: resC.totalElapsed, events: c.events },
  });
});

test('pause during a delayed frame excludes post-pause time and resume uses a fresh interval', () => {
  const sim = makeSim();
  sim.clock.open(0);
  sim.resolveAt(1000);
  assert.equal(sim.clock.totalElapsed, 1000);
  // Pause event arrives before the delayed rAF callback; close at event time.
  sim.closeAt(1200);
  assert.equal(sim.clock.totalElapsed, 1200);
  assert.equal(sim.clock.isRunning, false);
  // A delayed frame after pause / during long paused period must not contribute.
  assert.equal(sim.resolveAt(3000), null);
  assert.equal(sim.resolveAt(12500), null);
  assert.equal(sim.clock.totalElapsed, 1200);
  assert.equal(sim.events.complete, 0);
  // Resume after long pause opens a fresh anchor at resume time only.
  sim.clock.open(20000);
  sim.resolveAt(20400);
  assert.equal(sim.clock.totalElapsed, 1600);
  assert.equal(sim.clock.anchor, 20400);
  assert.deepEqual(sim.events.step, []);
  record('pause_resume', { totalAfterPause: 1200, totalAfterResumeFrame: 1600 });
});

test('boundary crossing is resolved when closing an eligible interval at pause', () => {
  const sim = makeSim();
  sim.clock.open(0);
  sim.resolveAt(1000);
  sim.closeAt(5000); // crosses 4200 while step 1 is visible
  assert.equal(sim.clock.totalElapsed, 5000);
  assert.equal(sim.clock.position().step, 1);
  assert.equal(sim.clock.position().elapsed, 800);
  assert.equal(sim.clock.isRunning, false);
  assert.deepEqual(sim.events.step, [1]);
  assert.equal(sim.events.complete, 0);
  // Resuming cannot recover the gap between pause close and resume.
  sim.clock.open(9000);
  sim.resolveAt(9100);
  assert.equal(sim.clock.totalElapsed, 5100);
  record('close_boundary_resolution', { total: 5100, stepEvents: sim.events.step });
});

test('hidden-document and offscreen suspension accumulate no elapsed time', () => {
  for (const reason of ['hidden-document', 'offscreen-suspension']) {
    const sim = makeSim();
    sim.clock.open(0);
    sim.resolveAt(250);
    assert.equal(sim.clock.totalElapsed, 250);
    sim.closeAt(500); // visibility loss / offscreen eligibility boundary
    assert.equal(sim.clock.totalElapsed, 500);
    assert.equal(sim.clock.isRunning, false);
    // 10s ineligible: no rAF callbacks / no accumulation
    assert.equal(sim.resolveAt(10500), null);
    assert.equal(sim.clock.totalElapsed, 500);
    sim.clock.open(11000); // resume fresh interval
    sim.resolveAt(11250);
    assert.equal(sim.clock.totalElapsed, 750);
    assert.equal(sim.clock.anchor, 11250);
    record(`suspension_${reason}`, { totalAtBoundary: 500, totalAfterResume: 750, events: sim.events });
  }
});

test('mobile next-step visibility suspension stops at boundary and does not consume unseen time', () => {
  const visibility = [true, false, true];
  const sim = makeSim(visibility);
  sim.clock.open(0);
  sim.resolveAt(1000);
  const held = sim.resolveAt(5000); // late frame crosses into step index 1 (invisible)
  assert.equal(held.heldAtBoundary, true);
  assert.equal(held.heldStep, 1);
  assert.equal(held.totalElapsed, 4200);
  assert.equal(held.position.step, 1);
  assert.equal(held.position.elapsed, 0);
  assert.equal(held.position.progress, 1 / 3);
  assert.equal(sim.clock.totalElapsed, 4200);
  assert.equal(sim.clock.isRunning, false);
  assert.deepEqual(sim.events.step, [1]);
  assert.equal(sim.events.complete, 0);
  // Frames during suspension do nothing; unseen step 02 accumulates zero time.
  assert.equal(sim.resolveAt(6000), null);
  assert.equal(sim.resolveAt(7900), null);
  assert.equal(sim.clock.totalElapsed, 4200);
  // Scroll makes step 02 visible: fresh anchor at 8000 starts a new interval.
  visibility[1] = true;
  sim.clock.open(8000);
  sim.resolveAt(8500);
  assert.equal(sim.clock.totalElapsed, 4700);
  assert.equal(sim.clock.position().step, 1);
  assert.equal(sim.clock.position().elapsed, 500);
  // 4700 + (12000-8500) = 8200 (still step 1)
  const mid = sim.resolveAt(12000);
  assert.equal(mid.totalElapsed, 8200);
  assert.equal(mid.position.step, 1);
  // 4700 + (16500-8500) = 12700 -> clamps to completion at 12600, step 2 must be visible.
  const done = sim.resolveAt(16500);
  assert.equal(done.completedNow, true);
  assert.equal(sim.clock.totalElapsed, 12600);
  assert.equal(sim.clock.position().progress, 1);
  assert.equal(sim.clock.position().step, 2);
  // The final frame crossed both step 02 and completion: only completion fires,
  // so no stale intermediate step reaction is emitted.
  assert.deepEqual(sim.events.step, [1]);
  assert.equal(sim.events.complete, 1);

  // Cross two boundaries while step index 2 is invisible -> clamp at 8400.
  const sim2 = makeSim([true, true, false]);
  sim2.clock.open(0);
  sim2.resolveAt(4500); // step 1 normal
  const held2 = sim2.resolveAt(9000); // crosses step 2 start at 8400, invisible
  assert.equal(held2.heldAtBoundary, true);
  assert.equal(held2.heldStep, 2);
  assert.equal(held2.totalElapsed, 8400);
  assert.equal(held2.position.step, 2);
  assert.equal(held2.position.elapsed, 0);
  assert.equal(sim2.clock.isRunning, false);
  assert.deepEqual(sim2.events.step, [1, 2]);
  assert.equal(sim2.events.complete, 0);
  record('mobile_next_step_visibility', {
    held: { total: held.totalElapsed, step: held.position.step, heldStep: held.heldStep },
    afterResume: { total: sim.clock.totalElapsed, events: sim.events },
    heldUnseenLaterStep: { total: held2.totalElapsed, step: held2.position.step, heldStep: held2.heldStep },
  });
});

test('rapid scenario replacement resets clock without residual time', () => {
  const sim = makeSim();
  sim.clock.open(0);
  sim.resolveAt(1000);
  assert.equal(sim.clock.totalElapsed, 1000);
  for (const t of [1200, 1700, 2200, 2700, 3200, 3700]) {
    sim.clock.setTotal(0); // scenario replacement reset
    sim.clock.open(t); // new journey interval starts at replacement time
  }
  sim.resolveAt(3900);
  assert.equal(sim.clock.totalElapsed, 200);
  assert.equal(sim.clock.position().step, 0);
  assert.equal(sim.clock.position().elapsed, 200);
  assert.equal(sim.clock.position().progress, 200 / 12600);
  assert.deepEqual(sim.events.step, []);
  assert.equal(sim.events.complete, 0);
  record('rapid_scenario_replacement', { finalTotal: sim.clock.totalElapsed, progress: sim.clock.position().progress });
});

test('manual step selection, completion and replay', () => {
  const sim = makeSim();
  sim.clock.open(0);
  sim.resolveAt(5000);
  assert.equal(sim.clock.position().step, 1);
  // Manual caption selection at step index 2 starts from 8400ms and fresh anchor.
  sim.clock.setTotal(getStepStartMs(2));
  sim.clock.open(5200);
  assert.equal(sim.clock.totalElapsed, 8400);
  assert.equal(sim.clock.position().step, 2);
  assert.equal(sim.clock.position().elapsed, 0);
  assert.equal(sim.clock.position().progress, 2 / 3);
  sim.resolveAt(5400);
  assert.equal(sim.clock.totalElapsed, 8600);
  assert.equal(sim.clock.position().elapsed, 200);
  const done = sim.resolveAt(9400); // 5200 + 4200
  assert.equal(done.completedNow, true);
  assert.equal(sim.clock.totalElapsed, 12600);
  assert.equal(sim.clock.position().progress, 1);
  assert.equal(sim.events.complete, 1);
  assert.equal(sim.resolveAt(20000), null); // no auto replay / extra completion
  assert.equal(sim.events.complete, 1);
  // Replay resets to step 0 and starts fresh.
  sim.clock.setTotal(0);
  sim.clock.open(20000);
  sim.resolveAt(20200);
  assert.equal(sim.clock.totalElapsed, 200);
  assert.equal(sim.clock.position().step, 0);
  assert.equal(sim.clock.position().completed, false);
  assert.equal(sim.clock.position().progress, 200 / 12600);
  const done2 = sim.resolveAt(32600); // 20000 + 12600
  assert.equal(done2.completedNow, true);
  assert.equal(sim.clock.totalElapsed, 12600);
  assert.equal(sim.events.complete, 2);
  record('manual_step_completion_replay', {
    completionEvents: sim.events.complete,
    replayStart: { total: 8400, step: 2 },
    final: sim.clock.position(),
  });
});

test('reduced/off changes during playback stop static and never auto-resume on release', () => {
  const sim = makeSim();
  sim.clock.open(0);
  sim.resolveAt(1000);
  sim.resolveAt(5000);
  assert.equal(sim.clock.totalElapsed, 5000);
  assert.equal(sim.clock.position().step, 1);
  // Reduced mode change mid-playback resets local elapsed to active step start.
  const staticStep = sim.clock.position().step;
  sim.clock.setTotal(getStepStartMs(staticStep));
  assert.equal(sim.clock.totalElapsed, 4200);
  assert.equal(sim.clock.position().step, 1);
  assert.equal(sim.clock.position().elapsed, 0);
  assert.equal(sim.clock.position().completed, false);
  assert.equal(sim.clock.isRunning, false);
  assert.equal(sim.resolveAt(8000), null);
  // Release from reduced/off never auto-resumes: controller leaves clock closed.
  assert.equal(sim.clock.isRunning, false);
  assert.equal(sim.clock.totalElapsed, 4200);
  // Static manual step selection sets the corresponding third at zero local elapsed.
  sim.clock.setTotal(getStepStartMs(2));
  assert.equal(sim.clock.totalElapsed, 8400);
  assert.equal(sim.clock.position().progress, 2 / 3);
  assert.equal(sim.clock.position().completed, false);
  assert.equal(sim.clock.isRunning, false);
  // Explicit playback after release starts a fresh interval from the retained total.
  sim.clock.open(12000);
  sim.resolveAt(12500);
  assert.equal(sim.clock.totalElapsed, 8900);
  assert.equal(sim.clock.position().step, 2);
  assert.equal(sim.clock.position().elapsed, 500);
  record('reduced_mode_changes', { staticTotal: 4200, afterReleaseTotal: 8900 });
});

test('completed state holds and cannot emit another completion', () => {
  const sim = makeSim();
  sim.clock.open(0);
  const done = sim.resolveAt(12600);
  assert.equal(done.completedNow, true);
  assert.equal(sim.clock.totalElapsed, 12600);
  assert.equal(sim.clock.position().step, 2);
  assert.equal(sim.clock.position().progress, 1);
  assert.equal(sim.clock.isRunning, false);
  assert.equal(sim.events.complete, 1);
  assert.equal(sim.resolveAt(50000), null);
  assert.equal(sim.clock.totalElapsed, 12600);
  assert.equal(sim.clock.position().step, 2);
  assert.equal(sim.clock.position().progress, 1);
  assert.equal(sim.events.complete, 1);
  record('completion_hold', { completionEvents: sim.events.complete, final: sim.clock.position() });
});
