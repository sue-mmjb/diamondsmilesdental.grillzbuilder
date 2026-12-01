// 3D smile model (browser only), styled after the clinic's own design-scan view:
// a sand-coloured top model and a grey bottom model with rough trimmed edges,
// teeth closed together (top slightly over bottom). Picked teeth are polished
// Diamond Smiles gold, or the chosen metal once the customer picks one.
//
// Teeth and models are generated in code (no outside 3D file). A real model
// exported from the lab can replace buildTooth()/buildBase() later, as long as
// each tooth mesh keeps its Universal tooth number in userData.number.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALL_TEETH } from '@/lib/teeth';

// ---------- Sizes (millimetres), from the middle outwards ----------

const SPEC = {
  upper: [
    { w: 8.6, h: 10.4, d: 7.0 }, // central
    { w: 6.6, h: 9.0, d: 6.2 }, // lateral
    { w: 7.6, h: 10.0, d: 7.8 }, // canine
    { w: 7.0, h: 8.4, d: 8.6 }, // first premolar
    { w: 6.6, h: 7.8, d: 8.6 }, // second premolar
    { w: 10.0, h: 7.2, d: 10.0 }, // first molar
  ],
  lower: [
    { w: 5.4, h: 8.8, d: 5.8 },
    { w: 5.9, h: 9.2, d: 6.0 },
    { w: 7.0, h: 10.2, d: 7.4 },
    { w: 7.0, h: 8.2, d: 7.8 },
    { w: 7.0, h: 7.8, d: 8.2 },
    { w: 11.0, h: 7.2, d: 10.2 },
  ],
};

// Closed bite: the top front teeth sit slightly in front of and over the bottom ones.
const ARCH = {
  upper: { k: 0.03, edge: 0.4, rise: 0.0035, dir: 1, zOff: 0 }, // dir +1: crown grows upwards
  lower: { k: 0.036, edge: 1.4, rise: 0.0035, dir: -1, zOff: -2.6 },
};

const EMBED = 1.6; // how far each crown runs into the gum
const GAP = 0.12;
const PAPILLA = 2.2; // how far the gum dips between teeth

// White plaster model and white teeth, as in the clinic's own product photos
// (white stone model on black). Picked teeth are metal.
const COLORS = {
  upperModel: '#E8E6E1',
  upperTooth: '#F7F5F0',
  lowerModel: '#E8E6E1',
  lowerTooth: '#F7F5F0',
  brandGold: '#D4AF37', // Diamond Smiles gold: picked teeth before a metal is chosen
};

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

// Small repeatable noise, used for the rough scan edges and the bumpy gum surface.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise1(x, seed) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
}
function ragged(x, seed) {
  return noise1(x * 0.16, seed) * 1.0 + noise1(x * 0.55, seed + 1) * 0.45 + noise1(x * 1.7, seed + 2) * 0.2;
}
function noise2(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const h = (a, b) => hash(a * 15.7 + b * 47.3 + seed * 91.1);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), fx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy) * 2 - 1;
}

// x position on the arch (z = -k x^2) after travelling `len` mm from the middle.
function xAtLength(k, len) {
  let x = 0;
  let travelled = 0;
  const step = 0.02;
  while (travelled < len) {
    travelled += step * Math.sqrt(1 + (2 * k * x) ** 2);
    x += step;
  }
  return x;
}

// ---------- Layout ----------

function layoutArch(arch) {
  const { k, edge, rise, dir } = ARCH[arch];
  const placed = [];
  let len = 0;
  SPEC[arch].forEach((s, pos) => {
    const startLen = len;
    const centreLen = len + s.w / 2;
    len += s.w + GAP;
    const x = xAtLength(k, centreLen);
    const incisal = edge + rise * x * x;
    placed.push({
      pos,
      ...s,
      x,
      x0: xAtLength(k, startLen),
      x1: xAtLength(k, len - GAP),
      incisal,
      cervical: incisal + dir * s.h,
    });
  });
  return placed;
}

const LAYOUT = { upper: layoutArch('upper'), lower: layoutArch('lower') };

