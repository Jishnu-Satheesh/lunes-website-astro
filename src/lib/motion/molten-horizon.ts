import { MOTION_DEFAULTS } from './constants';
import { MoltenFallbackRenderer } from './molten-fallback';
import type { MotionSnapshot, RendererBackend } from './types';

const VERTEX_SHADER = `attribute vec2 a_position;void main(){gl_Position=vec4(a_position,0.,1.);}`;

const FRAGMENT_SHADER = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_resolution,u_size,u_pointer;
uniform float u_time,u_dark,u_influence,u_strength;
uniform vec4 u_wake[6];uniform vec4 u_pulse[3];
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return .55*noise(p)+.28*noise(p*2.07+vec2(12.3,4.1))+.12*noise(p*4.17)+.05*noise(p*8.3);}
float molten(vec2 p,float t){vec2 a=vec2(fb(p*1.9+vec2(t*.12,-t*.08)),fb(p*2.0+vec2(5.6,t*.1)));float x=p.x+.60*(a.x-.5)+.13*sin(p.y*4.+t*.45);float y=p.y+.35*(a.y-.5);return sin(8.8*x+2.2*sin(y*3.5-t*.35)+1.4*sin(x*3.-y*2.+t*.25))*.55+sin(15.*x-6.*y+2.*a.y)*.12+fb(vec2(x,y)*4.)*.36;}
void main(){
 vec2 uv=vec2(gl_FragCoord.x/u_resolution.x,1.-gl_FragCoord.y/u_resolution.y);vec2 px=uv*u_size;float scale=max(360.,u_size.x);vec2 p=px/scale;float t=u_time;
 vec2 d=(px-u_pointer)/scale;float reach=max(110.,u_size.x*.19)/scale;float influence=u_influence*u_strength*exp(-dot(d,d)/(reach*reach));
 vec2 q=p-d*influence*.43+vec2(-d.y,d.x)*influence*.18;
 float wake=0.;
 for(int i=0;i<6;i++){vec4 w=u_wake[i];if(w.w>0.&&w.z>0.){vec2 a=(px-w.xy)/scale;float r=length(a);float life=w.z;float local=exp(-r*r/(.009+life*.014))*w.w*life;q+=a*local*.21*u_strength;wake+=local*.18;}}
 float ripple=0.;for(int i=0;i<3;i++){vec4 e=u_pulse[i];if(e.w>0.){float r=length(px-e.xy);float delta=(r-e.z*230.);float v=exp(-delta*delta/1150.)*exp(-e.z*2.2)*e.w;ripple+=v;q+=normalize(px-e.xy+vec2(.01))*v*.012*u_strength;}}
 vec3 ivory=vec3(.9608,.949,.9333),graphite=vec3(.1137,.1137,.1176),stone=vec3(.9098,.8824,.8549),brand=vec3(.902,.416,.212),peach=vec3(.969,.718,.561),copper=vec3(.51,.21,.105),cream=vec3(1.,.89,.76);
 vec3 bg=mix(ivory,graphite,u_dark);vec3 c=bg;
 // Side-weighted material; the quiet copy region remains intact.
 float edge=smoothstep(.17,.52,abs(uv.x-.5));float vertical=1.-smoothstep(.53,.9,uv.y);float mask=(.10+.90*edge)*vertical;
 // Broad, moving metallic folds with analytic finite-difference normal lighting.
 vec2 v=q*vec2(1.25,1.0)+vec2(.07*sin(t*.22),0.);
 float z=molten(v,t),zx=molten(v+vec2(.005,0),t),zy=molten(v+vec2(0,.005),t);
 vec3 n=normalize(vec3((z-zx)*18.,(z-zy)*18.,.36));
 float diffuse=dot(n,normalize(vec3(-.50,-.4,1.)))*.5+.5;
 float spec=pow(max(0.,dot(n,normalize(vec3(.1,-.2,1.)))),18.);
 float bands=smoothstep(-.48,.6,z);float grain=noise(px*.7)*.035;
 vec3 day=mix(stone,mix(brand,peach,diffuse),.50+.3*bands);day=mix(day,cream,spec*.75);day-=grain;
 vec3 night=mix(vec3(.13,.09,.08),mix(copper,brand,bands),diffuse*.83);night+=peach*spec*.70;
 c=mix(bg,mix(day,night,u_dark),mask*(.83+.10*bands));
 float local=(wake*.18+ripple*.18+influence*.08)*vertical;
 c=mix(c,mix(brand,peach,u_dark*.4),clamp(local,0.,.34));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

interface Uniforms {
  resolution: WebGLUniformLocation | null;
  size: WebGLUniformLocation | null;
  pointer: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  dark: WebGLUniformLocation | null;
  influence: WebGLUniformLocation | null;
  strength: WebGLUniformLocation | null;
  wake: WebGLUniformLocation | null;
  pulse: WebGLUniformLocation | null;
}

function computeBackingSize(
  cssWidth: number,
  cssHeight: number,
  maxPixels: number,
  scaleCap: number,
): { width: number; height: number } {
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1;
  const fit = Math.sqrt(maxPixels / (cssWidth * cssHeight));
  const scale = Math.max(0.05, Math.min(dpr, scaleCap, fit));
  let width = Math.max(1, Math.floor(cssWidth * scale));
  let height = Math.max(1, Math.floor(cssHeight * scale));
  while (width * height > maxPixels && (width > 1 || height > 1)) {
    if (width >= height && width > 1) width -= 1;
    else if (height > 1) height -= 1;
    else break;
  }
  return { width, height };
}

export class MoltenHorizonRenderer {
  private readonly parent: HTMLElement;
  private readonly onBackendChange: (backend: RendererBackend) => void;

  private webglCanvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private uniforms: Uniforms | null = null;
  private readonly wakeData = new Float32Array(MOTION_DEFAULTS.maxWakes * 4);
  private readonly pulseData = new Float32Array(MOTION_DEFAULTS.maxPulses * 4);

  private fallback: MoltenFallbackRenderer | null = null;
  private backend: RendererBackend = 'initializing';
  private webglRendered = false;
  private lastWebGLWidth = 0;
  private lastWebGLCssWidth = 0;
  private lastWebGLCssHeight = 0;
  private lastWebGLQuality = 0;
  private lastFallbackWidth = 0;
  private lastFallbackCssWidth = 0;
  private lastFallbackCssHeight = 0;
  private lastFallbackQuality = 0;
  private lastCssWidth = 0;
  private lastCssHeight = 0;
  private quality = 1;
  private sampleFrames = 0;
  private sampleTime = 0;
  private warmupFrames = 24;
  private disposed = false;

  constructor(parent: HTMLElement, onBackendChange: (backend: RendererBackend) => void) {
    this.parent = parent;
    this.onBackendChange = onBackendChange;
  }

  /** Initializes the cheapest available live renderer and returns its backend. */
  init(): RendererBackend {
    if (this.disposed) return 'disposed';
    if (!this.parent.isConnected) {
      this.backend = 'unavailable';
      return this.backend;
    }
    if (this.initWebGL()) {
      this.backend = 'webgl';
      return this.backend;
    }
    if (this.initFallback()) {
      this.backend = 'canvas2d';
      return this.backend;
    }
    this.backend = 'unavailable';
    return this.backend;
  }

  render(state: Readonly<MotionSnapshot>): void {
    if (this.disposed) return;
    this.trackViewport(state);
    if (state.motionMode === 'reduced' || state.motionMode === 'off') {
      // Reduced/off motion contract: show the static CSS gradient only. Keep
      // the live backend initialized so clearing the preference resumes
      // without recreating shaders or contexts.
      this.hideWebGL();
      this.fallback?.setVisible(false);
      return;
    }
    if (state.heroSize.width <= 0 || state.heroSize.height <= 0) {
      // A zero-sized mount must never keep a stale canvas painted over the
      // static fallback; the next sized frame repaints and reveals it.
      this.hideWebGL();
      this.fallback?.setVisible(false);
      return;
    }
    this.samplePerformance(state);

    if (this.backend === 'webgl' && this.gl && this.program) {
      if (this.renderWebGL(state)) {
        this.showWebGL(true);
      }
      return;
    }
    if (this.backend === 'canvas2d' && this.fallback) {
      this.resizeFallback(state);
      const ok = this.fallback.render(state);
      if (ok) {
        this.fallback.setVisible(true);
        this.hideWebGL();
        this.backend = 'canvas2d';
      }
      return;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.removeWebGLListeners();
    if (this.gl) {
      if (this.program) this.gl.deleteProgram(this.program);
      if (this.buffer) this.gl.deleteBuffer(this.buffer);
      const ext = this.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
    this.program = null;
    this.buffer = null;
    this.uniforms = null;
    this.gl = null;
    if (this.webglCanvas) {
      this.webglCanvas.remove();
      this.webglCanvas = null;
    }
    if (this.fallback) {
      this.fallback.dispose();
      this.fallback = null;
    }
    this.backend = 'disposed';
  }

  private initWebGL(): boolean {
    try {
      const canvas = document.createElement('canvas');
      canvas.className = 'hero-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.dataset.heroCanvas = 'webgl';
      canvas.dataset.visible = 'false';
      canvas.addEventListener('webglcontextlost', this.onContextLost, { passive: false });
      canvas.addEventListener('webglcontextrestored', this.onContextRestored);
      this.webglCanvas = canvas;

      const gl =
        (canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          preserveDrawingBuffer: false,
          powerPreference: 'low-power',
          depth: false,
          stencil: false,
        }) as WebGLRenderingContext | null) ?? null;
      if (!gl) throw new Error('WebGL unavailable');
      this.gl = gl;
      if (!this.createResources(gl)) throw new Error('Shader initialization failed');

      this.parent.appendChild(canvas);
      this.webglRendered = false;
      this.lastWebGLWidth = 0;
      return true;
    } catch {
      this.cleanupFailedWebGL();
      return false;
    }
  }

  private createResources(gl: WebGLRenderingContext): boolean {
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

    const vertex = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    if (!vertex) return false;
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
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
    gl.bindAttribLocation(program, 0, 'a_position');
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      return false;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.program = program;
    this.buffer = buffer;
    this.uniforms = {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      size: gl.getUniformLocation(program, 'u_size'),
      pointer: gl.getUniformLocation(program, 'u_pointer'),
      time: gl.getUniformLocation(program, 'u_time'),
      dark: gl.getUniformLocation(program, 'u_dark'),
      influence: gl.getUniformLocation(program, 'u_influence'),
      strength: gl.getUniformLocation(program, 'u_strength'),
      wake:
        gl.getUniformLocation(program, 'u_wake[0]') ?? gl.getUniformLocation(program, 'u_wake'),
      pulse:
        gl.getUniformLocation(program, 'u_pulse[0]') ?? gl.getUniformLocation(program, 'u_pulse'),
    };
    return true;
  }

  private resizeWebGL(state: Readonly<MotionSnapshot>): void {
    const gl = this.gl;
    const canvas = this.webglCanvas;
    if (!gl || !canvas) return;
    const cssWidth = state.heroSize.width;
    const cssHeight = state.heroSize.height;
    if (
      this.lastWebGLWidth > 0 &&
      this.lastWebGLCssWidth === cssWidth &&
      this.lastWebGLCssHeight === cssHeight &&
      this.lastWebGLQuality === this.quality
    ) {
      return;
    }
    const size = computeBackingSize(
      cssWidth,
      cssHeight,
      MOTION_DEFAULTS.maxBackingPixels * this.quality * this.quality,
      MOTION_DEFAULTS.defaultRenderScale,
    );
    canvas.width = size.width;
    canvas.height = size.height;
    this.lastWebGLWidth = size.width;
    this.lastWebGLCssWidth = cssWidth;
    this.lastWebGLCssHeight = cssHeight;
    this.lastWebGLQuality = this.quality;
    gl.viewport(0, 0, size.width, size.height);
  }

  private renderWebGL(state: Readonly<MotionSnapshot>): boolean {
    const gl = this.gl;
    const canvas = this.webglCanvas;
    const program = this.program;
    const uniforms = this.uniforms;
    if (!gl || !canvas || !program || !uniforms || gl.isContextLost()) return false;

    this.resizeWebGL(state);
    if (canvas.width <= 0 || canvas.height <= 0) return false;

    gl.useProgram(program);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, state.heroSize.width, state.heroSize.height);
    gl.uniform2f(uniforms.pointer, state.position.x, state.position.y);
    gl.uniform1f(uniforms.time, state.frame.ambientTime);
    gl.uniform1f(uniforms.dark, state.theme === 'dark' ? 1 : 0);
    const influence =
      state.running && state.canAnimate && state.pointerInside && state.decorative ? 1 : 0;
    gl.uniform1f(uniforms.influence, influence);
    gl.uniform1f(uniforms.strength, MOTION_DEFAULTS.strength);

    const interactionTime = state.frame.interactionTime;
    this.wakeData.fill(0);
    const wakes = state.wakes;
    for (
      let index = 0;
      index < wakes.length && index < MOTION_DEFAULTS.maxWakes;
      index += 1
    ) {
      const wake = wakes[index];
      const age = interactionTime - wake.bornAt;
      const life = Math.max(0, 1 - age / MOTION_DEFAULTS.wakeLifetime);
      if (life <= 0) continue;
      const offset = index * 4;
      this.wakeData[offset] = wake.x;
      this.wakeData[offset + 1] = wake.y;
      this.wakeData[offset + 2] = life;
      this.wakeData[offset + 3] = wake.energy;
    }
    gl.uniform4fv(uniforms.wake, this.wakeData);

    this.pulseData.fill(0);
    const pulses = state.pulses;
    for (
      let index = 0;
      index < pulses.length && index < MOTION_DEFAULTS.maxPulses;
      index += 1
    ) {
      const pulse = pulses[index];
      const age = interactionTime - pulse.bornAt;
      if (age < 0 || age >= MOTION_DEFAULTS.pulseLifetime) continue;
      const offset = index * 4;
      this.pulseData[offset] = pulse.x;
      this.pulseData[offset + 1] = pulse.y;
      this.pulseData[offset + 2] = age;
      this.pulseData[offset + 3] = pulse.strength;
    }
    gl.uniform4fv(uniforms.pulse, this.pulseData);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (gl.isContextLost()) return false;
    this.webglRendered = true;
    return true;
  }

  private showWebGL(visible: boolean): void {
    const canvas = this.webglCanvas;
    if (!canvas) return;
    const next = visible && this.webglRendered ? 'true' : 'false';
    if (canvas.dataset.visible !== next) canvas.dataset.visible = next;
  }

  private hideWebGL(): void {
    const canvas = this.webglCanvas;
    if (canvas && canvas.dataset.visible !== 'false') canvas.dataset.visible = 'false';
  }

  private initFallback(): boolean {
    if (this.fallback) return true;
    try {
      const fallback = new MoltenFallbackRenderer(this.parent);
      if (!fallback.init()) {
        fallback.dispose();
        return false;
      }
      this.fallback = fallback;
      this.lastFallbackWidth = 0;
      return true;
    } catch {
      return false;
    }
  }

  private resizeFallback(state: Readonly<MotionSnapshot>): void {
    const fallback = this.fallback;
    if (!fallback) return;
    const cssWidth = state.heroSize.width;
    const cssHeight = state.heroSize.height;
    if (
      this.lastFallbackWidth > 0 &&
      this.lastFallbackCssWidth === cssWidth &&
      this.lastFallbackCssHeight === cssHeight &&
      this.lastFallbackQuality === this.quality
    ) {
      return;
    }
    const size = computeBackingSize(
      cssWidth,
      cssHeight,
      786_432 * this.quality * this.quality,
      0.85,
    );
    fallback.resize(size.width, size.height);
    this.lastFallbackWidth = size.width;
    this.lastFallbackCssWidth = cssWidth;
    this.lastFallbackCssHeight = cssHeight;
    this.lastFallbackQuality = this.quality;
  }

  /** Internal performance guard: lower backing resolution on slow devices only. */
  private samplePerformance(state: Readonly<MotionSnapshot>): void {
    if (!state.running || state.frame.delta <= 0) return;
    if (this.warmupFrames > 0) {
      this.warmupFrames -= 1;
      return;
    }
    this.sampleTime += state.frame.delta;
    this.sampleFrames += 1;
    if (this.sampleFrames < 30) return;
    const average = this.sampleTime / this.sampleFrames;
    this.sampleTime = 0;
    this.sampleFrames = 0;
    const threshold = this.backend === 'canvas2d' ? 0.024 : 0.019;
    if (average > threshold && this.quality > 0.5) {
      this.quality = Math.max(0.5, this.quality * 0.85);
    }
  }

  private trackViewport(state: Readonly<MotionSnapshot>): void {
    const width = state.heroSize.width;
    const height = state.heroSize.height;
    if (width <= 0 || height <= 0) return;
    if (
      this.lastCssWidth > 0 &&
      (Math.abs(width - this.lastCssWidth) > 2 || Math.abs(height - this.lastCssHeight) > 2)
    ) {
      this.quality = 1;
      this.sampleFrames = 0;
      this.sampleTime = 0;
      this.warmupFrames = 12;
    }
    this.lastCssWidth = width;
    this.lastCssHeight = height;
  }

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.disposed) return;
    this.webglRendered = false;
    this.hideWebGL();
    this.program = null;
    this.buffer = null;
    this.uniforms = null;

    if (this.initFallback() && this.fallback) {
      const next: RendererBackend = 'canvas2d';
      if (this.backend !== next) {
        this.backend = next;
        this.onBackendChange(next);
      }
    } else {
      const next: RendererBackend = 'unavailable';
      if (this.backend !== next) {
        this.backend = next;
        this.onBackendChange(next);
      }
    }
  };

  private readonly onContextRestored = (): void => {
    if (this.disposed) return;
    const gl = this.gl ?? this.webglCanvas?.getContext('webgl') ?? null;
    if (gl) this.gl = gl as WebGLRenderingContext;
    const restored = !!this.gl && this.createResources(this.gl);
    if (restored) {
      this.webglRendered = false;
      this.lastWebGLWidth = 0;
      if (this.fallback) {
        this.fallback.dispose();
        this.fallback = null;
      }
      this.backend = 'webgl';
      this.onBackendChange('webgl');
    } else if (this.backend === 'webgl') {
      this.backend = 'unavailable';
      this.onBackendChange('unavailable');
    }
  };

  private removeWebGLListeners(): void {
    if (!this.webglCanvas) return;
    this.webglCanvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.webglCanvas.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  private cleanupFailedWebGL(): void {
    this.removeWebGLListeners();
    if (this.gl) {
      if (this.program) this.gl.deleteProgram(this.program);
      if (this.buffer) this.gl.deleteBuffer(this.buffer);
    }
    this.program = null;
    this.buffer = null;
    this.uniforms = null;
    this.gl = null;
    if (this.webglCanvas) {
      this.webglCanvas.remove();
      this.webglCanvas = null;
    }
  }
}
