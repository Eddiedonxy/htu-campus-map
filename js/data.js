// Loads campus data (data/campus.json + data/rooms.csv) and OpenStreetMap
// building footprints, then merges them into one list of buildings.

const OSM_CACHE_KEY = 'htu-osm-v1';
const OSM_CACHE_DAYS = 7;
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

export const CATEGORY = {
  lecture: 'Lecture block', department: 'Department', library: 'Library', hall: 'Hall / auditorium',
  admin: 'Administration', hostel: 'Hostel', student: 'Student life', food: 'Food', sports: 'Sports',
  health: 'Health', worship: 'Worship', other: 'Building',
};

export function floorName(n) {
  n = Number(n);
  if (n === 0) return 'Ground floor';
  const ord = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
  return (ord[n - 1] || `Floor ${n}`) + ' floor';
}

// Small CSV parser that understands quoted values.
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(v => v.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell); if (row.some(v => v.trim() !== '')) rows.push(row);
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// ---------- geometry helpers ----------
const M_PER_DEG_LAT = 111320;
function boxPolygon({ center, width_m = 30, depth_m = 15, rotation = 0 }) {
  const [lng, lat] = center;
  const mLng = M_PER_DEG_LAT * Math.cos(lat * Math.PI / 180);
  const a = rotation * Math.PI / 180, w = width_m / 2, d = depth_m / 2;
  const pts = [[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]].map(([x, y]) => {
    const rx = x * Math.cos(a) - y * Math.sin(a), ry = x * Math.sin(a) + y * Math.cos(a);
    return [lng + rx / mLng, lat + ry / M_PER_DEG_LAT];
  });
  return [pts];
}
export function centroid(rings) {
  const r = rings[0]; let x = 0, y = 0, n = r.length - 1 || 1;
  for (let i = 0; i < n; i++) { x += r[i][0]; y += r[i][1]; }
  return [x / n, y / n];
}
export function distanceM(a, b) {
  const R = 6371000, toR = d => d * Math.PI / 180;
  const dLat = toR(b[1] - a[1]), dLng = toR(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[1])) * Math.cos(toR(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- OpenStreetMap ----------
async function fetchOverpass(campusWay) {
  const area = 2400000000 + campusWay;
  const q = `[out:json][timeout:25];way(${campusWay});out geom;area(${area})->.c;(way(area.c)[building];);out geom tags;`;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!res.ok) continue;
      return await res.json();
    } catch (e) { /* try next mirror */ }
  }
  return null;
}

function osmToFeatures(json, campusWay) {
  const out = { boundary: null, buildings: [] };
  for (const el of json.elements || []) {
    if (el.type !== 'way' || !el.geometry) continue;
    const ring = el.geometry.map(p => [p.lon, p.lat]);
    if (ring.length < 4) continue;
    if (el.id === campusWay) { out.boundary = ring; continue; }
    const t = el.tags || {};
    out.buildings.push({ osm_id: el.id, ring, name: t.name || '', levels: Number(t['building:levels']) || null, kind: t.building, amenity: t.amenity || '' });
  }
  return out;
}

