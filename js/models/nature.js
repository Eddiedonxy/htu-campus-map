// Trees, palms, shrubs, flowers and textures for ground surfaces.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';

const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(12345);

// Lumpy blob for canopies and shrubs.
function blob(r, detail = 2, lump = .22) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  const seed = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 1.7 + seed) * Math.cos(v.y * 2.1 + seed * .7) * Math.sin(v.z * 1.9 + seed * 1.3);
    // deterministic per-position jitter, so shared corners move together (no cracks)
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 43758.5453, j = h - Math.floor(h);
    v.multiplyScalar(1 + n * lump + (j - .5) * lump * .5);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const clean = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };

function leafTexture(base = [78, 122, 52]) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const l = (rnd() - .5) * 60, a = rnd() * Math.PI;
    g.fillStyle = `rgb(${base[0] + l},${base[1] + l * 1.2},${base[2] + l * .6})`;
    g.save(); g.translate(rnd() * 256, rnd() * 256); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// A broad shade tree (the big ones all over campus): trunk, a few limbs and a wide canopy.
function treeGeometries() {
  const wood = [], leaves = [];
  const trunk = new THREE.CylinderGeometry(.28, .45, 4.2, 8); trunk.translate(0, 2.1, 0); wood.push(clean(trunk));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + .4, limb = new THREE.CylinderGeometry(.12, .22, 2.8, 6);
    limb.translate(0, 1.4, 0); limb.rotateZ(.75); limb.rotateY(a); limb.translate(0, 3.6, 0); wood.push(clean(limb));
  }
  const spots = [[0, 6.2, 0, 2.9], [2.2, 5.6, .6, 2.2], [-2.1, 5.7, -.4, 2.3], [.4, 5.5, 2.2, 2.1], [-.5, 5.6, -2.2, 2.2], [1.4, 6.9, -1.2, 1.9], [-1.3, 7, 1.1, 1.8]];
  for (const [x, y, z, r] of spots) { const b = blob(r, 2, .2); b.scale(1, .72, 1); b.translate(x, y, z); leaves.push(clean(b)); }
  return { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves) };
}

// Fan palm / coconut palm: curved ringed trunk and drooping fronds.
function palmGeometries(h = 6) {
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(Math.sin(t * 1.4) * .5, t * h, 0)); }
  const trunk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .2, 7, false);
  const fronds = [];
  const top = pts[pts.length - 1];
  for (let i = 0; i < 13; i++) {
    const g = new THREE.PlaneGeometry(.9, 3.2, 1, 8); g.translate(0, 1.6, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), t = y / 3.2; p.setZ(k, -t * t * 1.9); p.setX(k, p.getX(k) * (1 - t * .7)); }
    g.computeVertexNormals();
    g.rotateX(-Math.PI / 2 + .55 + (i % 2) * .25); g.rotateY((i / 13) * Math.PI * 2 + rnd() * .3);
    g.translate(top.x, top.y, top.z);
    fronds.push(clean(g));
  }
  return { trunk: clean(trunk), fronds: mergeGeometries(fronds) };
}

function frondTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = '#4c7a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 256); g.lineTo(32, 0); g.stroke();
  for (let y = 250; y > 6; y -= 7) {
    const w = 30 * Math.sin((y / 256) * Math.PI) + 4;
    g.strokeStyle = y % 14 ? '#5d9134' : '#6fa23d'; g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(32, y); g.lineTo(32 - w, y - 12); g.moveTo(32, y); g.lineTo(32 + w, y - 12); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function barkTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#8a7a63'; g.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 8) { g.fillStyle = '#6f604c'; g.fillRect(0, y, 64, 2.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 6); return t;
}

function instanced(geo, mat, items, scene, { shadow = true, colors } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  items.forEach((it, i) => {
    e.set(0, it.rot ?? rnd() * Math.PI * 2, 0); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(it.x, it.y || 0, it.z), q, new THREE.Vector3(it.s, it.sy ?? it.s, it.s));
    m.setMatrixAt(i, m4);
    if (colors) m.setColorAt(i, new THREE.Color(colors[i % colors.length]).offsetHSL((rnd() - .5) * .03, 0, (rnd() - .5) * .08));
  });
  m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m;
}

