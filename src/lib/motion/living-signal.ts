/** Founder-preset Living Signal. All geometry and noise use section-local CSS pixels. */
import type { Disturbance, Theme } from './types';

export type SignalKind = 'hero' | 'cta';
export const SIGNAL_PRESET = Object.freeze({ speed: 1, response: .8, intensity: .5, desktopPitch: 7, mobilePitch: 6, drawHz: 30 });
export const SIGNAL_PALETTES = {
  dark: ['#746B65', '#B37758', '#E69A70'],
  light: ['#8C8075', '#B77A5C', '#D97D50'],
} as const;
export const clamp = (v: number, l = 0, h = 1): number => Math.min(h, Math.max(l, v));
export const smooth = (a: number, b: number, v: number): number => {
  const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export function hash(x: number, y: number): number {
  let a = (Math.imul(x + 2347, 374761393) + Math.imul(y + 197, 668265263)) | 0;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967295;
}
export function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}
export function fb(x: number, y: number): number {
  return .54 * noise(x, y) + .27 * noise(x * 2.03 + 14, y * 2.03 - 7)
    + .13 * noise(x * 4.11 - 4, y * 4.11 + 12) + .06 * noise(x * 8.19 + 27, y * 8.19);
}
export function surface(kind: SignalKind, width: number, height: number, dpr: number) {
  const patternHeight = kind === 'hero' ? Math.min(height, Math.max(1100, width * .90)) : height;
  const cap = kind === 'hero' ? 1_250_000 : 950_000;
  const scale = Math.min(dpr || 1, 1.5, Math.sqrt(cap / (width * patternHeight)));
  const backingWidth = Math.max(1, Math.floor(width * scale));
  const backingHeight = Math.max(1, Math.min(Math.floor(patternHeight * scale), Math.floor(cap / backingWidth)));
  return { width, height, patternHeight, backingWidth, backingHeight, pitch: width <= 640 ? 6 : 7 };
}
export function envelope(kind: SignalKind, x: number, y: number, width: number, height: number, ph: number): number {
  const q = x / width, r = kind === 'hero' ? y / Math.min(height, Math.max(930, width * .74)) : y / height;
  const g = (cx: number, cy: number, sx: number, sy: number): number => Math.exp(-(((q - cx) / sx) ** 2 + ((r - cy) / sy) ** 2));
  if (kind === 'cta') return Math.min(1.16, .99 * g(.93, .10, .52, .40) + .94 * g(.04, .63, .35, .48)
    + .72 * g(1.03, .63, .32, .45) + .34 * g(.20, -.04, .35, .30) + .09) * (1 - .85 * g(.5, .43, .29, .33));
  const field = Math.min(1.18, 1.02 * g(.89, .13, .53, .39) + .96 * g(.02, .40, .34, .54)
    + .82 * g(1, .58, .32, .47) + .48 * g(.26, -.03, .38, .29) + .42 * g(.36, .78, .51, .32) + .10);
  return field * (1 - .77 * g(.50, .34, .27, .29)) * (1 - smooth(.79, 1, y / ph));
}

/** No scheduler here: Hero consumes the coordinator; CTA owns one visibility-scoped loop. */
export class LivingSignalField {
  readonly pointer = { x: 0, y: 0, tx: 0, ty: 0, a: 0, target: 0 };
  readonly canvas: HTMLCanvasElement;
  phase = 0;
  private ctx: CanvasRenderingContext2D | null = null;
  private initialized = false;
  private disposed = false;
  private failed = false;
  private width = 0;
  private height = 0;
  private ph = 0;
  private dpr = 0;
  private pitch = 7;
  private dark = false;
  // Eleven Float64 attributes: original field values, cached phase sin/cos and grid indices.
  private cells = new Float64Array(0);
  private count = 0;
  private columnInfluence = new Float64Array(0);
  private rowInfluence = new Float64Array(0);
  private next = new Int32Array(0);
  private widths = new Float64Array(0);
  private readonly heads = new Int32Array(36);
  private readonly tails = new Int32Array(36);
  private readonly pulses = Array.from({ length: 3 }, () => ({ x: 0, y: 0, strength: 0, age: 0 }));
  private pulseCount = 0;
  private elapsedDraw = 0;
  private dirty = true;

