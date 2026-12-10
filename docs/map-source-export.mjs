// Export a complete, JSON-serializable source snapshot for both Overdrive maps.
// This is intentionally read-only. It captures generated + procedural source
// layers currently present at runtime; applying edited snapshots requires a
// separate rebuild (roads/junctions/collision/render caches + generated JS).
//
// Run: node docs/map-source-export.mjs [output-directory]

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as countryside from '../src/data/world.js';
import * as europe from '../src/data/europe.js';
import * as places from '../src/data/places.js';
import {
  ZONE as PORT_ZONE, WATER as PORT_WATER, BUILDINGS as PORT_BUILDINGS, PORT_ROADS,
} from '../src/data/port.js';
import { AIRFIELD_ROADS, HANGARS as AIRFIELD_HANGARS, ZONE as AIRFIELD_ZONE } from '../src/data/airfield.js';
import {
  VILLAGE_BOUNDS, VILLAGE_ROADS, VILLAGE_LANDMARKS, INDUSTRIAL_BUILDINGS, villageProps,
} from '../src/data/village.js';
import { BARNS } from '../src/data/barns.js';
import { HILLS, DECKS, ZONE as ELEVATION_ZONE } from '../src/data/elevation.js';

const clone = (value) => JSON.parse(JSON.stringify(value ?? null));

function countrysideSource() {
  const world = countryside.buildWorld();
  const grid = world.grid ?? {};
  const village = villageProps();
  return {
    format: 'overdrive-map-source',
    version: 1,
    map: 'countryside',
    name: 'POLISH COUNTRYSIDE',
    bounds: clone(countryside.WORLD),
    roads: clone(countryside.ROADS ?? []),
    featureRoads: clone(countryside.FEATURE_ROADS ?? []),
    roundabouts: clone(countryside.ROUNDABOUTS ?? []),
    roadColors: clone(countryside.ROAD_COLORS ?? {}),
    roadWidth: countryside.ROAD_WIDTH,
    chunkSize: countryside.CHUNK,
    lake: clone(countryside.LAKE),
    village: clone(countryside.VILLAGE),
    villageBoundsSource: clone(VILLAGE_BOUNDS ?? {}),
    villageRoadsSource: clone(VILLAGE_ROADS ?? []),
    villageLandmarksSource: clone(VILLAGE_LANDMARKS ?? []),
    villagePropsSource: clone(village),
    industrialBuildingsSource: clone(INDUSTRIAL_BUILDINGS ?? []),
    fieldsSource: clone(countryside.FIELD_BLOCKS ?? []),
    orchardSource: clone(countryside.ORCHARD ?? {}),
    places: clone(places.PLACES ?? []),
    barnFinds: clone(BARNS ?? []),
    scenery: {
      buildings: clone(grid.buildings ?? world.buildings ?? []),
      trees: clone(grid.trees ?? world.trees ?? []),
      fields: clone(grid.fields ?? world.fields ?? []),
      hedges: clone(grid.hedges ?? world.hedges ?? []),
      poles: clone(grid.poles ?? world.poles ?? []),
      wires: clone(grid.wires ?? world.wires ?? []),
      reeds: clone(grid.reeds ?? world.reeds ?? []),
      haybales: clone(grid.haybales ?? world.haybales ?? []),
      landmarks: clone(grid.landmarks ?? world.landmarks ?? []),
      water: clone(grid.water ?? []),
    },
    water: {
      lake: clone(countryside.LAKE),
      port: clone(PORT_WATER),
      portZone: clone(PORT_ZONE),
    },
    terrain: {
      hills: clone(HILLS ?? []),
      decks: clone(DECKS ?? []),
      zone: clone(ELEVATION_ZONE ?? {}),
      // Countryside outside HILLS/DECKS + port/elevated decks is flat ground.
      baseHeight: 0,
    },
    airfield: { zone: clone(AIRFIELD_ZONE ?? {}), roads: clone(AIRFIELD_ROADS ?? []), hangars: clone(AIRFIELD_HANGARS ?? []) },
    port: { zone: clone(PORT_ZONE ?? {}), water: clone(PORT_WATER ?? {}), buildings: clone(PORT_BUILDINGS ?? []), roads: clone(PORT_ROADS ?? []) },
  };
}

function europeSource() {
  const world = europe.buildWorld();
  const grid = world.grid ?? {};
  return {
    format: 'overdrive-map-source',
    version: 1,
    map: 'europe',
    name: europe.MAP_NAME ?? 'EUROPE',
    bounds: clone(europe.WORLD),
    geoBounds: clone(europe.GEO_BOUNDS ?? {}),
    chunkSize: europe.CHUNK,
    roadWidth: europe.ROAD_WIDTH,
    countries: clone(europe.COUNTRIES ?? []),
    cities: clone(europe.CITIES ?? []),
    realRoads: clone(europe.REAL_ROADS ?? []),
    cityStreets: clone(europe.CITY_STREETS ?? []),
    featureRoads: clone(europe.FEATURE_ROADS ?? []),
    roads: clone(europe.ROADS ?? []),
    roundabouts: clone(europe.ROUNDABOUTS ?? []),
    places: clone(europe.PLACES ?? []),
    scenery: {
      buildings: clone(grid.buildings ?? world.buildings ?? []),
      trees: clone(grid.trees ?? world.trees ?? []),
      fields: clone(grid.fields ?? world.fields ?? []),
      hedges: clone(grid.hedges ?? []),
      poles: clone(grid.poles ?? []),
      wires: clone(grid.wires ?? []),
      reeds: clone(grid.reeds ?? []),
      haybales: clone(grid.haybales ?? []),
      landmarks: clone(grid.landmarks ?? []),
      water: clone(grid.water ?? []),
    },
    water: {
      // Europe shorelines are the `countries[].pts` polygons; there is no
      // separate coastline layer or terrain heightfield in this map.
      countryShorelines: (europe.COUNTRIES ?? []).map((c) => ({ id: c.id, name: c.name, pts: clone(c.pts ?? []) })),
    },
    terrain: { hills: [], decks: [], baseHeight: 0, note: 'Europe is flat; no terrain heightfield in current runtime.' },
    mapInfo: clone(europe.MAP_INFO ?? {}),
  };
}

export function exportWorldSource() {
  return { countryside: countrysideSource(), europe: europeSource() };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ?? 'docs/map-source';
  mkdirSync(resolve(outDir), { recursive: true });
  const snapshot = exportWorldSource();
  for (const [name, data] of Object.entries(snapshot)) {
    const file = resolve(outDir, `${name}.source.json`);
    writeFileSync(file, JSON.stringify(data, null, 2));
    console.log(`wrote ${file}`);
  }
}
