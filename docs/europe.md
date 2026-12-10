# Europe world

A second, selectable drivable map. It is a self-contained implementation of
the same interface the world facade expects from `src/data/world.js`, so
`DriveScene`, `MapScene`, the minimap, surfaces, collisions, shops and traffic
all work without knowing which world is active.

## Projection

Real coordinates are mapped linearly into game metres:

```
lon -25° .. 45° E  ->  x -50000 .. +50000
lat  34° .. 72° N  ->  y -30000 .. +30000   (north is negative y)
```

That puts London at about (-14,470, 2,370), Paris (-10,930, 6,525), Berlin
(4,870, 740), Rome (3,580, 17,520) and Moscow near the eastern edge. One game
metre stands for about 50 real kilometres, so a coast-to-coast drive is a
few minutes while the car stays a realistic size on an 11 m motorway.

## Data origin

`src/data/europeGeo.js` is generated, not hand-authored. It comes from
Natural Earth public-domain vector data:

- `ne_50m_admin_0_countries.geojson` — detailed country outlines, clipped to the
  projection rectangle, simplified per piece, and **every significant landmass
  piece kept** (islands, exclaves like Kaliningrad, Sardinia, Corsica, Sicily);
  tiny slivers are dropped. One palette colour per country.
- `ne_10m_populated_places_simple.geojson` — 876 cities with at least 50,000
  inhabitants or a national capital, plus a few well-known missing cities.
- `ne_10m_roads.geojson` — the real E-road network, major highways and trunk
  roads, generated into `src/data/europeRoads.js` by
  `docs/europe-roads-gen.mjs`. Roads are clipped to the frame, simplified to
  0.3 game metres, and keep their route labels. About 52,000 segments.

Run `node docs/europe-data-gen.mjs` and `node docs/europe-roads-gen.mjs` to
regenerate. Nothing is fetched at game time.

## What `src/data/europe.js` adds on top

- The real E-road network (11 m motorways, 9 m trunk roads, 7.5 m local roads)
  from Natural Earth, not invented city-to-city lines.
- **Cities are marks only:** named points on the real road network; no invented
  per-city rings or streets. Capitals are highlighted. Several recognisable
  Paris landmarks sit inside the symbolic Paris patch.
- A 1000 m spatial grid over the road network: surface, verge and chunk queries
  look at nearby segments instead of all ~51,000.
- Chunks are generated around the car and discarded when far away, so the
  ~100,000 possible chunks never exist all at once.
- A second 500 m grid indexes solid buildings and trees for `collidersNear()`.
- The minimap redraws at 16 Hz instead of every frame.
- Country polygons and city dots are redrawn only after the car has moved 400 m
  and only for the visible neighbourhood, instead of re-batching the whole
  continent each frame.
- Surfaces: roads/motorways, grass, lake and high-drag open sea.
- Zone labels from the country polygons, with city names nearby.
- A service plaza near Paris with the same six desk ids as the countryside,
  so the build studio, dealership, customs and work board still open.
- **Europe traffic** circulates real closed loops in the actual road network
  (motorway rings, trunk loops, closed roads) — no invented per-city circles,
  nothing runs through grass. Countryside traffic is unchanged.
- Chunk contents, collider queries and road pose queries in the same shape as
  the countryside world builder.

Countryside-only districts (the airfield, the port, the ship, the elevation
zone and barn finds) are suppressed while Europe is active; the elevation
queries return flat ground regardless of coordinates.

## Tests

`node test/europe.mjs` checks the generated geography, projection ordering,
road network, surface resolution, shop wiring, facade switching and elevation
isolation.
