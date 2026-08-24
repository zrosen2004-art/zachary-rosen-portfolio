/* =========================================================================
   ZACHARY ROSEN — PORTFOLIO · cinematic 3D scenes
   One canvas behind the hero, three switchable procedural WebGL scenes:
     0. Architecture & City — dusk metropolis with scroll-driven drone descent
     1. Product Design      — fabrication lab: 3D printer, laser cutter, bench
     2. Graphic Design      — rotating carousel of real graphic work
   All hand-coded; no models or textures loaded beyond the portfolio images.
   ========================================================================= */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSmall = window.matchMedia('(max-width: 760px)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 1.75);

function motionOff() {
  return reduceMotion || document.documentElement.getAttribute('data-motion') === 'off';
}

/* ---------- deterministic PRNG ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/* ---------- facade texture (windows) ---------- */
function makeFacade(rng, { lit = 0.42, warmRatio = 0.78, frame = '#131a2e', base = '#0c1120' } = {}) {
  const S = 256, cols = 8, rows = 8, cw = S / cols, ch = S / rows;
  const mapC = document.createElement('canvas'); mapC.width = mapC.height = S;
  const emiC = document.createElement('canvas'); emiC.width = emiC.height = S;
  const g = mapC.getContext('2d'), e = emiC.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = i * cw + cw * 0.2, y = j * ch + ch * 0.24, w = cw * 0.6, h = ch * 0.52;
      g.fillStyle = frame; g.fillRect(x, y, w, h);
      if (rng() < lit) {
        const warm = rng() < warmRatio;
        const a = 0.45 + rng() * 0.55;
        e.fillStyle = warm
          ? `rgba(255,${165 + (rng() * 55 | 0)},${88 + (rng() * 40 | 0)},${a})`
          : `rgba(150,196,255,${a * 0.8})`;
        e.fillRect(x, y, w, h);
      }
    }
  }
  const map = new THREE.CanvasTexture(mapC);
  const emissiveMap = new THREE.CanvasTexture(emiC);
  [map, emissiveMap].forEach(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

/* ---------- merged-geometry building batch ---------- */
const WIN_U = 26, WIN_V = 28; // world units per texture tile (8 windows)
function makeBuilding(w, h, d, x, z, rng, tintHue = 0.62) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h / 2, 0);
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  const ox = Math.floor(rng() * 8) / 8, oy = Math.floor(rng() * 8) / 8;
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / 4);
    if (f === 2 || f === 3) { uv.setXY(i, 0.015, 0.985); continue; } // roof/floor → dark margin
    const su = (f < 2 ? d : w) / WIN_U, sv = h / WIN_V;
    uv.setXY(i, uv.getX(i) * su + ox, uv.getY(i) * sv + oy);
  }
  // vertex tint: subtle hue variation + vertical shading
  const tint = new THREE.Color().setHSL(tintHue + (rng() - 0.5) * 0.05, 0.28, 0.5 + rng() * 0.16);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const shade = 0.4 + 0.6 * clamp(pos.getY(i) / h, 0, 1);
    colors[i * 3] = tint.r * shade;
    colors[i * 3 + 1] = tint.g * shade;
    colors[i * 3 + 2] = tint.b * shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.translate(x, 0, z);
  return geo;
}

function buildCity({ seed = 1, ring = 8, blockSize = 36, maxH = 96, skipR = 0, density = 1, litWindows = 0.42, capH = Infinity, avenue = 0 }) {
  const rng = mulberry32(seed);
  const geos = [];
  const beacons = [];
  for (let gx = -ring; gx <= ring; gx++) {
    for (let gz = -ring; gz <= ring; gz++) {
      const bx = gx * blockSize, bz = gz * blockSize;
      const dist = Math.hypot(bx, bz);
      if (dist < skipR) continue;
      if (avenue && Math.abs(bx) < avenue && bz < 0) continue; // clear approach avenue
      const n = rng() < 0.16 ? 0 : (rng() < 0.55 * density ? 2 : 1);
      for (let k = 0; k < n; k++) {
        const w = 9 + rng() * 13, d = 9 + rng() * 13;
        const falloff = clamp(1 - dist / (ring * blockSize * 1.05), 0.06, 1);
        let h = 8 + Math.pow(rng(), 2.1) * maxH * (0.25 + falloff);
        h = Math.min(h, capH);
        const x = bx + (rng() - 0.5) * (blockSize - w - 8);
        const z = bz + (rng() - 0.5) * (blockSize - d - 8);
        geos.push(makeBuilding(w, h, d, x, z, rng));
        if (h > maxH * 0.62 && rng() < 0.75) beacons.push(new THREE.Vector3(x, h + 1.4, z));
      }
    }
  }
  const facade = makeFacade(rng, { lit: litWindows });
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    map: facade.map,
    emissive: new THREE.Color('#ffbd80'),
    emissiveMap: facade.emissiveMap,
    emissiveIntensity: 1.15,
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
  mesh.matrixAutoUpdate = false;
  return { mesh, beacons, rng };
}

