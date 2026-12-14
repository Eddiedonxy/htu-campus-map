// Inside views, built only from DNY's photos.
// V21 (V Block, second floor): IMG_3838 (the room from the back), IMG_3835-3837 (the corridor
// outside it), IMG_3832-3834 (terrazzo floors, cream walls, fluorescent tubes).
//  - A long lecture room three structural bays long: downstand beams across the ceiling every
//    half bay, square columns along both long walls, cream-yellow walls with dirt marks.
//  - Corridor wall (left from the back): brown panelled doors and glass-louvre windows with a
//    band of top lights. Outer wall (right): glass-louvre windows bay to bay, top lights above.
//  - Two whiteboards on the far wall, ceiling fans in rows, fluorescent tubes on the beams.
//  - Single desks: yellow (a few white) laminate tops, orange timber front panels stencilled
//    "HTU-T-...-25", blue or grey steel frames; wooden chairs gathered at the front.
//  - Corridor: terrazzo tiles with a reddish border strip, a wide solid parapet with long
//    round-ended slots, downstand beams, doors with fanlights, a red fire-alarm bell.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/jsm/environments/RoomEnvironment.js';
import { Builder, textTexture } from './models/kit.js';

export const INTERIORS = {
  'V/V21': { title: 'V21', sub: 'Lecture room · Second floor, V Block (Asogli Complex)' },
};
const FLOORS = ['Ground floor', 'First floor', 'Second floor', 'Third floor'];
// Which rooms can be entered. V21 is built from photos; the other V Block lecture rooms reuse
// its layout (same block, same build) and say so, until each one is filmed.
export function interiorFor(b, r) {
  if (!b || !r) return null;
  const key = b.id + '/' + r.code;
  if (INTERIORS[key]) return { key, code: r.code, ...INTERIORS[key], real: true };
  if (b.id === 'V' && (r.type === 'classroom' || r.type === 'lab'))
    return { key, code: r.code, title: r.code, sub: `${r.name || 'Lecture room'} · ${FLOORS[r.floor] || 'Floor ' + r.floor}, V Block · layout like V21`, real: false };
  return null;
}

// deterministic random so the room looks the same on every visit
let seed = 21; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
// cream-yellow paint with dirt blotches and scuffs at the bottom
export const wallTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#dcc684'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const r = 10 + rnd() * 60; const gr = g.createRadialGradient(rnd() * w, rnd() * h, 0, rnd() * w, rnd() * h, r); gr.addColorStop(0, `rgba(120,96,50,${.05 + rnd() * .08})`); gr.addColorStop(1, 'rgba(120,96,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 4000; i++) { const l = (rnd() - .5) * 26; g.fillStyle = `rgba(${220 + l | 0},${198 + l | 0},${132 + l | 0},.6)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}, [.5, .5]);
// speckled terrazzo in large tiles
export const terrazzoTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#b9b2a4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = rnd(); g.fillStyle = v < .5 ? `rgba(90,86,80,${.3 + rnd() * .4})` : v < .8 ? `rgba(235,230,220,${.5 + rnd() * .4})` : `rgba(150,110,80,${.3 + rnd() * .3})`; const s = 1 + rnd() * 2.4; g.fillRect(rnd() * w, rnd() * h, s, s); }
  g.strokeStyle = 'rgba(80,76,70,.45)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
}, [1, 1]);
// grey wire mesh behind the louvres
const meshTex = () => canvasTex(64, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(70,74,78,.85)'; g.lineWidth = 2;
  for (let i = 0; i <= 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
}, [8, 6]);

