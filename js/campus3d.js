// Our own 3D model of the HTU campus, built only from what DNY's photos and
// videos show. Units are metres. x points east-ish (V Block side), z points
// out through the main gate, so the campus lies at negative z. The gate's
// right-hand arch (over the road) is at x = 0, z = 0.
//
// First area (12 Dec 2026): the main gate, the road in past V Block to the ATM
// crossing, Asogli Complex (V Block), the G. M. Afeti Auditorium just inside the
// gate on the left, and the field with its brick walkway behind it.
// Distances come from the walk video (gate to the ATM is about 90 m).
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/jsm/environments/RoomEnvironment.js';
import { buildVBlock } from './models/vblock.js';
import { buildAuditorium, buildGate, buildFence, buildFlagpoles } from './models/buildings.js';
import { addNature, grassTexture, paverTexture, asphaltTexture, noiseTexture, cloudTexture } from './models/nature.js';
import { Builder, weather } from './models/kit.js';
import { createSatelliteGround } from './satellite.js';
import { addSurroundings } from './surroundings.js';
import { createCutaway } from './cutaway.js';
import { EffectComposer } from '../vendor/three/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/three/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from '../vendor/three/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/three/jsm/postprocessing/ShaderPass.js';

// Final look: gentle filmic contrast, warm highlights, cool shadows and a soft vignette.
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 resolution; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 px = 1.0 / resolution;
      vec3 blur = (texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb) * 0.25;
      c = clamp(c + (c - blur) * 0.45, 0.0, 1.0);                  // crisp edges
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.06);                                  // a touch more colour
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);                  // soft S-curve
      c += vec3(0.018, 0.008, -0.012) * smoothstep(0.45, 1.0, l);  // warm highlights
      c += vec3(-0.008, 0.0, 0.014) * (1.0 - smoothstep(0.0, 0.4, l)); // cool shadows
      vec2 d = vUv - 0.5; c *= 1.0 - 0.12 * smoothstep(0.4, 1.0, length(d * vec2(1.25, 1.0)));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const C = { wine: 0x6d1a2a, gold: 0xf3b61f };

// ---------- what is in the scene (used by app.js too) ----------
// pos = label anchor / camera target, door = where walking routes end.
export const PLACES = {
  GATE: { pos: [-4.35, 0], door: [0, -3], h: 10, view: { dist: 50, az: 20, el: 14 } },
  V: { pos: [36, -38], door: [15.6, -44], h: 18, view: { dist: 78, az: 262, el: 12 } },
  AUD: { pos: [-49, -35], door: [-48, -67], h: 24, view: { dist: 92, az: 120, el: 16 } },
};
// Ground footprints for the mini-map: [x0, z0, x1, z1].
export const FOOTPRINTS = {
  GATE: [-13.5, -1, 5, 1], V: [17.4, -59.8, 53.8, -17.1], AUD: [-63, -64, -33, -14],
};
export const BOUNDS = { x0: -150, x1: 70, z0: -180, z1: 60 };

// Walking network, only along surfaces seen in the footage.
const NODES = {
  gate: [0, -3], gateV: [5.8, -6.5], gateW: [-10.5, -4], brickG: [-16, -8], roadV: [5.8, -44], vDoor: [15.6, -44], roadX: [5.8, -60], roadXW: [-11.5, -60],
  fieldX: [-12.6, -60], brickX: [-16, -60], brickA: [-16, -67], audFront: [-48, -67],
};
const EDGES = [
  ['gate', 'gateV', 'the gap in the fence by the gate'], ['gateV', 'roadV', 'the brick walkway beside V Block'], ['roadV', 'vDoor', 'the arched V Block entrance'],
  ['roadV', 'roadX', 'the brick walkway beside V Block'], ['roadX', 'roadXW', 'the zebra crossing by the ATM'], ['roadXW', 'fieldX', 'the gap in the fence'], ['fieldX', 'brickX', 'the gap in the fence'],
  ['gate', 'gateW', 'the gate'], ['gateW', 'brickG', 'the gate'], ['brickG', 'brickA', 'the brick road beside the auditorium'], ['brickA', 'brickX', 'the brick road beside the auditorium'],
  ['brickA', 'audFront', 'the auditorium forecourt'],
];
const PLACE_NODE = { GATE: 'gate', V: 'vDoor', AUD: 'audFront' };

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

