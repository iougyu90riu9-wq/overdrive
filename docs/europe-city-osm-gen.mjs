// Regenerates src/data/europeCityStreets.js from OpenStreetMap.
// For each capital / major city a real snippet of local streets around the
// city centre is fetched from a public Overpass API, simplified, and rescaled
// into the symbolic per-city patch on our compressed continental map.
//
// Run with: node docs/europe-city-osm-gen.mjs   (or --all-towns for every city)
// Data is © OpenStreetMap contributors, ODbL. The generated file is committed;
// the game never fetches anything at runtime. Be kind to the shared Overpass
// servers: this paces itself, and re-runs reuse nothing.

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { CITIES, COUNTRIES } from '../src/data/europeGeo.js';
import { pointInPoly } from '../src/data/europe.js';

// OSM's own bounding-box export answers when public Overpass mirrors are down.
// `/api/0.6/map?bbox=minLon,minLat,maxLon,maxLat` returns OSM XML for a small
// square; we ask for one per city and parse it locally. Bbox exports are
// rate-limited too, so we pace and retry.
const OSM_MAP_URL = 'https://www.openstreetmap.org/api/0.6/map';

const B = { minLon: -25, maxLon: 45, minLat: 34, maxLat: 72 };
const W = 100000, H = 60000;
const invert = (x, y) => ({
  lon: B.minLon + ((x + W / 2) / W) * (B.maxLon - B.minLon),
  lat: B.maxLat - ((y + H / 2) / H) * (B.maxLat - B.minLat),
});

const KM_PER_DEG_LAT = 110.57;
const kmPerDegLon = (lat) => 111.32 * Math.cos((lat * Math.PI) / 180);

const REAL_RADIUS_KM = 0.35; // real km extracted per city; rescaled into patch
const PATCH_RADIUS_M = 22;
const FILL = 0.9;
const MAX_STREETS_PER_CITY = 14;
const CLASSES = ['primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'pedestrian'];
const CLASS_RANK = { primary: 0, secondary: 1, tertiary: 2, living_street: 3, pedestrian: 3, residential: 4, unclassified: 5 };
const CLASS_WIDTH = { primary: 6.5, secondary: 5.5, tertiary: 4.5, living_street: 4, pedestrian: 4, residential: 4, unclassified: 4 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const sq = eps * eps;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = pts[a][0], ay = pts[a][1];
    const bx = pts[b][0], by = pts[b][1];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let far = -1, farD = sq;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1,
        ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / len2));
      const ex = pts[i][0] - (ax + dx * t), ey = pts[i][1] - (ay + dy * t);
      const d = ex * ex + ey * ey;
      if (d > farD) { farD = d; far = i; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const unescapeXml = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

const attr = (attrs, name) => {
  const a = attrs.match(new RegExp(`${name}="([^"]*)"`));
  return a ? a[1] : null;
};

function parseOsmMap(xml) {
  const nodes = new Map(); // id -> [lat, lon]
  let m;
  const nodeRe = /<node\s+([^>]*?)>/g; // opening tag, with or without children
  while ((m = nodeRe.exec(xml))) {
    const attrs = m[1];
    const id = attr(attrs, 'id'), lat = attr(attrs, 'lat'), lon = attr(attrs, 'lon');
    if (id && lat && lon) nodes.set(id, [Number(lat), Number(lon)]);
  }
  const ways = [];
  const wayRe = /<way\s+id="\d+"[^>]*>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml))) {
    const body = m[1];
    const tagRe = /<tag\s+k="([^"]+)"\s+v="([^"]*)"\s*\/>/g;
    const tags = {};
    let t;
    while ((t = tagRe.exec(body))) tags[t[1]] = unescapeXml(t[2]);
    if (!tags.highway || !CLASSES.includes(tags.highway)) continue;
    const refs = [];
    const ndRe = /<nd\s+ref="(\d+)"\s*\/>/g;
    let n;
    while ((n = ndRe.exec(body))) refs.push(n[1]);
    const geometry = [];
    for (const ref of refs) {
      const ll = nodes.get(ref);
      if (ll) geometry.push({ lat: ll[0], lon: ll[1] });
    }
    ways.push({ type: 'way', tags, geometry });
  }
  return ways;
}

