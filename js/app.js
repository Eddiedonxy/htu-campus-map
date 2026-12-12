import * as maplibregl from '../vendor/maplibre-gl.mjs';
import { loadCampus, loadOSM, buildModel, search, floorName, CATEGORY, distanceM, norm } from './data.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = () => innerWidth <= 760;
const DEV = new URLSearchParams(location.search).has('dev');

const ICON = {
  walk: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="m9 21 3-7 3 3v5M7 12l3-4h4l3 4M10 8l-2 6"/></svg>',
  share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>',
};

let model, map, state = { building: null, room: null, floor: 0, sat: true, tilt: true, orbit: false, route: null };
const labels = new Map();

// ---------------- map ----------------
function makeStyle() {
  return {
    version: 8,
    sources: {
      sat: { type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        attribution: 'Imagery © <a href="https://www.esri.com">Esri</a>, Maxar, Earthstar Geographics' },
      osm: { type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#1b1a17' } },
      { id: 'osm', type: 'raster', source: 'osm', layout: { visibility: 'none' } },
      { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': 0.05, 'raster-contrast': 0.05 } },
    ],
  };
}

function buildingsGeoJSON() {
  return {
    type: 'FeatureCollection',
    features: model.buildings.filter(b => b.rings).map((b, i) => ({
      type: 'Feature', id: i,
      properties: { key: b.id, named: b.name ? 1 : 0, sample: b.sample ? 1 : 0, cat: b.curated ? b.category : 'none', h: Math.max(1, b.floors || 1) * 3.6 },
      geometry: { type: 'Polygon', coordinates: b.rings },
    })),
  };
}
const featureIdOf = new Map();

function addLayers() {
  const gj = buildingsGeoJSON();
  gj.features.forEach(f => featureIdOf.set(f.properties.key, f.id));
  map.addSource('bld', { type: 'geojson', data: gj });
  if (model.boundary) {
    map.addSource('campus', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: model.boundary } } });
    map.addLayer({ id: 'campus-line', type: 'line', source: 'campus', paint: { 'line-color': '#f3b61f', 'line-width': 2.5, 'line-dasharray': [2, 1.5], 'line-opacity': .9 } });
  }
  map.addLayer({ id: 'bld-3d', type: 'fill-extrusion', source: 'bld', paint: {
    'fill-extrusion-color': ['case',
      ['boolean', ['feature-state', 'sel'], false], '#f3b61f',
      ['boolean', ['feature-state', 'hover'], false], '#f7d27a',
      ['==', ['get', 'sample'], 1], '#c0566a',
      ['match', ['get', 'cat'],
        'lecture', '#e9d6a7', 'department', '#b9d0e6', 'library', '#c9b6e4', 'hall', '#f0c2a8', 'admin', '#e8b4bd',
        'hostel', '#bfe0c7', 'food', '#f4d7a1', 'sports', '#cfe3a6', 'health', '#f2b8b8', 'student', '#d7c8ef',
        ['case', ['==', ['get', 'named'], 1], '#efe6ea', '#c9c3c6']]],
    'fill-extrusion-height': ['get', 'h'],
    'fill-extrusion-opacity': 0.82,
  } });
  map.addLayer({ id: 'bld-line', type: 'line', source: 'bld', paint: {
    'line-color': ['case', ['boolean', ['feature-state', 'sel'], false], '#f3b61f', '#ffffff'],
    'line-width': ['case', ['boolean', ['feature-state', 'sel'], false], 3, 1], 'line-opacity': .7 } });
  map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0b2e6b', 'line-width': 9 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3d8bff', 'line-width': 5 } });

  let hover = null;
  map.on('mousemove', 'bld-3d', e => {
    const id = e.features[0]?.id; if (id === hover) return;
    if (hover != null) map.setFeatureState({ source: 'bld', id: hover }, { hover: false });
    hover = id; map.setFeatureState({ source: 'bld', id }, { hover: true }); map.getCanvas().style.cursor = 'pointer';
  });
  map.on('mousemove', 'bld-3d', e => {
    const b = byKey(e.features[0]?.properties.key); if (!b) return;
    tip(`<b>${esc(b.name || 'Unnamed building')}</b> · ${esc(CATEGORY[b.category] || 'Building')}${b.rooms.length ? ` · ${b.rooms.length} rooms` : ''}`, e.originalEvent.clientX, e.originalEvent.clientY);
  });
  map.on('mouseleave', 'bld-3d', () => tip(null));
  map.on('mouseleave', 'bld-3d', () => { if (hover != null) map.setFeatureState({ source: 'bld', id: hover }, { hover: false }); hover = null; map.getCanvas().style.cursor = ''; });
  map.on('click', e => {
    if (DEV) toast(`Tapped point: [${e.lngLat.lng.toFixed(6)}, ${e.lngLat.lat.toFixed(6)}]`, 6000);
    const f = map.queryRenderedFeatures(e.point, { layers: ['bld-3d'] })[0];
    if (f) openBuilding(byKey(f.properties.key), { fly: true });
  });

  // pill labels for named buildings
  for (const b of model.buildings) {
    if (!b.name || !b.center) continue;
    const el = document.createElement('button');
    el.className = 'blabel' + (b.sample ? ' sample' : '');
    el.textContent = b.name;
    el.addEventListener('click', ev => { ev.stopPropagation(); openBuilding(b, { fly: true }); });
    const m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -6] }).setLngLat(b.center).addTo(map);
    labels.set(b.id, { el, m });
  }
  const showLabels = () => { const z = map.getZoom(); for (const [id, { el }] of labels) el.style.display = (z > 15.6 || id === state.building?.id) ? '' : 'none'; };
  map.on('zoom', showLabels); showLabels();
}

