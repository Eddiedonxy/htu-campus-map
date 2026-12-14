import { loadCampus, buildModel, search, floorName, CATEGORY, norm } from './data.js';
import { createCampus, PLACES, FOOTPRINTS, route } from './campus3d.js';
import { interiorFor } from './interior.js';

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

let model, scene, state = { building: null, room: null, floor: 0, top: false, route: null };

// ---------------- campus scene ----------------
function initScene() {
  scene = createCampus({
    host: $('#map'),
    onPick: id => openBuilding(byKey(id), { fly: true }),
    onHover: (id, x, y) => {
      const b = id && byKey(id);
      tip(b ? `<b>${esc(b.name)}</b> · ${esc(CATEGORY[b.category] || 'Building')}${b.rooms.length ? ` · ${b.rooms.length} rooms` : ''}` : null, x, y);
    },
  });
  for (const b of model.buildings) if (b.inScene) scene.addLabel(b.id, b.short || b.name);
  window.__scene = scene;
}

const byKey = k => model.buildings.find(b => b.id === k);

function select(b) { scene.select(b?.id || null); }

function flyToBuilding(b, then) {
  if (!b.inScene) return;
  scene.focus(b.id);
  if (then) setTimeout(() => then(), reduceMotion ? 0 : 1900);
}
function stopOrbit() { scene?.stop(); }

// ---------------- panel ----------------
const panel = $('#panel'), body = $('#panelBody');
// ---------------- building rail: one tap to any building, in the order you meet them walking in ----------------
const RAIL_ORDER = ['GATE', 'AUD', 'V'];
const SIGN = { GATE: 'G', AUD: 'AU', V: 'V' };
const railList = () => model.buildings.filter(b => b.inScene).sort((a, c) => (RAIL_ORDER.indexOf(a.id) + 1 || 99) - (RAIL_ORDER.indexOf(c.id) + 1 || 99));
const minsBetween = (a, b) => { if (!a || !b || a === b) return null; const r = route(a.id, b.id); return r ? Math.max(1, Math.round(r.metres / 75)) : null; };
function renderRail() {
  const rail = $('#rail'), cur = state.building;
  rail.innerHTML = railList().map(b => {
    const m = cur && cur !== b ? minsBetween(cur, b) : (b.id === 'GATE' ? null : minsBetween(byKey('GATE'), b));
    const sub = cur === b ? 'You are here' : m ? `${m} min walk${cur ? '' : ' from gate'}` : 'Start here';
    return `<button class="stop" data-b="${esc(b.id)}" ${cur === b ? 'aria-current="true"' : ''}><span class="sign">${esc(SIGN[b.id] || b.id.slice(0, 2))}</span><span class="stop-t"><b>${esc(b.short || b.name)}</b><small>${esc(sub)}</small></span></button>`;
  }).join('') + `<button class="stop more" id="railMore"><span class="sign">+</span><span class="stop-t"><b>All buildings</b><small>${model.buildings.filter(b => b.name).length} on campus</small></span></button>`;
  rail.querySelectorAll('[data-b]').forEach(x => x.onclick = () => { const b = byKey(x.dataset.b); if (b === state.building) { flyToBuilding(b); return; } openBuilding(b, { fly: true }); });
  $('#railMore').onclick = directory;
  rail.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
}
function showPanel(html, { peek = false } = {}) {
  if (model) renderRail();
  body.innerHTML = html; body.scrollTop = 0;
  panel.classList.remove('hidden'); panel.classList.toggle('peek', peek && isPhone());
}
$('#grip').addEventListener('click', () => panel.classList.toggle('peek'));

