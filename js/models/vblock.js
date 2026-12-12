// Asogli Complex (V Block), detailed model.
// Local frame: x runs along the building (wing at -x, gate end at +x), y up,
// the road-facing front is at z = 0 and the building extends back to z = -13.
import * as THREE from 'three';
import { Builder, windowUnit, grille, louvre, textTexture } from './kit.js';

const SH = 3.5, ST = 4, H = SH * ST, DEPTH = 13, CORR = 2.3;

export function buildVBlock(M) {
  const B = new Builder();
  const mats = M;

  // ---------- open-corridor facade (used for the main front and the wing end) ----------
  function corridorFacade(len, bays, { groundPattern = ['grille', 'louvre', 'grille', 'wall'], windowsPerBay = 1 } = {}) {
    const bw = len / bays;
    // columns
    for (let i = 0; i <= bays; i++) B.box(mats.wall, .5, H + .2, .5, i * bw, (H + .2) / 2, -.25);
    // floor plates with a light fascia, and soffit shadow band under each
    for (let k = 1; k <= ST; k++) {
      B.box(mats.wall, len, .32, CORR + .2, len / 2, k * SH - .16, -CORR / 2);
      B.box(mats.trim, len + .1, .42, .14, len / 2, k * SH - .2, .07);
    }
    // balcony parapets with a cap and a thin dark joint at the bottom
    for (let k = 1; k < ST; k++) for (let i = 0; i < bays; i++) {
      const xc = (i + .5) * bw, w = bw - .5;
      B.box(mats.trim, w, 1.02, .16, xc, k * SH + .51, -.08);
      B.box(mats.trimDark, w, .06, .18, xc, k * SH + .05, -.06);
      B.box(mats.trim, w + .04, .1, .32, xc, k * SH + 1.06, -.12);
    }
    // back wall of the corridor with windows
    for (let k = 0; k < ST; k++) {
      const y0 = k * SH, holes = [], fills = [];
      for (let i = 0; i < bays; i++) {
        const x0 = i * bw;
        if (k === 0) {
          const kind = groundPattern[i % groundPattern.length];
          if (kind === 'wall') continue;
          const w = bw - 1.4; holes.push({ x: x0 + .7, y: .75, w, h: 1.75 }); fills.push([kind, x0 + .7, y0 + .75, w, 1.75]);
        } else {
          const n = windowsPerBay, gap = .5, w = Math.min(2.5, (bw - .9 - gap * (n - 1)) / n);
          for (let j = 0; j < n; j++) {
            const x = x0 + (bw - (n * w + (n - 1) * gap)) / 2 + j * (w + gap);
            holes.push({ x, y: .95, w, h: 1.55 }); fills.push(['win', x, y0 + .95, w, 1.55]);
          }
        }
      }
      B.push(0, y0, -CORR); B.wall(mats.shade, len, SH, .25, holes); B.pop();
      for (const [kind, x, y, w, h] of fills) {
        if (kind === 'win') windowUnit(B, mats, x, y, -CORR - .12, w, h, { cols: 3 });
        else if (kind === 'grille') grille(B, mats, x, y, -CORR - .05, w, h);
        else louvre(B, mats, x, y, -CORR - .1, w, h);
      }
    }
  }

  // Plain wall face with small square windows in a grid.
  function punchedFace(w, h, cols, rows, size = .62) {
    const holes = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = (w / (cols + 1)) * (c + 1) - size / 2, y = r * SH + 1.4;
      holes.push({ x, y, w: size, h: size * 1.15 });
    }
    B.wall(mats.wall, w, h, .3, holes);
    for (const o of holes) { B.box(mats.glass, o.w, o.h, .03, o.x + o.w / 2, o.y + o.h / 2, -.2); B.box(mats.frame, o.w, .06, .08, o.x + o.w / 2, o.y + o.h / 2, -.15); B.box(mats.sill, o.w + .14, .06, .16, o.x + o.w / 2, o.y - .03, .05); }
  }

  // ---------- main slab: x from -27 to 27 ----------
  const SL0 = -27, SL1 = 23, END = 4.2;
  B.push(SL0, 0, 0); corridorFacade(SL1 - SL0, 11); B.pop();
  // building mass behind the corridor
  B.box(mats.wall, SL1 - SL0, H, DEPTH - CORR - .25, (SL0 + SL1) / 2, H / 2, -CORR - .25 - (DEPTH - CORR - .25) / 2);
  // back facade windows (east side)
  B.push(SL1, 0, -DEPTH, Math.PI);
  for (let k = 0; k < ST; k++) for (let i = 0; i < 11; i++) windowUnit(B, mats, i * 4.55 + 1.2, k * SH + .95, .1, 2.2, 1.45, { cols: 2, transom: false });
  B.pop();
  // solid end section (gate end) with small windows on front and side
  B.push(SL1, 0, .25); punchedFace(END, H, 2, ST); B.pop();
  B.box(mats.wall, END, H, DEPTH - .3, SL1 + END / 2, H / 2, -DEPTH / 2 + .1);
  B.push(SL1 + END, 0, -DEPTH, Math.PI / 2); punchedFace(DEPTH, H, 5, ST); B.pop();
  // roof: parapet, cornice and drip line
  const RX0 = SL0 - 19, RX1 = SL1 + END;
  B.box(mats.wall, SL1 + END - SL0, 1.1, .35, (SL0 + SL1 + END) / 2, H + .55, -.05);
  B.box(mats.trim, SL1 + END - SL0 + .6, .32, DEPTH + .7, (SL0 + SL1 + END) / 2, H + 1.2, -DEPTH / 2 + .1);
  B.box(mats.roof, SL1 + END - SL0, .1, DEPTH, (SL0 + SL1 + END) / 2, H + 1.4, -DEPTH / 2);
  // ground plinth
  B.box(mats.trimDark, SL1 + END - SL0, .35, DEPTH + .3, (SL0 + SL1 + END) / 2, .17, -DEPTH / 2 + .1);

  // ---------- stair tower: x from -34 to -27, protrudes 1.6 m ----------
  const TX0 = -34, TW = 7, TF = 1.6, TH = H + 2.6;
  B.push(TX0, 0, TF);
  {
    const holes = [], wins = [];
    holes.push({ x: .55, y: 0, w: 2.3, h: 2.2, arch: true }, { x: TW - 2.85, y: 0, w: 2.3, h: 2.2, arch: true });
    for (let k = 1; k < ST; k++) { const o = { x: 1.35, y: k * SH + .55, w: TW - 2.7, h: 2.35 }; holes.push(o); wins.push(o); }
    holes.push({ x: 1.35, y: ST * SH + .4, w: TW - 2.7, h: 1.4 }); wins.push(holes[holes.length - 1]);
    B.wall(mats.wall, TW, TH, .35, holes);
    for (const o of wins) windowUnit(B, mats, o.x, o.y, -.2, o.w, o.h, { cols: 3 });
    // dark arched doorways with doors inside
    for (const o of holes.slice(0, 2)) {
      B.box(mats.dark, o.w, o.h + o.w / 2, .05, o.x + o.w / 2, (o.h + o.w / 2) / 2, -1.4);
      B.box(mats.door, o.w * .8, 2.1, .06, o.x + o.w / 2, 1.05, -1.35);
      B.box(mats.trim, o.w + .3, .12, .5, o.x + o.w / 2, .06, .1);
    }
    // spandrel trim lines between storeys
    for (let k = 1; k <= ST; k++) B.box(mats.trim, TW + .08, .16, .06, TW / 2, k * SH + .3, .03);
  }
  B.pop();
  B.box(mats.wall, TW, TH, 9.5, TX0 + TW / 2, TH / 2, TF - .35 - 4.75);
  // narrow windows on the tower sides, in the part that stands forward of the corridor
  for (const side of [0, 1]) {
    B.push(side ? TX0 + TW : TX0, 0, side ? TF - 3.2 : TF - 1.2, side ? Math.PI / 2 : -Math.PI / 2);
    for (let k = 1; k < ST; k++) windowUnit(B, mats, side ? .9 : -1.9, k * SH + .7, .04, 1.0, 2.1, { cols: 1, transom: false });
    B.pop();
  }
  // stepped top
  B.box(mats.trim, TW + .5, .3, 10.1, TX0 + TW / 2, TH + .15, TF - 4.9);
  B.box(mats.wall, 5.2, 1.1, 5.4, TX0 + TW / 2, TH + .85, TF - 3.2);
  B.box(mats.trim, 5.5, .22, 5.7, TX0 + TW / 2, TH + 1.5, TF - 3.2);
  B.box(mats.wall, 3.4, .9, 3.6, TX0 + TW / 2, TH + 2.05, TF - 3.2);
  B.box(mats.trim, 3.7, .2, 3.9, TX0 + TW / 2, TH + 2.6, TF - 3.2);
  // lightning rod
  B.cyl(mats.metal, .05, .07, 8, TX0 + TW / 2, TH + 6.7, TF - 3.2, 6);
  for (let i = 0; i < 9; i++) B.cyl(mats.metal, .16, .16, .05, TX0 + TW / 2, TH + 4 + i * .75, TF - 3.2, 8);
  // downpipe
  B.cyl(mats.frame, .07, .07, TH, TX0 + TW + .15, TH / 2, TF - 1.75, 8);

  // ---------- wing with arched balconies: x from -46 to -34 ----------
  const WX0 = -46, WW = 12;
  B.push(WX0, 0, 0);
  {
    const holes = [], recess = [];
    for (let k = 0; k < ST; k++) for (const xc of [3.1, WW - 3.1]) {
      if (k === 0) { const o = { x: xc - 1.45, y: .7, w: 2.9, h: 1.5, arch: true }; holes.push(o); recess.push(['grille', o]); }
      else { const o = { x: xc - 1.6, y: k * SH + .15, w: 3.2, h: 1.55, arch: true }; holes.push(o); recess.push(['balc', o, k]); }
    }
    B.wall(mats.wall, WW, H, .4, holes);
    for (const [kind, o, k] of recess) {
      if (kind === 'grille') grille(B, mats, o.x, o.y, -.15, o.w, o.h, true, .14);
      else {
        // balcony: parapet in the arch, a window on the recessed wall behind, floor and side walls
        B.box(mats.trim, o.w, 1.0, .14, o.x + o.w / 2, k * SH + .65, -.2);
        B.box(mats.trim, o.w + .1, .09, .3, o.x + o.w / 2, k * SH + 1.18, -.2);
        B.box(mats.wall, o.w + .6, SH, .2, o.x + o.w / 2, k * SH + SH / 2, -1.8);
        windowUnit(B, mats, o.x + .45, k * SH + .9, -1.65, o.w - .9, 1.55, { cols: 2 });
        B.box(mats.wall, o.w, .2, 1.8, o.x + o.w / 2, k * SH + .1, -.9);
        B.box(mats.shade, o.w, .2, 1.8, o.x + o.w / 2, k * SH + o.h + 1.6, -.9);
      }
    }
    for (let k = 1; k <= ST; k++) B.box(mats.trim, WW + .1, .2, .1, WW / 2, k * SH - .05, .03);
  }
  B.pop();
  B.box(mats.wall, WW, H, DEPTH - 2, WX0 + WW / 2, H / 2, -2 - (DEPTH - 2) / 2);
  // wing end (north side) with an open corridor along the depth
  B.push(WX0, 0, -DEPTH, -Math.PI / 2); corridorFacade(DEPTH, 3, { groundPattern: ['grille', 'wall', 'grille'] }); B.pop();
  B.box(mats.wall, .5, H, .5, WX0 - .25, H / 2, -.25);
  B.box(mats.wall, WW + 7, 1.1, .35, WX0 + (WW + 7) / 2, H + .55, -.05);
  B.box(mats.trim, WW + TW + .6, .32, DEPTH + .7, WX0 + (WW + TW) / 2, H + 1.2, -DEPTH / 2 + .1);
  B.box(mats.roof, WW + TW, .1, DEPTH, WX0 + (WW + TW) / 2, H + 1.4, -DEPTH / 2);
  B.box(mats.trimDark, WW, .35, DEPTH + .3, WX0 + WW / 2, .17, -DEPTH / 2 + .1);

  // ---------- telecom mast on the wing roof ----------
  {
    const bx = WX0 + 4, bz = -DEPTH + 4, y0 = H + 1.45, hgt = 15, w0 = 2.4, w1 = .9, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const corner = (t, i) => { const w = (w0 + (w1 - w0) * t) / 2, s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return V(bx + s[0] * w, y0 + t * hgt, bz + s[1] * w); };
    for (let i = 0; i < 4; i++) B.rod(mats.mast, corner(0, i), corner(1, i), .07);
    const N = 8;
    for (let s = 0; s <= N; s++) for (let i = 0; i < 4; i++) {
      const t = s / N, t2 = (s + 1) / N;
      B.rod(mats.mast, corner(t, i), corner(t, (i + 1) % 4), .035);
      if (s < N) B.rod(mats.mast, corner(t, i), corner(t2, (i + 1) % 4), .03);
    }
    for (const [a, h] of [[0, .78], [Math.PI * .66, .78], [Math.PI * 1.33, .78], [Math.PI / 3, .55], [Math.PI, .55]]) {
      const r = .75; B.box(mats.antenna, .32, 1.5, .14, bx + Math.cos(a) * r, y0 + hgt * h, bz + Math.sin(a) * r, -a);
    }
    for (const [a, y] of [[.4, .62], [2.6, .45]]) {
      const d = new THREE.CylinderGeometry(.55, .2, .35, 18); const m = new THREE.Matrix4().compose(V(bx + Math.cos(a) * .95, y0 + hgt * y, bz + Math.sin(a) * .95), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, Math.PI / 2)), V(1, 1, 1));
      B.add(mats.antenna, d, m);
    }
    B.cyl(mats.mast, .04, .04, 3, bx, y0 + hgt + 1.5, bz, 5);
    B.box(mats.trimDark, 3.2, .3, 3.2, bx, y0 + .15, bz);
  }

  // AC units here and there on the back wall
  for (const [x, y] of [[-20, 4.6], [-6, 8.1], [8, 4.6], [14, 11.6]]) B.box(mats.frame, .9, .6, .35, x, y, -DEPTH - .18);

  const group = B.build();
  // "V / ASOGLI COMPLEX" lettering on the tower
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshStandardMaterial({
    map: textTexture([{ text: 'V', size: 250, y: 150 }, { text: 'ASOGLI COMPLEX', size: 118, y: 390 }]), transparent: true, roughness: .6,
  }));
  sign.position.set(TX0 + TW / 2, 2.95, TF + .02); sign.scale.setScalar(.62);
  group.add(sign);
  return group;
}
