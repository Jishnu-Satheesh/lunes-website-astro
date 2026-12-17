/**
 * Shared types for the hero motion system.
 *
 * Coordinate convention:
 * - Hero-local positions are CSS pixels measured from the top-left of the hero's
 *   bounding box: x increases right, y increases down.
 * - Normalized positions are hero-local / hero size, clamped to 0..1, with the
 *   same top-left origin. Normalized Y increases downward. A future mascot adapter
 *   must explicitly convert that into the mascot's own (upward-positive) gaze
 *   convention instead of mapping whole-hero coordinates directly to eyes.
 */

export type Theme = 'light' | 'dark';

/**
 * Motion mode derived from the existing Task 002/003 contract:
 * prefers-reduced-motion wins over html[data-motion].
 */
export type MotionMode = 'expressive' | 'quiet' | 'off' | 'reduced';

export type PointerType = 'mouse' | 'pen' | 'touch' | 'unknown';

export type DisturbanceSource = 'pointer' | 'touch' | 'mascot';

export type RendererState =
  | 'static'
  | 'initializing'
  | 'webgl'
  | 'canvas2d'
  | 'paused'
  | 'unavailable'
  | 'disposed';

/** Internal backend tracked by the renderer lifecycle. */
export type RendererBackend = 'initializing' | 'webgl' | 'canvas2d' | 'static' | 'unavailable' | 'disposed';

export interface Point {
  x: number;
  y: number;
}

export interface PointerVelocity extends Point {
  /** Explicit unit: CSS pixels per second (hero-local axes). */
  unit: 'css-px/s';
  /** Bounded magnitude in CSS pixels per second. */
  magnitude: number;
}

export interface Disturbance {
  /** Hero-local CSS-pixel position. */
  readonly x: number;
  readonly y: number;
  /** 0..1 activation strength. */
  readonly strength: number;
  readonly source: DisturbanceSource;
  /** Unscaled interaction-clock timestamp in seconds. */
  readonly bornAt: number;
}

export interface WakeSample {
  /** Hero-local CSS-pixel position. */
  readonly x: number;
  readonly y: number;
  /** 0..1 movement energy when sampled. */
  readonly energy: number;
  /** Unscaled interaction-clock timestamp in seconds. */
  readonly bornAt: number;
}

export interface DisturbanceInput {
  /** Hero-local CSS-pixel x. */
  x: number;
  /** Hero-local CSS-pixel y. */
  y: number;
  /** 0..1 strength; clamped. */
  strength?: number;
  source: DisturbanceSource;
}

export interface MotionSnapshot {
  readonly rawPosition: Point | null;
  readonly position: Point;
  readonly normalized: Point;
  readonly velocity: PointerVelocity;
  readonly energy: number;
  readonly pointerInside: boolean;
  readonly decorative: boolean;
  readonly pointerType: PointerType;
  readonly theme: Theme;
  readonly motionMode: MotionMode;
  readonly heroVisible: boolean;
  readonly documentVisible: boolean;
  readonly paused: boolean;
  readonly finePointer: boolean;
  readonly frame: {
    /** Frame delta in seconds, clamped and 0 on the first frame after resume. */
    readonly delta: number;
    /** Ambient clock in seconds, already multiplied by the 0.25 flow speed. */
    readonly ambientTime: number;
    /** Unscaled interaction clock in seconds. */
    readonly interactionTime: number;
  };
  readonly heroSize: {
    /** Hero CSS width in pixels. */
    readonly width: number;
    /** Hero CSS height in pixels. */
    readonly height: number;
  };
  readonly renderer: RendererState;
  /** True when motion preference, pause state and visibility allow animation. */
  readonly canAnimate: boolean;
  /** True when the background renderer is live and the coordinator loop is running. */
  readonly running: boolean;
  /** True while a host consumer (the live mascot) needs the shared input/lifecycle loop. */
  readonly auxiliaryMotion: boolean;
  readonly wakes: readonly WakeSample[];
  readonly pulses: readonly Disturbance[];
}

export type MotionSubscriber = (state: Readonly<MotionSnapshot>) => void;

export interface HeroMotionController {
  readonly coordinator: import('./motion-coordinator').MotionCoordinator;
  dispose(): void;
}

export interface RendererUpdate {
  render: (state: Readonly<MotionSnapshot>) => void;
  dispose: () => void;
}
