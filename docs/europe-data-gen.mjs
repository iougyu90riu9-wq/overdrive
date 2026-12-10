// Regenerates src/data/europeGeo.js from Natural Earth public-domain data.
// Run with: node docs/europe-data-gen.mjs
// The game never fetches at runtime; the generated file is committed.

import { writeFileSync } from 'node:fs';

const COUNTRIES_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const PLACES_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson';

// Continental frame in real coordinates -> 100 x 60 km of game space.
// One game metre stands for about 50 real kilometres, so a cross-continent
// drive takes a few minutes while the car stays a realistic size on the road.
const B = { minLon: -25, maxLon: 45, minLat: 34, maxLat: 72 };
const W = 100000, H = 60000;
const proj = ([lon, lat]) => [
  Math.round(((lon - B.minLon) / (B.maxLon - B.minLon)) * W - W / 2),
  Math.round(((B.maxLat - lat) / (B.maxLat - B.minLat)) * H - H / 2),
];

const PALETTE = [
  0x9bab74, 0xc9b27a, 0x839a75, 0x6f9268, 0x8b9f6e, 0x8f9c6b, 0x7f986f,
  0x6f8f66, 0x799269, 0x9a9a6c, 0xb0a071, 0x93a271, 0x9aa273, 0xa39a70,
  0x9fa06e, 0xb0a074, 0xa89a72, 0x839774, 0x939b69, 0xa58f74, 0x8f9f78,
  0xb3a679, 0x9d8f6f, 0x87a07a,
];

function clip(points, axis, bound, keepGreater) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const av = a[axis], bv = b[axis];
    const ain = keepGreater ? av >= bound : av <= bound;
    const bin = keepGreater ? bv >= bound : bv <= bound;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (bound - av) / (bv - av);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function clipBox(pts) {
  let p = clip(pts, 0, B.minLon, true);
  if (p.length < 3) return [];
  p = clip(p, 0, B.maxLon, false);
  if (p.length < 3) return [];
  p = clip(p, 1, B.minLat, true);
  if (p.length < 3) return [];
  p = clip(p, 1, B.maxLat, false);
  return p.length >= 3 ? p : [];
}

const area = (pts) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a / 2);
};

function simplify(pts, max) {
  if (pts.length <= max) return pts;
  const step = Math.ceil(pts.length / max);
  const out = [];
  for (let i = 0; i < pts.length; i += step) out.push(pts[i]);
  return out;
}

const slug = (s) => s.toUpperCase()
  .replace(/^REPUBLIC OF /, '')
  .replace(/^UNITED KINGDOM$/, 'BRITAIN')
  .replace(/[^A-Z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const countries = [];
const countryColors = new Map(); // one palette colour per country name
const countryJson = await fetch(COUNTRIES_URL).then((r) => r.json());
for (const f of countryJson.features) {
  const p = f.properties;
  if (!['Europe', 'Asia'].includes(p.CONTINENT)) continue;
  if (p.CONTINENT === 'Asia'
    && !['Turkey', 'Russia', 'Cyprus'].includes(p.ADMIN)) continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates]
    : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
  // Keep every significant piece, not just the largest landmass: islands,
  // exclaves and satellite land (Sardinia, Kaliningrad, Corsica, Sicily…)
  // are real. Only slivers below ~0.02 square frame units are dropped.
  const pieces = [];
  for (const poly of polys) {
    const clipped = clipBox(poly[0]);
    if (clipped.length < 3) continue;
    const a = area(clipped);
    if (a < 0.02) continue;
    pieces.push({ clipped, area: a });
  }
  if (!pieces.length) continue;
  pieces.sort((a, b) => b.area - a.area);
  const name = p.ADMIN.toUpperCase();
  // One palette colour per country, shared across its pieces.
  let sharedColor = countryColors.get(name);
  if (sharedColor == null) {
    sharedColor = PALETTE[countryColors.size % PALETTE.length];
    countryColors.set(name, sharedColor);
  }
  for (const piece of pieces) {
    const pts = simplify(piece.clipped, 96).map(proj);
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    countries.push({
      id: slug(p.ADMIN), name, color: sharedColor,
      bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) },
      pts,
    });
  }
}
countries.sort((a, b) => a.name.localeCompare(b.name));

// A few cities absent from the 50m dataset, with well-known coordinates.
const EXTRA = [
  ['Copenhagen', 12.57, 55.68], ['Porto', -8.61, 41.15], ['Cologne', 6.96, 50.94],
  ['Nice', 7.27, 43.70], ['Liverpool', -2.98, 53.41],
  ['Lviv', 24.03, 49.84], ['Plovdiv', 24.75, 42.15], ['Varna', 27.92, 43.21],
  ['Split', 16.44, 43.51], ['Brno', 16.61, 49.20], ['Poznan', 16.92, 52.41],
];

const cities = [];
const placesJson = await fetch(PLACES_URL).then((r) => r.json());
for (const f of placesJson.features) {
  const p = f.properties;
  const [lon, lat] = f.geometry.coordinates;
  if (lon < B.minLon || lon > B.maxLon || lat < B.minLat || lat > B.maxLat) continue;
  if ((p.pop_max || 0) < 50000 && !p.adm0cap) continue;
  let name = p.nameascii || p.name;
  // Natural Earth spells Copenhagen "Kobenhavn"; normalise, don't duplicate.
  if (name.toUpperCase() === 'KOBENHAVN') name = 'Copenhagen';
  if (cities.some((c) => c.name === name.toUpperCase())) continue;
  const [x, y] = proj([lon, lat]);
  const tier = p.adm0cap || (p.pop_max || 0) >= 2000000 ? 0
    : (p.pop_max || 0) >= 500000 ? 1 : 2;
  cities.push({ name: name.toUpperCase(), x, y, tier });
}
for (const [name, lon, lat] of EXTRA) {
  if (cities.some((c) => c.name === name.toUpperCase())) continue;
  const [x, y] = proj([lon, lat]);
  cities.push({ name: name.toUpperCase(), x, y, tier: name === 'Copenhagen' ? 0 : 1 });
}
cities.sort((a, b) => a.name.localeCompare(b.name));

const fmtPts = (pts, indent) => pts
  .map(([x, y]) => `${indent}[${x}, ${y}]`).join(',\n');

const lines = [
  '// Generated by docs/europe-data-gen.mjs from Natural Earth public-domain data.',
  '// Do not edit by hand: re-run the generator to refresh outlines and cities.',
  '// lon -25..45 E, lat 34..72 N -> x -50000..50000, y -30000..30000 (north is -y).',
  '',
  'export const GEO_BOUNDS = ' + JSON.stringify(B) + ';',
  '',
  'export const COUNTRIES = [',
  ...countries.flatMap((c) => [
    '  { id: ' + JSON.stringify(c.id) + ', name: ' + JSON.stringify(c.name)
      + ', color: ' + c.color + ',',
    '    bounds: ' + JSON.stringify(c.bounds) + ', pts: [',
    fmtPts(c.pts, '      ') + ',',
    '    ] },',
  ]),
  '];',
  '',
  'export const CITIES = [',
  ...cities.map((c) => '  { name: ' + JSON.stringify(c.name) + ', x: ' + c.x
    + ', y: ' + c.y + ', tier: ' + c.tier + ' },'),
  '];',
  '',
];

writeFileSync(new URL('../src/data/europeGeo.js', import.meta.url), lines.join('\n'));
console.log(`wrote ${countries.length} countries, ${cities.length} cities`);