function home() {
  state.building = state.room = null; select(null); clearRoute(); setURL();
  const named = model.buildings.filter(b => b.inScene);
  showPanel(`
    <p class="eyebrow">${esc(model.config.name)}</p>
    <h1 class="title">Find your classroom</h1>
    <p class="lead">Type a room like <b>V21</b> or a building name. We’ll fly you there in 3D, open the building floor by floor and show you the walk.</p>
    <div class="chips">${named.slice(0, 8).map(b => `<button class="chip" data-b="${esc(b.id)}">${esc(b.name.replace(' (sample)', ''))}</button>`).join('')}</div>
    <div class="row"><button class="btn primary" id="tryV21">Try “V21”</button><button class="btn" id="seeRooms">All rooms</button><button class="btn" id="seeAll">All buildings</button></div>
    ${footer()}`, { peek: true });
  body.querySelectorAll('[data-b]').forEach(x => x.onclick = () => openBuilding(byKey(x.dataset.b), { fly: true }));
  $('#tryV21').onclick = () => { $('#q').value = 'V21'; go('V21'); };
  $('#seeAll').onclick = directory;
  $('#seeRooms').onclick = allRooms;
}

function footer() {
  return `<p class="foot">Our own 3D model of campus, built from students’ photos. This first draft covers the main gate, V Block, the auditorium and the field; more of campus is added one building at a time.</p>`;
}

const ROOM_KIND = { classroom: 'Lecture room', lab: 'Lab', office: 'Office', toilet: 'Washroom', hall: 'Hall', library: 'Library' };
function allRooms() {
  stopOrbit(); closeExplorer(); state.building = state.room = null; select(null); setURL();
  const withRooms = model.buildings.filter(b => b.rooms.length);
  showPanel(`
    <button class="btn ghost" id="back">${ICON.back} Back</button>
    <h1 class="title" style="margin-top:12px">All rooms</h1>
    <p class="lead">Tap a room to fly to it. The building opens on its floor and shows you the walk.</p>
    ${withRooms.map(b => {
      const floors = [...new Set(b.rooms.map(r => r.floor))].sort((x, y) => x - y);
      return `<p class="sect">${esc(b.name)}</p>` + floors.map(f => `<p class="sub-sect">${esc(floorName(f))}</p><ul class="rgrid">${b.rooms.filter(r => r.floor === f).map(r => `
        <li><button data-b="${esc(b.id)}" data-r="${esc(r.code)}" class="${r.type === 'toilet' ? 'quiet' : ''}"><b>${esc(r.code)}</b><span>${esc(ROOM_KIND[r.type] || r.name || r.type)}</span></button></li>`).join('')}</ul>`).join('');
    }).join('')}
    <p class="muted">Only V21 is checked so far; the other V Block rooms are a sample until the classroom videos come in.</p>
    ${footer()}`);
  $('#back').onclick = home;
  body.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const b = byKey(x.dataset.b); const r = b.rooms.find(y => y.code === x.dataset.r); $('#q').value = r.code; openBuilding(b, { fly: true, room: r }); });
}

function directory() {
  stopOrbit(); closeExplorer(); state.building = state.room = null; select(null); setURL();
  const named = model.buildings.filter(b => b.name).sort((a, b) => a.name.localeCompare(b.name));
  const unnamed = 0;
  const groups = {};
  for (const b of named) (groups[CATEGORY[b.category] || 'Building'] ||= []).push(b);
  showPanel(`
    <button class="btn ghost" id="back">${ICON.back} Back</button>
    <h1 class="title" style="margin-top:12px">All buildings</h1>
    <p class="lead">${named.filter(b => b.inScene).length} of ${named.length} are in 3D so far. The rest are added one at a time.</p>
    ${Object.entries(groups).map(([g, list]) => `<p class="sect">${esc(g)}</p><ul class="dir">${list.map(b => `
      <li><button data-b="${esc(b.id)}"><span class="badge ${b.inScene ? '' : 'pending'}">${esc(b.id.startsWith('osm') ? '•' : b.id.slice(0, 4))}</span>
      <span><span class="t">${esc(b.name)}</span><span class="s">${b.inScene ? (b.rooms.length ? `${b.rooms.length} rooms` : 'In 3D now') : 'Coming soon'}</span></span></button></li>`).join('')}</ul>`).join('')}
    ${footer()}`);
  $('#back').onclick = home;
  body.querySelectorAll('[data-b]').forEach(x => x.onclick = () => openBuilding(byKey(x.dataset.b), { fly: true }));
}

