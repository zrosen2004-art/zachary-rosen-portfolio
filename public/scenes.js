/* =========================================================================
   ZACHARY ROSEN — PORTFOLIO · hero scene
   One canvas behind the hero: a procedural dusk metropolis with a
   scroll-driven drone descent. Hand-coded; no models, no textures.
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

/* ---- the city ---- */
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

  }
  return {
    scene, cam,
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    update(dt, t) { place(t, dt); if (beaconMat) beaconMat.material.opacity = 0.35 + 0.55 * Math.abs(Math.sin(t * 1.7)); },
    place(t) { place(t, 0); },
  };
}

register(document.getElementById('heroCanvas'), (m) => {
  const s = heroCityScene(m);
  return {
    resize(w, h) { s.resize(w, h); },
    tick(dt, t) { s.update(dt, t); m.renderer.render(s.scene, s.cam); },
    renderOnce() { s.place(4); m.renderer.render(s.scene, s.cam); },
  };
});
