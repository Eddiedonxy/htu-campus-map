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
        } else if (kind === 'fence') {
          holes.push({ x: x0 + .35, y: .02, w: bw - .7, h: SH - .7 });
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
        if (kind === 'fence') { B.box(M.wall, bw - .45, .3, .3, x0 + bw / 2, .15, -.3); rail(x0 + .25, .3, -.3, bw - .5, 1.5); B.box(M.dark, bw - .7, SH - .8, .05, x0 + bw / 2, (SH - .8) / 2, -CORR - .4); }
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
  // 3 bays: the satellite imagery (2026-12-14) shows the whole block is ~45 m along the road
  const SL0 = -27, BAYS = 3, BW = 6.5, SL1 = SL0 + BAYS * BW;
  B.push(SL0, 0, 0); corridorFacade(SL1 - SL0, BAYS, ['rail', 'wall', 'grille', 'louvre', 'rail', 'louvre', 'rail']); B.pop();
  B.box(M.wall, SL1 - SL0, H, DEPTH - CORR - .5, (SL0 + SL1) / 2, H / 2, -CORR - .25 - (DEPTH - CORR - .5) / 2);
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


  // ---------- stair tower: x -34 .. -27, front 1.2 m proud of the corridors ----------
  // From IMG_3829/3830 (front-on): one wide arch over a raised porch with steps, the glazed
  // lobby screen behind it, "V / ASOGLI COMPLEX" painted above the arch, and a single column
  // of big windows at the stair landings (half-levels) with cream spandrels. The narrow strip of
  // tall windows seen in IMG_3581 is on the tower's side face, above a side arch into the porch.
  const TX0 = -33.2, TW = 6.2, TF = 1.2, TH = H + 2.4, TB = -9;
  const LY = [6.7, 9.9, 13.1], WH = 2.15;
  const arch = { x: .9, y: 0, w: 4.4, h: 2.3, arch: true };
  const bay = { x: 1.7, y: 6.5, w: 2.8, h: TH - 1.0 - 6.5 };
  const PZ = TF - 3.2; // back of the porch (glazed screen)
  B.push(TX0, 0, TF);
  {
    B.wall(M.wall, TW, TH, .4, [arch, bay]);
    // recessed window bay: back panel, windows at the landings, spandrels with drip lines
    B.push(bay.x, bay.y, -.55); B.wall(M.shade, bay.w, bay.h, .15, []); B.pop();
    LY.forEach((y, k) => {
      win(bay.x + .06, y, -.44, bay.w - .12, WH, 4);
      const y0 = k === 0 ? bay.y : LY[k - 1] + WH;
      if (y - y0 > .05) { B.box(M.parapet, bay.w - .02, y - y0 - .02, .1, bay.x + bay.w / 2, (y0 + y) / 2, -.38); B.box(M.trimDark, bay.w - .02, .03, .12, bay.x + bay.w / 2, y0 + .02, -.37); }
    });
    B.box(M.parapet, bay.w - .02, bay.y + bay.h - (LY[2] + WH), .1, bay.x + bay.w / 2, (LY[2] + WH + bay.y + bay.h) / 2, -.38);
    // staining streaks from the crown and the window sills
    for (const x of [.8, 2.4, 3.9, 5.9]) B.box(M.stain, .3, 1.6, .01, x, TH - .9, .012);
    for (const y of LY) for (const x of [2.1, 4.6]) B.box(M.stain, .18, .9, .01, x, y - .55, .012);
  }
  B.pop();
  // porch: raised floor, steps, side walls with side arches, ceiling, glazed lobby screen
  {
    const x0 = TX0 + arch.x, x1 = x0 + arch.w, top = arch.h + arch.w / 2;
    B.box(M.paving, TW + 2.4, .15, 2.2, TX0 + TW / 2, .075, TF + 1.1);           // apron in front
    for (let i = 0; i < 2; i++) { const t = .3 + i * .15; B.box(M.paving, arch.w + .6, t, .42, (x0 + x1) / 2, t / 2, TF + .25 - i * .42); B.box(M.trimDark, arch.w + .6, .02, .03, (x0 + x1) / 2, t - .01, TF + .46 - i * .42); } // steps rising into the arch
    B.box(M.paving, TW - .4, .6, TF - .4 - PZ, TX0 + TW / 2, .3, (TF - .4 + PZ) / 2); // porch floor
    B.box(M.shade, TW - .4, .25, TF - .4 - PZ, TX0 + TW / 2, top + .45, (TF - .4 + PZ) / 2); // porch ceiling
    // side walls with arched openings (left one is the dark arch in IMG_3581, right one in IMG_3829)
    for (const [sx, rot] of [[TX0, -Math.PI / 2], [TX0 + TW, Math.PI / 2]]) {
      B.push(sx, 0, rot < 0 ? PZ : TF, rot);
      const L = TF - PZ;
      B.wall(M.wall, L, TH, .4, [{ x: rot < 0 ? L - 2.25 - .25 : .25, y: .6, w: 1.6, h: 1.55, arch: true }]);
      B.pop();
    }
    // glazed screen with double glass doors
    const sw = TW - .8, sh = 4.0, sx0 = TX0 + .4;
    B.box(M.vglass, sw, sh, .05, sx0 + sw / 2, .6 + sh / 2, PZ);
    for (let i = 0; i <= 5; i++) B.box(M.winFrame, .08, sh, .12, sx0 + i * sw / 5, .6 + sh / 2, PZ + .05);
    for (const y of [.6, .6 + 2.3, .6 + 3.15, .6 + sh]) B.box(M.winFrame, sw, .08, .12, sx0 + sw / 2, y, PZ + .05);
    B.box(M.metal, .04, .5, .04, TX0 + TW / 2 - .12, 1.7, PZ + .14); B.box(M.metal, .04, .5, .04, TX0 + TW / 2 + .12, 1.7, PZ + .14);
    // CCTV camera under the sign
    B.box(M.grille, .18, .14, .3, TX0 + TW / 2, 4.6, TF + .15); B.box(M.dark, .1, .1, .02, TX0 + TW / 2, 4.6, TF + .31);
  }
  // tower body behind the porch, and the upper part over it
  B.box(M.wall, TW, TH, PZ - TB, TX0 + TW / 2, TH / 2, TB + (PZ - TB) / 2);
  B.box(M.wall, TW - .8, TH - 4.6, TF - .8 - PZ, TX0 + TW / 2, 4.6 + (TH - 4.6) / 2, (TF - .8 + PZ) / 2);
  // narrow strip of tall windows on the tower's left side face (IMG_3581), at the landing levels
  B.push(TX0, 0, TF - .25, -Math.PI / 2);
  for (const y of LY) { B.box(M.shade, 1.1, WH + .1, .05, -.85 + .55, y + WH / 2, -.02); win(-.85 + .05 + -0, y, .04, 1.0, WH, 2); }
  B.pop();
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
  const WX0 = -46, WW = 12.8;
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
  // wing end (the car-park end, IMG_3858/3859): open galleries, steel railings between the ground-floor piers
  B.push(WX0, 0, -DEPTH, -Math.PI / 2); corridorFacade(DEPTH - 2.6, 3, ['fence', 'fence', 'fence'], { piersAtGround: false }); B.pop();
  // the "V" painted high on the corner pier by the road
  { const v = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'V', size: 360, y: 300 }], { w: 512, h: 400, color: '#3a3430' }), transparent: true, roughness: .8 }));
    v.position.set(WX0 - .03, 2 * SH + 1.6, -1.3); v.rotation.y = -Math.PI / 2; B.extra = (B.extra || []); B.extra.push(v); }
  beamStubs(-DEPTH, -2.6, (DEPTH - 2.6) / 3, WX0, 'z');
  // downpipes on the wing
  B.cyl(M.pipe, .065, .065, H + .5, TX0 - .25, H / 2, .2, 8);
  B.cyl(M.pipe, .065, .065, H + .5, WX0 + .2, H / 2, .2, 8);

  // ---------- the hollow: an open courtyard behind the main slab (IMG_3845-3848) ----------
  // Classrooms on every floor open onto galleries that run right round the courtyard, with the
  // same slotted parapets, downstand beams and roof overhang as the road side. A switchback ramp
  // with solid slotted parapets climbs along the tower end of the courtyard.
  const CQ0 = -DEPTH - CORR, CQ1 = CQ0 - 10, BG = CQ1 - CORR, BACK = BG - 7.4,   // ~36 m deep overall, as the OSM outline
  CB = 5;
  const XA = SL0 + CORR, XB = SL1 - CORR;   // courtyard x range
  B.push(SL1, 0, CQ0, Math.PI); corridorFacade(SL1 - SL0, CB, ['upper']); B.pop();            // gallery along the main slab
  B.push(SL0, 0, CQ1, 0); corridorFacade(SL1 - SL0, CB, ['upper']); B.pop();                  // gallery along the back range
  B.push(XA, 0, CQ0, Math.PI / 2); corridorFacade(CQ0 - CQ1, 3, ['upper']); B.pop();           // tower end
  B.push(XB, 0, CQ1, -Math.PI / 2); corridorFacade(CQ0 - CQ1, 3, ['upper']); B.pop();          // gate end
  // ranges round the courtyard
  B.box(M.wall, CX1 - TX0, H, BG - .25 - BACK - CORR - .25, (TX0 + CX1) / 2, H / 2, (BG - .25 + BACK + CORR + .25) / 2);   // back range, behind its outer gallery
  B.box(M.wall, SL0 - .25 - TX0, H, -DEPTH - BG, (TX0 + SL0 - .25) / 2, H / 2, (-DEPTH + BG) / 2);        // tower-end range
  B.box(M.wall, CX1 - SL1 - .25, H, -DEPTH - BG, (SL1 + .25 + CX1) / 2, H / 2, (-DEPTH + BG) / 2);        // gate-end range
  // courtyard floor: worn concrete and grass
  B.box(M.paving, XB - XA, .08, CQ0 - CQ1, (XA + XB) / 2, .04, (CQ0 + CQ1) / 2);
  // back face (seen receding in IMG_3858/3859): open galleries with slotted parapets like the road side
  B.push(CX1, 0, BACK, Math.PI); corridorFacade(CX1 - TX0, 5, ['louvre', 'door', 'louvre', 'louvre', 'louvre']); B.pop();
  beamStubs(TX0, CX1, (CX1 - TX0) / 5, BACK - OV);
  // ---------- far (car-park) corner, IMG_3858/3859: the block is a full square, as on the satellite ----------
  // End face: the galleries carry on behind the wing, then a solid corner with pairs of small louvred
  // vents on every floor and a roof edge that kinks up over it. The back face of the corner has arched
  // balconies like the wing front.
  {
    const ZG = -28, KZ = BACK;                    // galleries run back to ZG, solid corner from ZG to the back
    B.push(WX0, 0, ZG, -Math.PI / 2); corridorFacade(-DEPTH - ZG, 2, ['fence', 'fence'], { piersAtGround: false }); B.pop();
    beamStubs(ZG, -DEPTH, (-DEPTH - ZG) / 2, WX0, 'z');
    B.box(M.wall, TX0 - WX0 - CORR - .25, H, -DEPTH - ZG, (WX0 + CORR + .25 + TX0) / 2, H / 2, (-DEPTH + ZG) / 2);   // behind the galleries
    B.box(M.wall, TX0 - WX0, H, ZG - KZ - 2.2, (WX0 + TX0) / 2, H / 2, (ZG + KZ + 2.2) / 2);                         // solid corner
    for (let k = 0; k < ST; k++) {
      const y = k * SH + 1.55;
      B.push(WX0, 0, KZ + 2.2, -Math.PI / 2); for (const x of [1.6, 6.4]) smallLouvre(x, y, .02); B.pop();
    }
    B.box(M.trimDark, .04, H, .04, WX0, H / 2, ZG - .02);                        // construction joint
    B.cyl(M.pipe, .065, .065, H + .5, WX0 - .18, H / 2, ZG - .3, 8);             // downpipe at the joint
    // back face of the corner: two arched balconies per upper floor, grilled arches at ground
    B.push(TX0, 0, KZ, Math.PI);
    {
      const W2 = TX0 - WX0, holes = [];
      for (let k = 0; k < ST; k++) for (const xc of [W2 / 2 - 1.85, W2 / 2 + 1.85]) {
        if (k === 0) holes.push({ x: xc - 1.25, y: .75, w: 2.5, h: 1.25, arch: true, g: true });
        else holes.push({ x: xc - 1.3, y: k * SH + .02, w: 2.6, h: 1.5, arch: true, k });
      }
      B.wall(M.wall, W2, H, .4, holes);
      for (const o of holes) {
        if (o.g) { grille(B, M, o.x, o.y, -.18, o.w, o.h, true, .13); continue; }
        const y = o.k * SH;
        slottedParapet(B, M.parapet, M.parapet, o.x, y + .02, .03, o.w, .95, { slots: 1 });
        B.box(M.parapet, o.w + .5, .38, .12, o.x + o.w / 2, y - .2, .04);
        B.box(M.shade, o.w + .4, SH - .2, .2, o.x + o.w / 2, y + (SH - .2) / 2, -1.9);
        win(o.x + .15, y + .95, -1.78, 1.45, 1.5);
        B.box(M.shade, .2, o.h + o.w / 2, 1.8, o.x + .1, y + (o.h + o.w / 2) / 2, -1);
        B.box(M.shade, .2, o.h + o.w / 2, 1.8, o.x + o.w - .1, y + (o.h + o.w / 2) / 2, -1);
      }
    }
    B.pop();
    // roof edge kinking up over the solid corner (a raised, sloping fascia)
    const up = 1.6, run = 2.2, zK = ZG - 1;
    B.box(M.trim, .5, up, zK - run - KZ + OV, WX0 - OV + .25, H + .78 + up / 2, (zK - run + KZ - OV) / 2);
    const tilt = (x, zA, yA, zB, yB) => { const L = Math.hypot(zB - zA, yB - yA); B.add(M.trim, new THREE.BoxGeometry(.5, .5, L), new THREE.Matrix4().makeRotationX(Math.atan2(-(yB - yA), zB - zA)).setPosition(x, (yA + yB) / 2, (zA + zB) / 2)); };
    tilt(WX0 - OV + .25, zK, H + .78 + .25, zK - run, H + .78 + up - .25);
    B.box(M.trim, TX0 - WX0 - 2 + OV, up, .5, (WX0 - OV + TX0 - 2) / 2, H + .78 + up / 2, KZ - OV + .25);   // wraps the back corner
  }
  B.push(CX1, 0, -DEPTH, Math.PI / 2); for (let k = 0; k < ST; k++) for (let i = 0; i < 5; i++) win(i * 5.4 + 1.8, k * SH + 1.0, .1, 2.2, 1.4, 2); B.pop();
  // switchback ramp: two lanes, each run climbs half a storey (IMG_3846/3847)
  {
    const tilt = (mat, x, w, t, zA, yA, zB, yB) => {
      const dz = zB - zA, dy = yB - yA, L = Math.hypot(dz, dy);
      const m = new THREE.Matrix4().makeRotationX(Math.atan2(-dy, dz)).setPosition(x, (yA + yB) / 2, (zA + zB) / 2);
      B.add(mat, new THREE.BoxGeometry(w, t, L), m);
    };
    const LW = 2.3, xIn = XA + LW / 2, xOut = XA + LW * 1.5, zN = CQ0 - 2.2, zS = CQ1 + 2.2;
    for (let k = 0; k < ST - 1; k++) {
      const y0 = k * SH, ym = y0 + SH / 2, y1 = y0 + SH;
      tilt(M.shade, xOut, LW, .22, zS, y0 + .1, zN, ym);               // run up, outer lane
      tilt(M.shade, xIn, LW, .22, zN, ym, zS, y1);                      // run back, inner lane
      B.box(M.shade, LW * 2, .22, 2.2, XA + LW, ym - .1 + .1, CQ0 - 1.1); // landing at the main-slab end
      // solid parapets with a row of slots, along the outer edge of both runs
      for (const [x, ya, yb, za, zb] of [[XA + LW * 2 - .1, y0 + .1, ym, zS, zN], [XA + LW - .05, ym, y1, zN, zS]]) {
        tilt(M.parapet, x, .2, 1.0, za, ya + .6, zb, yb + .6);
        tilt(M.shade, x + (x > XA + LW + .5 ? .11 : -.11), .02, .1, za + (zb - za) * .1, ya + .65 + (yb - ya) * .1, zb - (zb - za) * .1, yb + .65 - (yb - ya) * .1);
      }
      B.box(M.parapet, .2, 1.1, 2.2, XA + LW * 2 - .1, ym + .45, CQ0 - 1.1);
      // slim columns under the runs
      for (const z of [zS + 2, (zS + zN) / 2, zN - 2]) B.box(M.wall, .3, ym, .3, xOut, ym / 2, z);
    }
  }

  // ---------- one roof over everything ----------
  const RX0 = WX0, RX1 = CX1;
  B.box(M.roof, RX1 - RX0 + OV * 2 - .1, .12, DEPTH + OV * 2 - .1, (RX0 + RX1) / 2, H + .62, -DEPTH / 2);
  B.box(M.shade, RX1 - RX0, .25, DEPTH, (RX0 + RX1) / 2, H + .1, -DEPTH / 2);
  roofEdge(RX0, 0, TX0, 0, 0, 1); roofEdge(TX0 + TW, 0, RX1, 0, 0, 1);
  // roof over the ranges round the courtyard, open over the courtyard itself
  for (const [x0, x1, z0, z1] of [[TX0, CX1, -DEPTH, CQ0], [TX0, CX1, CQ1, BACK], [TX0, XA, CQ0, CQ1], [XB, CX1, CQ0, CQ1], [WX0, TX0, -DEPTH, BACK]]) {
    B.box(M.roof, x1 - x0, .12, z0 - z1, (x0 + x1) / 2, H + .62, (z0 + z1) / 2);
    B.box(M.shade, x1 - x0, .25, z0 - z1, (x0 + x1) / 2, H + .1, (z0 + z1) / 2);
  }
  roofEdge(RX0, BACK, RX1, BACK, 0, -1);
  roofEdge(RX0, 0, RX0, BACK, -1, 0); roofEdge(RX1, 0, RX1, BACK, 1, 0);
  roofEdge(XA, CQ0, XB, CQ0, 0, -1); roofEdge(XA, CQ1, XB, CQ1, 0, 1);
  roofEdge(XA, CQ0, XA, CQ1, 1, 0); roofEdge(XB, CQ0, XB, CQ1, -1, 0);
  beamStubs(XA, XB, (XB - XA) / CB, CQ0 - OV); beamStubs(XA, XB, (XB - XA) / CB, CQ1);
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
  // painted lettering above the arch (IMG_3829): a big V, then ASOGLI COMPLEX, about 2.5 m wide
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshStandardMaterial({
    map: textTexture([{ text: 'V', size: 210, y: 150, weight: 800 }, { text: 'ASOGLI COMPLEX', size: 92, y: 360, weight: 800 }], { color: '#2a2622' }), transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  sign.position.set(TX0 + TW / 2, 5.45, TF + .015);
  group.add(sign);
  for (const e of B.extra || []) group.add(e);
  return group;
}

export const V_DEPTH = DEPTH;
