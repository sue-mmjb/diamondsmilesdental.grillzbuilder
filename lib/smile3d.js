// 3D smile model (browser only): a white plaster model with white teeth, closed
// together (top slightly over bottom), as in the clinic's own product photos.
// Picked teeth are polished Diamond Smiles gold, or the chosen metal once the
// customer picks one, and can carry diamonds (single, line, halo or pave).
//
// Teeth and models are generated in code (no outside 3D file). A real model
// exported from the lab can replace buildTooth()/buildBase() later, as long as
// each tooth mesh keeps its Universal tooth number in userData.number.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALL_TEETH, TOOTH_BY_NUMBER } from '@/lib/teeth';

// ---------- Sizes (millimetres), from the middle outwards ----------

const SPEC = {
  upper: [
    { w: 8.6, h: 11.2, d: 7.0 }, // central
    { w: 6.6, h: 9.8, d: 6.2 }, // lateral
    { w: 7.6, h: 10.8, d: 7.8 }, // canine
    { w: 7.0, h: 8.4, d: 8.6 }, // first premolar
    { w: 6.6, h: 7.8, d: 8.6 }, // second premolar
    { w: 10.0, h: 7.2, d: 10.0 }, // first molar
  ],
  lower: [
    { w: 5.4, h: 9.6, d: 5.8 },
    { w: 5.9, h: 10.0, d: 6.0 },
    { w: 7.0, h: 11.0, d: 7.4 },
    { w: 7.0, h: 8.2, d: 7.8 },
    { w: 7.0, h: 7.8, d: 8.2 },
    { w: 11.0, h: 7.2, d: 10.2 },
  ],
};

// Closed bite: the top front teeth sit slightly in front of and over the bottom ones.
const ARCH = {
  upper: { k: 0.03, edge: 0.4, rise: 0.0035, dir: 1, zOff: 0 }, // dir +1: crown grows upwards
  lower: { k: 0.036, edge: 0.9, rise: 0.0035, dir: -1, zOff: -2.6 },
};

const EMBED = 1.6; // how far each crown runs into the gum
const GAP = 0.3; // teeth stand apart, as on the clinic's scan
const PAPILLA = 2.8; // how far the gum dips between teeth
const GUM_COVER = 0.3; // how far the gum runs onto the crown at the tooth's middle

// One warm grey for teeth and gum, as on the clinic's own model scan (a matte
// scan on black). Picked teeth wear a metal shell.
const COLORS = {
  upperModel: '#C6C2B5',
  upperTooth: '#CBC7BA',
  lowerModel: '#C6C2B5',
  lowerTooth: '#CBC7BA',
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
  const ex = kind === 'molar' ? 0.48 : isIncisor ? 0.42 : 0.52; // lower = crisper corners
  const ey = isIncisor ? 0.3 : 0.36;
  const ez = kind === 'molar' ? 0.6 : 0.78;
  const ezFront = kind === 'molar' ? 0.6 : kind === 'premolar' ? 0.7 : 0.6; // flatter front face
  // Rounded corners at the biting edge open the V-shaped gaps between teeth.
  const corner = { central: 0.14, lateral: 0.2, canine: 0.26, premolar: 0.2, molar: 0.1 }[kind];
  const edgeThin = isIncisor ? 0.38 : kind === 'canine' ? 0.5 : kind === 'premolar' ? 0.78 : 0.9;
  const neck = kind === 'molar' ? 0.86 : 0.78;
  const hTotal = spec.h + EMBED;
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    let x = Math.sign(v.x) * Math.abs(v.x) ** ex;
    let y = Math.sign(v.y) * Math.abs(v.y) ** ey;
    let z = Math.sign(v.z) * Math.abs(v.z) ** (v.z > 0 ? ezFront : ez);
    const t = arch === 'upper' ? (1 - y) / 2 : (1 + y) / 2; // 0 at the gum, 1 at the biting edge
    x *= lerp(neck, 1, smooth(clamp01(t * 1.6)));
    x *= 1 - corner * smooth(clamp01((t - 0.7) / 0.3)) * Math.abs(x) ** 3;
    z *= lerp(1, edgeThin, clamp01(t) ** 1.6);
    if (z < 0) z *= 0.85;
    if (kind === 'canine') {
      const tip = clamp01((t - 0.6) / 0.4) * (1 - Math.abs(x));
      y += (arch === 'upper' ? -1 : 1) * 0.2 * tip;
    }
    pos.setXYZ(i, (x * spec.w) / 2, (y * hTotal) / 2, (z * spec.d) / 2);
  }
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  geo.computeVertexNormals();
  return geo;
}