const byKey = k => model.buildings.find(b => b.id === k);

function select(b) {
  map.removeFeatureState({ source: 'bld' });
  for (const { el } of labels.values()) el.classList.remove('sel');
  if (!b) return;
  const fid = featureIdOf.get(b.id);
  if (fid != null) map.setFeatureState({ source: 'bld', id: fid }, { sel: true });
  const l = labels.get(b.id); if (l) { l.el.classList.add('sel'); l.el.style.display = ''; }
}

function padding() {
  if (isPhone()) return { top: 80, bottom: Math.round(innerHeight * 0.5), left: 20, right: 20 };
  return { top: 90, bottom: 40, left: 440, right: 70 };
}

function flyToBuilding(b, then) {
  if (!b.center) return;
  stopOrbit();
  map.flyTo({ center: b.center, zoom: 18.3, pitch: state.tilt ? 62 : 0, bearing: map.getBearing() - 25, padding: padding(), duration: reduceMotion ? 0 : 2200, essential: true });
  map.once('moveend', () => then ? then() : startOrbit());
}

// Slow "drone" orbit around the selected building, stopped by any touch.
let raf = 0;
function startOrbit() {
  if (reduceMotion || !state.tilt) return;
  state.orbit = true; let last = performance.now();
  const step = t => { if (!state.orbit) return; map.setBearing(map.getBearing() + (t - last) * 0.006); last = t; raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
}
function stopOrbit() { state.orbit = false; cancelAnimationFrame(raf); }

// ---------------- panel ----------------
const panel = $('#panel'), body = $('#panelBody');
function showPanel(html, { peek = false } = {}) {
  body.innerHTML = html; body.scrollTop = 0;
  panel.classList.remove('hidden'); panel.classList.toggle('peek', peek && isPhone());
}
$('#grip').addEventListener('click', () => panel.classList.toggle('peek'));

function home() {
  state.building = state.room = null; select(null); clearRoute(); setURL();
  const named = model.buildings.filter(b => b.curated && b.name);
  showPanel(`
    <p class="eyebrow">${esc(model.config.name)}</p>
    <h1 class="title">Find your classroom</h1>
    <p class="lead">Type a room like <b>V21</b> or a building name. We’ll fly you there in 3D, show the floor and walk you to the door.</p>
    <div class="chips">${named.slice(0, 8).map(b => `<button class="chip" data-b="${esc(b.id)}">${esc(b.name.replace(' (sample)', ''))}</button>`).join('')}</div>
    <div class="row"><button class="btn primary" id="tryV21">Try “V21”</button><button class="btn" id="seeAll">All buildings</button></div>
    ${footer()}`, { peek: true });
  body.querySelectorAll('[data-b]').forEach(x => x.onclick = () => openBuilding(byKey(x.dataset.b), { fly: true }));
  $('#tryV21').onclick = () => { $('#q').value = 'V21'; go('V21'); };
  $('#seeAll').onclick = directory;
}

function footer() {
  return `<p class="foot">Satellite imagery © Esri. Building outlines © OpenStreetMap contributors. Some buildings and rooms are still being mapped. ${model.buildings.some(b => b.sample) ? 'Red buildings are samples.' : ''}</p>`;
}

function directory() {
  stopOrbit(); closeExplorer(); state.building = state.room = null; select(null); setURL();
  const named = model.buildings.filter(b => b.name).sort((a, b) => a.name.localeCompare(b.name));
  const unnamed = model.buildings.filter(b => !b.name && b.rings).length;
  const groups = {};
  for (const b of named) (groups[CATEGORY[b.category] || 'Building'] ||= []).push(b);
  showPanel(`
    <button class="btn ghost" id="back">${ICON.back} Back</button>
    <h1 class="title" style="margin-top:12px">All buildings</h1>
    <p class="lead">${named.length} named${unnamed ? `, ${unnamed} still to be named` : ''}.</p>
    ${Object.entries(groups).map(([g, list]) => `<p class="sect">${esc(g)}</p><ul class="dir">${list.map(b => `
      <li><button data-b="${esc(b.id)}"><span class="badge ${b.rings ? '' : 'pending'}">${esc(b.id.startsWith('osm') ? '•' : b.id.slice(0, 4))}</span>
      <span><span class="t">${esc(b.name)}</span><span class="s">${b.rings ? (b.rooms.length ? `${b.rooms.length} rooms` : 'On the map') : 'Location coming soon'}</span></span></button></li>`).join('')}</ul>`).join('')}
    ${footer()}`);
  $('#back').onclick = home;
  body.querySelectorAll('[data-b]').forEach(x => x.onclick = () => openBuilding(byKey(x.dataset.b), { fly: true }));
}

function openBuilding(b, { fly = false, room = null, explore = true } = {}) {
  if (!b) return;
  clearRoute();
  const same = xp && xp.building === b;
  if (xp && !same) closeExplorer();
  state.building = b; state.room = room;
  state.floor = room ? room.floor : (b.rooms[0]?.floor ?? 0);
  select(b); setURL();
  renderBuilding();
  if (same) { room ? xp.ctl.select(room) : xp.ctl.overview(); return; }
  const go3d = explore && b.rooms.length;
  if (fly) flyToBuilding(b, go3d ? () => { if (state.building === b) openExplorer(b, state.room); } : null);
  else if (go3d) openExplorer(b, room);
}

// ---------------- 3D explorer ----------------
let xp = null;
async function openExplorer(b, room) {
  if (xp?.building === b) return;
  stopOrbit();
  const el = $('#explorer'); el.hidden = false; document.body.classList.add('x-open');
  const { createExplorer } = await import('./explorer.js');
  if (state.building !== b) { el.hidden = true; document.body.classList.remove('x-open'); return; }
  const ctl = createExplorer({
    host: $('#xCanvas'), building: b, floorName,
    onPick: r => { state.room = r; state.floor = r.floor; setURL(); renderBuilding(); markFloor(r.floor); hideHint(); },
    onHover: (r, x, y) => tip(r ? `<b>${esc(r.code)}</b> · ${esc(floorName(r.floor))} · ${esc(r.name || r.type)}` : null, x, y),
  });
  xp = { building: b, ctl }; renderBuilding();
  const fl = $('#xFloors');
  fl.innerHTML = `<button data-f="all" aria-selected="true">All floors</button>` + ctl.floors.map(f => `<button data-f="${f}" aria-selected="false">${esc(floorName(f).replace(' floor', ''))}</button>`).join('');
  fl.querySelectorAll('button').forEach(btn => btn.onclick = () => {
    const f = btn.dataset.f; markFloor(f === 'all' ? 'all' : Number(f));
    if (f === 'all') ctl.overview(); else { ctl.showFloor(Number(f)); state.floor = Number(f); renderBuilding(); }
  });
  $('#xMini').innerHTML = miniMap(b);
  requestAnimationFrame(() => el.classList.add('on'));
  ctl.intro(room);
  if (room) markFloor(room.floor);
  setTimeout(hideHint, 6000);
}
function markFloor(f) { $('#xFloors').querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', String(x.dataset.f === String(f)))); }
function hideHint() { $('#xHint').style.opacity = 0; }
function closeExplorer() {
  if (!xp) return;
  const el = $('#explorer'); el.classList.remove('on'); document.body.classList.remove('x-open');
  const old = xp; xp = null; tip(null);
  setTimeout(() => { old.ctl.dispose(); if (!xp) el.hidden = true; $('#xHint').style.opacity = 1; }, reduceMotion ? 0 : 450);
}
$('#xBack').onclick = () => { closeExplorer(); if (state.building) { flyToBuilding(state.building); setTimeout(renderBuilding, 0); } };

// Small campus overview with the current building highlighted.
function miniMap(b) {
  const all = model.buildings.filter(x => x.rings);
  const pts = (model.boundary || all.flatMap(x => x.rings[0]));
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.cos(6.59 * Math.PI / 180), w = (x1 - x0) * k || 1, h = (y1 - y0) || 1, S = 100 / Math.max(w, h);
  const P = ([x, y]) => `${((x - x0) * k * S).toFixed(1)},${((y1 - y) * S).toFixed(1)}`;
  const poly = (r, c) => `<polygon points="${r.map(P).join(' ')}" ${c}/>`;
  return `<span class="lbl">Campus</span><svg viewBox="-4 -4 ${w * S + 8} ${h * S + 8}" preserveAspectRatio="xMidYMid meet">
    ${model.boundary ? poly(model.boundary, 'fill="#dfe8d6" stroke="#b9c7ad" stroke-width="1"') : ''}
    ${all.map(x => poly(x.rings[0], x === b ? 'fill="#f3b61f" stroke="#6d1a2a" stroke-width="1.5"' : 'fill="#c9c3c6"')).join('')}
  </svg>`;
}

let tipEl;
function tip(html, x, y) {
  tipEl ||= $('#tip');
  if (!html) { tipEl.hidden = true; return; }
  tipEl.innerHTML = html; tipEl.hidden = false; tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
}

function renderBuilding() {
  const b = state.building, r = state.room;
  const floors = [...new Set(b.rooms.map(x => x.floor))].sort((a, c) => a - c);
  const title = b.name || 'Unnamed building';
  const target = r ? `<div class="target"><span class="code">${esc(r.code)}</span><span class="where"><b>${esc(floorName(r.floor))}</b>${esc(r.name || 'Room')}${r.capacity ? ` · ${esc(r.capacity)} seats` : ''}</span></div>` : '';
  const xpMode = !!xp && isPhone();
  showPanel(`
    ${xpMode ? target + (r && b.center ? `<button class="btn gold big" id="dir2">${ICON.walk} Take me there</button>` : '') : ''}
    ${b.photo ? `<div class="hero" style="background-image:url('${esc(b.photo)}')"></div>` : ''}
    <button class="btn ghost" id="back">${ICON.back} Back</button>
    <p class="eyebrow" style="margin-top:12px">${esc(CATEGORY[b.category] || 'Building')}${b.curated && !b.id.startsWith('osm') ? ` · Code ${esc(b.id)}` : ''}</p>
    <h1 class="title">${esc(title)}</h1>
    ${xpMode ? '' : target}
    ${b.sample ? `<p class="note sample">${esc(b.note)}</p>` : (!b.verified && b.note ? `<p class="note">${esc(b.note)}</p>` : '')}
    ${!b.name ? `<p class="note">This building has no name on the map yet. Building ID for the data sheet: <b>osm ${esc(b.osm_id)}</b></p>` : ''}
    ${b.description ? `<p>${esc(b.description)}</p>` : ''}
    ${b.rooms.length && !xp ? `<button class="explore-cta" id="explore"><svg viewBox="0 0 36 36"><path d="M18 4 32 11 18 18 4 11z"/><path d="M4 18l14 7 14-7"/><path d="M4 25l14 7 14-7"/></svg><span>Explore inside in 3D<small>Floors open up so you can see every room</small></span></button>` : ''}
    ${r && b.center && !xpMode ? `<button class="btn gold big" id="dir">${ICON.walk} Take me there</button>` : ''}
    <div class="row">
      ${!r && b.center ? `<button class="btn primary" id="dir">${ICON.walk} Directions</button>` : ''}
      <button class="btn" id="share">${ICON.share} Share</button>
    </div>
    ${b.center ? '' : `<p class="muted">We know this building exists but haven’t placed it on the map yet.</p>`}
    <div id="routeBox"></div>
    ${b.rooms.length ? `
      <h2 style="font-size:17px;margin-top:6px">Floors</h2>
      <div class="floor-tabs" role="tablist">${floors.map(f => `<button class="floor-tab" role="tab" data-f="${f}" aria-selected="${f === state.floor}">${esc(floorName(f).replace(' floor', ''))}</button>`).join('')}</div>
      <div id="plan"></div>
      <ul class="rooms" id="roomList"></ul>` : `<p class="muted">No rooms listed for this building yet.</p>`}
    <div class="facts">
      <div class="fact"><b>${b.floors ?? '–'}</b><span>${b.floors === 1 ? 'floor' : 'floors'}</span></div>
      <div class="fact"><b>${b.rooms.length || '–'}</b><span>rooms listed</span></div>
      <div class="fact"><b>${b.center ? walkingFromCentre(b) : '–'}</b><span>from campus centre</span></div>
    </div>
    ${DEV && b.osm_id ? `<p class="muted">OSM id: ${esc(b.osm_id)}</p>` : ''}
    ${footer()}`, { peek: isPhone() && (!r || !!xp) });
  $('#back').onclick = () => { stopOrbit(); closeExplorer(); home(); map.easeTo({ center: model.config.center, zoom: model.config.zoom, pitch: state.tilt ? 45 : 0, padding: padding(), duration: reduceMotion ? 0 : 1200 }); };
  $('#share').onclick = share;
  for (const id of ['#dir', '#dir2']) { const d = $(id); if (d) d.onclick = () => { closeExplorer(); panel.classList.remove('peek'); directions(b); }; }
  const x = $('#explore'); if (x) x.onclick = () => openExplorer(b, state.room);
  body.querySelectorAll('.floor-tab').forEach(t => t.onclick = () => { state.floor = Number(t.dataset.f); renderFloor(); if (xp) { xp.ctl.showFloor(state.floor); markFloor(state.floor); } });
  if (b.rooms.length) renderFloor();
}

function walkingFromCentre(b) {
  const m = distanceM(model.config.center, b.center);
  return m < 60 ? 'at centre' : `${Math.max(1, Math.round(m / 80))} min`;
}

function renderFloor() {
  const b = state.building, f = state.floor;
  body.querySelectorAll('.floor-tab').forEach(t => t.setAttribute('aria-selected', String(Number(t.dataset.f) === f)));
  const rooms = b.rooms.filter(r => r.floor === f);
  const plan = $('#plan');
  const img = b.plans && b.plans[String(f)];
  plan.innerHTML = img ? `<img class="plan-img" src="${esc(img)}" alt="${esc(floorName(f))} plan of ${esc(b.name)}">` : planSVG(rooms);
  $('#roomList').innerHTML = rooms.map(r => `<li><button data-r="${esc(r.code)}" class="${state.room === r ? 'hit' : ''}">${esc(r.code)}<small>${esc(r.name || r.type)}</small></button></li>`).join('');
  const pick = code => { state.room = b.rooms.find(x => x.code === code); setURL(); renderBuilding(); if (xp) { xp.ctl.select(state.room); markFloor(state.room.floor); } else openExplorer(b, state.room); };
  plan.querySelectorAll('[data-r]').forEach(x => x.onclick = () => pick(x.dataset.r));
  $('#roomList').querySelectorAll('[data-r]').forEach(x => x.onclick = () => pick(x.dataset.r));
}

// Schematic plan: rooms on both sides of a corridor, in room-number order.
function planSVG(rooms) {
  const W = 360, n = rooms.length, top = Math.ceil(n / 2), cols = Math.max(top, n - top, 1);
  const pad = 10, stair = 34, cw = (W - pad * 2 - stair) / cols, rh = 62, corr = 30, H = pad * 2 + rh * 2 + corr + 18;
  const cell = (r, i, row) => {
    const x = pad + stair + i * cw, y = row ? pad + rh + corr : pad, hit = state.room === r;
    const sub = (r.name || r.type || '').slice(0, Math.max(4, Math.floor(cw / 6)));
    return `<g class="room ${hit ? 'hit' : ''}" data-r="${esc(r.code)}" role="button" aria-label="${esc(r.code)}">
      ${hit ? `<rect class="pulse" x="${x + 2}" y="${y + 2}" width="${cw - 4}" height="${rh - 4}" rx="8" style="fill:none;stroke:#f3b61f;stroke-width:4"/>` : ''}
      <rect x="${x + 2}" y="${y + 2}" width="${cw - 4}" height="${rh - 4}" rx="8"/>
      <text x="${x + cw / 2}" y="${y + rh / 2 - 2}" text-anchor="middle">${esc(r.code)}</text>
      <text class="sub" x="${x + cw / 2}" y="${y + rh / 2 + 13}" text-anchor="middle">${esc(sub)}</text></g>`;
  };
  return `<svg class="plan" viewBox="0 0 ${W} ${H}" role="img" aria-label="Schematic floor plan">
    <rect x="${pad}" y="${pad}" width="${stair - 4}" height="${rh * 2 + corr}" rx="8" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 3"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<line x1="${pad + 5}" x2="${pad + stair - 9}" y1="${pad + 14 + i * 9}" y2="${pad + 14 + i * 9}" stroke="currentColor" stroke-opacity=".3"/>`).join('')}
    <text class="lbl" x="${pad + (stair - 4) / 2}" y="${pad + rh * 2 + corr - 8}" text-anchor="middle">Stairs</text>
    <text class="lbl" x="${pad + stair + 6}" y="${pad + rh + corr / 2 + 4}">Corridor</text>
    ${rooms.slice(0, top).map((r, i) => cell(r, i, 0)).join('')}
    ${rooms.slice(top).map((r, i) => cell(r, i, 1)).join('')}
    <text class="lbl" x="${W - pad}" y="${H - 4}" text-anchor="end">Schematic, not to scale</text>
  </svg>`;
}

// ---------------- directions ----------------
function clearRoute() { state.route = null; map?.getSource('route')?.setData({ type: 'FeatureCollection', features: [] }); }

function directions(b) {
  const box = $('#routeBox');
  const dest = b.entrance || b.center;
  const gmaps = `https://www.google.com/maps/dir/?api=1&destination=${dest[1]},${dest[0]}&travelmode=walking`;
  if (!navigator.geolocation) { box.innerHTML = `<p class="note">Your browser can’t share your location. <a href="${gmaps}" target="_blank" rel="noopener">Open walking directions in Google Maps</a>.</p>`; return; }
  box.innerHTML = `<p class="muted">Finding where you are…</p>`;
  navigator.geolocation.getCurrentPosition(async pos => {
    const from = [pos.coords.longitude, pos.coords.latitude];
    geo?.trigger?.();
    const far = distanceM(from, model.config.center) > 5000;
    let line = null, dist = null, secs = null, steps = [];
    try {
      const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${from[0]},${from[1]};${dest[0]},${dest[1]}?overview=full&geometries=geojson&steps=true`;
      const res = await fetch(url); const j = await res.json();
      const rt = j.routes?.[0];
      if (rt) {
        line = rt.geometry.coordinates; dist = rt.distance; secs = rt.distance / 1.25;
        steps = rt.legs[0].steps.map(s => stepText(s)).filter(Boolean).slice(0, 12);
        line.push(dest);
      }
    } catch (e) {}
    if (!line) { line = [from, dest]; dist = distanceM(from, dest); secs = dist / 1.25; }
    stopOrbit();
    map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: line } });
    const bounds = line.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(line[0], line[0]));
    map.fitBounds(bounds, { padding: padding(), pitch: 35, duration: reduceMotion ? 0 : 1500, maxZoom: 18.5 });
    const min = Math.max(1, Math.round(secs / 60));
    box.innerHTML = `
      <div class="target" style="background:#0b2e6b"><span class="code" style="color:#9cc3ff">${min}<small style="font-size:14px"> min</small></span>
      <span class="where"><b>${dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1) + ' km'} walk</b>to ${esc(b.name || 'the building')}</span></div>
      ${far ? `<p class="note">You seem to be away from campus, so this route may be long.</p>` : ''}
      ${steps.length ? `<ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      <div class="row"><a class="btn" href="${gmaps}" target="_blank" rel="noopener">${ICON.ext} Google Maps</a><button class="btn ghost" id="endRoute">End route</button></div>`;
    $('#endRoute').onclick = () => { clearRoute(); box.innerHTML = ''; flyToBuilding(b); };
    $('#panelBody').scrollTop = 0;
  }, err => {
    box.innerHTML = `<p class="note">We couldn’t get your location${err.code === 1 ? ' because permission was denied. Allow location for this site and try again' : ''}. <a href="${gmaps}" target="_blank" rel="noopener">Open walking directions in Google Maps</a>.</p>`;
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 });
}

function stepText(s) {
  const m = s.maneuver || {}, road = s.name ? ` onto ${s.name}` : '';
  const d = s.distance >= 5 ? ` for ${Math.round(s.distance)} m` : '';
  if (m.type === 'depart') return `Start walking${s.name ? ' on ' + s.name : ''}${d}`;
  if (m.type === 'arrive') return 'Arrive at the building';
  const mod = m.modifier ? m.modifier.replace('slight ', 'slightly ').replace('sharp ', 'sharp ') : '';
  if (m.type === 'turn' || m.type === 'end of road' || m.type === 'fork') return `Turn ${mod}${road}${d}`;
  if (m.type === 'continue' || m.type === 'new name') return `Continue${mod && mod !== 'straight' ? ' ' + mod : ''}${road}${d}`;
  if (s.distance < 5) return null;
  return `Keep going${road}${d}`;
}

// ---------------- search UI ----------------
const q = $('#q'), sug = $('#suggest'), clearBtn = $('#clearQ');
let results = [], active = -1;
function renderSuggest() {
  const v = q.value.trim(); clearBtn.hidden = !v;
  if (!v) { sug.hidden = true; return; }
  results = search(model, v); active = results.length ? 0 : -1;
  sug.innerHTML = results.length ? results.map((r, i) => r.kind === 'room'
    ? `<li role="option" data-i="${i}" aria-selected="${i === active}"><span class="tag">${esc(r.room.code)}</span><span><span class="t">${esc(r.room.name || 'Room')} · ${esc(floorName(r.room.floor))}</span><br><span class="s">${esc(r.building.name)}</span></span></li>`
    : `<li role="option" data-i="${i}" aria-selected="${i === active}"><span class="tag b">${esc(r.building.id.startsWith('osm') ? '•' : r.building.id.slice(0, 4))}</span><span><span class="t">${esc(r.building.name)}</span><br><span class="s">${esc(CATEGORY[r.building.category] || 'Building')}${r.building.rooms.length ? ` · ${r.building.rooms.length} rooms` : ''}</span></span></li>`).join('')
    : `<li class="empty">No match for “${esc(v)}” yet. Check the room number, or try the building name.</li>`;
  sug.hidden = false;
  sug.querySelectorAll('[data-i]').forEach(li => li.onmousedown = e => { e.preventDefault(); choose(results[+li.dataset.i]); });
}
function choose(r) {
  if (!r) return;
  sug.hidden = true; q.blur();
  if (r.kind === 'room') { q.value = r.room.code; openBuilding(r.building, { fly: true, room: r.room }); }
  else { q.value = r.building.name; openBuilding(r.building, { fly: true }); }
}
function go(v) { const r = search(model, v)[0]; if (r) choose(r); else { renderSuggest(); } }
q.addEventListener('input', renderSuggest);
q.addEventListener('focus', () => q.value && renderSuggest());
q.addEventListener('blur', () => setTimeout(() => sug.hidden = true, 120));
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!results.length) return;
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
    sug.querySelectorAll('[data-i]').forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
  } else if (e.key === 'Escape') { sug.hidden = true; }
});
$('#searchForm').addEventListener('submit', e => { e.preventDefault(); results.length ? choose(results[Math.max(0, active)]) : go(q.value); });
clearBtn.onclick = () => { q.value = ''; renderSuggest(); q.focus(); };

