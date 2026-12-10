# Full-map source snapshot export

`docs/map-source-export.mjs` exports **complete currently available source/runtime
layers** for **Polish Countryside** and **Europe** as JSON. It does not mutate
either map.

```
node docs/map-source-export.mjs [output-directory]
npm run map:source:export
```

Default output directory: `docs/map-source/`. Files:

- `countryside.source.json`
- `europe.source.json`

Schemas are marked `format: "overdrive-map-source", version: 1`. Values are
plain JSON; runtime-only Phaser rendering objects are not included.

## Countryside coverage

- Bounds, road width/chunking, road colors.
- `roads`, `featureRoads`, `roundabouts`; source copies for village/airfield/
  port roads are already flattened into `featureRoads`; separately exports
  `villageRoadsSource`, `port.roads`, `airfield.roads`.
- `lake`, `water.port`, `water.portZone`; `village`; `villageBoundsSource`.
- `fieldsSource`, `orchardSource`, `villagePropsSource`, `industrialBuildingsSource`.
- `places`, `barnFinds`, airfield, port source.
- Generated scenery: buildings, trees, fields, hedges, poles, wires, reeds,
  haybales, landmarks, water (where present).
- Terrain: `hills`, elevation `decks`, elevation `zone`, `baseHeight`.
- Countryside outside `HILLS`, `DECKS`, elevation + port decks, and other water
  shapes is flat in current runtime. There is no general terrain heightfield.

Derived `roadSegments`, `junctions`, collision grids and rendered chunks are
intentionally not canonical source; they must be rebuilt after edits.

## Europe coverage

- Bounds, `geoBounds`, road width/chunking.
- `countries` (including `pts` shoreline polygons, bounds, colors), `cities`.
- `realRoads`, `cityStreets`, `featureRoads`, `roads`, `roundabouts`.
- `places`, generated scenery, `mapInfo`.
- `water.countryShorelines` references the `countries[].pts` polygons.
- `terrain` records that **Europe has no terrain heightfield**; it is flat.
- Derived `roadSegments`, `junctions`, collision grids and rendered chunks are
  not included; they must be rebuilt after edits.

## What is NOT implemented

This exporter is a safe starting point, **not a full visual full-map editor or
apply/rebuild pipeline**. In particular, it does not provide:

- Visual editing of every exported layer.
- Persisting edited JSON back into `src/data/*`.
- Rebuilding Countryside `ROADS`, `FEATURE_ROADS`, `ROAD_SEGMENTS`, `JUNCTIONS`,
  `ROUNDABOUTS`, `cached`, generated scenery, render chunks, road paint.
- Rebuilding Europe `REAL_ROADS`, `CITY_STREETS`, `FEATURE_ROADS`,
  `ROAD_SEGMENTS`, `JUNCTIONS`, `cached`, collision grids, render caches.
- Re-running Natural Earth country/city generation, Natural Earth roads, OSM
  city-street generation, or injecting new external source downloads.
- Rebuilding `DECK_SEGMENTS`, `CONNECTED_DECKS`, `DECK_TIERS`, static elevation
  rendering after editing `HILLS` / `DECKS`.
- Editing shoreline shapes, terrain heightfields, or full scenery in a live
  `DriveScene`; no general terrain heightfield exists for Europe.
- Re-generating hardcoded procedural source in `world.js`, `village.js`,
  `airfield.js`, `port.js`, `barns.js`, `places.js`, `europe*.js`.

A full apply pipeline must choose canonical sources, rebuild derived data, and
invalidate `DriveScene` chunks/land rendering + traffic + collision caches.
Europe city/street/country edits likely require re-running
`docs/europe-data-gen.mjs`, `docs/europe-roads-gen.mjs`, or
`docs/europe-city-osm-gen.mjs` with an edited upstream source rather than
patching generated `src/data/*.js`.
