/**
 * How It Works (Concept 03) walkthrough controller.
 *
 * Owns progressive enhancement, scenario/step selection, Ember Fill progress,
 * eligible-time playback, completion state, one-time desktop first-entry
 * autoplay, visibility/suspension gating, accessible descriptions/status and
 * scoped mascot reaction events. The single page-level MascotRuntime remains
 * owned by mascot-journey-controller.ts; this controller only registers the
 * narrow How It Works adapter.
 */

import { getHeroMotion } from './hero-motion';
import type { MotionCoordinator } from './motion-coordinator';
import type { MotionMode, MotionSnapshot } from './types';
import {
  registerHowItWorksAdapter,
  type HowItWorksAdapter,
  type HowItWorksAdapterEvent,
  type HowItWorksEventSource,
  type HowItWorksEventType,
  type HowItWorksGeometry,
  type HowItWorksMascotState,
  type HowItWorksStateSnapshot,
} from '../mascot/how-it-works-adapter';
import {
  EligiblePlaybackClock,
  getPlaybackPosition,
  getStepStartMs,
  resolvePlaybackAdvance,
  type PlaybackPosition,
} from './how-it-works-clock';

const TABLIST_LABEL = 'AI Discovery & Marketing journeys';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
const MOBILE_QUERY = '(max-width: 640px)';
const LAYOUT_QUERY = '(max-width: 1000px)';

interface ModeState {
  mode: MotionMode;
  paused: boolean;
  documentVisible: boolean;
}

export interface HowItWorksController {
  readonly section: HTMLElement;
  dispose(): void;
}

function setData(element: HTMLElement, key: string, value: string): void {
  const dataset = element.dataset as Record<string, string | undefined>;
  if (dataset[key] !== value) dataset[key] = value;
}

function setAttributeIfChanged(
  element: Element,
  name: string,
  value: string,
): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function mirrorScopedAttributes(source: HTMLElement, target: HTMLElement): void {
  for (const attribute of Array.from(source.attributes)) {
    if (attribute.name.startsWith('data-astro-cid')) {
      target.setAttribute(attribute.name, attribute.value);
    }
  }
}

function readFallbackState(): ModeState {
  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const raw = root.dataset.motion;
  const mode: MotionMode = reduceQuery.matches
    ? 'reduced'
    : raw === 'off'
      ? 'off'
      : raw === 'quiet'
        ? 'quiet'
        : 'expressive';
  return {
    mode,
    paused: root.dataset.motionPaused === 'true',
    documentVisible: !document.hidden,
  };
}

function fromSnapshot(snapshot: Readonly<MotionSnapshot>): ModeState {
  return {
    mode: snapshot.motionMode,
    paused: snapshot.paused,
    documentVisible: snapshot.documentVisible && !document.hidden,
  };
}

let activeHowItWorks: HowItWorksController | null = null;