export function addNature(scene, { trees = [], palms = [], shrubs = [], flowers = [] }) {
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: .9, color: 0xffffff });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6a5845, roughness: 1 });
  const tg = treeGeometries();
  const treeItems = trees.map(([x, z, s = 1]) => ({ x, z, s: s * (.85 + rnd() * .3) }));
  instanced(tg.wood, barkMat, treeItems, scene);
  instanced(tg.leaves, leafMat, treeItems, scene, { colors: [0xffffff, 0xe2f0c8, 0xd6e6b8, 0xf2ffe0] });

  if (palms.length) {
    const pg = palmGeometries();
    const palmItems = palms.map(([x, z, s = 1]) => ({ x, z, s: s * (.8 + rnd() * .35) }));
    instanced(pg.trunk, new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 1 }), palmItems, scene);
    instanced(pg.fronds, new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: .4, transparent: false, side: THREE.DoubleSide, roughness: .8 }), palmItems, scene);
  }

  if (shrubs.length) {
    const sg = clean(blob(1, 2, .18)); sg.scale(1, .78, 1); sg.translate(0, .62, 0);
    const shrubMat = new THREE.MeshStandardMaterial({ map: leafTexture([66, 110, 44]), roughness: .95 });
    instanced(sg, shrubMat, shrubs.map(([x, z, s = 1]) => ({ x, z, s: s * (.85 + rnd() * .3) })), scene, { colors: [0xffffff, 0xe8f4d8, 0xd9ecc4] });
  }
  if (flowers.length) {
    const fg = clean(blob(.45, 1, .3)); fg.scale(1, .7, 1); fg.translate(0, .35, 0);
    const items = [], cols = [];
    for (const [x, z] of flowers) for (let i = 0; i < 7; i++) {
      items.push({ x: x + (rnd() - .5) * 1.4, z: z + (rnd() - .5) * 1.4, s: .55 + rnd() * .4 });
    }
    instanced(fg, new THREE.MeshStandardMaterial({ map: leafTexture([60, 104, 40]), roughness: .9 }), items, scene, { shadow: false });
    const bloom = new THREE.SphereGeometry(.09, 6, 4);
    const dots = [];
    for (const it of items) for (let k = 0; k < 6; k++) dots.push({ x: it.x + (rnd() - .5) * .7 * it.s, y: .45 * it.s + rnd() * .25, z: it.z + (rnd() - .5) * .7 * it.s, s: 1 });
    instanced(bloom, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), dots, scene, { shadow: false, colors: [0xe8452c, 0xf07a1e, 0xd9233a, 0xf5b324] });
  }
}

// ---------- ground textures ----------
export function noiseTexture(base, vary = 18, size = 256, specks = 6000, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, size, size);
  for (let i = 0; i < specks; i++) {
    const l = (rnd() - .5) * vary * 2; g.fillStyle = `rgba(${base[0] + l | 0},${base[1] + l | 0},${base[2] + l | 0},.8)`;
    g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
export function grassTexture(base = [104, 150, 60], repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { // soft patches
    const x = rnd() * 512, y = rnd() * 512, r = 30 + rnd() * 90, l = (rnd() - .5) * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${base[0] + l + 10},${base[1] + l},${base[2] + l - 6},.22)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 14000; i++) { const l = (rnd() - .5) * 46; g.fillStyle = `rgb(${base[0] + l * .8 | 0},${base[1] + l | 0},${base[2] + l * .5 | 0})`; g.fillRect(rnd() * 512, rnd() * 512, 1, 2 + rnd() * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
export function paverTexture(repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#8f6f58'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < 256; x += 32) {
    const l = (rnd() - .5) * 26; g.fillStyle = `rgb(${178 + l | 0},${138 + l | 0},${108 + l | 0})`; g.fillRect(x + 1.2, y + 1.2, 29.6, 13.6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
export function asphaltTexture(repeat = [1, 1]) { return noiseTexture([72, 73, 77], 14, 256, 9000, repeat); }
export function cloudTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 90 + rnd() * 330, y = 120 + (rnd() - .5) * 70 - Math.sin((x - 90) / 330 * Math.PI) * 40, r = 34 + rnd() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
