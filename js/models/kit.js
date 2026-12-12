// Small kit for building detailed, low-draw-call architecture.
// Parts are collected per material and merged into one mesh per material.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';

export class Builder {
  constructor() { this.parts = new Map(); this.stack = [new THREE.Matrix4()]; }
  get M() { return this.stack[this.stack.length - 1]; }
  // Push a local frame: position, rotation about Y.
  push(x = 0, y = 0, z = 0, rotY = 0) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    this.stack.push(this.M.clone().multiply(m)); return this;
  }
  pop() { this.stack.pop(); return this; }
  add(mat, geo, local) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(local ? this.M.clone().multiply(local) : this.M);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  box(mat, w, h, d, x, y, z, rotY = 0) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    return this.add(mat, new THREE.BoxGeometry(w, h, d), m);
  }
  cyl(mat, rt, rb, h, x, y, z, seg = 16) {
    return this.add(mat, new THREE.CylinderGeometry(rt, rb, h, seg), new THREE.Matrix4().setPosition(x, y, z));
  }
  // Thin rod between two points.
  rod(mat, a, b, r = .04, seg = 5) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(mat, new THREE.CylinderGeometry(r, r, len, seg, 1), m);
  }
  // Flat wall in the XY plane (front face at z = 0, thickness going back to -t), with holes.
  // holes: { x, y, w, h, arch } — x/y are the lower-left corner; arch adds a semicircle on top of h.
  wall(mat, w, h, t, holes = []) {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(0, h); s.lineTo(0, 0);
    for (const o of holes) {
      const p = new THREE.Path();
      if (o.arch) { const r = o.w / 2; p.moveTo(o.x, o.y); p.lineTo(o.x + o.w, o.y); p.lineTo(o.x + o.w, o.y + o.h); p.absarc(o.x + r, o.y + o.h, r, 0, Math.PI, false); p.lineTo(o.x, o.y); }
      else { p.moveTo(o.x, o.y); p.lineTo(o.x + o.w, o.y); p.lineTo(o.x + o.w, o.y + o.h); p.lineTo(o.x, o.y + o.h); p.lineTo(o.x, o.y); }
      s.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 });
    return this.add(mat, g, new THREE.Matrix4().setPosition(0, 0, -t));
  }
  build({ shadows = true } = {}) {
    const group = new THREE.Group();
    for (const [mat, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
      mesh.castShadow = shadows && !mat.userData.noShadow; mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

// A glazed window: dark blue glass with a white frame, mullions and a transom.
export function windowUnit(B, mats, x, y, z, w, h, { cols = 3, transom = true } = {}) {
  const f = .075, d = .09;
  B.box(mats.glass, w - f, h - f, .03, x + w / 2, y + h / 2, z - .02);
  B.box(mats.frame, w, f, d, x + w / 2, y + f / 2, z);
  B.box(mats.frame, w, f, d, x + w / 2, y + h - f / 2, z);
  B.box(mats.frame, f, h, d, x + f / 2, y + h / 2, z);
  B.box(mats.frame, f, h, d, x + w - f / 2, y + h / 2, z);
  for (let i = 1; i < cols; i++) B.box(mats.frame, f * .8, h, d * .8, x + (w * i) / cols, y + h / 2, z);
  if (transom) B.box(mats.frame, w, f * .8, d * .8, x + w / 2, y + h * .68, z);
  B.box(mats.sill, w + .2, .07, .22, x + w / 2, y - .035, z + .06);
}

// White vertical security grille over a dark opening (optionally arched).
export function grille(B, mats, x, y, z, w, h, arch = false, step = .13) {
  const r = w / 2;
  B.box(mats.dark, w, h + (arch ? r : 0), .02, x + w / 2, y + (h + (arch ? r : 0)) / 2, z - .25);
  for (let bx = x + step / 2; bx < x + w; bx += step) {
    let top = y + h;
    if (arch) { const dx = bx - (x + r); top = y + h + Math.sqrt(Math.max(0, r * r - dx * dx)); }
    B.box(mats.frame, .035, top - y, .035, bx, y + (top - y) / 2, z);
  }
  for (const yy of [y + .05, y + h * .5, y + h - .05]) B.box(mats.frame, w, .05, .05, x + w / 2, yy, z);
}

// Horizontal louvres (bathroom-style windows).
export function louvre(B, mats, x, y, z, w, h) {
  B.box(mats.dark, w, h, .02, x + w / 2, y + h / 2, z - .2);
  for (let yy = y + .06; yy < y + h; yy += .14) B.box(mats.frame, w, .06, .1, x + w / 2, yy, z, 0);
  B.box(mats.frame, .06, h, .1, x + .03, y + h / 2, z); B.box(mats.frame, .06, h, .1, x + w - .03, y + h / 2, z);
}

export function textTexture(lines, { w = 1024, h = 512, color = '#14295c' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of lines) { g.font = `${l.weight || 800} ${l.size}px "Plus Jakarta Sans", Arial, sans-serif`; g.fillText(l.text, w / 2, l.y); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