export function initHowItWorks(): HowItWorksController {
  if (activeHowItWorks && activeHowItWorks.section.isConnected) {
    return activeHowItWorks;
  }
  if (activeHowItWorks) {
    activeHowItWorks.dispose();
  }

  const foundSection = document.querySelector<HTMLElement>('[data-how-it-works]');
  if (!foundSection) {
    return { section: document.createElement('section'), dispose() {} };
  }
  const section: HTMLElement = foundSection;

  const workflow = section.querySelector<HTMLElement>('[data-how-workflow]');
  const scenarios = section.querySelector<HTMLElement>('[data-how-scenarios]');
  const guide = section.querySelector<HTMLElement>('[data-how-guide]');
  const scenarioList = section.querySelector<HTMLElement>('[data-how-scenario-list]');
  const stage = section.querySelector<HTMLElement>('[data-how-stage]');
  const panels = Array.from(section.querySelectorAll<HTMLElement>('[data-how-panel]'));
  const help = section.querySelector<HTMLElement>('[data-how-help]');
  const status = section.querySelector<HTMLElement>('[data-how-status]');
  const actions = section.querySelector<HTMLElement>('[data-how-actions]');

  if (
    !workflow ||
    !scenarios ||
    !guide ||
    !scenarioList ||
    !stage ||
    !help ||
    !status ||
    !actions ||
    panels.length === 0
  ) {
    setData(section, 'howReady', 'false');
    return { section, dispose() {} };
  }

  const stepEls = panels.map((panel) =>
    Array.from(panel.querySelectorAll<HTMLElement>('[data-how-step]')),
  );
  const demoEls = panels.map((panel) =>
    Array.from(panel.querySelectorAll<HTMLElement>('[data-how-demo]')),
  );
  const captionEls = panels.map((panel) =>
    Array.from(panel.querySelectorAll<HTMLElement>('[data-how-caption]')),
  );

  if (
    stepEls.some((steps) => steps.length === 0) ||
    demoEls.some((demos) => demos.length === 0) ||
    captionEls.some((captions) => captions.length === 0) ||
    stepEls.some((steps, i) => steps.length !== captionEls[i].length || steps.length !== demoEls[i].length)
  ) {
    setData(section, 'howReady', 'false');
    return { section, dispose() {} };
  }

  let disposed = false;
  let scenario = 0;
  let step = 0;
  let elapsed = 0;
  let completed = false;
  let intent = false;
  let pausedByUser = false;
  let sequence = 0;
  let rafId = 0;
  const playbackClock = new EligiblePlaybackClock();

  let modeState: ModeState = readFallbackState();
  let coordinatorRef: MotionCoordinator | null = null;
  let unsubscribeCoordinator: (() => void) | null = null;
  let unregisterAdapter: (() => void) | null = null;

  let geometryCache: HowItWorksGeometry | null = null;
  let workflowIntersecting = false;
  let autoplayDecided = false;
  let autoplayPending = false;
  let autoplayState = 'idle';

  let layoutObserver: ResizeObserver | null = null;
  let intersectionObserver: IntersectionObserver | null = null;
  let mutationObserver: MutationObserver | null = null;
  let headerObserver: MutationObserver | null = null;
  let headerElement: HTMLElement | null = null;

  let stageMinHeightApplied = '';
  let lastStatusText = '';
  let lastProgressValues = [Number.NaN, Number.NaN, Number.NaN];

  const tabs: HTMLButtonElement[] = [];
  const actionSpans: HTMLElement[] = [];
  const captionButtons: HTMLButtonElement[][] = [];
  const captionOriginals: HTMLElement[][] = [];

  const journeyNames: string[] = [];
  const journeySupports: string[] = [];
  const stepTitles: string[][] = [];
  const stepNums: string[][] = [];
  const stepDescriptions: string[][] = [];

  const subscribers = new Set<(event: HowItWorksAdapterEvent) => void>();
  const stateSnapshot: HowItWorksStateSnapshot = {
    scenario: 0,
    step: 0,
    elapsed: 0,
    progress: 0,
    intent: false,
    playing: false,
    suspended: false,
    userPaused: false,
    completed: false,
    motionMode: modeState.mode,
    sharedPaused: false,
    activeStepVisible: false,
    sequence: 0,
  };

  const isManualMode = (): boolean =>
    modeState.mode === 'reduced' || modeState.mode === 'off';

  function syncPlaybackFromClock(): PlaybackPosition {
    const position = playbackClock.position();
    step = position.step;
    elapsed = position.elapsed;
    completed = position.completed;
    return position;
  }

  const computeProgress = (): number =>
    getPlaybackPosition(playbackClock.totalElapsed).progress;

  const notify = (event: HowItWorksAdapterEvent): void => {
    if (disposed) return;
    for (const listener of subscribers) {
      try {
        listener(event);
      } catch {
        /* one host listener must not break walkthrough usability */
      }
    }
  };

  // --- DOM enhancement: extract static copy before replacing captions -------

  panels.forEach((panel, i) => {
    const titleEl = panel.querySelector<HTMLElement>('[data-how-journey-title]');
    const supportEl = panel.querySelector<HTMLElement>('[data-how-journey-support]');
    journeyNames[i] = titleEl?.textContent?.trim() || panel.getAttribute('aria-label') || `Journey ${i + 1}`;
    journeySupports[i] = supportEl?.textContent?.trim() || '';
    stepTitles[i] = [];
    stepNums[i] = [];
    stepDescriptions[i] = [];
    stepEls[i].forEach((stepEl, j) => {
      const numEl = stepEl.querySelector<HTMLElement>('.how-num');
      const titleElLocal = stepEl.querySelector<HTMLElement>('.how-caption strong');
      const copyEl = stepEl.querySelector<HTMLElement>('.how-step-copy');
      const num = numEl?.textContent?.trim() || String(j + 1).padStart(2, '0');
      let title = '';
      if (titleElLocal) {
        // Title is the strong element's text without the number chip.
        const clone = titleElLocal.cloneNode(true) as HTMLElement;
        clone.querySelector('.how-num')?.remove();
        title = clone.textContent?.trim() || '';
      }
      stepNums[i][j] = num;
      stepTitles[i][j] = title;
      stepDescriptions[i][j] = copyEl?.textContent?.trim() || '';
      if (copyEl) {
        if (!copyEl.id) copyEl.id = `how-step-copy-${i}-${j}`;
      }
    });
  });

  // --- Build scenario tablist, panel ARIA and caption controls --------------

  scenarioList.replaceChildren();
  actions.replaceChildren();
  const panelHeaders: Array<{ el: HTMLElement; hadAriaHidden: boolean }> = [];

  panels.forEach((panel, i) => {
    if (!panel.id) panel.id = `how-scenario-panel-${i}`;
    const tabId = `how-scenario-tab-${i}`;
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = tabId;
    tab.className = 'how-scenario';
    mirrorScopedAttributes(section, tab);
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.setAttribute('aria-selected', 'false');
    tab.tabIndex = -1;
    tab.dataset.howScenario = String(i);
    const strong = document.createElement('strong');
    strong.textContent = journeyNames[i];
    mirrorScopedAttributes(section, strong);
    const small = document.createElement('small');
    small.textContent = journeySupports[i];
    mirrorScopedAttributes(section, small);
    tab.append(strong, document.createTextNode(' '), small);

    const action = document.createElement('span');
    action.id = `how-scenario-action-${i}`;
    action.textContent = '';
    actions.append(action);
    tab.setAttribute('aria-describedby', action.id);
    actionSpans.push(action);
    tabs.push(tab);
    scenarioList.append(tab);

    const header = panel.querySelector<HTMLElement>('.how-panel-head');
    if (header) {
      panelHeaders.push({ el: header, hadAriaHidden: header.hasAttribute('aria-hidden') });
      header.setAttribute('aria-hidden', 'true');
    }

    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabId);

    tab.addEventListener('click', onTabClick);
    tab.addEventListener('keydown', onTabKeyDown);
  });

  panels.forEach((panel, i) => {
    void panel;
    captionButtons[i] = [];
    captionOriginals[i] = [];
    stepEls[i].forEach((stepEl, j) => {
      const caption = stepEl.querySelector<HTMLElement>('[data-how-caption]');
      if (!caption) return;
      captionOriginals[i][j] = caption;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = caption.className;
      mirrorScopedAttributes(section, button);
      button.dataset.howCaption = '';
      button.setAttribute('aria-label', `${stepNums[i][j]} ${stepTitles[i][j]}`);
      const copyId = stepEl.querySelector<HTMLElement>('.how-step-copy')?.id;
      if (copyId) button.setAttribute('aria-describedby', copyId);
      while (caption.firstChild) button.append(caption.firstChild);
      caption.replaceWith(button);
      captionButtons[i][j] = button;
      button.addEventListener('click', onCaptionClick);
    });
  });

  scenarioList.hidden = false;
  scenarioList.setAttribute('role', 'tablist');
  scenarioList.setAttribute('aria-label', TABLIST_LABEL);
  scenarioList.setAttribute('aria-describedby', 'how-journey-help');
  scenarioList.setAttribute('aria-orientation', 'vertical');
  help.hidden = false;
  section.classList.add('how-enhanced');
  setData(section, 'howReady', 'true');

  function onTabClick(event: Event): void {
    if (disposed) return;
    const button = event.currentTarget as HTMLButtonElement | null;
    if (!button) return;
    const index = tabs.indexOf(button);
    if (index < 0) return;
    const source: HowItWorksEventSource =
      (event as MouseEvent).detail === 0 ? 'keyboard' : 'click';
    selectScenario(index, source);
  }

  function onCaptionClick(event: Event): void {
    if (disposed) return;
    const button = event.currentTarget as HTMLButtonElement | null;
    if (!button) return;
    let targetScenario = -1;
    let targetStep = -1;
    for (let i = 0; i < captionButtons.length; i += 1) {
      const j = captionButtons[i]?.indexOf(button) ?? -1;
      if (j >= 0) {
        targetScenario = i;
        targetStep = j;
        break;
      }
    }
    if (targetScenario < 0 || targetStep < 0) return;
    if (targetScenario !== scenario) {
      // A caption belongs to its visible panel; if DOM/state were ever out of
      // sync, resolve to that scenario's step explicitly without stale state.
      scenario = targetScenario;
    }
    const source: HowItWorksEventSource =
      (event as MouseEvent).detail === 0 ? 'keyboard' : 'click';
    selectStep(targetStep, source);
  }

  function onTabKeyDown(event: KeyboardEvent): void {
    if (
      disposed ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    const button = event.currentTarget as HTMLButtonElement | null;
    if (!button) return;
    const current = tabs.indexOf(button);
    if (current < 0) return;
    const count = tabs.length;
    let next: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = (current + 1) % count;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (current + count - 1) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (next === scenario) {
      tabs[next]?.focus({ preventScroll: true });
      return;
    }
    selectScenario(next, 'keyboard');
    tabs[next]?.focus({ preventScroll: true });
  }

  // --- Geometry cache and adapter -------------------------------------------

  function computeGeometry(stepOverride: number = step): HowItWorksGeometry | null {
    if (disposed) return null;
    if (stepOverride === step && geometryCache) return geometryCache;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const sectionRect = section.getBoundingClientRect();
    const workflowRect = workflow!.getBoundingClientRect();
    const selectorRect = scenarios!.getBoundingClientRect();
    const anchorRect = guide!.getBoundingClientRect();
    if (
      sectionRect.width <= 0 ||
      selectorRect.width <= 0 ||
      anchorRect.width <= 0 ||
      anchorRect.height <= 0
    ) {
      return null;
    }
    let headerClearance = vw <= 640 ? 64 : 80;
    if (headerElement) {
      const rect = headerElement.getBoundingClientRect();
      if (rect.height > 0) headerClearance = Math.max(0, rect.bottom);
    }
    const activeStep = stepEls[scenario]?.[stepOverride] ?? null;
    const activeDemo = demoEls[scenario]?.[stepOverride] ?? null;
    const selectedTab = tabs[scenario] ?? null;
    const stepRect = activeStep?.getBoundingClientRect();
    const demoRect = activeDemo?.getBoundingClientRect();
    const tabRect = selectedTab?.getBoundingClientRect();
    const mobile = window.matchMedia(MOBILE_QUERY).matches;
    const geometry: HowItWorksGeometry = {
      vw,
      vh,
      mobile,
      headerClearance,
      sectionDocTop: sectionRect.top + scrollY,
      sectionDocBottom: sectionRect.bottom + scrollY,
      workflowDocTop: workflowRect.top + scrollY,
      workflowDocBottom: workflowRect.bottom + scrollY,
      selectorDocTop: selectorRect.top + scrollY,
      selectorDocBottom: selectorRect.bottom + scrollY,
      selectorDocLeft: selectorRect.left + scrollX,
      selectorDocRight: selectorRect.right + scrollX,
      selectorWidth: selectorRect.width,
      anchorDocLeft: anchorRect.left + scrollX,
      anchorDocTop: anchorRect.top + scrollY,
      anchorDocRight: anchorRect.right + scrollX,
      anchorDocBottom: anchorRect.bottom + scrollY,
      anchorWidth: anchorRect.width,
      anchorHeight: anchorRect.height,
      guideVisibleWidth: anchorRect.width,
      activeStepDocTop: stepRect ? stepRect.top + scrollY : 0,
      activeStepDocBottom: stepRect ? stepRect.bottom + scrollY : 0,
      activeStepHeight: stepRect ? stepRect.height : 0,
      activeDemoDocLeft: demoRect ? demoRect.left + scrollX : 0,
      activeDemoDocTop: demoRect ? demoRect.top + scrollY : 0,
      activeDemoDocRight: demoRect ? demoRect.right + scrollX : 0,
      activeDemoDocBottom: demoRect ? demoRect.bottom + scrollY : 0,
      activeDemoWidth: demoRect ? demoRect.width : 0,
      activeDemoHeight: demoRect ? demoRect.height : 0,
      selectedScenarioDocLeft: tabRect ? tabRect.left + scrollX : 0,
      selectedScenarioDocTop: tabRect ? tabRect.top + scrollY : 0,
      selectedScenarioDocRight: tabRect ? tabRect.right + scrollX : 0,
      selectedScenarioDocBottom: tabRect ? tabRect.bottom + scrollY : 0,
      selectedScenarioWidth: tabRect ? tabRect.width : 0,
      selectedScenarioHeight: tabRect ? tabRect.height : 0,
    };
    if (stepOverride === step) geometryCache = geometry;
    return geometry;
  }

  const invalidateGeometry = (): void => {
    geometryCache = null;
  };

  function isStepVisible(stepIndex: number): boolean {
    const geometry = computeGeometry(stepIndex);
    if (!geometry || geometry.activeStepHeight <= 0) return false;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const top = geometry.activeStepDocTop - scrollY;
    const bottom = geometry.activeStepDocBottom - scrollY;
    return (
      bottom > geometry.headerClearance + 12 &&
      top < geometry.vh - 36
    );
  }

  function isActiveStepVisible(): boolean {
    return isStepVisible(step);
  }

  function getActiveStepRectFromCache(): DOMRect | null {
    const geometry = computeGeometry();
    if (!geometry || geometry.activeStepHeight <= 0) return null;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    return new DOMRect(
      geometry.activeDemoDocLeft - scrollX,
      geometry.activeDemoDocTop - scrollY,
      geometry.activeDemoWidth,
      geometry.activeDemoHeight,
    );
  }

  function getSelectedScenarioRectFromCache(): DOMRect | null {
    const geometry = computeGeometry();
    if (!geometry || geometry.selectedScenarioWidth <= 0) return null;
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    return new DOMRect(
      geometry.selectedScenarioDocLeft - scrollX,
      geometry.selectedScenarioDocTop - scrollY,
      geometry.selectedScenarioWidth,
      geometry.selectedScenarioHeight,
    );
  }

  function getAdapterGeometry(): HowItWorksGeometry | null {
    return disposed ? null : computeGeometry();
  }

  function getStateSnapshot(): Readonly<HowItWorksStateSnapshot> {
    return stateSnapshot;
  }

  // --- Progress / focus / ARIA state ---------------------------------------

  function syncProgressVisual(): void {
    if (disposed) return;
    const progress = computeProgress();
    for (let i = 0; i < tabs.length; i += 1) {
      const value = i === scenario ? progress : 0;
      const rounded = Number(value.toFixed(5));
      if (lastProgressValues[i] !== rounded) {
        lastProgressValues[i] = rounded;
        tabs[i].style.setProperty('--how-progress', rounded.toFixed(5));
      }
    }
  }

  function syncActionDescriptions(): void {
    if (disposed) return;
    const manual = isManualMode();
    for (let i = 0; i < tabs.length; i += 1) {
      let text: string;
      if (i !== scenario) {
        text = 'Select this journey from step 01.';
      } else if (manual) {
        text = 'Motion static. This journey is selected.';
      } else if (completed) {
        text = 'Complete. Activate to replay from step 01.';
      } else if (stateSnapshot.playing) {
        text = 'Playing. Activate to pause.';
      } else if (intent) {
        text = 'Playback waiting. Activate to pause.';
      } else if (pausedByUser) {
        text = 'Paused. Activate to resume.';
      } else {
        text = 'Ready. Activate to play.';
      }
      const span = actionSpans[i];
      if (span && span.textContent !== text) span.textContent = text;
    }
  }

  function syncSelectionDom(): void {
    if (disposed) return;
    for (let i = 0; i < tabs.length; i += 1) {
      const active = i === scenario;
      setAttributeIfChanged(tabs[i], 'aria-selected', String(active));
      const tabIndex = active ? 0 : -1;
      if (tabs[i].tabIndex !== tabIndex) tabs[i].tabIndex = tabIndex;
      const panel = panels[i];
      if (panel.hidden !== !active) panel.hidden = !active;
      for (let j = 0; j < captionButtons[i].length; j += 1) {
        const captionActive = active && j === step;
        const stepEl = stepEls[i][j];
        if (stepEl) setData(stepEl, 'active', String(captionActive));
        const button = captionButtons[i][j];
        if (button) {
          if (captionActive) setAttributeIfChanged(button, 'aria-current', 'step');
          else if (button.hasAttribute('aria-current')) button.removeAttribute('aria-current');
        }
      }
    }
    syncActionDescriptions();
    syncProgressVisual();
  }

  function updateDatasets(): void {
    if (disposed) return;
    setData(section, 'howScenario', String(scenario));
    setData(section, 'howStep', String(step));
    setData(section, 'howCompleted', String(completed));
    setData(section, 'howPlaying', String(stateSnapshot.playing));
    setData(section, 'howIntent', String(intent));
    setData(section, 'howSuspended', String(stateSnapshot.suspended));
    setData(section, 'howUserPaused', String(stateSnapshot.userPaused));
    setData(section, 'howMode', modeState.mode);
    setData(section, 'howSharedPaused', String(modeState.paused));
    setData(section, 'howDocumentVisible', String(modeState.documentVisible && !document.hidden));
    setData(section, 'howActiveStepVisible', String(stateSnapshot.activeStepVisible));
    setData(section, 'howWorkflowVisible', String(workflowIntersecting));
    setData(section, 'howSequence', String(sequence));
    const stateName = isManualMode()
      ? 'static'
      : completed
        ? 'complete'
        : stateSnapshot.playing
          ? 'playing'
          : stateSnapshot.suspended
            ? 'suspended'
            : stateSnapshot.userPaused
              ? 'paused'
              : 'ready';
    setData(section, 'howState', stateName);
  }

  function describeCurrentState(): string {
    const journey = journeyNames[scenario] ?? '';
    const num = stepNums[scenario]?.[step] ?? '';
    const rawTitle = stepTitles[scenario]?.[step] ?? '';
    const title = /[.!?]$/.test(rawTitle) ? rawTitle : `${rawTitle}.`;
    if (isManualMode()) {
      return `Motion static. ${journey}, step ${num}, ${title} Select a journey or step to review.`;
    }
    if (completed) {
      return `${journey} complete. Step ${num}, ${title} Select the journey to replay from step 01.`;
    }
    if (stateSnapshot.playing) {
      return `Playing ${journey}. Step ${num}, ${title}`;
    }
    if (intent) {
      if (modeState.paused) {
        return `${journey} selected. Playback is waiting for motion to resume.`;
      }
      if (!modeState.documentVisible || document.hidden) {
        return `${journey} selected. Playback is waiting for the page to become visible.`;
      }
      if (!stateSnapshot.activeStepVisible) {
        return `${journey} selected. Playback is waiting for step ${num} to come into view.`;
      }
      if (!workflowIntersecting) {
        return `${journey} selected. Playback is suspended while the section is offscreen.`;
      }
      return `${journey} selected. Playback is waiting.`;
    }
    if (pausedByUser) {
      return `Paused ${journey}. Step ${num}, ${title}`;
    }
    return `${journey} selected. Step ${num}, ${title}`;
  }

  function announceCurrentState(): void {
    if (disposed) return;
    const text = describeCurrentState();
    if (!text || text === lastStatusText) return;
    lastStatusText = text;
    status!.textContent = text;
  }

  interface PlaybackClockChange {
    stepChanged: boolean;
    completedNow: boolean;
    heldAtBoundary: boolean;
    totalChanged: boolean;
  }

  /**
   * Commit any pending eligible interval up to `now` using the authoritative
   * logical clock, resolving crossed step boundaries against current geometry.
   * DOM sync happens here; state snapshot/datasets/events/announcements are
   * applied once by updateStateSnapshot afterwards.
   */
  function reconcilePlaybackClock(now: number): PlaybackClockChange {
    const change: PlaybackClockChange = {
      stepChanged: false,
      completedNow: false,
      heldAtBoundary: false,
      totalChanged: false,
    };
    if (!playbackClock.isRunning) return change;
    const beforeTotal = playbackClock.totalElapsed;
    const candidateTotal = playbackClock.peek(now);
    const resolution = resolvePlaybackAdvance(
      beforeTotal,
      candidateTotal,
      isStepVisible,
    );

    if (resolution.heldAtBoundary) {
      playbackClock.hold(resolution.totalElapsed);
      syncPlaybackFromClock();
      change.heldAtBoundary = true;
      change.stepChanged = resolution.stepChanged;
      change.totalChanged = playbackClock.totalElapsed !== beforeTotal;
      if (resolution.stepChanged) {
        invalidateGeometry();
        syncSelectionDom();
      }
      return change;
    }

    if (resolution.completedNow) {
      playbackClock.finish();
      syncPlaybackFromClock();
      intent = false;
      pausedByUser = false;
      change.completedNow = true;
      change.stepChanged = resolution.stepChanged;
      change.totalChanged = playbackClock.totalElapsed !== beforeTotal;
      if (resolution.stepChanged) invalidateGeometry();
      syncSelectionDom();
      return change;
    }

    playbackClock.advance(now, resolution.totalElapsed);
    syncPlaybackFromClock();
    change.stepChanged = resolution.stepChanged;
    change.totalChanged = playbackClock.totalElapsed !== beforeTotal;
    if (resolution.stepChanged) {
      invalidateGeometry();
      syncSelectionDom();
    }
    return change;
  }

  function updateStateSnapshot(
    options: { announce?: boolean; geometryChanged?: boolean; now?: number } = {},
  ): boolean {
    if (disposed) return false;
    const now = options.now ?? performance.now();
    const previous = {
      scenario: stateSnapshot.scenario,
      step: stateSnapshot.step,
      completed: stateSnapshot.completed,
      intent: stateSnapshot.intent,
      motionMode: stateSnapshot.motionMode,
      sharedPaused: stateSnapshot.sharedPaused,
      playing: stateSnapshot.playing,
      suspended: stateSnapshot.suspended,
      activeStepVisible: stateSnapshot.activeStepVisible,
      userPaused: stateSnapshot.userPaused,
      progress: stateSnapshot.progress,
    };
    const clockChange = reconcilePlaybackClock(now);
    const activeStepVisible = isActiveStepVisible();
    const manual = isManualMode();
    const documentOk = modeState.documentVisible && !document.hidden;
    const eligibleMotion = !manual && !modeState.paused && documentOk;
    const eligible = eligibleMotion && workflowIntersecting && activeStepVisible;
    const playing = intent && eligible && !manual;
    const suspended = intent && !playing && !manual;
    const userPaused = !intent && pausedByUser && !completed && !manual;
    if (playing) playbackClock.open(now);
    else playbackClock.close(now);
    const position = syncPlaybackFromClock();
    const progress = position.progress;

    stateSnapshot.scenario = scenario;
    stateSnapshot.step = step;
    stateSnapshot.elapsed = elapsed;
    stateSnapshot.progress = progress;
    stateSnapshot.intent = intent && !manual;
    stateSnapshot.playing = playing;
    stateSnapshot.suspended = suspended;
    stateSnapshot.userPaused = userPaused;
    stateSnapshot.completed = completed;
    stateSnapshot.motionMode = modeState.mode;
    stateSnapshot.sharedPaused = modeState.paused;
    stateSnapshot.activeStepVisible = activeStepVisible;
    stateSnapshot.sequence = sequence;

    if (clockChange.totalChanged || clockChange.stepChanged || clockChange.completedNow) {
      syncProgressVisual();
    }
    updateDatasets();
    syncActionDescriptions();
    const meaningfulChange =
      previous.scenario !== scenario ||
      previous.step !== step ||
      previous.completed !== completed ||
      previous.intent !== (intent && !manual) ||
      previous.motionMode !== modeState.mode ||
      previous.sharedPaused !== modeState.paused ||
      previous.playing !== playing ||
      previous.suspended !== suspended ||
      previous.userPaused !== userPaused;
    if (options.announce || meaningfulChange) announceCurrentState();

    if (clockChange.completedNow) {
      notifyGuideEvent('complete', 'playback');
    } else if (clockChange.stepChanged) {
      notifyGuideEvent('step', 'playback');
    }

    if (playing) scheduleLoop();
    else stopLoop();
    if (options.geometryChanged && autoplayPending) evaluateAutoplay();

    return (
      previous.playing !== playing ||
      previous.suspended !== suspended ||
      previous.activeStepVisible !== activeStepVisible ||
      previous.userPaused !== userPaused ||
      previous.progress !== progress
    );
  }

  function notifyGuideEvent(type: HowItWorksEventType, source: HowItWorksEventSource): void {
    if (disposed) return;
    sequence += 1;
    stateSnapshot.sequence = sequence;
    setData(section, 'howSequence', String(sequence));
    notify({
      type,
      sequence,
      scenario,
      step,
      source,
      changedAt: performance.now(),
      completed,
    });
  }

  function notifyGeometry(): void {
    if (disposed) return;
    notify({
      type: 'geometry',
      sequence: 0,
      scenario,
      step,
      source: 'init',
      changedAt: performance.now(),
      completed,
    });
  }

  // --- Eligible-time scheduler ---------------------------------------------

  function shouldAdvanceNow(): boolean {
    if (disposed) return false;
    if (!intent) return false;
    if (isManualMode()) return false;
    if (modeState.paused) return false;
    if (!modeState.documentVisible || document.hidden) return false;
    if (!workflowIntersecting) return false;
    return isActiveStepVisible();
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    playbackClock.close(performance.now());
    syncPlaybackFromClock();
  }

  function scheduleLoop(): void {
    if (disposed || rafId) return;
    if (!shouldAdvanceNow()) return;
    playbackClock.open(performance.now());
    rafId = requestAnimationFrame(frame);
  }

  function frame(_rafTimestamp: number): void {
    rafId = 0;
    if (disposed) return;
    const now = performance.now();
    if (!shouldAdvanceNow()) {
      updateStateSnapshot({ now });
      return;
    }
    if (!playbackClock.isRunning) {
      playbackClock.open(now);
      rafId = requestAnimationFrame(frame);
      return;
    }
    const candidateTotal = playbackClock.peek(now);
    const resolution = resolvePlaybackAdvance(
      playbackClock.totalElapsed,
      candidateTotal,
      isStepVisible,
    );
    if (
      resolution.heldAtBoundary ||
      resolution.completedNow ||
      resolution.stepChanged
    ) {
      // Resolve boundary/completion transitions through the single snapshot
      // path so DOM, accessibility status, events and scheduling update once.
      updateStateSnapshot({ now });
      return;
    }
    playbackClock.advance(now, resolution.totalElapsed);
    syncPlaybackFromClock();
    stateSnapshot.elapsed = elapsed;
    stateSnapshot.step = step;
    stateSnapshot.progress = resolution.position.progress;
    syncProgressVisual();
    if (shouldAdvanceNow()) {
      rafId = requestAnimationFrame(frame);
    } else {
      updateStateSnapshot({ now });
    }
  }

  // --- Actions --------------------------------------------------------------

  function selectScenario(index: number, source: HowItWorksEventSource): void {
    if (disposed) return;
    if (index < 0 || index >= tabs.length) return;
    autoplayDecided = true;
    autoplayPending = false;
    const manual = isManualMode();

    if (index === scenario) {
      if (manual) return;
      if (intent) {
        // Explicit user pause retains elapsed position; updateStateSnapshot
        // commits the eligible interval up to this pause boundary and closes it.
        intent = false;
        pausedByUser = true;
        updateStateSnapshot({ announce: true });
        return;
      }
      if (completed) {
        // Replay resets to step 01 and zero fill.
        playbackClock.setTotal(0);
        syncPlaybackFromClock();
        pausedByUser = false;
        intent = true;
        invalidateGeometry();
        syncSelectionDom();
        updateStateSnapshot();
        notifyGuideEvent('step', source === 'keyboard' ? 'keyboard' : 'replay');
        announceCurrentState();
        scheduleLoop();
        return;
      }
      // Resume/start from retained elapsed position.
      pausedByUser = false;
      intent = true;
      updateStateSnapshot();
      announceCurrentState();
      scheduleLoop();
      return;
    }

    scenario = index;
    playbackClock.setTotal(0);
    syncPlaybackFromClock();
    pausedByUser = false;
    intent = !manual;
    invalidateGeometry();
    syncSelectionDom();
    updateStateSnapshot();
    notifyGuideEvent('scenario', source);
    announceCurrentState();
    scheduleLoop();
  }

  function selectStep(index: number, source: HowItWorksEventSource): void {
    if (disposed) return;
    if (index < 0 || index >= captionButtons[scenario].length) return;
    autoplayDecided = true;
    autoplayPending = false;
    const manual = isManualMode();
    const previousStep = step;
    const wasCompleted = completed;
    playbackClock.setTotal(getStepStartMs(index));
    syncPlaybackFromClock();
    pausedByUser = false;
    intent = !manual;
    invalidateGeometry();
    syncSelectionDom();
    updateStateSnapshot();
    if (previousStep !== step || wasCompleted || source !== 'init') {
      // A manual caption selection is a meaningful step change even when it
      // restarts the same step after completion; avoid per-frame events.
      if (previousStep !== step || wasCompleted) {
        notifyGuideEvent('step', source);
      }
    }
    announceCurrentState();
    scheduleLoop();
  }

  // --- Autoplay / visibility ------------------------------------------------

  const finePointerQuery = window.matchMedia(FINE_POINTER_QUERY);

  function canAutoplay(): boolean {
    return (
      window.innerWidth > 1000 &&
      finePointerQuery.matches &&
      modeState.mode === 'expressive' &&
      !modeState.paused
    );
  }

  function evaluateAutoplay(): void {
    if (disposed) return;
    if (autoplayDecided) return;
    if (!workflowIntersecting) {
      autoplayPending = false;
      return;
    }
    if (!canAutoplay()) {
      autoplayDecided = true;
      autoplayPending = false;
      autoplayState = 'skipped';
      setData(section, 'howAutoplay', autoplayState);
      return;
    }
    if (!modeState.documentVisible || document.hidden) {
      if (!autoplayPending) {
        autoplayPending = true;
        autoplayState = 'pending';
        setData(section, 'howAutoplay', autoplayState);
      }
      return;
    }
    if (!isActiveStepVisible()) {
      if (!autoplayPending) {
        autoplayPending = true;
        autoplayState = 'pending';
        setData(section, 'howAutoplay', autoplayState);
      }
      return;
    }
    autoplayDecided = true;
    autoplayPending = false;
    autoplayState = 'played';
    setData(section, 'howAutoplay', autoplayState);
    pausedByUser = false;
    intent = true;
    invalidateGeometry();
    updateStateSnapshot();
    announceCurrentState();
    scheduleLoop();
  }

  function handleViewportChange(): void {
    if (disposed) return;
    if (!intersectionObserver) {
      const rect = workflow!.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const visibleHeight = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
      const nextIntersecting = rect.height > 0 && visibleHeight >= rect.height * 0.1;
      if (nextIntersecting !== workflowIntersecting) {
        workflowIntersecting = nextIntersecting;
        updateStateSnapshot();
        evaluateAutoplay();
        return;
      }
    }
    if (!intent && !autoplayPending) return;
    const activeVisible = isActiveStepVisible();
    if (activeVisible !== stateSnapshot.activeStepVisible) {
      updateStateSnapshot();
    }
    if (autoplayPending) evaluateAutoplay();
  }

  // --- Enhancement lifecycle / preferences ----------------------------------

  function onIntersection(entries: IntersectionObserverEntry[]): void {
    if (disposed) return;
    const entry = entries[entries.length - 1];
    const next = entry ? entry.isIntersecting : false;
    if (next !== workflowIntersecting) {
      workflowIntersecting = next;
      updateStateSnapshot();
    }
    if (workflowIntersecting) evaluateAutoplay();
  }

  function measureStageMinHeight(): void {
    if (disposed || panels.length === 0) return;
    const activeIndex = scenario;
    // Batch writes (unhide all panels for natural height reads) then batch
    // reads, restore in the same task before paint.
    for (let i = 0; i < panels.length; i += 1) {
      if (i !== activeIndex && panels[i].hidden) panels[i].hidden = false;
    }
    let maxHeight = 0;
    for (let i = 0; i < panels.length; i += 1) {
      const height = panels[i].getBoundingClientRect().height;
      if (height > maxHeight) maxHeight = height;
    }
    for (let i = 0; i < panels.length; i += 1) {
      if (i !== activeIndex) panels[i].hidden = true;
    }
    const minimum = window.innerWidth > 1000 ? 430 : 0;
    const target = Math.max(minimum, maxHeight);
    if (target > 0) {
      const value = `${Math.ceil(target * 100) / 100}px`;
      if (value !== stageMinHeightApplied) {
        stageMinHeightApplied = value;
        stage!.style.minHeight = value;
      }
    }
  }

  function updateTablistOrientation(): void {
    if (disposed || tabs.length < 2) return;
    const first = tabs[0].getBoundingClientRect();
    const second = tabs[1].getBoundingClientRect();
    const horizontal =
      Math.abs(second.top - first.top) < 1 && Math.abs(second.left - first.left) > 1;
    setAttributeIfChanged(
      scenarioList!,
      'aria-orientation',
      horizontal ? 'horizontal' : 'vertical',
    );
  }

  function handleLayoutChange(): void {
    if (disposed) return;
    invalidateGeometry();
    measureStageMinHeight();
    updateTablistOrientation();
    updateStateSnapshot({ geometryChanged: true });
    notifyGeometry();
    if (autoplayPending) evaluateAutoplay();
  }

  function applyModeState(next: ModeState): void {
    if (disposed) return;
    const modeChanged = next.mode !== modeState.mode;
    const pausedChanged = next.paused !== modeState.paused;
    const visibilityChanged = next.documentVisible !== modeState.documentVisible;
    if (!modeChanged && !pausedChanged && !visibilityChanged) return;
    const wasManual = isManualMode();
    const staticStep = step;
    modeState = next;
    const nowManual = isManualMode();
    if (nowManual) {
      // Reduced/off: manual selection only, immediate static selection/fill.
      // Preserve the active step but reset local progress/elapsed to its start.
      intent = false;
      pausedByUser = false;
      playbackClock.setTotal(getStepStartMs(staticStep));
      syncPlaybackFromClock();
      syncSelectionDom();
    } else if (wasManual && !nowManual) {
      // Never auto-resume after leaving reduced/off.
      intent = false;
      pausedByUser = false;
      playbackClock.setTotal(getStepStartMs(staticStep));
      syncPlaybackFromClock();
      syncSelectionDom();
    }
    updateStateSnapshot();
    if (shouldAdvanceNow()) scheduleLoop();
    if (autoplayPending) evaluateAutoplay();
  }

  const applySnapshot = (snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed) return;
    applyModeState(fromSnapshot(snapshot));
  };

  function updateFallbackState(): void {
    if (disposed || coordinatorRef) return;
    applyModeState(readFallbackState());
  }

  function bindCoordinator(coordinator: MotionCoordinator): void {
    if (disposed) return;
    coordinatorRef = coordinator;
    mutationObserver?.disconnect();
    mutationObserver = null;
    unsubscribeCoordinator?.();
    unsubscribeCoordinator = coordinator.subscribe(applySnapshot);
  }

  function onMotionReady(event: Event): void {
    const detail = (event as CustomEvent<{ coordinator?: MotionCoordinator }>).detail;
    const coordinator = detail?.coordinator;
    if (!coordinator || coordinator === coordinatorRef) return;
    bindCoordinator(coordinator);
  }

  function onResize(): void {
    handleLayoutChange();
  }

  function onFontsSettled(): void {
    handleLayoutChange();
  }

  function onVisibilityChange(): void {
    updateFallbackState();
    updateStateSnapshot();
    if (shouldAdvanceNow()) scheduleLoop();
  }

  function onReduceChange(): void {
    updateFallbackState();
  }

  const onScroll = (): void => {
    handleViewportChange();
  };

  // --- Adapter registration -------------------------------------------------

  const adapter: HowItWorksAdapter = {
    section,
    selector: scenarios,
    anchor: guide,
    getGeometry: getAdapterGeometry,
    invalidateGeometry,
    getActiveStepDemoRect: getActiveStepRectFromCache,
    getSelectedScenarioRect: getSelectedScenarioRectFromCache,
    getState: getStateSnapshot,
    setMascotState(state: HowItWorksMascotState): void {
      if (disposed) return;
      if (guide.dataset.howGuideState !== state) {
        guide.dataset.howGuideState = state;
      }
    },
    setJourneyState(phase: string | null, live: boolean): void {
      if (disposed) return;
      setData(section, 'howJourneyPhase', phase ?? 'none');
      setData(section, 'howJourneyLive', String(live));
      setData(guide, 'howGuideJourney', phase ?? 'none');
    },
    subscribe(listener: (event: HowItWorksAdapterEvent) => void): () => void {
      if (disposed) return () => {};
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
  };

  headerElement = document.querySelector<HTMLElement>('[data-site-header]');
  if (headerElement) {
    headerObserver = new MutationObserver(() => {
      if (disposed) return;
      handleLayoutChange();
    });
    headerObserver.observe(headerElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  // Initial batch: measure/enhance before registering geometry consumers.
  measureStageMinHeight();
  updateTablistOrientation();
  syncSelectionDom();
  updateStateSnapshot();

  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(onIntersection, {
      threshold: 0.1,
    });
    intersectionObserver.observe(workflow);
  } else {
    const rect = workflow.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const visibleHeight = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
    workflowIntersecting = rect.height > 0 && visibleHeight >= rect.height * 0.1;
    if (workflowIntersecting) evaluateAutoplay();
  }

  const heroMotion = getHeroMotion();
  if (heroMotion) {
    bindCoordinator(heroMotion.coordinator);
  } else {
    mutationObserver = new MutationObserver(() => updateFallbackState());
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion', 'data-motion-paused'],
    });
  }
  window.addEventListener('lunes:motion-ready', onMotionReady);

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia(MOBILE_QUERY);
  const layoutQuery = window.matchMedia(LAYOUT_QUERY);
  reduceQuery.addEventListener('change', onReduceChange);
  mobileQuery.addEventListener('change', onResize);
  layoutQuery.addEventListener('change', onResize);

  if (typeof ResizeObserver !== 'undefined') {
    layoutObserver = new ResizeObserver(() => {
      if (!disposed) handleLayoutChange();
    });
    layoutObserver.observe(section);
    layoutObserver.observe(workflow);
    layoutObserver.observe(scenarios);
    layoutObserver.observe(guide);
    layoutObserver.observe(stage);
    if (document.body) layoutObserver.observe(document.body);
    for (const panel of panels) layoutObserver.observe(panel);
  }

  if (typeof document.fonts?.ready?.then === 'function') {
    void document.fonts.ready
      .then(() => {
        if (!disposed) onFontsSettled();
      })
      .catch(() => {
        /* font readiness is only a layout refresh hint */
      });
  }
  if (document.fonts && typeof document.fonts.addEventListener === 'function') {
    document.fonts.addEventListener('loadingdone', onFontsSettled);
  }

  unregisterAdapter = registerHowItWorksAdapter(adapter);

  const controller: HowItWorksController = {
    section,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      stopLoop();
      intersectionObserver?.disconnect();
      intersectionObserver = null;
      layoutObserver?.disconnect();
      layoutObserver = null;
      mutationObserver?.disconnect();
      mutationObserver = null;
      headerObserver?.disconnect();
      headerObserver = null;
      unsubscribeCoordinator?.();
      unsubscribeCoordinator = null;
      coordinatorRef = null;
      window.removeEventListener('lunes:motion-ready', onMotionReady);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery.removeEventListener('change', onReduceChange);
      mobileQuery.removeEventListener('change', onResize);
      layoutQuery.removeEventListener('change', onResize);
      if (document.fonts && typeof document.fonts.removeEventListener === 'function') {
        document.fonts.removeEventListener('loadingdone', onFontsSettled);
      }
      for (const tab of tabs) {
        tab.removeEventListener('click', onTabClick);
        tab.removeEventListener('keydown', onTabKeyDown);
      }
      for (const row of captionButtons) {
        for (const button of row) button?.removeEventListener('click', onCaptionClick);
      }
      unregisterAdapter?.();
      unregisterAdapter = null;
      subscribers.clear();

      // Restore progressive-enhancement markup for clean remounts/fallback.
      section.classList.remove('how-enhanced');
      scenarioList.hidden = true;
      scenarioList.replaceChildren();
      scenarioList.removeAttribute('role');
      scenarioList.removeAttribute('aria-label');
      scenarioList.removeAttribute('aria-describedby');
      scenarioList.removeAttribute('aria-orientation');
      actions.replaceChildren();
      help.hidden = true;
      status.textContent = '';
      lastStatusText = '';
      stage.style.removeProperty('min-height');
      stageMinHeightApplied = '';

      for (let i = 0; i < panels.length; i += 1) {
        const panel = panels[i];
        panel.hidden = false;
        panel.removeAttribute('role');
        panel.removeAttribute('aria-labelledby');
        for (let j = 0; j < captionButtons[i].length; j += 1) {
          const button = captionButtons[i][j];
          if (!button) continue;
          const original = captionOriginals[i][j];
          const replacement = original ?? document.createElement('div');
          replacement.className = 'how-caption';
          replacement.setAttribute('data-how-caption', '');
          while (button.firstChild) replacement.append(button.firstChild);
          button.replaceWith(replacement);
          stepEls[i][j]?.removeAttribute('data-active');
        }
      }
      for (const header of panelHeaders) {
        if (!header.hadAriaHidden) header.el.removeAttribute('aria-hidden');
      }
      for (let i = 0; i < tabs.length; i += 1) {
        tabs[i].style.removeProperty('--how-progress');
      }
      delete section.dataset.howReady;
      delete section.dataset.howScenario;
      delete section.dataset.howStep;
      delete section.dataset.howCompleted;
      delete section.dataset.howPlaying;
      delete section.dataset.howIntent;
      delete section.dataset.howSuspended;
      delete section.dataset.howUserPaused;
      delete section.dataset.howMode;
      delete section.dataset.howSharedPaused;
      delete section.dataset.howDocumentVisible;
      delete section.dataset.howActiveStepVisible;
      delete section.dataset.howWorkflowVisible;
      delete section.dataset.howSequence;
      delete section.dataset.howState;
      delete section.dataset.howAutoplay;
      delete section.dataset.howJourneyPhase;
      delete section.dataset.howJourneyLive;
      setData(guide, 'howGuideState', 'static');
      delete guide.dataset.howGuideJourney;
      if (activeHowItWorks === controller) activeHowItWorks = null;
    },
  };

  activeHowItWorks = controller;
  return controller;
}

export function disposeHowItWorks(): void {
  activeHowItWorks?.dispose();
}