// ---------- Tooth crown ----------

function buildTooth(spec, arch, kind) {
  let geo = new THREE.SphereGeometry(1, 48, 36);
  geo.rotateZ(Math.PI / 2); // poles on the sides, where neighbours hide them
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const isIncisor = kind === 'central' || kind === 'lateral';
  const ex = kind === 'molar' ? 0.48 : isIncisor ? 0.5 : 0.58;
  const ey = 0.36;
  const ez = kind === 'molar' ? 0.6 : 0.78;
  const edgeThin = isIncisor ? 0.38 : kind === 'canine' ? 0.5 : kind === 'premolar' ? 0.78 : 0.9;
  const neck = kind === 'molar' ? 0.86 : 0.78;
  const hTotal = spec.h + EMBED;
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    let x = Math.sign(v.x) * Math.abs(v.x) ** ex;
    let y = Math.sign(v.y) * Math.abs(v.y) ** ey;
    let z = Math.sign(v.z) * Math.abs(v.z) ** ez;
    const t = arch === 'upper' ? (1 - y) / 2 : (1 + y) / 2; // 0 at the gum, 1 at the biting edge
    x *= lerp(neck, 1, smooth(clamp01(t * 1.6)));
    z *= lerp(1, edgeThin, clamp01(t) ** 1.6);
    if (z < 0) z *= 0.85;
    if (kind === 'canine') {
      const tip = clamp01((t - 0.6) / 0.4) * (1 - Math.abs(x));
      y += (arch === 'upper' ? -1 : 1) * 0.14 * tip;
    }
    pos.setXYZ(i, (x * spec.w) / 2, (y * hTotal) / 2, (z * spec.d) / 2);
  }
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  geo.computeVertexNormals();
  return geo;
}

// ---------- Model (gum + base) swept along the arch ----------

function gumLine(arch, xs) {
  const placed = LAYOUT[arch];
  const { dir } = ARCH[arch];
  const ax = Math.abs(xs);
  let i = placed.findIndex((p) => ax <= p.x1 + GAP);
  if (i === -1) i = placed.length - 1;
  const p = placed[i];
  const u = clamp01((ax - p.x0) / Math.max(0.01, p.x1 - p.x0));
  const next = placed[Math.min(i + 1, placed.length - 1)];
  const prev = placed[Math.max(i - 1, 0)];
  let neck = p.cervical;
  if (u > 0.5) neck = lerp(p.cervical, (p.cervical + next.cervical) / 2, (u - 0.5) * 2);
  else if (i > 0) neck = lerp((p.cervical + prev.cervical) / 2, p.cervical, u * 2);
  const dip = ax > placed.at(-1).x1 ? 0 : PAPILLA * (1 - Math.sin(Math.PI * u)) ** 1.6;
  return neck - dir * (dip + 0.6);
}

function depthAt(arch, xs) {
  const placed = LAYOUT[arch];
  const ax = Math.abs(xs);
  const i = placed.findIndex((p) => ax <= p.x);
  if (i === 0) return placed[0].d;
  if (i === -1) return placed.at(-1).d;
  const a = placed[i - 1];
  const b = placed[i];
  return lerp(a.d, b.d, (ax - a.x) / (b.x - a.x));
}

// Raised ridge over each tooth root, as on a real gum.
function rootRidge(arch, xs) {
  const ax = Math.abs(xs);
  let r = 0;
  LAYOUT[arch].forEach((p) => {
    const strength = p.pos === 2 ? 1.25 : p.pos === 5 ? 0.6 : 0.9; // canines stand out most
    r = Math.max(r, strength * Math.exp(-(((ax - p.x) / (p.w * 0.34)) ** 2)));
  });
  return r;
}

