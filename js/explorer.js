// Room finder: one floor of V Block at a time, shown as a realistic cut-away floor (walls cut at
// sill height like an architect's model) laid out the way the block is built (IMG_3845-3848):
// classrooms in a front range on the road side and a back range, both opening onto galleries
// round the open courtyard, with the stair tower and the arched entrance at the tower end.
// Big, clean labels are HTML buttons (always the same size, never overlapping); the whole room is
// also a tap target. The camera is tilted and only moves a little: drag to turn, pinch to zoom,
// tap a room to glide to it.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/jsm/environments/RoomEnvironment.js';
import { wallTex, terrazzoTex } from './interior.js';

const ROOM_W = 7, ROOM_D = 6.6, GAL = 2.4, CY = 7.5, STAIR_W = 5.4, ROAD = 2.4;
const WALL_H = 1.25, WT = .26, SLAB = .45;
const TYPE_NAME = { classroom: 'Lecture room', lab: 'Lab', office: 'Office', toilet: 'Washrooms', store: 'Store', hall: 'Hall', other: 'Room' };
const GOLD = 0xf3b61f;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = t => 1 - (1 - t) ** 3;
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function grassTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#87a05c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const l = Math.random() * 40 - 20; g.fillStyle = `rgba(${120 + l | 0},${150 + l | 0},${80 + l | 0},.7)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 2.5); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,120,80,.18)'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 18, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// gold walking line with white chevrons pointing the way (v runs along the path)
function arrowTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f3b61f'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#c98f00'; g.fillRect(0, 0, 7, 64); g.fillRect(57, 0, 7, 64);
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(18, 44); g.lineTo(32, 26); g.lineTo(46, 44); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function createExplorer({ host, building, floorName, onPick, onHover }) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);
  const labelLayer = document.createElement('div'); labelLayer.className = 'x-labels'; host.appendChild(labelLayer);

  const scene = new THREE.Scene();
  // soft studio backdrop comes from CSS behind a transparent canvas; image-based light for sheen
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .35;
  const camera = new THREE.PerspectiveCamera(34, 1, .5, 800);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: .09, enablePan: false, rotateSpeed: .55, zoomSpeed: .8, minPolarAngle: .35, maxPolarAngle: 1.05 });

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xb5a58a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
  sun.position.set(-22, 40, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 26, bottom: -26, near: 5, far: 120 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 4; scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.ShadowMaterial({ opacity: .16 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -SLAB; ground.receiveShadow = true; scene.add(ground);

  // ---------- materials ----------
  const wt = wallTex(); wt.repeat.set(.6, .6);
  const terr = terrazzoTex(); terr.repeat.set(ROOM_W / 1.2, ROOM_D / 1.2);
  const galT = terrazzoTex(); galT.repeat.set(20, 2);
  const grass = grassTex(); grass.repeat.set(5, 2);
  const S = (o) => new THREE.MeshStandardMaterial({ roughness: .85, ...o });
  const M = {
    wall: S({ map: wt, color: 0xf3e3b6 }), cap: S({ color: 0x6f6459, roughness: .7 }),
    slab: S({ color: 0xd9cba6 }), slabEdge: S({ color: 0xcdbd95 }),
    floor: S({ map: terr, roughness: .5 }), gallery: S({ map: galT, color: 0xf0ebe2, roughness: .55 }),
    border: S({ color: 0x9c5a44, roughness: .6 }), grass: S({ map: grass, roughness: 1 }),
    parapet: S({ color: 0xf5eedc }), slot: S({ color: 0x4d4740 }), col: S({ color: 0xead9a8 }),
    glass: S({ color: 0x9fb8c4, roughness: .1, metalness: .2, transparent: true, opacity: .75 }),
    louvre: S({ color: 0xe8e4da }), door: S({ color: 0x7b4a2c, roughness: .6 }),
    top: S({ color: 0xe9b43c, roughness: .45 }), panel: S({ color: 0xcf8a3c, roughness: .6 }), frame: S({ color: 0x2c4688, roughness: .5, metalness: .4 }),
    board: S({ color: 0xf6f7f4, roughness: .25 }), stair: S({ color: 0xcfc5b3, roughness: .6 }), rail: S({ color: 0x6b4a2e, roughness: .5, metalness: .3 }),
    shrub: S({ color: 0x4f7a34, roughness: 1 }), ramp: S({ color: 0xe3d7bb }),
    sel: S({ color: GOLD, roughness: .5, emissive: 0x4a3300, transparent: true, opacity: .55, depthWrite: false }),
    selEdge: new THREE.MeshBasicMaterial({ color: 0xffc928, toneMapped: false }),
  };
  const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const box = (g, mat, w, h, d, x, y, z, cast = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (cast) sh(m); else m.receiveShadow = true; g.add(m); return m; };
  // a wall cut at WALL_H with a dark section cap, like a sliced architect's model
  const wall = (g, x0, z0, x1, z1, h = WALL_H) => {
    const len = Math.hypot(x1 - x0, z1 - z0); if (len < .05) return;
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    box(g, M.wall, along ? len : WT, h, along ? WT : len, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    box(g, M.cap, along ? len : WT, .02, along ? WT : len, (x0 + x1) / 2, h + .01, (z0 + z1) / 2, false);
  };

  // ---------- layout ----------
  const floorsList = [...new Set(building.rooms.map(r => r.floor))].sort((a, b) => a - b);
  const byFloor = new Map(floorsList.map(f => [f, building.rooms.filter(r => r.floor === f)]));
  const cols = Math.max(2, ...floorsList.map(f => Math.ceil(byFloor.get(f).length / 2)));
  const lenX = STAIR_W + cols * ROOM_W + 2.6;
  const x0 = -lenX / 2, xr = x0 + STAIR_W, xEnd = xr + cols * ROOM_W;       // rooms run from xr to xEnd
  const zG1 = CY / 2, zR1 = zG1 + GAL, zR2 = zR1 + ROOM_D, zRoad = zR2 + ROAD; // front: gallery, rooms, road corridor
  const zB1 = -CY / 2 - GAL, zB2 = zB1 - ROOM_D;                               // back: gallery, rooms
  const zMin = zB2 - .3, zMax = zRoad + .3;
  const cz0 = (zMin + zMax) / 2;

  const floors = new Map(), pickables = [], roomObj = new Map(), notes = [];
  const deskTop = new THREE.BoxGeometry(.6, .04, .9), deskPanel = new THREE.BoxGeometry(.03, .42, .86), deskFrame = new THREE.BoxGeometry(.56, .7, .82);

  for (const f of floorsList) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    // slab with a crisp edge
    // slab round the open courtyard (the courtyard itself is open to the ground below)
    for (const [ax, bx, az, bz] of [[x0, xEnd + 2.6, zG1, zMax], [x0, xEnd + 2.6, zMin, -zG1], [x0, xr, -zG1, zG1], [xEnd, xEnd + 2.6, -zG1, zG1]])
      box(g, M.slab, bx - ax, SLAB, bz - az, (ax + bx) / 2, -SLAB / 2, (az + bz) / 2, false).castShadow = true;
    // courtyard: grass seen below the slab level, a few shrubs, the switchback ramp at the tower end
    const cg = box(g, M.grass, xEnd - xr - .2, .05, CY - .2, (xr + xEnd) / 2, -SLAB + .03, 0, false);
    for (const [x, z, s] of [[xEnd - 3, -1.8, .9], [xEnd - 5.5, 1.6, .7], [(xr + xEnd) / 2, -.6, .8], [(xr + xEnd) / 2 + 3, 2, .6]]) { const b = sh(new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), M.shrub)); b.scale.y = .8; b.position.set(x, -SLAB + s * .6, z); g.add(b); }
    for (let i = 0; i < 2; i++) { const r = sh(new THREE.Mesh(new THREE.BoxGeometry(2.1, .18, CY - 1.8), M.ramp)); r.position.set(xr + 1.3 + i * 2.2, -.1 - i * .2, 0); r.rotation.x = (i ? -1 : 1) * .06; g.add(r); }
    g.remove(cg); g.add(cg);
    // galleries: terrazzo with a red border strip, slotted parapet on the courtyard edge, columns per bay
    for (const [za, zb, edge] of [[zG1, zR1, zG1], [zB1 + GAL, zB1, zB1 + GAL]]) {
      const zc = (za + zb) / 2;
      box(g, M.gallery, xEnd - xr + GAL, .06, GAL, (xr + xEnd + GAL) / 2 - GAL / 2, .03, zc, false);
      box(g, M.border, xEnd - xr, .005, .12, (xr + xEnd) / 2, .065, edge === zG1 ? zR1 - .35 : zB1 + .35, false);   // reddish strip by the classroom wall
      box(g, M.parapet, xEnd - xr, .95, .2, (xr + xEnd) / 2, .475, edge);
      for (let x = xr + .9; x < xEnd - 1.4; x += ROOM_W / 2) box(g, M.slot, 1.6, .1, .22, x + .8, .5, edge, false);
      for (let x = xr; x <= xEnd + .01; x += ROOM_W) box(g, M.col, .36, WALL_H + .1, .36, x, (WALL_H + .1) / 2, edge);
    }
    // end gallery across the gate end, linking the two
    box(g, M.gallery, GAL, .06, CY, xEnd + GAL / 2 - .2, .03, 0, false);
    box(g, M.parapet, .2, .95, CY, xEnd, .475, 0);
    // road-side corridor along the front, with its parapet
    box(g, M.gallery, xEnd - xr, .06, ROAD, (xr + xEnd) / 2, .03, zR2 + ROAD / 2, false);
    box(g, M.parapet, xEnd - xr, .95, .2, (xr + xEnd) / 2, .475, zRoad);
    for (let x = xr + .9; x < xEnd - 1.4; x += ROOM_W / 2) box(g, M.slot, 1.6, .1, .22, x + .8, .5, zRoad, false);
    // stair tower and entrance porch at the tower end
    {
      const sx = x0 + STAIR_W / 2, sz = (zR1 + zRoad) / 2, sd = zRoad - zR1;
      wall(g, x0, zR1 - .2, x0, zRoad); wall(g, x0, zR1 - .2, xr - 1.3, zR1 - .2);   // opening onto the gallery by the first room
      box(g, M.floor, STAIR_W, .06, zRoad - zB2, sx, .03, (zRoad + zB2) / 2, false);
      for (let i = 0; i < 9; i++) { box(g, M.stair, 1.7, .16 * (i + 1), .3, sx - 1.0, .08 * (i + 1), sz - sd / 2 + .6 + i * .3); box(g, M.stair, 1.7, .16 * (9 - i), .3, sx + 1.0, .08 * (9 - i), sz - sd / 2 + .6 + i * .3); }
      box(g, M.rail, .06, .9, 2.8, sx, .9, sz - sd / 2 + 1.8); box(g, M.wall, .3, 1.0, 2.9, sx, .5, sz - sd / 2 + 1.8);
      // arched entrance on the road side
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.6, .22, 10, 24, Math.PI), M.parapet); arch.position.set(sx, .02, zRoad + .05); arch.rotation.x = -Math.PI / 2; g.add(arch);
      // back part of the tower end: plain range with toilets/store behind
      wall(g, x0, zB2, x0, zR1 - .2); wall(g, x0, zB2, xr, zB2);
      notes.push({ g, text: 'Stairs', p: new THREE.Vector3(sx, 1.6, sz - 1) }, { g, text: 'Entrance', p: new THREE.Vector3(sx, .6, zRoad + .6), cls: 'in' });
    }
    notes.push({ g, text: 'Open courtyard', p: new THREE.Vector3((xr + xEnd) / 2, .2, 0) }, { g, text: 'Gallery', p: new THREE.Vector3(xr + 2.2, .6, (zG1 + zR1) / 2) }, { g, text: 'Road side', p: new THREE.Vector3((xr + xEnd) / 2, .6, zR2 + ROAD / 2) });

    // rooms
    const rooms = byFloor.get(f), top = Math.ceil(rooms.length / 2);
    const desks = [];
    rooms.forEach((r, idx) => {
      // first half of the list is the front range, from the stair tower outwards
      // (V21 is the first classroom beside the stairs on the second floor)
      const front = idx < top, i = front ? idx : idx - top;
      const ax = xr + i * ROOM_W, bx = ax + ROOM_W, za = front ? zR1 : zB1, zb = front ? zR2 : zB2;
      const cx = (ax + bx) / 2, cz = (za + zb) / 2;
      const fl = box(g, M.floor, ROOM_W - WT, .07, ROOM_D - WT, cx, .035, cz, false);
      const sel = new THREE.Group(); sel.visible = false; g.add(sel);
      box(sel, M.sel, ROOM_W - WT, .01, ROOM_D - WT, cx, .075, cz, false);
      for (const [w, d2, x, z] of [[ROOM_W - .5, .14, cx, za + (front ? .25 : -.25)], [ROOM_W - .5, .14, cx, zb - (front ? .25 : -.25)], [.14, ROOM_D - .5, ax + .25, cz], [.14, ROOM_D - .5, bx - .25, cz]])
        box(sel, M.selEdge, w, .03, d2, x, .095, z, false);
      // walls: outer wall with windows (glass and louvres), side walls, gallery wall with a door
      const outerZ = zb, galZ = za, d = front ? 1 : -1;
      wall(g, ax, outerZ, ax + .6, outerZ); wall(g, bx - .6, outerZ, bx, outerZ);
      box(g, M.wall, ROOM_W - 1.2, .55, WT, cx, .275, outerZ);
      box(g, M.glass, ROOM_W - 1.3, WALL_H - .55, .05, cx, .55 + (WALL_H - .55) / 2, outerZ, false);
      for (let x = ax + .8; x < bx - .7; x += .62) box(g, M.louvre, .05, WALL_H - .55, .1, x, .55 + (WALL_H - .55) / 2, outerZ, false);
      if (i === 0) wall(g, ax, za, ax, zb); wall(g, bx, za, bx, zb);
      const dx = ax + .8, dw = 1.0;
      wall(g, ax, galZ, dx, galZ); wall(g, dx + dw, galZ, dx + dw + .5, galZ);
      box(g, M.wall, ROOM_W - 2.3 - .2, .5, WT, (dx + dw + .5 + bx) / 2, .25, galZ);
      box(g, M.glass, ROOM_W - 2.5, WALL_H - .5, .04, (dx + dw + .5 + bx) / 2, .5 + (WALL_H - .5) / 2, galZ, false);
      wall(g, bx - .2, galZ, bx, galZ);
      // door leaf standing open into the room
      const door = new THREE.Mesh(new THREE.BoxGeometry(dw, 2.0, .05), M.door); sh(door);
      door.scale.y = WALL_H / 2.0; door.rotation.y = Math.PI / 2; door.position.set(dx + .06, WALL_H / 2, galZ + d * (dw / 2 + .1)); g.add(door);
      // furniture: whiteboard on the far side wall, desks in rows facing it
      if (r.type === 'classroom' || r.type === 'hall' || r.type === 'lab') {
        box(g, M.board, .06, .8, 2.6, bx - .2, .75, cz, false);
        for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) desks.push([ax + 1.2 + a * 1.0, cz + (b - 1.5) * 1.25]);
      } else if (r.type === 'toilet') {
        for (let a = 0; a < 4; a++) { wall(g, ax + 1.4 + a * 1.3, zb - d * 1.6, ax + 1.4 + a * 1.3, zb, 1.0); }
      } else box(g, M.panel, 1.6, .75, .8, cx + 1.2, .375, cz);
      fl.userData.room = r; pickables.push(fl);
      roomObj.set(r, { fl, sel, cx, cz, g, front, i, door: new THREE.Vector3(dx + dw / 2, 0, galZ), d });
    });
    if (desks.length) {
      const inst = (geo, mat, dx, y) => { const m = new THREE.InstancedMesh(geo, mat, desks.length), m4 = new THREE.Matrix4(); desks.forEach(([x, z], i) => { m4.makeTranslation(x + dx, y, z); m.setMatrixAt(i, m4); }); m.castShadow = true; m.receiveShadow = true; g.add(m); };
      inst(deskTop, M.top, 0, .76); inst(deskPanel, M.panel, -.29, .52);
    }
    floors.set(f, g);
  }
  const legs = new THREE.BoxGeometry(.035, .74, .035);
  for (const [f, g] of floors) {
    const ds = []; g.traverse(o => { if (o.isInstancedMesh && o.geometry === deskTop) for (let i = 0; i < o.count; i++) { const m = new THREE.Matrix4(); o.getMatrixAt(i, m); ds.push(new THREE.Vector3().setFromMatrixPosition(m)); } });
    if (!ds.length) continue;
    const mesh = new THREE.InstancedMesh(legs, S({ color: 0x2c4688, roughness: .5, metalness: .5 }), ds.length * 4), m4 = new THREE.Matrix4();
    ds.forEach((p, i) => [[-.26, -.41], [-.26, .41], [.26, -.41], [.26, .41]].forEach(([dx, dz], k) => { m4.makeTranslation(p.x + dx, .37, p.z + dz); mesh.setMatrixAt(i * 4 + k, m4); }));
    mesh.castShadow = true; g.add(mesh);
  }

  // ---------- the way to the room ----------
  // A gold walking line with moving chevrons: from the arched entrance (ground floor) or the top of
  // the stairs, through the opening onto the gallery, along it to the room's door and in.
  const SX = x0 + STAIR_W / 2, LAND = zR1 + 3.9, XS = xr - .6, GF = (zG1 + zR1) / 2, GB = zB1 + GAL / 2, PY = .1;
  const arrows = arrowTex();
  const pathMat = new THREE.MeshBasicMaterial({ map: arrows, toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const ringMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const startMat = new THREE.MeshBasicMaterial({ color: 0x6d1a2a, toneMapped: false });
  let route = null;
  function waypoints(r) {
    const o = roomObj.get(r), pts = [];
    if (r.floor === 0) pts.push([SX, zRoad - .3]);
    pts.push([SX, LAND], [XS, LAND], [XS, o.front ? GF : GB], [o.door.x, o.front ? GF : GB], [o.door.x, o.door.z + o.d * 1.6]);
    return pts.map(([x, z]) => new THREE.Vector3(x, PY, z));
  }
  function ribbon(curve, width) {
    const n = Math.max(2, Math.ceil(curve.getLength() / .08)), P = curve.getSpacedPoints(n), L = curve.getLength();
    const pos = [], uv = [], idx = [];
    P.forEach((p, k) => {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(n, k + 1)], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
      const nx = -tz / l * width / 2, nz = tx / l * width / 2, v = (k / n) * L / width;
      pos.push(p.x - nx, p.y, p.z - nz, p.x + nx, p.y, p.z + nz); uv.push(0, v, 1, v);
      if (k < n) idx.push(2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3);
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    return geo;
  }
  function clearRoute() { if (!route) return; route.grp.parent?.remove(route.grp); route.grp.traverse(o => o.geometry?.dispose()); route = null; }
  function showRoute(r) {
    clearRoute(); if (!r) return;
    const w = waypoints(r), curve = new THREE.CurvePath();
    // rounded corners so the line turns like someone walking
    let prev = w[0];
    for (let k = 1; k < w.length; k++) {
      const P = w[k];
      if (k === w.length - 1) { curve.add(new THREE.LineCurve3(prev, P)); break; }
      const N = w[k + 1], rad = Math.min(.9, P.distanceTo(prev) / 2, P.distanceTo(N) / 2);
      const p1 = P.clone().add(prev.clone().sub(P).setLength(rad)), p2 = P.clone().add(N.clone().sub(P).setLength(rad));
      curve.add(new THREE.LineCurve3(prev, p1)); curve.add(new THREE.QuadraticBezierCurve3(p1, P, p2)); prev = p2;
    }
    const grp = new THREE.Group(), o = roomObj.get(r);
    const halo = new THREE.Mesh(ribbon(curve, .78), haloMat); halo.position.y = -.004; halo.renderOrder = 2;
    const line = new THREE.Mesh(ribbon(curve, .5), pathMat); line.renderOrder = 3;
    const end = w[w.length - 1], st = w[0];
    const ring = new THREE.Mesh(new THREE.RingGeometry(.42, .62, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(end.x, PY + .02, end.z); ring.renderOrder = 4;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.36, 32), startMat); dot.rotation.x = -Math.PI / 2; dot.position.set(st.x, PY + .02, st.z); dot.renderOrder = 4;
    const dotRing = new THREE.Mesh(new THREE.RingGeometry(.44, .54, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); dotRing.rotation.x = -Math.PI / 2; dotRing.position.copy(dot.position); dotRing.renderOrder = 4;
    grp.add(halo, line, ring, dot, dotRing); o.g.add(grp);
    const total = line.geometry.index.count, totalH = halo.geometry.index.count;
    route = { grp, line, halo, ring, total, totalH, t0: performance.now() + (reduceMotion ? -1e5 : 650), start: r.floor === 0 ? 'Entrance' : 'Top of the stairs', startP: st };
    line.geometry.setDrawRange(0, 0); halo.geometry.setDrawRange(0, 0);
    startNote.p.copy(st).setY(.9); startNote.g = o.g; startNote.el.textContent = route.start;
  }
  // plain-language steps for the panel
  function stepsFor(r) {
    const o = roomObj.get(r); if (!o) return [];
    const s = [r.floor === 0 ? 'Enter under the arch by the stair tower' : `Go up the stairs to the ${(floorName ? floorName(r.floor) : 'floor ' + r.floor).toLowerCase()}`];
    s.push(o.front ? 'Step onto the gallery beside the courtyard' : 'Cross to the gallery on the far side of the courtyard');
    s.push(`${r.code} is the ${ORD[o.i] || (o.i + 1) + 'th'} door${o.i === 0 ? ', right beside the stairs' : ''}`);
    return s;
  }

  // ---------- HTML labels ----------
  const labels = new Map();
  for (const [r, o] of roomObj) {
    const el = document.createElement('button'); el.className = 'x-lbl'; el.type = 'button';
    el.innerHTML = `<b>${r.code}</b><span>${(r.name || TYPE_NAME[r.type] || 'Room').slice(0, 18)}</span>`;
    el.addEventListener('click', e => { e.stopPropagation(); select(r); onPick?.(r); });
    el.addEventListener('pointerenter', ev => onHover?.(r, ev.clientX, ev.clientY)); el.addEventListener('pointerleave', () => onHover?.(null));
    labelLayer.appendChild(el); labels.set(r, { el, p: new THREE.Vector3(o.cx, WALL_H + .4, o.cz), g: o.g });
  }
  const startNote = { g: null, text: '', p: new THREE.Vector3(), cls: 'start' }; notes.push(startNote);
  for (const n of notes) { const el = document.createElement('span'); el.className = 'x-note' + (n.cls ? ' ' + n.cls : ''); el.textContent = n.text; labelLayer.appendChild(el); n.el = el; }
  const v = new THREE.Vector3();
  function placeLabels() {
    const w = W(), h = H(); labelLayer.classList.toggle('has-sel', !!selected);
    for (const [r, L] of labels) {
      if (L.g !== floors.get(current)) { L.el.style.display = 'none'; continue; }
      v.copy(L.p); v.y += L.g.position.y; v.project(camera); L.el.style.display = '';
      L.el.style.transform = `translate(-50%,-50%) translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px)`;
      L.el.classList.toggle('on', r === selected);
    }
    for (const n of notes) {
      const dup = route && n.text === (route.start === 'Entrance' ? 'Entrance' : 'Stairs');
      if (dup || !n.g || n.g !== floors.get(current) || (n === startNote && !route)) { n.el.style.display = 'none'; continue; }
      v.copy(n.p); v.y += n.g.position.y; v.project(camera); n.el.style.display = '';
      n.el.style.transform = `translate(-50%,-50%) translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px)`;
    }
  }

  // ---------- camera ----------
  let current = null, selected = null, tween = null, running = true, hovered = null;
  const POLAR = .82;   // about 47° down from horizontal
  // On a phone held upright the block is turned so its long side runs up the screen, with the
  // entrance at the bottom: the floor then fills the screen instead of a thin strip.
  const portrait = () => camera.aspect < .85;
  function frameFor(halfW, halfD, cx, cz) {
    if (portrait()) [halfW, halfD] = [halfD, halfW];
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const dW = halfW / (Math.tan(vf) * camera.aspect), dD = halfD * Math.cos(POLAR) / Math.tan(vf) + halfD * Math.sin(POLAR) * .5;
    const d = Math.max(dW * (W() > 760 ? 1.5 : 1.08), dD * 1.3) + 3;
    const p = portrait() ? new THREE.Vector3(cx - Math.sin(POLAR) * d, Math.cos(POLAR) * d, cz) : new THREE.Vector3(cx, Math.cos(POLAR) * d, cz + Math.sin(POLAR) * d);
    return { t: new THREE.Vector3(cx, 0, cz), p, d };
  }
  const wholeFloor = () => frameFor((xEnd - x0) / 2 + 1, (zMax - zMin) / 2 + .5, (x0 + xEnd) / 2, cz0);
  function limits(fr) {
    controls.minDistance = fr.d * .35; controls.maxDistance = fr.d * 1.25;
    const base = portrait() ? -Math.PI / 2 : 0;
    controls.minAzimuthAngle = base - .7; controls.maxAzimuthAngle = base + .7;
  }
  function flyTo(fr, ms = 950) {
    if (reduceMotion) ms = 0;
    limits(wholeFloor());
    tween = { t0: performance.now(), ms, p0: camera.position.clone(), q0: controls.target.clone(), p1: fr.p, q1: fr.t };
  }
  // changing floor: the old floor slides away and the new one settles into place
  let slide = null;
  function showFloor(f, ms) {
    if (!floors.has(f)) f = floorsList[0];
    const first = current == null, prev = current;
    if (slide) { slide.out && (slide.out.visible = false, slide.out.position.y = 0); slide.in.position.y = 0; slide = null; }
    for (const [k, g] of floors) g.visible = k === f || (!first && k === prev && !reduceMotion && prev !== f);
    if (!first && prev !== f && !reduceMotion) {
      const dir = f > prev ? 1 : -1, gi = floors.get(f), go = floors.get(prev);
      gi.position.y = dir * 4.5; slide = { in: gi, out: go, dir, t0: performance.now() };
    }
    current = f;
    const fr = wholeFloor(); limits(fr);
    if (first) { camera.position.copy(fr.p); controls.target.copy(fr.t); tween = null; controls.update(); } else flyTo(fr, ms);
  }
  function select(r, { ms } = {}) {
    if (selected) roomObj.get(selected).sel.visible = false;
    selected = r; showRoute(r);
    if (!r) return;
    if (current !== r.floor) showFloor(r.floor, 0);
    const o = roomObj.get(r); o.sel.visible = true;
    // glide towards the room, keeping its neighbours and the courtyard in view
    // frame the room together with the whole walking line to it
    const bx = new THREE.Box3().setFromPoints(waypoints(r)).expandByPoint(new THREE.Vector3(o.cx - ROOM_W / 2, 0, o.cz - ROOM_D / 2)).expandByPoint(new THREE.Vector3(o.cx + ROOM_W / 2, 0, o.cz + ROOM_D / 2));
    const c = bx.getCenter(new THREE.Vector3()), sz = bx.getSize(new THREE.Vector3());
    const whole = wholeFloor(), near = frameFor(Math.max(ROOM_W * 1.3, sz.x / 2 + 1.5), Math.max(ROOM_D * 1.3, sz.z / 2 + 1.5), c.x, c.z);
    flyTo(near.d < whole.d * .9 ? near : whole, ms);
  }

  // ---------- tapping ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    const b = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - b.left) / b.width) * 2 - 1, -((ev.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables.filter(p => p.parent.visible), false)[0];
    return hit ? hit.object.userData.room : null;
  }
  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; tween = null; });
  el.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
    const r = pick(e); if (r) { select(r); onPick?.(r); }
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = pick(e); if (r !== hovered) { hovered = r; el.style.cursor = r ? 'pointer' : ''; }
    onHover?.(r, e.clientX, e.clientY);
  });
  el.addEventListener('pointerleave', () => onHover?.(null));

  // keep the floor in the part of the screen the panel doesn't cover
  function fit() {
    const w = W(), h = H(); renderer.setSize(w, h); camera.aspect = w / h;
    if (w > 760) camera.setViewOffset(w, h, -212, 0, w, h);
    else camera.setViewOffset(w, h, 0, Math.round(h * .12), w, h);
    camera.updateProjectionMatrix();
    if (current != null && !tween) { if (selected) { select(selected, { ms: 0 }); return; } const fr = wholeFloor(); limits(wholeFloor()); camera.position.copy(fr.p); controls.target.copy(fr.t); }
  }
  fit();
  const ro = new ResizeObserver(fit); ro.observe(host);

  function frame(now) {
    if (!running) return;
    if (tween) {
      const k = tween.ms ? Math.min(1, (now - tween.t0) / tween.ms) : 1, e = easeInOut(k);
      camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.q0, tween.q1, e);
      if (k >= 1) tween = null;
    }
    if (slide) {
      const k = Math.min(1, (now - slide.t0) / 650), e = easeOut(k);
      slide.in.position.y = slide.dir * 4.5 * (1 - e);
      if (slide.out) { slide.out.position.y = -slide.dir * 6 * easeInOut(Math.min(1, k * 1.6)); if (k * 1.6 >= 1) slide.out.visible = false; }
      if (k >= 1) { if (slide.out) slide.out.position.y = 0; slide = null; }
    }
    if (selected) M.sel.opacity = .42 + .16 * Math.sin(now / 380);
    if (route) {
      const k = Math.max(0, Math.min(1, (now - route.t0) / 1100)), e = easeInOut(k);
      route.line.geometry.setDrawRange(0, Math.floor(route.total * e / 6) * 6);
      route.halo.geometry.setDrawRange(0, Math.floor(route.totalH * e / 6) * 6);
      arrows.offset.y = -now / 900;
      const pk = (now / 1300) % 1; route.ring.scale.setScalar(.8 + pk * .9); ringMat.opacity = k < 1 ? 0 : 1 - pk;
    }
    controls.update();
    renderer.render(scene, camera);
    placeLabels();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    floors: floorsList,
    get floor() { return current; },
    overview: () => { if (selected) { roomObj.get(selected).sel.visible = false; selected = null; showRoute(null); } flyTo(wholeFloor()); },
    showFloor: f => { if (selected && selected.floor !== f) { roomObj.get(selected).sel.visible = false; selected = null; showRoute(null); } showFloor(f); },
    steps: r => stepsFor(r),
    select: (r, opt) => select(r, opt),
    intro(room) { showFloor(room ? room.floor : floorsList[0], 0); if (room) setTimeout(() => running && select(room), reduceMotion ? 0 : 400); },
    dispose() {
      running = false; ro.disconnect(); controls.dispose(); labelLayer.remove();
      scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map?.dispose(); x.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
