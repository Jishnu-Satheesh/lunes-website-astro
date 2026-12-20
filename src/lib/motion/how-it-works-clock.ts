/**
 * Local logical playback clock for the How It Works walkthrough.
 *
 * Logical playback time is accumulated from monotonic timestamps only while
 * playback is eligible. Visual interpolation is intentionally not part of this
 * module; Ember Fill, the active step and completion all derive from the single
 * authoritative logical total below.
 *
 * No production diagnostic controls are exposed from this module.
 */

export const STEP_DURATION_MS = 4200;
export const STEP_COUNT = 3;
export const TOTAL_DURATION_MS = STEP_DURATION_MS * STEP_COUNT;

export interface PlaybackPosition {
  /** Authoritative total eligible elapsed time, clamped to [0, 12600]. */
  totalElapsed: number;
  /** Active step index 0..2 (always 2 once completed). */
  step: number;
  /** Local elapsed time within the active step, 0..4200. */
  elapsed: number;
  /** totalElapsed / 12600, clamped to [0, 1]; exactly 1 on completion. */
  progress: number;
  completed: boolean;
}

export interface PlaybackResolution {
  /** Final logical total after any boundary visibility hold. */
  totalElapsed: number;
  position: PlaybackPosition;
  /** True when the resolved active step index differs from the previous step. */
  stepChanged: boolean;
  /** True on the frame that crosses 12,600ms. */
  completedNow: boolean;
  /** True when a newly active step was not visible and time stopped at its start. */
  heldAtBoundary: boolean;
  /** Step index at which playback held, or null. */
  heldStep: number | null;
  /** Step-start boundaries (1 or 2) crossed by the candidate, in order. */
  crossedSteps: number[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/**
 * Derive the active step, local step time and fill progress from the single
 * authoritative logical elapsed total.
 */
export function getPlaybackPosition(totalElapsedMs: number): PlaybackPosition {
  const total = clamp(Number.isFinite(totalElapsedMs) ? totalElapsedMs : 0, 0, TOTAL_DURATION_MS);
  if (total >= TOTAL_DURATION_MS) {
    return {
      totalElapsed: TOTAL_DURATION_MS,
      step: STEP_COUNT - 1,
      elapsed: STEP_DURATION_MS,
      progress: 1,
      completed: true,
    };
  }
  const step = Math.min(STEP_COUNT - 1, Math.floor(total / STEP_DURATION_MS));
  const elapsed = total - step * STEP_DURATION_MS;
  return {
    totalElapsed: total,
    step,
    elapsed,
    progress: total / TOTAL_DURATION_MS,
    completed: false,
  };
}

/** Start timestamp of a step's third of the journey (step 0/1/2 -> 0/4200/8400). */
export function getStepStartMs(stepIndex: number): number {
  return clamp(Math.floor(stepIndex), 0, STEP_COUNT - 1) * STEP_DURATION_MS;
}

/**
 * Resolve a candidate logical advance against step boundaries.
 *
 * A delayed frame may cross one or both step boundaries. Whenever a boundary
 * into step 1 or step 2 is crossed, the newly active step is checked for
 * visibility. If it is not visible, logical time is clamped exactly to that
 * boundary's start and flagged so the controller can suspend and wait for
 * visibility instead of consuming time for an unseen step.
 */
export function resolvePlaybackAdvance(
  currentTotalMs: number,
  candidateTotalMs: number,
  isStepVisible: (stepIndex: number) => boolean,
): PlaybackResolution {
  const current = getPlaybackPosition(currentTotalMs);
  const candidateClamped = clamp(
    Number.isFinite(candidateTotalMs) ? candidateTotalMs : current.totalElapsed,
    current.totalElapsed,
    TOTAL_DURATION_MS,
  );
  if (current.completed || candidateClamped <= current.totalElapsed) {
    return {
      totalElapsed: current.totalElapsed,
      position: current,
      stepChanged: false,
      completedNow: false,
      heldAtBoundary: false,
      heldStep: null,
      crossedSteps: [],
    };
  }

  const candidate = getPlaybackPosition(candidateClamped);
  const crossedSteps: number[] = [];
  for (let stepIndex = current.step + 1; stepIndex <= STEP_COUNT - 1; stepIndex += 1) {
    const boundary = stepIndex * STEP_DURATION_MS;
    if (candidateClamped >= boundary) crossedSteps.push(stepIndex);
  }

  for (const stepIndex of crossedSteps) {
    if (isStepVisible(stepIndex)) continue;
    const heldTotal = stepIndex * STEP_DURATION_MS;
    const position = getPlaybackPosition(heldTotal);
    return {
      totalElapsed: heldTotal,
      position,
      stepChanged: position.step !== current.step,
      completedNow: false,
      heldAtBoundary: true,
      heldStep: stepIndex,
      crossedSteps,
    };
  }

  return {
    totalElapsed: candidateClamped,
    position: candidate,
    stepChanged: candidate.step !== current.step,
    completedNow: candidate.completed && !current.completed,
    heldAtBoundary: false,
    heldStep: null,
    crossedSteps,
  };
}

/**
 * Eligible-time accumulator. `open` starts a fresh timing interval only when
 * none is active; `close` commits elapsed time and clears the anchor. Callers
 * close at every pause/suspension/visibility/eligibility boundary and reopen
 * with a fresh anchor on resume.
 */
export class EligiblePlaybackClock {
  private totalElapsedMs = 0;
  private anchorMs: number | null = null;
  private readonly totalDurationMs: number;

  constructor(totalDurationMs: number = TOTAL_DURATION_MS) {
    this.totalDurationMs = totalDurationMs;
  }

  get totalElapsed(): number {
    return this.totalElapsedMs;
  }

  get isRunning(): boolean {
    return this.anchorMs !== null;
  }

  get anchor(): number | null {
    return this.anchorMs;
  }

  position(): PlaybackPosition {
    return getPlaybackPosition(this.totalElapsedMs);
  }

  /** Hard-set the logical position (manual step/scenario/reduced-mode resets). */
  setTotal(totalMs: number): void {
    this.totalElapsedMs = clamp(totalMs, 0, this.totalDurationMs);
    this.anchorMs = null;
  }

  reset(): void {
    this.totalElapsedMs = 0;
    this.anchorMs = null;
  }

  open(nowMs: number): void {
    if (this.anchorMs === null) this.anchorMs = nowMs;
  }

  /** Commit elapsed time since the anchor and close the interval. */
  close(nowMs: number): number {
    if (this.anchorMs !== null) {
      const delta = Math.max(0, nowMs - this.anchorMs);
      this.totalElapsedMs = clamp(
        this.totalElapsedMs + delta,
        0,
        this.totalDurationMs,
      );
      this.anchorMs = null;
    }
    return this.totalElapsedMs;
  }

  /** Non-mutating candidate total if the active interval closed at nowMs. */
  peek(nowMs: number): number {
    if (this.anchorMs === null) return this.totalElapsedMs;
    const delta = Math.max(0, nowMs - this.anchorMs);
    return clamp(this.totalElapsedMs + delta, 0, this.totalDurationMs);
  }

  /** Accept a resolved logical advance and keep the interval open at nowMs. */
  advance(nowMs: number, resolvedTotalMs?: number): number {
    const nextTotal = resolvedTotalMs ?? this.peek(nowMs);
    this.totalElapsedMs = clamp(nextTotal, 0, this.totalDurationMs);
    this.anchorMs = nowMs;
    return this.totalElapsedMs;
  }

  /** Clamp at a boundary and close the interval so playback suspends. */
  hold(totalMs: number): void {
    this.totalElapsedMs = clamp(totalMs, 0, this.totalDurationMs);
    this.anchorMs = null;
  }

  /** Pin completion to the exact total and close the interval. */
  finish(): void {
    this.totalElapsedMs = this.totalDurationMs;
    this.anchorMs = null;
  }
}
