import { MOTION_DEFAULTS } from './constants';
import type { MotionSnapshot } from './types';

/**
 * Decorative ring follower rendered inside #hero-cursor. Native browser cursor
 * remains intact and the follower never accepts pointer events.
 */
export class CursorFollower {
  private readonly ring: HTMLElement;
  private fade = 0;

  constructor(mount: HTMLElement) {
    const ring = document.createElement('span');
    ring.className = 'hero-cursor-ring';
    ring.dataset.heroCursorRing = '';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.opacity = '0';
    mount.appendChild(ring);
    this.ring = ring;
  }

  update(state: Readonly<MotionSnapshot>): void {
    const targetActive =
      state.running &&
      state.canAnimate &&
      state.pointerInside &&
      state.decorative &&
      state.finePointer &&
      state.pointerType !== 'touch';

    const delta = state.frame.delta;
    if (!targetActive) {
      if (!state.running || !state.canAnimate) {
        this.fade = 0;
      } else if (delta > 0) {
        this.fade += (0 - this.fade) * (1 - Math.exp(-delta * 14));
        if (this.fade < 0.004) this.fade = 0;
      } else {
        this.fade = 0;
      }
    } else {
      const rate = delta > 0 ? 14 : 30;
      this.fade += (1 - this.fade) * (1 - Math.exp(-(delta > 0 ? delta : 1 / 60) * rate));
    }

    if (this.fade <= 0.001) {
      this.ring.style.opacity = '0';
      this.ring.dataset.active = 'false';
      return;
    }

    const energy = Math.max(0, Math.min(1, state.energy));
    const radius = MOTION_DEFAULTS.cursorDiameter / 2;
    const scale = 1 + energy * MOTION_DEFAULTS.cursorEnergyScale;
    const x = state.position.x - radius;
    const y = state.position.y - radius;
    const opacity = this.fade * (MOTION_DEFAULTS.cursorMinOpacity + energy * MOTION_DEFAULTS.cursorEnergyOpacity);

    this.ring.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
    this.ring.style.opacity = opacity.toFixed(3);
    this.ring.dataset.active = String(targetActive || this.fade > 0.01);
  }

  dispose(): void {
    this.ring.remove();
  }
}