async function osmCityWays(lat, lon) {
  let lastErr = null;
  const kmLon = kmPerDegLon(lat);
  const dLon = REAL_RADIUS_KM / kmLon, dLat = REAL_RADIUS_KM / KM_PER_DEG_LAT;
  const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat]
    .map((v) => v.toFixed(5)).join(',');
  const url = `${OSM_MAP_URL}?bbox=${bbox}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'overdrive-map-gen/1.0' } });
      if (!r.ok) { lastErr = new Error('HTTP ' + r.status); }
      else return parseOsmMap(await r.text());
    } catch (e) { lastErr = e; }
    await sleep(4000 * (attempt + 1));
  }
  throw lastErr ?? new Error('OSM map API did not answer');
}

function inEurope(city) {
  for (const c of COUNTRIES) if (pointInPoly(city.x, city.y, c.pts)) return true;
  return false;
}

// Simplified country outlines reject a handful of coastal / border capitals;
// keep those explicitly. Non-European places inside the lon/lat frame (e.g.
// Ankara, Algiers, Constantine, Konya, Moscow-Krasnodar…) are excluded.
const EUROPE_EXCEPTIONS = new Set([
  'LISBON', 'BARCELONA', 'COPENHAGEN', 'HELSINKI', 'ISTANBUL', 'NICOSIA',
  'VALLETTA', 'ANDORRA', 'MONACO', 'VADUZ', 'LIVERPOOL', 'PALERMO', 'CATANIA',
  'SOUTHEND-ON-SEA', 'PENZA', 'SANTANDER', // border/coast towns vs simplified outlines
  'SAN-MARINO', 'SAN MARINO', 'VATICAN CITY', 'REYKJAVIK',
]);
function isEuropeanCity(city) { return inEurope(city) || EUROPE_EXCEPTIONS.has(city.name); }

const wantAll = process.argv.includes('--all-towns');
const tier0Only = process.argv.includes('--tier0');
const selected = CITIES.filter((c) => (wantAll ? true
  : tier0Only ? c.tier === 0
    : c.tier === 0 || c.tier === 1))
  .filter(isEuropeanCity);

// Checkpoint/resume: per-city results persist across runs; rate-limited runs
// pick up where a previous one stopped instead of starting over.
const CACHE = 'tmp/osm-city-cache.json';
mkdirSync('tmp', { recursive: true });
let cache = {};
if (existsSync(CACHE)) {
  try { cache = JSON.parse(readFileSync(CACHE, 'utf8')); } catch { cache = {}; }
}

const pending = selected.filter((c) => !cache[c.name]);
console.log(`${selected.length} cities match; ${pending.length} still to query`);

function emit() {
  const allowed = new Set(selected.map((c) => c.name));
  const outRoads = Object.entries(cache)
    .filter(([name]) => allowed.has(name))
    .flatMap(([, roads]) => roads);
  const lines = [
    '// Generated by docs/europe-city-osm-gen.mjs from OpenStreetMap.',
    '// Real local-street shapes around capitals + major cities, simplified and',
    '// rescaled into the symbolic per-city patches.',
    '// Data © OpenStreetMap contributors, ODbL. Do not edit by hand.',
    '',
    'export const CITY_STREETS = [',
    ...outRoads.map((r) => '  { city: ' + JSON.stringify(r.city)
      + ', kind: \'city\', streetKind: ' + JSON.stringify(r.streetKind)
      + (r.name ? ', name: ' + JSON.stringify(r.name) : '')
      + ', surface: \'road\', width: ' + r.width
      + ', pts: [' + r.pts.map(([x, y]) => `[${x}, ${y}]`).join(', ') + '] },'),
    '];',
    '',
  ];
  writeFileSync(new URL('../src/data/europeCityStreets.js', import.meta.url), lines.join('\n'));
  return outRoads.length;
}

function checkpoint() {
  try { writeFileSync(CACHE, JSON.stringify(cache)); } catch { /* ignore */ }
}

for (let ci = 0; ci < pending.length; ci++) {
  const city = pending[ci];
  const ll = invert(city.x, city.y);
  const kmLon = kmPerDegLon(ll.lat);

  let elements = [];
  try { elements = await osmCityWays(ll.lat, ll.lon); }
  catch (e) {
    console.log('query failed', city.name, String(e).slice(0, 100));
    await sleep(3000);
    continue;
  }

  const inside = ([lon, lat]) => {
    const kx = (lon - ll.lon) * kmLon, ky = (lat - ll.lat) * KM_PER_DEG_LAT;
    return kx * kx + ky * ky < REAL_RADIUS_KM * REAL_RADIUS_KM;
  };

  const found = [];
  for (const w of elements) {
    if (w.type !== 'way' || !w.geometry?.length) continue;
    const kind = w.tags?.highway;
    if (!CLASSES.includes(kind)) continue;
    const pts = w.geometry.map((n) => [n.lon, n.lat]);
    if (pts.length < 2) continue;
    if (!pts.some(([lon, lat]) => inside([lon, lat]))) continue;
    let lenKm = 0;
    for (let i = 1; i < pts.length; i++) {
      lenKm += Math.hypot(
        (pts[i][0] - pts[i - 1][0]) * kmLon,
        (pts[i][1] - pts[i - 1][1]) * KM_PER_DEG_LAT,
      );
    }
    found.push({ kind, name: w.tags?.name ?? null, pts, lenKm });
  }
  found.sort((a, b) => (CLASS_RANK[a.kind] - CLASS_RANK[b.kind]) || (b.lenKm - a.lenKm));
  const chosen = [];
  const seenNames = new Set();
  for (const w of found) {
    if (w.name && seenNames.has(w.name)) continue;
    if (w.name) seenNames.add(w.name);
    chosen.push(w);
    if (chosen.length >= MAX_STREETS_PER_CITY) break;
  }

  const scale = (PATCH_RADIUS_M * FILL) / REAL_RADIUS_KM; // game m per real km
  const cityRoads = [];
  for (const w of chosen) {
    const relKm = w.pts.map(([lon, lat]) => [
      (lon - ll.lon) * kmLon,
      (lat - ll.lat) * KM_PER_DEG_LAT,
    ]);
    const game = relKm.map(([kx, ky]) => [
      +(city.x + kx * scale).toFixed(1),
      +(city.y - ky * scale).toFixed(1), // north is -y
    ]);
    const simple = dp(game, 0.35).slice(0, 24);
    if (simple.length < 2) continue;
    cityRoads.push({
      city: city.name, kind: 'city', streetKind: w.kind, name: w.name,
      surface: 'road', width: CLASS_WIDTH[w.kind] ?? 4, pts: simple,
    });
  }
  cache[city.name] = cityRoads; // checkpoint; re-runs skip finished cities
  checkpoint();
  emit();

  if ((ci + 1) % 5 === 0 || chosen.length === 0) {
    console.log(`${ci + 1}/${pending.length}`, city.name, `+${chosen.length}`,
      `(total ${emitTotal()})`);
  }
  await sleep(1200); // pace a shared public server
}

function emitTotal() {
  const allowed = new Set(selected.map((c) => c.name));
  return Object.entries(cache).filter(([name]) => allowed.has(name)).flatMap(([, r]) => r).length;
}

const totalRoads = emit();
checkpoint();
console.log(`wrote ${totalRoads} streets across ${Object.keys(cache).length} cities in cache`);