function buildBase(arch) {
  const { k, dir, zOff } = ARCH[arch];
  const placed = LAYOUT[arch];
  const xMax = placed.at(-1).x1 + 3;
  const seed = arch === 'upper' ? 3 : 11;
  const samples = 240;
  const WALL = 8; // points up the front wall

  const profile = (x, gum, d) => {
    const lab = d / 2 + 0.4;
    const lin = d / 2 + 1.8;
    const far = gum + dir * (9.5 + 0.35 * ragged(x + 40, seed)); // neatly trimmed plaster edge
    const ridge = rootRidge(arch, x);
    const pts = [];
    for (let i = 0; i <= WALL; i += 1) {
      const t = i / WALL;
      const y = lerp(gum, far, t);
      const bulge = 1.3 * Math.sin(Math.PI * Math.min(1, t * 0.85));
      const ridgeOut = 0.6 * ridge * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.5 * t);
      const lumps = 0.12 * noise2(x * 0.55, y * 0.55, seed);
      pts.push([lab - 0.2 + bulge + ridgeOut + lumps, y]);
    }
    pts.push([(lab - lin) / 2, far + dir * 0.2 * ragged(x * 2, seed + 5)]);
    pts.push([-lin + 0.6, far - dir * 0.6]);
    pts.push([-lin - 0.4, lerp(far, gum, 0.5)]);
    pts.push([-lin, gum + dir * 3]);
    pts.push([-lin + 2, gum + dir * 1.2]);
    pts.push([0, gum + dir * 1.4]);
    return pts;
  };

  const P = WALL + 1 + 6;
  const verts = [];
  const rings = [];
  for (let j = 0; j <= samples; j += 1) {
    const x = lerp(-xMax, xMax, j / samples);
    const z = -k * x * x + zOff;
    const nx = 2 * k * x;
    const len = Math.hypot(nx, 1);
    const n = [nx / len, 1 / len];
    const ring = [];
    profile(x, gumLine(arch, x), depthAt(arch, x)).forEach(([o, y]) => {
      ring.push(verts.length / 3);
      verts.push(x + n[0] * o, y, z + n[1] * o);
    });
    rings.push(ring);
  }
  const index = [];
  for (let j = 0; j < samples; j += 1) {
    for (let p = 0; p < P; p += 1) {
      const a = rings[j][p];
      const b = rings[j][(p + 1) % P];
      const c = rings[j + 1][p];
      const d = rings[j + 1][(p + 1) % P];
      index.push(a, c, b, b, c, d);
    }
  }
  const cap = (ring, flip) => {
    for (let p = 1; p < P - 1; p += 1) {
      if (flip) index.push(ring[0], ring[p + 1], ring[p]);
      else index.push(ring[0], ring[p], ring[p + 1]);
    }
  };
  cap(rings[0], false);
  cap(rings[samples], true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// ---------- Scene ----------

// Jewellery-studio reflections for the metal: a dark room with a few bright
// light panels, so polished metal shows crisp bright and dark streaks (like a
// product photo) instead of reflecting a plain bright room.
function studioScene() {
  const env = new THREE.Scene();
  const parts = [];
  const add = (mesh) => {
    parts.push(mesh.geometry, mesh.material);
    env.add(mesh);
    return mesh;
  };
  add(new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0x0c0c0e, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, strength) => {
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(strength) })));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
  };
  panel(10, 3, 0, 8, 7, 7); // big soft light above, in front
  panel(2.5, 9, -9, 1, 4, 5); // tall strip on the left
  panel(2.5, 9, 9, 1, 4, 3.5); // tall strip on the right
  panel(12, 2, 0, -8, 5, 1.2); // faint bounce from below
  panel(6, 6, 0, 2, -11, 0.6); // dim light behind
  return { env, dispose: () => parts.forEach((x) => x.dispose()) };
}

