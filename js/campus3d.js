// Our own stylized 3D model of the HTU campus, drawn from student photos.
// Units are metres. x points east, z points south (towards the main gate),
// so the campus lies at negative z. The gate is at (0, 0).
//
// First area (DNY's photos and videos, 12 Dec 2026): main gate, the dual main road
// with its shrub median, Asogli Complex (V Block), the ATM crossing, F. O. Kwami
// Block, the G. M. Afeti Auditorium and the field with its brick walkway.
// Distances come from the walk video (gate to the ATM is about 100 m) and the
// videos' GPS stamps; it is a draft until it is checked on campus.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const C = {
  cream: 0xf1e6c8, creamDark: 0xe2d3ad, vWall: 0xe3d7bf, vShade: 0xcfc1a5, white: 0xf7f5ef,
  rail: 0x7a4a2c, grass: 0xb9b27a, grassGreen: 0x9fae6a, brick: 0xb88b6a, asphalt: 0x4a4b4f,
  kerb: 0xf2f0ea, glass: 0x9fc3cf, glassBlock: 0xcfe3ea, roof: 0xd8d2c4, leaf: 0x557a3a, leaf2: 0x6b8d43, trunk: 0x6b5643,
  wine: 0x6d1a2a, gold: 0xf3b61f,
};

// ---------- what is in the scene (used by app.js too) ----------
// pos = label anchor / camera target, door = where walking routes end.
export const PLACES = {
  GATE: { pos: [0, 0], door: [0, -3], h: 10, view: { dist: 55, az: 20, el: 22 } },
  V: { pos: [24, -52], door: [12, -76], h: 18, view: { dist: 100, az: 250, el: 28 } },
  FOK: { pos: [-42, -34], door: [-26, -34], h: 14, view: { dist: 85, az: 110, el: 30 } },
  AUD: { pos: [-50, -88], door: [-50, -110], h: 22, view: { dist: 110, az: 200, el: 26 } },
};
// Ground footprints for the mini-map: [x0, z0, x1, z1].
export const FOOTPRINTS = {
  GATE: [-9, -1, 9, 1], V: [13, -92, 31, -18], FOK: [-58, -46, -28, -22], AUD: [-74, -106, -26, -71],
};
export const BOUNDS = { x0: -160, x1: 70, z0: -230, z1: 20 };

// Walking network. Each edge has a short name used in the step-by-step text.
const NODES = {
  gate: [0, -3], gateW: [-15, -5], gateE: [9.2, -5],
  roadV: [9.2, -76], vDoor: [12, -76], roadX: [9.2, -100], fieldX: [-11, -100], svcX: [-15, -100],
  svcK: [-15, -34], fokDoor: [-26, -34],
  court: [-22, -110], audFront: [-50, -110], walkTop: [-50, -200], svcN: [-15, -200],
};
const EDGES = [
  ['gate', 'gateE', 'the gate'], ['gateE', 'roadV', 'the pavement beside V Block'], ['roadV', 'vDoor', 'the arched V Block entrance'],
  ['roadV', 'roadX', 'the pavement beside V Block'], ['roadX', 'fieldX', 'the zebra crossing by the ATM'], ['fieldX', 'svcX', 'the gap in the fence'],
  ['gate', 'gateW', 'the gate'], ['gateW', 'svcK', 'the brick road on the left'], ['svcK', 'svcX', 'the brick road on the left'],
  ['svcK', 'fokDoor', 'the Kwami Block car park'],
  ['svcX', 'court', 'the brick road on the left'], ['court', 'audFront', 'the auditorium forecourt'],
  ['svcX', 'svcN', 'the brick road beside the field'], ['svcN', 'walkTop', 'the path at the end of the field'], ['walkTop', 'audFront', 'the brick walkway across the field'],
];
const PLACE_NODE = { GATE: 'gate', V: 'vDoor', FOK: 'fokDoor', AUD: 'audFront' };
export function route(fromId, toId) {
  const a = PLACE_NODE[fromId], b = PLACE_NODE[toId];
  if (!a || !b) return null;
  const len = (p, q) => Math.hypot(NODES[p][0] - NODES[q][0], NODES[p][1] - NODES[q][1]);
  const adj = {};
  for (const [p, q, name] of EDGES) { (adj[p] ||= []).push([q, name]); (adj[q] ||= []).push([p, name]); }
  const dist = { [a]: 0 }, prev = {}, done = new Set();
  while (true) {
    let u = null;
    for (const k in dist) if (!done.has(k) && (u === null || dist[k] < dist[u])) u = k;
    if (u === null || u === b) break;
    done.add(u);
    for (const [v, name] of adj[u] || []) {
      const d = dist[u] + len(u, v);
      if (dist[v] === undefined || d < dist[v]) { dist[v] = d; prev[v] = [u, name]; }
    }
  }
  if (dist[b] === undefined) return null;
  const nodes = [b], names = [];
  for (let k = b; k !== a; k = prev[k][0]) { nodes.unshift(prev[k][0]); names.unshift(prev[k][1]); }
  const pts = nodes.map(k => NODES[k]);
  // Merge consecutive edges with the same name into one step.
  const steps = [];
  for (let i = 0; i < names.length; i++) {
    const d = len(nodes[i], nodes[i + 1]);
    const last = steps[steps.length - 1];
    if (last && last.name === names[i]) last.d += d; else steps.push({ name: names[i], d, at: i });
  }
  return { points: pts, metres: dist[b], steps };
}

