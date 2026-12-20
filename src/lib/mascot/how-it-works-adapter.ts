/**
 * Narrow host bridge between the How It Works walkthrough and the single
 * page-level mascot journey controller.
 *
 * The walkthrough controller owns progressive enhancement, scenario/step
 * selection, eligible elapsed time, playback intent, accessible descriptions
 * and scoped reaction events. It exposes cached local geometry (guide anchor,
 * selector occlusion plane, active step and selected scenario bounds) through
 * this adapter so the journey controller (sole owner of the one MascotRuntime,
 * transforms, clipping, gaze/expression and arrival hops) can guide the mascot
 * without duplicating walkthrough state or reading layout on the hot path.
 */

import type { MotionMode } from '../motion/types';

export type HowItWorksMascotState =
  | 'static'
  | 'loading'
  | 'live'
  | 'fallback'
  | 'runtime-fallback';

export type HowItWorksEventType = 'scenario' | 'step' | 'complete' | 'geometry';

export type HowItWorksEventSource =
  | 'init'
  | 'click'
  | 'keyboard'
  | 'playback'
  | 'replay';

export interface HowItWorksGeometry {
  vw: number;
  vh: number;
  mobile: boolean;
  headerClearance: number;
  sectionDocTop: number;
  sectionDocBottom: number;
  workflowDocTop: number;
  workflowDocBottom: number;
  /** Scenario-selector region; its upper edge is the guide occlusion plane. */
  selectorDocTop: number;
  selectorDocBottom: number;
  selectorDocLeft: number;
  selectorDocRight: number;
  selectorWidth: number;
  /** Guide anchor box above the selector (CSS-sized 96px / 72px visible width). */
  anchorDocLeft: number;
  anchorDocTop: number;
  anchorDocRight: number;
  anchorDocBottom: number;
  anchorWidth: number;
  anchorHeight: number;
  /** Guide visible silhouette width for the live square framing (96 / 72px). */
  guideVisibleWidth: number;
  /** Active step element bounds (used for eligibility/visibility). */
  activeStepDocTop: number;
  activeStepDocBottom: number;
  activeStepHeight: number;
  /** Active step demonstration surface bounds (gaze target). */
  activeDemoDocLeft: number;
  activeDemoDocTop: number;
  activeDemoDocRight: number;
  activeDemoDocBottom: number;
  activeDemoWidth: number;
  activeDemoHeight: number;
  /** Selected scenario button bounds (scenario-change glance target). */
  selectedScenarioDocLeft: number;
  selectedScenarioDocTop: number;
  selectedScenarioDocRight: number;
  selectedScenarioDocBottom: number;
  selectedScenarioWidth: number;
  selectedScenarioHeight: number;
}

export interface HowItWorksStateSnapshot {
  scenario: number;
  step: number;
  elapsed: number;
  progress: number;
  /** Desired playback intent (user/auto start, retained through suspension). */
  intent: boolean;
  /** Elapsed time is actively advancing (eligible, visible, active step). */
  playing: boolean;
  /** Intent retained but playback temporarily ineligible (reason below). */
  suspended: boolean;
  /** Explicit pause by selecting the current playing scenario. */
  userPaused: boolean;
  completed: boolean;
  motionMode: MotionMode;
  sharedPaused: boolean;
  activeStepVisible: boolean;
  /** Monotonic meaningful state sequence (0 before the first change). */
  sequence: number;
}

export interface HowItWorksAdapterEvent {
  type: HowItWorksEventType;
  /** Monotonic meaningful sequence (0 for geometry-only notifications). */
  sequence: number;
  scenario: number;
  step: number;
  source: HowItWorksEventSource;
  changedAt: number;
  completed: boolean;
}

export interface HowItWorksAdapter {
  readonly section: HTMLElement;
  /** Scenario-selector region; its upper edge is the guide occlusion plane. */
  readonly selector: HTMLElement;
  /** Decorative guide anchor above the selector region. */
  readonly anchor: HTMLElement;
  /** Cached local geometry; invalidated on resize/font/layout/breakpoint/state. */
  getGeometry(): HowItWorksGeometry | null;
  invalidateGeometry(): void;
  /** Viewport rect of the active step demonstration surface (gaze target). */
  getActiveStepDemoRect(): DOMRect | null;
  /** Viewport rect of the selected scenario button (glance target). */
  getSelectedScenarioRect(): DOMRect | null;
  getState(): Readonly<HowItWorksStateSnapshot>;
  setMascotState(state: HowItWorksMascotState): void;
  setJourneyState(phase: string | null, live: boolean): void;
  subscribe(listener: (event: HowItWorksAdapterEvent) => void): () => void;
}

let activeHowItWorksAdapter: HowItWorksAdapter | null = null;

export function registerHowItWorksAdapter(
  adapter: HowItWorksAdapter,
): () => void {
  activeHowItWorksAdapter = adapter;
  window.dispatchEvent(new Event('lunes:how-it-works-ready'));
  return () => {
    if (activeHowItWorksAdapter === adapter) activeHowItWorksAdapter = null;
  };
}

export function getHowItWorksAdapter(): HowItWorksAdapter | null {
  return activeHowItWorksAdapter;
}
