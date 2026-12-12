// 3D building explorer: stacked, exploded floors with clickable rooms,
// a hover tooltip and a camera that flies to a "view from the doorway".
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/jsm/controls/OrbitControls.js';

const ROOM_W = 7, ROOM_D = 6, CORR = 2.8, WALL_H = 1.35, SLAB = 0.3, FLOOR_H = 3.4, GAP = 5.6, STAIR_W = 4.5;
const TYPE_COLOR = { classroom: 0xf4efe6, lab: 0xdce9f2, office: 0xece4f3, toilet: 0xe3eeea, store: 0xeceae6, hall: 0xf6e9d8, other: 0xefefef };
const GOLD = 0xf3b61f, WINE = 0x6d1a2a;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function labelTexture(code, sub, hit) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = hit ? '#f3b61f' : 'rgba(23,20,26,.86)';
  const r = 26; g.beginPath(); g.roundRect(8, 14, 240, 100, r); g.fill();
  g.fillStyle = hit ? '#2b1e00' : '#fff'; g.textAlign = 'center';
  g.font = '800 46px "Plus Jakarta Sans", system-ui, sans-serif'; g.fillText(code, 128, 64);
  g.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif'; g.globalAlpha = .85; g.fillText(sub.slice(0, 18), 128, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function floorTexture(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#6d1a2a'; g.beginPath(); g.roundRect(4, 8, 504, 80, 40); g.fill();
  g.fillStyle = '#fff'; g.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 63);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createExplorer({ host, building, floorName, onPick, onHover }) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9edf2);
  scene.fog = new THREE.Fog(0xe9edf2, 120, 260);
  const camera = new THREE.PerspectiveCamera(42, W() / H(), 0.3, 600);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.maxPolarAngle = Math.PI * .49; controls.minDistance = 4; controls.maxDistance = 160;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6bb, 1.6));
  const sun = new THREE.DirectionalLight(0xfff3df, 2.2);
  sun.position.set(-40, 70, 30); sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 220 });
  sun.shadow.bias = -0.0005; scene.add(sun);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 64), new THREE.MeshStandardMaterial({ color: 0xdcd8cf, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0xcfd7c4, roughness: 1 }));
  pad.rotation.x = -Math.PI / 2; pad.receiveShadow = true; scene.add(pad);

  // ----- layout -----
  const floorsList = [...new Set(building.rooms.map(r => r.floor))].sort((a, b) => a - b);
  const byFloor = new Map(floorsList.map(f => [f, building.rooms.filter(r => r.floor === f)]));
  const cols = Math.max(1, ...floorsList.map(f => Math.ceil(byFloor.get(f).length / 2)));
  const lenX = STAIR_W + cols * ROOM_W, lenZ = ROOM_D * 2 + CORR;
  const x0 = -lenX / 2;
  pad.scale.setScalar(Math.max(lenX, lenZ) * .9);

  const floors = new Map(); // f -> { group, mats:[], baseY }
  const pickables = [];
  const roomObj = new Map(); // room -> { tile, door, label, center, doorPos, floorGroup }
  const deskGeo = new THREE.BoxGeometry(1.15, .07, .55), legGeo = new THREE.BoxGeometry(1.0, .7, .06), chairGeo = new THREE.BoxGeometry(.5, .45, .45), boardGeo = new THREE.BoxGeometry(3.6, 1.1, .08);

  for (const f of floorsList) {
    const group = new THREE.Group(); group.userData.floor = f; scene.add(group);
    const mats = [];
    const M = (opts) => { const m = new THREE.MeshStandardMaterial({ roughness: .85, ...opts, transparent: true }); mats.push(m); return m; };
    const slabMat = M({ color: 0xe6e0d6 }), wallMat = M({ color: 0xfbfaf7 }), stairMat = M({ color: 0xd2cabd }), deskMat = M({ color: 0x9a7b5b }), boardMat = M({ color: 0x24433a });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(lenX + .6, SLAB, lenZ + .6), slabMat);
    slab.position.y = -SLAB / 2; slab.receiveShadow = true; slab.castShadow = true; group.add(slab);
    // corridor strip
    const corr = new THREE.Mesh(new THREE.BoxGeometry(lenX - STAIR_W, .02, CORR), M({ color: 0xd9d1c3 }));
    corr.position.set(x0 + STAIR_W + (lenX - STAIR_W) / 2, .01, 0); corr.receiveShadow = true; group.add(corr);
    // stairs: little stepped block
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(STAIR_W - .6, .2 * (i + 1), lenZ / 6 - .05), stairMat);
      s.position.set(x0 + STAIR_W / 2, .1 * (i + 1), -lenZ / 2 + lenZ / 12 + i * lenZ / 6); s.castShadow = s.receiveShadow = true; group.add(s);
    }
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: floorTexture(floorName(f)), depthTest: false, transparent: true }));
    fl.scale.set(7.5, 1.4, 1); fl.position.set(x0 - 4.8, 1.2, 0); fl.renderOrder = 5; group.add(fl);
    mats.push(fl.material);

    const rooms = byFloor.get(f), top = Math.ceil(rooms.length / 2);
    const desks = [];
    rooms.forEach((r, idx) => {
      const row = idx < top ? 0 : 1, i = row ? idx - top : idx;
      const cx = x0 + STAIR_W + i * ROOM_W + ROOM_W / 2, side = row ? 1 : -1, cz = side * (CORR / 2 + ROOM_D / 2);
      const rg = new THREE.Group(); rg.position.set(cx, 0, cz); group.add(rg);
      const tileMat = M({ color: TYPE_COLOR[r.type] || TYPE_COLOR.other });
      const tile = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - .15, .06, ROOM_D - .15), tileMat);
      tile.position.y = .03; tile.receiveShadow = true; rg.add(tile);
      const wall = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), wallMat); m.position.set(x, WALL_H / 2, z); m.castShadow = m.receiveShadow = true; rg.add(m); return m; };
      const t = .18, hw = ROOM_W / 2, hd = ROOM_D / 2;
      wall(ROOM_W, t, 0, side * hd);               // outer wall
      wall(t, ROOM_D, -hw, 0); wall(t, ROOM_D, hw, 0); // side walls
      // corridor wall with a door gap near the left end
      const doorW = 1.3, doorX = -hw + 1.6;
      wall(doorX - doorW / 2 + hw, t, (-hw + doorX - doorW / 2) / 2, -side * hd);
      wall(hw - (doorX + doorW / 2), t, (doorX + doorW / 2 + hw) / 2, -side * hd);
      const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, .05, .5), M({ color: WINE, emissive: 0x000000 }));
      door.position.set(doorX, .07, -side * hd); rg.add(door);
      // furniture
      if (r.type === 'classroom' || r.type === 'hall') {
        for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) desks.push({ x: cx - 2.2 + a * 1.45, z: cz + side * (-1.0 + b * 1.25), side: -side });
        const board = new THREE.Mesh(boardGeo, boardMat); board.position.set(0, 1.0, side * (hd - .14)); rg.add(board);
      } else if (r.type === 'lab') {
        for (let b = 0; b < 2; b++) { const m = new THREE.Mesh(new THREE.BoxGeometry(5, .8, .8), deskMat); m.position.set(0, .4, side * (-1.2 + b * 2)); m.castShadow = true; rg.add(m); }
      } else if (r.type === 'office') {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, .75, .9), deskMat); m.position.set(1, .38, side * 1.2); m.castShadow = true; rg.add(m);
      }
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(r.code, r.name || r.type, false), depthTest: false, transparent: true }));
      label.scale.set(3.4, 1.7, 1); label.position.set(0, WALL_H + 1.3, 0); label.renderOrder = 6; rg.add(label); mats.push(label.material);
      for (const o of [tile]) { o.userData.room = r; pickables.push(o); }
      rg.traverse(o => { if (o.isMesh) { o.userData.room = r; if (!pickables.includes(o)) pickables.push(o); } });
      roomObj.set(r, { tile, door, label, rg, group, side, doorLocal: new THREE.Vector3(doorX, 0, -side * hd) });
    });
    if (desks.length) {
      const chairMat = M({ color: 0x2f4f7f }), legMat = M({ color: 0x5b4a3a });
      const add = (geo, mat, dy, dz) => {
        const inst = new THREE.InstancedMesh(geo, mat, desks.length), m4 = new THREE.Matrix4();
        desks.forEach((p, i) => { m4.makeTranslation(p.x, dy, p.z + dz * p.side); inst.setMatrixAt(i, m4); });
        inst.castShadow = true; inst.receiveShadow = true; group.add(inst);
      };
      add(deskGeo, deskMat, .74, 0); add(legGeo, legMat, .37, .2); add(chairGeo, chairMat, .23, .55);
    }
    floors.set(f, { group, mats });
  }

  // ----- state & animation -----
  let explode = 0, explodeTarget = 1, focusFloor = null, selected = null, hovered = null, tween = null, running = true;
  const fade = new Map(floorsList.map(f => [f, 1]));
  function layoutFloors() {
    floorsList.forEach((f, i) => {
      const { group } = floors.get(f);
      group.position.y = i * (FLOOR_H + GAP * explode);
    });
  }
  function setOpacity(f, a) {
    for (const m of floors.get(f).mats) { m.opacity = a; m.depthWrite = a > .6; }
    floors.get(f).group.visible = a > .02;
  }
  function flyTo(pos, target, ms = 1300) {
    if (reduceMotion) ms = 0;
    tween = { t0: performance.now(), ms, p0: camera.position.clone(), q0: controls.target.clone(), p1: pos, q1: target };
  }
  const centerY = () => (floorsList.length - 1) * (FLOOR_H + GAP) / 2;
  function overview(ms) {
    focusFloor = null; explodeTarget = 1;
    const d = (Math.max(lenX, 30) * 1.25 + floorsList.length * 4) * (camera.aspect < 1 ? .8 / camera.aspect : 1);
    flyTo(new THREE.Vector3(d * .7, centerY() + d * .42, d * .85), new THREE.Vector3(0, centerY() - 1, 0), ms);
  }
  function floorY(f) { return floorsList.indexOf(f) * (FLOOR_H + GAP); }
  function showFloor(f, ms) {
    focusFloor = f; explodeTarget = 1;
    const y = floorY(f), d = Math.max(lenX, 24) * .95 * (camera.aspect < 1 ? .75 / camera.aspect : 1);
    flyTo(new THREE.Vector3(d * .35, y + d * .75, d * .62), new THREE.Vector3(0, y, 0), ms);
  }
  function doorwayView(r, ms) {
    const o = roomObj.get(r); focusFloor = r.floor; explodeTarget = 1; o.label.visible = false;
    const y = floorY(r.floor);
    const door = o.rg.position.clone().add(o.doorLocal); door.y = y;
    const inward = new THREE.Vector3(0, 0, o.side); // from corridor into room
    const k = camera.aspect < 1 ? 1.9 : 1;
    const cam = door.clone().addScaledVector(inward, -4.2 * k).add(new THREE.Vector3(2.4, 3.6 * k, 0));
    const look = o.rg.position.clone(); look.y = y + .4; look.addScaledVector(inward, .4);
    flyTo(cam, look, ms);
  }

  function paintRoom(r, on) {
    const o = roomObj.get(r); if (!o) return;
    o.tile.material.color.setHex(on ? GOLD : (TYPE_COLOR[r.type] || TYPE_COLOR.other));
    o.door.material.color.setHex(on ? GOLD : WINE);
    o.door.material.emissive.setHex(on ? 0x6b4a00 : 0);
    o.label.material.map.dispose(); o.label.material.map = labelTexture(r.code, r.name || r.type, on); o.label.material.needsUpdate = true;
    o.label.scale.set(on ? 4.2 : 3.4, on ? 2.1 : 1.7, 1);
  }
  function select(r, { view = 'door', ms } = {}) {
    if (selected) { paintRoom(selected, false); roomObj.get(selected).label.visible = true; }
    selected = r;
    if (r) { paintRoom(r, true); view === 'door' ? doorwayView(r, ms) : showFloor(r.floor, ms); }
  }

  // ----- picking -----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    const b = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - b.left) / b.width) * 2 - 1, -((ev.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables.filter(p => p.parent?.parent?.visible !== false), false);
    for (const h of hits) { const r = h.object.userData.room; if (r && (focusFloor == null || r.floor === focusFloor || fade.get(r.floor) > .5)) return r; }
    return null;
  }
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; tween = null; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = pick(e); if (r) { select(r); onPick?.(r); }
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = pick(e);
    if (r !== hovered) { hovered = r; renderer.domElement.style.cursor = r ? 'pointer' : ''; }
    onHover?.(r, e.clientX, e.clientY);
  });
  renderer.domElement.addEventListener('pointerleave', () => onHover?.(null));

  // keep the building centred in the part of the screen the panel doesn't cover
  function fit() {
    renderer.setSize(W(), H()); camera.aspect = W() / H();
    const w = W(), h = H();
    if (w > 760) camera.setViewOffset(w, h, -212, 0, w, h);
    else camera.setViewOffset(w, h, 0, Math.round(h * .12), w, h);
    camera.updateProjectionMatrix();
  }
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(host);

  // start: stacked, seen from afar, then explode
  explode = 0; layoutFloors();
  const d0 = Math.max(lenX, 30) * 2.2;
  camera.position.set(d0 * .5, d0 * .9, d0 * .7); controls.target.set(0, 3, 0);

  let last = performance.now();
  function frame(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    explode += (explodeTarget - explode) * Math.min(1, dt * (reduceMotion ? 60 : 3.2));
    layoutFloors();
    for (const f of floorsList) {
      const want = focusFloor == null || f === focusFloor ? 1 : (f > focusFloor ? 0 : .12);
      const v = fade.get(f) + (want - fade.get(f)) * Math.min(1, dt * 5); fade.set(f, v); setOpacity(f, v);
    }
    if (tween) {
      const k = tween.ms ? Math.min(1, (now - tween.t0) / tween.ms) : 1, e = easeInOut(k);
      camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.q0, tween.q1, e);
      if (k >= 1) tween = null;
    }
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    floors: floorsList,
    overview: () => { if (selected) roomObj.get(selected).label.visible = true; overview(); },
    showFloor: f => { if (selected) roomObj.get(selected).label.visible = true; showFloor(f); },
    select: (r, opt) => select(r, opt),
    intro(room) {
      overview(reduceMotion ? 0 : 1600);
      if (room) setTimeout(() => running && select(room), reduceMotion ? 0 : 1700);
    },
    dispose() {
      running = false; ro.disconnect(); controls.dispose();
      scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map?.dispose(); x.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