// ---------- textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const hex = n => '#' + n.toString(16).padStart(6, '0');

// One storey, one bay of an open-corridor facade: white slotted parapet, dark corridor behind.
function corridorBay(wall) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = hex(wall); g.fillRect(0, 0, w, h);
    g.fillStyle = '#5d5a55'; g.fillRect(0, 26, w, 62);           // shaded corridor
    g.fillStyle = '#3c4b55'; g.fillRect(18, 34, 34, 40); g.fillRect(76, 34, 34, 40); // classroom windows behind
    g.fillStyle = '#f6f4ee'; g.fillRect(0, 70, w, 34);             // parapet
    g.fillStyle = '#c9c4b8'; for (let x = 6; x < w; x += 16) g.fillRect(x, 78, 8, 18); // slots
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 104, w, 3);
  });
}
function windowBay(wall, glass = '#3f5561', rows = 1) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = hex(wall); g.fillRect(0, 0, w, h);
    const gh = 54 / rows;
    for (let r = 0; r < rows; r++) {
      g.fillStyle = '#d9ccb0'; g.fillRect(14, 28 + r * (gh + 6) - 3, 100, gh + 6);
      g.fillStyle = glass; g.fillRect(17, 28 + r * (gh + 6), 94, gh);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(17, 28 + r * (gh + 6), 94, 5);
      g.fillStyle = hex(wall); for (let x = 17 + 31; x < 111; x += 31) g.fillRect(x, 28 + r * (gh + 6), 3, gh);
    }
  });
}
function smallWindows(wall) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = hex(wall); g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a5157';
    for (const x of [22, 58, 94]) { g.fillRect(x, 50, 16, 22); }
    g.fillStyle = '#ddd5c4'; for (const x of [22, 58, 94]) for (let y = 53; y < 72; y += 5) g.fillRect(x, y, 16, 1.5);
  });
}
function glassBlocks() {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#e8eef0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9fc0cc';
    for (let x = 0; x < 64; x += 8) for (let y = 0; y < 64; y += 8) g.fillRect(x + 1, y + 1, 6, 6);
  });
}
function bricks() {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#a9805f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 64; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < 64; x += 16) {
      g.fillStyle = ['#b98f6c', '#c09a76', '#b08463'][(x + y) % 3 & 3] || '#b98f6c'; g.fillRect(x + 1, y + 1, 14, 6);
    }
  });
}
function grassTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b5ad78'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = Math.random(); g.fillStyle = v < .4 ? '#a7a56c' : v < .7 ? '#c3b884' : v < .85 ? '#94a062' : '#cfc293';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
}
function signTex(text, { bg = '#f7f5ef', fg = '#1d3f8f', w = 1024, h = 128, font = 800 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = h * .62; g.font = `${font} ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
    while (g.measureText(text).width > w * .92 && size > 10) { size -= 2; g.font = `${font} ${size}px "Plus Jakarta Sans", system-ui, sans-serif`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

// Box whose four sides use a facade texture repeated per bay and storey.
function facadeBox(w, h, d, { long, short, roof = C.roof, bayW = 4, storeyH = 3.4 }) {
  const mk = (tex, len) => {
    const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(1, Math.round(len / bayW)), Math.max(1, Math.round(h / storeyH)));
    return new THREE.MeshStandardMaterial({ map: t, roughness: .9 });
  };
  const top = new THREE.MeshStandardMaterial({ color: roof, roughness: 1 });
  // order: +x, -x, +y, -y, +z, -z
  const mats = [mk(short, d), mk(short, d), top, top, mk(long, w), mk(long, w)];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...extra });

// ---------- scene ----------
export function createCampus({ host, onPick, onHover }) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const sky = 0xdfe7ee;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 520, 1300);
  const camera = new THREE.PerspectiveCamera(40, W() / H(), 1, 2500);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: .08, maxPolarAngle: Math.PI * .46, minDistance: 22, maxDistance: 480, screenSpacePanning: false, zoomToCursor: true });

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8ad90, 1.7));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(90, 160, 60); sun.target.position.set(-25, 0, -100); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 20, far: 520 });
  sun.shadow.bias = -0.0004; scene.add(sun);

  const add = (m, x = 0, y = 0, z = 0, parent = scene) => { m.position.set(x, y, z); parent.add(m); return m; };
  const flat = (w, d, mat, x, z, y = 0.02, rot = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.receiveShadow = true; return add(m, x, y, z);
  };
  const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = m.receiveShadow = true; return add(m, x, y, z, parent); };

  // Ground
  flat(1400, 1400, std(0xc9c3a4, { roughness: 1 }), -40, -80, 0);
  const grassT = grassTex(); grassT.repeat.set(10, 16);
  flat(104, 96, new THREE.MeshStandardMaterial({ map: grassT, roughness: 1 }), -62, -164, .03);   // the field
  flat(20, 110, std(C.grassGreen, { roughness: 1 }), 24, -58, .03);                                // V Block lawn
  flat(90, 100, std(0xb2b07a, { roughness: 1 }), -62, -58, .025);                                   // Kwami / auditorium grounds
  // Outside the gate: public road
  flat(1400, 10, std(0x55565a, { roughness: .95 }), -40, 12, .04);
  flat(1400, .3, std(0xeeeeee), -40, 12, .05);

  // Main road: two carriageways with a median of round shrubs, white kerbs,
  // and a pavement on the V Block side.
  const L = 225, zc = -L / 2;
  flat(17, L, std(C.asphalt, { roughness: .95 }), 0, zc, .05);
  flat(2.4, L - 4, std(0xa7a873), 0, zc - 2, .07);
  for (const x of [-1.3, 1.3, -8.6, 8.6]) box(.25, .2, L - 4, std(C.kerb), x, .1, zc - 2);
  flat(2.3, 110, std(0xbdb6a6), 9.6, -57, .06);
  for (const x of [-4.6, 4.6]) for (let z = -8; z > -L; z -= 6) flat(.18, 2.5, std(0xeeeeee), x, z, .06);
  // Zebra crossing by the ATM
  for (let i = 0; i < 9; i++) flat(1.0, 3.2, std(0xffffff), -7.4 + i * 1.85, -100, .075);

  // Brick roads and walkway
  const brickMat = (rx, ry) => { const t = bricks(); t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: .95 }); };
  flat(7, 200, brickMat(2, 64), -15, -102, .06);        // brick road on the left, gate to the field
  flat(36, 12, brickMat(12, 4), -37, -112, .06);        // auditorium forecourt
  flat(12, 34, brickMat(4, 11), -22, -88, .06);         // auditorium car park (east side)
  flat(14, 26, brickMat(5, 9), -22, -34, .06);          // Kwami Block car park
  flat(6, 86, brickMat(2, 28), -50, -161, .065);        // walkway across the field
  flat(36, 5, brickMat(12, 2), -33, -201, .06);         // path at the end of the field
  for (const x of [-53.1, -46.9]) box(.25, .2, 86, std(C.kerb), x, .1, -161);
  // teal shade canopies in the Kwami car park
  for (let i = 0; i < 3; i++) {
    const cz = -26 - i * 8;
    box(5, .2, 6, std(0x3aa6a0), -21, 2.6, cz);
    for (const dx of [-2.2, 2.2]) box(.15, 2.6, .15, std(0xcfd3d6), -21 + dx, 1.3, cz);
  }

  // ---------- perimeter wall with brown railings ----------
  const wallMat = std(C.white), railMat = std(C.rail, { roughness: .7 });
  function fence(x0, z0, x1, z1, { h = 1.1, rail = 1.0, posts = true } = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.rotation.y = -ang; scene.add(g);
    box(len, h, .3, wallMat, 0, h / 2, 0, g);
    if (rail) {
      const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.08, rail, .08), railMat, Math.floor(len / .35));
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < bars.count; i++) { m4.makeTranslation(-len / 2 + i * .35 + .17, h + rail / 2, 0); bars.setMatrixAt(i, m4); }
      g.add(bars);
      box(len, .08, .1, railMat, 0, h + rail - .05, 0, g);
    }
    if (posts) for (let s = 0; s <= len; s += 4) box(.45, h + rail + .15, .45, wallMat, -len / 2 + s, (h + rail + .15) / 2, 0, g);
    return g;
  }
  fence(-160, 0, -9.2, 0); fence(9.2, 0, 70, 0);                      // front wall, either side of the gate
  fence(10.9, -6, 10.9, -73); fence(10.9, -79, 10.9, -104);           // V Block side of the road
  fence(-10.6, -6, -10.6, -97); fence(-10.6, -103, -10.6, -224);       // left side, gap at the crossing
  // Round shrubs with white kerbs along the V Block fence
  const shrubGeo = new THREE.SphereGeometry(1, 14, 10), shrubMat = std(0x4f7536);
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 40); shrubs.castShadow = true;
  { const m4 = new THREE.Matrix4(); let i = 0;
    for (let z = -9; z > -220 && i < 40; z -= 5.5) { if (Math.abs(z + 100) < 4) continue; m4.compose(new THREE.Vector3(0, .75, z), new THREE.Quaternion(), new THREE.Vector3(.9, .8, .9)); shrubs.setMatrixAt(i++, m4); }
    shrubs.count = i; scene.add(shrubs); }

  // ---------- trees ----------
  const treeSpots = [
    // field edges and beside the walkway
    [-40, -135, 5], [-40, -155, 5], [-41, -178, 4.6], [-62, -140, 5.5], [-90, -150, 6], [-108, -175, 6],
    [-25, -212, 6], [-60, -215, 5.5], [-95, -210, 6], [-110, -125, 6.5], [-88, -118, 5], [-28, -128, 5],
    // around V Block, the ATM and the bank car park
    [36, -100, 7], [30, -112, 6], [44, -84, 6.5], [40, -40, 6], [36, -10, 5], [18, -110, 6], [24, -118, 6],
    // near the gate, Kwami Block and the front
    [-24, 8.5, 0], [24, 8.5, 0], [-30, -12, 5.5], [-66, -12, 5], [-90, -30, 6], [-84, -60, 5.5], [-32, -60, 5], [-110, -8, 5],
    [-140, -100, 7], [-150, -180, 7], [60, -60, 7], [60, -160, 8], [26, -200, 7], [-130, -40, 7],
  ];
  const trunkGeo = new THREE.CylinderGeometry(.35, .5, 1, 7), crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, std(C.trunk), treeSpots.length * 1);
  const crowns = new THREE.InstancedMesh(crownGeo, std(0xffffff, { flatShading: true }), treeSpots.length * 3);
  trunks.castShadow = crowns.castShadow = true; crowns.receiveShadow = true;
  { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let t = 0, c = 0;
    const rnd = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(7);
    for (const [x, z, r0] of treeSpots) {
      const r = r0 || 4.5, th = r * .9;
      m4.compose(new THREE.Vector3(x, th / 2, z), q, new THREE.Vector3(1, th, 1)); trunks.setMatrixAt(t++, m4);
      for (let k = 0; k < 3; k++) {
        const s = r * (.7 + rnd() * .35);
        m4.compose(new THREE.Vector3(x + (rnd() - .5) * r, th + r * .55 + rnd() * r * .3, z + (rnd() - .5) * r), q, new THREE.Vector3(s, s * .7, s));
        crowns.setMatrixAt(c++, m4);
        crowns.setColorAt(c - 1, new THREE.Color(rnd() < .5 ? C.leaf : C.leaf2));
      }
    }
    trunks.count = t; crowns.count = c; scene.add(trunks, crowns); }

  // Street lights along the main road
  const poleMat = std(0xbfc3c6, { metalness: .4, roughness: .5 });
  for (let z = -15; z > -220; z -= 30) {
    box(.18, 8, .18, poleMat, 0, 4, z);
    box(3.6, .15, .35, poleMat, 0, 8, z);
  }

  // ---------- buildings ----------
  const buildings = new Map(); // id -> { group, meshes }
  function building(id) {
    const g = new THREE.Group(); g.userData.bid = id; scene.add(g);
    buildings.set(id, { group: g }); return g;
  }

  // Main gate: twin arches over the road, sign band, gatehouses, flagpoles.
  {
    const g = building('GATE');
    const white = std(C.white);
    for (const x of [-8.7, 0, 8.7]) box(1.1, 6.2, 1.4, white, x, 3.1, 0, g);
    for (const cx of [-4.25, 4.25]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(4.25, .45, 8, 32, Math.PI), white);
      arch.scale.set(1, .42, 1); arch.position.set(cx, 6.2, 0); arch.castShadow = true; g.add(arch);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(19, 1.3, .5), [white, white, white, white, new THREE.MeshStandardMaterial({ map: signTex('HO TECHNICAL UNIVERSITY') }), new THREE.MeshStandardMaterial({ map: signTex('HO TECHNICAL UNIVERSITY') })]);
    band.position.set(0, 5.6, .9); band.castShadow = true; g.add(band);
    for (const x of [-12.6, 12.6]) {
      box(5, 3.2, 5, std(C.white), x, 1.6, -3, g);
      box(5.8, .3, 5.8, std(0xd9d4c8), x, 3.35, -3, g);
    }
    for (const x of [-18, -19.5, 18]) box(.12, 10, .12, poleMat, x, 5, -3, g);
  }

  // Asogli Complex (V Block): long slab, ground + 3 floors with open corridors,
  // stair tower with stepped top and lettering, short wing with arched balconies, mast on the roof.
  {
    const g = building('V');
    const SH = 3.5, HGT = SH * 4 + .8;
    const slab = facadeBox(13, HGT, 54, { long: smallWindows(C.vWall), short: corridorBay(C.vWall), bayW: 4.5, storeyH: SH });
    // long axis runs north-south, so the corridor facades face east and west (+x/-x)
    slab.position.set(24, HGT / 2, -45); g.add(slab);
    // ground floor shaded base
    box(13.2, .8, 54.2, std(C.vShade), 24, .4, -45, g);
    // tower facing the road
    const towerTex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = hex(C.vWall); c.fillRect(0, 0, w, h); c.fillStyle = '#3e4b54'; c.fillRect(40, 30, 48, 62); c.fillStyle = hex(C.vWall); c.fillRect(62, 30, 4, 62); });
    towerTex.wrapS = towerTex.wrapT = THREE.RepeatWrapping; towerTex.repeat.set(1, 4);
    const tMat = new THREE.MeshStandardMaterial({ map: towerTex, roughness: .9 });
    box(7, HGT + 2.2, 7, tMat, 17, (HGT + 2.2) / 2, -76, g);
    box(5, 1.2, 5, std(C.vWall), 17, HGT + 2.8, -76, g);
    box(3, 1, 3, std(C.vWall), 17, HGT + 3.9, -76, g);
    const letters = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshStandardMaterial({ map: signTex('V  ASOGLI COMPLEX', { bg: hex(C.vWall), fg: '#4a4036', w: 512, h: 128 }) }));
    letters.position.set(13.48, 5.2, -76); letters.rotation.y = -Math.PI / 2; g.add(letters);
    // arched entrance at the foot of the tower
    box(.3, 2.4, 2.6, std(0x2f2c29), 13.4, 1.2, -76, g);
    // north wing with arched balconies
    const archBay = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = hex(C.vWall); c.fillRect(0, 0, w, h);
      c.fillStyle = '#4b4843'; c.beginPath(); c.moveTo(24, 96); c.lineTo(24, 52); c.arc(64, 52, 40, Math.PI, 0); c.lineTo(104, 96); c.fill();
      c.fillStyle = '#f2efe8'; c.fillRect(24, 80, 80, 16);
    });
    const wing = facadeBox(12, HGT - .4, 13, { long: archBay, short: archBay, bayW: 4.4, storeyH: SH });
    wing.position.set(24, (HGT - .4) / 2, -85); g.add(wing);
    // rooftop mast and dish
    const mast = new THREE.Group(); mast.position.set(26.5, HGT, -86); g.add(mast);
    const mastMat = std(0xd8dadc, { metalness: .5, roughness: .4 }), red = std(0xc23a33);
    for (let i = 0; i < 6; i++) box(.5, 2.2, .5, i % 2 ? red : mastMat, 0, 1.1 + i * 2.2, 0, mast);
    box(1.6, .6, .6, mastMat, 0, 10, 0, mast); box(.6, 1.2, .6, mastMat, .7, 8, .5, mast);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.4, .2, .5, 16), mastMat); dish.rotation.z = Math.PI / 2.4; dish.position.set(-2.4, 1.6, 2); mast.add(dish);
    box(.06, 7, .06, mastMat, 18.7, HGT + 5 + 3.5, -76, g); // thin antenna on the tower
  }

  // Bank and ATM pylon (Zenith / GCB sign) by the north end of V Block
  {
    const pylon = new THREE.Group(); pylon.position.set(14, 0, -98); scene.add(pylon);
    box(.4, 6, .4, std(0x9a1f22), 0, 3, 0, pylon);
    box(1.4, 1.6, .3, std(0xd9231d), 0, 5.6, 0, pylon);
    box(1.4, 1.2, .3, std(0xf0b21a), 0, 4.2, 0, pylon);
    box(10, 3.6, 8, std(0xe8e3d6), 26, 1.8, -108);
    box(10.6, .4, 8.6, std(0xbfa98c), 26, 3.8, -108);
  }

  // G. M. Afeti Auditorium: four storeys under a big gabled roof, pediment and
  // balcony over the entrance, rounded glass-block towers at the corners and on the east side.
  {
    const g = building('AUD');
    const SH = 3.7, HGT = SH * 4, X = -50, Z = -88, WID = 40, DEP = 34;
    const front = windowBay(C.cream, '#4b5a60', 1);
    const body = facadeBox(WID, HGT, DEP, { long: front, short: windowBay(C.cream, '#4b5a60', 1), bayW: 5, storeyH: SH });
    body.position.set(X, HGT / 2, Z); g.add(body);
    // gabled roof, ridge running north-south so the gable faces the field
    const shape = new THREE.Shape(); shape.moveTo(-WID / 2 - 1, 0); shape.lineTo(0, 9); shape.lineTo(WID / 2 + 1, 0); shape.lineTo(-WID / 2 - 1, 0);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: DEP + 2, bevelEnabled: false });
    const roof = new THREE.Mesh(roofGeo, [std(C.cream), std(0xd9d1bf)]);
    roof.position.set(X, HGT, Z - DEP / 2 - 1); roof.castShadow = true; g.add(roof);
    // vents in the gable
    for (const dx of [-9, 0, 9]) box(5, 1.2, .3, std(0x55524c), X + dx, HGT + 2.2, Z - DEP / 2 - 1.1, g);
    // rounded glass-block towers
    const gb = glassBlocks(); gb.wrapS = gb.wrapT = THREE.RepeatWrapping; gb.repeat.set(6, 8);
    const gbMat = new THREE.MeshStandardMaterial({ map: gb, roughness: .4, metalness: .05 });
    const tower = (x, z, r, h) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), gbMat); t.position.set(x, h / 2, z); t.castShadow = true; g.add(t);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r + .25, r + .25, .8, 28), std(C.cream)); cap.position.set(x, h + .4, z); g.add(cap);
    };
    tower(X - WID / 2 + 1, Z - DEP / 2 + 1, 3.2, HGT + 2);
    tower(X + WID / 2 - 1, Z - DEP / 2 + 1, 3.2, HGT + 2);
    tower(X + WID / 2 + 1.2, Z - 8, 3.4, HGT + 1.5);
    tower(X + WID / 2 + 1.2, Z + 9, 3.4, HGT + 1.5);
    // entrance portico with balcony and pediment
    const fz = Z - DEP / 2;
    box(14, .5, 6, std(C.cream), X, SH * 1.15, fz - 3, g);                  // balcony slab
    box(14, 1.1, .25, std(0xf7f4ec), X, SH * 1.15 + .8, fz - 5.9, g);       // balcony parapet
    for (const dx of [-6.5, -2.2, 2.2, 6.5]) box(.6, SH * 1.15, .6, std(C.cream), X + dx, SH * 1.15 / 2, fz - 5.6, g);
    const ped = new THREE.Shape(); ped.moveTo(-7.5, 0); ped.lineTo(0, 3.6); ped.lineTo(7.5, 0); ped.lineTo(-7.5, 0);
    const pedM = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 1.2, bevelEnabled: false }), std(C.cream));
    pedM.position.set(X, SH * 2.05, fz - 1.4); pedM.castShadow = true; g.add(pedM);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.6), new THREE.MeshStandardMaterial({ map: signTex('G. M. AFETI AUDITORIUM', { bg: hex(C.cream), fg: '#1d3f8f', w: 768, h: 160 }) }));
    sign.position.set(X, SH * 2.05 + 1.1, fz - 1.45); sign.rotation.y = Math.PI; g.add(sign);
    // dark entrance doors
    box(10, 3, .2, std(0x2e3438), X, 1.5, fz - .1, g);
    // HTU crest sign out front
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .15, 24), std(0xf7f5ef)); crest.rotation.x = Math.PI / 2; crest.position.set(X - 10, 1.4, fz - 9); g.add(crest);
  }

  // F. O. Kwami Block (main administration), seen from the gatehouse: cream, three storeys,
  // patterned balcony rails. Rough massing only for now.
  {
    const g = building('FOK');
    const lattice = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#efe3b8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#4c5a60'; c.fillRect(14, 16, 100, 50);
      c.fillStyle = '#f4efe2'; c.fillRect(0, 70, w, 30);
      c.strokeStyle = '#b9a77a'; c.lineWidth = 3; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 72); c.lineTo(x + 16, 98); c.moveTo(x + 16, 72); c.lineTo(x, 98); c.stroke(); }
    });
    const k = facadeBox(30, 11.4, 24, { long: lattice, short: windowBay(0xefe3b8), bayW: 4, storeyH: 3.8 });
    k.position.set(-43, 5.7, -34); g.add(k);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshStandardMaterial({ map: signTex('KWAMI BLOCK', { bg: '#efe3b8', fg: '#5a3b16', w: 512, h: 96 }) }));
    sign.position.set(-27.9, 2.4, -34); sign.rotation.y = Math.PI / 2; g.add(sign);
  }

  // ---------- labels (HTML, projected each frame) ----------
  const labelLayer = document.createElement('div'); labelLayer.className = 'scene-labels'; host.appendChild(labelLayer);
  const labels = new Map();
  function addLabel(id, text) {
    const el = document.createElement('button'); el.className = 'blabel'; el.textContent = text;
    el.addEventListener('click', e => { e.stopPropagation(); onPick?.(id); });
    labelLayer.appendChild(el);
    const p = PLACES[id]; labels.set(id, { el, v: new THREE.Vector3(p.pos[0], p.h, p.pos[1]) });
  }

  // ---------- picking & hover ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickTargets = () => [...buildings.values()].map(b => b.group);
  function hit(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(pickTargets(), true)[0];
    if (!h) return null;
    let o = h.object; while (o && !o.userData.bid) o = o.parent;
    return o?.userData.bid || null;
  }
  let hovered = null, selected = null;
  const tint = (id, on) => {
    const b = buildings.get(id); if (!b) return;
    b.group.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) { if (m.emissive) { m.emissive.setHex(on === 'sel' ? 0x3a2a00 : on ? 0x1c1c1c : 0x000000); } } });
  };
  // materials are shared between buildings in places, so give each building its own copies
  for (const b of buildings.values()) b.group.traverse(o => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); });
  const refreshTint = () => { for (const id of buildings.keys()) tint(id, id === selected ? 'sel' : id === hovered ? 'hov' : null); };

  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; stopTween(); if (e.pointerType !== 'mouse') onHover?.(null); });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const id = hit(e); if (id) onPick?.(id);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const id = hit(e);
    if (id !== hovered) { hovered = id; refreshTint(); renderer.domElement.style.cursor = id ? 'pointer' : ''; }
    onHover?.(id, e.clientX, e.clientY);
  });
  renderer.domElement.addEventListener('pointerleave', () => { hovered = null; refreshTint(); onHover?.(null); });

  // ---------- route line ----------
  let routeObj = null, walker = null, walkerCurve = null;
  function showRoute(points) {
    clearRoute();
    const v = points.map(([x, z]) => new THREE.Vector3(x, .6, z));
    const curve = new THREE.CurvePath();
    for (let i = 0; i < v.length - 1; i++) curve.add(new THREE.LineCurve3(v[i], v[i + 1]));
    const geo = new THREE.TubeGeometry(curve, Math.max(40, v.length * 30), .55, 8, false);
    routeObj = new THREE.Group();
    routeObj.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x3d8bff })));
    const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(40, v.length * 30), 1.1, 8, false), new THREE.MeshBasicMaterial({ color: 0x0b2e6b, transparent: true, opacity: .35 }));
    routeObj.add(glow);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3, 16), new THREE.MeshBasicMaterial({ color: C.gold }));
    pin.rotation.x = Math.PI; pin.position.copy(v[v.length - 1]).setY(3.4); routeObj.add(pin);
    walker = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    routeObj.add(walker); walkerCurve = curve;
    scene.add(routeObj);
    // frame the whole route
    const bb = new THREE.Box3().setFromPoints(v);
    const c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
    flyTo(c, Math.max(80, Math.max(s.x, s.z) * 1.5), 210, 50);
  }
  function clearRoute() { if (routeObj) { scene.remove(routeObj); routeObj.traverse(o => o.geometry?.dispose()); } routeObj = walker = walkerCurve = null; }

  // ---------- camera ----------
  let tween = null, orbit = false;
  const offsetFor = (dist, az, el) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(dist);
  };
  function phoneShift() { return W() <= 760 ? .2 : 0; }
  function flyTo(target, dist, az, el, ms = 1800) {
    stopTween();
    const aspectK = Math.min(1.8, Math.max(1, 1.25 / (W() / H())));
    const t1 = target.clone(), p1 = t1.clone().add(offsetFor(dist * aspectK, az, el));
    const t0 = controls.target.clone(), p0 = camera.position.clone();
    if (reduceMotion) { controls.target.copy(t1); camera.position.copy(p1); return; }
    tween = { t0, p0, t1, p1, start: performance.now(), ms };
  }
  function stopTween() { tween = null; orbit = false; }
  function overview(ms) { flyTo(new THREE.Vector3(-22, 0, -100), 260, 140, 42, ms); }
  function focus(id) {
    const p = PLACES[id]; if (!p) return;
    flyTo(new THREE.Vector3(p.pos[0], p.h * .4, p.pos[1]), p.view.dist, p.view.az, p.view.el);
    selected = id; refreshTint(); for (const [k, l] of labels) l.el.classList.toggle('sel', k === id);
    setTimeout(() => { if (selected === id && !tween) orbit = !reduceMotion; }, reduceMotion ? 0 : 1900);
  }
  function select(id) { selected = id; refreshTint(); for (const [k, l] of labels) l.el.classList.toggle('sel', k === id); }
  function setTopDown(on) {
    const t = controls.target.clone(), d = camera.position.distanceTo(t);
    flyTo(t, d, on ? 180 : 155, on ? 88 : 42, 900);
  }

  // ---------- loop ----------
  const tmp = new THREE.Vector3();
  let paused = false, raf = 0, last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(64, now - last); last = now;
    if (paused) return;
    if (tween) {
      const k = Math.min(1, (now - tween.start) / tween.ms), e = easeInOut(k);
      controls.target.lerpVectors(tween.t0, tween.t1, e); camera.position.lerpVectors(tween.p0, tween.p1, e);
      if (k >= 1) tween = null;
    } else if (orbit) {
      const t = controls.target; tmp.copy(camera.position).sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * .00006); camera.position.copy(t).add(tmp);
    }
    // keep the view on campus
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, BOUNDS.x0, BOUNDS.x1);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, BOUNDS.z0, BOUNDS.z1);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 20);
    controls.update();
    if (walker && walkerCurve) walker.position.copy(walkerCurve.getPointAt((now / 5200) % 1)).setY(1.4);
    renderer.render(scene, camera);
    const w = W(), h = H(), dist = camera.position.distanceTo(controls.target);
    for (const [id, l] of labels) {
      tmp.copy(l.v).project(camera);
      const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      l.el.style.display = vis ? '' : 'none';
      if (vis) l.el.style.transform = `translate(${(tmp.x * .5 + .5) * w}px, ${(-tmp.y * .5 + .5) * h}px) translate(-50%, -100%)`;
      l.el.style.opacity = dist > 380 && id !== selected ? .75 : 1;
    }
  }
  raf = requestAnimationFrame(frame);
  // Keep the scene centred in the space the side panel (desktop) or bottom sheet (phone) leaves free.
  const onResize = () => {
    const w = W(), h = H(); camera.aspect = w / h;
    if (w > 760) camera.setViewOffset(w, h, -212, 0, w, h); else camera.setViewOffset(w, h, 0, Math.round(h * .14), w, h);
    camera.updateProjectionMatrix(); renderer.setSize(w, h);
  };
  onResize();
  addEventListener('resize', onResize);
  renderer.domElement.addEventListener('wheel', stopTween, { passive: true });

  // start far out, then fly in
  camera.position.copy(new THREE.Vector3(-22, 0, -100).add(offsetFor(560, 110, 55)));
  controls.target.set(-22, 0, -100);

  return {
    addLabel, focus, overview, select, showRoute, clearRoute, setTopDown,
    pause(p) { paused = p; },
    stop: stopTween,
    get selected() { return selected; },
  };
}
