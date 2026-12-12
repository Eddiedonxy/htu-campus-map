// Asogli Complex (V Block), surveyed from DNY's photos (IMG_3581, 3583, 3588).
// Local frame: x runs along the building (wing at -x, gate end at +x), y up,
// the road-facing front is z = 0 and the building runs back to z = -DEPTH.
//
// What the photos show, and what is modelled here:
//  - 4 storeys (ground + 3), flat roof slab with a deep chamfered overhang and exposed beams.
//  - Main slab: 7 bays of open corridor. Each bay per upper floor: a light parapet with two long
//    slots, a dark-framed 3-light window with top lights and a brown panel door on the back wall,
//    short piers between bays, downstand beams under every slab.
//  - Ground floor: deep piers with white railings, white louvred windows and plain infill.
//  - Gate end: a solid core with pairs of small louvred windows, then open corridors along the
//    end face. Downpipe at the core junction.
//  - Stair tower: narrow recessed strip with tall windows, a wide recessed bay with big 4-light
//    windows and cream spandrels, two arched openings at ground, "V / ASOGLI COMPLEX" lettering,
//    a stepped crown and a lightning rod.
//  - Wing: two semicircular-arched balconies per upper floor, two arched grilled windows at ground,
//    a solid corner with slit windows, open corridors along its end face, a lattice mast behind.
import * as THREE from 'three';
import { Builder, windowUnit, grille, louvre, textTexture, slottedParapet } from './kit.js';

const SH = 3.4, ST = 4, H = SH * ST, DEPTH = 16, CORR = 2.4, OV = .95;

