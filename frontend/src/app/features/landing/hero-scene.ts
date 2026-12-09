import {
  ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, signal, viewChild
} from '@angular/core';

const VERTEX_SHADER = `
  attribute vec3 aPosition;
  attribute float aSeed;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uAspect;
  uniform float uScale;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vSeed;

  mat3 rotateY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 rotateX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }

  void main() {
    // Respiration lente et individuelle de chaque particule
    float breathe = 1.0 + 0.035 * sin(uTime * 0.7 + aSeed * 6.2831);
    vec3 p = aPosition * breathe;

    p = rotateX(0.32 + uPointer.y * 0.18) * rotateY(uTime * 0.055 + uPointer.x * 0.35) * p;

    float depth = p.z + 3.4;
    vec2 projected = p.xy / depth * 2.6 * uScale;
    projected.x /= uAspect;

    gl_Position = vec4(projected, 0.0, 1.0);
    gl_PointSize = (1.8 + aSeed * 2.6) * uPixelRatio * (3.4 / depth);

    // Les particules à l'avant sont plus lumineuses : lecture du volume
    vAlpha = smoothstep(4.9, 2.3, depth) * (0.45 + 0.55 * aSeed);
    vSeed = aSeed;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float soft = smoothstep(0.5, 0.0, d);
    // Violet et indigo de la palette TaskFlow
    vec3 violet = vec3(0.592, 0.278, 1.0);
    vec3 indigo = vec3(0.427, 0.435, 1.0);
    gl_FragColor = vec4(mix(violet, indigo, vSeed * vSeed), soft * vAlpha);
  }
`;

/** Points répartis uniformément sur une sphère (spirale de Fibonacci) + un anneau. */
function buildGeometry(count: number, ringCount: number): { positions: Float32Array; seeds: Float32Array } {
  const total = count + ringCount;
  const positions = new Float32Array(total * 3);
  const seeds = new Float32Array(total);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = golden * i;
    positions.set([Math.cos(theta) * radius, y, Math.sin(theta) * radius], i * 3);
    seeds[i] = Math.random();
  }

  // Anneau incliné, légèrement dispersé
  for (let j = 0; j < ringCount; j++) {
    const angle = (j / ringCount) * Math.PI * 2;
    const r = 1.55 + (Math.random() - 0.5) * 0.12;
    const tilt = 0.42;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    positions.set([x, z * Math.sin(tilt) + (Math.random() - 0.5) * 0.03, z * Math.cos(tilt)], (count + j) * 3);
    seeds[count + j] = 0.25 + Math.random() * 0.5;
  }

  return { positions, seeds };
}

/**
 * Scène 3D du hero en WebGL natif (aucune dépendance, ~3 000 particules).
 * - Rendu en pause hors écran ou onglet masqué ;
 * - une seule image fixe si l'utilisateur préfère réduire les animations ;
 * - repli CSS si WebGL est indisponible.
 */
