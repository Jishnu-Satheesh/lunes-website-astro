import { MOTION_DEFAULTS, SUPPRESS_INTERACTION_SELECTOR } from './constants';
import type {
  Disturbance,
  DisturbanceInput,
  MotionMode,
  MotionSnapshot,
  MotionSubscriber,
  PointerType,
  Point,
  PointerVelocity,
  RendererBackend,
  RendererState,
  Theme,
  WakeSample,
} from './types';

interface MutableWake {
  x: number;
  y: number;
  energy: number;
  bornAt: number;
}

interface MutablePulse {
  x: number;
  y: number;
  strength: number;
  source: Disturbance['source'];
  bornAt: number;
}

interface MutableSnapshot {
  rawPosition: Point | null;
  position: Point;
  normalized: Point;
  velocity: PointerVelocity;
  energy: number;
  pointerInside: boolean;
  decorative: boolean;
  pointerType: PointerType;
  theme: Theme;
  motionMode: MotionMode;
  heroVisible: boolean;
  documentVisible: boolean;
  paused: boolean;
  finePointer: boolean;
  frame: { delta: number; ambientTime: number; interactionTime: number };
  heroSize: { width: number; height: number };
  renderer: RendererState;
  canAnimate: boolean;
  running: boolean;
  auxiliaryMotion: boolean;
  wakes: readonly WakeSample[];
  pulses: readonly Disturbance[];
}

const FINE_PRIMARY_QUERY = '(hover: hover) and (pointer: fine)';
const FINE_ANY_QUERY = '(any-hover: hover) and (any-pointer: fine)';
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function readMotionMode(reduced: boolean): MotionMode {
  if (reduced) return 'reduced';
  const mode = document.documentElement.dataset.motion;
  if (mode === 'off') return 'off';
  if (mode === 'quiet') return 'quiet';
  return 'expressive';
}

function normalizePointerType(value: string): PointerType {
  if (value === 'mouse' || value === 'pen' || value === 'touch') return value;
  return 'unknown';
}

export class MotionCoordinator {
  private readonly hero: HTMLElement;
  private readonly state: MutableSnapshot;
  private readonly subscribers = new Set<MotionSubscriber>();
  private readonly wakeSamples: WakeSample[] = [];
  private readonly pulseSamples: Disturbance[] = [];
  private readonly wakePool: MutableWake[] = [];
  private readonly pulsePool: MutablePulse[] = [];

  private readonly rawPoint: Point = { x: 0, y: 0 };
  private readonly truthyPosition: Point = { x: 0, y: 0 };
  private readonly truthyNormalized: Point = { x: 0, y: 0 };
  private readonly truthyVelocity: PointerVelocity = { x: 0, y: 0, unit: 'css-px/s', magnitude: 0 };

  private readonly bounds = { left: 0, top: 0, width: 0, height: 0 };
  private readonly mascotBounds = { left: 0, top: 0, right: 0, bottom: 0 };
  private lastBoundsSizeChanged = false;
  private readonly mascot: HTMLElement | null;
  private clientX = 0;
  private clientY = 0;
  private hasClientPointer = false;
  private lastWakeAt = Number.NEGATIVE_INFINITY;

  private backend: RendererBackend = 'initializing';
  private disposed = false;
  private rafId = 0;
  private boundsDirty = true;
  private lastTimestamp = 0;
  /** Background renderer loop eligibility (also gates background disturbances). */
  private running = false;
  /** Coordinator rAF/input loop eligibility (background or auxiliary consumer). */
  private loopRunning = false;
  private auxiliaryMotion = false;
  /** Last observed primary pointer capability from real events, if any. */
  private fineFromEvents: boolean | null = null;

  private readonly reduceQuery = window.matchMedia(REDUCE_QUERY);
  private readonly finePrimaryQuery = window.matchMedia(FINE_PRIMARY_QUERY);
  private readonly fineAnyQuery = window.matchMedia(FINE_ANY_QUERY);

