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

const GL_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec3 a_xy_e;
layout(location = 2) in vec4 a_tex;
layout(location = 3) in vec2 a_phase;
uniform vec2 u_css_size;
uniform float u_base_mix;
uniform float u_phase_sin;
uniform float u_phase_cos;
uniform float u_dark;
uniform float u_pitch;
uniform float u_pointer_a;
uniform vec2 u_pointer;
uniform int u_pulse_count;
uniform vec4 u_pulses[3];
uniform vec3 u_palette[3];
out vec4 v_color;
float smooth01(float a, float b, float v) {
  float u = clamp((v - a) / (b - a), 0.0, 1.0);
  return u * u * (3.0 - 2.0 * u);
}
void main() {
  float x = a_xy_e.x, y = a_xy_e.y, e = a_xy_e.z;
  float b3 = a_tex.x, b4 = a_tex.y, grain = a_tex.z, g6 = a_tex.w;
  float texture = mix(b3, b4, u_base_mix + .07 * (a_phase.x * u_phase_cos + a_phase.y * u_phase_sin));
  float cloud = smooth01(.24, .67, texture);
  float fragment = smooth01(.07, .80, grain * .20 + texture * .8);
  float local = 0.0;
  if (u_pointer_a > .001) {
    float dx = x - u_pointer.x;
    float dy = y - u_pointer.y;
    local = u_pointer_a * exp(-(dx * dx) / 22500.0) * exp(-(dy * dy) / 22500.0) * .8;
  }
  float tap = 0.0;
  for (int j = 0; j < 3; j++) {
    if (j >= u_pulse_count) break;
    vec4 pulse = u_pulses[j];
    float d = length(vec2(x - pulse.x, y - pulse.y)) - pulse.z * 48.0;
    float contribution = exp(-((d / 38.0) * (d / 38.0))) * max(0.0, 1.0 - pulse.z / 2.1) * .20 * .8 * pulse.w;
    tap = max(tap, contribution);
  }
  float amount = clamp(e * (.22 + .92 * cloud) * fragment * .5 + local * (.23 + .45 * e) + tap, 0.0, 1.0);
  if (amount < .026) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    v_color = vec4(0.0);
    return;
  }
  float width = u_pitch * (.17 + .50 * smooth01(.06, .70, amount)) * (.82 + .18 * grain);
  float opacity = clamp(amount * (u_dark > .5 ? .75 : .65), 0.0, 1.0);
  if (opacity < .018) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    v_color = vec4(0.0);
    return;
  }
  int ci = (local > .085 || tap > .035) ? 2 : (g6 > .53 ? 1 : 0);
  int bin = min(11, int(floor(opacity * 12.0 / .70)));
  float alpha = (float(bin) + .5) * .70 / 12.0;
  v_color = vec4(u_palette[ci], alpha);
  vec2 pos = vec2(x, y) + a_corner * width * .5;
  gl_Position = vec4(pos.x / u_css_size.x * 2.0 - 1.0, 1.0 - pos.y / u_css_size.y * 2.0, 0.0, 1.0);
}`;

const GL_FRAGMENT_SHADER = `#version 300 es
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
in vec4 v_color;
out vec4 out_color;
void main() {
  out_color = v_color;
}`;

interface GLUniforms {
  cssSize: WebGLUniformLocation | null;
  baseMix: WebGLUniformLocation | null;
  phaseSin: WebGLUniformLocation | null;
  phaseCos: WebGLUniformLocation | null;
  dark: WebGLUniformLocation | null;
  pitch: WebGLUniformLocation | null;
  pointerA: WebGLUniformLocation | null;
  pointer: WebGLUniformLocation | null;
  pulseCount: WebGLUniformLocation | null;
  pulses: WebGLUniformLocation | null;
  palette: WebGLUniformLocation | null;
}

const GL_PALETTES = {
  dark: new Float32Array([116 / 255, 107 / 255, 101 / 255, 179 / 255, 119 / 255, 88 / 255, 230 / 255, 154 / 255, 112 / 255]),
  light: new Float32Array([140 / 255, 128 / 255, 117 / 255, 183 / 255, 122 / 255, 92 / 255, 217 / 255, 125 / 255, 80 / 255]),
} as const;

/** No scheduler here: Hero consumes the coordinator; CTA owns one visibility-scoped loop. */
export class LivingSignalField {
  readonly pointer = { x: 0, y: 0, tx: 0, ty: 0, a: 0, target: 0 };
  canvas: HTMLCanvasElement;
  phase = 0;
  private mode: 'none' | 'gl' | 'cpu' = 'none';
  private readonly preferWebGL = typeof WebGL2RenderingContext !== 'undefined';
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
  private gl: WebGL2RenderingContext | null = null;
  private glProgram: WebGLProgram | null = null;
  private glVao: WebGLVertexArrayObject | null = null;
  private glQuadBuffer: WebGLBuffer | null = null;
  private glInstanceBuffer: WebGLBuffer | null = null;
  private glUniforms: GLUniforms | null = null;
  private readonly glPulseData = new Float32Array(12);

  constructor(private readonly mount: HTMLElement, readonly kind: SignalKind) {
    this.canvas = this.createCanvas();
  }

  private createCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.className = this.kind === 'hero' ? 'hero-canvas' : 'signal-field';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('contextlost', this.onFailure);
    canvas.addEventListener('webglcontextlost', this.onFailure);
    return canvas;
  }

  private detachCanvas(canvas: HTMLCanvasElement): void {
    canvas.removeEventListener('contextlost', this.onFailure);
    canvas.removeEventListener('webglcontextlost', this.onFailure);
  }

  get backend(): 'webgl' | 'canvas2d' | 'unavailable' | 'static' {
    if (this.failed) return 'unavailable';
    if (this.mount.dataset.signalReady !== 'true') return 'static';
    return this.mode === 'gl' ? 'webgl' : 'canvas2d';
  }
  get cellCount(): number { return this.count; }
  init(): boolean {
    if (this.disposed || this.failed) return false;
    if (this.initialized) return this.mode === 'gl' ? !!this.gl && !!this.glProgram : !!this.ctx;
    this.initialized = true;
    if (this.preferWebGL && this.initWebGL()) {
      this.mode = 'gl';
      this.mount.append(this.canvas);
      return true;
    }
    if (this.preferWebGL) {
      this.detachCanvas(this.canvas);
      this.canvas.remove();
      this.cleanupWebGL(false);
      this.canvas = this.createCanvas();
    }
    try { this.ctx = this.canvas.getContext('2d', { alpha: true }); } catch { this.ctx = null; }
    if (!this.ctx) { this.onFailure(); return false; }
    this.mode = 'cpu';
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
    if (this.mode === 'gl') {
      if (!this.resizeWebGL()) { this.onFailure(); return false; }
    } else {
      try { this.ctx!.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / this.ph, 0, 0); }
      catch { this.onFailure(); return false; }
      const capacity = Math.ceil(width / this.pitch) * Math.ceil(this.ph / this.pitch);
      this.cells = this.buildCells();
      this.next = new Int32Array(capacity); this.widths = new Float64Array(capacity);
      this.columnInfluence = new Float64Array(Math.ceil(width / this.pitch));
      this.rowInfluence = new Float64Array(Math.ceil(this.ph / this.pitch));
    }
    this.clearPointer(); this.pulseCount = 0; this.dirty = true; return true;
  }
  private buildCells(): Float64Array<ArrayBuffer> {
    const capacity = Math.ceil(this.width / this.pitch) * Math.ceil(this.ph / this.pitch);
    const cells = new Float64Array(capacity * 11);
    this.count = 0;
    const k = this.kind === 'hero' ? 125 : 105;
    for (let y = this.pitch * .5; y < this.ph; y += this.pitch) for (let x = this.pitch * .5; x < this.width; x += this.pitch) {
      const e = envelope(this.kind, x, y, this.width, this.height, this.ph);
      if (e < .025) continue;
      const i = this.count++ * 11;
      cells[i] = x; cells[i + 1] = y; cells[i + 2] = e;
      cells[i + 3] = fb(x / k, y / k); cells[i + 4] = fb(x / k + 3.7, y / k - 2.8);
      cells[i + 5] = hash(Math.floor(x / this.pitch), Math.floor(y / this.pitch));
      cells[i + 6] = fb(x / 230 + 7, y / 210 - 14); const phase = noise(x / 180 + 31, y / 180) * 6.283;
      cells[i + 7] = Math.sin(phase); cells[i + 8] = Math.cos(phase);
      cells[i + 9] = Math.floor(x / this.pitch); cells[i + 10] = Math.floor(y / this.pitch);
    }
    return cells;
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
    if (this.disposed || this.failed || !this.width || !this.height || (!force && !this.dirty)) return false;
    if (this.mode === 'gl') return this.renderWebGL();
    if (!this.ctx) return false;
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
  private initWebGL(): boolean {
    try {
      const gl = this.canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        powerPreference: 'low-power',
      }) as WebGL2RenderingContext | null;
      if (!gl) return false;
      this.gl = gl;
      if (!this.createWebGLResources(gl)) {
        this.cleanupWebGL(false);
        return false;
      }
      return true;
    } catch {
      this.cleanupWebGL(false);
      return false;
    }
  }
  private createWebGLResources(gl: WebGL2RenderingContext): boolean {
    const compile = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, GL_VERTEX_SHADER);
    if (!vertex) return false;
    const fragment = compile(gl.FRAGMENT_SHADER, GL_FRAGMENT_SHADER);
    if (!fragment) {
      gl.deleteShader(vertex);
      return false;
    }
    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      return false;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }
    const vao = gl.createVertexArray();
    const quadBuffer = gl.createBuffer();
    const instanceBuffer = gl.createBuffer();
    if (!vao || !quadBuffer || !instanceBuffer) {
      if (vao) gl.deleteVertexArray(vao);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      if (instanceBuffer) gl.deleteBuffer(instanceBuffer);
      gl.deleteProgram(program);
      return false;
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 12);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 28);
    gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.glProgram = program;
    this.glVao = vao;
    this.glQuadBuffer = quadBuffer;
    this.glInstanceBuffer = instanceBuffer;
    this.glUniforms = {
      cssSize: gl.getUniformLocation(program, 'u_css_size'),
      baseMix: gl.getUniformLocation(program, 'u_base_mix'),
      phaseSin: gl.getUniformLocation(program, 'u_phase_sin'),
      phaseCos: gl.getUniformLocation(program, 'u_phase_cos'),
      dark: gl.getUniformLocation(program, 'u_dark'),
      pitch: gl.getUniformLocation(program, 'u_pitch'),
      pointerA: gl.getUniformLocation(program, 'u_pointer_a'),
      pointer: gl.getUniformLocation(program, 'u_pointer'),
      pulseCount: gl.getUniformLocation(program, 'u_pulse_count'),
      pulses: gl.getUniformLocation(program, 'u_pulses[0]') ?? gl.getUniformLocation(program, 'u_pulses'),
      palette: gl.getUniformLocation(program, 'u_palette[0]') ?? gl.getUniformLocation(program, 'u_palette'),
    };
    return true;
  }
  private resizeWebGL(): boolean {
    const gl = this.gl, instanceBuffer = this.glInstanceBuffer;
    if (!gl || !instanceBuffer) return false;
    const cells = this.buildCells();
    const count = this.count;
    const data = count > 0 ? new Float32Array(count * 9) : new Float32Array(0);
    for (let i = 0; i < count; i++) {
      const s = i * 11, d = i * 9;
      data[d] = cells[s]; data[d + 1] = cells[s + 1]; data[d + 2] = cells[s + 2];
      data[d + 3] = cells[s + 3]; data[d + 4] = cells[s + 4]; data[d + 5] = cells[s + 5];
      data[d + 6] = cells[s + 6]; data[d + 7] = cells[s + 7]; data[d + 8] = cells[s + 8];
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, count > 0 ? data : new Float32Array(4), gl.STATIC_DRAW);
    this.cells = new Float64Array(0);
    this.next = new Int32Array(0); this.widths = new Float64Array(0);
    this.columnInfluence = new Float64Array(0); this.rowInfluence = new Float64Array(0);
    return true;
  }
  private renderWebGL(): boolean {
    const gl = this.gl, program = this.glProgram, canvas = this.canvas, uniforms = this.glUniforms;
    if (!gl || !program || !uniforms) { this.onFailure(); return false; }
    try {
      if (gl.isContextLost()) { this.onFailure(); return false; }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (this.count > 0) {
        gl.useProgram(program);
        gl.bindVertexArray(this.glVao);
        const p = this.pointer;
        gl.uniform2f(uniforms.cssSize, this.width, this.ph);
        gl.uniform1f(uniforms.baseMix, .22 + .20 * Math.sin(this.phase * .68));
        gl.uniform1f(uniforms.phaseSin, Math.sin(this.phase * .41));
        gl.uniform1f(uniforms.phaseCos, Math.cos(this.phase * .41));
        gl.uniform1f(uniforms.dark, this.dark ? 1 : 0);
        gl.uniform1f(uniforms.pitch, this.pitch);
        gl.uniform1f(uniforms.pointerA, p.a);
        gl.uniform2f(uniforms.pointer, p.x, p.y);
        this.glPulseData.fill(0);
        for (let i = 0; i < this.pulseCount; i++) {
          const pulse = this.pulses[i], o = i * 4;
          this.glPulseData[o] = pulse.x; this.glPulseData[o + 1] = pulse.y;
          this.glPulseData[o + 2] = pulse.age; this.glPulseData[o + 3] = pulse.strength;
        }
        gl.uniform4fv(uniforms.pulses, this.glPulseData);
        gl.uniform1i(uniforms.pulseCount, this.pulseCount);
        gl.uniform3fv(uniforms.palette, this.dark ? GL_PALETTES.dark : GL_PALETTES.light);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
        gl.bindVertexArray(null);
      }
      this.dirty = false; canvas.dataset.visible = 'true'; this.mount.dataset.signalReady = 'true'; return true;
    } catch { this.onFailure(); return false; }
  }
  private cleanupWebGL(releaseContext: boolean): void {
    const gl = this.gl;
    if (this.canvas) this.canvas.removeEventListener('webglcontextlost', this.onFailure);
    if (gl) {
      try {
        if (this.glVao) gl.deleteVertexArray(this.glVao);
        if (this.glQuadBuffer) gl.deleteBuffer(this.glQuadBuffer);
        if (this.glInstanceBuffer) gl.deleteBuffer(this.glInstanceBuffer);
        if (this.glProgram) gl.deleteProgram(this.glProgram);
        if (releaseContext) gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch { /* already lost */ }
    }
    this.gl = null; this.glProgram = null; this.glVao = null;
    this.glQuadBuffer = null; this.glInstanceBuffer = null; this.glUniforms = null;
  }
  private readonly onFailure = (event?: Event): void => {
    if (this.disposed) return;
    if (event && event.type === 'webglcontextlost') event.preventDefault();
    this.failed = true;
    this.canvas.dataset.visible = 'false';
    delete this.mount.dataset.signalReady;
    this.stop();
    if (this.mode === 'gl') this.cleanupWebGL(false);
    this.ctx = null;
  };
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.stop(); this.detachCanvas(this.canvas);
    this.canvas.remove(); delete this.mount.dataset.signalReady;
    if (this.gl || this.mode === 'gl') this.cleanupWebGL(true);
    this.ctx = null;
    this.cells = new Float64Array(0); this.next = new Int32Array(0); this.widths = new Float64Array(0); this.columnInfluence = new Float64Array(0); this.rowInfluence = new Float64Array(0); this.count = 0;
  }
}
