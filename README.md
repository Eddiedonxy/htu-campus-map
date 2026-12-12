# HTU Campus Map

An interactive campus map for **Ho Technical University** (Ho, Ghana). Students, especially Level 100s, can type a room such as `V21` and the map flies to the building in a tilted 3D "drone" view, shows which floor the room is on with a floor plan, and gives walking directions from where they are standing.

## Features

- Our own stylized 3D model of campus, built from student photos and videos (first area: gate, V Block, Kwami Block, auditorium, field).
- Every building outlined in 3D (outlines from OpenStreetMap), named and clickable.
- Search by room (`V21`, `v 21`, `V block V21`) or building (`library`, `Nunya`).
- Building panel: floors, rooms per floor, schematic or real floor plan, highlighted target room.
- 3D building explorer (Three.js): floors open up into an exploded stack, rooms are labelled 3D tiles with furniture, hover/tap tooltips, and the camera flies to a view from the room's doorway.
- Buildings colour-coded by type, with hover labels on the campus map.
- Walking directions along the modelled paths, with a choice of starting point.
- Shareable links: `?room=V21` or `?b=V`. The school portal can link straight to a room this way.
- Works on phones, no install, no accounts, no paid services.

## How the data works

| File | What it holds |
|---|---|
| `data/campus.json` | Campus settings and the list of buildings (name, code, category, floors, location) |
| `data/rooms.csv` | One row per room: building, room number, floor, name, type |
| `data/osm-snapshot.json` | Optional saved copy of OpenStreetMap building outlines (otherwise loaded live) |
| `img/buildings/`, `img/plans/` | Building photos and real floor-plan images |

A building's location can be given as:

```json
"osm_id": 123456789                                         // use the OpenStreetMap outline
"location": { "type": "polygon", "coordinates": [[lng,lat], ...] }
"location": { "type": "box", "center": [lng,lat], "width_m": 40, "depth_m": 15, "rotation": 10 }
"location": { "type": "point", "coordinates": [lng,lat] }
```

Add `"plans": { "0": "img/plans/V-0.jpg" }` to show a real floor plan for a floor instead of the schematic one.

Collecting the data on campus: see [docs/DATA-GUIDE.md](docs/DATA-GUIDE.md).

Add `?dev` to the URL to see the coordinates of any point you tap.

## Run locally

It's a static site. Any web server works:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Tech

Plain HTML, CSS and JavaScript (ES modules), [Three.js](https://threejs.org/) (copied into `vendor/` by `npm run build`). The campus is our own 3D model in `js/campus3d.js`, built from student photos and videos, not satellite imagery. No build step. Hosted free on Vercel.

## Credits

Imagery © Esri, Maxar, Earthstar Geographics. Map data © OpenStreetMap contributors. Routing by routing.openstreetmap.de (FOSSGIS).

Built by DNY for a semester project at Ho Technical University.