export function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function createSmileScene(container, { interactive = true, onTap } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the scan colours true
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  let needsRender = true;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Reflections are given to the teeth only (the metal needs them); the models
  // are lit by the lights below, so they keep their scan colours.
  const studio = studioScene();
  const envTexture = pmrem.fromScene(studio.env, 0.02).texture;
  studio.dispose();

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 1000);
  const target = new THREE.Vector3(0, 2, -8);
  scene.add(camera);

  // Light that moves with the viewer, like design software, plus soft fill.
  const head = new THREE.DirectionalLight(0xffffff, 3.8);
  head.position.set(0.45, 0.7, 0);
  const headTarget = new THREE.Object3D();
  headTarget.position.set(0, 0, -1);
  camera.add(head, headTarget);
  head.target = headTarget;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a4a50, 1.1));

  const disposables = [];
  const track = (x) => {
    disposables.push(x);
    return x;
  };

  const smile = new THREE.Group();
  scene.add(smile);
  // Each row (top / bottom) is its own group so a view can show just one row.
  const archGroups = { upper: new THREE.Group(), lower: new THREE.Group() };
  smile.add(archGroups.upper, archGroups.lower);
  ['upper', 'lower'].forEach((arch) => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: arch === 'upper' ? COLORS.upperModel : COLORS.lowerModel,
        roughness: 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    );
    archGroups[arch].add(new THREE.Mesh(track(buildBase(arch)), mat));
  });

  const toothMeshes = [];
  ALL_TEETH.forEach((t) => {
    const place = LAYOUT[t.arch][t.pos];
    const mat = track(new THREE.MeshPhysicalMaterial({ roughness: 0.5, metalness: 0, envMap: envTexture }));
    const mesh = new THREE.Mesh(track(buildTooth(place, t.arch, t.kind)), mat);
    const sideX = t.side === 'right' ? -place.x : place.x; // customer's right on the viewer's left
    const { k, dir, zOff } = ARCH[t.arch];
    const hTotal = place.h + EMBED;
    mesh.position.set(sideX, place.incisal + (dir * hTotal) / 2, -k * sideX * sideX + zOff);
    mesh.rotation.y = Math.atan(2 * k * sideX);
    mesh.userData = { number: t.number, arch: t.arch };
    toothMeshes.push(mesh);
    archGroups[t.arch].add(mesh);
  });

  let selected = new Set();
  let metalColor = COLORS.brandGold;
  let hovered = null;

  function styleTooth(mesh) {
    const isSel = selected.has(mesh.userData.number);
    const m = mesh.material;
    if (isSel) {
      m.color.set(metalColor);
      m.metalness = 1;
      m.roughness = 0.14;
      m.clearcoat = 0.7;
      m.clearcoatRoughness = 0.08;
      m.envMapIntensity = 1.25;
    } else {
      m.color.set(mesh.userData.arch === 'upper' ? COLORS.upperTooth : COLORS.lowerTooth);
      m.metalness = 0;
      m.roughness = 0.55;
      m.clearcoat = 0.25;
      m.clearcoatRoughness = 0.4;
      m.envMapIntensity = 0.06;
    }
    m.emissive.set(mesh === hovered ? '#3a2c08' : '#000000');
  }

  let baseDist = 120;
  let viewScale = 1; // camera distance as a share of the whole-smile distance
  function fit() {
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = `${width}px`;
    renderer.domElement.style.height = `${height}px`;
    camera.aspect = width / height;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    baseDist = Math.max(36 / Math.tan(hfov / 2), 25 / Math.tan(vfov / 2)) + 14;
    const dist = baseDist * viewScale;
    const dirVec = camera.position.clone().sub(target);
    if (dirVec.lengthSq() < 1) dirVec.set(0, 0.05, 1);
    dirVec.setLength(dist);
    camera.position.copy(target).add(dirVec);
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  let controls = null;
  if (interactive) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target = target; // shared, so view changes move the turning point too
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.6;
    controls.minAzimuthAngle = -1.25;
    controls.maxAzimuthAngle = 1.25;
    controls.minPolarAngle = Math.PI / 2 - 0.7;
    controls.maxPolarAngle = Math.PI / 2 + 0.55;
  }

  // ----- Views -----
  // 'both' = whole smile, 'top' / 'bottom' = one row up close, 'focus' = close-up
  // of the picked teeth. Changing view glides the camera there; otherwise the
  // model stays exactly where the customer turns it (no automatic movement).
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEFAULT_POLAR = Math.PI / 2 - 0.05;
  const spherical = new THREE.Spherical();
  const offset = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  let view = 'both';
  let move = null; // camera glide in progress

  function cameraState() {
    offset.copy(camera.position).sub(target);
    spherical.setFromVector3(offset);
    return { target: target.clone(), radius: spherical.radius, theta: spherical.theta, phi: spherical.phi };
  }
  function applyState(st) {
    target.copy(st.target);
    spherical.set(st.radius, st.phi, st.theta);
    camera.position.copy(target).add(offset.setFromSpherical(spherical));
    camera.lookAt(target);
  }

  function viewGoal(name) {
    if (name === 'top') return { target: new THREE.Vector3(0, 7.5, -6), scale: 0.74, phi: Math.PI / 2 + 0.16, theta: 0 };
    if (name === 'bottom') return { target: new THREE.Vector3(0, -4.5, -7.5), scale: 0.74, phi: Math.PI / 2 - 0.32, theta: 0 };
    if (name === 'focus') {
      const picked = toothMeshes.filter((m) => selected.has(m.userData.number));
      if (picked.length) {
        centroid.set(0, 0, 0);
        picked.forEach((m) => centroid.add(m.position));
        centroid.divideScalar(picked.length);
        const xs = picked.map((m) => m.position.x);
        const span = Math.max(...xs) - Math.min(...xs);
        const uppers = picked.filter((m) => m.userData.arch === 'upper').length;
        const phi = uppers === picked.length ? Math.PI / 2 + 0.06 : uppers === 0 ? Math.PI / 2 - 0.22 : DEFAULT_POLAR;
        return {
          target: centroid.clone().add(new THREE.Vector3(0, 0, 2)),
          scale: Math.min(0.8, Math.max(0.4, 0.3 + span / 80)),
          phi,
          theta: Math.max(-0.7, Math.min(0.7, centroid.x / 28)),
        };
      }
    }
    return { target: new THREE.Vector3(0, 2, -8), scale: 1, phi: DEFAULT_POLAR, theta: 0 };
  }

  function setView(name, dur = 750) {
    view = name;
    const goal = viewGoal(name);
    viewScale = goal.scale;
    archGroups.upper.visible = name !== 'bottom';
    archGroups.lower.visible = name !== 'top';
    const to = { target: goal.target, radius: baseDist * goal.scale, theta: goal.theta, phi: goal.phi };
    if (reduceMotion || dur === 0) {
      applyState(to);
      move = null;
    } else {
      move = { from: cameraState(), to, start: performance.now(), dur };
    }
    needsRender = true;
  }

  camera.position.set(0, 4, 110);
  fit();
  // Opening: start slightly turned, then glide to the front so it reads as 3D.
  applyState({ target: new THREE.Vector3(0, 2, -8), radius: baseDist, theta: 0.42, phi: DEFAULT_POLAR });
  setView('both', 1300);

  if (controls) {
    controls.addEventListener('start', () => {
      move = null; // the customer takes over
    });
  }

  // In the whole-smile view, keep the model centred and inside the picture as
  // it is turned (a U-shaped arch swings out wider on the near side).
  const framePoints = [];
  ['upper', 'lower'].forEach((arch) => {
    const { k, zOff } = ARCH[arch];
    const xEdge = LAYOUT[arch].at(-1).x1 + 3;
    // outer face of the model base, which flares out past the teeth
    [-xEdge, xEdge].forEach((x) => framePoints.push(new THREE.Vector3(x + Math.sign(x) * 4, 0, -k * x * x + zOff)));
    framePoints.push(new THREE.Vector3(0, 0, zOff + 2));
  });
  const projected = new THREE.Vector3();
  const sideways = new THREE.Vector3();
  function keepInFrame() {
    camera.updateMatrixWorld();
    let minX = Infinity;
    let maxX = -Infinity;
    framePoints.forEach((pt) => {
      projected.copy(pt).project(camera);
      minX = Math.min(minX, projected.x);
      maxX = Math.max(maxX, projected.x);
    });
    const centre = (minX + maxX) / 2;
    const half = (maxX - minX) / 2;
    let moved = false;
    if (Math.abs(centre) > 0.003) {
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      const halfWidth = camera.position.distanceTo(target) * Math.tan(vfov / 2) * camera.aspect;
      sideways.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(centre * halfWidth * 0.6);
      target.add(sideways);
      camera.position.add(sideways);
      moved = true;
    }
    offset.copy(camera.position).sub(target);
    spherical.setFromVector3(offset);
    const tooWide = half - 0.84;
    const roomy = 0.76 - half;
    if (tooWide > 0.005) spherical.radius *= 1 + tooWide * 0.5;
    else if (roomy > 0.005 && spherical.radius > baseDist) spherical.radius = Math.max(baseDist, spherical.radius * (1 - roomy * 0.3));
    else if (!moved) return false;
    camera.position.copy(target).add(offset.setFromSpherical(spherical));
    camera.lookAt(target);
    return true;
  }

  const pops = new Map();

  renderer.setAnimationLoop((now) => {
    let changed = false;
    if (move) {
      const t = clamp01((now - move.start) / move.dur);
      const e = 1 - (1 - t) ** 3;
      applyState({
        target: move.from.target.clone().lerp(move.to.target, e),
        radius: lerp(move.from.radius, move.to.radius, e),
        theta: lerp(move.from.theta, move.to.theta, e),
        phi: lerp(move.from.phi, move.to.phi, e),
      });
      if (t >= 1) move = null;
      changed = true;
    } else if (controls) {
      changed = controls.update();
    }
    if (!move && view === 'both' && keepInFrame()) changed = true;
    pops.forEach((start, mesh) => {
      const t = clamp01((now - start) / 260);
      mesh.scale.setScalar(1 + 0.06 * Math.sin(Math.PI * t));
      if (t >= 1) {
        mesh.scale.setScalar(1);
        pops.delete(mesh);
      }
      changed = true;
    });
    if (changed || needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function toothAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(toothMeshes.filter((m) => m.parent.visible), false)[0];
    return hit ? hit.object : null;
  }
  let down = null;
  const onDown = (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 8 || !quick) return;
    const mesh = toothAt(e.clientX, e.clientY);
    if (mesh && onTap) onTap(mesh.userData.number);
  };
  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const mesh = toothAt(e.clientX, e.clientY);
    if (mesh !== hovered) {
      const prev = hovered;
      hovered = mesh;
      if (prev) styleTooth(prev);
      if (mesh) styleTooth(mesh);
      renderer.domElement.style.cursor = mesh ? 'pointer' : 'grab';
      needsRender = true;
    }
  };
  const onLeave = () => {
    if (!hovered) return;
    const prev = hovered;
    hovered = null;
    styleTooth(prev);
    needsRender = true;
  };
  if (interactive) {
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', onLeave);
    renderer.domElement.style.cursor = 'grab';
  }

  const ro = new ResizeObserver(() => fit());
  ro.observe(container);
  toothMeshes.forEach(styleTooth);

  return {
    // color: the chosen metal's colour, or nothing for Diamond Smiles gold
    setSelection(numbers, color) {
      const next = new Set(numbers);
      metalColor = color || COLORS.brandGold;
      if (interactive) {
        toothMeshes.forEach((mesh) => {
          const n = mesh.userData.number;
          if (!selected.has(n) && next.has(n)) pops.set(mesh, performance.now());
        });
      }
      selected = next;
      toothMeshes.forEach(styleTooth);
      if (view === 'focus') setView('focus');
      needsRender = true;
    },
    // 'both' | 'top' | 'bottom' | 'focus'
    setView(name) {
      if (name !== view) setView(name);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      if (interactive) {
        renderer.domElement.removeEventListener('pointerdown', onDown);
        renderer.domElement.removeEventListener('pointerup', onUp);
        renderer.domElement.removeEventListener('pointermove', onMove);
        renderer.domElement.removeEventListener('pointerleave', onLeave);
      }
      if (controls) controls.dispose();
      disposables.forEach((d) => d.dispose());
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
