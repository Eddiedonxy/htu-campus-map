// Detailed models: G. M. Afeti Auditorium, the main gate, boundary walls with railings.
import * as THREE from 'three';
import { Builder, windowUnit, grille, louvre, textTexture } from './kit.js';

function glassBlockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#e9efee'; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) for (let y = 0; y < 128; y += 16) {
    const gr = g.createLinearGradient(x, y, x + 16, y + 16); gr.addColorStop(0, '#b8d3dc'); gr.addColorStop(.5, '#d9e9ee'); gr.addColorStop(1, '#9fbfcb');
    g.fillStyle = gr; g.fillRect(x + 1.5, y + 1.5, 13, 13);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// ---------- G. M. Afeti Auditorium ----------
// Local frame: front (pediment, portico) at z = 0 facing +z, width along x from -20 to 20, depth to z = -34.
export function buildAuditorium(M) {
  const B = new Builder();
  const SH = 3.7, ST = 4, H = SH * ST, W = 40, D = 34, X0 = -W / 2;
  const m = { ...M, wall: M.audWall, trim: M.audTrim, trimDark: M.audTrimDark };

  // front facade with pilasters and window bands
  B.push(X0, 0, 0);
  {
    const holes = [], wins = [];
    for (let k = 0; k < ST; k++) {
      const y = k * SH;
      // side bays: two small windows each; centre: wide ribbon windows on upper floors
      for (const x of [1.6, 4.4, W - 5.6, W - 2.8]) { const o = { x, y: y + 1.1, w: 1.2, h: 1.4 }; holes.push(o); wins.push([o, 1]); }
      if (k >= 2) for (let i = 0; i < 5; i++) { const o = { x: 8.2 + i * 4.8, y: y + .8, w: 4.2, h: 2.1 }; holes.push(o); wins.push([o, 3]); }
      else if (k === 1) for (const x of [8.2, 27.6]) { const o = { x, y: y + .9, w: 4.2, h: 1.7 }; holes.push(o); wins.push([o, 3]); }
      else for (const x of [8.2, 27.6]) { const o = { x, y: y + 1.0, w: 4.2, h: 1.5 }; holes.push(o); wins.push([o, 3]); }
    }
    holes.push({ x: W / 2 - 5, y: 0, w: 10, h: 3.2 });
    B.wall(m.wall, W, H, .35, holes);
    for (const [o, cols] of wins) windowUnit(B, m, o.x, o.y, -.2, o.w, o.h, { cols, transom: o.h > 1.6 });
    // entrance doors behind the portico
    B.box(m.glass, 10, 3.2, .05, W / 2, 1.6, -.6);
    for (let i = 0; i <= 5; i++) B.box(m.frame, .08, 3.2, .1, W / 2 - 5 + i * 2, 1.6, -.55);
    // pilasters and floor bands
    for (const x of [0, 7, 13, 18, 22, 27, 33, W]) B.box(m.wall, .55, H + .3, .3, x, (H + .3) / 2, .12);
    for (let k = 1; k <= ST; k++) B.box(m.trim, W + .3, .28, .3, W / 2, k * SH - .1, .12);
  }
  B.pop();
  // body
  B.box(m.wall, W, H, D - .35, 0, H / 2, -.35 - (D - .35) / 2);
  // side and back facades: rows of windows
  for (const [px, rot] of [[W / 2, Math.PI / 2], [-W / 2, -Math.PI / 2]]) {
    B.push(px, 0, rot > 0 ? 0 : -D, rot);
    for (let k = 0; k < ST; k++) for (let i = 0; i < 7; i++) windowUnit(B, m, (rot > 0 ? -D : 0) + 2.3 + i * 4.6, k * SH + 1.0, .06, 2.4, 1.6, { cols: 2 });
    for (let k = 1; k <= ST; k++) B.box(m.trim, D + .3, .28, .3, rot > 0 ? -D / 2 : D / 2, k * SH - .1, .1);
    B.pop();
  }
  // back facade (faces the gate): window rows and floor bands
  B.push(W / 2, 0, -D, Math.PI);
  for (let k = 0; k < ST; k++) for (let i = 0; i < 8; i++) windowUnit(B, m, 2.2 + i * 4.75, k * SH + 1.0, .06, 2.4, 1.6, { cols: 2 });
  for (let k = 1; k <= ST; k++) B.box(m.trim, W + .3, .28, .3, W / 2, k * SH - .1, .1);
  B.pop();
  // gabled roof, ridge running front to back, with deep eaves and a gable wall
  {
    const rise = 8.5, ov = 1.4;
    const s = new THREE.Shape(); s.moveTo(-W / 2 - ov, 0); s.lineTo(0, rise); s.lineTo(W / 2 + ov, 0); s.lineTo(W / 2 + ov, -.4); s.lineTo(0, rise - .55); s.lineTo(-W / 2 - ov, -.4);
    const roof = new THREE.ExtrudeGeometry(s, { depth: D + 2 * ov, bevelEnabled: false });
    B.add(m.roof, roof, new THREE.Matrix4().setPosition(0, H + .6, -D - ov));
    const gs = new THREE.Shape(); gs.moveTo(-W / 2 + 1.2, 0); gs.lineTo(0, rise - .8); gs.lineTo(W / 2 - 1.2, 0);
    const gable = new THREE.ExtrudeGeometry(gs, { depth: .3, bevelEnabled: false });
    B.add(m.wall, gable, new THREE.Matrix4().setPosition(0, H + .6, -1.2));
    for (const dx of [-8, 0, 8]) { B.box(m.dark, 4.2, 1.2, .1, dx, H + 2.6, -.85); for (let i = 0; i < 6; i++) B.box(m.trim, 4.2, .06, .14, dx, H + 2.1 + i * .2, -.82); }
    B.box(m.trim, W + 1, .7, 1.2, 0, H + .35, -.6);
    B.box(m.trim, W + 1, .7, 1.2, 0, H + .35, -D + .6);
  }
  // portico: columns, balcony with balustrade, pediment with the name
  {
    const pz = 5.2, pw = 14;
    for (const x of [-6.4, -2.3, 2.3, 6.4]) B.box(m.trim, .7, SH, .7, x, SH / 2, pz - .4);
    B.box(m.wall, pw, .45, pz + .3, 0, SH + .22, pz / 2 - .15);
    B.box(m.trim, pw + .2, .12, .3, 0, SH + 1.25, pz - .1);
    for (let x = -pw / 2 + .2; x <= pw / 2 - .2; x += .32) B.box(m.frame, .12, .8, .12, x, SH + .85, pz - .1);
    B.box(m.frame, pw, .1, .2, 0, SH + .45, pz - .1);
    for (const sx of [-1, 1]) for (let z = .4; z < pz - .2; z += .32) B.box(m.frame, .12, .8, .12, sx * (pw / 2 - .1), SH + .85, z);
    // pediment carried on two short piers
    for (const x of [-6.4, 6.4]) B.box(m.trim, .7, 2.2, .7, x, SH + 1.55, 1.2);
    const ps = new THREE.Shape(); ps.moveTo(-7.4, 0); ps.lineTo(0, 3.4); ps.lineTo(7.4, 0);
    B.add(m.wall, new THREE.ExtrudeGeometry(ps, { depth: 1.4, bevelEnabled: false }), new THREE.Matrix4().setPosition(0, SH + 2.65, .5));
    const ts = new THREE.Shape(); ts.moveTo(-7.9, -.15); ts.lineTo(0, 3.65); ts.lineTo(7.9, -.15); ts.lineTo(7.4, -.15); ts.lineTo(0, 3.2); ts.lineTo(-7.4, -.15);
    B.add(m.trim, new THREE.ExtrudeGeometry(ts, { depth: 1.5, bevelEnabled: false }), new THREE.Matrix4().setPosition(0, SH + 2.65, .45));
    B.box(m.trim, 15.6, .35, 1.6, 0, SH + 2.5, 1.2);
  }
  const group = B.build();

  // glass-block towers: two at the front corners, two on the side that faces the main road (local -x)
  const gbt = glassBlockTexture();
  const tower = (x, z, r, h) => {
    const t = gbt.clone(); t.needsUpdate = true; t.repeat.set(Math.round(r * 2 * Math.PI / 1.2), Math.round(h / 1.2));
    const mat = new THREE.MeshPhysicalMaterial({ map: t, roughness: .25, metalness: 0, clearcoat: .6, envMapIntensity: 1.1 });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), mat); c.position.set(x, h / 2, z); c.castShadow = c.receiveShadow = true; group.add(c);
    const ring = new THREE.CylinderGeometry(r + .12, r + .12, .32, 40);
    for (let k = 1; k <= ST; k++) { const b = new THREE.Mesh(ring, m.trim); b.position.set(x, k * SH - .1, z); b.castShadow = true; group.add(b); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r + .25, r + .25, 1.2, 40), m.wall); cap.position.set(x, h + .6, z); cap.castShadow = true; group.add(cap);
  };
  tower(-W / 2 + 1.2, -1.6, 3.3, H + 1.6);
  tower(W / 2 - 1.2, -1.6, 3.3, H + 1.6);
  tower(-W / 2 - 1.4, -9.5, 3.5, H + 1.2);
  tower(-W / 2 - 1.4, -25, 3.5, H + 1.2);

  // road side between the two towers: three tiers of balconies with railings
  const E = new Builder();
  for (let k = 1; k < ST; k++) {
    E.box(m.wall, 3.2, .3, 10.6, -W / 2 - 1.6, k * SH, -17.25);
    E.box(m.frame, .06, .9, 10.6, -W / 2 - 3.15, k * SH + .6, -17.25);
    for (let z = -22.3; z <= -12.2; z += .5) E.box(m.frame, .05, .9, .05, -W / 2 - 3.15, k * SH + .6, z);
    for (const z of [-22.5, -17.25, -12]) E.box(m.trim, .5, SH, .5, -W / 2 - 3, k * SH + SH / 2, z);
  }
  group.add(E.build());
  const sideName = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.2), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'G. M. AFETI AUDITORIUM', size: 100, y: 64 }], { w: 1024, h: 128, color: '#1f4aa8' }), transparent: true }));
  sideName.position.set(-W / 2 - .05, H - 1, -17.25); sideName.rotation.y = -Math.PI / 2; group.add(sideName);
  const frontName = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'G. M. AFETI', size: 110, y: 80 }, { text: 'AUDITORIUM', size: 110, y: 200 }], { w: 1024, h: 256, color: '#1f4aa8' }), transparent: true }));
  frontName.position.set(0, SH + 3.85, 1.92); group.add(frontName);
  // HTU crest sign out front
  const crestTex = textTexture([{ text: 'HTU', size: 150, y: 270 }], { w: 512, h: 512, color: '#ffffff' });
  const crest = new THREE.Mesh(new THREE.CircleGeometry(.9, 40), new THREE.MeshStandardMaterial({ color: 0x1f3f8f, map: crestTex }));
  crest.position.set(-9, 1.5, 9); group.add(crest);
  const crestBack = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .12, 40), m.frame); crestBack.rotation.x = Math.PI / 2; crestBack.position.set(-9, 1.5, 8.93); group.add(crestBack);
  return group;
}

