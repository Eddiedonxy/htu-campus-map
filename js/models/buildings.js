// Detailed models: G. M. Afeti Auditorium, the main gate, boundary walls with railings.
import * as THREE from 'three';
import { Builder, windowUnit, grille, louvre, textTexture } from './kit.js';

function glassBlockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#e2e5e0'; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) for (let y = 0; y < 128; y += 16) {
    const gr = g.createLinearGradient(x, y, x + 16, y + 16); gr.addColorStop(0, '#93b3c2'); gr.addColorStop(.5, '#c3d8df'); gr.addColorStop(1, '#7f9fb0');
    g.fillStyle = gr; g.fillRect(x + 1.5, y + 1.5, 13, 13);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// ---------- G. M. Afeti Auditorium ----------
// Surveyed from DNY's photos IMG_3579 (front, facing the field) and IMG_3587 (side facing the road).
// Local frame: front (pediment, portico) at z = 0 facing +z; main body x -20..16, back to z = -34.
// The road side is local -x.
//  - Front: 4 storeys with cream floor bands and pilasters. Small square windows in pairs on the
//    left bays, wide dark-framed ribbon windows on the right bays and right across the top floor.
//  - Roof: a deep flat attic band with rounded corners, a big gable rising behind it with a deep
//    rake trim, vertical joints on its face, and dark ducts and AC boxes along its foot.
//  - Portico: three round columns at ground and on the first floor, a balcony whose parapet has
//    three rows of slots and rounded ends, and a pediment with "G. M. AFETI / AUDITORIUM" in blue.
//  - Glass-block towers: one at the front-right corner, two on the road side, each with cream
//    floor bands, mullions and a solid cap above the roof.
//  - Road side between the towers: faceted three-tier balconies on thin round columns with white
//    railings, and "G. M. AFETI AUDITORIUM" in blue on the fascia.
export function buildAuditorium(M) {
  const B = new Builder();
  const SH = 3.7, ST = 4, H = SH * ST, X0 = -20, X1 = 16, D = 52, AT = 1.7;
  const m = { ...M, wall: M.audWall, trim: M.audTrim, trimDark: M.audTrimDark };
  const dk = { ...m, frame: M.winFrame, glass: M.vglass, sill: m.trim };
  const gbMat = M.glassBlock || new THREE.MeshPhysicalMaterial({ map: glassBlockTexture(), roughness: .18, clearcoat: .7, envMapIntensity: 1.4 });

  // horizontal slab from a polygon in plan (points are [x, z]), top at y
  const slab = (mat, pts, y, t) => {
    const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const [x, z] of pts.slice(1)) sh.lineTo(x, z);
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 16 }); g.rotateX(Math.PI / 2);
    B.add(mat, g, new THREE.Matrix4().setPosition(0, y, 0));
  };
  // rounded rectangle path in plan, radii per corner [frontLeft, frontRight, backRight, backLeft]
  const rrect = (P, x0, z0, x1, z1, r) => {
    P.moveTo(x0 + r[0], z0); P.lineTo(x1 - r[1], z0); if (r[1]) P.absarc(x1 - r[1], z0 - r[1], r[1], Math.PI / 2, 0, true);
    P.lineTo(x1, z1 + r[2]); if (r[2]) P.absarc(x1 - r[2], z1 + r[2], r[2], 0, -Math.PI / 2, true);
    P.lineTo(x0 + r[3], z1); if (r[3]) P.absarc(x0 + r[3], z1 + r[3], r[3], -Math.PI / 2, -Math.PI, true);
    P.lineTo(x0, z0 - r[0]); if (r[0]) P.absarc(x0 + r[0], z0 - r[0], r[0], Math.PI, Math.PI / 2, true);
  };
  // attic band: a ring with rounded corners, top at y
  const attic = (x0, z0, x1, z1, r, y, h, t = .4) => {
    const sh = new THREE.Shape(); rrect(sh, x0, z0, x1, z1, r);
    const hole = new THREE.Path(); rrect(hole, x0 + t, z0 - t, x1 - t, z1 + t, r.map(v => Math.max(0, v - t)));
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 18 }); g.rotateX(Math.PI / 2);
    B.add(m.wall, g, new THREE.Matrix4().setPosition(0, y, 0));
    const cap = new THREE.Shape(); rrect(cap, x0 - .08, z0 + .08, x1 + .08, z1 - .08, r.map(v => v ? v + .08 : 0));
    const ch = new THREE.Path(); rrect(ch, x0 + t - .05, z0 - t + .05, x1 - t + .05, z1 + t - .05, r.map(v => Math.max(0, v - t + .05))); cap.holes.push(ch);
    const cg = new THREE.ExtrudeGeometry(cap, { depth: .14, bevelEnabled: false, curveSegments: 18 }); cg.rotateX(Math.PI / 2);
    B.add(m.trim, cg, new THREE.Matrix4().setPosition(0, y + .14, 0));
  };
  const ribbon = (x, y, z, w, h) => windowUnit(B, dk, x, y, z, w, h, { cols: Math.max(2, Math.round(w / 1.05)) });
  const small = (x, y, z, s = .78) => windowUnit(B, dk, x, y, z, s, s, { cols: 2, transom: false });

  // ---------- front facade ----------
  const P = [-20, -15, -10.5, -5.5, 6.5, 9.5, 16]; // pilaster lines (portico sits over -5.5..6.5)
  B.push(0, 0, 0);
  {
    const holes = [], fills = [];
    for (let k = 0; k < ST; k++) {
      const y = k * SH;
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i] + .5, b = P[i + 1] - .5, w = b - a;
        const centre = P[i] === -5.5;
        if (centre) {
          if (k === 3) { holes.push({ x: a + 20, y: y + .85, w, h: 1.75 }); fills.push(['r', a, y + .85, w, 1.75]); }
          if (k === 0) { holes.push({ x: a + 20 + 1, y: 0, w: w - 2, h: 2.9 }); fills.push(['door', a + 1, 0, w - 2, 2.9]); }
          continue;
        }
        const left = P[i] < -5;
        if (k === 3 && P[i] !== -20 || !left) { holes.push({ x: a + 20, y: y + .85, w, h: 1.75 }); fills.push(['r', a, y + .85, w, 1.75]); }
        else {
          const n = Math.max(2, Math.floor(w / 1.45)), sp = w / n;
          for (let j = 0; j < n; j++) { const x = a + j * sp + (sp - .78) / 2; holes.push({ x: x + 20, y: y + 1.25, w: .78, h: .78 }); fills.push(['s', x, y + 1.25]); }
        }
      }
    }
    B.push(X0, 0, 0); B.wall(m.wall, X1 - X0, H, .35, holes); B.pop();
    for (const [t, x, y, w, h] of fills) {
      if (t === 'r') ribbon(x, y, -.18, w, h);
      else if (t === 's') small(x, y, -.18);
      else {
        B.box(M.vglass, w, h, .05, x + w / 2, h / 2, -.3);
        for (let i = 0; i <= 6; i++) B.box(M.winFrame, .07, h, .1, x + i * w / 6, h / 2, -.25);
        B.box(M.winFrame, w, .08, .1, x + w / 2, h - .04, -.25); B.box(M.winFrame, w, .08, .1, x + w / 2, 2.2, -.25);
      }
    }
    // pilasters and floor bands
    for (const x of P) B.box(m.trim, .5, H, .22, x, H / 2, .1);
    for (let k = 1; k < ST; k++) B.box(m.trim, X1 - X0 + .3, .5, .26, (X0 + X1) / 2, k * SH - .15, .12);
    B.box(m.trimDark, X1 - X0, .3, .3, (X0 + X1) / 2, .15, .05);
    // AC units right of the portico (seen in IMG_3579)
    for (const [x, y] of [[8.6, SH + 2.6], [9.9, 2 * SH + 2.6]]) { B.box(m.frame, .85, .58, .3, x, y, .3); B.box(m.dark, .5, .4, .02, x + .1, y, .46); }
  }
  B.pop();
  B.box(m.wall, X1 - X0, H, D - .35, (X0 + X1) / 2, H / 2, -.35 - (D - .35) / 2);

  // ---------- roof: attic band with rounded corners and the big gable behind ----------
  attic(X0 - .3, .3, X1 + .3, -D - .3, [1.8, 0, 0, 1.8], H + AT, AT);
  B.box(m.roof, X1 - X0, .1, D, (X0 + X1) / 2, H + .3, -D / 2);
  {
    const gx0 = -15.2, gx1 = 16.2, cx = (gx0 + gx1) / 2, hw = (gx1 - gx0) / 2, rise = 6.2, gz = -2.4, y0 = H + 1.35, ov = .9;
    // roof planes running back from the gable
    // roof planes run back from the gable over the full width, from just above the attic band (IMG_3840)
    const rw = (X1 - X0) / 2 + .6, rr = 7.0, ry = H + AT - .25;
    const s = new THREE.Shape(); s.moveTo(-rw, 0); s.lineTo(0, rr + .25); s.lineTo(rw, 0); s.lineTo(rw, -.3); s.lineTo(0, rr - .2); s.lineTo(-rw, -.3);
    B.add(M.audRoof || m.roof, new THREE.ExtrudeGeometry(s, { depth: D - 3, bevelEnabled: false }), new THREE.Matrix4().setPosition((X0 + X1) / 2, ry, -D + .8));
    // gable face with vertical joints
    const gs = new THREE.Shape(); gs.moveTo(-hw, 0); gs.lineTo(0, rise); gs.lineTo(hw, 0);
    B.add(m.wall, new THREE.ExtrudeGeometry(gs, { depth: .3, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, y0, gz - .3));
    for (const dx of [-5.6, 5.4]) { const hh = rise * (1 - Math.abs(dx) / hw); B.box(m.trimDark, .12, hh, .06, cx + dx, y0 + hh / 2, gz + .02); }
    B.box(m.trimDark, 2 * hw * .55, .1, .06, cx, y0 + rise * .45, gz + .02);
    // deep rake trim
    const rs = new THREE.Shape(); rs.moveTo(-hw - ov, -.1); rs.lineTo(0, rise + .45); rs.lineTo(hw + ov, -.1); rs.lineTo(hw + ov - .5, -.45); rs.lineTo(0, rise - .25); rs.lineTo(-hw - ov + .5, -.45);
    B.add(m.trim, new THREE.ExtrudeGeometry(rs, { depth: 1.3, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, y0, gz - .5));
    // dark ducts with rounded ends and AC boxes along the foot of the gable
    for (const [a, b] of [[-12.8, -5.4], [3.6, 12.6]]) {
      const len = b - a, mid = (a + b) / 2;
      B.box(M.duct, len - 1.2, 1.2, 1.2, mid, y0 + .6, gz + .7);
      for (const e of [a + .6, b - .6]) { const c = new THREE.CylinderGeometry(.6, .6, 1.2, 18); c.rotateX(Math.PI / 2); B.add(M.duct, c, new THREE.Matrix4().setPosition(e, y0 + .6, gz + .7)); }
    }
    for (const x of [-11, 5.3]) { B.box(M.acBox, 2.2, 1.0, .9, x, y0 + .5, gz + 1.5); for (let i = 0; i < 6; i++) B.box(M.duct, .05, .8, .02, x - .9 + i * .36, y0 + .5, gz + 1.96); }
  }

  // ---------- portico ----------
  {
    const cx = .5, pw = 13.4, pz = 5.0, cols = [-6, 0, 6];
    const roundCol = (x, y, h, r = .32) => {
      B.cyl(m.trim, r, r, h, cx + x, y + h / 2, pz - .5, 20);
      B.cyl(m.trim, r + .22, r, .35, cx + x, y + h - .18, pz - .5, 20);   // flared capital
      B.cyl(m.trim, r + .1, r + .12, .25, cx + x, y + .12, pz - .5, 20);
    };
    for (const x of cols) roundCol(x, 0, SH - .3);
    // first-floor balcony: slab, rounded ends, slotted parapet
    const bal = new THREE.Shape(); bal.moveTo(-pw / 2, 0); bal.lineTo(-pw / 2, pz - 1); bal.absarc(-pw / 2 + 1, pz - 1, 1, Math.PI, Math.PI / 2, true);
    bal.lineTo(pw / 2 - 1, pz); bal.absarc(pw / 2 - 1, pz - 1, 1, Math.PI / 2, 0, true); bal.lineTo(pw / 2, 0);
    const pts = bal.getPoints(12);
    slab(m.trim, pts.map(p => [p.x + cx, p.y]), SH + .1, .5);
    // parapet: walk the outline and place slotted panels
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y); if (len < .05) continue;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      B.push(cx + a.x, SH + .1, a.y, -ang);
      if (len > 2) {
        const holes = []; const n = Math.floor(len / .9);
        for (let r = 0; r < 3; r++) for (let j = 0; j < n; j++) holes.push({ x: .2 + j * (len - .4) / n + .12, y: .22 + r * .26, w: (len - .4) / n - .24, h: .1 });
        B.push(0, 0, .14); B.wall(m.trim, len, 1.05, .14, holes); B.pop();
      } else B.box(m.trim, len + .02, 1.05, .14, len / 2, .52, .07);
      B.box(m.trim, len + .04, .1, .3, len / 2, 1.1, .05);
      B.pop();
    }
    for (const x of cols) roundCol(x, SH + .1, SH - .4, .28);
    // pediment: base cornice, tympanum, raking cornice, soffit
    const py = 2 * SH - .3, rise = 3.3, hw = pw / 2 + .2;
    B.box(m.trim, pw + .8, .55, pz + .4, cx, py, pz / 2);
    B.box(M.shade, pw, .05, pz, cx, py - .3, pz / 2);
    const ts = new THREE.Shape(); ts.moveTo(-hw + .4, 0); ts.lineTo(0, rise - .35); ts.lineTo(hw - .4, 0);
    B.add(m.wall, new THREE.ExtrudeGeometry(ts, { depth: pz - .4, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, py + .27, 0));
    const rk = new THREE.Shape(); rk.moveTo(-hw - .3, 0); rk.lineTo(0, rise + .15); rk.lineTo(hw + .3, 0); rk.lineTo(hw - .4, 0); rk.lineTo(0, rise - .45); rk.lineTo(-hw + .4, 0);
    B.add(m.trim, new THREE.ExtrudeGeometry(rk, { depth: pz + .5, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, py + .27, -.3));
  }

  // ---------- road side (local -x) ----------
  // Re-surveyed from V Block's top corridor (IMG_3840, IMG_3843), field end (z = 0) to gate end (z = -D):
  // a wing with two balcony bays and big white panels with small windows, a narrow glass-block
  // tower that rises above the eave, five balcony bays with "G. M. AFETI AUDITORIUM" on the top
  // fascia and a glazed top floor, a wide glass-block tower, and a plain end wall.
  const RS = { wingPanels: [0, -10.5], wingBal: [-10.5, -16.8], narrow: -19.5, central: [-22.2, -44.2], wide: -47.1 };
  {
    // push frame on the road face: local x runs along +z from zB, local +z points out to the road
    const along = (z0, z1, fn) => { B.push(X0, 0, z1, -Math.PI / 2); fn(z0 - z1); B.pop(); };
    const railing = (x0, x1, y, z) => {
      for (let x = x0 + .07; x < x1; x += .14) B.box(M.grille, .03, .95, .03, x, y + .5, z);
      B.box(M.grille, x1 - x0, .06, .07, (x0 + x1) / 2, y + 1.0, z); B.box(M.grille, x1 - x0, .05, .05, (x0 + x1) / 2, y + .08, z);
    };
    // five balcony bays
    const [cA, cB] = RS.central, bays = 5, OUT = 1.8;
    along(cA, cB, L => {
      const bw = L / bays;
      for (let k = 0; k < ST; k++) for (let i = 0; i < bays; i++) {
        const x0 = i * bw;
        if (k < 3) { ribbon(x0 + .45, k * SH + .9, .05, bw - 1.9, 1.6); B.box(M.door, .95, 2.2, .05, x0 + bw - .85, k * SH + 1.1, .03); }
        else ribbon(x0 + .25, k * SH + .55, OUT + .02, bw - .5, 2.2);   // glazed top floor, out at the fascia line
        if (k < 3) railing(x0 + .2, x0 + bw - .2, k ? k * SH : .3, OUT - .1);
      }
      B.box(m.wall, L, SH, .3, L / 2, 3 * SH + SH / 2, OUT - .15);                 // top-floor wall
      for (let k = 1; k <= 3; k++) {
        B.box(m.trim, L, .32, OUT, L / 2, k * SH - .16, OUT / 2);                  // slabs
        B.box(m.trim, L + .1, k === 3 ? 1.0 : .45, .22, L / 2, k * SH - (k === 3 ? .3 : .12), OUT + .02); // edge fascia
      }
      B.box(m.trim, L, .3, OUT, L / 2, .15, OUT / 2);                              // ground terrace
      for (let i = 0; i <= bays; i++) B.box(m.trim, .34, 3 * SH, .34, i * bw, 1.5 * SH, OUT - .2); // slender columns
      B.box(m.trimDark, L + .1, .1, .26, L / 2, 3 * SH - .82, OUT + .03);
    });
    // wing: two balcony bays next to the narrow tower
    const [wA, wB] = RS.wingBal;
    along(wA, wB, L => {
      const bw = L / 2, O = 1.5;
      for (let k = 0; k < ST; k++) for (let i = 0; i < 2; i++) {
        ribbon(i * bw + .35, k * SH + .9, .05, bw - 1.6, 1.5); B.box(M.door, .9, 2.15, .05, i * bw + bw - .7, k * SH + 1.08, .03);
        railing(i * bw + .25, (i + 1) * bw - .25, k ? k * SH : .3, O - .1);
      }
      for (let k = 1; k <= ST; k++) B.box(m.trim, L, .32, O, L / 2, k * SH - .16, O / 2);
      B.box(m.trim, L, .3, O, L / 2, .15, O / 2);
      for (let i = 0; i <= 2; i++) B.box(m.trim, .4, H, .4, i * bw, H / 2, O - .2);
    });
    // wing: big white panels and small dark windows (IMG_3843, right)
    along(RS.wingPanels[0], RS.wingPanels[1], L => {
      for (let k = 0; k < ST; k++) {
        const y = k * SH + .6;
        for (const x of [.5, 6.6]) { B.box(M.parapet, 3.4, 2.5, .06, L - x - 1.7, y + 1.25, .04); B.box(m.trimDark, 3.5, .05, .08, L - x - 1.7, y - .02, .05); }
        if (k === 0) { B.box(M.door, 1.2, 2.4, .05, L - 4.9, 1.2, .03); B.box(M.vglass, .9, .5, .02, L - 2.9, 1.7, .04); }
        else small(L - 5.3, k * SH + 1.2, .05, .9);
        small(L - .2 - .9, k * SH + 1.5, .05, .7);
      }
      for (let k = 1; k < ST; k++) B.box(m.trim, L, .4, .2, L / 2, k * SH - .15, .1);
      for (const x of [0, L - 3.9]) B.box(m.trim, .4, H, .2, x + .2, H / 2, .1);
    });
  }

  // ---------- small wing beyond the front-right tower ----------
  {
    const wx0 = X1, wx1 = X1 + 6.5, wz0 = -3.2;
    B.box(m.wall, wx1 - wx0, H, D + wz0, (wx0 + wx1) / 2, H / 2, wz0 - (D + wz0) / 2);
    for (let k = 0; k < ST; k++) ribbon(wx0 + 3.6, k * SH + .85, wz0 + .06, 2.6, 1.7);
    for (let k = 1; k < ST; k++) B.box(m.trim, wx1 - wx0, .5, .26, (wx0 + wx1) / 2, k * SH - .15, wz0 + .1);
    attic(wx0 - .3, wz0 + .3, wx1 + .3, -D - .3, [0, 1.2, 0, 0], H + AT, AT);
    B.box(m.roof, wx1 - wx0, .1, D + wz0, (wx0 + wx1) / 2, H + .3, wz0 - (D + wz0) / 2);
  }

  // ---------- side (+x) and back facades: plain rows of windows ----------
  B.push(X1 + 6.5, 0, -3.2, Math.PI / 2);
  for (let k = 0; k < ST; k++) for (let i = 0; i < 10; i++) windowUnit(B, dk, 1.5 + i * 4.8, k * SH + 1.0, .06, 2.4, 1.6, { cols: 3 });
  B.pop();
  B.push(X1 + 6.5, 0, -D, Math.PI);
  for (let k = 0; k < ST; k++) for (let i = 0; i < 8; i++) windowUnit(B, dk, 2.2 + i * 5.2, k * SH + 1.0, .06, 2.4, 1.6, { cols: 3 });
  for (let k = 1; k < ST; k++) B.box(m.trim, X1 + 6.5 - X0, .5, .26, (X1 + 6.5 - X0) / 2, k * SH - .15, .1);
  B.pop();

  // ---------- glass-block towers ----------
  const tower = (x, z, r, h, cap, rows, segs = 9) => {
    B.cyl(m.wall, r, r, h + cap, x, (h + cap) / 2, z, 40);
    for (const [y0, rh] of rows) {
      const dt = Math.PI * 2 / segs, gap = .16;
      for (let i = 0; i < segs; i++) {
        const g = new THREE.CylinderGeometry(r + .03, r + .03, rh, 6, 1, true, i * dt + gap / 2, dt - gap);
        const uv = g.attributes.uv, arc = (dt - gap) * r;
        for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * arc / 1.6, uv.getY(j) * rh / 1.6);
        B.add(gbMat, g, new THREE.Matrix4().setPosition(x, y0 + rh / 2, z));
      }
      // cream sill and head bands
      for (const yy of [y0 - .2, y0 + rh + .2]) B.cyl(m.trim, r + .14, r + .14, .4, x, yy, z, 40);
    }
    B.cyl(m.trim, r + .2, r + .2, .2, x, h + cap + .1, z, 40);
    B.cyl(m.trimDark, r + .02, r + .02, .3, x, .15, z, 40);
  };
  const rowsFront = [[1.0, 1.9], [SH + .9, 1.9], [2 * SH + .9, 1.9], [3 * SH + .6, 2.6]];
  // wide tower: a big panel row on the first floor, shorter rows on the others, top level with the eave
  const rowsWide = [[.8, 1.2], [SH + .5, 2.1], [2 * SH + .9, 1.3], [3 * SH + .9, 1.3]];
  // narrow tower: two short rows per floor, rising above the eave
  const rowsNarrow = []; for (let k = 0; k < ST; k++) rowsNarrow.push([k * SH + .5, 1.05], [k * SH + 2.05, 1.05]); rowsNarrow.push([H + .5, 1.05]);
  tower(X1 + 1.2, -1.2, 2.9, H, AT + 1.3, rowsFront);
  tower(X0 - .6, RS.wide, 3.0, H, AT - .2, rowsWide);
  tower(X0 - .9, RS.narrow, 2.7, H, AT + 1.6, rowsNarrow);

  const group = B.build();

  // lettering
  const blue = '#1f45b5';
  const fname = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.55), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'G. M. AFETI', size: 118, y: 72 }, { text: 'AUDITORIUM', size: 118, y: 196 }], { w: 1024, h: 256, color: blue }), transparent: true, roughness: .5 }));
  fname.position.set(.5, 2 * SH + 1.0, 4.63); group.add(fname);
  {
    // one line of blue capitals on the top fascia of the balcony bays
    const t = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.0), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'G. M. AFETI AUDITORIUM', size: 92, y: 64 }], { w: 1400, h: 128, color: blue }), transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
    t.position.set(X0 - 2.0, 3 * SH - .3, (RS.central[0] + RS.central[1]) / 2); t.rotation.y = -Math.PI / 2; group.add(t);
  }
  // HTU crest sign on the lawn to the left of the entrance
  const crestTex = textTexture([{ text: 'HTU', size: 150, y: 270 }], { w: 512, h: 512, color: '#ffffff' });
  const crest = new THREE.Mesh(new THREE.CircleGeometry(.9, 40), new THREE.MeshStandardMaterial({ color: 0x1f3f8f, map: crestTex }));
  crest.position.set(-13, 1.3, 6.5); group.add(crest);
  const crestBack = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .12, 40), m.frame); crestBack.rotation.x = Math.PI / 2; crestBack.position.set(-13, 1.3, 6.43); group.add(crestBack);
  return group;
}