export async function loadOSM(campusWay) {
  // 1) a snapshot committed to the repo (fast, works even if Overpass is down)
  try {
    const r = await fetch('data/osm-snapshot.json', { cache: 'no-cache' });
    if (r.ok) return osmToFeatures(await r.json(), campusWay);
  } catch (e) {}
  // 2) browser cache
  try {
    const c = JSON.parse(localStorage.getItem(OSM_CACHE_KEY) || 'null');
    if (c && Date.now() - c.t < OSM_CACHE_DAYS * 864e5) return osmToFeatures(c.d, campusWay);
  } catch (e) {}
  // 3) live from OpenStreetMap
  const d = await fetchOverpass(campusWay);
  if (!d) return { boundary: null, buildings: [] };
  try { localStorage.setItem(OSM_CACHE_KEY, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
  return osmToFeatures(d, campusWay);
}

// ---------- merge ----------
export async function loadCampus() {
  const [campusRes, roomsRes] = await Promise.all([
    fetch('data/campus.json', { cache: 'no-cache' }),
    fetch('data/rooms.csv', { cache: 'no-cache' }).catch(() => null),
  ]);
  const campus = await campusRes.json();
  const rooms = roomsRes && roomsRes.ok ? parseCSV(await roomsRes.text()) : [];
  return { config: campus.campus, curated: campus.buildings || [], rooms };
}

export function buildModel({ config, curated, rooms }, osm) {
  const byOsm = new Map(osm.buildings.map(b => [b.osm_id, b]));
  const used = new Set();
  const buildings = [];

  for (const c of curated) {
    const b = {
      id: String(c.id), name: c.name, short: c.short || '', aliases: c.aliases || [], category: c.category || 'other',
      floors: c.floors ?? null, photo: c.photo || '', plans: c.plans || {}, note: c.note || '',
      description: c.description || '', verified: !!c.verified, sample: !!c.sample,
      entrance: c.entrance || null, rooms: [], rings: null, osm_id: c.osm_id || null, curated: true,
    };
    const loc = c.location;
    if (c.osm_id && byOsm.has(Number(c.osm_id))) {
      const o = byOsm.get(Number(c.osm_id)); b.rings = [o.ring]; used.add(o.osm_id);
      if (!b.floors && o.levels) b.floors = o.levels;
    } else if (loc && loc.type === 'polygon') b.rings = [loc.coordinates];
    else if (loc && loc.type === 'box') b.rings = boxPolygon(loc);
    else if (loc && loc.type === 'point') b.rings = boxPolygon({ center: loc.coordinates, width_m: 14, depth_m: 14 });
    else {
      // try to find it on OpenStreetMap by name
      const key = norm(c.name.replace(/\(.*\)/, ''));
      const o = osm.buildings.find(x => x.name && norm(x.name).length >= 4 && key.length >= 4 && !used.has(x.osm_id) && (norm(x.name).includes(key) || key.includes(norm(x.name))));
      if (o) { b.rings = [o.ring]; b.osm_id = o.osm_id; used.add(o.osm_id); b.matchedFromOSM = true; }
    }
    buildings.push(b);
  }

  // Every other OSM building inside campus becomes a (possibly unnamed) building.
  for (const o of osm.buildings) {
    if (used.has(o.osm_id)) continue;
    buildings.push({
      id: 'osm' + o.osm_id, name: o.name || '', aliases: [], category: o.amenity === 'place_of_worship' ? 'worship' : 'other',
      floors: o.levels, photo: '', plans: {}, note: '', description: '', verified: false, sample: false,
      entrance: null, rooms: [], rings: [o.ring], osm_id: o.osm_id, curated: false,
    });
  }

  const byId = new Map(buildings.map(b => [b.id.toUpperCase(), b]));
  for (const r of rooms) {
    const b = byId.get(String(r.building_id || '').toUpperCase());
    if (!b || !r.room) continue;
    b.rooms.push({ code: r.room, floor: Number(r.floor) || 0, name: r.name || '', type: r.type || 'classroom', capacity: r.capacity || '', note: r.note || '', building: b });
  }
  for (const b of buildings) {
    b.rooms.sort((a, c) => a.floor - c.floor || a.code.localeCompare(c.code, undefined, { numeric: true }));
    if (!b.floors && b.rooms.length) b.floors = Math.max(...b.rooms.map(r => r.floor)) + 1;
    b.center = b.rings ? centroid(b.rings) : null;
  }
  return { config, buildings, boundary: osm.boundary };
}

// ---------- search ----------
// Understands "V21", "v 21", "V block V21", "room V21", "library", "Nunya".
export function search(model, query, limit = 8) {
  const raw = String(query || '').trim();
  if (!raw) return [];
  const q = norm(raw.replace(/\b(room|rm|class|classroom|block|building|bldg|hall)\b/gi, ' '));
  const qFull = norm(raw);
  const res = [];
  for (const b of model.buildings) {
    for (const r of b.rooms) {
      const code = norm(r.code);
      let s = 0;
      if (code === q || code === qFull) s = 100;
      else if (q && qFull.endsWith(code) && code.length >= 2) s = 90;
      else if (q && code.startsWith(q)) s = 60 - (code.length - q.length);
      else if (r.name && norm(r.name).includes(qFull) && qFull.length > 2) s = 30;
      if (s) res.push({ kind: 'room', score: s, room: r, building: b });
    }
    if (!b.name) continue;
    const names = [b.name, b.id, ...b.aliases].map(norm);
    let s = 0;
    for (const n of names) {
      if (!n) continue;
      if (n === qFull || n === q) s = Math.max(s, 80);
      else if (n.startsWith(qFull) && qFull.length >= 1) s = Math.max(s, 55);
      else if (qFull.length > 2 && n.includes(qFull)) s = Math.max(s, 40);
    }
    if (s && b.curated) s += 5;
    if (s) res.push({ kind: 'building', score: s, building: b });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}
