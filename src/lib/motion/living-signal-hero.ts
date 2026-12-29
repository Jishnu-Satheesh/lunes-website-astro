import { LivingSignalField } from './living-signal';
import type { MotionSnapshot, RendererBackend } from './types';

/** Uses unscaled coordinator time; never changes its clock, inputs, cursor or mascot. */
export class LivingSignalHero {
  private readonly field: LivingSignalField;
  private latest: Readonly<MotionSnapshot> | null = null;
  private started = false;
  private disposed = false;
  private rendering = false;
  private reported: RendererBackend = 'initializing';
  private lastClock: number | null = null;
  private active = false;
  private pageSuspended = false;
  private blockedPointer: { x: number; y: number } | null = null;

  constructor(private readonly mount: HTMLElement, private readonly onBackend: (backend: RendererBackend) => void) {
    this.field = new LivingSignalField(mount, 'hero');
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
  }
  init(): RendererBackend {
    if (this.disposed) return 'disposed';
    this.started = true;
    if (this.latest) this.render(this.latest);
    return this.reported;
  }
  render(state: Readonly<MotionSnapshot>): void {
    this.latest = state;
    if (!this.started || this.disposed || this.rendering) return;
    this.rendering = true;
    try {
      const field = this.field;
      let visible = !this.pageSuspended && state.heroVisible && state.documentVisible;
      // The coordinator starts optimistic before its first intersection delivery.
      // Avoid allocating the field on a restored/deep-linked offscreen Hero.
      if (visible && !field.cellCount) {
        const rect = this.mount.getBoundingClientRect();
        visible = rect.top < window.innerHeight && rect.bottom > 0;
      }
      const expressive = state.motionMode === 'expressive';
      const active = visible && state.canAnimate && expressive;
      if (visible) field.resize(Math.round(state.heroSize.width), Math.round(state.heroSize.height));
      field.setTheme(state.theme);
      if (!expressive) field.staticFrame();
      if (active) {
        if (!this.active) {
          field.clearPointer();
          this.blockedPointer = state.rawPosition ? { ...state.rawPosition } : null;
        }
        const raw = state.rawPosition;
        if (!raw || (this.blockedPointer && (raw.x !== this.blockedPointer.x || raw.y !== this.blockedPointer.y))) this.blockedPointer = null;
        const hover = !this.blockedPointer && state.pointerInside && state.decorative && state.finePointer
          && (state.pointerType === 'mouse' || state.pointerType === 'pen');
        field.setPointer(raw?.x ?? field.pointer.x, raw?.y ?? field.pointer.y, hover);
        field.setPulses(state.pulses, state.frame.interactionTime);
        // Root/input/backend publications can repeat frame.delta: consume each clock increment once.
        const delta = this.lastClock === null ? 0 : state.frame.interactionTime - this.lastClock;
        field.advance(delta);
        this.lastClock = state.frame.interactionTime;
      } else {
        field.stop(); this.lastClock = null;
        if (!state.paused) field.clearPointer();
      }
      this.active = active;
      if (visible) field.render();
      const backend =
        (field.backend === 'canvas2d' || field.backend === 'webgl') && state.motionMode === 'quiet'
          ? 'static'
          : field.backend;
      if (backend !== this.reported) {
        // Update before notifying: setRendererBackend immediately republishes this snapshot.
        this.reported = backend; this.onBackend(backend);
      }
    } finally { this.rendering = false; }
  }
  private readonly onPageHide = (): void => {
    this.pageSuspended = true; this.active = false; this.lastClock = null; this.field.stop();
  };
  private readonly onPageShow = (): void => {
    this.pageSuspended = false; this.active = false; this.lastClock = null;
    if (this.latest) this.render(this.latest);
  };
  dispose(): void {
    if (this.disposed) return;
    window.removeEventListener('pagehide', this.onPageHide); window.removeEventListener('pageshow', this.onPageShow);
    this.disposed = true; this.active = false; this.lastClock = null; this.latest = null; this.field.dispose();
  }
}