@Component({
  selector: 'app-hero-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas #canvas aria-hidden="true" [class.ready]="ready()"></canvas>
    @if (fallback()) { <div class="fallback" aria-hidden="true"></div> }
  `,
  styles: `
    :host { position: absolute; inset: 0; display: block; pointer-events: none; }
    canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 1.6s var(--ease); }
    canvas.ready { opacity: 1; }
    .fallback {
      position: absolute;
      top: 50%; left: 50%;
      width: min(70vmin, 620px); aspect-ratio: 1;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      background:
        radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.9), transparent 45%),
        radial-gradient(circle at 50% 50%, rgba(151, 71, 255, 0.4), rgba(109, 111, 255, 0.1) 60%, transparent 70%);
      box-shadow: 0 0 120px rgba(151, 71, 255, 0.25);
    }
  `
})
export class HeroScene implements OnDestroy {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly ready = signal(false);
  protected readonly fallback = signal(false);

  private gl: WebGLRenderingContext | null = null;
  private frame = 0;
  private running = false;
  private visible = true;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private vertexCount = 0;
  private start = 0;
  private cleanup: (() => void)[] = [];

  constructor() {
    afterNextRender(() => this.init());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.cleanup.forEach(fn => fn());
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private init(): void {
    const canvas = this.canvas().nativeElement;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: true, powerPreference: 'low-power' });

    if (!gl) {
      this.fallback.set(true);
      return;
    }

    const program = this.createProgram(gl);
    if (!program) {
      this.fallback.set(true);
      return;
    }

    this.gl = gl;
    const small = window.innerWidth < 700;
    const { positions, seeds } = buildGeometry(small ? 1400 : 2600, small ? 260 : 520);
    this.vertexCount = seeds.length;

    this.bindAttribute(gl, program, 'aPosition', positions, 3);
    this.bindAttribute(gl, program, 'aSeed', seeds, 1);

    for (const name of ['uTime', 'uPointer', 'uAspect', 'uScale', 'uPixelRatio']) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    gl.enable(gl.BLEND);
    // Fond clair : mélange alpha classique (l'additif blanchirait la scène)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    this.resize();
    const resizeObserver = new ResizeObserver(() => this.resize());
    resizeObserver.observe(canvas);
    this.cleanup.push(() => resizeObserver.disconnect());

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.start = performance.now();
    this.ready.set(true);

    if (reduceMotion) {
      this.render(8000);
      return;
    }

    // Parallaxe au pointeur (lissée dans la boucle de rendu)
    const onPointer = (event: PointerEvent) => {
      this.pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    this.cleanup.push(() => window.removeEventListener('pointermove', onPointer));

    // Pause hors écran / onglet masqué
    const intersection = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.toggle();
    });
    intersection.observe(canvas);
    this.cleanup.push(() => intersection.disconnect());

    const onVisibility = () => this.toggle();
    document.addEventListener('visibilitychange', onVisibility);
    this.cleanup.push(() => document.removeEventListener('visibilitychange', onVisibility));

    this.toggle();
  }

  private toggle(): void {
    const shouldRun = this.visible && document.visibilityState === 'visible';

    if (shouldRun && !this.running) {
      this.running = true;
      const loop = (now: number) => {
        if (!this.running) return;
        this.render(now - this.start);
        this.frame = requestAnimationFrame(loop);
      };
      this.frame = requestAnimationFrame(loop);
    } else if (!shouldRun && this.running) {
      this.running = false;
      cancelAnimationFrame(this.frame);
    }
  }

  private render(elapsed: number): void {
    const gl = this.gl!;
    this.pointer.x += (this.pointer.tx - this.pointer.x) * 0.04;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * 0.04;

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(this.uniforms['uTime'], elapsed / 1000);
    gl.uniform2f(this.uniforms['uPointer'], this.pointer.x, this.pointer.y);
    gl.drawArrays(gl.POINTS, 0, this.vertexCount);
  }

  private resize(): void {
    const gl = this.gl;
    if (!gl) return;

    const canvas = gl.canvas as HTMLCanvasElement;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    gl.viewport(0, 0, width, height);
    const aspect = width / height;
    gl.uniform1f(this.uniforms['uAspect'], aspect);
    // Sphère toujours entière : échelle bornée par la plus petite dimension
    gl.uniform1f(this.uniforms['uScale'], aspect < 1 ? aspect * 0.62 : 0.62);
    gl.uniform1f(this.uniforms['uPixelRatio'], ratio);

    if (!this.running) this.render(performance.now() - this.start);
  }

  private createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };

    const vertex = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vertex || !fragment) return null;

    const program = gl.createProgram()!;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    gl.useProgram(program);
    return program;
  }

  private bindAttribute(
    gl: WebGLRenderingContext, program: WebGLProgram, name: string, data: Float32Array, size: number
  ): void {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  }
}
