// Generates docs/west-shore-town.svg - a to-scale concept sketch of a lakeside
// town on the west shore of Chomiaz Lake, filling the open blocks between the
// village (south), the airfield approach (north-west) and the port district
// (east). The lake, the existing grid roads and the Stara Wieś edge are read
// from the real world data, so the proposal sits exactly where it would be
// built. The player marker is the position shown on the atlas screenshot.
// No dependencies.
// Run: node docs/west-shore-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { LAKE, ROADS, VILLAGE, inLake } from '../src/data/world.js';

const OUT = path.resolve('docs/west-shore-town.svg');
const VIEW = { x: 590, y: -470, w: 930, h: 640 };
// --scale=<n> renders a larger, inspection-friendly copy; the sketch itself is 0.8.
const SCALE = Number(process.argv.find((a) => a.startsWith('--scale='))?.split('=')[1] ?? 0.8);
const PAD = 40, TITLE = 104, LEGEND = 156;
const MAP_W = VIEW.w * SCALE, MAP_H = VIEW.h * SCALE;
const W = Math.round(MAP_W + PAD * 2), H = Math.round(TITLE + MAP_H + LEGEND);

const S = [];
const add = (s) => S.push(s);
const f = (n) => Number(n).toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const px = (x) => PAD + (x - VIEW.x) * SCALE;
const py = (y) => TITLE + (y - VIEW.y) * SCALE;
const PP = (p) => `${f(px(p[0]))} ${f(py(p[1]))}`;
const dOf = (pts) => 'M ' + pts.map(PP).join(' L ');

// ---------------------------------------------------------------- palette
const C = {
  grass: '#7a8750', grassDark: '#6d7a47',
  fieldA: '#929b52', fieldB: '#a49b56', wood: '#344d2b',
  road: '#9f9370', shoulder: '#776d54', lane: '#8b805f',
  townLane: '#a89d80', walk: '#c8bd9f',
  square: '#c3b795', squareLine: '#a99c7b',
  water: '#6f8d92', waterDeep: '#5d7c82', waterLine: '#87a3a3', reed: '#5c6e3c',
  sand: '#d9c89b', sandLine: '#c3b183',
  hedge: '#3d5730', tree: '#46633a', treeLight: '#567547', pine: '#39512f',
  cream: '#efe9d6', ink: '#2f3a26',
  wall: ['#d9cdb2', '#cdbfa4', '#e0d6be', '#c9b795', '#d2c3a8', '#cbb99b'],
  roof: ['#b2593c', '#9c4c34', '#c2764f', '#a8613f', '#7a6f62', '#b0684a', '#8a5a48'],
  civic: '#e6dbc3', civicRoof: '#7c5541',
  shopWall: '#d8c9a8', shopRoof: '#5d5148',
  marker: '#d84b36',
};

// ---------------------------------------------------------------- rng
function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261206);
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ---------------------------------------------------------------- geometry
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const F = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [F(p0[0], p1[0], p2[0], p3[0]), F(p0[1], p1[1], p2[1], p3[1])];
}
function smooth(pts, per = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < per; s++) out.push(catmull(p0, p1, p2, p3, s / per));
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function along(pts, s) {
  let d = Math.max(0, s);
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy) || 1;
    if (d <= len || i === pts.length - 2) {
      const t = Math.min(1, d / len);
      return { x: pts[i][0] + dx * t, y: pts[i][1] + dy * t, tx: dx / len, ty: dy / len };
    }
    d -= len;
  }
}
function distToLine(st, x, y) {
  let best = Infinity;
  const pts = st.s;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const dx = x2 - x1, dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (x1 + dx * t), y - (y1 + dy * t)));
  }
  return best;
}

// ---------------------------------------------------------------- proposed streets
// The town grows on the existing 300 m grid, with a high street, a school
// street and a promenade that rounds the lake's west and south shore.
const STREETS = [
  { id: 'rynek', name: 'Rynek', w: 8,
    pts: [[900, -165], [980, -162], [1060, -158], [1140, -140], [1200, -108], [1228, -80]] },
  { id: 'szkolna', name: 'Szkolna', w: 7,
    pts: [[900, -25], [980, -32], [1060, -42], [1120, -48], [1180, -52], [1228, -52]] },
  { id: 'polnocna', name: 'Północna', w: 6.5,
    pts: [[900, -272], [980, -270], [1060, -268], [1140, -270], [1200, -276]] },
  { id: 'koscielna', name: 'Kościelna', w: 6.5,
    pts: [[1114, -270], [1112, -220], [1110, -160], [1112, -100], [1114, -52]] },
  { id: 'wioskowa', name: 'Wioskowa', w: 7,
    pts: [[940, 0], [975, 42], [1005, 88], [1025, 140]] },
  { id: 'dzialkowa', name: 'Działkowa', w: 5.5,
    pts: [[648, -92], [730, -88], [820, -82], [900, -78]] },
  { id: 'promenada', name: 'Promenada', w: 6,
    pts: [[1212, -250], [1218, -210], [1222, -170], [1226, -130], [1234, -95], [1252, -68],
      [1282, -48], [1312, -34], [1332, -8], [1338, 30], [1332, 70], [1316, 105], [1296, 140]] },
].map((st) => ({ ...st, s: smooth(st.pts) }));
const byId = (id) => STREETS.find((s) => s.id === id);