function buildV21(code = 'V21') {
  const B = new Builder();
  const L = 19.5, W = 9.4, CH = 3.15, BAY = 6.5, CW = 2.4;   // room length, width, ceiling, bay, corridor width
  const M = {
    wall: new THREE.MeshStandardMaterial({ map: wallTex(), roughness: .9 }),
    ceil: new THREE.MeshStandardMaterial({ color: 0xe7dcae, roughness: .95 }),
    beam: new THREE.MeshStandardMaterial({ color: 0xe0d29a, roughness: .9 }),
    floor: new THREE.MeshStandardMaterial({ map: terrazzoTex(), roughness: .55 }),
    border: new THREE.MeshStandardMaterial({ color: 0x9c5a44, roughness: .6 }),
    skirt: new THREE.MeshStandardMaterial({ color: 0x6f6252, roughness: .8 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: .6 }),
    slat: new THREE.MeshStandardMaterial({ color: 0xcfe0e6, emissive: 0xe6f0f2, emissiveIntensity: .55, roughness: .15, transparent: true, opacity: .8 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xd9e6ea, emissive: 0xf2f6f6, emissiveIntensity: .7, roughness: .1 }),
    mesh: new THREE.MeshStandardMaterial({ map: meshTex(), transparent: true, roughness: .6, depthWrite: false }),
    door: new THREE.MeshStandardMaterial({ color: 0x7b4a2c, roughness: .6 }),
    doorPanel: new THREE.MeshStandardMaterial({ color: 0x6a3d22, roughness: .6 }),
    board: new THREE.MeshStandardMaterial({ color: 0xf3f4f1, roughness: .25 }),
    boardFrame: new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: .4, metalness: .5 }),
    top: new THREE.MeshStandardMaterial({ color: 0xe9b43c, roughness: .45 }),
    topWhite: new THREE.MeshStandardMaterial({ color: 0xe9ebec, roughness: .4 }),
    panel: new THREE.MeshStandardMaterial({ color: 0xcf8a3c, roughness: .6 }),
    steelBlue: new THREE.MeshStandardMaterial({ color: 0x2c4688, roughness: .5, metalness: .5 }),
    steelGrey: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: .5, metalness: .5 }),
    tray: new THREE.MeshStandardMaterial({ color: 0x8d9298, roughness: .5, metalness: .4 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: .7 }),
    tube: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfffbea, emissiveIntensity: 1.2 }),
    fitting: new THREE.MeshStandardMaterial({ color: 0xdcdcd6, roughness: .5, metalness: .3 }),
    fan: new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: .5, metalness: .3 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc4261c, roughness: .4, metalness: .3 }),
    parapet: new THREE.MeshStandardMaterial({ map: wallTex(), color: 0xf0e6c4, roughness: .9 }),
    sky: new THREE.MeshBasicMaterial({ color: 0xdfe5e6 }),
    ground: new THREE.MeshBasicMaterial({ color: 0x9aa47e }),
  };
  M.floor.map.repeat.set(27, 12);

  // ---------- floor, ceiling ----------
  B.box(M.floor, L + 8, .1, W + CW + .4, L / 2, -.05, (W - CW) / 2);
  B.box(M.border, L + 8, .012, .14, L / 2, .006, -CW + .35);                  // reddish strip along the corridor
  B.box(M.ceil, L + 8, .2, W + CW + .4, L / 2, CH + .1, (W - CW) / 2);

  // ---------- long walls ----------
  const louvreWin = (x, y, z, w, h, out) => {   // frame + glass louvre blades + top light; out = +1/-1 room side
    const nz = z;
    for (const xx of [x, x + w]) B.box(M.frame, .07, h, .12, xx, y + h / 2, nz);
    B.box(M.frame, w + .07, .07, .12, x + w / 2, y, nz); B.box(M.frame, w + .07, .07, .12, x + w / 2, y + h, nz);
    const panes = Math.max(2, Math.round(w / .62));
    for (let i = 1; i < panes; i++) B.box(M.frame, .05, h, .1, x + i * w / panes, y + h / 2, nz);
    for (let yy = y + .1; yy < y + h - .05; yy += .11) {
      const g = new THREE.BoxGeometry(w - .06, .005, .1);
      B.add(M.slat, g, new THREE.Matrix4().makeRotationX(.35 * out).setPosition(x + w / 2, yy, nz));
    }
    const mm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.mesh); mm.position.set(x + w / 2, y + h / 2, nz - out * .1); if (out < 0) mm.rotation.y = Math.PI;
    extras.push(mm);
  };
  const extras = [];
  const doorUnit = (x, z, w = 1.0, h = 2.2, out = 1, open = false) => {
    if (open) { B.push(x, 0, z + .05, -1.75); } else B.push(x, 0, z);
    B.box(M.door, w, h, .05, w / 2, h / 2, 0);
    for (const yy of [.35, 1.2]) B.box(M.doorPanel, w - .3, .65, .02, w / 2, yy + .32, out * .03);
    B.box(M.fitting, .14, .03, .04, w - .15, 1.05, out * .05);
    B.pop();
    for (const xx of [x - .04, x + w + .04]) B.box(M.frame, .08, h + .05, .14, xx, h / 2, z);
    B.box(M.frame, w + .16, .08, .14, x + w / 2, h + .04, z);
  };
  // corridor wall at z = 0, room side faces +z
  {
    const holes = [];
    for (let b = 0; b < 3; b++) {
      const x0 = b * BAY;
      holes.push({ x: x0 + .7, y: 0, w: 1.0, h: 2.2 });            // door
      holes.push({ x: x0 + 2.2, y: .95, w: 3.6, h: 1.3 });           // louvre window
      holes.push({ x: x0 + .5, y: 2.42, w: BAY - 1.0, h: .45 });     // top lights
    }
    B.push(0, 0, 0); B.wall(M.wall, L, CH, .22, holes); B.pop();
    for (let b = 0; b < 3; b++) {
      const x0 = b * BAY;
      doorUnit(x0 + .7, -.11, 1.0, 2.2, 1, b === 0);   // V21's front door stands open
      louvreWin(x0 + 2.2, .95, -.11, 3.6, 1.3, 1);
      louvreWin(x0 + .5, 2.42, -.11, BAY - 1.0, .45, 1);
    }
  }
  // outer wall at z = W, room side faces -z: windows bay to bay
  {
    const holes = [];
    for (let b = 0; b < 3; b++) { const x0 = b * BAY; holes.push({ x: x0 + .5, y: .9, w: BAY - 1.0, h: 1.4 }); holes.push({ x: x0 + .5, y: 2.42, w: BAY - 1.0, h: .45 }); }
    B.push(L, 0, W, Math.PI); B.wall(M.wall, L, CH, .22, holes); B.pop();
    for (let b = 0; b < 3; b++) { const x0 = L - (b + 1) * BAY; louvreWin(x0 + .5, .9, W + .11, BAY - 1.0, 1.4, -1); louvreWin(x0 + .5, 2.42, W + .11, BAY - 1.0, .45, -1); }
  }
  // end walls
  B.box(M.wall, .25, CH, W, -.12, CH / 2, W / 2);
  B.box(M.wall, .25, CH, W, L + .12, CH / 2, W / 2);
  // skirting
  for (const [x, z, w, d] of [[L / 2, .02, L, .03], [L / 2, W - .02, L, .03], [.02, W / 2, .03, W], [L - .02, W / 2, .03, W]]) B.box(M.skirt, w, .12, d, x, .06, z);

  // ---------- structure: columns on both long walls, beams across the ceiling ----------
  for (let b = 0; b <= 3; b++) {
    const x = b * BAY;
    for (const z of [.18, W - .18]) B.box(M.beam, .45, CH, .36, Math.min(L - .2, Math.max(.2, x)), CH / 2, z);
    B.box(M.beam, .36, .5, W, Math.min(L - .2, Math.max(.2, x)), CH - .25, W / 2);           // main beams
  }
  for (let b = 0; b < 3; b++) B.box(M.beam, .26, .38, W, b * BAY + BAY / 2, CH - .19, W / 2); // secondary beams
  B.box(M.beam, L, .45, .3, L / 2, CH - .22, .15); B.box(M.beam, L, .45, .3, L / 2, CH - .22, W - .15);

  // ---------- whiteboards on the far wall ----------
  for (const z of [W * .3, W * .7]) {
    B.box(M.boardFrame, .05, 1.25, 2.45, L - .03, 1.55, z);
    B.box(M.board, .04, 1.17, 2.37, L - .06, 1.55, z);
    B.box(M.boardFrame, .14, .04, 2.2, L - .1, .9, z);
  }

  // ---------- fluorescent tubes and ceiling fans ----------
  for (let b = 0; b < 3; b++) for (const z of [2.2, 4.7, 7.2]) {
    const x = b * BAY + BAY * .25;
    B.box(M.fitting, 1.25, .05, .1, x, CH - .03, z); B.cyl(M.tube, .018, .018, 1.2, x, CH - .07, z, 8);
  }
  const fans = [];
  const fanGeo = (() => {
    const g = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.12, .1, .14, 16), M.fan); g.add(hub);
    for (let i = 0; i < 3; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.62, .012, .13), M.fan); bl.position.set(Math.cos(i * 2.094) * .4, 0, Math.sin(i * 2.094) * .4); bl.rotation.y = -i * 2.094; bl.rotation.x = .08; g.add(bl); }
    return g;
  })();
  for (let b = 0; b < 3; b++) for (const z of [W * .3, W * .7]) {
    const x = b * BAY + BAY * .72;
    B.cyl(M.fan, .02, .02, .5, x, CH - .25, z, 6);
    const f = fanGeo.clone(); f.position.set(x, CH - .52, z); f.rotation.y = rnd() * 6; fans.push(f);
  }

  // ---------- desks ----------
  const labels = [];
  const desk = (x, z, white, blue, rot = 0) => {
    B.push(x, 0, z, rot);
    B.box(white ? M.topWhite : M.top, .62, .03, .95, 0, .76, 0);
    B.box(M.steelBlue === blue ? M.steelBlue : M.steelGrey, .6, .03, .9, 0, .74, 0);
    B.box(M.panel, .02, .45, .92, -.3, .5, 0);                              // front panel
    B.box(M.tray, .5, .1, .85, .02, .62, 0);                                // book tray
    const leg = blue;
    for (const [dx, dz] of [[-.27, -.43], [-.27, .43], [.27, -.43], [.27, .43]]) B.box(leg, .03, .74, .03, dx, .37, dz);
    B.box(leg, .56, .03, .03, 0, .12, -.43); B.box(leg, .56, .03, .03, 0, .12, .43);
    B.pop();
  };
  let n = 0;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
    if (rnd() < .1) continue;
    const x = 2.6 + r * 1.85 + (rnd() - .5) * .35, z = 1.4 + c * 1.65 + (rnd() - .5) * .3, white = rnd() < .2, blue = rnd() < .6 ? M.steelBlue : M.steelGrey;
    const rot = (rnd() - .5) * .25;
    desk(x, z, white, blue, rot);
    if (!white && n < 14 && rnd() < .7) labels.push([x, z, rot, `HTU-T-${100 + Math.floor(rnd() * 380)}-25`]); n++;
  }
  // wooden chairs gathered near the front
  for (let i = 0; i < 16; i++) {
    const x = 15.6 + (i % 4) * .55 + rnd() * .1, z = 2.2 + Math.floor(i / 4) * 1.4 + rnd() * .2;
    B.push(x, 0, z, (rnd() - .5) * .4);
    B.box(M.chair, .42, .04, .42, 0, .45, 0); B.box(M.chair, .04, .42, .4, .2, .68, 0);
    for (const [dx, dz] of [[-.18, -.18], [-.18, .18], [.18, -.18], [.18, .18]]) B.box(M.chair, .035, .45, .035, dx, .225, dz);
    B.pop();
  }

  // ---------- corridor outside the doors ----------
  {
    // parapet with long round-ended slots, wide top (IMG_3835/3836)
    const ph = 1.05, holes = [];
    for (let x = .6; x < L + 4.5; x += 2.6) holes.push({ x, y: .45, w: 1.9, h: .16, round: true });
    B.push(-3, 0, -CW); B.wall(M.parapet, L + 6, ph, .22, holes); B.pop();
    B.push(L + 3, 0, -CW + .02, Math.PI); B.pop();
    B.box(M.beam, L + 6, .06, .36, L / 2, ph + .03, -CW - .1);
    // corridor slab edge beam and the beams back to the wall at each column
    B.box(M.beam, L + 6, .55, .25, L / 2, CH - .27, -CW + .1);
    for (let b = 0; b <= 3; b++) { B.box(M.beam, .3, .45, CW, b * BAY, CH - .22, -CW / 2); B.box(M.beam, .45, CH - ph, .4, b * BAY, ph + (CH - ph) / 2, -CW + .2); }
    for (let x = 1; x < L; x += 3.25) { B.box(M.fitting, 1.25, .05, .1, x, CH - .03, -1.2); B.cyl(M.tube, .018, .018, 1.2, x, CH - .07, -1.2, 8); }
    // red fire-alarm bell beside the first door
    B.cyl(M.red, .13, .13, .06, 2.0, 2.3, -.15, 20); B.box(M.red, .12, .12, .06, 2.0, 2.05, -.15);
    // daylight beyond the parapet and through the outer windows
    B.box(M.sky, L + 60, 30, .1, L / 2, 8, -CW - 25);
    B.box(M.ground, L + 60, .1, 22, L / 2, -8, -CW - 13);   // the campus far below
    B.box(M.sky, L + 60, 30, .1, L / 2, 8, W + 8);
  }
  const group = B.build({ shadows: false });
  // room number plate over the door, and stencilled desk numbers
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.5, .2), new THREE.MeshStandardMaterial({ map: textTexture([{ text: code, size: 150, y: 110 }], { w: 512, h: 220, color: '#1b1b1b' }), transparent: true, roughness: .5 }));
  plate.position.set(1.2, 2.32, -.23); plate.rotation.y = Math.PI; group.add(plate);
  const plateBack = new THREE.Mesh(new THREE.BoxGeometry(.54, .24, .02), M.frame); plateBack.position.set(1.2, 2.32, -.215); group.add(plateBack);
  for (const [x, z, rot, txt] of labels) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(.62, .1), new THREE.MeshBasicMaterial({ map: textTexture([{ text: txt, size: 64, y: 52, weight: 700 }], { w: 512, h: 100, color: '#151515' }), transparent: true }));
    const c = Math.cos(rot), s = Math.sin(rot);
    t.position.set(x - .312 * c, .58, z + .312 * s); t.rotation.y = -Math.PI / 2 + rot; group.add(t);
  }
  for (const e of extras) group.add(e);
  for (const f of fans) group.add(f);
  return {
    group, fans, L, W,
    views: {
      back: { label: 'Back of class', pos: [.7, 1.6, 4.4], look: [L, 1.35, 4.9] },
      front: { label: 'Front of class', pos: [L - 1.1, 1.7, 7.8], look: [2, .9, 3.6] },
      doorway: { label: 'Doorway', pos: [1.2, 1.62, -1.7], look: [3.4, 1.1, 8] },
      corridor: { label: 'Corridor', pos: [-1.8, 1.6, -1.1], look: [L + 4, 1.45, -1.25] },
    },
    start: 'back',
  };
}

