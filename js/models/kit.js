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
      if (o.round) { const r = o.h / 2; p.moveTo(o.x + r, o.y); p.lineTo(o.x + o.w - r, o.y); p.absarc(o.x + o.w - r, o.y + r, r, -Math.PI / 2, Math.PI / 2, false); p.lineTo(o.x + r, o.y + o.h); p.absarc(o.x + r, o.y + r, r, Math.PI / 2, Math.PI * 1.5, false); }
      else if (o.arch) { const r = o.w / 2; p.moveTo(o.x, o.y); p.lineTo(o.x + o.w, o.y); p.lineTo(o.x + o.w, o.y + o.h); p.absarc(o.x + r, o.y + o.h, r, 0, Math.PI, false); p.lineTo(o.x, o.y); }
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
    B.box(mats.grille || mats.frame, .035, top - y, .035, bx, y + (top - y) / 2, z);
  }
  for (const yy of [y + .05, y + h * .5, y + h - .05]) B.box(mats.grille || mats.frame, w, .05, .05, x + w / 2, yy, z);
}

// Horizontal louvres (bathroom-style windows).
export function louvre(B, mats, x, y, z, w, h) {
  B.box(mats.dark, w, h, .02, x + w / 2, y + h / 2, z - .2);
  const g = mats.grille || mats.frame;
  for (let yy = y + .06; yy < y + h; yy += .14) B.box(g, w, .06, .1, x + w / 2, yy, z, 0);
  B.box(g, .06, h, .1, x + .03, y + h / 2, z); B.box(g, .06, h, .1, x + w - .03, y + h / 2, z);
}

export function textTexture(lines, { w = 1024, h = 512, color = '#14295c' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of lines) { g.font = `${l.weight || 800} ${l.size}px "Plus Jakarta Sans", Arial, sans-serif`; g.fillText(l.text, w / 2, l.y); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Weathering in world space: rain streaks below each floor line, darker ground splash,
// and faint blotches. Works on any wall material regardless of UVs.
export function weather(mat, { storey = 3.4, streak = .16, ground = .2, blotch = .06, top = 0, topStain = 0 } = {}) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNrm;
float wh(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float wn(float x) { float i = floor(x), f = fract(x); return mix(wh(i), wh(i + 1.0), f * f * (3.0 - 2.0 * f)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float vert = 1.0 - abs(vWNrm.y);
  float u = abs(vWNrm.x) > abs(vWNrm.z) ? vWPos.z : vWPos.x;
  float cols = wn(u * 2.3) * wn(u * 0.37 + 7.0);
  float band = fract(vWPos.y / ${storey.toFixed(2)});
  float rs = smoothstep(0.35, 0.95, cols) * pow(1.0 - band, 1.6);
  float grd = 1.0 - smoothstep(0.0, 1.3, vWPos.y);
  float bl = wn(u * 0.21 + vWPos.y * 0.33) - 0.5;
  float below = ${top.toFixed(2)} - vWPos.y;
  float ts = ${topStain.toFixed(3)} * smoothstep(0.25, 0.85, wn(u * 3.1 + 3.0) * wn(u * 0.8)) * step(0.0, below) * (1.0 - smoothstep(0.0, 3.2 + 2.0 * wn(u * 1.3), below));
  float g = vert * (rs * ${streak.toFixed(3)} + grd * ${ground.toFixed(3)} + bl * ${blotch.toFixed(3)} + ts);
  diffuseColor.rgb *= 1.0 - clamp(g, -0.04, 0.4);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.9, 0.84), clamp(rs * 0.8, 0.0, 1.0) * vert);
}`);
  };
  mat.customProgramCacheKey = () => 'weather' + storey + streak + ground + top + topStain;
  return mat;
}

// Parapet panel with long horizontal slots (V Block balconies).
export function slottedParapet(B, mat, cap, x, y, z, w, h = 1.0, { slots = 2, rows = 1 } = {}) {
  // long slots with rounded ends (IMG_3831, 3835)
  const holes = [], sw = Math.min(1.7, (w - .5) / slots - .3), gap = (w - slots * sw) / (slots + 1);
  for (let r = 0; r < rows; r++) for (let i = 0; i < slots; i++) holes.push({ x: gap + i * (sw + gap), y: h * (rows === 1 ? .3 : .25 + r * .3), w: sw, h: .15, round: true });
  B.push(x, y, z); B.wall(mat, w, h, .14, holes); B.pop();
  B.box(cap, w + .04, .08, .26, x + w / 2, y + h + .04, z - .07);
}