  private mutationObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  constructor(hero: HTMLElement) {
    this.hero = hero;
    this.mascot = hero.querySelector<HTMLElement>('[data-hero-mascot]');
    for (let i = 0; i < MOTION_DEFAULTS.maxWakes; i += 1) {
      this.wakePool.push({ x: 0, y: 0, energy: 0, bornAt: 0 });
    }
    for (let i = 0; i < MOTION_DEFAULTS.maxPulses; i += 1) {
      this.pulsePool.push({ x: 0, y: 0, strength: 0, source: 'pointer', bornAt: 0 });
    }
    this.state = {
      rawPosition: null,
      position: this.truthyPosition,
      normalized: this.truthyNormalized,
      velocity: this.truthyVelocity,
      energy: 0,
      pointerInside: false,
      decorative: false,
      pointerType: 'unknown',
      theme: readTheme(),
      motionMode: readMotionMode(this.reduceQuery.matches),
      heroVisible: true,
      documentVisible: !document.hidden,
      paused: document.documentElement.dataset.motionPaused === 'true',
      finePointer: this.finePrimaryQuery.matches || this.fineAnyQuery.matches,
      frame: { delta: 0, ambientTime: 0, interactionTime: 0 },
      heroSize: { width: 0, height: 0 },
      renderer: 'initializing',
      canAnimate: true,
      running: false,
      auxiliaryMotion: false,
      wakes: this.wakeSamples,
      pulses: this.pulseSamples,
    };

    this.refreshBounds();
    this.updateDerived();
    this.attach();
    this.syncLoop();
  }

  getSnapshot(): Readonly<MotionSnapshot> {
    return this.state as unknown as Readonly<MotionSnapshot>;
  }

