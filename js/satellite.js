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

// scene (x, z) -> lat/lon, the inverse of geoToScene
export function sceneToGeo(x, z, g = GEO) {
  x *= g.scale; z *= g.scale;
  const b = THREE.MathUtils.degToRad(g.bearing), f = [Math.sin(b), Math.cos(b)], r = [Math.cos(b), -Math.sin(b)];
  const e = x * r[0] - z * f[0], n = x * r[1] - z * f[1];
  return [g.lat + n / R_LAT, g.lon + e / (R_LON * Math.cos(THREE.MathUtils.degToRad(g.lat)))];
}

// a gentle sharpen + colour lift on the imagery, so the 0.6 m/pixel photo reads crisp
function enhance(mat, texel) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTexel = { value: texel };
    sh.fragmentShader = 'uniform vec2 uTexel;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec4 sampledDiffuseColor = texture2D( map, vMapUv );
      vec3 blur = ( texture2D( map, vMapUv + vec2( uTexel.x, 0. ) ).rgb + texture2D( map, vMapUv - vec2( uTexel.x, 0. ) ).rgb
                  + texture2D( map, vMapUv + vec2( 0., uTexel.y ) ).rgb + texture2D( map, vMapUv - vec2( 0., uTexel.y ) ).rgb ) * .25;
      vec3 cc = sampledDiffuseColor.rgb + ( sampledDiffuseColor.rgb - blur ) * .55;
      float l = dot( cc, vec3( .2126, .7152, .0722 ) );
      cc = mix( vec3( l ), cc, 1.12 );
      cc = ( cc - .5 ) * 1.06 + .5;
      diffuseColor *= vec4( clamp( cc, 0., 1. ), 1. );`);
  };
}

export function createSatelliteGround(scene, { anisotropy = 4, onCredit, onReady, y = .012, inner = 330 } = {}) {
  const group = new THREE.Group(); group.name = 'satellite'; scene.add(group);
  const used = new Set();
  const credit = src => { if (!used.has(src.name)) { used.add(src.name); onCredit?.(SOURCES.filter(s => used.has(s.name)).map(s => s.credit).join(' · ')); } };
  const img = (src, z, x, yy) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src.url(z, x, yy); });
  async function tile(z, x, yy) {
    for (const src of SOURCES) { try { const i = await img(src, z, x, yy); credit(src); return i; } catch { /* next source */ } }
    return null;
  }

  // ---- the campus: one seamless, sharpened z18 mosaic (also used for the roofs of 3D buildings) ----
  const Z = 18, n = 2 ** Z, dLat = inner / R_LAT, dLon = inner / (R_LON * Math.cos(THREE.MathUtils.degToRad(GEO.lat)));
  const X0 = Math.floor(lon2tile(GEO.lon - dLon, n)), X1 = Math.floor(lon2tile(GEO.lon + dLon, n));
  const Y0 = Math.floor(lat2tile(GEO.lat + dLat, n)), Y1 = Math.floor(lat2tile(GEO.lat - dLat, n));
  const NX = X1 - X0 + 1, NY = Y1 - Y0 + 1;
  const canvas = document.createElement('canvas'); canvas.width = NX * 256; canvas.height = NY * 256;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#7d8a5a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy;
  // uv of a scene point in the mosaic
  const uvAt = (x, z) => { const [la, lo] = sceneToGeo(x, z); return [(lon2tile(lo, n) - X0) / NX, 1 - (lat2tile(la, n) - Y0) / NY]; };
  const mosaicMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 });
  enhance(mosaicMat, new THREE.Vector2(1 / canvas.width, 1 / canvas.height));
  // the plane covering the mosaic, in scene space (a grid so the projection stays exact)
  {
    const corners = [[X0, Y0], [X1 + 1, Y0], [X0, Y1 + 1], [X1 + 1, Y1 + 1]].map(([a, b]) => geoToScene(tile2lat(b, n), tile2lon(a, n)));
    const S = 24, pos = [], uv = [], idx = [];
    for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) {
      const u = i / S, v = j / S, top = [corners[0][0] + (corners[1][0] - corners[0][0]) * u, corners[0][1] + (corners[1][1] - corners[0][1]) * u];
      const bot = [corners[2][0] + (corners[3][0] - corners[2][0]) * u, corners[2][1] + (corners[3][1] - corners[2][1]) * u];
      const x = top[0] + (bot[0] - top[0]) * v, z = top[1] + (bot[1] - top[1]) * v;
      pos.push(x, y, z); const t = uvAt(x, z); uv.push(t[0], t[1]);
      if (i < S && j < S) { const a = j * (S + 1) + i; idx.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { geo.setIndex(idx.map((_, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]])); geo.computeVertexNormals(); }
    const m = new THREE.Mesh(geo, mosaicMat); m.receiveShadow = true; m.visible = false; group.add(m);
    var mosaicMesh = m;
  }
  let ok = 0, done = 0;
  const jobs = [];
  for (let x = X0; x <= X1; x++) for (let yy = Y0; yy <= Y1; yy++) jobs.push(tile(Z, x, yy).then(i => { done++; if (i) { ok++; ctx.drawImage(i, (x - X0) * 256, (yy - Y0) * 256); tex.needsUpdate = true; mosaicMesh.visible = true; } }));
  Promise.all(jobs).then(() => onReady?.(ok / jobs.length));

  // ---- out to the horizon: coarser tiles, lower down ----
  const Zo = 16, no = 2 ** Zo, R = 1100, dLa = R / R_LAT, dLo = R / (R_LON * Math.cos(THREE.MathUtils.degToRad(GEO.lat)));
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  const outer = [];
  for (let tx = Math.floor(lon2tile(GEO.lon - dLo, no)); tx <= Math.floor(lon2tile(GEO.lon + dLo, no)); tx++)
    for (let ty = Math.floor(lat2tile(GEO.lat + dLa, no)); ty <= Math.floor(lat2tile(GEO.lat - dLa, no)); ty++) {
      const c = [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]].map(([a, b]) => geoToScene(tile2lat(b, no), tile2lon(a, no)));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([x, zz]) => [x, y - .14, zz]), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
      geo.setIndex([0, 2, 1, 1, 2, 3]); geo.computeVertexNormals();
      if (geo.attributes.normal.getY(0) < 0) { geo.setIndex([0, 1, 2, 1, 3, 2]); geo.computeVertexNormals(); }
      const mat = new THREE.MeshStandardMaterial({ roughness: 1, visible: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; group.add(m); outer.push(m);
      tile(Zo, tx, ty).then(i => { if (!i) return; const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; t.needsUpdate = true; mat.map = t; mat.visible = true; mat.needsUpdate = true; });
    }

  return { group, material: mosaicMat, uvAt, dispose() { group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); group.removeFromParent(); } };
}
