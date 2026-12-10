// Headless validation of the selectable Europe world.
// Run: node test/europe.mjs  (or npm run europe)
import {
  WORLD, COUNTRIES, CITIES, ROAD_SEGMENTS, FEATURE_ROADS, LAKE, PLACES,
  buildWorld, surfaceAt, zoneAt, onRoad, roadGap, nearestRoadPose, countryAt,
  collidersNear,
  inCountry, inLake, segmentsInBox, segmentsNear,
} from '../src/data/europe.js';
import { setActiveMap, activeMap, WORLD as facadeWorld, PLACES as facadePlaces } from '../src/world.js';
import { inZone } from '../src/data/elevation.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

// Real-data geography: Natural Earth outlines and city coordinates.
check(COUNTRIES.length >= 30, 'country outlines were generated');
check(CITIES.length >= 100, 'city list was generated');
check(COUNTRIES.every((c) => c.pts.length >= 3 && c.bounds), 'every country has a polygon and a bounds');
check(CITIES.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)), 'every city has projected coordinates');
check(new Set(CITIES.map((c) => c.name)).size === CITIES.length, 'city names are unique');

const byName = (n) => CITIES.find((c) => c.name === n);
const london = byName('LONDON'), paris = byName('PARIS'), rome = byName('ROME');
const warsaw = byName('WARSAW'), madrid = byName('MADRID'), oslo = byName('OSLO');
check(!!london && !!paris && !!rome && !!warsaw && !!madrid && !!oslo, 'major cities are present');
if (london && paris && rome && warsaw && madrid && oslo) {
  check(london.x < paris.x && london.y < paris.y, 'London is west and north of Paris');
  check(rome.y > paris.y && rome.x > paris.x, 'Rome is east and south of Paris');
  check(warsaw.x > paris.x && warsaw.y < paris.y, 'Warsaw is east and north of Paris');
  check(madrid.x < paris.x && madrid.y > paris.y, 'Madrid is west and south of Paris');
  check(oslo.y < london.y, 'Oslo is north of London');
}

check(WORLD.minX === -50000 && WORLD.maxX === 50000, 'world spans 100 km east-west');
check(WORLD.minY === -30000 && WORLD.maxY === 30000, 'world spans 60 km north-south');
check(COUNTRIES.every((c) => c.pts.every(([x, y]) => x >= WORLD.minX && x <= WORLD.maxX
  && y >= WORLD.minY && y <= WORLD.maxY)), 'all country points fit in the map');
check(CITIES.every((c) => c.x >= WORLD.minX && c.x <= WORLD.maxX
  && c.y >= WORLD.minY && c.y <= WORLD.maxY), 'all cities fit in the map');

check(ROAD_SEGMENTS.length > 500, 'road network is substantial');
check(FEATURE_ROADS.some((r) => r.kind === 'motorway'), 'real E-road motorways exist');
check(FEATURE_ROADS.some((r) => r.kind === 'city'), 'city street networks exist');
check(ROAD_SEGMENTS.every((s) => s.len > 0 && s.width > 0), 'segments are usable');
check(FEATURE_ROADS.some((r) => r.id === 'city-LIVERPOOL-0' || r.id.startsWith('city-LIVERPOOL-')),
  'major (tier-1) towns get per-city OSM streets, not just capitals');
// Real Paris landmarks inside the symbolic city patch.
{
  const pw = buildWorld();
  const parisLandmarks = (pw.landmarks ?? pw.grid?.landmarks ?? [])
    .filter((l) => /eiffel|arc|notre|sacr|louvre/i.test(l.name ?? ''));
  check(parisLandmarks.some((l) => l.type === 'eiffel' && /eiffel/i.test(l.name ?? '')),
    'Eiffel Tower stands in Paris');
  check(parisLandmarks.length >= 4, 'other Paris landmarks are present (Arc, Notre-Dame, Sacré-Cœur, Louvre)');
  const paris = CITIES.find((c) => c.name === 'PARIS');
  check(parisLandmarks.every((l) => Math.hypot(l.x - paris.x, l.y - paris.y) < 30),
    'Paris landmarks sit inside the city patch');
}
check(ROAD_SEGMENTS.length === FEATURE_ROADS.reduce((n, r) => n + Math.max(0, r.pts.length - 1), 0),
  'every feature polyline is split into measured segments');