function openBuilding(b, { fly = false, room = null, explore = true } = {}) {
  if (!b) return;
  if (!b.inScene) fly = false;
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
  const onPick = r => { state.room = r; state.floor = r.floor; setURL(); renderBuilding(); markFloor(r.floor); hideHint(); };
  // blocks we know the layout of open up in place, on the real 3D model; others use the floor plan
  const inPlace = scene.canCut?.(b.id);
  el.classList.toggle('inplace', !!inPlace);
  let ctl;
  if (inPlace) ctl = scene.cutaway(b.id, { building: b, floorName, onPick });
  else {
    setTimeout(() => xp && scene.pause(true), 500);
    const { createExplorer } = await import('./explorer.js');
    if (state.building !== b) { el.hidden = true; document.body.classList.remove('x-open'); return; }
    ctl = createExplorer({
      host: $('#xCanvas'), building: b, floorName, onPick,
      onHover: (r, x, y) => tip(r ? `<b>${esc(r.code)}</b> · ${esc(floorName(r.floor))} · ${esc(r.name || r.type)}` : null, x, y),
    });
  }
  xp = { building: b, ctl }; renderBuilding();
  const fl = $('#xFloors');
  // one floor at a time: a tab per floor, no stacked "all floors" view
  fl.innerHTML = ctl.floors.map(f => `<button data-f="${f}" aria-selected="false">${esc(floorName(f).replace(' floor', ''))}</button>`).join('');
  fl.querySelectorAll('button').forEach(btn => btn.onclick = () => {
    const f = Number(btn.dataset.f); markFloor(f);
    ctl.showFloor(f); state.floor = f; renderBuilding();
  });
  $('#xMini').innerHTML = miniMap(b);
  requestAnimationFrame(() => el.classList.add('on'));
  ctl.intro(room);
  markFloor(room ? room.floor : ctl.floor);
  setTimeout(hideHint, 6000);
}
function markFloor(f) { $('#xFloors').querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', String(x.dataset.f === String(f)))); }
function hideHint() { $('#xHint').style.opacity = 0; }
function closeExplorer() {
  if (!xp) return;
  const el = $('#explorer'); el.classList.remove('on'); document.body.classList.remove('x-open');
  const old = xp; xp = null; tip(null); scene.pause(false);
  setTimeout(() => { old.ctl.dispose(); if (!xp) el.hidden = true; $('#xHint').style.opacity = 1; }, reduceMotion ? 0 : 450);
}
$('#xBack').onclick = () => { closeExplorer(); if (state.building) { flyToBuilding(state.building); setTimeout(renderBuilding, 0); } };

// Small campus overview with the current building highlighted.
function miniMap(b) {
  const P = ([x0, z0, x1, z1]) => `x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}"`;
  return `<span class="lbl">Campus</span><svg viewBox="-160 -175 240 200" preserveAspectRatio="xMidYMid meet">
    <rect x="-110" y="-150" width="100" height="92" fill="#dfe8d6"/>
    <rect x="-3.75" y="-150" width="7.5" height="150" fill="#9a9a9e"/>
    ${Object.entries(FOOTPRINTS).map(([id, f]) => `<rect ${P(f)} rx="1.5" fill="${id === b.id ? '#f3b61f' : '#c9c3c6'}" ${id === b.id ? 'stroke="#6d1a2a" stroke-width="2"' : ''}/>`).join('')}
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
  const inner = interiorFor(b, r);
  const list = railList(), at = list.indexOf(b);
  const prev = at > 0 ? list[at - 1] : null, next = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
  const nav = at < 0 ? '' : `<div class="pn"><button class="btn ghost icon" id="prevB" ${prev ? `aria-label="Previous building: ${esc(prev.short || prev.name)}"` : 'disabled aria-label="No previous building"'}>${ICON.back}</button><button class="btn ghost icon" id="nextB" ${next ? `aria-label="Next building: ${esc(next.short || next.name)}"` : 'disabled aria-label="No next building"'}><svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></button></div>`;
  const others = b.inScene ? list.filter(x => x !== b) : [];
  const walkTo = others.length && !r ? `<h2 class="h2">Walk from here to</h2><div class="walkto">${others.map(o => { const m = minsBetween(b, o); return `<button class="wt" data-to="${esc(o.id)}"><span class="sign sm">${esc(SIGN[o.id] || o.id.slice(0, 2))}</span><span><b>${esc(o.short || o.name)}</b><small>${m ? `${m} min` : ''}</small></span></button>`; }).join('')}</div>` : '';
  const target = r ? `<div class="target"><span class="code">${esc(r.code)}</span><span class="where"><b>${esc(floorName(r.floor))}</b>${esc(r.name || 'Room')}${r.capacity ? ` · ${esc(r.capacity)} seats` : ''}</span></div>
    <dl class="rfacts"><div><dt>Floor</dt><dd>${esc(floorName(r.floor).replace(' floor', ''))}</dd></div><div><dt>Type</dt><dd>${esc(ROOM_KIND[r.type] || r.type)}</dd></div><div><dt>${r.capacity ? 'Seats' : 'Status'}</dt><dd>${r.capacity ? esc(r.capacity) : (r.note === 'sample' ? 'Sample' : 'Checked')}</dd></div></dl>` : '';
  const xpMode = !!xp && isPhone();
  const steps = r && xp?.building === b && xp.ctl.steps ? xp.ctl.steps(r) : [];
  const way = steps.length ? `<ol class="way">${steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '';
  showPanel(`
    ${xpMode ? target + way + (r && b.center ? `<button class="btn gold big" id="dir2">${ICON.walk} Take me there</button>` : '') : ''}
    ${b.photo ? `<div class="hero" style="background-image:url('${esc(b.photo)}')"></div>` : ''}
    <div class="bhead"><button class="btn ghost" id="back">${ICON.back} Campus</button>${nav}</div>
    <p class="eyebrow" style="margin-top:12px">${esc(CATEGORY[b.category] || 'Building')}${b.curated && !b.id.startsWith('osm') ? ` · Code ${esc(b.id)}` : ''}</p>
    <h1 class="title">${esc(title)}</h1>
    ${xpMode ? '' : target + way}
    ${b.sample ? `<p class="note sample">${esc(b.note)}</p>` : (!b.verified && b.note ? `<p class="note">${esc(b.note)}</p>` : '')}
    ${!b.name ? `<p class="note">This building has no name on the map yet. Building ID for the data sheet: <b>osm ${esc(b.osm_id)}</b></p>` : ''}
    ${b.description ? `<p>${esc(b.description)}</p>` : ''}
    ${b.rooms.length && !xp ? `<button class="explore-cta" id="explore"><svg viewBox="0 0 36 36"><path d="M18 4 32 11 18 18 4 11z"/><path d="M4 18l14 7 14-7"/><path d="M4 25l14 7 14-7"/></svg><span>Explore inside in 3D<small>Floors open up so you can see every room</small></span></button>` : ''}
    ${r && inner ? `<button class="inside-cta" id="insideBtn"><svg viewBox="0 0 32 32"><path d="M6 28V6h14v22"/><path d="M20 6l6 3v19"/><path d="M15 17v2"/><path d="M3 28h26"/></svg><span>Step inside ${esc(r.code)}<small>${inner.real ? 'See the room as it really looks, from our photos' : 'Look around in 3D · same layout as V21 until this room is filmed'}</small></span></button>` : ''}
    ${r && b.center && !xpMode ? `<button class="btn gold big" id="dir">${ICON.walk} Take me there</button>` : ''}
    <div class="row">
      ${!r && b.center ? `<button class="btn primary" id="dir">${ICON.walk} Directions</button>` : ''}
      <button class="btn" id="share">${ICON.share} Share</button>
    </div>
    ${b.center ? '' : `<p class="muted">This building is on the official campus map. We haven’t modelled it in 3D yet; it’s coming one building at a time.</p>`}
    <div id="routeBox"></div>
    ${walkTo}
    ${b.rooms.length ? `
      <h2 style="font-size:17px;margin-top:6px">Floors</h2>
      <div class="floor-tabs" role="tablist">${floors.map(f => `<button class="floor-tab" role="tab" data-f="${f}" aria-selected="${f === state.floor}">${esc(floorName(f).replace(' floor', ''))}</button>`).join('')}</div>
      <div id="plan"></div>
      <ul class="rooms" id="roomList"></ul>` : `<p class="muted">No rooms listed for this building yet.</p>`}
    <div class="facts">
      <div class="fact"><b>${b.floors ?? '–'}</b><span>${b.floors === 1 ? 'floor' : 'floors'}</span></div>
      <div class="fact"><b>${b.rooms.length || '–'}</b><span>rooms listed</span></div>
      <div class="fact"><b>${b.center ? walkingFromCentre(b) : '–'}</b><span>walk from the gate</span></div>
    </div>
    ${DEV && b.osm_id ? `<p class="muted">OSM id: ${esc(b.osm_id)}</p>` : ''}
    ${footer()}`, { peek: isPhone() && (!r || !!xp) });
  $('#back').onclick = () => { closeExplorer(); home(); scene.overview(); };
  if (prev) $('#prevB').onclick = () => openBuilding(prev, { fly: true });
  if (next) $('#nextB').onclick = () => openBuilding(next, { fly: true });
  body.querySelectorAll('[data-to]').forEach(x => x.onclick = () => { const to = byKey(x.dataset.to), from = b; closeExplorer(); openBuilding(to, { fly: false, explore: false }); panel.classList.remove('peek'); directions(to, from.id); setTimeout(() => $('#routeBox')?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }), 60); });
  $('#share').onclick = share;
  for (const id of ['#dir', '#dir2']) { const d = $(id); if (d) d.onclick = () => { closeExplorer(); panel.classList.remove('peek'); directions(b); }; }
  const x = $('#explore'); if (x) x.onclick = () => openExplorer(b, state.room);
  const ins = $("#insideBtn"); if (ins) ins.onclick = () => openInside(inner);
  body.querySelectorAll('.floor-tab').forEach(t => t.onclick = () => { state.floor = Number(t.dataset.f); renderFloor(); if (xp) { xp.ctl.showFloor(state.floor); markFloor(state.floor); } });
  if (b.rooms.length) renderFloor();
}

