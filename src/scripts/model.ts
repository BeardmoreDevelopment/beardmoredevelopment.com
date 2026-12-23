// The model that moves between the figure stages and rebuilds itself into each figure.
// Loaded on demand by drawing.ts, and only where WebGL is available.
import * as T from './three';
import { $, $$, clamp, onChange, reduced, scramble, sheets, slides, state, steps } from './page';

/** Seconds a figure moves after it is built. Under five, so nothing keeps moving beside the text. */
const PLAY_FOR = 3.8;
/** Seconds the drawing takes to catch up after the page has changed. */
const SETTLE = 2;

type Point = [x: number, y: number, z: number];

interface Block {
  mesh: T.Mesh;
  mat: T.ShaderMaterial;
  style: number;
  /** 0 is a wireframe, 1 is solid. */
  sol: number;
  p: T.Vector3;
  s: T.Vector3;
  /** Where the block is heading, and the size it is heading for. */
  tp: T.Vector3;
  ts: T.Vector3;
}

interface Uniforms {
  uSize: { value: T.Vector3 };
  uFill: { value: T.Color };
  uLine: { value: T.Color };
  uWidth: { value: number };
  uDash: { value: number };
  uSolid: { value: number };
}

interface Label {
  /** The block it is pinned to, if not the one at its own index. */
  i?: number;
  t: string;
  /** Which face of the block, and the marker style (see .lbl in global.css). */
  o?: Point;
  m?: 'u' | 'u2' | 'd' | 'c';
  v?: 1;
}

/** One figure: the camera angles, the function that places its blocks, and its labels. */
interface State {
  az: number;
  el: number;
  fn: (t: number) => void;
  conns?: boolean;
  floor?: number;
  labels: (Label | null | undefined)[];
}