const local = segmentsNear(-10926, 9148, 200);
check(local.length > 0 && local.length < ROAD_SEGMENTS.length / 10,
  'spatial index returns a local subset of the road network');
check(segmentsInBox(-1000, -1000, 1000, 1000).every((s) => s.maxX >= -1000 && s.minX <= 1000),
  'box query respects its bounds');

// Surfaces: tarmac on a road, water at sea and on the lake, grass on land.
const road = ROAD_SEGMENTS.find((s) => s.kind === 'motorway');
const onMid = (s) => [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2];
const w = buildWorld();
check(surfaceAt(w, ...onMid(road)).kind === 'motorway', 'motorway resolves as motorway surface');
check(surfaceAt(w, -48000, 0).kind === 'water', 'the Atlantic is a high-drag water surface');
check(surfaceAt(w, LAKE.cx, LAKE.cy).kind === 'water', 'the lake is water');
const grassField = w.fields.find((f) => !onRoad(f.x + f.w / 2, f.y + f.h / 2, 4));
const dry = grassField ? [grassField.x + grassField.w / 2, grassField.y + grassField.h / 2] : null;
check(!!dry && surfaceAt(w, ...dry).kind === 'grass', 'land off road is grass');
check(inLake(LAKE.cx, LAKE.cy) && !inLake(LAKE.cx + LAKE.rx + 20, LAKE.cy), 'lake query is local');

// Country lookup and zone labels.
check(!!countryAt(london.x, london.y), 'London sits inside a country polygon');
check(zoneAt(w, london.x, london.y) !== 'OPEN SEA', 'city zone is not open sea');
check(zoneAt(w, -48000, 0) === 'OPEN SEA', 'open water is labelled as sea');

// Shops and spawn.
check(PLACES.length === 6, 'all six desks work in Europe');
check(PLACES.every((p) => p.radius > 0 && p.door), 'places have reach and a door');
check(w.buildings.filter((b) => b.placeId).length === PLACES.length, 'places are world buildings');
check(!!nearestRoadPose(w, -10971, 9156, 0), 'there is a road near the Europe spawn');

// The collider grid must return exactly what a full scan would.
const probe = { x: -10093, y: 10704 };
const indexed = collidersNear(w, probe.x, probe.y, 40);
const brute = [
  ...w.buildings.filter((b) => probe.x > b.x - 40 && probe.x < b.x + b.w + 40
    && probe.y > b.y - 40 && probe.y < b.y + b.h + 40).map((b) => ({ type: 'box', ...b })),
  ...w.trees.filter((t) => Math.abs(t.x - probe.x) < 41 && Math.abs(t.y - probe.y) < 41)
    .map((t) => ({ type: 'circle', x: t.x, y: t.y, r: 1 })),
];
check(indexed.length === brute.length, 'collider grid finds the same nearby solids as a full scan');

// The world facade really switches.
setActiveMap('europe');
check(activeMap().id === 'europe', 'facade reports Europe');
check(facadeWorld.minX === -50000, 'facade bounds follow Europe');
check(facadePlaces[0].id === 'garage' && facadePlaces[0].name === 'EUROPE GARAGE', 'facade places follow Europe');
check(!inZone(london.x, london.y), 'countryside elevation zone is disabled in Europe');
setActiveMap('countryside');
check(activeMap().id === 'countryside', 'facade switches back');
check(facadeWorld.minX === -450, 'facade bounds return to the countryside');

// Verge checks keep generated buildings off the tarmac.
check(roadGap(PLACES[0].x + PLACES[0].w / 2, PLACES[0].y + PLACES[0].h / 2,
  PLACES[0].w / 2 + 2, PLACES[0].h / 2 + 2) >= 0, 'garage clears the road verge');

if (errors.length) {
  console.error(`Europe world: ${errors.length} check(s) failed:\n- ` + errors.join('\n- '));
  process.exit(1);
}
const countryNames = new Set(COUNTRIES.map((c) => c.name)).size;
console.log(`Europe world OK — ${countryNames} countries (${COUNTRIES.length} landmass pieces), ${CITIES.length} cities, ${ROAD_SEGMENTS.length} road segments`);