  constructor(private readonly mount: HTMLElement, readonly kind: SignalKind) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = kind === 'hero' ? 'hero-canvas' : 'signal-field';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.addEventListener('contextlost', this.onFailure);
  }
  get backend(): 'canvas2d' | 'unavailable' | 'static' {
    return this.failed ? 'unavailable' : this.mount.dataset.signalReady === 'true' ? 'canvas2d' : 'static';
  }
  get cellCount(): number { return this.count; }
  init(): boolean {
    if (this.disposed || this.failed) return false;
    if (this.initialized) return !!this.ctx;
    this.initialized = true;
    try { this.ctx = this.canvas.getContext('2d', { alpha: true }); } catch { this.ctx = null; }
    if (!this.ctx) { this.onFailure(); return false; }
    this.mount.append(this.canvas); return true;
  }
  resize(width: number, height: number, dpr = window.devicePixelRatio || 1): boolean {
    if (this.disposed || this.failed) return false;
    if (!(width > 0 && height > 0) || !Number.isFinite(width + height + dpr)) {
      this.width = this.height = 0; this.canvas.hidden = true;
      delete this.mount.dataset.signalReady; this.clearPointer(); return false;
    }
    if (!this.init()) return false;
    if (width === this.width && height === this.height && dpr === this.dpr) return false;
    this.width = width; this.height = height; this.dpr = dpr;
    const size = surface(this.kind, width, height, dpr);
    this.ph = size.patternHeight; this.pitch = size.pitch;
    this.canvas.hidden = false;
    this.canvas.style.height = `${this.ph}px`;
    this.canvas.width = size.backingWidth; this.canvas.height = size.backingHeight;
    try { this.ctx!.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / this.ph, 0, 0); }
    catch { this.onFailure(); return false; }
    const capacity = Math.ceil(width / this.pitch) * Math.ceil(this.ph / this.pitch);
    this.cells = new Float64Array(capacity * 11);
    this.next = new Int32Array(capacity); this.widths = new Float64Array(capacity);
    this.count = 0;
    this.columnInfluence = new Float64Array(Math.ceil(width / this.pitch));
    this.rowInfluence = new Float64Array(Math.ceil(this.ph / this.pitch));
    const k = this.kind === 'hero' ? 125 : 105;
    for (let y = this.pitch * .5; y < this.ph; y += this.pitch) for (let x = this.pitch * .5; x < width; x += this.pitch) {
      const e = envelope(this.kind, x, y, width, height, this.ph);
      if (e < .025) continue;
      const i = this.count++ * 11;
      this.cells[i] = x; this.cells[i + 1] = y; this.cells[i + 2] = e;
      this.cells[i + 3] = fb(x / k, y / k); this.cells[i + 4] = fb(x / k + 3.7, y / k - 2.8);
      this.cells[i + 5] = hash(Math.floor(x / this.pitch), Math.floor(y / this.pitch));
      this.cells[i + 6] = fb(x / 230 + 7, y / 210 - 14); const phase = noise(x / 180 + 31, y / 180) * 6.283;
      this.cells[i + 7] = Math.sin(phase); this.cells[i + 8] = Math.cos(phase);
      this.cells[i + 9] = Math.floor(x / this.pitch); this.cells[i + 10] = Math.floor(y / this.pitch);
    }
    this.clearPointer(); this.pulseCount = 0; this.dirty = true; return true;
  }
  setTheme(theme: Theme): void {
    const dark = this.kind === 'cta' || theme === 'dark';
    if (dark !== this.dark) { this.dark = dark; this.dirty = true; }
  }
  setPointer(x: number, y: number, active: boolean): void {
    this.pointer.tx = clamp(x, 0, this.width); this.pointer.ty = clamp(y, 0, this.ph); this.pointer.target = active ? 1 : 0;
  }
  clearPointer(): void {
    const p = this.pointer;
    if (p.a !== 0 || p.target !== 0) this.dirty = true;
    p.target = p.a = 0; p.tx = p.x; p.ty = p.y;
  }
  /** Freeze current phase/illumination; discard targets so resume cannot replay a hover. */
  stop(): void { this.pointer.target = 0; this.elapsedDraw = 0; }
  staticFrame(): void {
    if (this.phase !== 0 || this.pointer.a !== 0 || this.pulseCount !== 0) this.dirty = true;
    this.phase = 0; this.clearPointer(); this.pulseCount = 0; this.stop();
  }
  setPulses(pulses: readonly Disturbance[], interactionTime: number): void {
    this.pulseCount = 0;
    if (this.kind !== 'hero') return;
    for (let i = 0; i < Math.min(3, pulses.length); i++) {
      const p = pulses[i], age = interactionTime - p.bornAt;
      if (age < 0 || age > 2.1 || p.x < 0 || p.x > this.width || p.y < 0 || p.y > this.ph) continue;
      const target = this.pulses[this.pulseCount++];
      target.x = p.x; target.y = p.y; target.strength = p.strength; target.age = age;
    }
  }
  advance(delta: number): boolean {
    if (this.disposed || this.failed || !this.width || !this.height) return false;
    const dt = clamp(delta, 0, .05), p = this.pointer;
    this.phase += dt * SIGNAL_PRESET.speed;
    const k = 1 - Math.exp(-dt * 3.0);
    p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
    p.a += (p.target - p.a) * (1 - Math.exp(-dt * 1.7));
    this.elapsedDraw += dt;
    // Retain the fractional remainder, discarding missed draw slots (no catch-up burst).
    if (this.elapsedDraw >= 1 / SIGNAL_PRESET.drawHz - .0005) {
      const slots = Math.max(1, Math.floor(this.elapsedDraw * SIGNAL_PRESET.drawHz));
      this.elapsedDraw = Math.max(0, this.elapsedDraw - slots / SIGNAL_PRESET.drawHz); return this.render(true);
    }
    return this.render();
  }
  render(force = false): boolean {
    if (this.disposed || this.failed || !this.ctx || !this.width || !this.height || (!force && !this.dirty)) return false;
    const ctx = this.ctx, cells = this.cells, p = this.pointer;
    try {
      ctx.clearRect(0, 0, this.width, this.ph);
      this.heads.fill(-1); this.tails.fill(-1);
      const wave = Math.sin(this.phase * .68);
      const phaseSin = Math.sin(this.phase * .41), phaseCos = Math.cos(this.phase * .41);
      const baseMix = .22 + .20 * wave, illuminated = p.a > .001;
      // exp(-(dx²+dy²)/r²) is separable: cache once per grid column/row.
      if (illuminated) {
        for (let i = 0; i < this.columnInfluence.length; i++) {
          const dx = (i + .5) * this.pitch - p.x;
          this.columnInfluence[i] = p.a * Math.exp(-(dx ** 2) / (150 ** 2)) * .8;
        }
        for (let i = 0; i < this.rowInfluence.length; i++) {
          const dy = (i + .5) * this.pitch - p.y;
          this.rowInfluence[i] = Math.exp(-(dy ** 2) / (150 ** 2));
        }
      }
      for (let i = 0; i < this.count; i++) {
        const o = i * 11, x = cells[o], y = cells[o + 1], e = cells[o + 2], grain = cells[o + 5];
        const local = illuminated ? this.columnInfluence[cells[o + 9]] * this.rowInfluence[cells[o + 10]] : 0;
        let tap = 0;
        for (let j = 0; j < this.pulseCount; j++) {
          const pulse = this.pulses[j], age = pulse.age;
          const contribution = Math.exp(-(((Math.hypot(x - pulse.x, y - pulse.y) - age * 48) / 38) ** 2))
            * Math.max(0, 1 - age / 2.1) * .20 * .8 * pulse.strength;
          // Strongest of the existing max-three pulses: bounded, never duplicate a landing.
          tap = Math.max(tap, contribution);
        }
        const texture = mix(cells[o + 3], cells[o + 4], baseMix + .07 * (cells[o + 7] * phaseCos + cells[o + 8] * phaseSin));
        const cloud = smooth(.24, .67, texture), fragment = smooth(.07, .80, grain * .20 + texture * .8);
        const amount = clamp(e * (.22 + .92 * cloud) * fragment * .5 + local * (.23 + .45 * e) + tap);
        if (amount < .026) continue;
        const width = this.pitch * (.17 + .50 * smooth(.06, .70, amount)) * (.82 + .18 * grain);
        const opacity = clamp(amount * (this.dark ? .75 : .65));
        if (opacity < .018) continue;
        const ci = local > .085 || tap > .035 ? 2 : cells[o + 6] > .53 ? 1 : 0;
        const bin = ci * 12 + Math.min(11, Math.floor(opacity * 12 / .70));
        this.widths[i] = width; this.next[i] = -1;
        if (this.tails[bin] < 0) this.heads[bin] = i; else this.next[this.tails[bin]] = i;
        this.tails[bin] = i;
      }
      const colors = this.dark ? SIGNAL_PALETTES.dark : SIGNAL_PALETTES.light;
      for (let b = 0; b < 36; b++) {
        if (this.heads[b] < 0) continue;
        ctx.fillStyle = colors[Math.floor(b / 12)]; ctx.globalAlpha = (b % 12 + .5) * .70 / 12; ctx.beginPath();
        for (let i = this.heads[b]; i >= 0; i = this.next[i]) {
          const o = i * 11, width = this.widths[i]; ctx.rect(cells[o] - width * .5, cells[o + 1] - width * .5, width, width);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      this.dirty = false; this.canvas.dataset.visible = 'true'; this.mount.dataset.signalReady = 'true'; return true;
    } catch { this.onFailure(); return false; }
  }
  private readonly onFailure = (): void => {
    this.failed = true; this.ctx = null; this.canvas.dataset.visible = 'false';
    delete this.mount.dataset.signalReady; this.stop();
  };
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.stop(); this.canvas.removeEventListener('contextlost', this.onFailure);
    this.canvas.remove(); delete this.mount.dataset.signalReady; this.ctx = null;
    this.cells = new Float64Array(0); this.next = new Int32Array(0); this.widths = new Float64Array(0); this.columnInfluence = new Float64Array(0); this.rowInfluence = new Float64Array(0); this.count = 0;
  }
}