export function createInterior(host, info) {
  if (!info) throw new Error('No inside view');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9e2cf);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45;
  scene.add(new THREE.HemisphereLight(0xfff3d6, 0x8c7a58, 1.1));
  const sun = new THREE.DirectionalLight(0xfff0d2, 1.4); sun.position.set(8, 6, 20); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xf6f1e4, .5); fill.position.set(4, 4, -20); scene.add(fill);
  const room = buildV21(info.code); scene.add(room.group);
  for (let x = 2; x < room.L; x += 6.5) { const p = new THREE.PointLight(0xfff6e0, 1.2, 9, 1.6); p.position.set(x, 2.8, room.W / 2); scene.add(p); }

  const camera = new THREE.PerspectiveCamera(68, 1, .05, 200);
  let yaw = 0, pitch = 0; const pos = new THREE.Vector3();
  const setLook = (p, l) => { pos.set(...p); const d = new THREE.Vector3(...l).sub(pos); yaw = Math.atan2(-d.x, -d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); };
  let anim = null;
  function go(name, instant) {
    const v = room.views[name]; if (!v) return;
    const from = { p: pos.clone(), yaw, pitch }; setLook(v.pos, v.look); const to = { p: pos.clone(), yaw, pitch };
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) { anim = null; return; }
    let dy = to.yaw - from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    anim = { t0: performance.now(), from, to, dy };
    pos.copy(from.p); yaw = from.yaw; pitch = from.pitch;
  }
  // drag to look around
  let drag = null;
  const el = renderer.domElement; el.style.touchAction = 'none'; el.style.cursor = 'grab';
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; anim = null; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; });
  el.addEventListener('pointermove', e => { if (!drag) return; const k = 2.4 / Math.max(300, el.clientHeight); yaw = drag.yaw + (e.clientX - drag.x) * k; pitch = Math.max(-1.1, Math.min(1.1, drag.pitch + (e.clientY - drag.y) * k)); });
  const end = () => { drag = null; el.style.cursor = 'grab'; };
  // zoom: mouse wheel or two-finger pinch narrows the field of view
  let zoom = 1; const pts = new Map(); let pinch0 = 0, zoom0 = 1;
  el.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.min(2.2, Math.max(1, zoom * Math.exp(-e.deltaY * .0015))); resize(); }, { passive: false });
  el.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); zoom0 = zoom; drag = null; } });
  el.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; zoom = Math.min(2.2, Math.max(1, zoom0 * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch0)); resize(); } });
  const lift = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);

  function resize() { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = (w < h ? 78 : 66) / (typeof zoom === 'number' ? zoom : 1); camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  go(room.start, true);
  let raf, last = performance.now(), alive = true;
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (anim) {
      let t = Math.min(1, (now - anim.t0) / 1100); const e = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      pos.lerpVectors(anim.from.p, anim.to.p, e); yaw = anim.from.yaw + anim.dy * e; pitch = anim.from.pitch + (anim.to.pitch - anim.from.pitch) * e;
      if (t >= 1) anim = null;
    }
    for (const f of room.fans) f.rotation.y += dt * 9;
    camera.position.copy(pos); camera.rotation.set(pitch, yaw, 0, 'YXZ');
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    views: Object.entries(room.views).map(([id, v]) => ({ id, label: v.label })),
    start: room.start, go, info,
    dispose() { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); renderer.dispose(); renderer.forceContextLoss?.(); el.remove(); },
  };
}
