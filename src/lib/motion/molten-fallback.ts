import { MOTION_DEFAULTS } from './constants';
import type { Disturbance, MotionSnapshot } from './types';

/**
 * Live Canvas2D approximation of Molten Horizon, ported from the lab's broad
 * folded-band branch. Used only when WebGL cannot be initialized or a context is
 * lost. Never runs at the same time as the WebGL renderer.
 */
export class MoltenFallbackRenderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null = null;
  private readonly points = new Float32Array(65 * 2);
  private readonly bandGradients: Array<CanvasGradient | null> = new Array(26).fill(null);
  private leftWash: CanvasGradient | null = null;
  private rightWash: CanvasGradient | null = null;
  private centerGradient: CanvasGradient | null = null;
  private gradientWidth = 0;
  private gradientHeight = 0;
  private gradientDark: boolean | null = null;
  private visible = false;

  constructor(parent: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hero-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.dataset.heroCanvas = 'fallback';
    this.canvas.dataset.visible = 'false';
    parent.appendChild(this.canvas);
  }

  init(): boolean {
    try {
      const ctx = this.canvas.getContext('2d', { alpha: false });
      if (!ctx) return false;
      this.ctx = ctx;
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  resize(width: number, height: number): void {
    this.canvas.width = Math.max(1, width);
    this.canvas.height = Math.max(1, height);
    this.gradientWidth = 0;
    this.gradientHeight = 0;
    this.gradientDark = null;
    this.centerGradient = null;
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.canvas.dataset.visible = String(visible);
  }

  private rippleAt(
    x: number,
    y: number,
    pulses: readonly Disturbance[],
    interactionTime: number,
  ): number {
    let amount = 0;
    for (let i = 0; i < pulses.length; i += 1) {
      const pulse = pulses[i];
      const age = interactionTime - pulse.bornAt;
      if (age < 0 || age > MOTION_DEFAULTS.pulseLifetime) continue;
      const dx = x - pulse.x;
      const dy = y - pulse.y;
      const delta = Math.hypot(dx, dy) - age * MOTION_DEFAULTS.pulsePropagation;
      amount += Math.exp(-(delta * delta) / 784) * Math.exp(-age * 2.2) * pulse.strength * 12;
    }
    return amount;
  }

  /** Gradients only change with size or theme; cache them to avoid per-frame allocations. */
  private ensureGradients(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dark: boolean,
  ): void {
    if (
      this.gradientWidth === w &&
      this.gradientHeight === h &&
      this.gradientDark === dark &&
      this.centerGradient
    ) {
      return;
    }
    this.gradientWidth = w;
    this.gradientHeight = h;
    this.gradientDark = dark;

    const height = Math.min(h * 0.8, w * 1.05);
    const side = Math.min(w * 0.39, 520);
    const solid = dark ? '#1D1D1E' : '#F5F2EE';

    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const sideSign = sideIndex === 0 ? -1 : 1;
      const edge = sideSign < 0 ? 0 : w;
      const wash = ctx.createRadialGradient(edge, height * 0.28, 0, edge, height * 0.28, side * 1.5);
      wash.addColorStop(0, dark ? '#663D2D' : '#F7B78F');
      wash.addColorStop(1, dark ? '#1D1D1E00' : '#F5F2EE00');
      if (sideIndex === 0) this.leftWash = wash;
      else this.rightWash = wash;

      for (let k = 0; k < 13; k += 1) {
        const x0 = edge - sideSign * ((k * side) / 13 - side * 0.16);
        const span = (side / 13) * 1.45;
        const band = ctx.createLinearGradient(x0 - sideSign * span, 0, x0, 0);
        band.addColorStop(0, dark ? '#49281f' : '#D3916E');
        band.addColorStop(0.28, dark ? '#9d4628' : '#E7A886');
        band.addColorStop(0.55, dark ? '#ee9b68' : '#FFE3CB');
        band.addColorStop(0.72, dark ? '#9f4d2f' : '#F2BF9F');
        band.addColorStop(1, dark ? '#3b2522' : '#BF7859');
        this.bandGradients[sideIndex * 13 + k] = band;
      }
    }

    const center = ctx.createLinearGradient(0, 0, w, 0);
    center.addColorStop(0, `${solid}00`);
    center.addColorStop(0.24, `${solid}22`);
    center.addColorStop(0.43, `${solid}E8`);
    center.addColorStop(0.57, `${solid}E8`);
    center.addColorStop(0.76, `${solid}22`);
    center.addColorStop(1, `${solid}00`);
    this.centerGradient = center;
  }

  render(state: Readonly<MotionSnapshot>): boolean {
    const ctx = this.ctx;
    const w = state.heroSize.width;
    const h = state.heroSize.height;
    if (!ctx || w <= 0 || h <= 0 || this.canvas.width <= 0 || this.canvas.height <= 0) {
      return false;
    }

    const t = state.frame.ambientTime;
    const interactionTime = state.frame.interactionTime;
    const dark = state.theme === 'dark';
    const live = state.canAnimate && state.running;
    const px = state.position.x;
    const py = state.position.y;
    const act =
      live && state.pointerInside && state.decorative ? MOTION_DEFAULTS.strength : 0;

    ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = dark ? '#1D1D1E' : '#F5F2EE';
    ctx.fillRect(0, 0, w, h);
    this.ensureGradients(ctx, w, h, dark);

    const height = Math.min(h * 0.8, w * 1.05);
    const side = Math.min(w * 0.39, 520);
    const reach = Math.max(MOTION_DEFAULTS.minReach, w * MOTION_DEFAULTS.reachWidthRatio);
    const pulses = state.pulses;
    const wakes = state.wakes;
    const points = this.points;

    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const sideSign = sideIndex === 0 ? -1 : 1;
      const edge = sideSign < 0 ? 0 : w;
      const wash = sideIndex === 0 ? this.leftWash : this.rightWash;
      if (wash) {
        ctx.fillStyle = wash;
        ctx.fillRect(sideSign < 0 ? 0 : w - side * 1.5, 0, side * 1.5, height);
      }

      for (let k = 0; k < 13; k += 1) {
        const x0 = edge - sideSign * ((k * side) / 13 - side * 0.16);
        const span = (side / 13) * 1.45;
        for (let j = 0; j <= 64; j += 1) {
          const u = j / 64;
          const wave =
            Math.sin(u * 7 + t * 0.52 + k * 0.25) * side * 0.13 +
            Math.sin(u * 13 - t * 0.3 + k * 0.2) * side * 0.07 +
            Math.cos(u * 3.1 + t * 0.18) * side * 0.11;
          const rawX = x0 + sideSign * wave;
          const y = u * height;
          const dx = rawX - px;
          const dy = y - py;
          const influenceK = act ? Math.exp(-(dx * dx + dy * dy) / (reach * reach)) * act : 0;
          points[j * 2] = rawX + dx * influenceK * 0.32 - dy * influenceK * 0.18;
          points[j * 2 + 1] =
            y +
            dy * influenceK * 0.25 +
            dx * influenceK * 0.13 +
            this.rippleAt(rawX, y, pulses, interactionTime);
        }

        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let j = 1; j <= 64; j += 1) {
          ctx.lineTo(points[j * 2], points[j * 2 + 1]);
        }
        for (let j = 64; j >= 0; j -= 1) {
          ctx.lineTo(points[j * 2] - sideSign * span, points[j * 2 + 1]);
        }
        ctx.closePath();

        const band = this.bandGradients[sideIndex * 13 + k];
        if (band) ctx.fillStyle = band;
        ctx.globalAlpha = 0.9 - k * 0.035;
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let j = 1; j <= 64; j += 1) {
          ctx.lineTo(points[j * 2], points[j * 2 + 1]);
        }
        ctx.strokeStyle = dark ? '#F7B78F' : '#FFF3E6';
        ctx.globalAlpha = 0.21;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Quiet center behind the hero copy.
    if (this.centerGradient) {
      ctx.fillStyle = this.centerGradient;
      ctx.fillRect(0, 0, w, h);
    }

    for (let i = 0; i < pulses.length; i += 1) {
      const pulse = pulses[i];
      const age = interactionTime - pulse.bornAt;
      if (age < 0 || age > MOTION_DEFAULTS.pulseLifetime) continue;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, Math.max(1, age * MOTION_DEFAULTS.pulsePropagation), 0, Math.PI * 2);
      ctx.strokeStyle = dark ? '#F7B78F' : '#E66A36';
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = Math.exp(-age * 2.7) * 0.6 * pulse.strength;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (wakes.length > 1) {
      ctx.lineCap = 'round';
      for (let i = 1; i < wakes.length; i += 1) {
        const a = wakes[i - 1];
        const b = wakes[i];
        const age = interactionTime - b.bornAt;
        const life = Math.max(0, 1 - age / MOTION_DEFAULTS.wakeLifetime);
        if (life <= 0) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = dark ? '#F7B78F' : '#E66A36';
        ctx.globalAlpha = life * 0.42;
        ctx.lineWidth = 2 + i * 0.45;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    return true;
  }

  dispose(): void {
    this.canvas.remove();
    this.ctx = null;
  }
}