export function buildVBlock(M) {
  const B = new Builder();
  const dark = { ...M, frame: M.winFrame, glass: M.vglass, sill: M.parapet };

  const win = (x, y, z, w, h, cols = 3) => windowUnit(B, dark, x, y, z, w, h, { cols });
  const door = (x, y, z, w = .95, h = 2.15) => {
    B.box(M.door, w, h, .05, x + w / 2, y + h / 2, z - .03);
    for (const yy of [.55, 1.35]) B.box(M.doorPanel, w - .3, .6, .02, x + w / 2, y + yy + .3, z);
    B.box(M.winFrame, w + .12, .07, .08, x + w / 2, y + h + .03, z);
    B.box(M.winFrame, .06, h, .08, x - .03, y + h / 2, z); B.box(M.winFrame, .06, h, .08, x + w + .03, y + h / 2, z);
  };
  const rail = (x, y, z, w, h = 1.15) => {
    for (let bx = x + .06; bx < x + w; bx += .12) B.box(M.grille, .028, h, .028, bx, y + h / 2, z);
    for (const yy of [.06, h - .04]) B.box(M.grille, w, .05, .05, x + w / 2, y + yy, z);
  };
  const smallLouvre = (x, y, z, w = .62, h = .72) => {
    B.box(M.dark, w, h, .02, x + w / 2, y + h / 2, z);
    louvre(B, M, x, y, z + .06, w, h);
    B.box(M.parapet, w + .14, .06, .14, x + w / 2, y - .03, z + .05);
  };

  // ---------- open-corridor facade ----------
  // len along local x, front at z = 0, corridor CORR deep. ground: one kind per bay.
  function corridorFacade(len, bays, ground, { doors = true, piersAtGround = true } = {}) {
    const bw = len / bays;
    for (let i = 0; i <= bays; i++) {
      const x = i * bw;
      B.box(M.wall, .45, H, .5, x, H / 2, -.25);
      if (piersAtGround) B.box(M.wall, .45, SH, CORR - .5, x, SH / 2, -.5 - (CORR - .5) / 2);
    }
    for (let k = 1; k <= ST; k++) {
      // slab and its downstand edge beam
      if (k < ST) B.box(M.shade, len, .2, CORR, len / 2, k * SH, -CORR / 2);
      B.box(M.trim, len, .5, .24, len / 2, k * SH - .2, -.12);
      // transverse beams under the slab at every column line
      for (let i = 0; i <= bays; i++) B.box(M.shade, .3, .38, CORR - .3, i * bw, k * SH - .29, -CORR / 2 - .1);
    }
    // parapets: two long slots in each bay panel
    for (let k = 1; k < ST; k++) for (let i = 0; i < bays; i++)
      slottedParapet(B, M.parapet, M.parapet, i * bw + .23, k * SH + .05, .02, bw - .46, .95, { slots: 2 });
    // back wall of the corridor: per bay a window and a door on upper floors
    for (let k = 0; k < ST; k++) {
      const y0 = k * SH, holes = [], fills = [];
      for (let i = 0; i < bays; i++) {
        const x0 = i * bw, kind = k === 0 ? ground[i % ground.length] : 'upper';
        if (kind === 'upper') {
          const ww = Math.min(2.5, bw - 2.2);
          holes.push({ x: x0 + .55, y: .95, w: ww, h: 1.5 }); fills.push(['win', x0 + .55, y0 + .95, ww, 1.5]);
          if (doors && bw > 3.6) { holes.push({ x: x0 + bw - 1.55, y: .02, w: .95, h: 2.15 }); fills.push(['door', x0 + bw - 1.55, y0 + .02]); }
        } else if (kind === 'rail' || kind === 'louvre') {
          holes.push({ x: x0 + .8, y: .9, w: bw - 1.6, h: 1.45 }); fills.push(['louvre', x0 + .8, y0 + .9, bw - 1.6, 1.45]);
        } else if (kind === 'grille') {
          holes.push({ x: x0 + .8, y: .8, w: bw - 1.6, h: 1.6 }); fills.push(['grille', x0 + .8, y0 + .8, bw - 1.6, 1.6]);
        } else if (kind === 'door') {
          holes.push({ x: x0 + bw / 2 - .5, y: .02, w: 1, h: 2.2 }); fills.push(['door', x0 + bw / 2 - .5, y0 + .02]);
        }
      }
      B.push(0, y0, -CORR); B.wall(M.shade, len, SH, .25, holes); B.pop();
      for (const [kind, x, y, w, h] of fills) {
        if (kind === 'win') win(x, y, -CORR - .1, w, h);
        else if (kind === 'door') door(x, y, -CORR - .12);
        else if (kind === 'grille') grille(B, M, x, y, -CORR - .05, w, h, false, .12);
        else louvre(B, M, x, y, -CORR - .08, w, h);
      }
      // ground-floor front treatment
      if (k === 0) for (let i = 0; i < bays; i++) {
        const x0 = i * bw, kind = ground[i % ground.length];
        if (kind === 'rail') { B.box(M.wall, bw - .45, .45, .3, x0 + bw / 2, .22, -.3); rail(x0 + .25, .45, -.3, bw - .5); }
        if (kind === 'louvre') {
          const holes2 = [{ x: .6, y: .75, w: bw - 1.65, h: 1.55 }];
          B.push(x0 + .22, 0, -.55); B.wall(M.wall, bw - .45, SH - .45, .25, holes2); B.pop();
          louvre(B, M, x0 + .82, .75, -.66, bw - 1.65, 1.55);
          B.box(M.parapet, bw - 1.45, .07, .2, x0 + .82 + (bw - 1.65) / 2, .72, -.48);
        }
        if (kind === 'wall') { B.push(x0 + .22, 0, -.9); B.wall(M.wall, bw - .45, SH - .45, .25, []); B.pop(); smallLouvre(x0 + bw / 2 - .3, 1.5, -.92); }
      }
    }
  }

  // Roof edge with a chamfered soffit and a deep fascia, extruded along an edge.
  // (ax,az)->(bx,bz) is the wall line; (nx,nz) the outward normal.
  function roofEdge(ax, az, bx, bz, nx, nz, ov = OV) {
    const s = new THREE.Shape();
    s.moveTo(0, H - .08); s.lineTo(ov, H + .2); s.lineTo(ov, H + .78); s.lineTo(-.4, H + .78); s.lineTo(-.4, H - .08);
    const len = Math.hypot(bx - ax, bz - az) + ov * 2;
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    const th = Math.atan2(-nz, nx), dir = [Math.sin(th), Math.cos(th)];
    const dx = (bx - ax) / (len - ov * 2), dz = (bz - az) / (len - ov * 2);
    const [sx, sz] = dx * dir[0] + dz * dir[1] > 0 ? [ax - dx * ov, az - dz * ov] : [bx + dx * ov, bz + dz * ov];
    B.add(M.trim, g, new THREE.Matrix4().makeRotationY(th).setPosition(sx, 0, sz));
  }
  const beamStubs = (x0, x1, step, z, along = 'x') => {
    for (let t = x0; t <= x1 + .01; t += step)
      along === 'x' ? B.box(M.shade, .26, .3, OV, t, H - .02, z + OV / 2) : B.box(M.shade, OV, .3, .26, z + OV / 2, H - .02, t);
  };

  // ---------- main slab: x -27 .. 18.5, 7 bays ----------
  const SL0 = -27, BAYS = 7, BW = 6.5, SL1 = SL0 + BAYS * BW;
  B.push(SL0, 0, 0); corridorFacade(SL1 - SL0, BAYS, ['rail', 'wall', 'grille', 'louvre', 'rail', 'louvre', 'rail']); B.pop();
  B.box(M.wall, SL1 - SL0, H, DEPTH - CORR - .25, (SL0 + SL1) / 2, H / 2, -CORR - .25 - (DEPTH - CORR - .25) / 2);
  beamStubs(SL0, SL1, BW, 0);

  // ---------- gate-end core: solid block with pairs of small louvred windows ----------
  const CX1 = SL1 + 6.5, CD = 7;
  B.box(M.wall, CX1 - SL1, H, CD, (SL1 + CX1) / 2, H / 2, -CD / 2);
  for (let k = 0; k < ST; k++) {
    const y = k * SH + 1.55;
    for (const x of [SL1 + 1.0, SL1 + 1.85, SL1 + 4.0, SL1 + 4.85]) smallLouvre(x, y, .02);
    B.push(CX1, 0, 0, Math.PI / 2);
    for (const x of [.9, 1.75, 3.9, 4.75]) smallLouvre(x, y, .02);
    B.pop();
  }
  // vertical construction joint and a full-height downpipe at the junction with the slab
  B.box(M.trimDark, .04, H, .04, SL1 + .02, H / 2, .02);
  B.cyl(M.pipe, .065, .065, H + .5, SL1 + .2, H / 2, .18, 8);
  for (let y = 1; y < H; y += 2.4) B.box(M.pipe, .2, .05, .2, SL1 + .2, y, .1);

  // end face (towards the gate): open corridors along the rest of the depth
  B.push(CX1, 0, -CD, Math.PI / 2); corridorFacade(DEPTH - CD, 2, ['rail', 'louvre'], { doors: true }); B.pop();
  B.box(M.wall, CX1 - SL1 - CORR - .25, H, DEPTH - CD, (SL1 + CX1 - CORR - .25) / 2, H / 2, -CD - (DEPTH - CD) / 2);
  beamStubs(-DEPTH, -CD, (DEPTH - CD) / 2, CX1, 'z');

  // back facade: plain punched windows
  B.push(CX1, 0, -DEPTH, Math.PI);
  for (let k = 0; k < ST; k++) for (let i = 0; i < 13; i++) win(i * 5.4 + 1.6, k * SH + 1.0, .1, 2.2, 1.4, 2);
  B.pop();
  for (const [x, y] of [[-14, 4.6], [-1, 8], [9, 4.6], [14, 11.4]]) B.box(M.winFrame, .9, .6, .35, x, y, -DEPTH - .18);

  // ---------- stair tower: x -34 .. -27, front 1.2 m proud of the corridors ----------
  const TX0 = -34, TW = 7, TF = 1.2, TH = H + 1.4, TB = -9;
  const WY = k => k * SH + .75, WH = 2.3;
  B.push(TX0, 0, TF);
  {
    const strip = { x: .45, y: 4.0, w: 1.35, h: H - 4.0 + .1 };
    const bay = { x: 2.4, y: 4.0, w: 3.95, h: H - 4.0 + .1 };
    const archA = { x: .4, y: 0, w: 1.45, h: 2.05, arch: true };
    const archB = { x: 2.45, y: 0, w: 3.85, h: 1.15, arch: true };
    B.wall(M.wall, TW, TH, .4, [strip, bay, archA, archB]);
    // recessed strip and bay: spandrel panels + windows set back 0.3 m
    for (const o of [strip, bay]) {
      B.push(o.x, o.y, -.5); B.wall(M.shade, o.w, o.h, .15, []); B.pop();
      for (let k = 1; k < ST; k++) {
        win(o.x + .06, WY(k), -.42, o.w - .12, WH, o === bay ? 4 : 2);
        // cream spandrel below each window, with a thin drip line
        const y0 = k === 1 ? o.y : WY(k - 1) + WH;
        B.box(M.parapet, o.w - .02, WY(k) - y0 - .02, .1, o.x + o.w / 2, (y0 + WY(k)) / 2, -.37);
        B.box(M.trimDark, o.w - .02, .03, .12, o.x + o.w / 2, y0 + .02, -.36);
      }
      B.box(M.parapet, o.w - .02, o.y + o.h - (WY(3) + WH), .1, o.x + o.w / 2, (WY(3) + WH + o.y + o.h) / 2, -.37);
    }
    // ground: porches behind both arches
    for (const o of [archA, archB]) {
      const top = o.h + o.w / 2;
      B.box(M.shade, o.w, top, .2, o.x + o.w / 2, top / 2, -2.6);
      B.box(M.shade, .2, top, 2.2, o.x + .1, top / 2, -1.5); B.box(M.shade, .2, top, 2.2, o.x + o.w - .1, top / 2, -1.5);
      B.box(M.shade, o.w, .2, 2.2, o.x + o.w / 2, top + .1, -1.5);
      B.box(M.paving, o.w + .4, .08, 2.6, o.x + o.w / 2, .04, -1.3);
    }
    door(archA.x + .25, 0, -2.48, .95, 2.1);
    grille(B, M, archB.x + 1.0, .7, -2.45, 1.85, .95, true, .12);
    // a thin dark staining line from the crown and under each sill
    for (const x of [1.0, 3.1, 5.6]) B.box(M.stain, .25, 1.2, .01, x, TH - .7, .012);
  }
  B.pop();
  // tower body, leaving room for the two ground-floor porches
  B.box(M.wall, TW, TH, TF - 2.8 - TB, TX0 + TW / 2, TH / 2, TB + (TF - 2.8 - TB) / 2);
  B.box(M.wall, TW, TH - 3.4, 2.15, TX0 + TW / 2, 3.4 + (TH - 3.4) / 2, TF - 1.725);
  // stepped crown and lightning rod
  B.box(M.trim, TW + .2, .22, TF - TB + .2, TX0 + TW / 2, TH + .11, (TF + TB) / 2);
  B.box(M.wall, TW - 1.6, .75, TF - TB - 2, TX0 + TW / 2, TH + .58, (TF + TB) / 2);
  B.box(M.trim, TW - 1.4, .16, TF - TB - 1.8, TX0 + TW / 2, TH + 1.0, (TF + TB) / 2);
  B.box(M.wall, TW - 3.4, .6, TF - TB - 4, TX0 + TW / 2, TH + 1.38, (TF + TB) / 2);
  B.box(M.trim, TW - 3.2, .14, TF - TB - 3.8, TX0 + TW / 2, TH + 1.72, (TF + TB) / 2);
  const RZ = (TF + TB) / 2 + 1.5;
  B.cyl(M.metal, .045, .07, 8.5, TX0 + TW / 2, TH + 1.8 + 4.25, RZ, 6);
  for (let i = 0; i < 11; i++) B.box(M.metal, .5 - i * .025, .03, .03, TX0 + TW / 2, TH + 3 + i * .6, RZ);

  // ---------- wing: x -46 .. -34 ----------
  const WX0 = -46, WW = 12;
  B.push(WX0, 0, 0);
  {
    const holes = [], arches = [-1, 1].map(s => WW / 2 + 1.5 + s * 1.85);
    for (let k = 0; k < ST; k++) for (const xc of arches) {
      if (k === 0) holes.push({ x: xc - 1.25, y: .75, w: 2.5, h: 1.25, arch: true, g: true });
      else holes.push({ x: xc - 1.3, y: k * SH + .02, w: 2.6, h: 1.5, arch: true, k });
    }
    // slit windows in the solid corner
    for (let k = 0; k < ST; k++) holes.push({ x: 1.6, y: k * SH + 1.6, w: .42, h: .78, slit: true });
    B.wall(M.wall, WW, H, .4, holes);
    for (const o of holes) {
      if (o.g) grille(B, M, o.x, o.y, -.18, o.w, o.h, true, .13);
      else if (o.slit) louvre(B, M, o.x, o.y, -.15, o.w, o.h);
      else {
        const k = o.k, y = k * SH;
        // balcony: slotted parapet in the arch, slab band, recessed window and door
        slottedParapet(B, M.parapet, M.parapet, o.x, y + .02, .03, o.w, .95, { slots: 1 });
        B.box(M.parapet, o.w + .5, .38, .12, o.x + o.w / 2, y - .2, .04);
        B.box(M.shade, o.w + .4, SH - .2, .2, o.x + o.w / 2, y + (SH - .2) / 2, -1.9);
        win(o.x + .15, y + .95, -1.78, 1.45, 1.5);
        door(o.x + 1.75, y + .02, -1.78, .75, 2.1);
        B.box(M.shade, .2, o.h + o.w / 2, 1.5, o.x + .1, y + (o.h + o.w / 2) / 2, -1.05);
        B.box(M.shade, .2, o.h + o.w / 2, 1.5, o.x + o.w - .1, y + (o.h + o.w / 2) / 2, -1.05);
        B.box(M.shade, o.w, .25, 1.6, o.x + o.w / 2, y + o.h + o.w / 2 + .1, -1.05);
      }
    }
  }
  B.pop();
  B.box(M.wall, WW - CORR - .25, H, DEPTH - 2, WX0 + CORR + .25 + (WW - CORR - .25) / 2, H / 2, -2 - (DEPTH - 2) / 2);
  B.box(M.wall, CORR + .3, H, 2.6, WX0 + (CORR + .3) / 2, H / 2, -1.3);
  // wing end: open corridors along the depth, ground floor open on columns
  B.push(WX0, 0, -DEPTH, -Math.PI / 2); corridorFacade(DEPTH - 2.6, 3, ['open', 'open', 'open'], { piersAtGround: false }); B.pop();
  beamStubs(-DEPTH, -2.6, (DEPTH - 2.6) / 3, WX0, 'z');
  // downpipes on the wing
  B.cyl(M.pipe, .065, .065, H + .5, TX0 - .25, H / 2, .2, 8);
  B.cyl(M.pipe, .065, .065, H + .5, WX0 + .2, H / 2, .2, 8);

  // ---------- one roof over everything ----------
  const RX0 = WX0, RX1 = CX1;
  B.box(M.roof, RX1 - RX0 + OV * 2 - .1, .12, DEPTH + OV * 2 - .1, (RX0 + RX1) / 2, H + .62, -DEPTH / 2);
  B.box(M.shade, RX1 - RX0, .25, DEPTH, (RX0 + RX1) / 2, H + .1, -DEPTH / 2);
  roofEdge(RX0, 0, TX0, 0, 0, 1); roofEdge(TX0 + TW, 0, RX1, 0, 0, 1);
  roofEdge(RX0, -DEPTH, RX1, -DEPTH, 0, -1);
  roofEdge(RX0, 0, RX0, -DEPTH, -1, 0); roofEdge(RX1, 0, RX1, -DEPTH, 1, 0);
  beamStubs(RX0 + 1, TX0 - 1, 3.5, 0);
  // ground plinth
  B.box(M.trimDark, RX1 - RX0, .3, DEPTH, (RX0 + RX1) / 2, .15, -DEPTH / 2);

  // ---------- telecom mast behind the wing ----------
  {
    const bx = WX0 + 5, bz = -DEPTH + 4, y0 = H + .68, hgt = 16, w0 = 2.4, w1 = .8, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const corner = (t, i) => { const w = (w0 + (w1 - w0) * t) / 2, s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return V(bx + s[0] * w, y0 + t * hgt, bz + s[1] * w); };
    for (let i = 0; i < 4; i++) B.rod(M.mast, corner(0, i), corner(1, i), .07);
    const N = 9;
    for (let s = 0; s <= N; s++) for (let i = 0; i < 4; i++) {
      const t = s / N, t2 = (s + 1) / N;
      B.rod(M.mastRed, corner(t, i), corner(t, (i + 1) % 4), .035);
      if (s < N) B.rod(M.mast, corner(t, i), corner(t2, (i + 1) % 4), .03);
    }
    for (const [a, h] of [[0, .62], [Math.PI * .66, .62], [Math.PI * 1.33, .62], [Math.PI / 3, .78], [Math.PI, .78]]) {
      const r = .72; B.box(M.antenna, .3, 1.4, .14, bx + Math.cos(a) * r, y0 + hgt * h, bz + Math.sin(a) * r, -a);
    }
    for (const [a, y] of [[.4, .5], [2.6, .42], [4.2, .55]]) {
      const d = new THREE.CylinderGeometry(.45, .18, .3, 18); const m = new THREE.Matrix4().compose(V(bx + Math.cos(a) * .95, y0 + hgt * y, bz + Math.sin(a) * .95), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, Math.PI / 2)), V(1, 1, 1));
      B.add(M.antenna, d, m);
    }
    B.cyl(M.mast, .04, .04, 3, bx, y0 + hgt + 1.5, bz, 5);
    B.box(M.trimDark, 3.2, .3, 3.2, bx, y0 + .15, bz);
  }

  // ---------- tall LED street lamp in front of the wing (seen in IMG_3581) ----------
  B.cyl(M.metal, .07, .11, 11.5, WX0 + 4.5, 5.75, 2.2, 10);
  B.box(M.metal, .14, .1, 1.3, WX0 + 4.5, 11.4, 1.6);
  B.box(M.lampHead, .45, .1, .9, WX0 + 4.5, 11.38, .9);

  const group = B.build();
  // "V / ASOGLI COMPLEX" lettering above the wide arch
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({
    map: textTexture([{ text: 'V', size: 230, y: 170, weight: 700 }, { text: 'ASOGLI COMPLEX', size: 96, y: 380, weight: 800 }], { color: '#1d1d1f' }), transparent: true, roughness: .7,
  }));
  sign.position.set(TX0 + 2.45 + 3.85 / 2, 3.55, TF + .02);
  group.add(sign);
  return group;
}

export const V_DEPTH = DEPTH;
