// The neighbourhood around the campus in 3D: every building outline from OpenStreetMap, Google
// Open Buildings and Microsoft (via Overture Maps, ODbL; data/surroundings.json, already in scene
// metres) is raised to its storeys with plain plastered walls and windows, and its roof is the
// real roof from the satellite photo, so each block looks like the one standing there.
import * as THREE from 'three';

const STOREY = 3.2;
function facadeTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) { const v = 240 + Math.random() * 15 | 0; g.fillStyle = `rgba(${v},${v},${v - 4},.35)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 0, 128, 4);                     // clean slab edge band
  g.fillStyle = 'rgba(150,135,115,.22)'; g.fillRect(0, 124, 128, 4);
  g.fillStyle = '#e9e4da'; g.fillRect(30, 38, 68, 56);                                // window surround
  g.fillStyle = '#3b4148'; g.fillRect(34, 42, 60, 48);                                // glass / louvres
  g.fillStyle = 'rgba(255,255,255,.16)'; for (let y = 46; y < 90; y += 6) g.fillRect(34, y, 60, 2);
  g.fillStyle = '#d8d2c6'; g.fillRect(28, 92, 72, 5);                                 // sill
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const TINTS = [0xf3ece0, 0xefe6d2, 0xf6f1e8, 0xe9dcc4, 0xf1e3cf, 0xe6e0d6, 0xf0dfc8, 0xe4d7c3];

export async function addSurroundings(scene, { roofMaterial, uvAt } = {}) {
  let data;
  try { data = await (await fetch('data/surroundings.json')).json(); } catch { return null; }
  const wall = { pos: [], uv: [], col: [], idx: [] }, roof = { pos: [], uv: [], idx: [] }, edge = [], cope = { pos: [], idx: [] };
  const col = new THREE.Color();
  data.buildings.forEach((b, k) => {
    const h = Math.max(1, b.f) * STOREY + .5, pts = b.p;
    col.setHex(TINTS[(k * 2654435761 >>> 0) % TINTS.length]);
    // walls, one quad per edge; texture repeats every 3 m and every storey
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0);
      if (L < .05) continue;
      const base = wall.pos.length / 3, u = Math.max(1, Math.round(L / 3)), v = (h - .5) / STOREY;
      wall.pos.push(x0, 0, z0, x1, 0, z1, x1, h, z1, x0, h, z0);
      wall.uv.push(0, 0, u, 0, u, v, 0, v);
      for (let q = 0; q < 4; q++) wall.col.push(col.r, col.g, col.b);
      wall.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      // architectural line work: roof edge, corner and plinth lines
      edge.push(x0, h + .32, z0, x1, h + .32, z1, x0, 0, z0, x0, h + .32, z0, x0, .05, z0, x1, .05, z1);
      // a white parapet coping (thin band standing above the roof edge)
      const cb = cope.pos.length / 3;
      cope.pos.push(x0, h - .1, z0, x1, h - .1, z1, x1, h + .32, z1, x0, h + .32, z0);
      cope.idx.push(cb, cb + 1, cb + 2, cb, cb + 2, cb + 3);
    }
    // flat roof wearing the satellite photo of the real roof
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const base = roof.pos.length / 3;
    for (const [x, z] of pts) { roof.pos.push(x, h, z); const t = uvAt ? uvAt(x, z) : [0, 0]; roof.uv.push(t[0], t[1]); }
    for (const t of tris) roof.idx.push(base + t[0], base + t[2], base + t[1]);
  });
  const geo = (o, withCol) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    if (withCol) g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3));
    g.setIndex(o.idx); g.computeVertexNormals(); return g;
  };
  const group = new THREE.Group(); group.name = 'surroundings';
  const walls = new THREE.Mesh(geo(wall, true), new THREE.MeshStandardMaterial({ map: facadeTexture(), vertexColors: true, roughness: .9, side: THREE.DoubleSide }));
  walls.castShadow = walls.receiveShadow = true;
  const rg = geo(roof);
  if (rg.attributes.normal.count && rg.attributes.normal.getY(0) < 0) { const ix = rg.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; rg.index.needsUpdate = true; rg.computeVertexNormals(); }
  const roofs = new THREE.Mesh(rg, roofMaterial || new THREE.MeshStandardMaterial({ color: 0xa9a69f, roughness: .8 }));
  roofs.castShadow = roofs.receiveShadow = true;
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cope.pos, 3)); cg.setIndex(cope.idx); cg.computeVertexNormals();
  const coping = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: .7, side: THREE.DoubleSide })); coping.castShadow = true;
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edge, 3));
  const lines = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x5b4a3a, transparent: true, opacity: .32, depthWrite: false }));
  group.add(walls, roofs, coping, lines); scene.add(group);
  return group;
}