/** Start drawing. Throws if WebGL is not available after all. */
export function initModel(canvas: HTMLCanvasElement, labelBox: HTMLElement): void {
  const root = document.documentElement;
  // The palette is authored in sRGB and drawn by custom shaders, so colours pass through untouched.
  T.ColorManagement.enabled = false;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

  const col = { paper: new T.Color(), ink: new T.Color(), accent: new T.Color() };
  type Ink = keyof typeof col;
  function readColors() {
    const cs = getComputedStyle(root);
    for (const k of Object.keys(col) as Ink[]) col[k].set(cs.getPropertyValue(`--${k}`).trim());
    wake();
  }
  new MutationObserver(readColors).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readColors);

  // style id -> [fill, line, dash length in world units]
  const STYLE: [fill: Ink, line: Ink, dash: number][] = [
    ['paper', 'ink', 0],      // 0 drawn block
    ['paper', 'accent', 0.3], // 1 dashed redline frame
    ['accent', 'paper', 0],   // 2 solid redline
    ['ink', 'paper', 0],      // 3 solid ink
    ['paper', 'accent', 0],   // 4 redline outline
  ];

  const vs = `
    uniform vec3 uSize; varying vec2 vUv; varying vec2 vDim; varying float vShade;
    void main(){
      vUv = uv; vec3 n = abs(normal);
      vDim = n.x > .5 ? uSize.zy : (n.y > .5 ? uSize.xz : uSize.xy);
      vShade = n.x > .5 ? .13 : (n.z > .5 ? .06 : 0.);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`;
  const fs = `
    uniform vec3 uFill; uniform vec3 uLine; uniform float uWidth; uniform float uDash; uniform float uSolid;
    varying vec2 vUv; varying vec2 vDim; varying float vShade;
    void main(){
      vec2 d = min(vUv, 1. - vUv) / max(fwidth(vUv), vec2(1e-6));
      float e = 1. - smoothstep(uWidth - .7, uWidth + .7, min(d.x, d.y));
      float along = d.x < d.y ? vUv.y * vDim.y : vUv.x * vDim.x;
      if (uDash > 0.) e *= step(.42, fract(along / uDash));
      if (!gl_FrontFacing) {
        // hidden edges, drawn dashed while the block is still a wireframe
        e *= step(.5, fract(along / .24));
        if (e < .5) discard;
      } else {
        float n = fract(sin(dot(floor(gl_FragCoord.xy / 2.), vec2(12.9898, 78.233))) * 43758.5453);
        if (e < .5 && n >= uSolid) discard;
      }
      gl_FragColor = vec4(mix(uFill * (1. - vShade), uLine, e), 1.);
    }`;

  // 5 named blocks, 35 packets, and spare blocks for detail (the record cloud, the data store, the queue)
  const NS = 5, NP = 35, NX = 34, X0 = NS + NP, N = X0 + NX, P = 0.24;
  const geo = new T.BoxGeometry(1, 1, 1);
  const boxes: Block[] = [];
  for (let i = 0; i < N; i++) {
    const mat = new T.ShaderMaterial({
      uniforms: {
        uSize: { value: new T.Vector3(1, 1, 1) }, uFill: { value: new T.Color() }, uLine: { value: new T.Color() },
        uWidth: { value: 1 }, uDash: { value: 0 }, uSolid: { value: 0 },
      },
      vertexShader: vs, fragmentShader: fs, side: T.DoubleSide,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const a = i * 2.399, r = 9 + (i % 5) * 1.5;
    boxes.push({
      mesh, mat, style: 0, sol: 0,
      p: new T.Vector3(Math.cos(a) * r, 2 + (i % 7), Math.sin(a) * r), s: new T.Vector3(0, 0, 0),
      tp: new T.Vector3(), ts: new T.Vector3(),
    });
  }
  const strutMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const struts: T.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const m = new T.Mesh(geo, strutMat);
    m.frustumCulled = false;
    scene.add(m);
    struts.push(m);
  }

  // the ground the figure stands on: a grid that fades out around it
  const floorMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { uCol: { value: new T.Color() }, uC: { value: new T.Vector3() }, uR: { value: 12 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform vec3 uCol; uniform vec3 uC; uniform float uR; varying vec3 vW;
      float grid(vec2 g){ vec2 a = abs(fract(g - .5) - .5) / fwidth(g); return (1. - min(min(a.x, a.y), 1.)) * clamp(1.3 - max(fwidth(g).x, fwidth(g).y) * 2.5, 0., 1.); }
      void main(){
        float fade = 1. - smoothstep(uR * .3, uR, length(vW.xz - uC.xz));
        float a = (grid(vW.xz) * .16 + grid(vW.xz / 5.) * .3) * fade;
        if (a < .004) discard;
        gl_FragColor = vec4(uCol, a);
      }`,
  });
  const floor = new T.Mesh(new T.PlaneGeometry(160, 160), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.frustumCulled = false;
  const ground = floorMat.uniforms as unknown as { uCol: { value: T.Color }; uC: { value: T.Vector3 }; uR: { value: number } };
  scene.add(floor);

  const put = (i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, st: number) => { const b = boxes[i]!; b.tp.set(x, y, z); b.ts.set(sx, sy, sz); b.style = st; };
  const hide = (i: number, x: number, y: number, z: number) => { const b = boxes[i]!; b.tp.set(x, y, z); b.ts.set(0, 0, 0); };
  const fr = (x: number) => x - Math.floor(x);
  const hash = (j: number) => fr(Math.sin(j * 127.1 + 3.7) * 43758.5453);
  const tmp = new T.Vector3();
  function along(pts: Point[], u: number) {
    let total = 0;
    const len: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!, b = pts[i + 1]!;
      len[i] = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      total += len[i]!;
    }
    let d = clamp(u, 0, 1) * total;
    for (let i = 0; i < len.length; i++) {
      const l = len[i]!;
      if (d <= l || i === len.length - 1) {
        const f = l ? d / l : 0, a = pts[i]!, b = pts[i + 1]!;
        return tmp.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
      }
      d -= l;
    }
    return tmp;
  }

  let conns: [number, number, number, number, number, number][] = [];
  const CLOUD = ['...##...', '.#####..', '#######.', '########', '.######.'];
  function flow(t: number, n: number, speed: number, big: boolean) {
    const fx = big ? 1.7 : 1.3, fz = big ? 4.8 : 3.8;
    // the org: a cloud made of record blocks
    hide(0, -5.2, 1.3, 0);
    let x = X0;
    for (let r = 0; r < CLOUD.length; r++) for (let c = 0; c < 8; c++) {
      if (CLOUD[CLOUD.length - 1 - r]![c] !== '#') continue;
      put(x++, -5.2 + (c - 3.5) * 0.46, 0.44 + r * 0.46 + Math.sin(t * 0.9 + c * 0.6 + r) * 0.035, ((c + r) % 2 ? 0.12 : -0.12), 0.4, 0.4, 0.4, (r * 8 + c) % 11 === 0 ? 4 : 0);
    }
    put(1, 0, 1.25, 0, fx * 2, 2.5, fz, 1);
    put(2, 5, 0.6, -3.2, 2.4, 1.2, 1.6, 0);
    // data store: three stacked plates
    put(3, 5, 0.25, 0, 2, 0.42, 1.6, 0);
    put(x++, 5, 0.78, 0, 2, 0.42, 1.6, 0);
    put(x++, 5, 1.31, 0, 2, 0.42, 1.6, 0);
    // queue: a row of waiting jobs
    put(4, 4.25, 0.3, 3.2, 0.45, 0.6, 1.2, 0);
    for (let q = 1; q < 4; q++) put(x++, 4.25 + q * 0.6, 0.3, 3.2, 0.45, 0.6, 1.2, q === 3 ? 4 : 0);
    conns = [];
    for (const h of [0.45, 0.9]) {
      conns.push([h < 0.5 ? -3.85 : -3.39, h, 0, -fx, h, 0]);
      for (let k = 0; k < 3; k++) conns.push([fx, h, (k - 1) * 1.12, 3.8, h, (k - 1) * 3.2]);
    }
    for (let j = 0; j < NP; j++) {
      const i = NS + j;
      if (j >= n) { hide(i, -5, 0.9, 0); continue; }
      const k = j % 3, inbound = j % 2, zk = (k - 1) * 3.2, h = inbound ? 0.9 : 0.45;
      let u = fr(t * speed + hash(j));
      const vis = u > 0.03 && u < 0.97;
      if (inbound) u = 1 - u;
      const p = along([[inbound ? -3.39 : -3.85, h, 0], [-fx, h, 0], [fx, h, zk * 0.35], [3.8, h, zk]], u);
      const s = vis ? P : 0;
      put(i, p.x, p.y, p.z, s, s, s, inbound ? 2 : 3);
    }
  }
  function layers(t: number) {
    put(0, 0, 4.55, 0, 5.6, 0.2, 2.6, 0);
    put(1, 0, 3.4, 0, 5.6, 1.1, 2.6, 0);
    put(2, 0, 1.9, 0, 5.6, 1.1, 2.6, 4);
    put(3, 0, 0.4, 0, 5.6, 1.1, 2.6, 0);
    put(4, 0, -0.75, 0, 5.6, 0.2, 2.6, 0);
    for (let j = 0; j < NP; j++) {
      const i = NS + j;
      if (j >= 14) { hide(i, 0, 1.9, 0); continue; }
      const c = j % 7, up = j >= 7;
      const u = fr(t * 0.11 + hash(j));
      const s = u > 0.03 && u < 0.97 ? 0.2 : 0;
      const y = up ? -0.6 + 5 * u : 4.4 - 5 * u;
      put(i, (c - 3) * 0.75 + (up ? 0.26 : 0), y, 0, s, s, s, up ? 2 : 3);
    }
  }
  function asyncLanes(t: number) {
    put(0, 0, 0.5, -1.7, 3.4, 1, 1.1, 0);
    put(1, 0, 0.5, 0, 3.4, 1, 1.1, 4);
    put(2, 0, 0.5, 1.7, 3.4, 1, 1.1, 0);
    put(3, -5.2, 0.08, 0, 3.6, 0.16, 4.8, 0);
    put(4, 5.2, 0.08, 0, 3.6, 0.16, 4.8, 0);
    for (let j = 0; j < NP; j++) {
      const i = NS + j;
      const lx = ((j % 5) - 2) * 0.62, lz = (Math.floor(j / 5) - 3) * 0.62, zl = ((j % 3) - 1) * 1.7;
      const u = fr(t * 0.045 + ((j * 12) % 35) / 35);
      const A: Point = [-5.2 + lx, 0.3, lz], B: Point = [-1.7, 0.5, zl], C: Point = [1.7, 0.5, zl], D: Point = [5.2 + lx, 0.3, lz];
      let p: Point, st = 0;
      if (u < 0.36) p = A;
      else if (u < 0.64) { const q = along([A, B, C, D], (u - 0.36) / 0.28); p = [q.x, q.y, q.z]; st = u > 0.5 ? 3 : 0; }
      else { p = D; st = 3; }
      const s = u > 0.02 && u < 0.95 ? P + 0.04 : 0;
      put(i, p[0], p[1], p[2], s, s, s, st);
    }
  }
  function components(t: number) {
    put(0, 0, 0.08, -2.75, 8.2, 0.16, 0.9, 0);
    put(1, -3.2, 0.08, 0.35, 1.8, 0.16, 4.9, 0);
    put(2, 1.05, 0.08, 0.35, 6.1, 0.16, 4.9, 0);
    put(3, 1.05, 0.3, -1.55, 5.5, 0.28, 0.55, 4);
    hide(4, 1.05, 0.2, 0.35);
    for (let j = 0; j < NP; j++) {
      const i = NS + j;
      if (j < 12) {
        const c = j % 4, r = Math.floor(j / 4);
        const lift = Math.max(0, Math.sin(t * 0.9 - (c + r) * 0.7)) * 0.22;
        put(i, 1.05 + (c - 1.5) * 1.4, 0.29 + lift, -0.55 + r * 1.1, 1.2, 0.26, 0.9, j % 5 === 0 ? 3 : 0);
      } else if (j < 18) put(i, -3.2, 0.25, -1.5 + (j - 12) * 0.72, 1.4, 0.18, 0.4, j === 12 ? 3 : 0);
      else if (j < 22) put(i, 1.2 + (j - 18) * 0.85, 0.25, -2.75, 0.6, 0.18, 0.4, 0);
      else if (j === 22) put(i, -3.4, 0.25, -2.75, 1, 0.18, 0.45, 2);
      else hide(i, 1.05, 0.2, 0.35);
    }
  }
  function stairs() {
    for (let k = 0; k < NS; k++) {
      const h = 0.7 + 0.7 * k;
      put(k, -4 + 2 * k, h / 2, 0, 2, h, 2.6, k === state.step ? 2 : 0);
    }
    for (let j = 0; j < NP; j++) hide(NS + j, -4 + 2 * (j % 5), 0.4, 0);
  }
  function block() {
    put(0, 0, 2.66, 0, 3.2, 1, 3.2, 0);
    put(1, 0, 1.58, 0, 3.2, 1, 3.2, 4);
    put(2, 0, 0.5, 0, 3.2, 1, 3.2, 0);
    hide(3, 0, 1.58, 0); hide(4, 0, 1.58, 0);
    for (let j = 0; j < NP; j++) hide(NS + j, 0, 1.58, 0);
  }
  function slot(t: number) {
    const d = 0.92;
    const at = (n: number): Point => [((n % 3) - 1) * d, 0.4 + Math.floor(n / 9) * d, ((Math.floor(n / 3) % 3) - 1) * d];
    for (let j = 0; j < NP; j++) { const p = at(j); put(NS + j, p[0], p[1], p[2], 0.8, 0.8, 0.8, 0); }
    const o = at(35);
    put(0, o[0], o[1] + 1.0 + Math.sin(t * 1.3) * 0.28, o[2], 0.8, 0.8, 0.8, 2);
    for (let k = 1; k < NS; k++) hide(k, 0, 1.5, 0);
  }

  const ISO = 35.264;
  const FW = innerWidth < 560 ? 'FRAMEWORK' : 'INTEGRATION FRAMEWORK';
  // The Services figure is seen from an angle that brings two labels close together.
  const FW_SHORT = innerWidth < 1100 ? 'FRAMEWORK' : FW;
  const U: Point = [0, 1, 0];
  const VERBS: Label[] =
    innerWidth < 560 ? [] : [{ i: NS, t: 'GET', v: 1 }, { i: NS + 2, t: 'POST', v: 1 }, { i: NS + 1, t: '200 OK', v: 1 }];
  const STATES: Record<string, State> = {
    system: { az: 45, el: ISO, fn: (t) => flow(t, 18, 0.06, false), conns: true,
      labels: [{ i: X0 + 26, t: 'SALESFORCE', o: [1, 1, 0] }, { t: FW }, { t: 'REST API' }, { i: X0 + 29, t: 'DATA STORE' }, { i: X0 + 30, t: 'QUEUES' }] },
    integration: { az: -38, el: 26, fn: (t) => flow(t, 35, 0.085, true), conns: true,
      labels: [{ i: X0 + 26, t: 'SALESFORCE', o: [1, 1, 0] }, { t: FW_SHORT }, { t: 'REST API', m: 'u2' }, { i: X0 + 29, t: 'DATA STORE' }, { i: X0 + 30, t: 'QUEUES' }, ...VERBS] },
    layers: { az: 0, el: 0, fn: layers, floor: -0.86,
      labels: [{ t: 'UI' }, { t: 'CONTROLLER', o: [0, 0, 1], m: 'c' }, { t: 'SERVICE', o: [0, 0, 1], m: 'c' }, { t: 'SELECTOR', o: [0, 0, 1], m: 'c' }, { t: 'DATA', o: [0, -1, 0], m: 'd' }] },
    async: { az: -45, el: ISO, fn: asyncLanes,
      labels: [{ t: 'QUEUEABLE APEX', o: [0, 1, -1] }, null, null, { t: 'WORK ITEMS', o: [0, 1, -1] }, { t: 'RESULTS', o: [0, 1, -1] }] },
    components: { az: -24, el: 50, fn: components,
      labels: [null, null, { t: 'SHARED COMPONENTS', o: [0, 1, 1], m: 'd' }, null, null] },
    stairs: { az: 45, el: ISO, fn: stairs, labels: [] },
    block: { az: 45, el: ISO, fn: block, labels: [{ t: 'KEEP IT SIMPLE' }, null, null, null, null] },
    slot: { az: 45, el: ISO, fn: slot, labels: [{ t: 'AVAILABLE' }, null, null, null, null] },
  };
  // one step per role, oldest at the bottom; the label is the month the role started
  for (const el of steps) {
    const k = Number(el.dataset.step);
    if (el.dataset.start) STATES.stairs!.labels[k] = { t: el.dataset.start.toUpperCase(), m: k % 2 ? 'u2' : 'u' };
  }

  const labelEls: { box: HTMLElement; text: HTMLElement }[] = [];
  for (let i = 0; i < 8; i++) {
    const box = document.createElement('div');
    const text = document.createElement('span');
    box.className = 'lbl';
    box.dataset.m = 'u';
    box.append(text);
    labelBox.append(box);
    labelEls.push({ box, text });
  }

  const rad = (d: number) => (d * Math.PI) / 180;
  const fit = { c: new T.Vector3(), w: 10, h: 10 };
  const cen = new T.Vector3(), cenT = new T.Vector3();
  let ex = 0, hold = false, holdTimer = 0;
  const view = { c: new T.Vector3(), upp: 0.03, az: rad(60), el: rad(48), ax: innerWidth / 2, ay: innerHeight / 2 };
  let cur = '', changedAt = 0, labelTick = 0, now = 0, first = true;
  // The figures move for a few seconds after they are built and then rest; see `playing` in frame().
  let clock = 0, speed = 1, playUntil = 0, still = reduced();

  const spare = () => { for (let i = X0; i < N; i++) hide(i, cenT.x, cenT.y, cenT.z); };
  function refit(S: State) {
    spare();
    S.fn(clock);
    const az = rad(S.az), el = rad(S.el);
    const R: Point = [Math.cos(az), 0, -Math.sin(az)];
    const Up: Point = [-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az)];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    const lo: Point = [1e9, 1e9, 1e9], hi: Point = [-1e9, -1e9, -1e9];
    for (let i = 0; i < NS + NP; i++) {
      const b = boxes[i]!;
      if (b.ts.x < 0.01) continue;
      for (let c = 0; c < 8; c++) {
        const x = b.tp.x + (c & 1 ? 0.5 : -0.5) * b.ts.x, y = b.tp.y + (c & 2 ? 0.5 : -0.5) * b.ts.y, z = b.tp.z + (c & 4 ? 0.5 : -0.5) * b.ts.z;
        const u = x * R[0] + y * R[1] + z * R[2], v = x * Up[0] + y * Up[1] + z * Up[2];
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
        lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z);
        hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z);
      }
    }
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2 + 0.3;
    fit.c.set(R[0] * cu + Up[0] * cv, R[1] * cu + Up[1] * cv, R[2] * cu + Up[2] * cv);
    cenT.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
    fit.w = u1 - u0 + 1.2;
    fit.h = v1 - v0 + 1.8;
  }
  function relabel(S: State) {
    const tick = ++labelTick;
    labelEls.forEach(({ box }) => box.classList.remove('on'));
    setTimeout(() => {
      if (tick !== labelTick) return;
      labelEls.forEach(({ box, text }, i) => {
        const L = S.labels[i];
        if (!L) return;
        box.dataset.m = L.m ?? 'u';
        box.classList.toggle('verb', !!L.v);
        box.classList.add('on');
        scramble(text, L.t);
      });
    }, first ? 700 : 320);
  }
  function setState(name: string) {
    const S = STATES[name];
    if (name === cur || !S) return;
    cur = name;
    changedAt = now;
    playUntil = now + PLAY_FOR;
    setHold(false);
    refit(S);
    relabel(S);
  }

  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced()) return;
    if (e.target instanceof Element && e.target.closest('.stage')) playUntil = Math.max(playUntil, now + 1.5);
    wake();
    ptr.tx = (e.clientX / innerWidth) * 2 - 1;
    ptr.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  // The button pulls the figure apart into an exploded view, and puts it back. Pressing and
  // holding the figure itself does the same for as long as it is held.
  const holdButtons = $$<HTMLButtonElement>('.hold');
  const setHold = (on: boolean) => {
    clearTimeout(holdTimer);
    if (on === hold) return;
    hold = on;
    root.classList.toggle('is-held', on);
    for (const button of holdButtons) {
      const word = $('span', button);
      if (word) word.textContent = (on ? button.dataset.back : button.dataset.apart) ?? '';
    }
    wake();
  };
  for (const button of holdButtons) button.addEventListener('click', () => setHold(!hold));
  let pressing = false;
  addEventListener('pointerdown', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (e.button !== 0 || hold || !target?.closest('.stage') || target.closest('button')) return;
    pressing = true;
    clearTimeout(holdTimer);
    if (e.pointerType === 'touch') holdTimer = window.setTimeout(() => setHold(true), 220);
    else setHold(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'blur']) {
    addEventListener(type, () => {
      if (pressing) setHold(false);
      pressing = false;
      clearTimeout(holdTimer);
    });
  }
  addEventListener('scroll', () => { if (!hold) clearTimeout(holdTimer); }, { passive: true });
  for (const el of $$('.stage')) el.addEventListener('contextmenu', (e) => e.preventDefault());
  const read = document.createElement('div');
  read.className = 'read';
  labelBox.append(read);
  let tickN = 0;

  let W = 0, H = 0, dpr = 1, last = 0;
  let host: Element | null = null;
  const mainEl = $('#main');
  const dir = new T.Vector3(), X = new T.Vector3(1, 0, 0), va = new T.Vector3(), vb = new T.Vector3(), pr = new T.Vector3();
  const fillT = new T.Color(), lineT = new T.Color(), vq = new T.Vector3();

  // Frames are only drawn while something is changing. `wake` starts the loop for long enough
  // for the figure to catch up; the loop ends when the figure has come to rest.
  let running = false, awakeUntil = 0;
  function wake() {
    awakeUntil = performance.now() / 1000 + (reduced() ? 0.2 : SETTLE);
    if (running || document.hidden) return;
    running = true;
    requestAnimationFrame(frame);
  }

  function frame(ms: number) {
    now = ms / 1000;
    const dt = clamp(now - last, 0.001, 0.05);
    last = now;
    still = reduced();

    const sheet = sheets[state.sheet]!;
    const stage = $('.stage', sheet)!;
    // On narrow screens the canvas lives inside the stage and scrolls with the page, so nothing has to chase the scroll.
    const compact = innerWidth < 960;
    const want = compact ? stage : document.body;
    if (host !== want) {
      host = want;
      root.classList.toggle('compact', compact);
      if (compact) stage.prepend(canvas, labelBox);
      else mainEl?.before(canvas, labelBox);
    }
    setState((sheet.id === 'services' ? slides[state.slide]?.dataset.fig : stage.dataset.fig) ?? '');
    const S = STATES[cur]!;
    const since = now - changedAt;

    const playing = !still && now < playUntil;
    speed += ((playing ? 1 : 0) - speed) * (1 - Math.exp(-dt * 4));
    if (!playing && speed < 0.02) speed = 0;
    if (!still) clock += dt * speed;

    // Another frame, unless everything has come to rest.
    if ((speed > 0 && !still) || Math.abs((hold ? 1 : 0) - ex) > 0.002 || now < awakeUntil) requestAnimationFrame(frame);
    else running = false;

    const sr = stage.getBoundingClientRect();
    if (compact && (sr.bottom < 0 || sr.top > innerHeight)) return;

    const cw = canvas.clientWidth, ch = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (cw !== W || ch !== H || d !== dpr) { W = cw; H = ch; dpr = d; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); }
    const t = still ? 0 : clock;

    // blocks
    spare();
    S.fn(t);
    ex += ((hold ? 1 : 0) - ex) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (first) cen.copy(cenT); else cen.lerp(cenT, still ? 1 : 1 - Math.exp(-dt * 3.2));
    const kCol = still ? 1 : 1 - Math.exp(-dt * 7);
    for (let i = 0; i < N; i++) {
      const b = boxes[i]!;
      const w = still ? 1 : clamp((since - i * 0.009) / 0.35, 0, 1);
      vq.copy(b.tp).sub(cenT).multiplyScalar(1 + 0.85 * ex).add(cenT);
      const solT = still || since - i * 0.009 > 0.55 ? 1 - ex : 0;
      b.sol += (solT - b.sol) * (still ? 1 : 1 - Math.exp(-dt * 5));
      if (still || (b.ts.x < 0.01 && b.s.x < 0.04)) { b.p.copy(vq); b.s.copy(b.ts); }
      else {
        b.p.lerp(vq, 1 - Math.exp(-dt * 5 * w));
        b.s.lerp(b.ts, 1 - Math.exp(-dt * 8 * w));
      }
      const st = STYLE[b.style]!, un = b.mat.uniforms as unknown as Uniforms;
      fillT.copy(col[st[0]]); lineT.copy(col[st[1]]);
      if (first) { un.uFill.value.copy(fillT); un.uLine.value.copy(lineT); }
      else { un.uFill.value.lerp(fillT, kCol); un.uLine.value.lerp(lineT, kCol); }
      un.uDash.value = st[2];
      un.uSolid.value = b.sol > 0.985 ? 1 : b.sol;
      un.uWidth.value = 0.85 * dpr;
      un.uSize.value.copy(b.s);
      b.mesh.position.copy(b.p);
      b.mesh.scale.set(Math.max(b.s.x, 1e-4), Math.max(b.s.y, 1e-4), Math.max(b.s.z, 1e-4));
      b.mesh.visible = b.s.x > 0.004;
    }
    // connectors
    strutMat.color.copy(col.ink);
    const sa = S.conns && (still || since > 0.5) && ex < 0.05 ? 1 : 0;
    strutMat.opacity += (sa - strutMat.opacity) * (still ? 1 : 1 - Math.exp(-dt * 6));
    for (let i = 0; i < struts.length; i++) {
      const m = struts[i]!, c = conns[i];
      m.visible = !!c && strutMat.opacity > 0.01;
      if (!c) continue;
      va.set(c[0], c[1], c[2]); vb.set(c[3], c[4], c[5]);
      dir.subVectors(vb, va);
      const len = dir.length();
      m.position.addVectors(va, vb).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(X, dir.normalize());
      m.scale.set(len, 0.045, 0.045);
    }

    // camera: orthographic, aimed so the figure sits in the active sheet's stage
    const ox = compact ? sr.left : 0, oy = compact ? sr.top : 0;
    const r = { left: sr.left - ox, top: sr.top - oy, width: sr.width };
    const navH = $('.nav')?.offsetHeight ?? 52;
    const top = r.top + (W >= 960 ? 64 : 52), bot = $('figcaption', stage)!.getBoundingClientRect().top - oy - 10;
    let ay = (Math.max(top, navH) + Math.min(bot, H)) / 2;
    if (compact || Math.min(bot, H) - Math.max(top, navH) < 90) ay = (top + bot) / 2;
    const ax = r.left + r.width / 2;
    const uw = Math.max(120, r.width - (W >= 960 && sheet.id === 'services' ? 170 : 48)), uh = Math.max(120, bot - top);
    const upp = Math.max(fit.w / uw, fit.h / uh, fit.w / 860) * (1 + 0.45 * ex);
    const kc = still || first ? 1 : 1 - Math.exp(-dt * 3.2);
    const ka = still || first || compact ? 1 : 1 - Math.exp(-dt * (since < 1.2 ? 4 : 16));
    ptr.x += (ptr.tx - ptr.x) * 0.06; ptr.y += (ptr.ty - ptr.y) * 0.06;
    const taz = rad(S.az) + (still ? 0 : Math.sin(clock * 0.3) * 0.05) + ptr.x * 0.12;
    const tel = rad(S.el) + ptr.y * 0.06;
    view.az += (taz - view.az) * kc; view.el += (tel - view.el) * kc;
    view.upp += (upp - view.upp) * kc;
    view.c.lerp(fit.c, kc);
    view.ax += (ax - view.ax) * ka; view.ay += (ay - view.ay) * ka;
    camera.left = -view.ax * view.upp; camera.right = (W - view.ax) * view.upp;
    camera.top = view.ay * view.upp; camera.bottom = -(H - view.ay) * view.upp;
    camera.updateProjectionMatrix();
    dir.set(Math.cos(view.el) * Math.sin(view.az), Math.sin(view.el), Math.cos(view.el) * Math.cos(view.az));
    camera.position.copy(view.c).addScaledVector(dir, 80);
    camera.up.set(0, 1, 0);
    camera.lookAt(view.c);
    camera.updateMatrixWorld();

    ground.uCol.value.copy(col.ink);
    ground.uC.value.copy(cen);
    const fr2 = (Math.max(fit.w, fit.h) * 0.8 + 2) * (1 + 0.5 * ex);
    ground.uR.value += (fr2 - ground.uR.value) * kc;
    floor.position.set(cen.x, floor.position.y + ((S.floor ?? -0.02) - floor.position.y) * kc, cen.z);

    // live camera readout, pinned to the stage corner
    read.style.transform = `translate3d(${(r.left + (W >= 960 ? 16 : 28)).toFixed(1)}px,${(r.top + (W >= 960 ? 46 : 30)).toFixed(1)}px,0)`;
    if (tickN++ % 6 === 0) {
      const f = (v: number) => (v < 0 ? '-' : '+') + Math.abs(v * 180 / Math.PI).toFixed(1).padStart(5, '0');
      read.textContent = `AZ ${f(view.az)}  EL ${f(view.el)}  ORTHO`;
    }

    // labels follow their blocks
    const placed: { x: number; y: number; w: number }[] = [];
    for (let i = 0; i < labelEls.length; i++) {
      const L = S.labels[i];
      if (!L) continue;
      const b = boxes[L.i ?? i]!, o = L.o ?? U, box = labelEls[i]!.box;
      pr.set(b.p.x + o[0] * b.s.x / 2, b.p.y + o[1] * b.s.y / 2, b.p.z + o[2] * b.s.z / 2).project(camera);
      const x = (pr.x + 1) / 2 * W, y = (1 - pr.y) / 2 * H;
      box.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      // The tags on moving packets give way to any label they would cover.
      const w = L.t.length * 8 + 14;
      const covers = L.v && placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 24);
      const visible = b.s.x > 0.08 && !covers;
      box.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) placed.push({ x, y, w });
    }

    renderer.render(scene, camera);
    if (first) root.classList.add('gl');
    first = false;
  }

  // Without its context the canvas is blank, so fall back to the static diagram until it returns.
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    root.classList.remove('gl');
    root.classList.add('no-gl');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    root.classList.remove('no-gl');
    root.classList.add('gl');
    wake();
  });
  // Moving to a sharper or softer screen changes no sizes, but the canvas needs redrawing.
  const watchSharpness = () =>
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { wake(); watchSharpness(); }, { once: true });
  watchSharpness();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  onChange(wake);
  readColors();
}
