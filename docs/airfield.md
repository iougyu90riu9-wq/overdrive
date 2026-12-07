# Muchowiec airfield — design

**Status:** all four phases implemented — ground, rendering, career events and
pushback towing. Companion to the `elevation.js` pattern: a
self-contained district with its own data module and headless tests, added to the
world without disturbing the ring, village, traffic loops or elevation zone.

Decisions taken: full 1:1 EPKM scale, world expanded north; free roam + on-foot,
a delivery run and a timed runway sprint; named Muchowiec landmarks; a
pushback/tow mini-game using the player's car. Airplanes are **static scenery or
towable props only** — no flight model. Plane art is supplied externally (see
Asset contract).

## 1. Real-world reference

Katowice–Muchowiec (ICAO EPKM), as photographed:

- One concrete runway **05L/23R, ~1070 × 30 m**, heading ~050°/230° — the
  diagonal in the aerial view. Threshold bars, centreline dashes, aiming-point
  blocks and side stripes at both ends.
- A parallel grass strip **05R/23L, ~600 × 60 m**. Lower grip: a real driving
  choice, not scenery.
- North/east-end compound: two large grey hangars, apron with parked light
  aircraft, Aeroklub Śląski clubhouse with a garden, the HEMS/LPR base with its
  marked helipad, five glider sheds with checkered roofs (brown/white,
  grey/white, pink, white/grey, blue), an InPost parcel locker, a windsock and
  a service road in from the "Lotnisko" street.
- Open fields, tree line and water to the south-east. **No control tower** —
  EPKM doesn't have one, so the replica shouldn't either.

## 2. World placement

Current world is `WORLD = { minX: -450, minY: -450, maxX: 1650, maxY: 1050 }`
(`src/data/world.js:13`), 240 m chunks, 12 px/m. A 1070 m runway at 050° has a
~690 × 820 m bounding box: it does not fit the current north-west gap.

**Expand north:** `WORLD.minY: -450 → -1200`. New district occupies roughly
`x -420…540, y -1180…-300`. It stays clear of the elevation zone
(900…1200 × -300…0), Stara Wieś (540…1400 × 140…580), the lake, field blocks
and the test ring.

Proposed geometry (metres; tune visually later):

| Feature | Geometry | Surface |
|---|---|---|
| Runway 05L/23R | `a = (-250, -340)` (05L threshold, SW), `b = (438, -1160)` (23R, NE), width 30. Length ≈ 1070 m | `runway` |
| Grass strip 05R/23L | parallel, ~70 m to the west side, 600 m long, width 60 | `grass` |
| Apron | centred near `(180, -1080)`, radius ~60 | `apron` |
| Taxiway | short polyline linking apron to the 23R threshold | `runway` |
| Access road | existing y = -300 grid arm west to `x = -400`, then a smooth polyline `(-400,-300) → (-420,-500) → (-380,-700) → (-250,-880) → (-100,-1030) → (80,-1100) → (180,-1100)` — stays west of the runway, no level crossing | `road` |
| Hangars / clubhouse / glider sheds | footprints west and north of the apron, each added to `buildWorld().buildings` | — |
| HEMS pad, windsock, InPost locker, parked planes | props near the apron | — |

**Grid arms must not be extended with `WORLD.minY`.** The vertical roads at
x = -300, 0, 300 currently start at `WORLD.minY`; extending them to -1200 would
cross the runway and the access road. Pin their `from` to -450 explicitly.

**Bake envelope:** `DriveScene.js:269` hardcodes
`cameraBounds = { minX: -600, minY: -600, maxX: 1800, maxY: 1200 }` in metres,
consumed as pixels by one-time `drawWorld()` / `drawChunks()` bakes. Derive this
envelope from `WORLD` plus a margin so the new northern chunks actually get
baked. The per-frame camera itself is unbounded (`DriveScene.js:2659`), so no
clamping changes are needed.

## 3. New module: `src/data/airfield.js`

Pure data + queries, no Phaser, no imports from scenes — same shape as
`src/data/elevation.js`.