/* ---------- sky dome ---------- */
function makeSky(sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      sunDir: { value: sunDir.clone().normalize() },
      top: { value: new THREE.Color('#070b18') },
      mid: { value: new THREE.Color('#1e2952') },
      horizon: { value: new THREE.Color('#c76a4a') },
      sunCol: { value: new THREE.Color('#ffb37a') },
    },
    vertexShader: `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 sunDir, top, mid, horizon, sunCol;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.16, 0.6, h));
        col = mix(col, top * 0.55, smoothstep(0.0, -0.25, h));
        float s = max(dot(d, sunDir), 0.0);
        col += sunCol * (pow(s, 1200.0) * 1.3 + pow(s, 30.0) * 0.45 + pow(s, 6.0) * 0.16);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1600, 28, 18), mat);
}

/* ---------- soft round glow sprite for point lights ---------- */
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}

/* ---------- stars ---------- */
function makeStars(rng, count = 380) {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const az = rng() * Math.PI * 2, alt = 0.32 + rng() * 1.1, r = 1500;
    pts[i * 3] = Math.cos(az) * Math.cos(alt) * r;
    pts[i * 3 + 1] = Math.sin(alt) * r;
    pts[i * 3 + 2] = Math.sin(az) * Math.cos(alt) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
}

/* ---------- street lights ---------- */
function makeStreetLights(rng, { ring = 8, blockSize = 36, step = 13, skipR = 0 }) {
  const pts = [];
  const half = ring * blockSize + blockSize / 2;
  for (let gx = -ring; gx <= ring + 1; gx++) {
    const x = gx * blockSize - blockSize / 2;
    for (let z = -half; z <= half; z += step) {
      if (Math.hypot(x, z) < skipR) continue;
      if (rng() < 0.82) pts.push(x + (rng() - 0.5) * 2, 1.4, z + (rng() - 0.5) * 4);
    }
  }
  for (let gz = -ring; gz <= ring + 1; gz++) {
    const z = gz * blockSize - blockSize / 2;
    for (let x = -half; x <= half; x += step) {
      if (Math.hypot(x, z) < skipR) continue;
      if (rng() < 0.82) pts.push(x + (rng() - 0.5) * 4, 1.4, z + (rng() - 0.5) * 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xffb36b, size: 2.1, sizeAttenuation: true, transparent: true, opacity: 0.85,
    map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
  }));
}

function makeBeacons(positions) {
  const arr = new Float32Array(positions.length * 3);
  positions.forEach((p, i) => { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xff4d4d, size: 3.2, sizeAttenuation: true, transparent: true, opacity: 0.8,
    map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
  }));
}

function addDuskLights(scene) {
  scene.add(new THREE.AmbientLight(0x4a5788, 1.05));
  const sun = new THREE.DirectionalLight(0xff9660, 1.5);
  sun.position.set(-260, 60, -420);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x5a6cc8, 0.5);
  rim.position.set(200, 300, 260);
  scene.add(rim);
  return sun;
}

/* ---------- scene manager ---------- */
const managers = [];
function register(canvas, build) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    document.body.classList.add('no3d');
    return null;
  }
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const m = { canvas, renderer, active: false, tick: null, resize: null, renderOnce: null };
  const api = build(m);
  Object.assign(m, api);

  const fit = () => {
    const el = canvas.parentElement;
    const w = el.clientWidth || 800, h = el.clientHeight || 450;
    renderer.setSize(w, h, false);
    if (m.resize) m.resize(w, h);
    if (motionOff() && m.renderOnce) m.renderOnce();
  };
  new ResizeObserver(fit).observe(canvas.parentElement);
  fit();

  new IntersectionObserver((entries) => {
    entries.forEach(e => {
      m.active = e.isIntersecting;
      if (m.active && motionOff() && m.renderOnce) m.renderOnce();
    });
  }, { rootMargin: '80px' }).observe(canvas.parentElement);

  managers.push(m);
  return m;
}

/* global RAF driving all active scenes */
let lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const t = ts / 1000;
  const dt = Math.min(0.05, t - lastTs || 0.016);
  lastTs = t;
  if (motionOff()) return;
  managers.forEach(m => { if (m.active && m.tick) m.tick(dt, t); });
}
requestAnimationFrame(loop);

/* mouse (shared, damped in scenes) */
const mouse = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });

/* =========================================================================
   HERO GALLERY — three switchable procedural scenes on one canvas:
     0 · Architecture & City   (dusk metropolis, scroll-driven drone descent)
     1 · Product Design        (fabrication lab: 3D printer, laser cutter, saw & sander)
     2 · Graphic Design        (floating poster/type carousel)
   ========================================================================= */

/* ---- 0 · City ---- */
function heroCityScene(m) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x232a4c, 130, 1150);
  const sunDir = new THREE.Vector3(-0.55, 0.055, -0.83);
  scene.add(makeSky(sunDir));
  addDuskLights(scene);

  const city = buildCity({ seed: 7, ring: isSmall ? 6 : 8, maxH: 100, skipR: 0, litWindows: 0.4 });
  scene.add(city.mesh);
  scene.add(makeBeacons(city.beacons));
  scene.add(makeStars(mulberry32(99)));
  scene.add(makeStreetLights(mulberry32(41), { ring: isSmall ? 6 : 8 }));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200), new THREE.MeshLambertMaterial({ color: 0x0b101f }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; scene.add(ground);

  const cam = new THREE.PerspectiveCamera(52, 16 / 9, 1, 4000);
  const lookCur = new THREE.Vector3(0, 30, 0);
  const heroEl = document.getElementById('top');
  const smX = { v: 0 }, smY = { v: 0 };
  let frame = 0;
  const beaconMat = scene.children.find(c => c.isPoints && c.material.color.getHex() === 0xff4d4d);

  function place(t, dt) {
    const heroH = heroEl ? heroEl.offsetHeight : window.innerHeight;
    const p = easeInOut(clamp((window.scrollY || 0) / (heroH * 0.92), 0, 1));
    const a = t * 0.032 + 2.2;
    const alt = lerp(148, 30, p), r = lerp(235, 130, p);
    cam.position.set(Math.cos(a) * r, alt, Math.sin(a) * r);
    const k = dt ? damp(3, dt) : 1;
    smX.v += (mouse.x - smX.v) * k; smY.v += (mouse.y - smY.v) * k;
    const look = new THREE.Vector3(Math.cos(a + 1.15) * 55 + smX.v * 26, lerp(44, 16, p) - smY.v * 18, Math.sin(a + 1.15) * 55);
    lookCur.lerp(look, dt ? damp(4, dt) : 1);
    cam.lookAt(lookCur);
    // looked up per update: switching scenes rewrites the HUD, replacing this node
    if (frame++ % 12 === 0) {
      const altEl = document.getElementById('heroAlt');
      if (altEl) altEl.textContent = Math.round(alt) + 'M';
    }
  }
  return {
    scene, cam, hud: { rec: 'Drone cam · live', a: 'ALT <b id="heroAlt">148M</b>', b: '41°33′N · 72°39′W', mode: 'DUSK · GOLDEN HOUR' },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    update(dt, t) { place(t, dt); if (beaconMat) beaconMat.material.opacity = 0.35 + 0.55 * Math.abs(Math.sin(t * 1.7)); },
    place(t) { place(t, 0); },
  };
}

/* ---- 1 · Product Design & Fabrication ---- */
function heroFabScene(m) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f121b);
  scene.fog = new THREE.Fog(0x0f121b, 120, 460);
  scene.add(new THREE.AmbientLight(0x5a6488, 1.05));
  const key = new THREE.DirectionalLight(0xffe4bd, 1.35); key.position.set(-70, 100, 60); scene.add(key);
  const warm = new THREE.PointLight(0xffb060, 1.5, 340); warm.position.set(-10, 70, 40); scene.add(warm);
  const cool = new THREE.DirectionalLight(0x88a0ff, 0.42); cool.position.set(80, 60, -70); scene.add(cool);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: 0x0b0e15 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new THREE.GridHelper(760, 48, 0x2b3350, 0x181d30);
  grid.material.transparent = true; grid.material.opacity = 0.5; grid.position.y = 0.05; scene.add(grid);

  const M = {
    frame: new THREE.MeshStandardMaterial({ color: 0x2b3145, roughness: 0.45, metalness: 0.7 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x161b28 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x1e2a40, roughness: 0.3, metalness: 0.6 }),
    print: new THREE.MeshStandardMaterial({ color: 0x2f7bef, roughness: 0.55, metalness: 0.1, emissive: 0x143a80, emissiveIntensity: 0.55 }),
    wood: new THREE.MeshLambertMaterial({ color: 0x9a6438 }),
    wood2: new THREE.MeshLambertMaterial({ color: 0x714727 }),
    sheet: new THREE.MeshLambertMaterial({ color: 0xc0a081 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa4bd, roughness: 0.3, metalness: 0.85 }),
    hot: new THREE.MeshBasicMaterial({ color: 0xffcf8f }),
    laser: new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85 }),
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const box = (g, mat, x, y, z, parent) => { const me = new THREE.Mesh(g, mat); me.position.set(x, y, z); (parent || scene).add(me); return me; };

  /* --- station A: 3D printer (center-left) --- */
  const printer = new THREE.Group(); printer.position.set(-46, 0, 6); scene.add(printer);
  box(B(38, 2, 34), M.dark, 0, 1, 0, printer);            // base
  [[-17, -15], [17, -15], [-17, 15], [17, 15]].forEach(([x, z]) => box(B(2, 42, 2), M.frame, x, 22, z, printer)); // posts
  box(B(38, 2, 2), M.frame, 0, 43, -15, printer); box(B(38, 2, 2), M.frame, 0, 43, 15, printer); // top rails
  const plate = box(B(28, 1.2, 28), M.plate, 0, 4, 0, printer); // build plate
  const gantry = new THREE.Group(); printer.add(gantry);        // X-gantry (moves in Y)
  box(B(38, 1.6, 3), M.frame, 0, 0, 0, gantry);
  const head = box(B(4, 4, 4), M.steel, 0, -2.5, 0, gantry);
  const nozzle = box(new THREE.ConeGeometry(1.1, 2.4, 12), M.hot, 0, -5.2, 0, gantry);
  nozzle.rotation.x = Math.PI;
  const printObj = new THREE.Group(); printer.add(printObj);    // the growing print (vase of layers)
  const NL = 30, layerH = 0.62, layers = [];
  for (let i = 0; i < NL; i++) {
    const r = 5.4 + 2.6 * Math.sin(i / NL * Math.PI * 2.4) + 1.2 * Math.sin(i * 0.7);
    const seg = box(new THREE.CylinderGeometry(r, r + 0.15, layerH, 26, 1, true), M.print, 0, 4.6 + i * layerH, 0, printObj);
    seg.visible = false; layers.push(seg);
  }

  /* --- station B: laser cutter (right) --- */
  const laser = new THREE.Group(); laser.position.set(40, 0, 18); scene.add(laser);
  box(B(52, 6, 36), M.dark, 0, 3, 0, laser);              // enclosure base
  const sheet = box(B(44, 0.5, 28), M.sheet, 0, 6.4, 0, laser);
  box(B(52, 1.6, 2), M.frame, 0, 20, -17, laser); box(B(52, 1.6, 2), M.frame, 0, 20, 17, laser); // side rails
  const bridge = new THREE.Group(); laser.add(bridge);   // moves in Z
  box(B(52, 1.4, 2.4), M.frame, 0, 20, 0, bridge);
  const lhead = new THREE.Group(); bridge.add(lhead);    // moves in X on the bridge
  box(B(3.4, 4, 3.4), M.steel, 0, 20, 0, lhead);
  const beam = box(new THREE.CylinderGeometry(0.22, 0.22, 13, 8), M.laser, 0, 13.3, 0, lhead);
  const spark = box(new THREE.SphereGeometry(0.9, 10, 10), M.laser, 0, 6.8, 0, lhead);
  /* spark particles */
  const SP = 40, spGeo = new THREE.BufferGeometry(), spPos = new Float32Array(SP * 3);
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xffa04a, size: 1.4, map: glowTexture(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  lhead.add(sparks);

  /* --- station C: workbench with disc sander + table-saw + plank --- */
  const bench = new THREE.Group(); bench.position.set(-8, 0, -40); scene.add(bench);
  box(B(64, 3, 26), M.wood, 0, 15, 0, bench);            // bench top
  [[-28, -10], [28, -10], [-28, 10], [28, 10]].forEach(([x, z]) => box(B(3, 15, 3), M.wood2, x, 7.5, z, bench)); // legs
  box(B(30, 1.4, 12), M.sheet, -14, 17.2, 2, bench);     // plank on bench
  /* disc sander (flat spinning disc) */
  const sander = box(new THREE.CylinderGeometry(7, 7, 0.5, 40), M.steel, 16, 17.2, -2, bench);
  const sanderPivot = new THREE.Group(); sanderPivot.position.copy(sander.position); bench.add(sanderPivot); bench.remove(sander); sander.position.set(0, 0, 0); sanderPivot.add(sander);
  box(new THREE.TorusGeometry(7, 0.5, 8, 40), M.wood2, 0, 0, 0, sanderPivot).rotation.x = Math.PI / 2;
  /* table-saw blade poking up (vertical disc via pivot) */
  const sawPivot = new THREE.Group(); sawPivot.position.set(-14, 18.4, 8); sawPivot.rotation.z = Math.PI / 2; bench.add(sawPivot);
  const blade = box(new THREE.CylinderGeometry(5.5, 5.5, 0.3, 36), M.steel, 0, 0, 0, sawPivot);
  /* sanding block moving back & forth on the plank */
  const sblock = box(B(5, 2.4, 4), M.wood2, -14, 18.7, 2, bench);
  /* sawdust */
  const DS = 60, dsGeo = new THREE.BufferGeometry(), dsPos = new Float32Array(DS * 3), dsSeed = mulberry32(12);
  for (let i = 0; i < DS; i++) { dsPos[i * 3] = -14 + (dsSeed() - 0.5) * 12; dsPos[i * 3 + 1] = 18 + dsSeed() * 6; dsPos[i * 3 + 2] = 8 + (dsSeed() - 0.5) * 4; }
  dsGeo.setAttribute('position', new THREE.BufferAttribute(dsPos, 3));
  const dust = new THREE.Points(dsGeo, new THREE.PointsMaterial({ color: 0xd8b98a, size: 0.9, transparent: true, opacity: 0.7, depthWrite: false }));
  bench.add(dust);

  /* --- real portfolio work: CAD monitor + 3D product models on display pedestals --- */
  const fabLoader = new THREE.TextureLoader();
  function screenFit(src, mesh, bw, bh) {
    fabLoader.load(src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      mesh.material.map = t; mesh.material.color.set(0xffffff); mesh.material.needsUpdate = true;
      const ar = t.image.width / t.image.height; let w = bw, h = bw / ar; if (h > bh) { h = bh; w = bh * ar; }
      mesh.scale.set(w / bw, h / bh, 1);
    });
  }
  const monitor = new THREE.Group(); monitor.position.set(44, 0, -22); monitor.rotation.y = -0.7; scene.add(monitor);
  box(B(3, 26, 3), M.frame, 0, 13, 0, monitor);                 // stand pole
  box(B(18, 2, 12), M.dark, 0, 1, 0, monitor);                  // base
  box(B(40, 25, 1.4), M.dark, 0, 32, 0, monitor);               // bezel
  const cadScreen = new THREE.Mesh(new THREE.PlaneGeometry(37, 22), new THREE.MeshBasicMaterial({ color: 0x1a2440 }));
  cadScreen.position.set(0, 32, 0.9); monitor.add(cadScreen);
  screenFit('assets/p23-1.jpg', cadScreen, 37, 22);             // SolidWorks CAD

  /* display pedestals with procedural 3D product models (built, not photos) */
  const spin = [];
  function pedestal(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    box(new THREE.CylinderGeometry(9, 10, 16, 24), M.dark, 0, 8, 0, g);
    box(new THREE.CylinderGeometry(9.6, 9.6, 1.2, 24), M.frame, 0, 16.6, 0, g);
    const top = new THREE.Group(); top.position.y = 17.2; g.add(top); spin.push(top);
    return top;
  }
  /* 1 · lithophane lamp — dark base + glowing translucent shade */
  const lampT = pedestal(-34, -58);
  box(new THREE.CylinderGeometry(4.5, 5.5, 2.4, 20), M.dark, 0, 1.2, 0, lampT);
  const litMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, emissive: 0xffcf90, emissiveIntensity: 1.35, roughness: 0.7, transparent: true, opacity: 0.92 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 4.2, 15, 6, 1, true), litMat); shade.position.y = 10; lampT.add(shade);
  box(new THREE.SphereGeometry(1.2, 12, 12), M.hot, 0, 9, 0, lampT);
  lampT.add(new THREE.PointLight(0xffcf90, 1.1, 90));
  /* 2 · modular seating — 3 hinged panels forming a reclined lounger */
  const seatT = pedestal(0, -58);
  const panelMat = M.sheet;
  function panel(len, ang, cx, cy, cz) {
    const p = new THREE.Mesh(B(11, 0.7, len), panelMat);
    p.position.set(cx, cy, cz); p.rotation.x = ang; seatT.add(p);
    return p;
  }
  const seatLen = 13;
  const seatMid = panel(seatLen, 0, 0, 1, 0);                    // flat seat
  panel(12, -0.9, 0, 1 + Math.sin(0.9) * 6, -(seatLen / 2) - Math.cos(0.9) * 5.5);  // back rest up
  panel(12, 0.7, 0, 1 - Math.sin(0.7) * 5.5 + 2.2, (seatLen / 2) + Math.cos(0.7) * 5.5); // leg panel down
  [-5.5, 5.5].forEach(x => box(B(0.8, 3, seatLen), M.wood2, x, -0.5, 0, seatT)); // side rails under seat
  /* 3 · salt brick tool — white salt block + carving tool */
  const saltT = pedestal(34, -58);
  const saltMat = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.95, metalness: 0 });
  box(B(12, 8, 9), saltMat, 0, 5, 0, saltT);
  box(new THREE.CylinderGeometry(0.9, 1.6, 3, 8), saltMat, 3, 10, 2, saltT);   // carved scoop
  const tool = new THREE.Group(); tool.position.set(-3, 10, -3); saltT.add(tool);
  box(new THREE.CylinderGeometry(1, 1.2, 10, 12), M.wood2, 0, 0, 0, tool).rotation.z = 0.5;
  box(new THREE.ConeGeometry(1.4, 4, 12), M.steel, 3, 3.2, 0, tool).rotation.z = 0.5;

  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 2500);
  const center = new THREE.Vector3(-6, 20, -4);
  const lookCur = center.clone();
  const smX = { v: 0 }, smY = { v: 0 };
  let printP = 0;

  function place(t, dt) {
    const a = t * 0.09 + 0.6;
    const r = 150, alt = 92;
    cam.position.set(center.x + Math.cos(a) * r, alt, center.z + Math.sin(a) * r);
    const k = dt ? damp(3, dt) : 1;
    smX.v += (mouse.x - smX.v) * k; smY.v += (mouse.y - smY.v) * k;
    lookCur.lerp(new THREE.Vector3(center.x + smX.v * 14, center.y - smY.v * 10, center.z), dt ? damp(4, dt) : 1);
    cam.lookAt(lookCur);
  }
  function animate(dt, t) {
    /* printer growth */
    printP += (dt || 0) * 0.09; if (printP > 1.25) printP = 0;
    const shown = Math.floor(clamp(printP, 0, 1) * NL);
    for (let i = 0; i < NL; i++) layers[i].visible = i < shown;
    const topY = 4.6 + Math.max(0, shown) * layerH + 3.2;
    gantry.position.y = clamp(topY, 6, 40);
    head.position.x = Math.sin(t * 6) * 8; nozzle.position.x = head.position.x;
    nozzle.material.opacity = shown < NL ? 1 : 0.25;
    /* laser motion (lissajous over the sheet) */
    bridge.position.z = Math.sin(t * 0.9) * 12;
    lhead.position.x = Math.sin(t * 1.7) * 18;
    const cutting = 0.6 + 0.4 * Math.abs(Math.sin(t * 5));
    beam.material.opacity = cutting; spark.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(t * 9)));
    for (let i = 0; i < SP; i++) { const ph = (t * 3 + i) % 1; spPos[i * 3] = (Math.sin(i * 12.9) ) * 2 * ph; spPos[i * 3 + 1] = 6.4 + ph * 5; spPos[i * 3 + 2] = (Math.cos(i * 7.3)) * 2 * ph; }
    spGeo.attributes.position.needsUpdate = true;
    /* saw + sander */
    sanderPivot.rotation.y += (dt || 0.016) * 9;
    blade.rotation.y += (dt || 0.016) * 26;
    sblock.position.x = -20 + Math.abs(Math.sin(t * 2.2)) * 12;
    /* sawdust rise + recycle */
    for (let i = 0; i < DS; i++) { dsPos[i * 3 + 1] += (dt || 0.016) * (2 + (i % 5)); if (dsPos[i * 3 + 1] > 26) dsPos[i * 3 + 1] = 18; }
    dsGeo.attributes.position.needsUpdate = true;
    /* slow turntable spin on the product displays */
    spin.forEach((s, i) => { s.rotation.y = t * 0.4 + i; });
  }
  return {
    scene, cam, hud: { rec: 'Fabrication lab · live', a: 'PRINT <b id="heroAlt">RUNNING</b>', b: 'LASER · CNC · SAND', mode: 'PRODUCT DESIGN & DEVELOPMENT' },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    update(dt, t) { place(t, dt); animate(dt, t); },
    place(t) { place(t, 0); animate(0, t); },
  };
}

/* ---- 2 · Graphic Design ---- */
function makePosterTex(variant) {
  const W = 480, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const sets = [
    { bg: '#2f7bef', ink: '#f2efe6', accent: '#ffd23f', letter: 'A' },
    { bg: '#f2efe6', ink: '#141414', accent: '#ff4d3d', letter: 'B' },
    { bg: '#141414', ink: '#f2efe6', accent: '#2f7bef', letter: 'R' },
    { bg: '#ff4d3d', ink: '#141414', accent: '#141414', letter: 'Z' },
    { bg: '#12352c', ink: '#f2efe6', accent: '#ffd23f', letter: 'G' },
  ];
  const s = sets[variant % sets.length];
  g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
  if (variant % 5 === 0) { g.fillStyle = s.accent; g.beginPath(); g.arc(W * 0.72, H * 0.26, 92, 0, Math.PI * 2); g.fill(); }
  if (variant % 5 === 1) { g.fillStyle = s.accent; for (let i = 0; i < 6; i++) g.fillRect(40, 90 + i * 74, W - 80, 26); }
  if (variant % 5 === 2) { g.fillStyle = s.accent; for (let x = 0; x < 6; x++) for (let y = 0; y < 8; y++) { g.beginPath(); g.arc(70 + x * 70, 110 + y * 62, 12, 0, Math.PI * 2); g.fill(); } }
  if (variant % 5 === 3) { g.fillStyle = s.accent; g.beginPath(); g.moveTo(W * 0.5, 70); g.lineTo(W - 60, H - 90); g.lineTo(60, H - 90); g.closePath(); g.fill(); }
  if (variant % 5 === 4) { g.strokeStyle = s.accent; g.lineWidth = 8; for (let i = 1; i < 6; i++) { g.beginPath(); g.arc(W * 0.5, H * 0.44, i * 42, 0, Math.PI * 2); g.stroke(); } }
  g.fillStyle = s.ink;
  g.font = '800 300px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(s.letter, W * 0.5, H * 0.5);
  g.font = '700 26px Archivo, Arial, sans-serif'; g.textAlign = 'left';
  g.fillText('DESIGN', 40, 46); g.fillText('STUDIO ’27', 40, H - 44);
  g.font = '400 20px Space Mono, monospace';
  g.fillText('TYPE · IMAGE · SYSTEM', 40, H - 74);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function heroGraphicScene(m) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101017);
  scene.fog = new THREE.Fog(0x101017, 130, 520);
  scene.add(new THREE.AmbientLight(0x8890a8, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-40, 80, 90); scene.add(key);
  const acc = new THREE.PointLight(0x2f7bef, 1.1, 500); acc.position.set(60, 30, 60); scene.add(acc);

  const grid = new THREE.GridHelper(760, 48, 0x2b3350, 0x181d30);
  grid.material.transparent = true; grid.material.opacity = 0.4; grid.position.y = -34; scene.add(grid);
  scene.add(makeStars(mulberry32(7), 220));

  const carousel = new THREE.Group(); scene.add(carousel);
  const N = 7, R = 66, posters = [];
  const edgeMat = new THREE.MeshLambertMaterial({ color: 0xf2efe6 });
  const texLoader = new THREE.TextureLoader();
  /* real graphic-design work from the portfolio, mixed with generated compositions */
  const realWork = ['assets/p39-2.jpg', 'assets/p38-2.jpg', 'assets/p39-1.jpg', 'assets/p41-1.jpg', 'assets/p41-2.jpg'];
  const BW = 30, BH = 40;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const grp = new THREE.Group();
    grp.position.set(Math.cos(a) * R, 6 + Math.sin(i * 1.7) * 10, Math.sin(a) * R);
    grp.rotation.y = -a + Math.PI / 2;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: makePosterTex(i) }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.6, BH + 0.6, 1.1), edgeMat); back.position.z = -0.7;
    face.position.z = 0.02;
    grp.add(back); grp.add(face);
    if (i < realWork.length) {
      texLoader.load(realWork[i], (t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        face.material.map = t; face.material.needsUpdate = true;
        const ar = t.image.width / t.image.height;
        let w = BW, h = BW / ar; if (h > BH) { h = BH; w = BH * ar; }
        face.scale.set(w / BW, h / BH, 1); back.scale.set(w / BW, h / BH, 1);
        if (motionOff()) m.renderer.render(scene, cam);
      });
    }
    grp.userData.baseY = grp.position.y; grp.userData.ph = i * 0.8;
    carousel.add(grp); posters.push(grp);
  }
  /* floating color swatch cubes */
  const swClr = [0x2f7bef, 0xff4d3d, 0xffd23f, 0x12352c, 0xf2efe6];
  const cubes = [];
  const cRng = mulberry32(31);
  for (let i = 0; i < 10; i++) {
    const s = 4 + cRng() * 5;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: swClr[i % swClr.length], roughness: 0.5, metalness: 0.2 }));
    cube.position.set((cRng() - 0.5) * 150, (cRng() - 0.5) * 70, (cRng() - 0.5) * 150);
    cube.userData.sp = 0.3 + cRng() * 0.8;
    scene.add(cube); cubes.push(cube);
  }

  const cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.5, 2500);
  const center = new THREE.Vector3(0, 8, 0);
  const lookCur = center.clone();
  const smX = { v: 0 }, smY = { v: 0 };

  function place(t, dt) {
    const a = t * 0.05 + 1.2, r = 118, alt = 34 + Math.sin(t * 0.2) * 8;
    cam.position.set(Math.cos(a) * r, alt, Math.sin(a) * r);
    const k = dt ? damp(3, dt) : 1;
    smX.v += (mouse.x - smX.v) * k; smY.v += (mouse.y - smY.v) * k;
    lookCur.lerp(new THREE.Vector3(center.x + smX.v * 16, center.y - smY.v * 12, center.z), dt ? damp(4, dt) : 1);
    cam.lookAt(lookCur);
  }
  function animate(dt, t) {
    carousel.rotation.y = t * 0.12;
    posters.forEach(p => { p.position.y = p.userData.baseY + Math.sin(t * 0.8 + p.userData.ph) * 2.4; });
    cubes.forEach(c => { c.rotation.x += (dt || 0.016) * c.userData.sp; c.rotation.y += (dt || 0.016) * c.userData.sp * 0.7; });
  }
  return {
    scene, cam, hud: { rec: 'Studio · live', a: 'TYPE <b id="heroAlt">SET</b>', b: 'IMAGE · SYSTEM', mode: 'GRAPHIC DESIGN' },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    update(dt, t) { place(t, dt); animate(dt, t); },
    place(t) { place(t, 0); animate(0, t); },
  };
}

register(document.getElementById('heroCanvas'), (m) => {
  const scenes = [heroCityScene(m), heroFabScene(m), heroGraphicScene(m)];
  let active = 0;
  const sceneEl = document.querySelector('.hero__scene');
  const recEl = document.getElementById('heroHudRec');
  const aEl = document.getElementById('heroHudA');
  const bEl = document.getElementById('heroHudB');
  const modeEl = document.getElementById('heroHudMode');

  function applyHud(i) {
    const h = scenes[i].hud;
    if (recEl) recEl.textContent = h.rec;
    if (aEl) aEl.innerHTML = h.a;
    if (bEl) bEl.textContent = h.b;
    if (modeEl) modeEl.textContent = h.mode;
  }
  applyHud(0);

  const btns = Array.prototype.slice.call(document.querySelectorAll('.hero__gallery button'));
  btns.forEach(btn => btn.addEventListener('click', () => {
    const i = parseInt(btn.dataset.scene, 10);
    if (i === active) return;
    btns.forEach(b => { const on = b === btn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (sceneEl) sceneEl.classList.add('switching');
    setTimeout(() => {
      active = i; applyHud(i);
      if (motionOff() && scenes[active].place) { scenes[active].place(4); m.renderer.render(scenes[active].scene, scenes[active].cam); }
      if (sceneEl) sceneEl.classList.remove('switching');
    }, 260);
  }));

  return {
    resize(w, h) { scenes.forEach(s => s.resize(w, h)); },
    tick(dt, t) { scenes[active].update(dt, t); m.renderer.render(scenes[active].scene, scenes[active].cam); },
    renderOnce() { const s = scenes[active]; if (s.place) s.place(4); m.renderer.render(s.scene, s.cam); },
  };
});
