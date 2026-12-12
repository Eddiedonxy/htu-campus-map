# Campus walk: what to collect

This is the guide for collecting building and room data at Ho Technical University. You don't need to code. You fill in two sheets, and I turn them into the map.

## What to bring

- Your phone with **location (GPS) on**, and a camera.
- The live map open: tap a building on it to see its outline and ID.
- A Google Sheet (or a notebook) with the two tables below.

## For every building (sheet 1: `buildings`)

| Column | What to write | Example |
|---|---|---|
| `id` | The short code students use. Usually the letter on the signboard. Must be unique. | `V` |
| `name` | Full name as on the signboard | `V Block` |
| `aliases` | Other names students call it, separated by `;` | `V building; Engineering block` |
| `category` | One of: lecture, department, library, hall, admin, hostel, student, food, sports, health, worship, other | `lecture` |
| `floors` | Number of floors including ground floor | `3` |
| `map_id` | The building ID the live map shows when you tap it, e.g. `osm 123456789`. Leave blank if the building isn't outlined on the map. | `osm 123456789` |
| `lat`, `lng` | Only if the building has no outline on the map: stand at the main entrance and copy your GPS position (in Google Maps, long-press the blue dot). | `6.589312`, `0.467201` |
| `entrance_lat`, `entrance_lng` | GPS at the main entrance (makes walking directions end at the door). | `6.589280`, `0.467150` |
| `photo` | File name of a front photo of the building. | `V-front.jpg` |
| `description` | One line: which department or faculty uses it. | `Faculty of Engineering lecture rooms` |

### Building photos

- One clear photo of the **front**, in landscape, in daylight, showing the name sign if there is one.
- Name the file with the building id: `V-front.jpg`.
- Optional: a photo of any floor directory board or fire-escape plan inside. Those let me draw a real floor plan instead of the schematic one.

## For every room (sheet 2: `rooms`)

One row per room. Walk each floor and copy the number on each door.

| Column | What to write | Example |
|---|---|---|
| `building_id` | The building's `id` from sheet 1 | `V` |
| `room` | Exactly what's on the door | `V21` |
| `floor` | 0 = ground floor, 1 = first floor, 2 = second floor... | `2` |
| `name` | What the room is | `Lecture room`, `Computer lab`, `HOD office` |
| `type` | classroom, lab, office, toilet, store, hall, other | `classroom` |
| `capacity` | Seats, if you know it (optional) | `120` |
| `note` | Anything that helps find it: "end of corridor, left of stairs" | `Next to the stairs` |

**Order matters a little:** list rooms on each floor in the order you walk past them, starting from the main staircase. The map uses this order to draw the corridor.

## Tips

- Do one building completely before moving on. Photo of the front, then floor by floor.
- If a room has no number, give it a name in `room` (e.g. `Staff common room`).
- Unsure about something? Write `?` in the note and keep going.
- Send the sheets and photos in batches (e.g. 5 buildings at a time) so we can check the map as we go.

## Ready-to-copy templates

- [`templates/buildings-template.csv`](templates/buildings-template.csv)
- [`templates/rooms-template.csv`](templates/rooms-template.csv)

Open them in Google Sheets (File → Import), fill them in, and share the sheet or download as CSV.