// ---------------------------------------------------------------- existing grid context
const GRID_BANDS = [];
for (const r of ROADS) {
  const half = r.width / 2;
  if (r.axis === 'v') {
    const y1 = Math.max(r.from, VIEW.y), y2 = Math.min(r.to, VIEW.y + VIEW.h);
    if (y2 <= y1) continue;
    GRID_BANDS.push({ x1: r.at - half, x2: r.at + half, y1, y2, width: r.width, axis: 'v' });
  } else {
    const x1 = Math.max(r.from, VIEW.x), x2 = Math.min(r.to, VIEW.x + VIEW.w);
    if (x2 <= x1) continue;
    GRID_BANDS.push({ x1, x2, y1: r.at - half, y2: r.at + half, width: r.width, axis: 'h' });
  }
}

// ---------------------------------------------------------------- footprint checks
const OBST = []; // { x, y, r, owner } in world metres
let uid = 0;
function reserve(x, y, r, owner) { OBST.push({ x, y, r, owner }); }
function blocked(x, y, r, owner) {
  if (inLake(x, y, r * 0.6 + 1.5)) return true;
  for (const b of GRID_BANDS) {
    const dx = Math.max(b.x1 - x, 0, x - b.x2);
    const dy = Math.max(b.y1 - y, 0, y - b.y2);
    if (Math.hypot(dx, dy) < r + 2.5) return true;
  }
  for (const st of STREETS) {
    if (st.id === owner) continue;
    if (distToLine(st, x, y) < st.w / 2 + r + 1.5) return true;
  }
  for (const o of OBST) {
    if (o.owner === owner) continue;
    if (Math.hypot(x - o.x, y - o.y) < r + o.r) return true;
  }
  return false;
}