function makeMaterials(env) {
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o });
  const wallTex = noiseTexture([218, 198, 162], 7, 256, 5000, [6, 6]);
  const audTex = noiseTexture([246, 232, 196], 6, 256, 5000, [6, 6]);
  return {
    // V Block: warm tan with lighter trim, as in DNY's reference render
    wall: weather(S(0xffffff, { map: wallTex, roughness: .88 }), { storey: 3.4, streak: .26, ground: .22, blotch: .11, top: 15.2, topStain: .4 }),
    trim: weather(S(0xf1e6cc, { roughness: .8 }), { storey: 3.4, streak: .1, ground: .1, blotch: .04 }),
    trimDark: S(0xa89473, { roughness: .9 }),
    shade: weather(S(0xffffff, { map: noiseTexture([200, 178, 136], 6, 256, 4000, [6, 6]), roughness: .9 }), { storey: 3.4, streak: .12, ground: .15, blotch: .05 }),
    parapet: weather(S(0xf2ece0, { roughness: .78 }), { storey: 3.4, streak: .14, ground: .05, blotch: .05 }),
    winFrame: S(0x2c2824, { roughness: .45, metalness: .3 }),
    vglass: new THREE.MeshPhysicalMaterial({ color: 0x4a5866, roughness: .08, metalness: .25, envMapIntensity: 2.4, clearcoat: 1 }),
    grille: S(0xf4f4f0, { roughness: .4, metalness: .2 }),
    doorPanel: S(0x6a442a, { roughness: .55 }),
    pipe: S(0xd9d4c8, { roughness: .5 }),
    stain: S(0x6f6656, { roughness: 1, transparent: true, opacity: .35, depthWrite: false }),
    paving: S(0xb9b2a5, { roughness: .95 }),
    mastRed: S(0xc9372c, { roughness: .5, metalness: .4 }),
    lampHead: S(0x30343a, { roughness: .4, metalness: .5, emissive: 0x000000 }),
    soil: S(0x6d6a3a, { roughness: 1 }),
    roof: S(0xa9a397, { roughness: .9 }),
    // green corrugated metal (auditorium, IMG_3840/3843): ridges run down the slope
    audRoof: S(0xffffff, { map: (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 32; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#7e9283'); gr.addColorStop(.5, '#a3b3a2'); gr.addColorStop(1, '#7e9283');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 5); return t; })(), roughness: .55, metalness: .35 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1b3f7c, roughness: .06, metalness: .35, envMapIntensity: 1.8, clearcoat: .8 }),
    frame: S(0xf5f5f2, { roughness: .45 }),
    sill: S(0xefe2c2),
    dark: S(0x2a2724, { roughness: 1 }),
    door: S(0x5b3a24, { roughness: .6 }),
    metal: S(0xc7cbd0, { metalness: .8, roughness: .35 }),
    mast: S(0xdfe2e6, { metalness: .6, roughness: .4 }),
    antenna: S(0xf4f4f4, { roughness: .5 }),
    // auditorium: lighter cream
    audWall: weather(S(0xffffff, { map: audTex, roughness: .85 }), { storey: 3.7, streak: .22, ground: .18, blotch: .08, top: 16.5, topStain: .55 }),
    audTrim: weather(S(0xfaf2dc, { roughness: .8 }), { storey: 3.7, streak: .14, ground: .1, blotch: .05, top: 16.6, topStain: .45 }),
    duct: S(0x3a3a3c, { roughness: .6, metalness: .3 }),
    acBox: S(0x8e8f8c, { roughness: .5, metalness: .4 }),
    audTrimDark: S(0xc9b88f),
    // gate, fences
    gateWhite: S(0xf6f5f0, { roughness: .7 }),
    blue: S(0x1d3f9a, { roughness: .5, metalness: .3 }),
    doorYellow: S(0xd9b24a, { roughness: .6 }),
    doorYellowDark: S(0xc49a35, { roughness: .6 }),
    gateTrim: S(0xc9ccd2, { roughness: .6 }),
    fenceWall: S(0xf2e8cf, { roughness: .9 }),
    fenceCap: S(0xfaf5e8, { roughness: .8 }),
    rail: S(0x7b4a2a, { roughness: .55 }),
  };
}

// ---------- scene ----------
export function createCampus({ host, onPick, onHover }) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const phone = () => W() <= 760;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone() ? 1.75 : 2));
  renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, W() / H(), .5, 4000);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: .08, maxPolarAngle: Math.PI * .485, minDistance: 12, maxDistance: 420, screenSpacePanning: false, zoomToCursor: true });

  // Sky: a bright tropical gradient dome (not tone-mapped) and neutral image-based light
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(47), THREE.MathUtils.degToRad(-72));
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { top: { value: new THREE.Color(0x1f6fd6) }, mid: { value: new THREE.Color(0x5aa3ec) }, bottom: { value: new THREE.Color(0xd6e8f6) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP; void main(){ float h = max(vP.y, 0.0); vec3 c = mix(bottom, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h)); gl_FragColor = vec4(c, 1.0); }',
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), skyMat); scene.add(skyDome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45;
  scene.fog = new THREE.Fog(0xd6e8f6, 500, 1800);

  const sun = new THREE.DirectionalLight(0xfff2dc, 3.1);
  sun.position.copy(sunDir).multiplyScalar(300).add(new THREE.Vector3(-20, 0, -60));
  sun.target.position.set(-20, 0, -60); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(phone() ? 2048 : 4096, phone() ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 50, far: 700 });
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = .04; sun.shadow.radius = 3; scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xc4dcf7, 0x8f7c5a, .8));

  // a few soft clouds
  const ct = cloudTexture();
  for (const [a, el, s] of [[-40, 14, 1], [20, 10, .8], [75, 16, 1.1], [140, 12, .9], [200, 18, 1], [260, 11, .8], [310, 15, 1.2]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, fog: false, depthWrite: false, opacity: .95, transparent: true, toneMapped: false }));
    const r = 1500, A = THREE.MathUtils.degToRad(a), E = THREE.MathUtils.degToRad(el);
    sp.position.set(Math.sin(A) * Math.cos(E) * r, Math.sin(E) * r, Math.cos(A) * Math.cos(E) * r - 60);
    sp.scale.set(520 * s, 240 * s, 1); scene.add(sp);
  }

  const M = makeMaterials();
  const add = (m, x = 0, y = 0, z = 0, parent = scene) => { m.position.set(x, y, z); parent.add(m); return m; };
  const flat = (w, d, mat, x, z, y = 0.02) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return add(m, x, y, z);
  };
  const tex = (t, w, d, k) => { t.repeat.set(w / k, d / k); return t; };

  // ---------- ground ----------
  const baseGround = flat(1600, 1600, new THREE.MeshStandardMaterial({ map: noiseTexture([122, 146, 80], 14, 256, 9000, [160, 160]), roughness: 1 }), -40, -60, -.3);
  const field = flat(100, 92, new THREE.MeshStandardMaterial({ map: grassTexture([124, 154, 74], [5, 4.5]), roughness: 1 }), -60, -124, .03);   // the field
  flat(10, 42, new THREE.MeshStandardMaterial({ map: grassTexture([96, 150, 58], [2, 6]), roughness: 1 }), 12.3, -38.5, .03);       // V Block lawn
  // real satellite imagery under everything we haven't modelled from the photos; the drawn
  // ground stays underneath as a fallback when the imagery can't load (offline, blocked)
  if (!new URLSearchParams(location.search).has('nosat')) {
    const credit = document.createElement('div'); credit.className = 'sat-credit'; host.appendChild(credit);
    const sat = createSatelliteGround(scene, {
      anisotropy: renderer.capabilities.getMaxAnisotropy(),
      onCredit: t => credit.textContent = t + ' · Buildings © OpenStreetMap, Google, Microsoft (Overture, ODbL)',
      onReady: share => { if (share > .5) { baseGround.visible = false; field.visible = false; } },
    });
    addSurroundings(scene, { roofMaterial: sat.material, uvAt: sat.uvAt });
  } else addSurroundings(scene);

  // ---------- the road (IMG_3842/3844, seen from V Block's top corridor) ----------
  // Two lanes, one through each arch of the gate, split by a narrow kerbed median with round
  // shrubs and lamp posts that lines up with the gate's middle pillars. The railing walls stand
  // right at the road edge on both sides.
  const L = 150, R0 = -12.4, R1 = 3.75, MD0 = -5.25, MD1 = -3.75;
  const asph = new THREE.MeshStandardMaterial({ map: tex(asphaltTexture(), R1 - R0, L + 45, 6), roughness: .92 });
  flat(R1 - R0, L + 45, asph, (R0 + R1) / 2, -L / 2 + 22, .05);
  const line = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: .6 });
  flat(.16, L + 45, line, R1 - .35, -L / 2 + 22, .06); flat(.16, L + 45, line, R0 + .35, -L / 2 + 22, .06);
  const K = new Builder();
  for (let z = 40; z > -L; z -= 1) {
    if ((z < -57 && z > -63) || (z < 3 && z > -2)) continue;   // gaps at the crossing and the middle pillars
    for (const x of [MD0 + .1, MD1 - .1]) K.box(z % 2 ? M.fenceCap : M.dark, .2, .22, 1, x, .11, z - .5);
    K.box(M.soil || M.dark, MD1 - MD0 - .4, .18, 1, (MD0 + MD1) / 2, .09, z - .5);
  }
  for (let z = -6; z > -L; z -= 1) K.box(M.fenceCap, .2, .16, 1, R1 + .1, .08, z - .5);
  scene.add(K.build());
  // zebra crossing at the ATM, across both lanes
  const zebra = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: .6 });
  for (let x = R0 + .5; x < R1 - .3; x += .85) flat(.55, 3, zebra, x, -60, .07);
  // lamp posts on the median, arms over both lanes
  const P = new Builder();
  for (let z = -14; z > -L; z -= 30) {
    const x = (MD0 + MD1) / 2; P.cyl(M.metal, .08, .13, 9, x, 4.5, z, 8);
    for (const s of [-1, 1]) { P.box(M.metal, 1.4, .1, .18, x + s * .7, 9, z); P.box(M.lampHead || M.frame, .6, .12, .3, x + s * 1.35, 8.92, z); }
  }
  scene.add(P.build());
  // the median carries on outside the gate
  flat(1.1, 22, new THREE.MeshStandardMaterial({ map: grassTexture([110, 150, 64], [1, 4]), roughness: 1 }), (MD0 + MD1) / 2, 16, .2);

  // ---------- brick paving (seen: brick road beside the auditorium, car park, forecourt, walkways) ----------
  const pav = (w, d, x, z, y = .06) => flat(w, d, new THREE.MeshStandardMaterial({ map: tex(paverTexture(), w, d, 4), roughness: .9 }), x, z, y);
  pav(6.3, 90, -16.05, -51);                       // brick road between the railing and the auditorium lawn
  pav(41, 15, -39.6, -9.5);                        // car park between the gate wall and the auditorium (IMG_3841/3842)
  pav(30, 10, -48, -69);                           // forecourt at the auditorium front
  pav(6, 86, -48, -118, .065);                     // walkway across the field
  pav(3, 58, 5.8, -35);                            // brick walkway inside the V Block railing (IMG_3829)
  pav(52, 24, 33, -72.4, .07);                     // brick car park at V Block's far end (IMG_3858/3859)
  {
    // cars parked nose-in along V Block's end face, and one in the lane (IMG_3858/3859)
    const C = new Builder(), paint = [0x1c1d20, 0xb9bcc0, 0x3a3d42, 0x1f2124, 0x6e1b1f, 0x9aa3ad].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .35, metalness: .5 }));
    const glass = new THREE.MeshStandardMaterial({ color: 0x23303a, roughness: .1, metalness: .6 }), tyre = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .9 });
    const car = (x, z, rot, m, L = 4.5) => {
      C.push(x, 0, z, rot);
      C.box(m, 1.75, .62, L, 0, .62, 0); C.box(m, 1.6, .5, L * .5, 0, 1.18, -.15); C.box(glass, 1.62, .4, L * .46, 0, 1.18, -.15);
      for (const [wx, wz] of [[-.8, L * .32], [.8, L * .32], [-.8, -L * .32], [.8, -L * .32]]) C.box(tyre, .24, .62, .62, wx, .31, wz);
      C.pop();
    };
    [[23, -63], [26.2, -63.2], [29.4, -63], [32.6, -63.1], [35.8, -63]].forEach(([x, z], i) => car(x, z, 0, paint[i]));
    car(40.5, -66, 0, paint[5], 3.6);
    scene.add(C.build());
  }
  const lines = new Builder();
  for (let x = -57; x < -21; x += 2.7) { lines.box(M.fenceCap, .1, .02, 4.6, x, .075, -4.6); lines.box(M.fenceCap, .1, .02, 4.6, x, .075, -14.4); }
  for (let z = -10; z > -84; z -= 4) lines.box(M.fenceCap, .1, .02, 1.6, -16.05, .075, z);  // dashed centre line on the brick road
  scene.add(lines.build());
  const WK = new Builder();
  for (const x of [-51.1, -44.9]) for (let z = -76; z > -160; z -= 1) WK.box(M.fenceCap, .25, .2, .98, x, .1, z - .5);
  scene.add(WK.build());

  // ---------- boundary walls with brown railings ----------
  const F = new Builder();
  buildFence(F, M, 4.1, -8, 4.1, -42); buildFence(F, M, 4.1, -46, 4.1, -58);    // V Block side, at the road edge (gap at the entrance)
  buildFence(F, M, -12.7, -8, -12.7, -58); buildFence(F, M, -12.7, -62, -12.7, -146); // auditorium side, gap at the crossing
  buildFence(F, M, 11, 0, 40, 0); buildFence(F, M, -19.5, 0, -60, 0);                // front wall either side of the gate
  buildFlagpoles(F, M, -21.5, [-40, -42, -44]);                                      // flagpoles on the auditorium lawn (IMG_3840/3843)
  scene.add(F.build());

  // ---------- buildings ----------
  const buildings = new Map();
  // fine architectural line work along the main edges of each modelled building
  const lineMat = new THREE.LineBasicMaterial({ color: 0x4a3a2c, transparent: true, opacity: .2, depthWrite: false });
  function outline(obj) {
    const meshes = []; obj.traverse(o => { if (o.isMesh && !o.material.transparent && o.geometry.attributes.position.count < 400000) meshes.push(o); });
    for (const m of meshes) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 32), lineMat); e.raycast = () => {}; m.add(e); }
  }
  function building(id, obj) { obj.userData.bid = id; outline(obj); scene.add(obj); buildings.set(id, { group: obj }); return obj; }

  const gate = buildGate(M); gate.position.set(-4.35, 0, 0); building('GATE', gate);
  const v = buildVBlock(M); v.position.set(17.4, 0, -13.8); v.rotation.y = -Math.PI / 2; building('V', v);   // front face and ends on the OpenStreetMap outline of V Block
  const aud = buildAuditorium({ ...M, frame: M.frame }); aud.position.set(-51.4, 0, -57); aud.rotation.y = Math.PI;
  aud.scale.set(.77, 1, .82); building('AUD', aud);   // footprint fitted to the OpenStreetMap outline of the hall (27 x 43 m)

  // ATM pylon (Zenith / GCB) by the north end of V Block, as in the photos
  {
    const A = new Builder();
    A.box(new THREE.MeshStandardMaterial({ color: 0x8c1d22, roughness: .5 }), .35, 6, .35, 8.6, 3, -60);
    A.box(new THREE.MeshStandardMaterial({ color: 0xd8231d, roughness: .5 }), 1.4, 1.5, .25, 8.6, 5.7, -60);
    A.box(new THREE.MeshStandardMaterial({ color: 0xf0b21a, roughness: .5 }), 1.2, 2.2, .25, 10, 4.2, -60.3);
    A.box(M.metal, .15, 5.4, .15, 10, 2.7, -60.3);
    scene.add(A.build());
  }

  // ---------- trees, palms, shrubs and flowers (where the photos show them) ----------
  const shrubs = [];
  for (let z = 30; z > -L; z -= 6) if (Math.abs(z + 60) > 4 && Math.abs(z) > 4) shrubs.push([-4.5, z, .75]);   // median shrubs
  for (let z = -10; z > -56; z -= 6) if (Math.abs(z + 44) > 4) shrubs.push([8.6, z, .75]);
  for (const x of [-31, -37, -59, -65]) shrubs.push([x, -67, .8]);
  for (let z = -14; z > -58; z -= 5) shrubs.push([-23, z, .7]);   // shrubs along the auditorium's road side
  addNature(scene, {
    trees: [[8, -84, 1.2], [60, -66, 1.1], [30, -10, 1.1], [64, -40, 1], [-84, -30, 1.2], [-86, -62, 1.1], [-25, -125, 1.2], [-60, -150, 1.3], [-95, -110, 1.3], [-20, -150, 1.1], [-85, -150, 1.2], [-105, -75, 1.2], [64, -75, 1.1], [-35, 12, 1], [-60, 15, 1.1], [30, 15, 1.1]],
    palms: [[-34, -67, 1], [-63, -67, .9], [9, -18, .7], [9, -38, .75], [-16, -20, .85]],
    shrubs,
    flowers: [[8.4, -24], [8.4, -50], [-34, -66], [-62, -66]],
  });

  // ---------- ambient occlusion (desktop only, phones render directly) ----------
  let composer = null, aoPass = null, gradePass = null;
  if (!phone() && !new URLSearchParams(location.search).has('noao')) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    aoPass = new GTAOPass(scene, camera, W(), H());
    aoPass.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 2, scale: 1.1, samples: 16 });
    aoPass.blendIntensity = .85;
    // keep sprites (clouds) and transparent overlays (lettering, stains) out of the AO depth/normal pass
    aoPass._overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse(o => {
        if ((o.isPoints || o.isLine || o.isSprite || (o.isMesh && o.material && o.material.transparent)) && o.visible) { o.visible = false; cache.push(o); }
      });
    };
    composer.addPass(aoPass);
    composer.addPass(new OutputPass());
    gradePass = new ShaderPass(GradeShader); composer.addPass(gradePass);
  }
  const render = () => composer ? composer.render() : renderer.render(scene, camera);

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
  let hovered = null, selected = null, cut = null;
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
    if (cut) { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const room = cut.pick(ray); if (room) { cut.select(room); cut.onPick?.(room); return; } }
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
  function overview(ms) { flyTo(new THREE.Vector3(-14, 0, -50), 175, 140, 30, ms); }
  function focus(id) {
    const p = PLACES[id]; if (!p) return;
    flyTo(new THREE.Vector3(p.pos[0], p.h * .4, p.pos[1]), p.view.dist, p.view.az, p.view.el);
    selected = id; refreshTint(); for (const [k, l] of labels) l.el.classList.toggle('sel', k === id);
    setTimeout(() => { if (selected === id && !tween && !cut) orbit = !reduceMotion; }, reduceMotion ? 0 : 1900);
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
    render();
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
    camera.updateProjectionMatrix(); renderer.setSize(w, h); composer?.setSize(w, h); gradePass?.uniforms.resolution.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  };
  onResize();
  addEventListener('resize', onResize);
  renderer.domElement.addEventListener('wheel', stopTween, { passive: true });

  // start far out, then fly in
  camera.position.copy(new THREE.Vector3(-14, 0, -50).add(offsetFor(480, 110, 50)));
  controls.target.set(-14, 0, -50);

  return {
    addLabel, focus, overview,
    look(x, y, z, d, az, el) { flyTo(new THREE.Vector3(x, y, z), d, az, el, 0); }, select, showRoute, clearRoute, setTopDown,
    pause(p) { paused = p; },
    stop: stopTween,
    // Test/showcase hook: put the camera at an exact eye point, no UI offset.
    shot(eye, at, fov = 38) {
      stopTween(); camera.clearViewOffset(); camera.fov = fov; camera.updateProjectionMatrix();
      camera.position.set(...eye); controls.target.set(...at); camera.lookAt(...at);
    },
    get selected() { return selected; },
    // classes shown inside the real building (only blocks whose layout we know)
    canCut: id => id === 'V',
    cutaway(id, { building, floorName, onPick: pick }) {
      cut?.dispose(); orbit = false;
      cut = createCutaway({ scene, camera, host, building, model: buildings.get(id).group, flyTo, floorName, onPick: pick });
      cut.onPick = pick; const c = cut, d = c.dispose;
      labelLayer.style.display = 'none';
      c.dispose = () => { d(); if (cut === c) { cut = null; labelLayer.style.display = ''; } };
      return c;
    },
  };
}
