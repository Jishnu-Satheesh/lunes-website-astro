/**
 * Hero mascot adapter: host bridge between the shared hero MotionCoordinator and the
 * approved LUNES mascot runtime.
 *
 * The runtime itself stays framework- and host-agnostic. This adapter:
 *   - lazily imports the Three.js runtime only while live motion is eligible
 *     (never for off / reduced motion, hidden documents or offscreen heroes);
 *   - forwards hero pointer state as mascot-normalised attention/proximity;
 *   - owns the single accessible hop control and deliberate activation;
 *   - maps each runtime landing to one hero-local mascot disturbance;
 *   - mirrors pause, quiet mode, visibility and teardown between both lifecycles.
 */

import type { MotionCoordinator } from '../motion/motion-coordinator';
import type { MotionSnapshot } from '../motion/types';
import type { MascotEvent, MascotRuntime } from './runtime/index';

/** Approved framing: neutral silhouette width / orthographic view width. */
const NEUTRAL_VISIBLE_FRACTION = 1.99612 / 2.85;
/** Ground-contact row from the top of the square canvas (ortho camera top = 1.425). */
const GROUND_FRACTION_FROM_TOP = (1.425 - -0.9729424118995667) / 2.85;
const ATTENTION_LIMIT = 1.6;
const PROXIMITY_NEAR = 1.3;
const PROXIMITY_SPAN = 0.75;
const LANDING_DISTURBANCE_STRENGTH = 0.35;

type AnchorState = 'static' | 'loading' | 'live' | 'fallback' | 'runtime-fallback';
type StartPhase = 'idle' | 'importing' | 'mounting' | 'blocked';

interface MascotGeometry {
  centerX: number;
  centerY: number;
  radius: number;
  groundX: number;
  groundY: number;
  visibleWidth: number;
}

