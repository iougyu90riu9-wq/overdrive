// Rebuildable Europe source snapshot + patch application.
// Canonical source arrays live in europeGeo.js / europeRoads.js /
// europeCityStreets.js; this module applies edited source at runtime and
// rebuilds derived roads + collision + cached scenery. Rendering restart is
// still required for an already-created DriveScene (or call rebuild + restart).

import {
  COUNTRIES, CITIES, FEATURE_ROADS, REAL_ROADS, CITY_STREETS,
  PLACES, WORLD, MAP_NAME, GEO_BOUNDS, buildWorld, rebuildRoadNetwork, rebuildEuropeCollision,
} from './europe.js';

export const EUROPE_SOURCE_FORMAT = 'overdrive-europe-map';
export const EUROPE_SOURCE_VERSION = 1;

const clone = (value) => JSON.parse(JSON.stringify(value ?? null));
const finite = (value, name) => {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a finite number`);
  return n;
};
const positive = (value, name) => { const n = finite(value, name); if (n <= 0) throw new Error(`${name} must be positive`); return n; };
const str = (value, fallback = '') => String(value ?? fallback).trim();
const slug = (value, fallback = 'custom') => str(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || fallback;

function point(p, name) {
  if (!Array.isArray(p) || p.length < 2) throw new Error(`${name} must be [x, y]`);
  return [finite(p[0], `${name}[0]`), finite(p[1], `${name}[1]`)];
}

function points(pts, name, min = 2) {
  if (!Array.isArray(pts) || pts.length < min) throw new Error(`${name} needs at least ${min} points`);
  return pts.map((p, i) => point(p, `${name}[${i}]`));
}

function boundsFor(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

function normalizeCountry(c, i) {
  if (!c || typeof c !== 'object') throw new Error(`countries[${i}] must be an object`);
  const pts = points(c.pts, `countries[${i}].pts`, 3);
  const id = slug(c.id ?? c.name, `country-${i}`);
  const name = str(c.name, id.toUpperCase()) || id.toUpperCase();
  return {
    ...clone(c),
    id, name,
    color: c.color === undefined ? 0x839774 : finite(c.color, `countries[${i}].color`),
    bounds: boundsFor(pts),
    pts,
  };
}

function normalizeCity(c, i) {
  if (!c || typeof c !== 'object') throw new Error(`cities[${i}] must be an object`);
  const tier = c.tier === undefined ? 2 : finite(c.tier, `cities[${i}].tier`);
  if (!Number.isInteger(tier) || tier < 0 || tier > 2) throw new Error(`cities[${i}].tier must be 0, 1 or 2`);
  return {
    ...clone(c),
    name: str(c.name, `CITY ${i}`) || `CITY ${i}`,
    x: finite(c.x, `cities[${i}].x`),
    y: finite(c.y, `cities[${i}].y`),
    tier,
  };
}

function normalizeRoad(r, i, source = 'roads') {
  if (!r || typeof r !== 'object') throw new Error(`${source}[${i}] must be an object`);
  const name = `${source}[${i}]`;
  const pts = points(r.pts, `${name}.pts`, 2);
  return {
    ...clone(r),
    id: slug(r.id ?? r.name, `road-${i}`),
    kind: str(r.kind, 'road') || 'road',
    surface: str(r.surface, 'road') || 'road',
    width: positive(r.width ?? 4, `${name}.width`),
    pts,
  };
}

function normalizeCityStreet(s, i) {
  if (!s || typeof s !== 'object') throw new Error(`cityStreets[${i}] must be an object`);
  return {
    ...clone(s),
    city: str(s.city, `CITY ${i}`),
    name: s.name === undefined ? s.name : str(s.name),
    pts: points(s.pts, `cityStreets[${i}].pts`, 2),
    width: s.width === undefined ? s.width : positive(s.width, `cityStreets[${i}].width`),
  };
}

function normalizeBuilding(b, i, source = 'scenery.buildings') {
  if (!b || typeof b !== 'object') throw new Error(`${source}[${i}] must be an object`);
  const out = clone(b);
  out.x = finite(b.x, `${source}[${i}].x`);
  out.y = finite(b.y, `${source}[${i}].y`);
  out.w = positive(b.w, `${source}[${i}].w`);
  out.h = positive(b.h, `${source}[${i}].h`);
  out.color = b.color === undefined ? 0xa89a80 : finite(b.color, `${source}[${i}].color`);
  out.roof = b.roof === undefined ? 0x6b4a3a : finite(b.roof, `${source}[${i}].roof`);
  return out;
}

function normalizeTree(t, i) {
  if (!t || typeof t !== 'object') throw new Error(`scenery.trees[${i}] must be an object`);
  return {
    ...clone(t),
    x: finite(t.x, `scenery.trees[${i}].x`),
    y: finite(t.y, `scenery.trees[${i}].y`),
    r: t.r === undefined ? 1 : positive(t.r, `scenery.trees[${i}].r`),
    kind: t.kind === undefined ? t.kind : str(t.kind),
  };
}

function normalizeField(f, i) {
  if (!f || typeof f !== 'object') throw new Error(`scenery.fields[${i}] must be an object`);
  return {
    ...clone(f),
    x: finite(f.x, `scenery.fields[${i}].x`),
    y: finite(f.y, `scenery.fields[${i}].y`),
    w: positive(f.w, `scenery.fields[${i}].w`),
    h: positive(f.h, `scenery.fields[${i}].h`),
    tone: f.tone === undefined ? 0x66723c : finite(f.tone, `scenery.fields[${i}].tone`),
    crop: f.crop === undefined ? 0x8c963e : finite(f.crop, `scenery.fields[${i}].crop`),
    rows: f.rows === 'v' ? 'v' : 'h',
    gap: f.gap === undefined ? 6 : positive(f.gap, `scenery.fields[${i}].gap`),
  };
}

function makePlaceBuildings() {
  return PLACES.map((p) => ({
    x: p.x, y: p.y, w: p.w, h: p.h,
    color: p.color, roof: p.roof, placeId: p.id,
  }));
}

function scenerySnapshot(grid) {
  const keys = ['buildings', 'trees', 'fields', 'hedges', 'poles', 'wires', 'reeds', 'haybales', 'landmarks', 'water'];
  const out = {};
  for (const key of keys) out[key] = clone(grid?.[key] ?? []);
  return out;
}

export function snapshotEuropeSource() {
  const world = buildWorld();
  const grid = world.grid ?? {};
  return {
    format: EUROPE_SOURCE_FORMAT,
    version: EUROPE_SOURCE_VERSION,
    map: 'europe',
    name: MAP_NAME ?? 'EUROPE',
    bounds: clone(WORLD),
    geoBounds: clone(GEO_BOUNDS ?? {}),
    countries: clone(COUNTRIES ?? []),
    cities: clone(CITIES ?? []),
    realRoads: clone(REAL_ROADS ?? []),
    cityStreets: clone(CITY_STREETS ?? []),
    featureRoads: clone(FEATURE_ROADS ?? []), // derived; informational
    roads: clone(REAL_ROADS ?? []), // alias for `realRoads`
    scenery: scenerySnapshot(grid),
    places: clone(PLACES ?? []), // walk-in businesses are preserved, not replaced by scenery
    water: { countryShorelines: clone((COUNTRIES ?? []).map((c) => ({ id: c.id, name: c.name, pts: c.pts ?? [] }))) },
    terrain: { baseHeight: 0, note: 'Europe is flat; no terrain heightfield.' },
  };
}

export function applyEuropeSource(source) {
  if (!source || typeof source !== 'object') throw new Error('Europe source must be an object');
  if (source.format && source.format !== EUROPE_SOURCE_FORMAT && source.format !== 'overdrive-map-source') {
    throw new Error(`format must be ${EUROPE_SOURCE_FORMAT}`);
  }
  if (source.map && source.map !== 'europe') throw new Error('source map must be europe');

  const changed = { roads: false, cities: false, countries: false, scenery: false };

  if (source.countries !== undefined) {
    if (!Array.isArray(source.countries)) throw new Error('countries must be an array');
    const countries = source.countries.map(normalizeCountry);
    COUNTRIES.splice(0, COUNTRIES.length, ...countries);
    changed.countries = true;
  }

  if (source.cities !== undefined) {
    if (!Array.isArray(source.cities)) throw new Error('cities must be an array');
    const cities = source.cities.map(normalizeCity);
    CITIES.splice(0, CITIES.length, ...cities);
    changed.cities = true;
    changed.roads = true; // generated city rings/streets are derived from CITIES
  }

  // `roads` aliases `realRoads`, matching the read-only full-map exporter.
  const incomingRealRoads = source.realRoads ?? source.roads;
  if (incomingRealRoads !== undefined) {
    if (!Array.isArray(incomingRealRoads)) throw new Error('realRoads/roads must be an array');
    const roads = incomingRealRoads.map((r, i) => normalizeRoad(r, i, source.realRoads ? 'realRoads' : 'roads'));
    REAL_ROADS.splice(0, REAL_ROADS.length, ...roads);
    changed.roads = true;
  }

  if (source.cityStreets !== undefined) {
    if (!Array.isArray(source.cityStreets)) throw new Error('cityStreets must be an array');
    const streets = source.cityStreets.map(normalizeCityStreet);
    CITY_STREETS.splice(0, CITY_STREETS.length, ...streets);
    changed.roads = true;
  }

  // `featureRoads` is derived; accept it only as an explicit convenience by
  // treating it as real-road replacement would hide generated city roads, so
  // reject it rather than silently corrupting the canonical road source.
  if (source.featureRoads !== undefined && source.realRoads === undefined && source.roads === undefined
      && source.cityStreets === undefined && source.cities === undefined) {
    throw new Error('featureRoads is derived; patch realRoads/roads, cityStreets and/or cities');
  }

  rebuildRoadNetwork();

  const world = buildWorld(); // returns cached world if already built
  const grid = world.grid ?? (world.grid = {});
  const scenery = source.scenery ?? {};
  if (scenery !== null && typeof scenery !== 'object') throw new Error('scenery must be an object');

  if (scenery.buildings !== undefined) {
    if (!Array.isArray(scenery.buildings)) throw new Error('scenery.buildings must be an array');
    const generated = scenery.buildings.map((b, i) => normalizeBuilding(b, i)).filter((b) => !b.placeId); // walk-in PLACES are preserved
    const next = [...makePlaceBuildings(), ...generated];
    grid.buildings = next; world.buildings = next;
    changed.scenery = true;
  }
  if (scenery.trees !== undefined) {
    if (!Array.isArray(scenery.trees)) throw new Error('scenery.trees must be an array');
    const trees = scenery.trees.map(normalizeTree);
    grid.trees = trees; world.trees = trees; changed.scenery = true;
  }
  if (scenery.fields !== undefined) {
    if (!Array.isArray(scenery.fields)) throw new Error('scenery.fields must be an array');
    const fields = scenery.fields.map(normalizeField);
    grid.fields = fields; world.fields = fields; changed.scenery = true;
  }
  for (const key of ['hedges', 'poles', 'wires', 'reeds', 'haybales', 'landmarks', 'water']) {
    if (scenery[key] === undefined) continue;
    if (!Array.isArray(scenery[key])) throw new Error(`scenery.${key} must be an array`);
    grid[key] = clone(scenery[key]); changed.scenery = true;
  }

  // `cached` in europe.js holds `world`; rebuild collision from current scenery.
  // `buildCollGrid` isn't exported, so trigger it through a module-local reset
  // by rebuilding collision in place with an equivalent local implementation.
  rebuildCollisionGrid(world);

  return {
    ...changed,
    counts: {
      countries: COUNTRIES.length,
      cities: CITIES.length,
      realRoads: REAL_ROADS.length,
      cityStreets: CITY_STREETS.length,
      featureRoads: FEATURE_ROADS.length,
      roadSegments: world.grid?.segments?.length ?? 0,
      buildings: grid.buildings?.length ?? 0,
      trees: grid.trees?.length ?? 0,
      fields: grid.fields?.length ?? 0,
    },
  };
}

// Europe's collision grid is private. We can invalidate it by rebuilding via
// `buildWorld` only when not cached; for cached worlds we maintain a parallel
// rebuild helper in europe.js instead. Keep this function name for clarity;
// actual rebuild is exposed from europe.js.
function rebuildCollisionGrid(world) {
  rebuildEuropeCollision(world);
}