function walkingFromCentre(b) {
  if (b.id === 'GATE') return 'here';
  const r = route('GATE', b.id);
  return r ? `${Math.max(1, Math.round(r.metres / 75))} min` : '–';
}

// ---------------- inside views (photo-built rooms) ----------------
let inside = null;
async function openInside(info) {
  if (inside || !info) return; const key = info.key;
  const el = $('#inside'); el.hidden = false; document.body.classList.add('in-open');
  const { createInterior } = await import('./interior.js');
  inside = createInterior($('#inCanvas'), info);
  $('#inName').textContent = inside.info.title; $('#inSub').textContent = inside.info.sub;
  const bar = $('#inViews');
  bar.innerHTML = inside.views.map(v => `<button role="tab" data-v="${v.id}" aria-selected="${v.id === inside.start}">${esc(v.label)}</button>`).join('');
  bar.querySelectorAll('[data-v]').forEach(btn => btn.onclick = () => { inside.go(btn.dataset.v); bar.querySelectorAll('[data-v]').forEach(o => o.setAttribute('aria-selected', String(o === btn))); });
  scene.pause?.(true);
  requestAnimationFrame(() => el.classList.add('on'));
  const p = new URLSearchParams(location.search); p.set('inside', key.split('/')[1]); history.replaceState(null, '', location.pathname + '?' + p.toString());
}
function closeInside() {
  if (!inside) return;
  const el = $('#inside'); el.classList.remove('on'); document.body.classList.remove('in-open');
  const i = inside; inside = null;
  setTimeout(() => { i.dispose(); el.hidden = true; }, 450);
  if (!xp) scene.pause?.(false);
  const p = new URLSearchParams(location.search); p.delete('inside'); const s2 = p.toString(); history.replaceState(null, '', location.pathname + (s2 ? '?' + s2 : ''));
}
$('#inBack').onclick = closeInside;
addEventListener('keydown', e => { if (e.key === 'Escape' && inside) closeInside(); });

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
// Walking routes follow the paths in our 3D model. Pick where you are starting from.
function clearRoute() { state.route = null; scene?.clearRoute(); }