export interface HeroMascotAdapter {
  dispose(): void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isLiveMotionMode(snapshot: Readonly<MotionSnapshot>): boolean {
  return snapshot.motionMode === 'expressive' || snapshot.motionMode === 'quiet';
}

function resolveAssetBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}mascot`;
}

export function createHeroMascotAdapter(coordinator: MotionCoordinator): HeroMascotAdapter {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { dispose() {} };
  }

  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const anchor = document.querySelector<HTMLElement>('[data-hero-mascot]');
  const stage = anchor?.querySelector<HTMLElement>('[data-hero-mascot-stage]') ?? null;
  const runtimeMount = anchor?.querySelector<HTMLElement>('[data-hero-mascot-runtime]') ?? null;
  const button = anchor?.querySelector<HTMLButtonElement>('[data-hero-mascot-hop]') ?? null;

  if (!hero || !anchor || !stage || !runtimeMount || !button) {
    return { dispose() {} };
  }

  let disposed = false;
  let runtime: MascotRuntime | null = null;
  /** Runtime loaded and currently in live mode. */
  let runtimeReady = false;
  /** Host has activated the runtime as the visible mascot (hop/live ownership). */
  let liveReady = false;
  /** True once this runtime reached its first live frame; context loss can recover. */
  let runtimeWasLive = false;
  let phase: StartPhase = 'idle';
  let generation = 0;
  let auxiliaryActive = false;

  let geometry: MascotGeometry | null = null;
  let geometryDirty = true;
  let measuredHeroWidth = -1;
  let measuredHeroHeight = -1;
  let lastRuntimeVisibleWidth = 0;

  let attentionApplied = false;
  let lastAttentionX = Number.NaN;
  let lastAttentionY = Number.NaN;
  let lastProximity = Number.NaN;
  let lastQuiet: boolean | null = null;
  let lastTheme = '';
  let lastDevicePixelRatio =
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  const setAnchorState = (state: AnchorState, reason?: string): void => {
    if (anchor.dataset.heroMascotState !== state) {
      anchor.dataset.heroMascotState = state;
    }
    if (reason) {
      if (anchor.dataset.heroMascotReason !== reason) anchor.dataset.heroMascotReason = reason;
    } else if (anchor.dataset.heroMascotReason !== undefined) {
      delete anchor.dataset.heroMascotReason;
    }
  };

  const syncAuxiliary = (active: boolean): void => {
    if (auxiliaryActive === active) return;
    auxiliaryActive = active;
    coordinator.setAuxiliaryMotion(active);
  };

  const resetAttentionTracking = (): void => {
    attentionApplied = false;
    lastAttentionX = Number.NaN;
    lastAttentionY = Number.NaN;
    lastProximity = Number.NaN;
  };

  const resetRuntimeFlagsCache = (): void => {
    lastQuiet = null;
    lastTheme = '';
    lastRuntimeVisibleWidth = 0;
  };

  const isHeroInViewport = (): boolean => {
    const rect = hero.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.right > 0 &&
      rect.left < viewportWidth &&
      rect.bottom > 0 &&
      rect.top < viewportHeight
    );
  };

  const canStartLive = (snapshot: Readonly<MotionSnapshot>): boolean => {
    if (disposed || !isLiveMotionMode(snapshot)) return false;
    if (snapshot.paused) return false;
    if (!snapshot.heroVisible || !snapshot.documentVisible || document.hidden) return false;
    if (!(snapshot.heroSize.width > 0 && snapshot.heroSize.height > 0)) return false;
    return isHeroInViewport();
  };

  const measureVisibleWidth = (): number => {
    const width = anchor.getBoundingClientRect().width;
    if (width > 0) return Math.round(width * 100) / 100;
    const stageWidth = stage.getBoundingClientRect().width;
    return Math.round(stageWidth * NEUTRAL_VISIBLE_FRACTION * 100) / 100 || 110;
  };

  const refreshGeometry = (force = false): MascotGeometry | null => {
    if (!force && geometry && !geometryDirty) return geometry;
    const heroRect = hero.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    if (heroRect.width <= 0 || heroRect.height <= 0 || stageRect.width <= 0 || stageRect.height <= 0) {
      geometry = null;
      return null;
    }
    const side = stageRect.width;
    const anchorRect = anchor.getBoundingClientRect();
    const visibleWidth = anchorRect.width > 0 ? anchorRect.width : side * NEUTRAL_VISIBLE_FRACTION;
    const centerX = stageRect.left + stageRect.width / 2 - heroRect.left;
    const centerY = stageRect.top + stageRect.height / 2 - heroRect.top;
    geometry = {
      centerX,
      centerY,
      radius: Math.max(1, (side * NEUTRAL_VISIBLE_FRACTION) / 2),
      groundX: centerX,
      groundY: stageRect.top + stageRect.height * GROUND_FRACTION_FROM_TOP - heroRect.top,
      visibleWidth,
    };
    geometryDirty = false;

    if (runtime && Math.abs(visibleWidth - lastRuntimeVisibleWidth) > 0.5) {
      lastRuntimeVisibleWidth = visibleWidth;
      runtime.setSize(visibleWidth);
    }
    return geometry;
  };

  const syncButton = (snapshot: Readonly<MotionSnapshot>): void => {
    const live =
      !disposed &&
      liveReady &&
      runtime !== null &&
      runtime.getMode() === 'live' &&
      runtime.isReady();
    const allowed =
      live &&
      snapshot.canAnimate &&
      !snapshot.paused &&
      isLiveMotionMode(snapshot);
    if (button.hidden !== !live) button.hidden = !live;
    if (button.disabled !== !allowed) button.disabled = !allowed;
  };

  const syncRuntimeFlags = (instance: MascotRuntime, snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed || runtime !== instance) return;
    const quiet = snapshot.motionMode === 'quiet';
    if (lastQuiet !== quiet) {
      lastQuiet = quiet;
      instance.setQuiet(quiet);
    }
    if (lastTheme !== snapshot.theme) {
      lastTheme = snapshot.theme;
      instance.getElement().dataset.theme = snapshot.theme;
    }
    if (snapshot.paused && !instance.isPaused()) {
      instance.pause();
    } else if (!snapshot.paused && instance.isPaused()) {
      instance.resume();
    }
  };

  const applyAttention = (instance: MascotRuntime, snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed || runtime !== instance || !liveReady || instance.getMode() !== 'live') return;
    const geo = refreshGeometry();
    if (!geo) return;
    const raw = snapshot.rawPosition;
    const active =
      snapshot.pointerInside &&
      raw !== null &&
      (snapshot.pointerType === 'mouse' || snapshot.pointerType === 'pen');

    if (active && raw) {
      const nx = (raw.x - geo.centerX) / geo.radius;
      const ny = -(raw.y - geo.centerY) / geo.radius;
      const ax = clamp(nx, -ATTENTION_LIMIT, ATTENTION_LIMIT);
      const ay = clamp(ny, -ATTENTION_LIMIT, ATTENTION_LIMIT);
      const distance = Math.hypot(nx, ny);
      const proximity = clamp((PROXIMITY_NEAR - distance) / PROXIMITY_SPAN, 0, 1);
      if (
        !attentionApplied ||
        ax !== lastAttentionX ||
        ay !== lastAttentionY ||
        proximity !== lastProximity
      ) {
        instance.setAttentionTarget(ax, ay);
        instance.setProximity(proximity);
        attentionApplied = true;
        lastAttentionX = ax;
        lastAttentionY = ay;
        lastProximity = proximity;
      }
    } else if (attentionApplied) {
      resetAttentionTracking();
      instance.setAttentionTarget(null);
      instance.setProximity(0);
    }
  };

  const teardownSession = (state: AnchorState): void => {
    generation += 1;
    phase = 'idle';
    const old = runtime;
    runtime = null;
    runtimeReady = false;
    liveReady = false;
    runtimeWasLive = false;
    resetAttentionTracking();
    resetRuntimeFlagsCache();
    if (old) {
      try {
        old.dispose();
      } catch {
        /* already disposed */
      }
    }
    setAnchorState(state);
    syncAuxiliary(false);
    syncButton(coordinator.getSnapshot());
  };

  /** Pre-live failure or non-recoverable runtime fallback: static host image stays. */
  const failSession = (reason: string, expected?: MascotRuntime): void => {
    if (disposed) return;
    if (expected && runtime !== expected) return;
    generation += 1;
    phase = 'blocked';
    const old = runtime;
    runtime = null;
    runtimeReady = false;
    liveReady = false;
    runtimeWasLive = false;
    resetAttentionTracking();
    resetRuntimeFlagsCache();
    if (old) {
      try {
        old.dispose();
      } catch {
        /* already disposed */
      }
    }
    setAnchorState('fallback', reason);
    syncAuxiliary(false);
    syncButton(coordinator.getSnapshot());
  };

  const activateLive = (instance: MascotRuntime, snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed || runtime !== instance || liveReady) return;
    if (instance.getMode() !== 'live' || !instance.isReady()) return;
    if (!canStartLive(snapshot)) return;
    runtimeReady = true;
    liveReady = true;
    runtimeWasLive = true;
    phase = 'idle';
    geometryDirty = true;
    refreshGeometry();
    syncRuntimeFlags(instance, snapshot);
    setAnchorState('live');
    resetAttentionTracking();
    applyAttention(instance, snapshot);
    syncButton(snapshot);
    syncAuxiliary(true);
  };

  /** GPU context loss after a live frame: runtime stays mounted with its own fallback. */
  const enterContextFallback = (instance: MascotRuntime, eventGeneration: number): void => {
    if (disposed || runtime !== instance || eventGeneration !== generation) return;
    if (!runtimeWasLive) {
      failSession('context-lost', instance);
      return;
    }
    runtimeReady = false;
    liveReady = false;
    resetAttentionTracking();
    try {
      instance.reset();
    } catch {
      /* context is already gone */
    }
    setAnchorState('runtime-fallback', 'context-lost');
    syncAuxiliary(false);
    syncButton(coordinator.getSnapshot());
  };

  const handleLanding = (instance: MascotRuntime, eventGeneration: number): void => {
    if (disposed || runtime !== instance || eventGeneration !== generation) return;
    if (!liveReady || instance.getMode() !== 'live' || !instance.isReady()) return;
    const snapshot = coordinator.getSnapshot();
    if (!snapshot.running || !snapshot.canAnimate || snapshot.paused) return;
    if (!isLiveMotionMode(snapshot)) return;
    if (!snapshot.heroVisible || !snapshot.documentVisible || document.hidden) return;
    const geo = refreshGeometry(true);
    if (!geo || !(geo.visibleWidth > 0)) return;
    coordinator.emitDisturbance({
      x: geo.groundX,
      y: geo.groundY,
      strength: LANDING_DISTURBANCE_STRENGTH,
      source: 'mascot',
    });
  };

  const handleRuntimeEvent = (
    instance: MascotRuntime,
    eventGeneration: number,
    event: MascotEvent,
  ): void => {
    if (disposed || runtime !== instance || eventGeneration !== generation) return;
    switch (event.type) {
      case 'ready': {
        if (instance.getMode() === 'live' && instance.isReady()) {
          runtimeReady = true;
          const snapshot = coordinator.getSnapshot();
          if (liveReady) {
            syncRuntimeFlags(instance, snapshot);
            applyAttention(instance, snapshot);
          } else if (canStartLive(snapshot)) {
            activateLive(instance, snapshot);
          } else {
            teardownSession('static');
          }
        } else {
          failSession(instance.getFallbackReason() ?? 'ready-fallback', instance);
        }
        syncButton(coordinator.getSnapshot());
        break;
      }
      case 'resumed': {
        if (instance.getMode() === 'live' && instance.isReady()) {
          runtimeReady = true;
          const snapshot = coordinator.getSnapshot();
          if (!liveReady) {
            if (canStartLive(snapshot)) activateLive(instance, snapshot);
          } else {
            syncRuntimeFlags(instance, snapshot);
            applyAttention(instance, snapshot);
          }
        }
        syncButton(coordinator.getSnapshot());
        break;
      }
      case 'contextlost':
        enterContextFallback(instance, eventGeneration);
        break;
      case 'fallback': {
        const reason = event.reason ?? 'fallback';
        if (reason === 'context-lost' && runtimeWasLive) {
          enterContextFallback(instance, eventGeneration);
        } else {
          failSession(reason, instance);
        }
        break;
      }
      case 'landing':
        handleLanding(instance, eventGeneration);
        break;
      default:
        break;
    }
  };

  const maybeStart = (snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed || runtime || phase !== 'idle') return;
    if (!canStartLive(snapshot)) return;
    const startGeneration = generation;
    phase = 'importing';
    setAnchorState('loading');
    syncButton(snapshot);

    void import('./runtime/index')
      .then((mod) => {
        if (disposed || startGeneration !== generation || phase !== 'importing') return;
        const fresh = coordinator.getSnapshot();
        if (!canStartLive(fresh)) {
          phase = 'idle';
          setAnchorState('static');
          syncButton(fresh);
          return;
        }
        const visibleWidth = measureVisibleWidth();
        let instance: MascotRuntime;
        try {
          instance = new mod.MascotRuntime({
            container: runtimeMount,
            baseUrl: resolveAssetBase(),
            visibleWidth,
            interactive: false,
            hostControlled: true,
            decorative: true,
            quiet: fresh.motionMode === 'quiet',
            theme: fresh.theme,
          });
        } catch {
          runtimeMount.replaceChildren();
          phase = 'blocked';
          setAnchorState('fallback', 'runtime-init-failed');
          syncButton(coordinator.getSnapshot());
          return;
        }
        runtime = instance;
        runtimeReady = false;
        liveReady = false;
        runtimeWasLive = false;
        phase = 'mounting';
        lastRuntimeVisibleWidth = visibleWidth;
        lastQuiet = null;
        lastTheme = '';
        geometryDirty = true;
        resetAttentionTracking();

        instance.on('*', (event) => handleRuntimeEvent(instance, startGeneration, event));
        syncRuntimeFlags(instance, fresh);

        let mounted: Promise<void>;
        try {
          mounted = instance.mount();
        } catch {
          failSession('mount-failed', instance);
          return;
        }

        void mounted
          .then(() => {
            if (disposed || startGeneration !== generation || runtime !== instance) return;
            if (phase === 'mounting') phase = 'idle';
            if (anchor.dataset.heroMascotState === 'runtime-fallback') {
              syncButton(coordinator.getSnapshot());
              return;
            }
            const latest = coordinator.getSnapshot();
            if (instance.getMode() === 'live' && instance.isReady()) {
              runtimeReady = true;
              if (liveReady) {
                syncRuntimeFlags(instance, latest);
                applyAttention(instance, latest);
              } else if (canStartLive(latest)) {
                activateLive(instance, latest);
              } else {
                teardownSession('static');
              }
            } else if (!liveReady) {
              failSession(instance.getFallbackReason() ?? 'mount-fallback', instance);
            }
            syncButton(coordinator.getSnapshot());
          })
          .catch(() => {
            if (disposed || startGeneration !== generation || runtime !== instance) return;
            if (!liveReady) failSession('mount-failed', instance);
            syncButton(coordinator.getSnapshot());
          });
      })
      .catch(() => {
        if (disposed || startGeneration !== generation || phase !== 'importing') return;
        phase = 'blocked';
        setAnchorState('fallback', 'import-failed');
        syncButton(coordinator.getSnapshot());
      });
  };

  const syncDevicePixelRatio = (): void => {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    if (dpr === lastDevicePixelRatio && !runtime) return;
    lastDevicePixelRatio = dpr;
    if (!runtime || runtime.getMode() === 'fallback') {
      if (runtime) {
        try {
          runtime.resize();
        } catch {
          /* resize is best-effort while the runtime owns fallback/context recovery */
        }
      }
      return;
    }
    try {
      runtime.resize();
    } catch {
      /* runtime render failure handling owns fatal errors */
    }
  };

  const handleSnapshot = (snapshot: Readonly<MotionSnapshot>): void => {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    if (dpr !== lastDevicePixelRatio) {
      lastDevicePixelRatio = dpr;
      if (runtime) {
        try {
          runtime.resize();
        } catch {
          /* runtime render failure handling owns fatal errors */
        }
      }
    }

    if (
      snapshot.heroSize.width !== measuredHeroWidth ||
      snapshot.heroSize.height !== measuredHeroHeight
    ) {
      measuredHeroWidth = snapshot.heroSize.width;
      measuredHeroHeight = snapshot.heroSize.height;
      geometryDirty = true;
      if (runtime) refreshGeometry();
    }

    if (!isLiveMotionMode(snapshot)) {
      if (
        runtime ||
        phase !== 'idle' ||
        anchor.dataset.heroMascotState !== 'static'
      ) {
        teardownSession('static');
      }
      syncButton(snapshot);
      return;
    }

    if (phase === 'importing') {
      if (!canStartLive(snapshot)) {
        teardownSession('static');
      }
      syncButton(snapshot);
      return;
    }

    if (phase === 'blocked') {
      // Allow one fresh attempt after the hero/visibility lifecycle changes.
      if (!snapshot.heroVisible || !snapshot.documentVisible || document.hidden) {
        phase = 'idle';
        setAnchorState('static');
      }
      syncButton(snapshot);
      return;
    }

    if (runtime && phase === 'mounting') {
      if (!canStartLive(snapshot)) {
        teardownSession('static');
        syncButton(snapshot);
        return;
      }
      syncRuntimeFlags(runtime, snapshot);
      syncButton(snapshot);
      return;
    }

    if (runtime) {
      syncRuntimeFlags(runtime, snapshot);
      if (liveReady) {
        applyAttention(runtime, snapshot);
      } else if (runtimeReady && canStartLive(snapshot)) {
        activateLive(runtime, snapshot);
      }
      syncButton(snapshot);
      return;
    }

    if (phase === 'idle' && canStartLive(snapshot)) {
      maybeStart(snapshot);
    }
    syncButton(snapshot);
  };

  const onHopClick = (): void => {
    if (disposed) return;
    const instance = runtime;
    if (!instance || !liveReady) return;
    if (instance.getMode() !== 'live' || !instance.isReady()) return;
    const snapshot = coordinator.getSnapshot();
    if (!isLiveMotionMode(snapshot) || snapshot.paused || !snapshot.canAnimate) return;
    if (!snapshot.heroVisible || !snapshot.documentVisible || document.hidden) return;
    if (!(snapshot.heroSize.width > 0 && snapshot.heroSize.height > 0)) return;
    // Returns false while an arc is already airborne, so activations never queue.
    instance.hop();
  };

  button.addEventListener('click', onHopClick);
  window.addEventListener('resize', syncDevicePixelRatio, { passive: true });
  setAnchorState('static');
  const unsubscribe = coordinator.subscribe(handleSnapshot);
  syncButton(coordinator.getSnapshot());

  return {
    dispose(): void {
      if (disposed) return;
      disposed = true;
      button.removeEventListener('click', onHopClick);
      window.removeEventListener('resize', syncDevicePixelRatio);
      unsubscribe();
      teardownSession('static');
      if (button.hidden !== true) button.hidden = true;
      if (button.disabled !== true) button.disabled = true;
    },
  };
}
