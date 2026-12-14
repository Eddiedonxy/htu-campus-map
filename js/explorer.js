// Room finder: one floor at a time, seen from above like a plan, laid out the way V Block is
// built (IMG_3845-3848): rooms in a front range (road side) and a back range, both opening onto
// galleries round an open courtyard, with the stair tower and entrance at the left end.
// Each room is one big tile with its number printed on it, so labels never overlap and the
// whole tile is the tap target. No free orbiting: the camera only frames the floor or a room.
import * as THREE from 'three';

const ROOM_W = 7, ROOM_D = 6.5, GAL = 2.4, CY = 7, STAIR_W = 5, ROAD = 2.4;
const TYPE_COLOR = { classroom: 0xf6f1e7, lab: 0xdde9f3, office: 0xece4f3, toilet: 0xe2eee9, store: 0xeceae6, hall: 0xf6e9d8, other: 0xefefef };
const TYPE_NAME = { classroom: 'Lecture room', lab: 'Lab', office: 'Office', toilet: 'Washrooms', store: 'Store', hall: 'Hall', other: 'Room' };
const GOLD = 0xf3b61f, WINE = 0x6d1a2a;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function tileTexture(code, sub, on) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 470;
  const g = c.getContext('2d');
  g.fillStyle = on ? '#2b1e00' : '#1d1a1f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 150px "Plus Jakarta Sans", system-ui, sans-serif'; g.fillText(code, 256, 205);
  g.font = '600 44px "Plus Jakarta Sans", system-ui, sans-serif'; g.globalAlpha = .7; g.fillText(sub.slice(0, 20), 256, 320);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function noteTexture(text, color = '#6b6460') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 46px "Plus Jakarta Sans", system-ui, sans-serif'; g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function createExplorer({ host, building, floorName, onPick, onHover }) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9edf2);
  const camera = new THREE.PerspectiveCamera(36, 1, .5, 800);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d0c4, 2.2));
  const sun = new THREE.DirectionalLight(0xfff3df, 1.2); sun.position.set(-20, 60, 30); scene.add(sun);

  // ----- layout of one floor -----
  const floorsList = [...new Set(building.rooms.map(r => r.floor))].sort((a, b) => a - b);
  const byFloor = new Map(floorsList.map(f => [f, building.rooms.filter(r => r.floor === f)]));
  const cols = Math.max(2, ...floorsList.map(f => Math.ceil(byFloor.get(f).length / 2)));
  const lenX = STAIR_W + cols * ROOM_W + 2;
  const x0 = -lenX / 2, xr = x0 + STAIR_W;                 // rooms start right of the stair tower
  const zFrontRooms = CY / 2 + GAL, zBackRooms = -(CY / 2 + GAL);
  const lenZ = 2 * (CY / 2 + GAL + ROOM_D) + ROAD;
  const zMid = ROAD / 2;                                   // plan centre (road corridor adds depth at the front)

  const floors = new Map(), pickables = [], roomObj = new Map();
  const box = (g, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const flatText = (g, tex, w, h, x, z, y = .09) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); g.add(m); return m; };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
  const slabM = mat(0xddd6ca), galM = mat(0xcfc6b6), courtM = mat(0xb9c79f), wallM = mat(0xfbfaf6), stairM = mat(0xc9bfae), roadM = mat(0xd6cebf);

  for (const f of floorsList) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    box(g, slabM, lenX + .6, .3, lenZ + .6, 0, -.15, 0);
    // courtyard (open, seen below), galleries, the road-side corridor
    box(g, courtM, lenX - STAIR_W - 2.4, .04, CY, (xr + lenX / 2) / 2 + .2, .02, 0);
    flatText(g, noteTexture('Open courtyard', '#5a6b48'), 9, 1.7, (xr + lenX / 2) / 2, 0);
    for (const z of [CY / 2 + GAL / 2, -CY / 2 - GAL / 2]) box(g, galM, lenX - STAIR_W, .05, GAL, (xr + lenX / 2) / 2, .03, z);
    flatText(g, noteTexture('Gallery'), 4.5, .85, xr + 3, CY / 2 + GAL / 2);
    box(g, roadM, lenX - STAIR_W, .05, ROAD, (xr + lenX / 2) / 2, .03, zFrontRooms + ROOM_D + ROAD / 2);
    flatText(g, noteTexture('Road side corridor'), 6.5, 1.2, (xr + lenX / 2) / 2, zFrontRooms + ROOM_D + ROAD / 2);
    // stair tower and entrance at the left end
    const stair = box(g, stairM, STAIR_W - .4, .25, lenZ - 1, x0 + STAIR_W / 2, .12, 0);
    for (let i = 0; i < 7; i++) box(g, mat(0xb8ad9a), STAIR_W - 1.4, .02, .08, x0 + STAIR_W / 2, .26, -lenZ / 2 + 3 + i * .55);
    flatText(g, noteTexture('Stairs'), 4.2, .8, x0 + STAIR_W / 2, -2, .27);
    flatText(g, noteTexture('Entrance', '#6d1a2a'), 4.4, .82, x0 + STAIR_W / 2, lenZ / 2 - 1.2, .27);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.1, 3), mat(WINE)); arrow.rotation.x = -Math.PI / 2; arrow.position.set(x0 + STAIR_W / 2, .35, lenZ / 2 - 2.4); g.add(arrow);
    stair.userData.none = true;

    const rooms = byFloor.get(f), top = Math.ceil(rooms.length / 2);
    rooms.forEach((r, idx) => {
      // first half of the list goes in the front range, from the stair tower outwards (V21 is the
      // first classroom beside the stairs on the second floor)
      const front = idx < top, i = front ? idx : idx - top;
      const cx = xr + i * ROOM_W + ROOM_W / 2, cz = front ? zFrontRooms + ROOM_D / 2 : zBackRooms - ROOM_D / 2;
      const tileMat = mat(TYPE_COLOR[r.type] || TYPE_COLOR.other);
      const tile = box(g, tileMat, ROOM_W - .3, .12, ROOM_D - .3, cx, .06, cz);
      tile.userData.room = r; pickables.push(tile);
      // low walls, with a door gap onto the gallery
      const hw = ROOM_W / 2, hd = ROOM_D / 2, t = .16, wh = .55, gz = front ? cz - hd : cz + hd, oz = front ? cz + hd : cz - hd;
      box(g, wallM, ROOM_W, wh, t, cx, wh / 2, oz);
      box(g, wallM, t, wh, ROOM_D, cx - hw, wh / 2, cz); box(g, wallM, t, wh, ROOM_D, cx + hw, wh / 2, cz);
      const dx = cx - hw + 1.6, dw = 1.4;
      box(g, wallM, dx - dw / 2 - (cx - hw), wh, t, (cx - hw + dx - dw / 2) / 2, wh / 2, gz);
      box(g, wallM, cx + hw - (dx + dw / 2), wh, t, (dx + dw / 2 + cx + hw) / 2, wh / 2, gz);
      const door = box(g, mat(WINE), dw, .06, .5, dx, .14, gz);
      const label = flatText(g, tileTexture(r.code, r.name || TYPE_NAME[r.type] || 'Room', false), ROOM_W - 1, (ROOM_W - 1) * 470 / 512, cx, cz, .14);
      label.userData.room = r; pickables.push(label);
      roomObj.set(r, { tile, door, label, cx, cz, front });
    });
    floors.set(f, g);
  }

  // ----- camera framing -----
  let current = null, selected = null, hovered = null, tween = null, running = true;
  const look = new THREE.Vector3();
  function frameFor(halfW, halfD, cx, cz) {
    // camera tilted ~62° down from the front, far enough to fit halfW x halfD on screen
    const tilt = 62 * Math.PI / 180, vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const dW = halfW / (Math.tan(vf) * camera.aspect), dD = halfD / Math.tan(vf) * 1.05;
    const d = Math.max(dW, dD) + 4;
    return { p: new THREE.Vector3(cx, Math.sin(tilt) * d, cz + Math.cos(tilt) * d), t: new THREE.Vector3(cx, 0, cz) };
  }
  function flyTo(f, ms = 900) {
    if (reduceMotion) ms = 0;
    tween = { t0: performance.now(), ms, p0: camera.position.clone(), q0: look.clone(), p1: f.p, q1: f.t };
  }
  function showFloor(f, ms) {
    if (!floors.has(f)) f = floorsList[0];
    for (const [k, g] of floors) g.visible = k === f;
    const first = current == null; current = f;
    const fr = frameFor(lenX / 2 + 1, lenZ / 2 + 1, 0, 0);
    if (first) { camera.position.copy(fr.p); look.copy(fr.t); tween = null; } else flyTo(fr, ms);
  }
  function paint(r, on) {
    const o = roomObj.get(r); if (!o) return;
    o.tile.material.color.setHex(on ? GOLD : (TYPE_COLOR[r.type] || TYPE_COLOR.other));
    o.door.material.color.setHex(on ? GOLD : WINE);
    o.label.material.map.dispose(); o.label.material.map = tileTexture(r.code, r.name || TYPE_NAME[r.type] || 'Room', on); o.label.material.needsUpdate = true;
  }
  function select(r, { ms } = {}) {
    if (selected) paint(selected, false);
    selected = r;
    if (!r) return;
    if (current !== r.floor) showFloor(r.floor, 0);
    paint(r, true);
    // keep the whole floor in view: the gold tile shows where the room is
    flyTo(frameFor(lenX / 2 + 1, lenZ / 2 + 1, 0, 0), ms);
  }

  // ----- tapping and hovering -----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev) {
    const b = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - b.left) / b.width) * 2 - 1, -((ev.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables.filter(p => p.parent.visible), false)[0];
    return hit ? hit.object.userData.room : null;
  }
  let down = null;
  const el = renderer.domElement; el.style.touchAction = 'none';
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return;
    const r = pick(e); if (r) { select(r); onPick?.(r); }
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = pick(e);
    if (r !== hovered) { hovered = r; el.style.cursor = r ? 'pointer' : ''; }
    onHover?.(r, e.clientX, e.clientY);
  });
  el.addEventListener('pointerleave', () => onHover?.(null));

  // keep the plan in the part of the screen the panel doesn't cover
  function fit() {
    const w = W(), h = H(); renderer.setSize(w, h); camera.aspect = w / h;
    if (w > 760) camera.setViewOffset(w, h, -212, 0, w, h);
    else camera.setViewOffset(w, h, 0, Math.round(h * .1), w, h);
    camera.updateProjectionMatrix();
    if (current != null && !tween) { const fr = frameFor(lenX / 2 + 1, lenZ / 2 + 1, 0, 0); camera.position.copy(fr.p); look.copy(fr.t); }
  }
  fit();
  const ro = new ResizeObserver(fit); ro.observe(host);

  function frame(now) {
    if (!running) return;
    if (tween) {
      const k = tween.ms ? Math.min(1, (now - tween.t0) / tween.ms) : 1, e = easeInOut(k);
      camera.position.lerpVectors(tween.p0, tween.p1, e); look.lerpVectors(tween.q0, tween.q1, e);
      if (k >= 1) tween = null;
    }
    camera.lookAt(look);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    floors: floorsList,
    get floor() { return current; },
    overview: () => showFloor(current ?? floorsList[0]),
    showFloor: f => { if (selected && selected.floor !== f) { paint(selected, false); selected = null; } showFloor(f); },
    select: (r, opt) => select(r, opt),
    intro(room) { showFloor(room ? room.floor : floorsList[0], 0); if (room) select(room, { ms: reduceMotion ? 0 : 900 }); },
    dispose() {
      running = false; ro.disconnect();
      scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map?.dispose(); x.dispose(); }); });
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