// ---------------- misc ----------------
function setURL() {
  const p = new URLSearchParams(location.search);
  p.delete('room'); p.delete('b');
  if (state.room) p.set('room', state.room.code); else if (state.building) p.set('b', state.building.id);
  const s = p.toString().replace(/dev=(&|$)/, 'dev$1');
  history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
}
async function share() {
  const url = location.href;
  const text = state.room ? `Room ${state.room.code} at ${state.building.name}` : state.building?.name || 'HTU Campus Map';
  try { if (navigator.share) { await navigator.share({ title: text, url }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url, 6000); }
}
let tt;
function toast(msg, ms = 2400) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, ms); }

let geo;
function initControls() {
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  geo = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true, showAccuracyCircle: true });
  map.addControl(geo, 'top-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
  const lb = $('#btnLayer'), tb = $('#btn3d');
  tb.setAttribute('aria-pressed', 'true');
  lb.onclick = () => { state.sat = !state.sat; map.setLayoutProperty('sat', 'visibility', state.sat ? 'visible' : 'none'); map.setLayoutProperty('osm', 'visibility', state.sat ? 'none' : 'visible'); toast(state.sat ? 'Satellite view' : 'Street map'); };
  tb.onclick = () => { state.tilt = !state.tilt; tb.setAttribute('aria-pressed', String(state.tilt)); stopOrbit(); map.easeTo({ pitch: state.tilt ? 60 : 0, duration: 700 }); };
  $('#btnList').onclick = directory;
  for (const ev of ['mousedown', 'touchstart', 'wheel']) map.getCanvas().addEventListener(ev, stopOrbit, { passive: true });
}