```js
export const ZONE = { minX: -420, minY: -1180, maxX: 540, maxY: -300 };
export const RUNWAY = { id: '05L/23R', a: [-250, -340], b: [438, -1160], width: 30 };
export const STRIP  = { id: '05R/23L', a: [...], b: [...], width: 60 };
export const APRON  = { cx: 180, cy: -1080, r: 60 };
export const TAXIWAY = { pts: [...] };
export const HANGARS = [ { id, x, y, w, h, roof, kind }, ... ];   // collidable
export const PROPS   = [ { id, type, x, y, heading?, ... }, ... ]; // visual
export const TOW_STANDS = [ { id, x, y, heading }, ... ];

export const inAirfield = (x, y, pad = 0) => ...;
export const inRunway   = (x, y, pad = 0) => ...;
export const inStrip    = (x, y, pad = 0) => ...;
export const surfaceAt  = (x, y) => 'runway' | 'apron' | null; // paved only; grass strip falls through to world default
export const planeposeAt = (id) => ...;   // tow anchor + heading
export const standScore = (pose, stand) => ...;
```

`test/airfield.mjs` validates: 1070 m runway length and 30 m width; zone
isolation from ring / village / lake / fields / elevation `ZONE`; surface
precedence; every hangar footprint clear of the runway and strip; stand poses
on the apron.

## 4. Integration touchpoints

| Concern | File / line | Change |
|---|---|---|
| World bounds | `data/world.js:13` | `minY = -1200`; pin northern grid-arm `from` values to -450 |
| Surfaces | `data/world.js:545-552` | add `runway` (mu ~0.88, drag 0, `grass:false`) and `apron` (~0.85) |
| Surface query | `data/world.js:554-567` | check `airfield.surfaceAt()` first for paved areas only, then FEATURE_SEGMENTS / grid roads — so the grass strip and access road still read correctly |
| Road colours | `data/world.js:164-168` | add `ROAD_COLORS.runway` / `.apron` |
| Road geometry | `data/world.js:141-159` | add runway / taxiway / apron / access-road polylines as `FEATURE_ROADS`; keep point counts low — `findJunctions()` is O(n²) at load (`203-225`) |
| Zone label | `data/world.js:569-578` | `MUCHOWIEC AIRFIELD` |
| Scenery exclusion | `data/world.js:285-291` | `clearSpot()` rejects the airfield zone so no tree, pole or farmhouse lands on the strip |
| Colliders | `data/world.js:250-449` | push `HANGARS` into `buildWorld().buildings` (solid + chunked for free) |
| HUD labels | `DriveScene.js:1915-1918`, `2627-2630` | add `runway:'RUNWAY'`, `apron:'APRON'` — otherwise blank |
| Minimap style | `DriveScene.js:2157-2171` | add `miniStyle.runway` / `.apron`, else invisible on the map |
| Road detail | `DriveScene.js:586-645` | threshold bars, centreline dashes, aiming-point blocks, side stripes; `clearRuns()` (`558-581`) already cuts markings at junctions |
| Static layer | `DriveScene.js:373-469` | apron hardstand must be a wide paved feature **road**, not a `yard` landmark (yards draw at depth 0, roads at 0.5) |
| Chunk bake | `DriveScene.js:269, 894-902` | derive envelope from `WORLD`; chunk-clip decals with the existing Liang–Barsky helper |
| Audio | `TireSound.js:148`, `TrackSound.js:133` | no change: any kind other than dirt/grass/mud is hard-road audio |
| Elevation | `data/elevation.js` | no change; airfield outside `ZONE`, so `groundAndCeiling()` stays flat |

Do **not** author anything in `src/worldData.js` — it is a stale duplicate with
different bounds and no importers.

## 5. Gameplay

### Free roam + on foot
Drive the access road onto the apron, park between the planes, press `H` to walk
the compound. Hangars use the existing solid-building path; no new collision
branch. Named details: painted `KATOWICE` and threshold cross, runway direction
arrows and turnaround loop, yellow taxiway hold bar, curved taxiway, apron
resurfacing patches, bowser, purple-roofed shed, fenced glider plot,
black-and-white checkered shed row, clubhouse, HEMS circle, InPost locker,
windsock and parked aircraft (two towable, one on the grass).