function directions(b, fromId) {
  const box = $('#routeBox');
  const starts = model.buildings.filter(x => x.inScene && x.id !== b.id);
  if (!starts.length) { box.innerHTML = ''; return; }
  fromId ||= starts.some(x => x.id === 'GATE') ? 'GATE' : starts[0].id;
  const r = route(fromId, b.id);
  if (!r) { box.innerHTML = `<p class="note">We don’t have a walking path to this building yet.</p>`; return; }
  state.route = r; scene.showRoute(r.points);
  const min = Math.max(1, Math.round(r.metres / 75));
  const steps = r.steps.map((s, i) => {
    const d = `${Math.round(s.d / 5) * 5 || 5} m`;
    if (i === 0 && /gate/.test(s.name)) return `Start at the main gate`;
    return `${i === 0 ? 'Start' : 'Then go'} along ${s.name} for about ${d}`;
  });
  steps.push(`You’ve reached ${b.short || b.name}${state.room ? `. Go to ${floorName(state.room.floor).toLowerCase()} for ${state.room.code}` : ''}`);
  box.innerHTML = `
    <label class="from">Starting from
      <select id="fromSel">${starts.map(x => `<option value="${esc(x.id)}" ${x.id === fromId ? 'selected' : ''}>${esc(x.short || x.name)}</option>`).join('')}</select></label>
    <div class="target" style="background:#0b2e6b"><span class="code" style="color:#9cc3ff">${min}<small style="font-size:14px"> min</small></span>
    <span class="where"><b>${Math.round(r.metres / 5) * 5} m walk</b>to ${esc(b.short || b.name)}</span></div>
    <ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="muted">Paths are a first draft from photos and will be checked on the campus walk.</p>
    <div class="row"><button class="btn ghost" id="endRoute">End route</button></div>`;
  $('#fromSel').onchange = e => directions(b, e.target.value);
  $('#endRoute').onclick = () => { clearRoute(); box.innerHTML = ''; flyToBuilding(b); };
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

function initControls() {
  const lb = $('#btnLayer'), tb = $('#btn3d');
  lb.onclick = () => { closeExplorer(); clearRoute(); scene.overview(); };
  tb.setAttribute('aria-pressed', 'false');
  tb.onclick = () => { state.top = !state.top; tb.setAttribute('aria-pressed', String(state.top)); scene.setTopDown(state.top); };
  $('#btnList').onclick = directory;
  $('#btnRooms').onclick = allRooms;
  // first visit: say how to move the map, then fade
  if (!localStorage.getItem('htu-hint')) { const h = $('#moveHint'); h.hidden = false; const off = () => { h.classList.add('gone'); localStorage.setItem('htu-hint', '1'); setTimeout(() => h.hidden = true, 600); }; setTimeout(off, 7000); $('#map').addEventListener('pointerdown', () => setTimeout(off, 1500), { once: true }); }
}

// ---------------- boot ----------------
(async function boot() {
  showPanel(`<p class="eyebrow">Ho Technical University</p><h1 class="title">Loading the campus…</h1><p class="lead">Fetching buildings and rooms.</p>`, { peek: true });
  const data = await loadCampus();
  model = buildModel(data, { boundary: null, buildings: [] });
  for (const b of model.buildings) if (PLACES[b.id]) { b.inScene = true; b.center = PLACES[b.id].pos; b.entrance = PLACES[b.id].door; }
  window.__model = model;
  initScene(); initControls();

  const p = new URLSearchParams(location.search);
  const insideQ = p.get('inside');
  const roomQ = p.get('room') || insideQ, bQ = p.get('b');
  const hit = roomQ ? search(model, roomQ).find(r => r.kind === 'room' && norm(r.room.code) === norm(roomQ)) : null;
  if (hit) { q.value = hit.room.code; openBuilding(hit.building, { fly: !insideQ, room: hit.room }); if (insideQ) openInside(interiorFor(hit.building, hit.room)); }
  else if (bQ && byKey(bQ)) openBuilding(byKey(bQ), { fly: true });
  else {
    home();
    scene.overview(reduceMotion ? 0 : 2600);
  }
})().catch(err => {
  console.error(err);
  showPanel(`<h1 class="title">Something went wrong</h1><p class="lead">${esc(err.message)}</p>`);
});