  subscribe(listener: MotionSubscriber): () => void {
    if (this.disposed) return () => {};
    this.subscribers.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.subscribers.delete(listener);
    };
  }

  setRendererBackend(backend: RendererBackend): void {
    if (this.disposed || this.backend === backend) return;
    this.backend = backend;
    this.externalChange();
  }

  setPaused(paused: boolean): void {
    if (this.disposed || this.state.paused === paused) return;
    this.state.paused = paused;
    if (paused) document.documentElement.dataset.motionPaused = 'true';
    else delete document.documentElement.dataset.motionPaused;
    this.externalChange();
  }

  /** Register/unregister an auxiliary live consumer sharing input and lifecycle. */
  setAuxiliaryMotion(active: boolean): void {
    if (this.disposed || this.auxiliaryMotion === active) return;
    this.auxiliaryMotion = active;
    this.externalChange();
  }

  togglePaused(): void {
    this.setPaused(!this.state.paused);
  }

  emitDisturbance(input: DisturbanceInput): boolean {
    if (this.disposed || !this.running) return false;
    if (!Number.isFinite(input.x) || !Number.isFinite(input.y)) return false;
    const width = this.state.heroSize.width;
    const height = this.state.heroSize.height;
    if (width <= 0 || height <= 0) return false;
    const strengthInput = input.strength ?? 1;
    const strength = clamp01(Number.isFinite(strengthInput) ? strengthInput : 1);
    if (strength <= 0) return false;
    const source =
      input.source === 'touch' || input.source === 'mascot' || input.source === 'pointer'
        ? input.source
        : 'pointer';
    let pulse: MutablePulse;
    if (this.pulseSamples.length >= MOTION_DEFAULTS.maxPulses) {
      pulse = this.pulseSamples[0] as MutablePulse;
      for (let i = 1; i < this.pulseSamples.length; i += 1) {
        this.pulseSamples[i - 1] = this.pulseSamples[i];
      }
      this.pulseSamples[this.pulseSamples.length - 1] = pulse;
    } else {
      const pooled = this.pulsePool.pop();
      if (!pooled) return false;
      pulse = pooled;
      this.pulseSamples.push(pulse);
    }
    pulse.x = Math.min(width, Math.max(0, input.x));
    pulse.y = Math.min(height, Math.max(0, input.y));
    pulse.strength = strength;
    pulse.source = source;
    pulse.bornAt = this.state.frame.interactionTime;
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.backend = 'disposed';
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.removeListeners();
    this.mutationObserver?.disconnect();
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.mutationObserver = null;
    this.resizeObserver = null;
    this.intersectionObserver = null;
    this.subscribers.clear();
    this.clearTransient();
    this.running = false;
    this.loopRunning = false;
    this.auxiliaryMotion = false;
    this.state.running = false;
    this.state.auxiliaryMotion = false;
    this.state.canAnimate = false;
    this.state.renderer = 'disposed';
  }

  private attach(): void {
    this.hero.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.hero.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    this.hero.addEventListener('pointercancel', this.onPointerLeave, { passive: true });
    this.hero.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('scroll', this.onViewportChange, { passive: true });
    window.addEventListener('resize', this.onViewportChange, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.reduceQuery.addEventListener('change', this.onReduceChange);
    this.finePrimaryQuery.addEventListener('change', this.onFineChange);
    this.fineAnyQuery.addEventListener('change', this.onFineChange);

    this.mutationObserver = new MutationObserver(this.onRootMutation);
    this.mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-motion', 'data-motion-paused'],
    });

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(this.onViewportChange);
      this.resizeObserver.observe(this.hero);
    }
    if ('IntersectionObserver' in window) {
      this.intersectionObserver = new IntersectionObserver(this.onIntersection, {
        threshold: 0,
      });
      this.intersectionObserver.observe(this.hero);
    }
  }

  private removeListeners(): void {
    this.hero.removeEventListener('pointermove', this.onPointerMove);
    this.hero.removeEventListener('pointerleave', this.onPointerLeave);
    this.hero.removeEventListener('pointercancel', this.onPointerLeave);
    this.hero.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('scroll', this.onViewportChange);
    window.removeEventListener('resize', this.onViewportChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.reduceQuery.removeEventListener('change', this.onReduceChange);
    this.finePrimaryQuery.removeEventListener('change', this.onFineChange);
    this.fineAnyQuery.removeEventListener('change', this.onFineChange);
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    this.clientX = event.clientX;
    this.clientY = event.clientY;
    this.hasClientPointer = true;

    const pointerType = normalizePointerType(event.pointerType);
    if (pointerType === 'touch') {
      // Touch never drives the decorative follower or hover material; a touch
      // pointer also proves the primary interaction is not a fine pointer.
      this.fineFromEvents = false;
      this.state.finePointer = false;
      this.clearPointerPresence();
      return;
    }
    if (pointerType !== 'mouse' && pointerType !== 'pen') return;

    // An actual mouse/pen event is authoritative even on hybrid devices (or
    // environments whose primary pointer media query reports none).
    this.fineFromEvents = true;
    this.state.finePointer = true;
    if (!this.loopRunning) return;
    if (this.boundsDirty) this.refreshBounds();
    if (!this.pointWithinHero(event.clientX, event.clientY)) return;

    const x = event.clientX - this.bounds.left;
    const y = event.clientY - this.bounds.top;
    const decorative =
      !this.isSuppressedTarget(event.target) && !this.isPointOverMascot(event.clientX, event.clientY);

    if (!this.state.pointerInside) {
      // Entering fresh: snap both raw and smoothed positions so no artificial
      // wake or velocity is generated by the first sample.
      this.rawPoint.x = x;
      this.rawPoint.y = y;
      this.truthyPosition.x = x;
      this.truthyPosition.y = y;
      this.truthyVelocity.x = 0;
      this.truthyVelocity.y = 0;
      this.truthyVelocity.magnitude = 0;
      this.state.energy = 0;
      this.releaseWakeSamples();
      this.lastWakeAt = Number.NEGATIVE_INFINITY;
      this.state.pointerInside = true;
      this.state.rawPosition = this.rawPoint;
    } else {
      this.rawPoint.x = x;
      this.rawPoint.y = y;
      this.state.rawPosition = this.rawPoint;
    }

    this.state.decorative = decorative;
    this.state.pointerType = pointerType;
    this.updateDerived();
  };

  private readonly onPointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    this.clientX = event.clientX;
    this.clientY = event.clientY;
    this.clearPointerPresence();
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    const pointerType = normalizePointerType(event.pointerType);
    if (pointerType === 'mouse' || pointerType === 'pen') {
      this.fineFromEvents = true;
      this.state.finePointer = true;
    } else if (pointerType === 'touch') {
      this.fineFromEvents = false;
      this.state.finePointer = false;
      this.clearPointerPresence();
    }
    if (!this.running) return;
    if (pointerType === 'mouse' && event.button !== 0) return;
    if (
      this.isSuppressedTarget(event.target) ||
      this.isPointOverMascot(event.clientX, event.clientY)
    ) {
      return;
    }
    if (this.boundsDirty) this.refreshBounds();
    if (!this.pointWithinHero(event.clientX, event.clientY)) return;
    this.emitDisturbance({
      x: event.clientX - this.bounds.left,
      y: event.clientY - this.bounds.top,
      strength: 1,
      source: pointerType === 'touch' ? 'touch' : 'pointer',
    });
  };

  private readonly onViewportChange = (): void => {
    if (this.disposed) return;
    // While the frame loop is live, bounds refresh happens at the start of the
    // next frame (before any drawing) to keep layout reads out of event bursts.
    if (this.loopRunning) {
      this.boundsDirty = true;
      return;
    }
    this.refreshBounds();
    if (this.lastBoundsSizeChanged) {
      this.externalChange();
    } else {
      this.updateDerived();
    }
  };

  private readonly onVisibilityChange = (): void => {
    if (this.disposed) return;
    this.state.documentVisible = !document.hidden;
    this.externalChange();
  };

  private readonly onReduceChange = (): void => {
    if (this.disposed) return;
    this.state.motionMode = readMotionMode(this.reduceQuery.matches);
    this.externalChange();
  };

  private readonly onFineChange = (): void => {
    if (this.disposed) return;
    this.fineFromEvents = null;
    this.state.finePointer = this.fineAvailable();
    if (!this.state.finePointer) this.clearPointerPresence();
    this.externalChange();
  };

  private readonly onRootMutation = (): void => {
    if (this.disposed) return;
    this.state.theme = readTheme();
    this.state.motionMode = readMotionMode(this.reduceQuery.matches);
    this.state.paused = document.documentElement.dataset.motionPaused === 'true';
    this.externalChange();
  };

  private readonly onIntersection = (entries: IntersectionObserverEntry[]): void => {
    if (this.disposed) return;
    const entry = entries[entries.length - 1];
    if (!entry) return;
    const visible = entry.isIntersecting;
    if (this.state.heroVisible === visible) return;
    this.state.heroVisible = visible;
    this.externalChange();
  };

  private externalChange(): void {
    this.syncLoop();
    this.publish();
  }

  private syncLoop(): void {
    this.updateDerived();
    if (this.loopRunning) {
      if (!this.rafId) {
        this.lastTimestamp = 0;
        this.state.frame.delta = 0;
        this.rafId = requestAnimationFrame(this.frame);
      }
    } else {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      this.lastTimestamp = 0;
      this.state.frame.delta = 0;
      this.clearTransient();
    }
  }

  private readonly frame = (now: number): void => {
    this.rafId = 0;
    if (this.disposed) return;
    const wasLoopRunning = this.loopRunning;
    if (this.boundsDirty) this.refreshBounds();
    this.updateDerived();
    if (!this.loopRunning) {
      this.lastTimestamp = 0;
      this.state.frame.delta = 0;
      if (wasLoopRunning) this.publish();
      return;
    }

    const delta = this.lastTimestamp
      ? Math.min(MOTION_DEFAULTS.maxFrameDelta, Math.max(0, (now - this.lastTimestamp) / 1000))
      : 0;
    this.lastTimestamp = now;
    this.state.frame.delta = delta;
    this.state.frame.ambientTime += delta * MOTION_DEFAULTS.ambientSpeed;
    this.state.frame.interactionTime += delta;

    this.updatePointer(delta);
    this.pruneTransient();
    this.updateDerived();
    this.publish();
    if (this.loopRunning) {
      this.rafId = requestAnimationFrame(this.frame);
    }
  };

  private updatePointer(delta: number): void {
    const state = this.state;
    const velocity = this.truthyVelocity;

    if (state.pointerInside && state.rawPosition) {
      const lagX = state.rawPosition.x - this.truthyPosition.x;
      const lagY = state.rawPosition.y - this.truthyPosition.y;
      const lag = Math.hypot(lagX, lagY);
      const oldX = this.truthyPosition.x;
      const oldY = this.truthyPosition.y;
      const smoothing = 1 - Math.exp(-delta * MOTION_DEFAULTS.pointerSmoothing);

      if (delta > 0) {
        this.truthyPosition.x += lagX * smoothing;
        this.truthyPosition.y += lagY * smoothing;
        const instantX = (this.truthyPosition.x - oldX) / delta;
        const instantY = (this.truthyPosition.y - oldY) / delta;
        const velocitySmoothing = 1 - Math.exp(-delta * 18);
        velocity.x += (instantX - velocity.x) * velocitySmoothing;
        velocity.y += (instantY - velocity.y) * velocitySmoothing;
        this.boundVelocity();
      } else {
        velocity.x = 0;
        velocity.y = 0;
        velocity.magnitude = 0;
      }

      const energyTarget = clamp01(velocity.magnitude / MOTION_DEFAULTS.fullEnergyVelocity);
      state.energy += (energyTarget - state.energy) * (delta > 0 ? smoothing : 0);

      if (
        delta > 0 &&
        state.decorative &&
        state.finePointer &&
        state.pointerType !== 'touch' &&
        state.frame.interactionTime - this.lastWakeAt >= MOTION_DEFAULTS.wakeMinInterval &&
        lag > MOTION_DEFAULTS.wakeMinLag
      ) {
        let sample: MutableWake | undefined;
        if (this.wakeSamples.length >= MOTION_DEFAULTS.maxWakes) {
          sample = this.wakeSamples[0] as MutableWake;
          for (let i = 1; i < this.wakeSamples.length; i += 1) {
            this.wakeSamples[i - 1] = this.wakeSamples[i];
          }
          this.wakeSamples[this.wakeSamples.length - 1] = sample;
        } else {
          sample = this.wakePool.pop();
          if (sample) this.wakeSamples.push(sample);
        }
        if (sample) {
          sample.x = this.truthyPosition.x;
          sample.y = this.truthyPosition.y;
          sample.energy = 0.35 + state.energy * 0.65;
          sample.bornAt = state.frame.interactionTime;
          this.lastWakeAt = state.frame.interactionTime;
        }
      }
    } else {
      const decay = delta > 0 ? 1 - Math.exp(-delta * MOTION_DEFAULTS.pointerSmoothing) : 0;
      velocity.x += (0 - velocity.x) * decay;
      velocity.y += (0 - velocity.y) * decay;
      this.boundVelocity();
      state.energy += (0 - state.energy) * decay;
      if (state.energy < 0.0005) state.energy = 0;
    }
  }

  private boundVelocity(): void {
    const velocity = this.truthyVelocity;
    const magnitude = Math.hypot(velocity.x, velocity.y);
    const max = MOTION_DEFAULTS.maxPointerVelocity;
    if (magnitude > max && magnitude > 0) {
      const scale = max / magnitude;
      velocity.x *= scale;
      velocity.y *= scale;
      velocity.magnitude = max;
    } else {
      velocity.magnitude = magnitude;
    }
  }

  private pruneTransient(): void {
    const interactionTime = this.state.frame.interactionTime;
    let write = 0;
    for (let read = 0; read < this.wakeSamples.length; read += 1) {
      const sample = this.wakeSamples[read];
      if (interactionTime - sample.bornAt >= MOTION_DEFAULTS.wakeLifetime) {
        this.wakePool.push(sample as MutableWake);
      } else {
        if (write !== read) this.wakeSamples[write] = sample;
        write += 1;
      }
    }
    this.wakeSamples.length = write;

    write = 0;
    for (let read = 0; read < this.pulseSamples.length; read += 1) {
      const pulse = this.pulseSamples[read];
      if (interactionTime - pulse.bornAt >= MOTION_DEFAULTS.pulseLifetime) {
        this.pulsePool.push(pulse as MutablePulse);
      } else {
        if (write !== read) this.pulseSamples[write] = pulse;
        write += 1;
      }
    }
    this.pulseSamples.length = write;
  }

  private refreshBounds(): void {
    const rect = this.hero.getBoundingClientRect();
    const width = Math.max(0, rect.width);
    const height = Math.max(0, rect.height);
    const sizeChanged =
      Math.abs(width - this.bounds.width) > 0.5 || Math.abs(height - this.bounds.height) > 0.5;
    const positionChanged =
      Math.abs(rect.left - this.bounds.left) > 0.01 ||
      Math.abs(rect.top - this.bounds.top) > 0.01 ||
      sizeChanged;
    this.lastBoundsSizeChanged = sizeChanged;

    this.bounds.left = rect.left;
    this.bounds.top = rect.top;
    this.bounds.width = width;
    this.bounds.height = height;
    this.state.heroSize.width = width;
    this.state.heroSize.height = height;
    this.boundsDirty = false;

    if (this.mascot) {
      const mascotRect = this.mascot.getBoundingClientRect();
      this.mascotBounds.left = mascotRect.left;
      this.mascotBounds.top = mascotRect.top;
      this.mascotBounds.right = mascotRect.right;
      this.mascotBounds.bottom = mascotRect.bottom;
    } else {
      this.mascotBounds.left = 0;
      this.mascotBounds.top = 0;
      this.mascotBounds.right = 0;
      this.mascotBounds.bottom = 0;
    }

    if (positionChanged && this.state.pointerInside && this.hasClientPointer) {
      // Re-anchor the pointer after scroll/resize instead of keeping stale
      // hero-local coordinates, and clear wakes/pulses tied to old geometry.
      this.releaseWakeSamples();
      this.releasePulseSamples();
      this.lastWakeAt = Number.NEGATIVE_INFINITY;
      if (!this.pointWithinHero(this.clientX, this.clientY)) {
        this.clearPointerPresence();
      } else {
        const x = this.clientX - this.bounds.left;
        const y = this.clientY - this.bounds.top;
        this.truthyPosition.x = x;
        this.truthyPosition.y = y;
        this.rawPoint.x = x;
        this.rawPoint.y = y;
        this.state.rawPosition = this.rawPoint;
        this.truthyVelocity.x = 0;
        this.truthyVelocity.y = 0;
        this.truthyVelocity.magnitude = 0;
        this.state.energy = 0;
        const target = document.elementFromPoint(this.clientX, this.clientY);
        if (target instanceof Element && this.hero.contains(target)) {
          this.state.decorative =
            !this.isSuppressedTarget(target) &&
            !this.isPointOverMascot(this.clientX, this.clientY);
        } else {
          this.clearPointerPresence();
        }
      }
    }

    this.updateDerived();
  }

  private updateDerived(): void {
    const state = this.state;
    const width = state.heroSize.width;
    const height = state.heroSize.height;

    if (width > 0) this.truthyNormalized.x = clamp01(this.truthyPosition.x / width);
    else this.truthyNormalized.x = 0;
    if (height > 0) this.truthyNormalized.y = clamp01(this.truthyPosition.y / height);
    else this.truthyNormalized.y = 0;

    const forcedOff = state.motionMode === 'reduced' || state.motionMode === 'off';
    const hasSize = width > 0 && height > 0;
    const motionAllowed =
      !this.disposed &&
      !state.paused &&
      !forcedOff &&
      state.heroVisible &&
      state.documentVisible &&
      hasSize;
    state.canAnimate = motionAllowed;
    const liveBackend = this.backend === 'webgl' || this.backend === 'canvas2d';
    const nextRunning = motionAllowed && liveBackend;
    const nextLoopRunning = motionAllowed && (liveBackend || this.auxiliaryMotion);
    const wasLoopRunning = this.loopRunning;
    this.running = nextRunning;
    this.loopRunning = nextLoopRunning;
    state.running = nextRunning;
    state.auxiliaryMotion = this.auxiliaryMotion;
    if (wasLoopRunning && !nextLoopRunning) {
      // The frame loop has stopped; clear transient pointer state so a later
      // resume starts cleanly.
      this.clearTransient();
      state.frame.delta = 0;
    }

    if (this.backend === 'disposed') state.renderer = 'disposed';
    else if (this.backend === 'unavailable') state.renderer = 'unavailable';
    else if (this.backend === 'initializing') state.renderer = 'initializing';
    else if (this.backend === 'static') state.renderer = 'static';
    else if (forcedOff) state.renderer = 'static';
    else if (state.paused) state.renderer = 'paused';
    else state.renderer = this.backend;
  }

  private releaseWakeSamples(): void {
    for (let i = 0; i < this.wakeSamples.length; i += 1) {
      this.wakePool.push(this.wakeSamples[i] as MutableWake);
    }
    this.wakeSamples.length = 0;
  }

  private releasePulseSamples(): void {
    for (let i = 0; i < this.pulseSamples.length; i += 1) {
      this.pulsePool.push(this.pulseSamples[i] as MutablePulse);
    }
    this.pulseSamples.length = 0;
  }

  private clearTransient(): void {
    this.releaseWakeSamples();
    this.releasePulseSamples();
    this.lastWakeAt = Number.NEGATIVE_INFINITY;
    this.clearPointerPresence();
  }

  private clearPointerPresence(): void {
    this.state.pointerInside = false;
    this.state.decorative = false;
    this.state.rawPosition = null;
    this.state.energy = 0;
    this.truthyVelocity.x = 0;
    this.truthyVelocity.y = 0;
    this.truthyVelocity.magnitude = 0;
  }

  private fineAvailable(): boolean {
    if (this.fineFromEvents !== null) return this.fineFromEvents;
    return this.finePrimaryQuery.matches || this.fineAnyQuery.matches;
  }

  private pointWithinHero(clientX: number, clientY: number): boolean {
    const { left, top, width, height } = this.bounds;
    if (width <= 0 || height <= 0) return false;
    return clientX >= left && clientX <= left + width && clientY >= top && clientY <= top + height;
  }

  private isSuppressedTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return target.closest(SUPPRESS_INTERACTION_SELECTOR) !== null;
  }

  private isPointOverMascot(clientX: number, clientY: number): boolean {
    const bounds = this.mascotBounds;
    return (
      bounds.right > bounds.left &&
      bounds.bottom > bounds.top &&
      clientX >= bounds.left &&
      clientX <= bounds.right &&
      clientY >= bounds.top &&
      clientY <= bounds.bottom
    );
  }

  private publish(): void {
    const snapshot = this.getSnapshot();
    for (const subscriber of this.subscribers) {
      subscriber(snapshot);
    }
  }
}
