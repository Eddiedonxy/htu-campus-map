// Real satellite imagery laid on the ground of the 3D campus, under our own photo-built models.
// Tiles are fetched live by the visitor's browser (never stored or traced by us) and pinned to
// the scene with GEO. Sources in order; each tile falls back to the next if one fails.
import * as THREE from 'three';
import { GEO } from './georef.js';
import { KEYS } from './map-keys.js';

const R_LAT = 110574, R_LON = 111320;
const SOURCES = [
  KEYS.maptiler && { name: 'MapTiler', url: (z, x, y) => `https://api.maptiler.com/tiles/satellite-v2/${z}/${x}/${y}.jpg?key=${KEYS.maptiler}`, credit: '© MapTiler © Maxar' },
  { name: 'Esri', url: (z, x, y) => KEYS.esri ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?token=${KEYS.esri}` : `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, credit: 'Imagery © Esri, Maxar, Earthstar Geographics' },
].filter(Boolean);

const tile2lon = (x, n) => x / n * 360 - 180;
const tile2lat = (y, n) => THREE.MathUtils.radToDeg(Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))));
const lon2tile = (lon, n) => (lon + 180) / 360 * n;
const lat2tile = (lat, n) => { const r = THREE.MathUtils.degToRad(lat); return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n; };

export function geoToScene(lat, lon, g = GEO) {
  const e = (lon - g.lon) * R_LON * Math.cos(THREE.MathUtils.degToRad(g.lat)), n = (lat - g.lat) * R_LAT;
  const b = THREE.MathUtils.degToRad(g.bearing), f = [Math.sin(b), Math.cos(b)], r = [Math.cos(b), -Math.sin(b)];
  return [(e * r[0] + n * r[1]) / g.scale, -(e * f[0] + n * f[1]) / g.scale];
}

export function createSatelliteGround(scene, { anisotropy = 4, onCredit, onReady, y = .012 } = {}) {
  const group = new THREE.Group(); group.name = 'satellite'; scene.add(group);
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  let total = 0, done = 0, okCount = 0; const used = new Set();
  // sharp tiles over the campus, coarser ones out to the horizon (lower and underneath)
  const rings = [[18, 330, y], [16, 1100, y - .14]];   // z19 has no imagery here (Esri serves "not yet available" tiles)
  const meshes = [];
  for (const [z, radius, yy] of rings) {
    const n = 2 ** z, dLat = radius / R_LAT, dLon = radius / (R_LON * Math.cos(THREE.MathUtils.degToRad(GEO.lat)));
    const x0 = Math.floor(lon2tile(GEO.lon - dLon, n)), x1 = Math.floor(lon2tile(GEO.lon + dLon, n));
    const y0 = Math.floor(lat2tile(GEO.lat + dLat, n)), y1 = Math.floor(lat2tile(GEO.lat - dLat, n));
    for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
      const c = [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]].map(([a, b]) => geoToScene(tile2lat(b, n), tile2lon(a, n)));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([x, zz]) => [x, yy, zz]), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
      geo.setIndex([0, 2, 1, 1, 2, 3]); geo.computeVertexNormals();
      if (geo.attributes.normal.getY(0) < 0) geo.setIndex([0, 1, 2, 1, 3, 2]), geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, color: 0xffffff, visible: false, polygonOffset: z < 18, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.renderOrder = -1; group.add(m); meshes.push(m);
      total++; load(m, z, tx, ty, 0);
    }
  }
  function load(m, z, x, y, k) {
    const src = SOURCES[k]; if (!src) return finish(false);
    loader.load(src.url(z, x, y), t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.generateMipmaps = true;
      m.material.map = t; m.material.visible = true; m.material.needsUpdate = true;
      if (!used.has(src.name)) { used.add(src.name); onCredit?.(SOURCES.filter(s => used.has(s.name)).map(s => s.credit).join(' · ')); }
      finish(true);
    }, undefined, () => load(m, z, x, y, k + 1));
  }
  function finish(ok) { done++; if (ok) okCount++; if (done === total) onReady?.(okCount / total); }
  return { group, dispose() { meshes.forEach(m => { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }); group.removeFromParent(); } };
}