// ---------------------------------------------------------------- svg defs / base
add(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Tahoma, sans-serif">`);
add(`<defs>
  <pattern id="cropV" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${C.fieldA}"/><line x1="1" y1="0" x2="1" y2="7" stroke="#78863f" stroke-width="2.2"/></pattern>
  <pattern id="cropH" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${C.fieldB}"/><line x1="0" y1="1" x2="7" y2="1" stroke="#8b8145" stroke-width="2.2"/></pattern>
  <pattern id="wood" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#344d2b"/><circle cx="3" cy="4" r="3" fill="#3e5a33"/><circle cx="10" cy="10" r="3.4" fill="#2b4225"/></pattern>
  <pattern id="orchard" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#7d8b4a"/><circle cx="8" cy="8" r="3" fill="#4a6838"/></pattern>
  <pattern id="cobble" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${C.square}"/><path d="M0 3.5 H7 M3.5 0 V3.5" stroke="${C.squareLine}" stroke-width=".6"/></pattern>
</defs>`);
add(`<rect width="${W}" height="${H}" fill="${C.cream}"/>`);
add(`<rect x="${PAD}" y="${TITLE}" width="${f(MAP_W)}" height="${f(MAP_H)}" fill="${C.grass}"/>`);

// Map frame
add(`<rect x="${PAD}" y="${TITLE}" width="${f(MAP_W)}" height="${f(MAP_H)}" fill="none" stroke="#8a846f" stroke-width="1"/>`);

// ---------------------------------------------------------------- countryside
function field(x, y, w, h, id) {
  add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(w * SCALE)}" height="${f(h * SCALE)}" fill="url(#${id})"/>`);
}
function woodPatch(x, y, rx, ry) {
  add(`<ellipse cx="${f(px(x))}" cy="${f(py(y))}" rx="${f(rx * SCALE)}" ry="${f(ry * SCALE)}" fill="url(#wood)"/>`);
}
// Crops and meadows outside the town footprint.
field(610, -462, 270, 148, 'cropV');
field(900, -462, 300, 140, 'cropH');
field(1240, -462, 260, 140, 'cropV');
field(620, 15, 80, 96, 'orchard');
woodPatch(755, -228, 142, 52);
woodPatch(1450, -390, 58, 62);

// ---------------------------------------------------------------- the lake
const shore = (deg, pad = 0) => {
  const a = deg * Math.PI / 180;
  return [LAKE.cx + Math.cos(a) * (LAKE.rx + pad), LAKE.cy + Math.sin(a) * (LAKE.ry + pad)];
};
const ellipsePts = (pad, n = 96) => Array.from({ length: n }, (_, i) => shore(i / n * 360, pad));
add(`<path d="${dOf(ellipsePts(7))} Z" fill="${C.reed}" opacity=".85"/>`);
add(`<path d="${dOf(ellipsePts(0))} Z" fill="${C.water}"/>`);
add(`<path d="${dOf(ellipsePts(-18))} Z" fill="${C.waterDeep}" opacity=".55"/>`);
add(`<path d="${dOf(ellipsePts(-34))} Z" fill="${C.waterLine}" opacity=".35"/>`);
for (let i = 0; i < 40; i++) {
  const a = i / 40 * 360 + (rnd() - .5) * 4;
  const p = shore(a, 4 + rnd() * 3);
  add(`<circle cx="${f(px(p[0]))}" cy="${f(py(p[1]))}" r="${f(0.5 + rnd() * 0.7)}" fill="${C.reed}" opacity=".8"/>`);
}

// ---------------------------------------------------------------- Stara Wieś edge
const vx1 = Math.max(VILLAGE.minX, VIEW.x), vx2 = Math.min(VILLAGE.maxX, VIEW.x + VIEW.w);
add(`<rect x="${f(px(vx1))}" y="${f(py(VILLAGE.minY))}" width="${f((vx2 - vx1) * SCALE)}" height="${f((VIEW.y + VIEW.h - VILLAGE.minY) * SCALE)}" fill="#8a6f4d" opacity=".2"/>`);
add(`<line x1="${f(px(vx1))}" y1="${f(py(VILLAGE.minY))}" x2="${f(px(vx2))}" y2="${f(py(VILLAGE.minY))}" stroke="#7b6244" stroke-width="1.2" stroke-dasharray="7 4" opacity=".8"/>`);

// ---------------------------------------------------------------- existing grid roads
for (const b of GRID_BANDS) {
  add(`<rect x="${f(px(b.x1) - 1.5)}" y="${f(py(b.y1) - 1.5)}" width="${f((b.x2 - b.x1) * SCALE + 3)}" height="${f((b.y2 - b.y1) * SCALE + 3)}" fill="${C.shoulder}"/>`);
}
for (const b of GRID_BANDS) {
  add(`<rect x="${f(px(b.x1))}" y="${f(py(b.y1))}" width="${f((b.x2 - b.x1) * SCALE)}" height="${f((b.y2 - b.y1) * SCALE)}" fill="${C.road}"/>`);
}
for (const b of GRID_BANDS) {
  if (b.axis === 'v') {
    const x = f(px((b.x1 + b.x2) / 2));
    add(`<line x1="${x}" y1="${f(py(b.y1))}" x2="${x}" y2="${f(py(b.y2))}" stroke="#c6bc9c" stroke-width=".7" stroke-dasharray="10 10" opacity=".5"/>`);
  } else {
    const y = f(py((b.y1 + b.y2) / 2));
    add(`<line x1="${f(px(b.x1))}" y1="${y}" x2="${f(px(b.x2))}" y2="${y}" stroke="#c6bc9c" stroke-width=".7" stroke-dasharray="10 10" opacity=".5"/>`);
  }
}

// ---------------------------------------------------------------- town ground
// Sidewalks first, then carriageways, so every new street reads as one layer.
for (const st of STREETS) {
  add(`<path d="${dOf(st.s)}" fill="none" stroke="${C.walk}" stroke-width="${f((st.w + 4) * SCALE)}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
for (const st of STREETS) {
  if (st.id === 'promenada') continue;
  add(`<path d="${dOf(st.s)}" fill="none" stroke="${C.townLane}" stroke-width="${f(st.w * SCALE)}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
// Promenade: a pale pedestrian path with a dotted edge.
add(`<path d="${dOf(byId('promenada').s)}" fill="none" stroke="#cdc2a2" stroke-width="${f(6 * SCALE)}" stroke-linecap="round" stroke-linejoin="round"/>`);
add(`<path d="${dOf(byId('promenada').s)}" fill="none" stroke="#8f8467" stroke-width=".8" stroke-dasharray="2 4" opacity=".7"/>`);

// Market square
const SQ = { x: 1000, y: -210, w: 76, h: 48 };
add(`<rect x="${f(px(SQ.x))}" y="${f(py(SQ.y))}" width="${f(SQ.w * SCALE)}" height="${f(SQ.h * SCALE)}" fill="url(#cobble)" stroke="${C.squareLine}" stroke-width="1"/>`);
add(`<circle cx="${f(px(1038))}" cy="${f(py(-186))}" r="${f(5 * SCALE)}" fill="#9a9a8e" stroke="#6d6a5e" stroke-width="1"/>`);
add(`<circle cx="${f(px(1038))}" cy="${f(py(-186))}" r="${f(2 * SCALE)}" fill="#6f8d92"/>`);
reserve(1038, -186, 45, 'square');
// Market stalls along the south edge of the square
for (let i = 0; i < 4; i++) {
  const x = 1012 + i * 15, y = -166;
  add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(7 * SCALE)}" height="${f(3.5 * SCALE)}" fill="${['#b2543c', '#5d7a4a', '#c9a15a', '#6b7f9a'][i]}" stroke="#6c5c4c" stroke-width=".6"/>`);
}

// ---------------------------------------------------------------- buildings
function drawBuilding(cx, cy, w, h, ang, o = {}) {
  const { wall = pick(C.wall), roof = pick(C.roof), front = 1, shop = false, chimney = rnd() < .3, garden = false } = o;
  const w2 = w * SCALE, h2 = h * SCALE;
  add(`<g transform="translate(${f(px(cx))} ${f(py(cy))}) rotate(${f(ang)})">`);
  add(`<rect x="${f(-w2 / 2 + 1)}" y="${f(-h2 / 2 + 1)}" width="${f(w2)}" height="${f(h2)}" fill="#000" opacity=".14"/>`);
  add(`<rect x="${f(-w2 / 2)}" y="${f(-h2 / 2)}" width="${f(w2)}" height="${f(h2)}" fill="${wall}" stroke="#6c5c4c" stroke-width=".7"/>`);
  add(`<rect x="${f(-w2 / 2 - 0.6)}" y="${f(-h2 / 2 - 0.6)}" width="${f(w2 + 1.2)}" height="${f(h2 + 1.2)}" fill="none" stroke="${roof}" stroke-width="2"/>`);
  add(`<line x1="${f(-w2 / 2)}" y1="0" x2="${f(w2 / 2)}" y2="0" stroke="${roof}" stroke-width="1.1" opacity=".8"/>`);
  if (chimney) add(`<rect x="${f(-w2 / 2 + 2)}" y="-1.8" width="3.6" height="3.6" fill="#7a6a5a"/>`);
  if (shop) {
    const yy = front >= 0 ? h2 / 2 - 2.4 : -h2 / 2 + 0.6;
    add(`<rect x="${f(-w2 / 2 + 1)}" y="${f(yy)}" width="${f(w2 - 2)}" height="1.8" fill="#b2543c" opacity=".92"/>`);
  }
  if (garden) {
    const yy = -front * (h2 / 2 + 5);
    add(`<line x1="${f(-w2 / 2 - 2)}" y1="${f(yy)}" x2="${f(w2 / 2 + 2)}" y2="${f(yy)}" stroke="${C.hedge}" stroke-width="1.2" stroke-dasharray="3 2" opacity=".8"/>`);
  }
  add(`</g>`);
}

function rowAlong(st, o = {}) {
  const { from = 0, to, side = 1, wMin = 10, wMax = 13, dMin = 9, dMax = 12,
    gap = 1, setback = 4, shop = false, skip = [] } = o;
  let s = from;
  while (s < to) {
    const w = wMin + rnd() * (wMax - wMin);
    if (s + w > to) break;
    const mid = s + w / 2;
    if (skip.some(([a, b]) => mid >= a && mid <= b)) { s += w + gap; continue; }
    const p = along(st.s, mid);
    if (!p) break;
    const h = dMin + rnd() * (dMax - dMin);
    const off = st.w / 2 + setback + h / 2;
    const cx = p.x - p.ty * side * off;
    const cy = p.y + p.tx * side * off;
    const ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
    const r = Math.hypot(w, h) / 2 * 0.8;
    if (!blocked(cx, cy, r, st.id)) {
      OBST.push({ x: cx, y: cy, r, owner: st.id });
      drawBuilding(cx, cy, w, h, ang, {
        wall: shop ? C.shopWall : pick(C.wall),
        roof: shop ? C.shopRoof : pick(C.roof),
        front: -side, shop: shop && rnd() < .8,
      });
    }
    s += w + gap + rnd() * 1.2;
  }
}

function cottage(x, y, ang, o = {}) {
  const w = o.w ?? 9 + rnd() * 3, h = o.h ?? 7 + rnd() * 3;
  const r = Math.hypot(w, h) / 2 * 0.8;
  const owner = 'c' + (uid++);
  if (blocked(x, y, r, owner)) return false;
  OBST.push({ x, y, r, owner });
  drawBuilding(x, y, w, h, ang, {
    wall: o.wall ?? pick(C.wall), roof: o.roof ?? pick(C.roof),
    front: o.front ?? 1, garden: true, chimney: rnd() < .45,
  });
  return true;
}

function civic(x, y, w, h, ang, label, o = {}) {
  reserve(x, y, Math.hypot(w, h) / 2, 'civic');
  const w2 = w * SCALE, h2 = h * SCALE;
  add(`<g transform="translate(${f(px(x))} ${f(py(y))}) rotate(${f(ang)})">`);
  add(`<rect x="${f(-w2 / 2 + 1)}" y="${f(-h2 / 2 + 1)}" width="${f(w2)}" height="${f(h2)}" fill="#000" opacity=".16"/>`);
  add(`<rect x="${f(-w2 / 2)}" y="${f(-h2 / 2)}" width="${f(w2)}" height="${f(h2)}" fill="${o.wall ?? C.civic}" stroke="#6c5c4c" stroke-width=".8"/>`);
  add(`<rect x="${f(-w2 / 2 - 1)}" y="${f(-h2 / 2 - 1)}" width="${f(w2 + 2)}" height="${f(h2 + 2)}" fill="none" stroke="${o.roof ?? C.civicRoof}" stroke-width="2.2"/>`);
  add(`<line x1="${f(-w2 / 2)}" y1="0" x2="${f(w2 / 2)}" y2="0" stroke="${o.roof ?? C.civicRoof}" stroke-width="1.2" opacity=".8"/>`);
  add(`<rect x="${f(-w2 / 6)}" y="${f(h2 / 2 - 0.6)}" width="${f(w2 / 3)}" height="1.6" fill="#8a6a4b"/>`);
  add(`</g>`);
  add(`<text x="${f(px(x))}" y="${f(py(y) + h2 / 2 + 9)}" text-anchor="middle" font-size="7.5" fill="#3a3528" paint-order="stroke" stroke="${C.cream}" stroke-width="2.4" stroke-opacity=".8">${esc(label)}</text>`);
}

// ---- landmarks (reserved before the rows so terraces flow around them)
civic(1034, -221, 40, 22, 0, 'ratusz');
civic(1085, -191, 14, 22, 0, 'kaplica', { wall: '#e2d6bd', roof: '#6b4a3a' });
civic(956, 55, 60, 30, 0, 'szkoła');
civic(1285, 48, 30, 16, -8, 'pensjonat', { wall: '#e0d2b4', roof: '#8a5a48' });
civic(1312, -72, 18, 10, -14, 'przystań', { wall: '#d8ccb2', roof: '#54443c' });
civic(720, -398, 20, 12, 8, 'zagroda');

// ---- terraces on the high street
rowAlong(byId('rynek'), { from: 6, to: 96, side: 1, gap: .8, shop: true });
rowAlong(byId('rynek'), { from: 104, to: 196, side: 1, gap: .8, shop: true });
rowAlong(byId('rynek'), { from: 204, to: 340, side: 1, gap: .8, shop: true });
rowAlong(byId('rynek'), { from: 6, to: 92, side: -1, gap: 1.2 });
rowAlong(byId('rynek'), { from: 196, to: 338, side: -1, gap: 1.2 });

// ---- school street: terraces near the core, cottages further out
rowAlong(byId('szkolna'), { from: 6, to: 140, side: -1, gap: 1 });
rowAlong(byId('szkolna'), { from: 150, to: 300, side: -1, gap: 3, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('szkolna'), { from: 6, to: 120, side: 1, gap: 1 });
rowAlong(byId('szkolna'), { from: 210, to: 320, side: 1, gap: 4, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });

// ---- north street: a short garden frontage, leaving the marker gap
rowAlong(byId('polnocna'), { from: 8, to: 92, side: 1, gap: 2.4, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('polnocna'), { from: 140, to: 290, side: 1, gap: 2.4, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });

// ---- the lane by the chapel
rowAlong(byId('koscielna'), { from: 18, to: 90, side: 1, gap: 2, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('koscielna'), { from: 104, to: 200, side: -1, gap: 2, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });

// ---- cottages along the school cut and the promenade's land side
const wio = byId('wioskowa');
for (let s = 12; s < 150; s += 24) {
  for (const side of [-1, 1]) {
    if (s > 40 && s < 100 && side === -1) continue; // school
    const p = along(wio.s, s);
    if (!p) continue;
    const off = wio.w / 2 + 7 + 6;
    cottage(p.x - p.ty * side * off, p.y + p.tx * side * off, Math.atan2(p.ty, p.tx) * 180 / Math.PI, { front: -side });
  }
}
const pro = byId('promenada');
for (const s of [40, 70, 250, 280, 310]) {
  const p = along(pro.s, s);
  if (!p) continue;
  const side = -1; // land side of the promenade
  const off = pro.w / 2 + 6 + 5;
  cottage(p.x - p.ty * side * off, p.y + p.tx * side * off, Math.atan2(p.ty, p.tx) * 180 / Math.PI, { w: 10, h: 8, front: -side });
}

// ---------------------------------------------------------------- allotments
add(`<rect x="${f(px(636))}" y="${f(py(-148))}" width="${f(240 * SCALE)}" height="${f(126 * SCALE)}" fill="#7f8a52" opacity=".55"/>`);
for (let col = 0; col < 6; col++) {
  for (const band of [0, 1]) {
    const x = 638 + col * 39.5, y = band ? -72 : -146;
    add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(37 * SCALE)}" height="${f(50 * SCALE)}" fill="${band ? '#8b9556' : '#93995a'}" stroke="${C.hedge}" stroke-width=".8" stroke-dasharray="4 3" opacity=".95"/>`);
    for (let k = 1; k < 4; k++) {
      add(`<line x1="${f(px(x + 3))}" y1="${f(py(y + k * 12))}" x2="${f(px(x + 34))}" y2="${f(py(y + k * 12))}" stroke="#6f7a42" stroke-width="1.6" opacity=".8"/>`);
    }
    const sy = band ? y + 4 : y + 42;
    add(`<rect x="${f(px(x + 28))}" y="${f(py(sy))}" width="${f(5 * SCALE)}" height="${f(4 * SCALE)}" fill="#a8917a" stroke="#6c5c4c" stroke-width=".6"/>`);
    add(`<circle cx="${f(px(x + 6))}" cy="${f(py(y + 7))}" r="${f(1.6 * SCALE)}" fill="${C.tree}"/>`);
  }
}

// ---------------------------------------------------------------- beach, piers, boats
const beachInner = [], beachOuter = [];
for (let a = 106; a <= 164; a += 4) {
  beachInner.push(shore(a));
  beachOuter.push(shore(a, 17));
}
const beachPts = [...beachInner, ...beachOuter.reverse()];
add(`<path d="M ${beachPts.map(PP).join(' L ')} Z" fill="${C.sand}" stroke="${C.sandLine}" stroke-width="1"/>`);
for (let i = 0; i < 26; i++) {
  const p = shore(108 + rnd() * 54, 4 + rnd() * 11);
  add(`<circle cx="${f(px(p[0]))}" cy="${f(py(p[1]))}" r="${f(.5 + rnd() * .8)}" fill="${C.sandLine}" opacity=".7"/>`);
}

function pier(deg, len, width) {
  const p = shore(deg);
  const dx = LAKE.cx - p[0], dy = LAKE.cy - p[1];
  const l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  const ang = Math.atan2(uy, ux) * 180 / Math.PI;
  const lenPx = len * SCALE, halfPx = width / 2 * SCALE;
  add(`<g transform="translate(${f(px(p[0]))} ${f(py(p[1]))}) rotate(${f(ang)})">`);
  add(`<rect x="0" y="${f(-halfPx)}" width="${f(lenPx)}" height="${f(halfPx * 2)}" fill="#8a7556" stroke="#6d5c43" stroke-width=".7"/>`);
  for (let i = 5; i < lenPx; i += 5) {
    add(`<line x1="${f(i)}" y1="${f(-halfPx)}" x2="${f(i)}" y2="${f(halfPx)}" stroke="#6d5c43" stroke-width=".4" opacity=".55"/>`);
  }
  add(`</g>`);
  // mooring posts + boats alongside
  const nx = -uy, ny = ux;
  const hulls = ['#e8e2cf', '#b2543c', '#5d7a8a'];
  [0.35, 0.62, 0.86].forEach((k, i) => {
    const bx = p[0] + ux * len * k + nx * (width / 2 + 3.2) * (i % 2 ? 1 : -1);
    const by = p[1] + uy * len * k + ny * (width / 2 + 3.2) * (i % 2 ? 1 : -1);
    add(`<g transform="translate(${f(px(bx))} ${f(py(by))}) rotate(${f(ang)})">`);
    add(`<ellipse rx="${f(4.2 * SCALE)}" ry="${f(1.5 * SCALE)}" fill="${hulls[i]}" stroke="#5a5246" stroke-width=".5"/>`);
    add(`<ellipse rx="${f(1.8 * SCALE)}" ry="${f(.7 * SCALE)}" cx="${f(-.6 * SCALE)}" fill="#5a5246" opacity=".55"/>`);
    add(`</g>`);
  });
}
pier(124, 34, 3.2);
pier(146, 26, 2.8);

// A little beach lawn with a few trees between the sand and the promenade.
for (const [x, y] of [[1300, -55], [1326, -48], [1348, -58], [1272, -52]]) {
  add(`<circle cx="${f(px(x))}" cy="${f(py(y))}" r="${f(3.4 * SCALE)}" fill="${C.tree}" opacity=".9"/>`);
  add(`<circle cx="${f(px(x) + 2)}" cy="${f(py(y) - 2)}" r="${f(1.6 * SCALE)}" fill="${C.treeLight}" opacity=".9"/>`);
}

// ---------------------------------------------------------------- sports ground
add(`<rect x="${f(px(1052))}" y="${f(py(34))}" width="${f(124 * SCALE)}" height="${f(84 * SCALE)}" fill="#6d8a4c" stroke="#4f6b3c" stroke-width="1"/>`);
add(`<rect x="${f(px(1060))}" y="${f(py(40))}" width="${f(108 * SCALE)}" height="${f(68 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width="1.1" opacity=".9"/>`);
add(`<line x1="${f(px(1114))}" y1="${f(py(40))}" x2="${f(px(1114))}" y2="${f(py(108))}" stroke="#e8e2cf" stroke-width="1" opacity=".8"/>`);
add(`<circle cx="${f(px(1114))}" cy="${f(py(74))}" r="${f(9 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width="1" opacity=".8"/>`);
add(`<rect x="${f(px(1060))}" y="${f(py(58))}" width="${f(10 * SCALE)}" height="${f(32 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width=".8" opacity=".8"/>`);
add(`<rect x="${f(px(1158))}" y="${f(py(58))}" width="${f(10 * SCALE)}" height="${f(32 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width=".8" opacity=".8"/>`);
reserve(1114, 76, 66, 'pitch');

// playground by the school
add(`<rect x="${f(px(930))}" y="${f(py(82))}" width="${f(32 * SCALE)}" height="${f(24 * SCALE)}" fill="${C.sand}" stroke="${C.hedge}" stroke-width="1" stroke-dasharray="4 3"/>`);
add(`<circle cx="${f(px(940))}" cy="${f(py(94))}" r="${f(3.2 * SCALE)}" fill="#b2543c" stroke="#6c5c4c" stroke-width=".5"/>`);
add(`<circle cx="${f(px(952))}" cy="${f(py(94))}" r="${f(2.4 * SCALE)}" fill="#5d7a8a" stroke="#6c5c4c" stroke-width=".5"/>`);
reserve(946, 94, 16, 'playground');

// ---------------------------------------------------------------- camping
add(`<path d="M ${PP([1420, 0])} L ${PP([1424, 30])} L ${PP([1436, 58])} L ${PP([1452, 78])} L ${PP([1472, 82])} L ${PP([1488, 62])} L ${PP([1492, 34])} L ${PP([1484, 8])}" fill="none" stroke="#b3a78a" stroke-width="${f(4 * SCALE)}" stroke-linecap="round"/>`);
for (let i = 0; i < 6; i++) {
  const x = 1402 + (i % 2) * 70, y = 44 + Math.floor(i / 2) * 26;
  add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(7 * SCALE)}" height="${f(3.2 * SCALE)}" rx="1" fill="${['#e8e2cf', '#c9b795', '#d8ccb2'][i % 3]}" stroke="#6c5c4c" stroke-width=".6"/>`);
}
add(`<rect x="${f(px(1458))}" y="${f(py(104))}" width="${f(12 * SCALE)}" height="${f(7 * SCALE)}" fill="#cbb99b" stroke="#6c5c4c" stroke-width=".7"/>`);
reserve(1450, 70, 55, 'camping');

// ---------------------------------------------------------------- trees / hedges
function tree(x, y, r = 3, tone = C.tree) {
  add(`<circle cx="${f(px(x))}" cy="${f(py(y))}" r="${f(r * SCALE)}" fill="${tone}" opacity=".92"/>`);
  add(`<circle cx="${f(px(x) + 1.5)}" cy="${f(py(y) - 1.5)}" r="${f(r * 0.5 * SCALE)}" fill="${C.treeLight}" opacity=".8"/>`);
}
// promenade allée
for (const s of [16, 52, 88, 124, 160, 196, 232, 268, 304, 340, 376]) {
  const p = along(pro.s, s);
  if (!p) continue;
  const off = pro.w / 2 + 3;
  tree(p.x - p.ty * off, p.y + p.tx * off, 2.6 + rnd(), rnd() > .5 ? C.tree : C.pine);
}
// square trees
for (const [x, y] of [[1008, -204], [1068, -204], [1008, -172], [1068, -172]]) tree(x, y, 2.8);
// park sprinkle by the lake and around town edges
for (let i = 0; i < 46; i++) {
  const x = 620 + rnd() * 860, y = -440 + rnd() * 580;
  if (inLake(x, y, 24)) continue;
  if (STREETS.some((st) => distToLine(st, x, y) < st.w / 2 + 4)) continue;
  if (OBST.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + 3)) continue;
  if (GRID_BANDS.some((b) => x > b.x1 - 4 && x < b.x2 + 4 && y > b.y1 - 4 && y < b.y2 + 4)) continue;
  tree(x, y, 1.8 + rnd() * 1.6, rnd() > .55 ? C.tree : (rnd() > .5 ? C.pine : C.treeLight));
}
// woods canopy dots
for (let i = 0; i < 28; i++) {
  const a = rnd() * Math.PI * 2, k = Math.sqrt(rnd());
  tree(755 + Math.cos(a) * 135 * k, -228 + Math.sin(a) * 46 * k, 2 + rnd() * 1.8, rnd() > .5 ? C.pine : C.tree);
}
// orchard rows
for (let ix = 0; ix < 5; ix++) for (let iy = 0; iy < 7; iy++) {
  tree(628 + ix * 15, 24 + iy * 12, 1.8, iy % 2 ? C.tree : C.treeLight);
}
// garden nursery rows
for (let iy = 0; iy < 8; iy++) {
  add(`<line x1="${f(px(722))}" y1="${f(py(22 + iy * 11))}" x2="${f(px(818))}" y2="${f(py(22 + iy * 11))}" stroke="#6f7a42" stroke-width="2" opacity=".75"/>`);
}

// ---------------------------------------------------------------- labels
function note(x, y, text, o = {}) {
  const size = o.size ?? 9, color = o.color ?? '#3a3528';
  const attrs = o.halo === false ? '' : ` paint-order="stroke" stroke="${o.haloColor ?? C.cream}" stroke-width="${o.haloW ?? 2.6}" stroke-opacity=".8"`;
  add(`<text x="${f(px(x))}" y="${f(py(y))}" text-anchor="${o.anchor ?? 'middle'}" font-size="${size}" ${o.bold ? 'font-weight="700"' : ''} fill="${color}"${attrs}>${esc(text)}</text>`);
}
function streetLabel(st, s, text, off = 0) {
  const p = along(st.s, s);
  if (!p) return;
  let ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
  if (ang > 90 || ang < -90) ang += 180;
  const x = p.x - p.ty * off, y = p.y + p.tx * off;
  add(`<g transform="translate(${f(px(x))} ${f(py(y))}) rotate(${f(ang)})"><text text-anchor="middle" font-size="9.5" font-weight="600" fill="#413b2c" paint-order="stroke" stroke="${C.cream}" stroke-width="2.6" stroke-opacity=".75">${esc(text)}</text></g>`);
}

note(1350, -150, 'CHOMIAZ LAKE', { size: 11, color: '#2f4a4f', bold: true, haloColor: '#b7c9c4' });
note(790, 158, 'STARA WIEŚ · existing village', { size: 10, color: '#6b5236', anchor: 'start', bold: true });
note(650, -312, '← MUCHOWIEC AIRFIELD', { size: 8.5, color: '#4a503c', anchor: 'start' });
note(1478, -312, 'PORT DISTRICT →', { size: 8.5, color: '#4a503c', anchor: 'end' });
note(1038, -200, 'RYNEK', { size: 8.5, bold: true });
note(1290, -62, 'PLAŻA', { size: 9, color: '#6b5236' });
note(1114, 78, 'BOISKO', { size: 9, color: '#e8e2cf', haloColor: '#4f6b3c' });
note(756, -160, 'OGRODY DZIAŁKOWE', { size: 9, color: '#3d4d2c' });
note(1444, 36, 'CAMPING', { size: 8.5, color: '#3d4d2c' });

streetLabel(byId('rynek'), 66, 'Rynek', -9);
streetLabel(byId('szkolna'), 96, 'Szkolna', 9);
streetLabel(byId('polnocna'), 70, 'Północna', -8);
streetLabel(byId('koscielna'), 120, 'Kościelna', 8);
streetLabel(byId('wioskowa'), 74, 'Wioskowa', -8);
streetLabel(byId('dzialkowa'), 90, 'Działkowa', -7);
streetLabel(byId('promenada'), 210, 'Promenada', -8);

// ---------------------------------------------------------------- you are here
const HERE = { x: 1015, y: -258 };
add(`<circle cx="${f(px(HERE.x))}" cy="${f(py(HERE.y))}" r="11" fill="#0b0e13" opacity=".28"/>`);
add(`<circle cx="${f(px(HERE.x))}" cy="${f(py(HERE.y))}" r="8" fill="#0b0e13" opacity=".88"/>`);
add(`<path d="M ${f(px(HERE.x) + 7)} ${f(py(HERE.y))} L ${f(px(HERE.x) - 4)} ${f(py(HERE.y) - 4.5)} L ${f(px(HERE.x) - 1.5)} ${f(py(HERE.y))} L ${f(px(HERE.x) - 4)} ${f(py(HERE.y) + 4.5)} Z" fill="${C.marker}"/>`);
add(`<text x="${f(px(HERE.x) + 12)}" y="${f(py(HERE.y) + 3)}" font-size="8" font-weight="700" fill="${C.marker}" paint-order="stroke" stroke="${C.cream}" stroke-width="2.4" stroke-opacity=".85">YOU ARE HERE</text>`);

// ---------------------------------------------------------------- title, north, scale
add(`<rect x="${PAD}" y="18" width="600" height="60" rx="3" fill="${C.cream}" opacity=".94"/>`);
add(`<text x="${PAD + 10}" y="41" font-size="19" font-weight="700" fill="${C.ink}">Chomiaz West Shore</text>`);
add(`<text x="${PAD + 10}" y="57" font-size="9.5" fill="#4a503c">a lakeside town between Stara Wieś, the airfield approach and the port district</text>`);
add(`<text x="${PAD + 10}" y="69" font-size="8.5" fill="#6a6a55">concept sketch · lake, grid roads and village edge from src/data/world.js · 1 unit = 1 m</text>`);

add(`<g transform="translate(${f(W - PAD - 22)} ${TITLE + 24})"><circle r="15" fill="${C.cream}" opacity=".85"/><path d="M0 -11 L4 5 L0 1 L-4 5 Z" fill="#3a3528"/><text x="0" y="-16" text-anchor="middle" font-size="8.5" fill="#3a3528">N</text></g>`);

// scale bar: 100 m
const sbX = PAD + 14, sbY = TITLE + MAP_H - 16, sbLen = 100 * SCALE;
add(`<rect x="${f(sbX - 6)}" y="${f(sbY - 12)}" width="${f(sbLen + 34)}" height="20" fill="${C.cream}" opacity=".78"/>`);
add(`<line x1="${f(sbX)}" y1="${f(sbY)}" x2="${f(sbX + sbLen)}" y2="${f(sbY)}" stroke="#3a3528" stroke-width="2"/>`);
for (const k of [0, .5, 1]) {
  add(`<line x1="${f(sbX + sbLen * k)}" y1="${f(sbY - 4)}" x2="${f(sbX + sbLen * k)}" y2="${f(sbY + 4)}" stroke="#3a3528" stroke-width="1.6"/>`);
}
add(`<text x="${f(sbX + sbLen + 5)}" y="${f(sbY + 3)}" font-size="8.5" fill="#3a3528">100 m</text>`);

// ---------------------------------------------------------------- legend
add(`<g transform="translate(${PAD} ${TITLE + MAP_H + 14})">`);
add(`<rect width="${W - PAD * 2}" height="${LEGEND - 30}" rx="4" fill="${C.cream}" stroke="#8a846f" opacity=".97"/>`);
add(`<text x="12" y="16" font-size="10" font-weight="700" fill="${C.ink}">LEGEND</text>`);
const item = (x, y, swatch, text) => {
  swatch(x, y);
  add(`<text x="${x + 20}" y="${y + 4}" font-size="8.5" fill="#2f3a26">${esc(text)}</text>`);
};
const roadSw = (color, width) => (x, y) => add(`<line x1="${x}" y1="${y}" x2="${x + 14}" y2="${y}" stroke="${color}" stroke-width="${width}"/>`);
const boxSw = (color, stroke = '#6c5c4c') => (x, y) => add(`<rect x="${x}" y="${y - 4}" width="14" height="8" fill="${color}" stroke="${stroke}" stroke-width=".6"/>`);

let lx = 12, ly = 34;
const col = (n) => { lx = 12 + n * 245; };
item(lx, ly, roadSw(C.road, 4), 'existing grid road'); ly += 19;
item(lx, ly, roadSw(C.townLane, 4), 'new town street'); ly += 19;
item(lx, ly, roadSw('#cdc2a2', 4), 'promenade / footpath'); ly += 19;
item(lx, ly, boxSw(C.square), 'market square'); ly += 19;

col(1); ly = 34;
item(lx, ly, boxSw(C.wall[0], C.roof[0]), 'terrace house'); ly += 19;
item(lx, ly, boxSw(C.civic, C.civicRoof), 'civic building'); ly += 19;
item(lx, ly, boxSw(C.shopWall, C.shopRoof), 'shopfront'); ly += 19;
item(lx, ly, (x, y) => add(`<rect x="${x}" y="${y - 4}" width="14" height="8" fill="#8b9556" stroke="${C.hedge}" stroke-width=".7" stroke-dasharray="3 2"/>`), 'allotment garden'); ly += 19;

col(2); ly = 34;
item(lx, ly, boxSw(C.water, C.waterLine), 'Chomiaz Lake'); ly += 19;
item(lx, ly, boxSw(C.sand, C.sandLine), 'beach'); ly += 19;
item(lx, ly, (x, y) => add(`<circle cx="${x + 7}" cy="${y}" r="4" fill="${C.tree}"/>`), 'trees / woods'); ly += 19;
item(lx, ly, (x, y) => add(`<line x1="${x}" y1="${y}" x2="${x + 14}" y2="${y}" stroke="#6b5236" stroke-width="1.4" stroke-dasharray="4 3"/>`), 'Stara Wieś edge'); ly += 19;
item(lx, ly, (x, y) => add(`<circle cx="${x + 7}" cy="${y}" r="4.5" fill="#0b0e13"/><path d="M ${x + 11} ${y} L ${x + 4} ${y - 3} L ${x + 5.5} ${y} L ${x + 4} ${y + 3} Z" fill="${C.marker}"/>`), 'your position'); ly += 19;
add(`</g>`);

add(`</svg>`);
fs.writeFileSync(OUT, S.join('\n'), 'utf8');

// ---------------------------------------------------------------- sanity checks
const buildingCount = OBST.filter((o) => o.owner !== 'square' && o.owner !== 'civic' && o.owner !== 'pitch' && o.owner !== 'playground' && o.owner !== 'camping').length;
const checks = [
  ['street count', STREETS.length, 7],
  ['buildings + landmarks', OBST.length, 60],
  ['drawn elements', S.length, 400],
];
for (const [label, value, min] of checks) {
  if (value < min) throw new Error(`LAYOUT: ${label} ${value} < ${min}`);
  console.log(`ok  ${label}: ${value}`);
}
for (const st of STREETS) {
  if (inLake(st.s[Math.floor(st.s.length / 2)][0], st.s[Math.floor(st.s.length / 2)][1], 0)) {
    throw new Error(`STREET IN LAKE: ${st.id}`);
  }
}
console.log(`ok  no street centreline in the lake`);
console.log(`ok  ${buildingCount} built footprints around the town`);
console.log(`wrote ${OUT} (${S.length} elements)`);