### Delivery
New `ROUTES` entry in `src/data/routes.js`, e.g. `dealer-airfield`: from the
dealership through the village roundabout, the y = -300 arm and the access road
to the InPost locker — the locker makes a natural drop-off for the named
landmark. Reuse the crate/condition/medal system unchanged. Add a matching
`EVENTS` entry in `src/data/career.js` (`type:'delivery'`, `route`, `parTime`,
`targets`, `payout`, `requires`).

### Runway sprint
Point-to-point timing from the 05L threshold to the 23R threshold (or reverse),
no laps and no cargo. Reuses checkpoint timing with a new event type and its own
par times; good showcase for both the F40 and the tractors.

### Pushback / tow
New `src/physics/TowPlane.js`, pure 2D, headless-testable:

- Drive close to a plane's nose-gear hitch at low speed, `P` to hook up, `P`
  again to release. The parked plane is a solid collider before and after.
- Spring–damper link: the plane trails the car; its heading relaxes toward the
  hitch line, with rolling drag and lateral scrub on tight turns. A hard yank
  breaks the link; the plane's own brakes can hold it.
- Task: park the plane on a marked stand within position/heading tolerance.
  Score on accuracy and impacts, like a precision delivery.
- `Z` resets the plane to its original pose; the HUD shows the hook prompt and
  link state, and a successful park prints its score. Getting out on foot
  releases the rope.
- `test/tow.mjs`: attach range, straight tow, trailing turn, breakaway, stand
  scoring.

Towing uses the car's existing surface/grip model — no flight code, no new
drivetrain branch.

## 6. Asset contract (supplied externally)

Two top-down line-art planes, matching the car sprite style:

| File | Canvas | Orientation | Notes |
|---|---|---|---|
| `Assets/Cesssna 172.png` | 640 × 480 RGBA, transparent | nose pointing **left** (−x) | high-wing, 8.3 m length; painted fuselage ≈ 360 px long (`spriteWidthPx`) |
| `Assets/L-39C Albatros.png` | 640 × 480 RGBA, transparent | nose pointing **left** (−x) | jet trainer, 12.5 m length; painted fuselage ≈ 600 px long (`spriteWidthPx`) |

Both delivered sprites are 640 × 480 with an alpha background and match the
car line-art style. The original `Cesssna` spelling is kept verbatim, as with
the other source filenames in this project. Cars use
`scale = length_m * PPM / spriteWidthPx` (`DriveScene.js:1197`), which puts both
planes at roughly 0.25–0.28 scale. The planes are not repaintable.

One extra prop sprite would help but is optional: a top-down windsock base.
Everything else (HEMS circle, checkered roofs, InPost locker) can be drawn with
Phaser Graphics primitives in the same style as existing village landmarks.

## 7. Tests to add / update

| Test | Change |
|---|---|
| `test/airfield.mjs` | **new** — geometry, surface precedence, zone isolation, hangar clearance, stand scoring |
| `test/tow.mjs` | **new** — hook/unhook, trailing turn, breakaway, scoring |
| `test/world.mjs` | widen hardcoded near-world bounds at `41-42` (`-510…1040`) for northern hangars; keep `ROADS` axis-aligned (`46`) |
| `test/delivery.mjs` | route count at `14`, event count at `50`, endpoints inside `WORLD` (`18-19`) |
| `test/places.mjs` | leave `PLACES` at three — the airfield POI is not a shop, so the village-only assertion (`14-15`) stays valid |
| `test/elevation.mjs` | no change expected; confirm airfield is outside `ZONE` |
| `test/traffic.mjs` | no new loop; note the spatial hash (`Traffic.js:91-102`) only covers y ≥ -480, so a future airfield service car would need that grid extended |

Run `npm run world`, `elevation`, `traffic`, `places`, `delivery`, plus the two
new scripts at each phase.

## 8. Phasing

1. **Ground truth** — `airfield.js` + `test/airfield.mjs`. No rendering.
2. **World + rendering** — bounds, bake envelope, surfaces, road network,
   scenery exclusion, hangars, markings, minimap/HUD. Drivable and walkable.
3. **Events** — delivery route and runway sprint + `test/delivery.mjs` updates.
4. **Tow** — `TowPlane.js` + `test/tow.mjs`; procedural placeholders until the
   supplied sprites are dropped in.

Each phase leaves the existing suite green.
