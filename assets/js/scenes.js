/* Three.js scenes: (1) hero knowledge graph, (2) 3D landscape of German day-ahead prices. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);

function makeRenderer(canvas) {
  try {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(DPR);
    return r;
  } catch (e) {
    return null;
  }
}

/** Run `frame` only while `el` is on screen and the tab is visible. */
function visibleLoop(el, frame) {
  let on = false, raf = 0;
  const tick = t => { frame(t); if (on) raf = requestAnimationFrame(tick); };
  const set = v => { if (v === on) return; on = v; if (on) raf = requestAnimationFrame(tick); else cancelAnimationFrame(raf); };
  let inView = false;
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; set(inView && !document.hidden); }, { threshold: 0.01 }).observe(el);
  document.addEventListener('visibilitychange', () => set(inView && !document.hidden));
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,.85)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* =====================================================================
   1) HERO — a rotating "knowledge graph": five domain hubs, nodes, edges,
   and pulses travelling along edges (data moving through a memory).
   ===================================================================== */
function initHero() {
  const canvas = document.getElementById('hero-canvas');
  const hero = document.getElementById('home');
  const labelsEl = document.getElementById('hero-labels');
  if (!canvas) return;
  const renderer = makeRenderer(canvas);
  if (!renderer) { canvas.style.display = 'none'; return; }

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05070d, 0.045);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  const world = new THREE.Group();
  scene.add(world);
  const graph = new THREE.Group();
  world.add(graph);

  const hubs = [
    { name: 'Data & BI', color: '#22d3ee', dir: new THREE.Vector3(-0.8, 0.55, 0.4) },
    { name: 'AI / ML', color: '#a78bfa', dir: new THREE.Vector3(0.75, 0.6, 0.3) },
    { name: 'Software', color: '#60a5fa', dir: new THREE.Vector3(0.9, -0.45, 0.2) },
    { name: 'Energy', color: '#fbbf24', dir: new THREE.Vector3(-0.2, -0.85, 0.5) },
    { name: 'Business', color: '#34d399', dir: new THREE.Vector3(-0.85, -0.25, -0.5) },
  ];
  const R = 3.4;
  hubs.forEach(h => { h.dir.normalize(); h.pos = h.dir.clone().multiplyScalar(R); h.col = new THREE.Color(h.color); });

  // nodes on a fibonacci sphere, jittered, coloured by nearest hub
  const N = 260, nodes = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
    const v = new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad);
    const r = R * (0.82 + Math.random() * 0.3);
    v.multiplyScalar(r);
    let best = hubs[0], bd = Infinity;
    for (const h of hubs) { const d = v.distanceToSquared(h.pos); if (d < bd) { bd = d; best = h; } }
    nodes.push({ p: v, c: best.col.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.15) });
  }
  hubs.forEach(h => nodes.push({ p: h.pos.clone().multiplyScalar(1.08), c: h.col, hub: true }));

  const tex = dotTexture();
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(nodes.length * 3), pCol = new Float32Array(nodes.length * 3), pSize = new Float32Array(nodes.length);
  nodes.forEach((n, i) => {
    n.p.toArray(pPos, i * 3); n.c.toArray(pCol, i * 3);
    pSize[i] = n.hub ? 0.75 : 0.12 + Math.random() * 0.14;
  });
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, scale: { value: 300 } },
    vertexShader: `attribute float size; varying vec3 vColor; uniform float scale;
      void main(){ vColor = color; vec4 mv = modelViewMatrix * vec4(position,1.0);
      gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vColor;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor, t.a); }`,
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  graph.add(new THREE.Points(pGeo, pMat));

  // edges: each node to its 2 nearest neighbours; hubs to 6 nearest
  const edges = [];
  const seen = new Set();
  nodes.forEach((a, i) => {
    const k = a.hub ? 7 : 2;
    const ds = nodes.map((b, j) => [j, a.p.distanceToSquared(b.p)]).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, k);
    for (const [j] of ds) { const key = i < j ? i + '-' + j : j + '-' + i; if (!seen.has(key)) { seen.add(key); edges.push([i, j]); } }
  });
  const lPos = new Float32Array(edges.length * 6), lCol = new Float32Array(edges.length * 6);
  edges.forEach(([i, j], e) => {
    nodes[i].p.toArray(lPos, e * 6); nodes[j].p.toArray(lPos, e * 6 + 3);
    nodes[i].c.toArray(lCol, e * 6); nodes[j].c.toArray(lCol, e * 6 + 3);
  });
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  lGeo.setAttribute('color', new THREE.BufferAttribute(lCol, 3));
  graph.add(new THREE.LineSegments(lGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })));

  // pulses travelling along edges
  const P = reduced ? 0 : 70;
  const pulses = Array.from({ length: P }, () => ({ e: (Math.random() * edges.length) | 0, t: Math.random(), s: 0.004 + Math.random() * 0.01 }));
  const puGeo = new THREE.BufferGeometry();
  const puPos = new Float32Array(Math.max(P, 1) * 3), puCol = new Float32Array(Math.max(P, 1) * 3), puSize = new Float32Array(Math.max(P, 1)).fill(0.32);
  puGeo.setAttribute('position', new THREE.BufferAttribute(puPos, 3));
  puGeo.setAttribute('color', new THREE.BufferAttribute(puCol, 3));
  puGeo.setAttribute('size', new THREE.BufferAttribute(puSize, 1));
  graph.add(new THREE.Points(puGeo, pMat));

  // core: wireframe icosahedron + glow + orbit rings
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 1), new THREE.MeshBasicMaterial({ color: 0xa78bfa, wireframe: true, transparent: true, opacity: 0.35 }));
  world.add(core);
  const core2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.5 }));
  world.add(core2);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x8b7cf6, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(4.2); world.add(glow);
  const rings = [];
  [[4.6, 0x22d3ee, 1.2, 0.3], [5.2, 0xf472b6, -0.5, 0.9], [3.9, 0xa78bfa, 0.3, -0.7]].forEach(([r, c, a, b]) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 8, 220), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35 }));
    m.rotation.set(a, b, 0); world.add(m); rings.push(m);
  });

  // starfield
  const S = 700, sPos = new Float32Array(S * 3);
  for (let i = 0; i < S; i++) { sPos[i * 3] = (Math.random() - 0.5) * 60; sPos[i * 3 + 1] = (Math.random() - 0.5) * 40; sPos[i * 3 + 2] = -10 - Math.random() * 30; }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.06, transparent: true, opacity: 0.6 })));

  // HTML labels for hubs
  const labels = hubs.map(h => {
    const el = document.createElement('div');
    el.className = 'hero-label'; el.textContent = h.name; el.style.color = h.color;
    labelsEl.appendChild(el); return el;
  });

  let w = 0, h = 0, mobile = false;
  function resize() {
    w = hero.clientWidth; h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    mobile = w < 860;
    // keep the graph to the right of the text on wide screens
    world.position.set(mobile ? 0 : Math.min(4.2, 2.2 + (w - 860) / 400), mobile ? 1.8 : 0, 0);
    world.scale.setScalar(mobile ? 0.8 : 1);
    pMat.uniforms.scale.value = h * 0.55;
    canvas.style.opacity = mobile ? 0.45 : 1;
  }
  addEventListener('resize', resize); resize();

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = (e.clientX / innerWidth - 0.5) * 2; mouse.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });

  const v = new THREE.Vector3();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last); last = now;
    const k = reduced ? 0 : dt / 16.7;
    graph.rotation.y += 0.0016 * k;
    core.rotation.x += 0.003 * k; core.rotation.y += 0.004 * k;
    core2.rotation.x -= 0.005 * k; core2.rotation.z += 0.004 * k;
    rings.forEach((r, i) => { r.rotation.z += (0.0012 + i * 0.0006) * k; });
    mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
    world.rotation.y = mouse.x * 0.35; world.rotation.x = mouse.y * 0.22;
    const pulse = 1 + Math.sin(now * 0.002) * 0.08; glow.scale.setScalar(4.2 * pulse);

    for (let i = 0; i < P; i++) {
      const p = pulses[i]; p.t += p.s * k;
      if (p.t >= 1) { p.t = 0; p.e = (Math.random() * edges.length) | 0; }
      const [a, b] = edges[p.e];
      v.copy(nodes[a].p).lerp(nodes[b].p, p.t).toArray(puPos, i * 3);
      nodes[a].c.toArray(puCol, i * 3);
    }
    if (P) { puGeo.attributes.position.needsUpdate = true; puGeo.attributes.color.needsUpdate = true; }

    renderer.render(scene, camera);

    if (!mobile) {
      hubs.forEach((hb, i) => {
        v.copy(hb.pos).multiplyScalar(1.08);
        graph.localToWorld(v);
        const depth = v.clone().applyMatrix4(camera.matrixWorldInverse).z;
        v.project(camera);
        const el = labels[i];
        el.style.transform = `translate(-50%, -180%) translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
        el.style.opacity = depth > -11.5 ? 0.95 : 0.25;
      });
    }
  }
  if (reduced) { frame(performance.now()); addEventListener('resize', () => frame(performance.now())); }
  else visibleLoop(hero, frame);
}

/* =====================================================================
   2) PRICE LANDSCAPE — real hourly SMARD prices as a 3D surface.
   x = day, z = hour of day, y = price. Colour diverges around the mean.
   ===================================================================== */
async function initLandscape() {
  const canvas = document.getElementById('landscape');
  if (!canvas) return;
  const shell = canvas.parentElement;
  const tip = document.getElementById('ls-tooltip');
  const labelsEl = document.getElementById('ls-labels');
  const fmtDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const fmtDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const eur = x => `${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/MWh`;

  let data;
  try { data = await (await fetch('assets/prices.json')).json(); }
  catch (e) { document.getElementById('ls-fallback').style.display = 'block'; document.getElementById('ls-fallback').textContent = 'Could not load the price data. Please open the page through a web server (e.g. GitHub Pages).'; canvas.style.display = 'none'; return; }

  const { dates, p, meta } = data;
  const D = dates.length, H = 24;

  // ---------- facts (computed from the same data) ----------
  let neg = 0, noon = 0, min = { v: Infinity }, max = { v: -Infinity };
  for (let d = 0; d < D; d++) for (let h = 0; h < H; h++) {
    const v = p[d][h];
    if (v < 0) { neg++; if (h >= 10 && h < 16) noon++; }
    if (v < min.v) min = { v, d, h };
    if (v > max.v) max = { v, d, h };
  }
  const day = d => new Date(dates[d] + 'T12:00:00');
  document.getElementById('ls-mean').textContent = meta.mean.toFixed(0);
  document.getElementById('f-neg').textContent = neg.toLocaleString('en-US');
  document.getElementById('f-noon').textContent = Math.round((noon / neg) * 100) + '%';
  document.getElementById('f-min').textContent = `${min.v.toFixed(2)} €`;
  document.getElementById('f-min-l').textContent = `lowest hourly price (€/MWh), ${fmtDay.format(day(min.d))}, ${String(min.h).padStart(2, '0')}:00`;
  document.getElementById('f-max').textContent = `${max.v.toFixed(2)} €`;
  document.getElementById('f-max-l').textContent = `highest hourly price (€/MWh), ${fmtDay.format(day(max.d))}, ${String(max.h).padStart(2, '0')}:00`;

  const renderer = makeRenderer(canvas);
  if (!renderer) { document.getElementById('ls-fallback').style.display = 'block'; canvas.style.display = 'none'; return; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const W = 30, DEP = 10, YS = 0.0105;
  const X = d => (d / (D - 1) - 0.5) * W;
  const Z = h => (h / (H - 1) - 0.5) * DEP;

  // diverging colour: blue (cheaper) — gray (mean) — red (pricier); clamp at ±200 €/MWh from mean
  const stops = ['#1d4ed8', '#60a5fa', '#4b5563', '#f87171', '#dc2626'].map(c => new THREE.Color(c));
  const tmp = new THREE.Color();
  function colorFor(v) {
    let t = Math.max(-1, Math.min(1, (v - meta.mean) / 200));
    const f = (t + 1) * 2, i = Math.min(3, Math.floor(f));
    return tmp.copy(stops[i]).lerp(stops[i + 1], f - i);
  }

  const pos = new Float32Array(D * H * 3), col = new Float32Array(D * H * 3);
  for (let d = 0; d < D; d++) for (let h = 0; h < H; h++) {
    const i = d * H + h, v = p[d][h];
    pos[i * 3] = X(d); pos[i * 3 + 1] = v * YS; pos[i * 3 + 2] = Z(h);
    colorFor(v).toArray(col, i * 3);
  }
  const idx = [];
  for (let d = 0; d < D - 1; d++) for (let h = 0; h < H - 1; h++) {
    const a = d * H + h, b = a + 1, c = a + H, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const surface = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }));
  scene.add(surface);

  // zero-price glass plane + outline
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, DEP + 0.6), new THREE.MeshBasicMaterial({ color: 0xa5b4fc, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2; scene.add(plane);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(plane.geometry), new THREE.LineBasicMaterial({ color: 0xa5b4fc, transparent: true, opacity: 0.35 }));
  outline.rotation.x = -Math.PI / 2; scene.add(outline);
  // floor grid below the lowest valley
  const grid = new THREE.GridHelper(W + 6, 36, 0x334155, 0x1e293b);
  grid.position.y = meta.min * YS - 0.4; grid.scale.z = (DEP + 6) / (W + 6); scene.add(grid);

  // month ticks on the front edge
  const tickPts = [];
  dates.forEach((ds, d) => { if (ds.endsWith('-01')) tickPts.push(X(d), 0, DEP / 2 + 0.3, X(d), 0, DEP / 2 + 0.75); });
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
  scene.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: 0x64748b })));

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-8, 16, 12); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x8b5cf6, 0.8); rim.position.set(10, 6, -14); scene.add(rim);

  // hover marker
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  marker.visible = false; scene.add(marker);
  const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  stem.visible = false; scene.add(stem);

  // HTML labels (months + hours + axis titles)
  const labelDefs = [];
  const mName = new Intl.DateTimeFormat('en-US', { month: 'short' });
  dates.forEach((ds, d) => {
    if (ds.endsWith('-01')) {
      const dt = day(d), m = dt.getMonth();
      const txt = m === 0 ? `${mName.format(dt)} ${String(dt.getFullYear()).slice(2)}` : mName.format(dt);
      if (m % 2 === 0 || m === 1 && dt.getFullYear() === 2026) labelDefs.push({ txt, p: new THREE.Vector3(X(d), 0, DEP / 2 + 1.35) });
    }
  });
  [0, 6, 12, 18, 23].forEach(h => labelDefs.push({ txt: `${String(h).padStart(2, '0')}:00`, hour: true, p: new THREE.Vector3(-W / 2 - 1.3, 0, Z(h)) }));
  labelDefs.push({ txt: 'hour of day', cls: 'axis', hour: true, p: new THREE.Vector3(-W / 2 - 1.4, 0, -DEP / 2 - 1.3) });
  labelDefs.push({ txt: '0 €/MWh plane', cls: 'axis', p: new THREE.Vector3(W / 2 + 0.6, 0, -DEP / 2 - 0.9) });
  labelDefs.forEach(l => {
    l.el = document.createElement('div'); l.el.className = 'ls-label' + (l.cls ? ' ' + l.cls : ''); l.el.textContent = l.txt;
    labelsEl.appendChild(l.el);
  });

  // camera + controls
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enableZoom = false; controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.495; controls.minPolarAngle = 0.0;
  controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.35;
  controls.target.set(0, 0.6, 0);

  const views = {
    orbit: new THREE.Vector3(-11, 13, 24),
    top: new THREE.Vector3(0, 34, 0.01),
    side: new THREE.Vector3(0, 1.2, 31),
  };
  // pull the camera back on tall/narrow canvases so the whole surface fits
  let fit = 1, currentView = 'orbit';
  const viewPos = name => views[name].clone().sub(controls.target).multiplyScalar(fit).add(controls.target);
  camera.position.copy(views.orbit);
  let tween = null;
  function goTo(name) {
    currentView = name;
    const from = camera.position.clone(), to = viewPos(name);
    tween = { from, to, t0: performance.now(), dur: reduced ? 1 : 1100 };
    controls.autoRotate = false;
  }
  document.querySelectorAll('.ls-views button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.ls-views button').forEach(x => x.classList.toggle('active', x === b));
    goTo(b.dataset.view);
    if (reduced) render();
  }));
  controls.addEventListener('start', () => { controls.autoRotate = false; document.getElementById('ls-hint').style.opacity = 0; });
  // on touch screens, keep vertical page scrolling: no drag-rotate, use auto-rotation + view buttons + tap for values
  if (window.matchMedia('(pointer: coarse)').matches) {
    controls.enableRotate = false;
    canvas.style.touchAction = 'pan-y';
    document.getElementById('ls-hint').textContent = 'tap the surface for values · switch views above';
  }

  let w = 0, h = 0;
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const nf = Math.min(2.6, Math.max(1, 1.85 / camera.aspect));
    if (Math.abs(nf - fit) > 0.01) { fit = nf; if (!tween) camera.position.copy(viewPos(currentView)); }
  }
  addEventListener('resize', () => { resize(); if (reduced) render(); }); resize();

  // hover / raycast
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hover = null;
  const setHover = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hover = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (reduced) render();
  };
  canvas.addEventListener('pointermove', setHover);
  canvas.addEventListener('pointerdown', setHover);
  canvas.addEventListener('pointerleave', () => { hover = null; tip.style.opacity = 0; marker.visible = stem.visible = false; if (reduced) render(); });

  const v = new THREE.Vector3();
  function updateHover() {
    if (!hover) return;
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(surface)[0];
    if (!hit) { tip.style.opacity = 0; marker.visible = stem.visible = false; return; }
    // nearest grid vertex to the hit point
    const d = Math.round((hit.point.x / W + 0.5) * (D - 1)), hh = Math.round((hit.point.z / DEP + 0.5) * (H - 1));
    if (d < 0 || d >= D || hh < 0 || hh >= H) return;
    const val = p[d][hh];
    marker.position.set(X(d), val * YS, Z(hh)); marker.visible = true;
    stem.geometry.setFromPoints([new THREE.Vector3(X(d), 0, Z(hh)), marker.position.clone()]); stem.visible = true;
    const diff = val - meta.mean;
    tip.innerHTML = `<b style="color:${val < 0 ? '#93c5fd' : diff > 0 ? '#fca5a5' : '#e8eef8'}">${eur(val)}</b>${fmtDate.format(day(d))} · ${String(hh).padStart(2, '0')}:00–${String(hh + 1).padStart(2, '0')}:00<br><small>${diff >= 0 ? '+' : ''}${diff.toFixed(0)} vs period average${val < 0 ? ' · negative price' : ''}</small>`;
    const tx = Math.min(hover.x + 16, w - tip.offsetWidth - 8), ty = Math.max(8, hover.y - tip.offsetHeight - 12);
    tip.style.transform = `translate(${tx}px, ${ty}px)`; tip.style.opacity = 1;
  }

  function placeLabels() {
    // hour labels collapse onto one point when looking along the hour axis
    const flat = camera.position.y / camera.position.length() < 0.3;
    for (const l of labelDefs) {
      v.copy(l.p).project(camera);
      const behind = v.z > 1 || (l.hour && (flat || w < 500));
      l.el.style.transform = `translate(-50%, -50%) translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
      l.el.style.opacity = behind ? 0 : 1;
    }
  }

  let rendering = false;
  function render(now = performance.now()) {
    if (rendering) return; // controls.update() can emit 'change' → render() again
    rendering = true;
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.from, tween.to, e);
      if (k >= 1) tween = null;
    }
    controls.update();
    updateHover();
    renderer.render(scene, camera);
    placeLabels();
    rendering = false;
    if (reduced && tween) requestAnimationFrame(render);
  }
  if (reduced) { controls.addEventListener('change', () => render()); render(); }
  else visibleLoop(shell, render);
}

initHero();
initLandscape();