// ---------- The grill: a metal shell worn over the tooth ----------

// Like a real grill (or a veneer), the metal is a shell over the natural tooth:
// a little larger all round, standing slightly proud of the front and running
// just past the biting edge, so it reads as a piece worn on the tooth rather
// than the tooth itself turning to metal. Millimetres.
const CAP = { side: 0.3, lip: 0.45, front: 0.8, forward: 0.05 };

function buildCap(spec, arch, kind) {
  const { dir } = ARCH[arch];
  const geo = buildTooth({ w: spec.w + 2 * CAP.side, h: spec.h + CAP.lip, d: spec.d + CAP.front }, arch, kind);
  // Same gum end as the tooth; the extra length shows at the biting edge.
  geo.translate(0, (-dir * CAP.lip) / 2, CAP.forward);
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
  return neck - dir * (dip + GUM_COVER);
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
    // Torn scan edge: a few millimetres of gum, then a ragged cut, as on the clinic's scan.
    const far = gum + dir * (8.6 + 1.4 * ragged(x + 40, seed) + 0.25 * noise1(x * 1.2, seed + 9));
    const ridge = rootRidge(arch, x);
    const pts = [];
    for (let i = 0; i <= WALL; i += 1) {
      const t = i / WALL;
      const y = lerp(gum, far, t);
      const bulge = 0.8 * Math.sin(Math.PI * Math.min(1, t * 0.85)); // gum meets the tooth almost flush
      const ridgeOut = 0.6 * ridge * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.5 * t);
      const lumps = 0.2 * noise2(x * 0.55, y * 0.55, seed) + 0.06 * noise2(x * 2.2, y * 2.2, seed + 4);
      pts.push([lab - 0.45 + bulge + ridgeOut + lumps, y]);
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

// ---------- Diamonds ----------

// One round brilliant-cut stone, 1 mm across, standing on +y: a flat table on
// top, a short crown, the girdle at y = 0 and a pointed pavilion below that
// sinks into the metal. Flat facets make it sparkle as the model turns.
function buildStone() {
  const profile = [
    new THREE.Vector2(0, -0.43),
    new THREE.Vector2(0.5, -0.02),
    new THREE.Vector2(0.5, 0.03),
    new THREE.Vector2(0.43, 0.1),
    new THREE.Vector2(0.29, 0.17),
    new THREE.Vector2(0, 0.17),
  ];
  return new THREE.LatheGeometry(profile, 8);
}

const PATTERNS = ['single', 'line', 'halo', 'pave'];

// Where the stones go on one tooth's front face, in millimetres: px across the
// tooth from its middle, py up from the biting edge, s = stone size.
function stoneSpots(place, pattern) {
  const W = place.w;
  const visible = place.h - GUM_COVER; // crown showing above the gum at the tooth's middle
  const a = W * 0.4; // usable half-width (the face curves away towards the sides)
  const yb = 0.7; // keep clear of the biting edge
  // Top of the usable face: the gum line, which dips between teeth.
  const top = (px) => visible - PAPILLA * (1 - Math.sin(Math.PI * clamp01(px / W + 0.5))) ** 1.6 - 0.55;
  const spots = [];

  if (pattern === 'single') {
    spots.push({ px: 0, py: visible * 0.46, s: Math.min(0.42 * W, 3.2) });
  } else if (pattern === 'line') {
    const s = 1.25;
    const n = Math.max(3, Math.floor((2 * a) / (s * 1.08)));
    const step = (2 * a - s) / (n - 1);
    for (let i = 0; i < n; i += 1) spots.push({ px: -a + s / 2 + i * step, py: visible * 0.44, s });
  } else if (pattern === 'halo') {
    // A ring of stones just inside the edge of the face: corners first, then
    // evenly spaced stones along each side (the top side follows the gum).
    const s = 0.95;
    const gap = 1.08;
    const x0 = -a + s / 2;
    const x1 = a - s / 2;
    const y0 = yb + s / 2;
    const yTop = (x) => top(x) - s / 2;
    const sides = [
      (t) => [lerp(x0, x1, t), y0],
      (t) => [x1, lerp(y0, yTop(x1), t)],
      (t) => {
        const x = lerp(x1, x0, t);
        return [x, yTop(x)];
      },
      (t) => [x0, lerp(yTop(x0), y0, t)],
    ];
    sides.forEach((side) => {
      // Measure the side, then place stones at equal distances along it.
      const N = 40;
      const pts = Array.from({ length: N + 1 }, (_, i) => side(i / N));
      const cum = [0];
      for (let i = 1; i <= N; i += 1) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const length = cum[N];
      const n = Math.max(1, Math.floor(length / gap));
      for (let j = 0; j < n; j += 1) {
        const want = (j / n) * length;
        let i = 1;
        while (i < N && cum[i] < want) i += 1;
        const f = (want - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
        spots.push({ px: lerp(pts[i - 1][0], pts[i][0], f), py: lerp(pts[i - 1][1], pts[i][1], f), s });
      }
    });
  } else if (pattern === 'pave') {
    // Honeycomb rows covering the whole face.
    const s = 0.95;
    const dx = 1.06;
    const dy = dx * 0.87;
    const wide = Math.floor((2 * a - s) / dx) + 1;
    for (let row = 0, py = yb + s / 2; py < visible; row += 1, py += dy) {
      const n = row % 2 ? wide - 1 : wide;
      for (let i = 0; i < n; i += 1) {
        const px = (i - (n - 1) / 2) * dx;
        if (py <= top(px) - s / 2) spots.push({ px, py, s });
      }
    }
  }
  return spots;
}

// ---------- Scene ----------

// Jewellery-studio reflections for the metal: a dark room with a few bright
// light panels, so polished metal shows crisp bright and dark streaks (like a
// product photo) instead of reflecting a plain bright room.
// frontFill: a broad soft light straight in front. White metals (white gold,
// silver) need it: without colour of their own, the dark room makes them look
// black, so they are lit the way jewellers photograph white metal.
function studioScene({ frontFill = 0 } = {}) {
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
  if (frontFill) {
    panel(18, 15, 0, -2, 11.5, frontFill); // tall soft light in front (teeth tilt slightly down)
  }
  return { env, dispose: () => parts.forEach((x) => x.dispose()) };
}

// Reflections for the diamonds: a bright room broken up by dark bars, so each
// facet catches either light or shadow (the crisp black-and-white sparkle of a
// cut stone), plus a few very bright spots for glints.
function gemScene() {
  const env = new THREE.Scene();
  const parts = [];
  const panel = (w, h, x, y, z, strength) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(strength) }));
    parts.push(m.geometry, m.material);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0xe8e8ea, side: THREE.BackSide }));
  parts.push(room.geometry, room.material);
  env.add(room);
  // Dark upright bars all round, but none near straight ahead: the flat top of a
  // stone facing the viewer stays bright, and the angled facets round it go dark.
  [50, 80, 115, 150, 180].forEach((deg) => {
    [-1, 1].forEach((side) => {
      const a = THREE.MathUtils.degToRad(deg) * side;
      panel(1.6, 30, Math.sin(a) * 11, 0, Math.cos(a) * 11, 0.03);
    });
  });
  panel(30, 1.6, 0, 8, 8.5, 0.02); // dark bars above and below the front
  panel(30, 1.6, 0, -8, 8.5, 0.02);
  panel(30, 2.2, 0, 10.5, 0, 0.02); // dark bar overhead
  panel(1.6, 1.6, 4, 6.5, 9, 14); // glints
  panel(1.3, 1.3, -6, 2.5, 9, 11);
  panel(1.1, 1.1, 1.5, -6, 9.5, 9);
  panel(1.3, 1.3, -2, 8, 7, 12);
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
  const whiteStudio = studioScene({ frontFill: 1.5 });
  const whiteEnvTexture = pmrem.fromScene(whiteStudio.env, 0.02).texture;
  whiteStudio.dispose();
  const gems = gemScene();
  const gemTexture = pmrem.fromScene(gems.env, 0).texture;
  gems.dispose();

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
    // The metal shell, shown when the tooth is picked (moves and pops with the tooth).
    const cap = new THREE.Mesh(
      track(buildCap(place, t.arch, t.kind)),
      track(
        new THREE.MeshPhysicalMaterial({
          metalness: 1,
          roughness: 0.14,
          clearcoat: 0.7,
          clearcoatRoughness: 0.08,
          envMap: envTexture,
          envMapIntensity: 1.25,
        }),
      ),
    );
    cap.visible = false;
    mesh.add(cap);
    mesh.userData.cap = cap;
    toothMeshes.push(mesh);
    archGroups[t.arch].add(mesh);
  });

  let selected = new Set();
  let metalColor = COLORS.brandGold;
  let metalIsWhite = false; // white gold or silver: no colour of their own
  const hsl = { h: 0, s: 0, l: 0 };
  let hovered = null;
  let focusSet = null; // teeth the close-up view looks at (default: all picked)

  // ----- Diamonds: one batch of stones per row, so a row's view hides its stones -----
  const MAX_STONES = 1200;
  const stoneGeo = track(buildStone());
  const stoneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 1,
      roughness: 0.04,
      envMap: gemTexture,
      envMapIntensity: 1.25,
      flatShading: true,
      ior: 2.4,
      iridescence: 0.35, // a little rainbow "fire" on the facets
      iridescenceIOR: 1.8,
      iridescenceThicknessRange: [180, 520],
    }),
  );
  const stoneBatches = {};
  ['upper', 'lower'].forEach((arch) => {
    const batch = track(new THREE.InstancedMesh(stoneGeo, stoneMat, MAX_STONES));
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.count = 0;
    batch.frustumCulled = false;
    archGroups[arch].add(batch);
    stoneBatches[arch] = batch;
  });
  let stonePatterns = {}; // tooth number -> pattern
  const stonePops = new Map(); // tooth number -> time its stones were added
  const placementCache = new Map();
  const probe = new THREE.Mesh(); // tooth shape at the origin, for finding its surface
  const surfaceRay = new THREE.Raycaster();
  const UP = new THREE.Vector3(0, 1, 0);
  const AWAY = new THREE.Vector3(0, 0, -1);

  // Stone positions and turns on one tooth, in its row's space (cached: teeth never move).
  function placements(mesh, pattern) {
    const key = `${mesh.userData.number}:${pattern}`;
    if (placementCache.has(key)) return placementCache.get(key);
    const t = TOOTH_BY_NUMBER[mesh.userData.number];
    const place = LAYOUT[t.arch][t.pos];
    const { dir } = ARCH[t.arch];
    const hTotal = place.h + EMBED;
    const toothQuat = mesh.quaternion.clone();
    const toothMatrix = new THREE.Matrix4().compose(mesh.position, toothQuat, new THREE.Vector3(1, 1, 1));
    probe.geometry = mesh.userData.cap.geometry; // stones sit on the metal shell
    const out = [];
    stoneSpots(place, pattern).forEach(({ px, py, s }, i) => {
      // Shoot a ray at the front of the tooth to find its surface there.
      surfaceRay.set(new THREE.Vector3(px, -dir * (hTotal / 2) + dir * py, 30), AWAY);
      const hit = surfaceRay.intersectObject(probe, false)[0];
      if (!hit) return;
      const normal = (hit.normal || hit.face.normal).clone().normalize();
      if (normal.z < 0.4) return; // too far round the side
      // Each stone sits at a slightly different tilt and turn, as when set by hand,
      // so neighbours catch the light differently and the setting sparkles.
      const seed = mesh.userData.number * 31 + i;
      const tiltAxis = new THREE.Vector3(Math.cos(hash(seed + 7) * 6.283), 0, Math.sin(hash(seed + 7) * 6.283));
      const tilt = new THREE.Quaternion().setFromAxisAngle(tiltAxis, hash(seed + 13) * 0.12);
      const spin = new THREE.Quaternion().setFromAxisAngle(UP, hash(seed) * Math.PI);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, normal).multiply(tilt).multiply(spin);
      out.push({
        p: hit.point.clone().addScaledVector(normal, 0.04 * s).applyMatrix4(toothMatrix),
        q: toothQuat.clone().multiply(q),
        s,
      });
    });
    placementCache.set(key, out);
    return out;
  }

  const stoneMatrix = new THREE.Matrix4();
  const stoneScale = new THREE.Vector3();
  // Rebuild the stone batches; stones added a moment ago grow in.
  function layStones(now = performance.now()) {
    ['upper', 'lower'].forEach((arch) => {
      const batch = stoneBatches[arch];
      let count = 0;
      toothMeshes.forEach((mesh) => {
        const n = mesh.userData.number;
        const pattern = stonePatterns[n];
        if (mesh.userData.arch !== arch || !selected.has(n) || !PATTERNS.includes(pattern)) return;
        let grow = 1;
        if (stonePops.has(n)) {
          const t = clamp01((now - stonePops.get(n)) / 380);
          grow = 1 - (1 - t) ** 3;
          if (t >= 1) stonePops.delete(n);
        }
        placements(mesh, pattern).forEach(({ p, q, s }) => {
          if (count >= MAX_STONES) return;
          stoneMatrix.compose(p, q, stoneScale.setScalar(s * Math.max(0.001, grow)));
          batch.setMatrixAt(count, stoneMatrix);
          count += 1;
        });
      });
      batch.count = count;
      batch.instanceMatrix.needsUpdate = true;
    });
    needsRender = true;
  }

  // Natural teeth stay scan grey; a picked tooth wears its metal shell.
  function styleTooth(mesh) {
    const isSel = selected.has(mesh.userData.number);
    const m = mesh.material;
    m.color.set(mesh.userData.arch === 'upper' ? COLORS.upperTooth : COLORS.lowerTooth);
    m.metalness = 0;
    m.roughness = 0.7; // matte, like the scan
    m.clearcoat = 0.1;
    m.clearcoatRoughness = 0.5;
    m.envMapIntensity = 0.06;
    const glow = mesh === hovered ? '#3a2c08' : '#000000';
    m.emissive.set(glow);

    const cap = mesh.userData.cap;
    cap.visible = isSel;
    if (isSel) {
      const c = cap.material;
      c.color.set(metalColor);
      c.envMap = metalIsWhite ? whiteEnvTexture : envTexture;
      c.roughness = metalIsWhite ? 0.17 : 0.14;
      c.emissive.set(glow);
    }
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
      const want = focusSet && [...focusSet].some((n) => selected.has(n)) ? focusSet : selected;
      const picked = toothMeshes.filter((m) => want.has(m.userData.number) && selected.has(m.userData.number));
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
          scale: picked.length === 1 ? 0.34 : Math.min(0.8, Math.max(0.4, 0.3 + span / 80)),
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
    if (stonePops.size) {
      layStones(now);
      changed = true;
    }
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
      metalIsWhite = new THREE.Color(metalColor).getHSL(hsl).s < 0.3;
      if (interactive) {
        toothMeshes.forEach((mesh) => {
          const n = mesh.userData.number;
          if (!selected.has(n) && next.has(n)) pops.set(mesh, performance.now());
        });
      }
      selected = next;
      toothMeshes.forEach(styleTooth);
      layStones();
      if (view === 'focus') setView('focus');
      needsRender = true;
    },
    // patterns: { toothNumber: 'single' | 'line' | 'halo' | 'pave' }
    setDiamonds(patterns) {
      const next = { ...(patterns || {}) };
      if (interactive) {
        Object.entries(next).forEach(([n, pattern]) => {
          if (stonePatterns[n] !== pattern) stonePops.set(Number(n), performance.now());
        });
      }
      stonePatterns = next;
      layStones();
    },
    // Teeth for the close-up view (empty: all picked teeth).
    setFocus(numbers) {
      const key = (numbers || []).join(',');
      const prev = focusSet ? [...focusSet].join(',') : '';
      if (key === prev) return;
      focusSet = numbers && numbers.length ? new Set(numbers) : null;
      if (view === 'focus') setView('focus');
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
      gemTexture.dispose();
      whiteEnvTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
