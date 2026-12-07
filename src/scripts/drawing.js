// Page behaviour for the drawing set, then the WebGL model that moves between the figure stages.
// three.js is loaded on demand; without WebGL the page falls back to the static SVG figure.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* ---------- page behaviour ---------- */
  const sheets = $$('.sheet');
  const navLinks = $$('.nav li a');
  const sheetNo = $('#sheetNo');
  const bar = $('#bar');
  const slidesEl = $('#slides');
  const slides = $$('.slide');
  const tabs = $$('.rail__tab');
  const prevBtn = $('#prev');
  const nextBtn = $('#next');
  const svcCap = $('#svcCap');
  const rail = $('.rail');
  const cnt = $('#cnt');
  const svcCode = $('#svcCode');
  const orb = $('#orb');
  const roles = $$('.role');
  let activeSheet = 0;
  let activeSlide = 0;
  let activeStep = roles.length - 1;

  function scramble(el, text) {
    clearInterval(el._s);
    if (reduced) { el.textContent = text; return; }
    const pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-[]';
    const total = 16;
    let f = 0;
    el._s = setInterval(() => {
      f++;
      const n = Math.floor((text.length * f) / total);
      let out = text.slice(0, n);
      for (let i = n; i < text.length; i++) out += text[i] === ' ' ? ' ' : pool[(Math.random() * pool.length) | 0];
      el.textContent = out;
      if (f >= total) { clearInterval(el._s); el.textContent = text; }
    }, 28);
  }

  function setSlide(i) {
    i = clamp(i, 0, slides.length - 1);
    if (i === activeSlide) return;
    activeSlide = i;
    tabs.forEach((t, k) => t.setAttribute('aria-selected', k === i ? 'true' : 'false'));
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === slides.length - 1;
    const s = slides[i];
    $('b', svcCap).textContent = s.dataset.figno;
    scramble(svcCode, s.dataset.code);
    cnt.textContent = '0' + (i + 1);
    const end = i === slides.length - 1;
    orb.textContent = end ? '\u2190' : '\u2192';
    orb.setAttribute('aria-label', end ? 'Back to the first service' : 'Next service');
    scramble($('span', svcCap), s.dataset.cap);
  }
  function goSlide(i, smooth) {
    i = clamp(i, 0, slides.length - 1);
    slidesEl.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: smooth && !reduced ? 'smooth' : 'auto' });
  }
  function railGo(i) {
    // if the reader is deep inside a slide, bring the top of the next one back under the rail
    if (slidesEl.getBoundingClientRect().top < rail.getBoundingClientRect().bottom - 4) slidesEl.scrollIntoView({ behavior: 'auto', block: 'start' });
    goSlide(i, true);
  }
  slidesEl.addEventListener('scroll', () => {
    let best = 0, gap = Infinity;
    slides.forEach((s, k) => { const g = Math.abs(s.offsetLeft - slides[0].offsetLeft - slidesEl.scrollLeft); if (g < gap) { gap = g; best = k; } });
    setSlide(best);
  }, { passive: true });
  tabs.forEach((t, k) => t.addEventListener('click', () => railGo(k)));
  prevBtn.addEventListener('click', () => railGo(activeSlide - 1));
  nextBtn.addEventListener('click', () => railGo(activeSlide + 1));
  orb.addEventListener('click', () => railGo(activeSlide === slides.length - 1 ? 0 : activeSlide + 1));
  for (const el of [slidesEl, rail]) {
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); railGo(activeSlide + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); railGo(activeSlide - 1); }
    });
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-go]');
    if (!a) return;
    const el = document.getElementById(a.dataset.go);
    if (!el) return;
    e.preventDefault();
    if (a.dataset.slide != null) goSlide(+a.dataset.slide, false);
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });

  const copyBtns = $$('[data-copy]');
  copyBtns.forEach((b) => b.addEventListener('click', async () => {
    const addr = b.dataset.copy;
    try {
      await navigator.clipboard.writeText(addr);
      b.textContent = 'Copied';
    } catch (err) {
      const t = b.parentElement.querySelector('.addr');
      const r = document.createRange();
      r.selectNodeContents(t);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      b.textContent = 'Selected, now copy';
    }
    setTimeout(() => { b.textContent = 'Copy address'; }, 2400);
  }));

  function setSheet(i) {
    activeSheet = i;
    sheetNo.textContent = sheets[i].dataset.sheet;
  }
  // The websites band sits between two sheets and has its own nav link, so the nav is tracked apart from the sheet number.
  const band = $('#websites');
  let activeNav = null;
  function setNav(id) {
    if (id === activeNav) return;
    activeNav = id;
    navLinks.forEach((a) => a.dataset.go === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  function trackScroll() {
    const H = innerHeight;
    let s = 0;
    for (let i = 0; i < sheets.length; i++) if (sheets[i].getBoundingClientRect().top <= H * 0.5) s = i;
    if (s !== activeSheet) setSheet(s);
    const line = 192;
    const b = band ? band.getBoundingClientRect() : null;
    setNav(b && b.top <= line && b.bottom > line ? band.id : sheets[s].id);
    const max = root.scrollHeight - H;
    bar.style.transform = `scaleX(${max > 0 ? clamp(scrollY / max, 0, 1) : 0})`;
    if (sheets[s].id === 'work') {
      let step = +roles[0].dataset.step;
      for (const r of roles) if (r.getBoundingClientRect().top <= H * 0.55) step = +r.dataset.step;
      if (step !== activeStep) {
        activeStep = step;
        roles.forEach((r) => r.classList.toggle('is-active', +r.dataset.step === step));
      }
    }
  }
  roles.forEach((r) => r.classList.toggle('is-active', +r.dataset.step === activeStep));
  setSheet(0);
  trackScroll();

  /* ---------- the model ---------- */
  function initGL(T) {
    // The palette is authored in sRGB and drawn by custom shaders, so colours pass through untouched.
    T.ColorManagement.enabled = false;
    const canvas = $('#gl');
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (err) { return false; }
    renderer.outputColorSpace = T.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

    const col = { paper: new T.Color(), ink: new T.Color(), accent: new T.Color() };
    function readColors() {
      const cs = getComputedStyle(root);
      for (const k in col) col[k].set(cs.getPropertyValue('--' + k).trim());
    }
    readColors();
    new MutationObserver(readColors).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readColors);

    // style id -> [fill, line, dash length in world units]
    const STYLE = [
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
    const boxes = [];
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
    const struts = [];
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
    scene.add(floor);

    const put = (i, x, y, z, sx, sy, sz, st) => { const b = boxes[i]; b.tp.set(x, y, z); b.ts.set(sx, sy, sz); b.style = st; };
    const hide = (i, x, y, z) => { const b = boxes[i]; b.tp.set(x, y, z); b.ts.set(0, 0, 0); };
    const fr = (x) => x - Math.floor(x);
    const hash = (j) => fr(Math.sin(j * 127.1 + 3.7) * 43758.5453);
    const tmp = new T.Vector3();
    function along(pts, u) {
      let total = 0;
      const len = [];
      for (let i = 0; i < pts.length - 1; i++) { len[i] = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]); total += len[i]; }
      let d = clamp(u, 0, 1) * total;
      for (let i = 0; i < len.length; i++) {
        if (d <= len[i] || i === len.length - 1) {
          const f = len[i] ? d / len[i] : 0, a = pts[i], b = pts[i + 1];
          return tmp.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
        }
        d -= len[i];
      }
      return tmp;
    }

    let conns = [];
    const CLOUD = ['...##...', '.#####..', '#######.', '########', '.######.'];
    function flow(t, n, speed, big) {
      const fx = big ? 1.7 : 1.3, fz = big ? 4.8 : 3.8;
      // the org: a cloud made of record blocks
      hide(0, -5.2, 1.3, 0);
      let x = X0;
      for (let r = 0; r < CLOUD.length; r++) for (let c = 0; c < 8; c++) {
        if (CLOUD[CLOUD.length - 1 - r][c] !== '#') continue;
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
    function layers(t) {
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
    function asyncLanes(t) {
      put(0, 0, 0.5, -1.7, 3.4, 1, 1.1, 0);
      put(1, 0, 0.5, 0, 3.4, 1, 1.1, 4);
      put(2, 0, 0.5, 1.7, 3.4, 1, 1.1, 0);
      put(3, -5.2, 0.08, 0, 3.6, 0.16, 4.8, 0);
      put(4, 5.2, 0.08, 0, 3.6, 0.16, 4.8, 0);
      for (let j = 0; j < NP; j++) {
        const i = NS + j;
        const lx = ((j % 5) - 2) * 0.62, lz = (Math.floor(j / 5) - 3) * 0.62, zl = ((j % 3) - 1) * 1.7;
        const u = fr(t * 0.045 + ((j * 12) % 35) / 35);
        const A = [-5.2 + lx, 0.3, lz], B = [-1.7, 0.5, zl], C = [1.7, 0.5, zl], D = [5.2 + lx, 0.3, lz];
        let p, st = 0;
        if (u < 0.36) p = A;
        else if (u < 0.64) { const q = along([A, B, C, D], (u - 0.36) / 0.28); p = [q.x, q.y, q.z]; st = u > 0.5 ? 3 : 0; }
        else { p = D; st = 3; }
        const s = u > 0.02 && u < 0.95 ? P + 0.04 : 0;
        put(i, p[0], p[1], p[2], s, s, s, st);
      }
    }
    function components(t) {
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
        put(k, -4 + 2 * k, h / 2, 0, 2, h, 2.6, k === activeStep ? 2 : 0);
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
    function slot(t) {
      const d = 0.92;
      const at = (n) => [((n % 3) - 1) * d, 0.4 + Math.floor(n / 9) * d, ((Math.floor(n / 3) % 3) - 1) * d];
      for (let j = 0; j < NP; j++) { const p = at(j); put(NS + j, p[0], p[1], p[2], 0.8, 0.8, 0.8, 0); }
      const o = at(35);
      put(0, o[0], o[1] + 1.0 + Math.sin(t * 1.3) * 0.28, o[2], 0.8, 0.8, 0.8, 2);
      for (let k = 1; k < NS; k++) hide(k, 0, 1.5, 0);
    }

    const ISO = 35.264;
    const FW = innerWidth < 560 ? 'FRAMEWORK' : 'INTEGRATION FRAMEWORK';
    const U = [0, 1, 0];
    const STATES = {
      system: { az: 45, el: ISO, fn: (t) => flow(t, 18, 0.06, false), conns: true,
        labels: [{ i: X0 + 26, t: 'SALESFORCE', o: [1, 1, 0] }, { t: FW }, { t: 'REST API' }, { i: X0 + 29, t: 'DATA STORE' }, { i: X0 + 30, t: 'QUEUES' }] },
      integration: { az: -38, el: 26, fn: (t) => flow(t, 35, 0.085, true), conns: true,
        labels: [{ i: X0 + 26, t: 'SALESFORCE', o: [1, 1, 0] }, { t: FW }, { t: 'REST API' }, { i: X0 + 29, t: 'DATA STORE' }, { i: X0 + 30, t: 'QUEUES' }]
          .concat(innerWidth < 560 ? [] : [{ i: NS, t: 'GET', v: 1 }, { i: NS + 2, t: 'POST', v: 1 }, { i: NS + 1, t: '200 OK', v: 1 }]) },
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
    const byStep = [];
    roles.forEach((r) => { const k = +r.dataset.step; byStep[k] = { t: r.dataset.start.toUpperCase(), m: k % 2 ? 'u2' : 'u' }; });
    STATES.stairs.labels = byStep;

    const labelEls = [];
    const labelBox = $('#labels');
    for (let i = 0; i < 8; i++) {
      const el = document.createElement('div');
      el.className = 'lbl';
      el.dataset.m = 'u';
      el.appendChild(document.createElement('span'));
      labelBox.appendChild(el);
      labelEls.push(el);
    }

    const rad = (d) => (d * Math.PI) / 180;
    const fit = { c: new T.Vector3(), w: 10, h: 10 };
    const cen = new T.Vector3(), cenT = new T.Vector3();
    let ex = 0, hold = false, holdTimer = 0;
    const view = { c: new T.Vector3(), upp: 0.03, az: rad(60), el: rad(48), ax: innerWidth / 2, ay: innerHeight / 2 };
    let cur = null, changedAt = 0, labelTick = 0, now = 0, first = true;

    const spare = () => { for (let i = X0; i < N; i++) hide(i, cenT.x, cenT.y, cenT.z); };
    function refit(S) {
      spare();
      S.fn(reduced ? 0 : now);
      const az = rad(S.az), el = rad(S.el);
      const R = [Math.cos(az), 0, -Math.sin(az)];
      const Up = [-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az)];
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < NS + NP; i++) {
        const b = boxes[i];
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
    function relabel(S) {
      const tick = ++labelTick;
      labelEls.forEach((el) => el.classList.remove('on'));
      setTimeout(() => {
        if (tick !== labelTick) return;
        labelEls.forEach((el, i) => {
          const L = S.labels[i];
          if (!L) return;
          el.dataset.m = L.m || 'u';
          el.classList.toggle('verb', !!L.v);
          el.classList.add('on');
          scramble(el.firstChild, L.t);
        });
      }, first ? 700 : 320);
    }
    function setState(name) {
      if (name === cur) return;
      cur = name;
      changedAt = now;
      refit(STATES[name]);
      relabel(STATES[name]);
    }

    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    if (!reduced) addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      ptr.tx = (e.clientX / innerWidth) * 2 - 1;
      ptr.ty = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });

    // press and hold a figure to pull it apart into an exploded view
    const setHold = (v) => { clearTimeout(holdTimer); hold = v; root.classList.toggle('is-held', v); };
    addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.target.closest('.stage') || e.target.closest('button:not(.hold)')) return;
      if (e.pointerType === 'touch') { clearTimeout(holdTimer); holdTimer = setTimeout(() => setHold(true), 220); }
      else setHold(true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => setHold(false));
    addEventListener('scroll', () => { if (!hold) clearTimeout(holdTimer); }, { passive: true });
    $$('.stage').forEach((s) => s.addEventListener('contextmenu', (e) => e.preventDefault()));
    $$('.hold').forEach((b) => {
      b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setHold(true); } });
      b.addEventListener('keyup', () => setHold(false));
      b.addEventListener('blur', () => setHold(false));
    });
    const read = document.createElement('div');
    read.className = 'read';
    labelBox.appendChild(read);
    let tickN = 0;

    let W = 0, H = 0, dpr = 1, last = 0, host = null;
    const mainEl = $('#main');
    const dir = new T.Vector3(), X = new T.Vector3(1, 0, 0), va = new T.Vector3(), vb = new T.Vector3(), pr = new T.Vector3();
    const fillT = new T.Color(), lineT = new T.Color(), vq = new T.Vector3();

    function frame(ms) {
      requestAnimationFrame(frame);
      now = ms / 1000;
      const dt = clamp(now - last, 0.001, 0.05);
      last = now;
      const t = reduced ? 0 : now;

      trackScroll();
      const sheet = sheets[activeSheet];
      const stage = $('.stage', sheet);
      // On narrow screens the canvas lives inside the stage and scrolls with the page, so nothing has to chase the scroll.
      const compact = innerWidth < 960;
      const want = compact ? stage : document.body;
      if (host !== want) {
        host = want;
        root.classList.toggle('compact', compact);
        if (compact) { stage.prepend(labelBox); stage.prepend(canvas); }
        else { document.body.insertBefore(labelBox, mainEl); document.body.insertBefore(canvas, labelBox); }
      }
      const cw = canvas.clientWidth, ch = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
      if (cw !== W || ch !== H || d !== dpr) { W = cw; H = ch; dpr = d; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); }
      setState(sheet.id === 'services' ? slides[activeSlide].dataset.fig : stage.dataset.fig);
      const S = STATES[cur];
      const since = now - changedAt;

      // blocks
      spare();
      S.fn(t);
      ex += ((hold ? 1 : 0) - ex) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
      if (first) cen.copy(cenT); else cen.lerp(cenT, reduced ? 1 : 1 - Math.exp(-dt * 3.2));
      const kCol = reduced ? 1 : 1 - Math.exp(-dt * 7);
      for (let i = 0; i < N; i++) {
        const b = boxes[i];
        const w = reduced ? 1 : clamp((since - i * 0.009) / 0.35, 0, 1);
        vq.copy(b.tp).sub(cenT).multiplyScalar(1 + 0.85 * ex).add(cenT);
        const solT = reduced || since - i * 0.009 > 0.55 ? 1 - ex : 0;
        b.sol += (solT - b.sol) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
        if (reduced || (b.ts.x < 0.01 && b.s.x < 0.04)) { b.p.copy(vq); b.s.copy(b.ts); }
        else {
          b.p.lerp(vq, 1 - Math.exp(-dt * 5 * w));
          b.s.lerp(b.ts, 1 - Math.exp(-dt * 8 * w));
        }
        const st = STYLE[b.style], un = b.mat.uniforms;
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
      const sa = S.conns && since > 0.5 && ex < 0.05 ? 1 : 0;
      strutMat.opacity += (sa - strutMat.opacity) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
      for (let i = 0; i < struts.length; i++) {
        const m = struts[i], c = conns[i];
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
      const sr = stage.getBoundingClientRect();
      const ox = compact ? sr.left : 0, oy = compact ? sr.top : 0;
      const r = { left: sr.left - ox, top: sr.top - oy, width: sr.width };
      const navH = 52;
      const top = r.top + (W >= 960 ? 64 : 52), bot = $('figcaption', stage).getBoundingClientRect().top - oy - 10;
      let ay = (Math.max(top, navH) + Math.min(bot, H)) / 2;
      if (compact || Math.min(bot, H) - Math.max(top, navH) < 90) ay = (top + bot) / 2;
      const ax = r.left + r.width / 2;
      const uw = Math.max(120, r.width - (W >= 960 && sheet.id === 'services' ? 170 : 48)), uh = Math.max(120, bot - top);
      const upp = Math.max(fit.w / uw, fit.h / uh, fit.w / 860) * (1 + 0.45 * ex);
      const kc = reduced || first ? 1 : 1 - Math.exp(-dt * 3.2);
      const ka = reduced || first || compact ? 1 : 1 - Math.exp(-dt * (since < 1.2 ? 4 : 16));
      ptr.x += (ptr.tx - ptr.x) * 0.06; ptr.y += (ptr.ty - ptr.y) * 0.06;
      const taz = rad(S.az) + (reduced ? 0 : Math.sin(now * 0.3) * 0.05) + ptr.x * 0.12;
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

      floorMat.uniforms.uCol.value.copy(col.ink);
      floorMat.uniforms.uC.value.copy(cen);
      const fr2 = (Math.max(fit.w, fit.h) * 0.8 + 2) * (1 + 0.5 * ex);
      floorMat.uniforms.uR.value += (fr2 - floorMat.uniforms.uR.value) * kc;
      floor.position.set(cen.x, floor.position.y + ((S.floor || -0.02) - floor.position.y) * kc, cen.z);

      // live camera readout, pinned to the stage corner
      read.style.transform = `translate3d(${(r.left + (W >= 960 ? 16 : 28)).toFixed(1)}px,${(r.top + (W >= 960 ? 46 : 30)).toFixed(1)}px,0)`;
      if (tickN++ % 6 === 0) {
        const f = (v) => (v < 0 ? '-' : '+') + Math.abs(v * 180 / Math.PI).toFixed(1).padStart(5, '0');
        read.textContent = `AZ ${f(view.az)}  EL ${f(view.el)}  ORTHO`;
      }

      // labels follow their blocks
      for (let i = 0; i < labelEls.length; i++) {
        const L = S.labels[i];
        if (!L) continue;
        const b = boxes[L.i == null ? i : L.i], o = L.o || U;
        labelEls[i].style.visibility = b.s.x > 0.08 ? 'visible' : 'hidden';
        pr.set(b.p.x + o[0] * b.s.x / 2, b.p.y + o[1] * b.s.y / 2, b.p.z + o[2] * b.s.z / 2).project(camera);
        labelEls[i].style.transform = `translate3d(${((pr.x + 1) / 2 * W).toFixed(1)}px,${((1 - pr.y) / 2 * H).toFixed(1)}px,0)`;
      }

      renderer.render(scene, camera);
      first = false;
    }
    requestAnimationFrame(frame);
    return true;
  }

  addEventListener('scroll', trackScroll, { passive: true });
  const noGL = () => root.classList.add('no-gl');
  import('./three.js').then((T) => { if (!initGL(T)) noGL(); }).catch(noGL);
})();