// ---------------- boot ----------------
(async function boot() {
  showPanel(`<p class="eyebrow">Ho Technical University</p><h1 class="title">Loading the campus…</h1><p class="lead">Fetching buildings and rooms.</p>`, { peek: true });
  const data = await loadCampus();
  map = new maplibregl.Map({
    container: 'map', style: makeStyle(), center: data.config.center, zoom: data.config.zoom - 1.2,
    pitch: 0, bearing: 0, maxPitch: 75, attributionControl: { compact: true }, hash: false,
  });
  window.__map = map;
  const osmPromise = loadOSM(data.config.osm_campus_way).catch(() => ({ boundary: null, buildings: [] }));
  await new Promise(r => map.once('load', r));
  const osm = await osmPromise;
  model = buildModel(data, osm);
  window.__model = model;
  initControls(); addLayers();

  const p = new URLSearchParams(location.search);
  const roomQ = p.get('room'), bQ = p.get('b');
  const hit = roomQ ? search(model, roomQ).find(r => r.kind === 'room' && norm(r.room.code) === norm(roomQ)) : null;
  if (hit) { q.value = hit.room.code; openBuilding(hit.building, { fly: true, room: hit.room }); }
  else if (bQ && byKey(bQ)) openBuilding(byKey(bQ), { fly: true });
  else {
    home();
    map.flyTo({ center: data.config.center, zoom: data.config.zoom, pitch: 45, bearing: -15, padding: padding(), duration: reduceMotion ? 0 : 2600 });
  }
  if (!osm.buildings.length) toast('Building outlines from OpenStreetMap could not load. Showing saved buildings only.', 4000);
})().catch(err => {
  console.error(err);
  showPanel(`<h1 class="title">Something went wrong</h1><p class="lead">${esc(err.message)}</p>`);
});