// ---------- main gate ----------
// Gate line along x at z = 0; the sign faces outward (+z).
export function buildGate(M) {
  const B = new Builder();
  const white = M.gateWhite;
  for (const x of [-8.7, 0, 8.7]) { B.box(white, 1.2, 5.6, 1.5, x, 2.8, 0); B.box(M.trimDark, 1.3, .3, 1.6, x, .15, 0); }
  // sign band and the two shallow arches above it
  B.box(white, 19.6, 1.5, 1.1, 0, 6.3, 0);
  for (const cx of [-4.35, 4.35]) {
    const s = new THREE.Shape(), r = 7.4, half = 4.3, cy = 7.05 - Math.sqrt(r * r - half * half);
    s.moveTo(-half, 7.05 - cy); s.absarc(0, 0, r, Math.PI - Math.asin(half / r) - Math.PI / 2 + Math.PI / 2 - (Math.PI / 2 - Math.acos(half / r)), Math.acos(half / r), true);
    // simpler: build the arch as a thin extruded band following the circle
    const pts = []; for (let i = 0; i <= 24; i++) { const a = Math.acos(half / r) + (Math.PI - 2 * Math.acos(half / r)) * (i / 24); pts.push([Math.cos(a) * r, Math.sin(a) * r + cy]); }
    const band = new THREE.Shape(); band.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts) band.lineTo(x, y);
    for (let i = pts.length - 1; i >= 0; i--) { const [x, y] = pts[i]; band.lineTo(x * .985, (y - cy) * .9 + cy - .35); }
    B.add(white, new THREE.ExtrudeGeometry(band, { depth: 1, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, 0, -.5));
    for (const sx of [-1, 1]) B.box(white, .25, (pts[0][1] - 7.05) + .1, 1, cx + sx * (half - .12), 7.05 + (pts[0][1] - 7.05) / 2, 0);
  }
  // gatehouses with grilled windows and a yellow door
  for (const sx of [-1, 1]) {
    B.push(sx * 12.6, 0, -2.8);
    B.box(white, 5, 3.3, 5, 0, 1.65, 0);
    B.box(M.trim, 5.8, .32, 5.8, 0, 3.4, 0);
    B.push(0, 0, 2.52); grille(B, M, -1.2, 1.2, 0, 2.4, 1.4); B.pop();
    B.box(M.doorYellow, 1, 2.1, .08, sx * -2.52, 1.05, -.8, Math.PI / 2);
    B.pop();
  }
  // blue barrier gates
  for (const sx of [-1, 1]) B.box(M.blue, 7, .12, .12, sx * 4.35, 1.1, -1.5);
  // flagpoles
  for (const x of [-17, -18.6, 17]) B.cyl(M.metal, .06, .08, 10, x, 5, -4, 8);
  const group = B.build();
  const tex = textTexture([{ text: 'HO TECHNICAL UNIVERSITY', size: 92, y: 64 }], { w: 1600, h: 128, color: '#22357a' });
  for (const [z, ry] of [[.56, 0], [-.56, Math.PI]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 1.3), new THREE.MeshStandardMaterial({ map: tex, transparent: true }));
    p.position.set(0, 6.3, z); p.rotation.y = ry; group.add(p);
  }
  return group;
}

// ---------- boundary wall with brown railings ----------
// Cream wall, square posts with caps, brown vertical bars between top and bottom rails.
export function buildFence(B, M, x0, z0, x1, z1, { h = 1.15, rail = 1.05, gap = 3.2 } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
  B.push(x0, 0, z0, -ang);
  B.box(M.fenceWall, len, h, .28, len / 2, h / 2, 0);
  B.box(M.fenceCap, len, .08, .36, len / 2, h + .04, 0);
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * len;
    B.box(M.fenceWall, .5, h + rail + .15, .5, x, (h + rail + .15) / 2, 0);
    B.box(M.fenceCap, .62, .1, .62, x, h + rail + .2, 0);
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * len + .3, b = ((i + 1) / n) * len - .3;
    for (const y of [h + .18, h + rail - .12]) B.box(M.rail, b - a, .07, .07, (a + b) / 2, y, 0);
    for (let x = a + .1; x < b; x += .2) B.box(M.rail, .07, rail, .05, x, h + rail / 2, 0);
  }
  B.pop();
}
