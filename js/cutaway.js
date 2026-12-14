// Classes shown inside the real building, on the satellite map. The real V Block model steps
// aside and a cut-away of the same block takes its place: the floors below the chosen one are
// solid, the chosen floor is open at sill height with every class laid out where it is, and the
// floors above are a light glass shell so the building keeps its shape. One floor at a time.
// Same controller API as explorer.js, so app.js can use either.
import * as THREE from 'three';

// V Block in its own frame (see vblock.js): x along the road (wing -46 .. gate-end core -1),
// z from the road face 0 back to -38.2; the courtyard is open in the middle.
const SH = 3.4, ST = 4, CUT = 1.25;
const X0 = -46, X1 = -1, Z1 = -38.2;                 // outline
const TX0 = -33.2, TX1 = -27, SL1 = -7.5;            // stair tower, end of the 3-bay slab
const XA = -24.6, XB = -9.9, CQ0 = -18.4, CQ1 = -28.4; // courtyard
const FRONT = [-2.4, -16], BACKR = [-30.8, -38.2];   // room depths: front range, back range
const GAL_F = -17.2, GAL_B = -29.6, CORR_Z = -1.2;   // walking lines: galleries and road-side corridor
const TYPE_NAME = { classroom: 'Lecture room', lab: 'Lab', office: 'Office', toilet: 'Washrooms', store: 'Store', hall: 'Hall', other: 'Room' };
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const GOLD = 0xf3b61f;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function windowTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f1e3bf'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#e2cf9f'; g.fillRect(0, 112, 128, 16);
  g.fillStyle = '#2f343a'; g.fillRect(24, 34, 80, 52);
  g.fillStyle = 'rgba(255,255,255,.18)'; for (let y = 38; y < 86; y += 7) g.fillRect(24, y, 80, 2);
  g.fillStyle = '#d9c79a'; g.fillRect(20, 86, 88, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// a rectangle ring (outer minus courtyard) as a shape in the x/-z plane
function ringShape() {
  const s = new THREE.Shape(); s.moveTo(X0, 0); s.lineTo(X1, 0); s.lineTo(X1, -Z1); s.lineTo(X0, -Z1); s.lineTo(X0, 0);
  const h = new THREE.Path(); h.moveTo(XA, -CQ0); h.lineTo(XA, -CQ1); h.lineTo(XB, -CQ1); h.lineTo(XB, -CQ0); h.lineTo(XA, -CQ0); s.holes.push(h);
  return s;
}

// Where each class sits: front range first, from the stair tower outwards (V21 is the first
// classroom beside the stairs), then the back range. Washrooms/stores take the small end rooms.
function layout(rooms) {
  const front = [], back = [];
  const nF = Math.ceil(rooms.length / 2);
  const fSlots = [[TX1, TX1 + 6.5], [TX1 + 6.5, TX1 + 13], [TX1 + 13, SL1], [SL1, X1], [X0, X0 + 6.4], [X0 + 6.4, TX0]];
  rooms.slice(0, nF).forEach((r, i) => front.push({ r, x0: fSlots[i % 6][0], x1: fSlots[i % 6][1], z0: FRONT[0], z1: FRONT[1], front: true, i }));
  const nB = rooms.length - nF, bw = (X1 - TX0) / Math.max(1, nB);
  rooms.slice(nF).forEach((r, i) => back.push({ r, x0: TX0 + i * bw, x1: TX0 + (i + 1) * bw, z0: BACKR[0], z1: BACKR[1], front: false, i }));
  return [...front, ...back];
}

export function createCutaway({ scene, camera, host, building, model, flyTo, floorName, onPick }) {
  const root = new THREE.Group(); root.position.copy(model.position); root.rotation.copy(model.rotation); scene.add(root);
  const floorsList = [...new Set(building.rooms.map(r => r.floor))].sort((a, b) => a - b);
  const wt = windowTex(); wt.repeat.set(1, 1);
  const M = {
    mass: new THREE.MeshStandardMaterial({ map: wt, roughness: .9 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: .9 }),
    cut: new THREE.MeshStandardMaterial({ color: 0x5f554b, roughness: .8 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xf2e2b8, roughness: .85 }),
    floor: new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: .6 }),
    gallery: new THREE.MeshStandardMaterial({ color: 0xd7cfc1, roughness: .7 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x6f8f45, roughness: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe3ee, roughness: .1, transmission: 0, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }),
    edge: new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 }),
    room: new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: .55 }),
    sel: new THREE.MeshStandardMaterial({ color: GOLD, emissive: 0x5a3c00, roughness: .45 }),
    desk: new THREE.MeshStandardMaterial({ color: 0xe9b43c, roughness: .5 }),
    stair: new THREE.MeshStandardMaterial({ color: 0xcfc5b3, roughness: .6 }),
    path: new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }),
  };
  const box = (g, mat, w, h, d, x, y, z, cast = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const wallSeg = (g, x0, z0, x1, z1, y, h = CUT) => { const L = Math.hypot(x1 - x0, z1 - z0); if (L < .05) return; const along = Math.abs(x1 - x0) > Math.abs(z1 - z0); box(g, M.wall, along ? L : .25, h, along ? .25 : L, (x0 + x1) / 2, y + h / 2, (z0 + z1) / 2); box(g, M.cut, along ? L : .25, .03, along ? .25 : L, (x0 + x1) / 2, y + h + .015, (z0 + z1) / 2, false); };

  // labels
  const layer = document.createElement('div'); layer.className = 'x-labels cut-labels'; host.appendChild(layer);
  const labels = [];

  let floorG = null, current = null, selected = null, rooms = [], route = null;
  const W = () => host.clientWidth, H = () => host.clientHeight;
  function clear() {
    if (floorG) { root.remove(floorG); floorG.traverse(o => o.geometry?.dispose()); floorG = null; }
    layer.innerHTML = ''; labels.length = 0; route = null;
  }
  function build(f) {
    clear();
    const g = floorG = new THREE.Group(); root.add(g);
    const y0 = f * SH;
    // floors below: solid, plastered with windows; a slab cap where the cut floor stands
    if (f > 0) {
      const geo = new THREE.ExtrudeGeometry(ringShape(), { depth: y0, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
      // world-ish UVs on the walls so each storey shows a row of windows
      const p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal;
      for (let i = 0; i < p.count; i++) { const along = Math.abs(n.getX(i)) > .5 ? -p.getZ(i) : p.getX(i); uv.setXY(i, along / 3.2, p.getY(i) / SH); }
      const m = new THREE.Mesh(geo, M.mass); m.castShadow = m.receiveShadow = true; g.add(m);
    }
    // the open floor: slab, galleries round the courtyard, the courtyard below
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape(), { depth: .3, bevelEnabled: false }).rotateX(-Math.PI / 2), M.cap);
    slab.position.y = y0 - .3; slab.receiveShadow = slab.castShadow = true; g.add(slab);
    box(g, M.grass, XB - XA, .05, CQ0 - CQ1, (XA + XB) / 2, .03, (CQ0 + CQ1) / 2, false);
    box(g, M.gallery, XB - XA + 4.8, .04, 2.4, (XA + XB) / 2, y0 + .02, GAL_F, false);
    box(g, M.gallery, XB - XA + 4.8, .04, 2.4, (XA + XB) / 2, y0 + .02, GAL_B, false);
    box(g, M.gallery, X1 - X0, .04, 2.4, (X0 + X1) / 2, y0 + .02, CORR_Z, false);
    for (const [x0, z0, x1, z1] of [[XA, CQ0, XB, CQ0], [XA, CQ1, XB, CQ1], [XA, CQ0, XA, CQ1], [XB, CQ0, XB, CQ1]]) if (f > 0) wallSeg(g, x0, z0, x1, z1, y0, 1.0);
    // outer walls cut at sill height
    for (const [x0, z0, x1, z1] of [[X0, 0, X1, 0], [X1, 0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, 0]]) wallSeg(g, x0, z0, x1, z1, y0, CUT);
    // stair tower with its flights
    wallSeg(g, TX0, -2.4, TX0, FRONT[1], y0); wallSeg(g, TX1, -2.4, TX1, FRONT[1] + 1.4, y0);
    for (let i = 0; i < 9; i++) { box(g, M.stair, 1.6, .16 * (i + 1), .3, TX0 + 1.6, y0 + .08 * (i + 1), -4 - i * .3); box(g, M.stair, 1.6, .16 * (9 - i), .3, TX1 - 1.6, y0 + .08 * (9 - i), -4 - i * .3); }
    // floors above: a glass shell with crisp edges, so the block keeps its shape
    const above = (ST - f - 1) * SH + (SH - CUT);
    if (above > .1) {
      const gg = new THREE.ExtrudeGeometry(ringShape(), { depth: above, bevelEnabled: false }); gg.rotateX(-Math.PI / 2);
      const shell = new THREE.Mesh(gg, M.glass); shell.position.y = y0 + CUT; shell.renderOrder = 5; g.add(shell);
      const ed = new THREE.LineSegments(new THREE.EdgesGeometry(gg, 30), M.edge); ed.position.y = y0 + CUT; g.add(ed);
    }
    // the classes
    rooms = layout(building.rooms.filter(r => r.floor === f));
    const desks = [];
    for (const o of rooms) {
      const cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2, w = o.x1 - o.x0, d = Math.abs(o.z1 - o.z0);
      o.tile = box(g, M.room, w - .3, .06, d - .3, cx, y0 + .05, cz, false); o.tile.userData.room = o.r;
      wallSeg(g, o.x0, o.z0, o.x0, o.z1, y0); wallSeg(g, o.x1, o.z0, o.x1, o.z1, y0);
      // wall to the gallery / corridor with a door gap near the stairs end
      const zg = o.front ? o.z1 : o.z0, dx = o.x0 + .9;
      if (!(o.x0 < TX0 || o.x0 >= SL1)) { wallSeg(g, o.x0, zg, dx, zg, y0); wallSeg(g, dx + 1.1, zg, o.x1, zg, y0); }
      else { const zc = o.front ? o.z0 : o.z1; wallSeg(g, o.x0, zc, dx, zc, y0); wallSeg(g, dx + 1.1, zc, o.x1, zc, y0); wallSeg(g, o.x0, zg, o.x1, zg, y0); }
      o.door = new THREE.Vector3(dx + .55, y0 + .12, (o.x0 < TX0 || o.x0 >= SL1) ? (o.front ? o.z0 : o.z1) : zg);
      if (o.r.type === 'classroom' || o.r.type === 'lab' || o.r.type === 'hall')
        for (let a = 0; a < Math.floor((w - 2) / 1.05); a++) for (let b = 0; b < Math.floor((d - 2.4) / 1.3); b++) desks.push([o.x0 + 1.3 + a * 1.05, y0 + .76, Math.max(o.z0, o.z1) - 1.6 - b * 1.3]);
      // label
      const el = document.createElement('button'); el.type = 'button'; el.className = 'x-lbl';
      el.innerHTML = `<b>${o.r.code}</b><span>${(o.r.name || TYPE_NAME[o.r.type] || 'Room').slice(0, 18)}</span>`;
      el.addEventListener('click', e => { e.stopPropagation(); select(o.r); onPick?.(o.r); });
      layer.appendChild(el); labels.push({ el, o, p: new THREE.Vector3(cx, y0 + CUT + .6, cz) });
    }
    if (desks.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .05, .45), M.desk, desks.length), m4 = new THREE.Matrix4();
      desks.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); im.setMatrixAt(i, m4); }); im.castShadow = true; g.add(im);
    }
    const note = document.createElement('span'); note.className = 'x-note in'; note.textContent = f === 0 ? 'Entrance' : 'Stairs';
    layer.appendChild(note); labels.push({ el: note, p: new THREE.Vector3((TX0 + TX1) / 2, y0 + 1.6, -6) });
  }

  function showRoute(o) {
    if (route) { floorG.remove(route); route.geometry.dispose(); route = null; }
    if (!o) return;
    const y = o.door.y, sx = (TX0 + TX1) / 2, pts = [new THREE.Vector3(sx, y, -6)];
    if (o.x0 < TX0 || o.x0 >= SL1) pts.push(new THREE.Vector3(sx, y, CORR_Z), new THREE.Vector3(o.door.x, y, CORR_Z));
    else { const gz = o.front ? GAL_F : GAL_B; pts.push(new THREE.Vector3(sx, y, -15), new THREE.Vector3(TX1 + .6, y, gz), new THREE.Vector3(o.door.x, y, gz)); }
    pts.push(o.door.clone(), o.door.clone().setZ(o.door.z + (o.front ? 1.4 : -1.4) * ((o.x0 < TX0 || o.x0 >= SL1) ? -1 : 1)));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1);
    route = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, .16, 8, false), M.path); route.userData.t0 = performance.now(); route.geometry.setDrawRange(0, 0);
    floorG.add(route);
  }

  function select(r) {
    selected = r;
    for (const o of rooms) o.tile.material = o.r === r ? M.sel : M.room;
    const o = rooms.find(x => x.r === r); showRoute(o);
  }
  function frameFloor(f, ms) {
    const c = new THREE.Vector3((X0 + X1) / 2, f * SH, Z1 / 2); root.localToWorld(c);
    flyTo(c, 78, 215, 52, ms);
  }
  function showFloor(f, ms = 1100) {
    if (!floorsList.includes(f)) f = floorsList[0];
    current = f; build(f); frameFloor(f, ms);
    if (selected && selected.floor === f) select(selected); else selected = null;
  }

  // per frame: labels follow the camera, the route draws itself in, the chosen class pulses
  const v = new THREE.Vector3();
  let raf = 0, alive = true;
  (function tick(now) {
    if (!alive) return; raf = requestAnimationFrame(tick);
    const w = W(), h = H();
    for (const L of labels) {
      v.copy(L.p); root.localToWorld(v); v.project(camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      L.el.style.display = vis ? '' : 'none';
      if (vis) L.el.style.transform = `translate(-50%,-50%) translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px)`;
      if (L.o) L.el.classList.toggle('on', L.o.r === selected);
    }
    layer.classList.toggle('has-sel', !!selected);
    if (route) { const k = Math.min(1, (now - route.userData.t0 - 500) / 1000); if (k > 0) route.geometry.setDrawRange(0, Math.floor(route.geometry.index.count * ease(k) / 3) * 3); }
    if (selected) M.sel.emissiveIntensity = .7 + .5 * Math.sin(now / 300);
  })(performance.now());

  model.visible = false;
  return {
    floors: floorsList,
    get floor() { return current; },
    showFloor: f => showFloor(f),
    select: r => { if (!r) { select(null); return; } if (r.floor !== current) showFloor(r.floor); select(r); },
    overview: () => { select(null); frameFloor(current); },
    intro(room) { showFloor(room ? room.floor : floorsList[0]); if (room) select(room); },
    steps(r) {
      const o = layout(building.rooms.filter(x => x.floor === r.floor)).find(x => x.r === r); if (!o) return [];
      const end = o.x0 < TX0 || o.x0 >= SL1;
      return [r.floor === 0 ? 'Enter under the arch by the stair tower' : `Go up the stairs to the ${floorName(r.floor).toLowerCase()}`,
        end ? 'Walk along the corridor on the road side' : (o.front ? 'Step onto the gallery beside the courtyard' : 'Cross to the gallery on the far side of the courtyard'),
        `${r.code} is the ${ORD[o.i] || (o.i + 1) + 'th'} door${o.front && o.i === 0 ? ', right beside the stairs' : ''}`];
    },
    pick(ray) { const hit = ray.intersectObjects(rooms.map(o => o.tile), false)[0]; return hit ? hit.object.userData.room : null; },
    dispose() { alive = false; cancelAnimationFrame(raf); clear(); layer.remove(); root.removeFromParent(); model.visible = true; Object.values(M).forEach(m => { m.map?.dispose(); m.dispose(); }); },
  };
}