// ---------- main gate ----------
// Surveyed from IMG_3584 and the walk-in video (IMG_3565/3566).
// Gate line along x at z = 0; the sign faces outward (+z). Each support is a pair of square
// pillars (front and back), carrying a deep sign beam; two shallow barrel-vault shells sit on top.
// Gatehouses each side: white, flat overhanging roof, dark grid windows, a yellow panelled door.
export function buildGate(M) {
  const B = new Builder();
  const white = M.gateWhite, BD = 2.6, BY = 5.6, BH = 1.5;
  // paired pillars with plinths
  for (const x of [-8.7, 0, 8.7]) for (const z of [-BD / 2 + .45, BD / 2 - .45]) {
    B.box(white, .9, BY, .9, x, BY / 2, z);
    B.box(M.trimDark, 1.05, .35, 1.05, x, .17, z);
    B.box(white, 1.05, .12, 1.05, x, BY - .3, z);
  }
  // deep sign beam with thin trim lines
  B.box(white, 19.4, BH, BD, 0, BY + BH / 2, 0);
  for (const y of [BY + .08, BY + BH - .08]) for (const z of [BD / 2 + .02, -BD / 2 - .02]) B.box(M.gateTrim, 19.4, .06, .02, 0, y, z);
  B.box(M.shade, 19, .04, BD - .3, 0, BY - .01, 0);
  // two shallow barrel-vault shells on top of the beam
  for (const cx of [-4.35, 4.35]) {
    const half = 4.45, r = 6.2, cy = -Math.sqrt(r * r - half * half), a0 = Math.acos(half / r), N = 28;
    const sh = new THREE.Shape();
    for (let i = 0; i <= N; i++) { const t = a0 + (Math.PI - 2 * a0) * i / N; const p = [Math.cos(t) * r, Math.sin(t) * r + cy]; i ? sh.lineTo(...p) : sh.moveTo(...p); }
    for (let i = N; i >= 0; i--) { const t = a0 + (Math.PI - 2 * a0) * i / N; sh.lineTo(Math.cos(t) * (r - .28), Math.sin(t) * (r - .28) + cy); }
    B.add(white, new THREE.ExtrudeGeometry(sh, { depth: BD + .4, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, BY + BH, -BD / 2 - .2));
    // end ribs, slightly proud
    for (const z of [BD / 2 + .2, -BD / 2 - .2]) {
      const rb = new THREE.Shape();
      for (let i = 0; i <= N; i++) { const t = a0 + (Math.PI - 2 * a0) * i / N; const p = [Math.cos(t) * (r + .06), Math.sin(t) * (r + .06) + cy]; i ? rb.lineTo(...p) : rb.moveTo(...p); }
      for (let i = N; i >= 0; i--) { const t = a0 + (Math.PI - 2 * a0) * i / N; rb.lineTo(Math.cos(t) * (r - .5), Math.sin(t) * (r - .5) + cy); }
      B.add(white, new THREE.ExtrudeGeometry(rb, { depth: .16, bevelEnabled: false }), new THREE.Matrix4().setPosition(cx, BY + BH, z - .08));
    }
  }
  // gatehouses
  for (const sx of [-1, 1]) {
    B.push(sx * 12.7, 0, -2.6);
    const w = 5, d = 5, h = 3.2;
    const holes = [{ x: 1.2, y: 1.0, w: 2.6, h: 1.5 }];
    // front (faces outward) and the face towards the road, each with a dark grid window
    B.push(-w / 2, 0, d / 2); B.wall(white, w, h, .25, holes); B.pop();
    B.push(-sx * w / 2, 0, -sx * d / 2, -sx * Math.PI / 2); B.wall(white, d, h, .25, [{ x: 1.2, y: 1.0, w: 2.6, h: 1.5 }, { x: sx > 0 ? .15 : 3.95, y: 0, w: .9, h: 2.15 }]); B.pop();
    B.box(white, w - .5, h, d - .5, 0, h / 2, 0);
    for (const [px, pz, ry] of [[-w / 2 + 1.2, d / 2 - .1, 0], [-sx * (w / 2 - .1), -sx * (d / 2 - 1.2), -sx * Math.PI / 2]]) {
      B.push(px, 0, pz, ry);
      B.box(M.dark, 2.6, 1.5, .02, 1.3, 1.75, -.12);
      for (let i = 0; i <= 3; i++) B.box(M.winFrame, .06, 1.5, .08, i * 2.6 / 3, 1.75, -.05);
      for (let i = 0; i <= 3; i++) B.box(M.winFrame, 2.6, .06, .08, 1.3, 1.0 + i * .5, -.05);
      for (let x = .1; x < 2.6; x += .13) B.box(M.grille, .03, 1.5, .03, x, 1.75, .02);
      B.box(white, 2.9, .08, .2, 1.3, .96, .08);
      B.pop();
    }
    B.box(M.doorYellow, .9, 2.15, .06, -sx * (w / 2 - .14), 1.075, -1.95, Math.PI / 2);
    for (const y of [.6, 1.5]) B.box(M.doorYellowDark, .6, .6, .07, -sx * (w / 2 - .12), y, -1.95, Math.PI / 2);
    // flat overhanging roof slab with fascia, and a stepped base
    B.box(M.trim, w + .9, .3, d + .9, 0, h + .15, 0);
    B.box(M.gateTrim, w + .92, .06, d + .92, 0, h + .02, 0);
    B.box(M.trimDark, w + .2, .3, d + .2, 0, .15, 0);
    B.box(white, w + .7, .18, 1.1, 0, .09, d / 2 + .55);
    B.pop();
  }
  // blue swing gates, folded back against the pillars
  for (const [x, dir] of [[-8.25, 1], [-.45, -1], [.45, 1], [8.25, -1]]) {
    B.push(x, 0, -BD / 2 - .1, dir > 0 ? 0 : Math.PI);
    B.box(M.blue, .08, 1.3, 3.6, 0, .85, -1.8);
    for (const y of [.25, 1.45]) B.box(M.blue, .07, .07, 3.6, 0, y, -1.8);
    for (let z = -.2; z > -3.6; z -= .3) B.box(M.blue, .03, 1.2, .03, 0, .85, z);
    B.pop();
  }
  const group = B.build();
  const tex = textTexture([{ text: 'HO TECHNICAL UNIVERSITY', size: 96, y: 66, weight: 800 }], { w: 1600, h: 128, color: '#26408f' });
  for (const [z, ry] of [[BD / 2 + .03, 0], [-BD / 2 - .03, Math.PI]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 1.3), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .5 }));
    p.position.set(0, BY + BH / 2, z); p.rotation.y = ry; group.add(p);
  }
  return group;
}

// Flagpoles on the verge just inside the gate (IMG_3584).
export function buildFlagpoles(B, M, x, zs) {
  for (const z of zs) {
    B.cyl(M.metal, .05, .08, 10.5, x, 5.25, z, 10);
    B.cyl(M.metal, .1, .1, .12, x, 10.55, z, 10);
    B.box(M.fenceWall, .8, .3, .8, x, .15, z);
  }
}

// ---------- boundary wall with brown railings ----------
// Cream wall, square posts with caps, brown vertical bars between top and bottom rails.
export function buildFence(B, M, x0, z0, x1, z1, { h = 1.2, rail = .95, gap = 2.8 } = {}) {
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
    for (const y of [h + .16, h + rail - .2]) B.box(M.rail, b - a, .06, .06, (a + b) / 2, y, 0);
    for (let x = a + .08; x < b; x += .15) B.box(M.rail, .05, rail - .02, .035, x, h + rail / 2, 0);
    // weathered joint line along the wall
    B.box(M.trimDark, b - a + .6, .03, .29, (a + b) / 2, .32, 0);
  }
  B.pop();
}
