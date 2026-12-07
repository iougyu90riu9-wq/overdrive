// Generates docs/north-town.svg - a to-scale concept sketch of a new town on
// the northern plain of the map, north of the road grid, between Muchowiec
// airfield (west) and the port district (east). The existing grid roads are
// read from the real world data, so the town grows off the two grid arms that
// end at y = -450. The player marker is the position shown on the atlas.
// No dependencies.
// Run: node docs/north-town-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROADS } from '../src/data/world.js';

const OUT = path.resolve('docs/north-town.svg');
const VIEW = { x: 560, y: -1150, w: 1040, h: 900 };
// --scale=<n> renders a larger, inspection-friendly copy; the sketch itself is 0.68.
const SCALE = Number(process.argv.find((a) => a.startsWith('--scale='))?.split('=')[1] ?? 0.68);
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
function polyLen(pts) {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return total;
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
// The town hangs off the two grid arms that stop at y = -450, so its southern
// streets line up with the existing roads: Szkolna continues x = 900 and
// Koscielna continues x = 1200.
const STREETS = [
  { id: 'glowna', name: 'Główna', w: 9,
    pts: [[1020, -300], [1014, -430], [1006, -560], [1000, -700], [1006, -840], [1014, -960], [1020, -1080]] },
  { id: 'rynkowa', name: 'Rynkowa', w: 8,
    pts: [[650, -690], [790, -700], [940, -708], [1090, -706], [1230, -696], [1370, -682], [1500, -668]] },
  { id: 'dolna', name: 'Dolna', w: 7.5,
    pts: [[620, -485], [770, -492], [910, -498], [1050, -494], [1190, -485], [1330, -474], [1500, -450]] },
  { id: 'gorna', name: 'Górna', w: 6.5,
    pts: [[680, -945], [820, -952], [960, -958], [1100, -952], [1240, -942], [1380, -928], [1490, -916]] },
  { id: 'szkolna', name: 'Szkolna', w: 7,
    pts: [[900, -450], [898, -560], [896, -700], [898, -800], [900, -900], [902, -955]] },
  { id: 'koscielna', name: 'Kościelna', w: 7,
    pts: [[1200, -450], [1198, -560], [1196, -700], [1200, -800], [1202, -900], [1204, -952]] },
  { id: 'ogrodowa', name: 'Ogrodowa', w: 6.5,
    pts: [[1364, -466], [1362, -560], [1364, -680], [1366, -800], [1368, -928]] },
  { id: 'lipowa', name: 'Lipowa', w: 6.5,
    pts: [[620, -598], [780, -594], [940, -588], [1100, -590], [1260, -584], [1420, -574], [1540, -564]] },
  { id: 'klonowa', name: 'Klonowa', w: 6,
    pts: [[900, -826], [1060, -830], [1220, -824], [1380, -812], [1500, -802]] },
  { id: 'sadowa', name: 'Sadowa', w: 5.5,
    pts: [[780, -494], [778, -560], [776, -630], [778, -700]] },
  { id: 'polna', name: 'Polna', w: 5.5,
    pts: [[654, -492], [652, -600], [650, -700], [652, -800], [654, -900], [656, -945]] },
  { id: 'lotnicza', name: 'Lotnicza', w: 6,
    pts: [[700, -948], [680, -990], [640, -1040], [600, -1080], [575, -1110]] },
].map((st) => {
  const s = smooth(st.pts);
  return { ...st, s, len: polyLen(s) };
});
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
const POND = { cx: 770, cy: -830, rx: 40, ry: 24 };
const inPond = (x, y, pad = 0) => {
  const dx = (x - POND.cx) / (POND.rx + pad), dy = (y - POND.cy) / (POND.ry + pad);
  return dx * dx + dy * dy < 1;
};
const OBST = []; // { x, y, r, owner } in world metres
// Larger hand-drawn areas (park, allotments, cemetery, camping) are rectangles,
// not circles: reserve them so house rows skip the whole zone.
const ZONES = [];
const zone = (x1, y1, x2, y2, owner) => ZONES.push({ x1, y1, x2, y2, owner });
let uid = 0;
function reserve(x, y, r, owner) { OBST.push({ x, y, r, owner }); }
function blocked(x, y, r, owner) {
  if (inPond(x, y, r * 0.6 + 1.5)) return true;
  for (const z of ZONES) {
    if (z.owner === owner) continue;
    if (x > z.x1 - r && x < z.x2 + r && y > z.y1 - r && y < z.y2 + r) return true;
  }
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
add(`<rect x="${PAD}" y="${TITLE}" width="${f(MAP_W)}" height="${f(MAP_H)}" fill="none" stroke="#8a846f" stroke-width="1"/>`);

// ---------------------------------------------------------------- countryside
function field(x, y, w, h, id) {
  add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(w * SCALE)}" height="${f(h * SCALE)}" fill="url(#${id})"/>`);
}
function woodPatch(x, y, rx, ry) {
  add(`<ellipse cx="${f(px(x))}" cy="${f(py(y))}" rx="${f(rx * SCALE)}" ry="${f(ry * SCALE)}" fill="url(#wood)"/>`);
}
field(580, -1140, 200, 80, 'cropV');
field(880, -1150, 300, 45, 'cropH');
field(1400, -1140, 180, 140, 'cropH');
field(570, -880, 72, 320, 'cropV');
field(570, -700, 55, 200, 'cropH');
field(1210, -1150, 150, 60, 'cropV');
woodPatch(1280, -1080, 80, 50);
woodPatch(600, -960, 50, 70);
woodPatch(1560, -820, 46, 80);
field(590, -1010, 100, 70, 'orchard');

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

// Proposed roundabout where Główna meets the existing y = -300 road.
add(`<circle cx="${f(px(1020))}" cy="${f(py(-300))}" r="${f(16 * SCALE)}" fill="none" stroke="${C.shoulder}" stroke-width="${f(13 * SCALE)}"/>`);
add(`<circle cx="${f(px(1020))}" cy="${f(py(-300))}" r="${f(16 * SCALE)}" fill="none" stroke="${C.road}" stroke-width="${f(9 * SCALE)}"/>`);
add(`<circle cx="${f(px(1020))}" cy="${f(py(-300))}" r="${f(10 * SCALE)}" fill="${C.grass}"/>`);
add(`<circle cx="${f(px(1020))}" cy="${f(py(-300))}" r="${f(5 * SCALE)}" fill="${C.hedge}"/>`);

// ---------------------------------------------------------------- town ground
for (const st of STREETS) {
  add(`<path d="${dOf(st.s)}" fill="none" stroke="${C.walk}" stroke-width="${f((st.w + 4) * SCALE)}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
for (const st of STREETS) {
  add(`<path d="${dOf(st.s)}" fill="none" stroke="${C.townLane}" stroke-width="${f(st.w * SCALE)}" stroke-linecap="round" stroke-linejoin="round"/>`);
}

// Market square (Rynek) east of the main street, on the north side of Rynkowa.
const SQ = { x: 1015, y: -760, w: 70, h: 48 };
add(`<rect x="${f(px(SQ.x))}" y="${f(py(SQ.y))}" width="${f(SQ.w * SCALE)}" height="${f(SQ.h * SCALE)}" fill="url(#cobble)" stroke="${C.squareLine}" stroke-width="1"/>`);
add(`<circle cx="${f(px(1050))}" cy="${f(py(-736))}" r="${f(5 * SCALE)}" fill="#9a9a8e" stroke="#6d6a5e" stroke-width="1"/>`);
add(`<circle cx="${f(px(1050))}" cy="${f(py(-736))}" r="${f(2 * SCALE)}" fill="${C.water}"/>`);
reserve(1050, -736, 42, 'square');
for (let i = 0; i < 4; i++) {
  const x = 1022 + i * 15, y = -716;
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
  const { from = 0, to = st.len, side = 1, wMin = 10, wMax = 13, dMin = 9, dMax = 12,
    gap = 1, setback = 4, shop = false } = o;
  let s = from;
  while (s < to) {
    const w = wMin + rnd() * (wMax - wMin);
    if (s + w > to) break;
    const p = along(st.s, s + w / 2);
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
civic(1050, -772, 40, 22, 0, 'ratusz');
civic(1160, -734, 16, 28, 0, 'kościół', { wall: '#e2d6bd', roof: '#6b4a3a' });
civic(1245, -545, 60, 30, 0, 'szkoła');
civic(1308, -556, 32, 20, 0, 'hala sportowa', { wall: '#d8ccb2', roof: '#5d5148' });
civic(1280, -899, 10, 8, 0, 'kaplica', { wall: '#e2d6bd', roof: '#6b4a3a' });
civic(940, -1078, 20, 12, 8, 'zagroda');
civic(1160, -762, 14, 10, 0, 'plebania');
// Hand-drawn areas reserved before the rows.
zone(662, -940, 892, -715, 'park');
zone(1218, -860, 1342, -772, 'allotments');
zone(1220, -930, 1340, -868, 'cemetery');
zone(720, -1022, 842, -964, 'camping');

// ---- apartment blocks in the core (three-storey, flat-ish blocks)
for (const [bx, by] of [[952, -648], [1052, -652], [1052, -545], [952, -545]]) {
  reserve(bx, by, 17, 'block');
  drawBuilding(bx, by, 30, 12, 0, { wall: '#d2c3a8', roof: '#7a6f62' });
  add(`<line x1="${f(px(bx - 10))}" y1="${f(py(by))}" x2="${f(px(bx + 10))}" y2="${f(py(by))}" stroke="#5d5148" stroke-width="1" opacity=".7"/>`);
}
// playground by the school
add(`<rect x="${f(px(1282))}" y="${f(py(-524))}" width="${f(26 * SCALE)}" height="${f(20 * SCALE)}" fill="${C.sand}" stroke="${C.hedge}" stroke-width=".8" stroke-dasharray="4 3"/>`);
add(`<circle cx="${f(px(1288))}" cy="${f(py(-514))}" r="${f(2.4 * SCALE)}" fill="#b2543c"/>`);
add(`<circle cx="${f(px(1297))}" cy="${f(py(-514))}" r="${f(1.8 * SCALE)}" fill="#5d7a8a"/>`);
reserve(1295, -514, 15, 'playground');

// ---- terraces and houses
rowAlong(byId('rynkowa'), { side: 1, gap: .7, shop: true });
rowAlong(byId('rynkowa'), { side: -1, gap: .9 });
rowAlong(byId('glowna'), { from: 140, to: 660, side: 1, gap: .8 });
rowAlong(byId('glowna'), { from: 140, to: 660, side: -1, gap: .8 });
rowAlong(byId('dolna'), { from: 24, to: byId('dolna').len - 24, side: 1, gap: 1.4, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('dolna'), { from: 24, to: byId('dolna').len - 24, side: -1, gap: .9 });
rowAlong(byId('gorna'), { from: 20, to: byId('gorna').len - 20, side: 1, gap: 2, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('gorna'), { from: 20, to: byId('gorna').len - 20, side: -1, gap: 2, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('szkolna'), { from: 60, to: byId('szkolna').len - 20, side: 1, gap: 1.2 });
rowAlong(byId('szkolna'), { from: 60, to: byId('szkolna').len - 20, side: -1, gap: 1.6, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('koscielna'), { from: 60, to: byId('koscielna').len - 20, side: 1, gap: 1.6, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('koscielna'), { from: 60, to: byId('koscielna').len - 20, side: -1, gap: 1.2 });
rowAlong(byId('ogrodowa'), { from: 40, to: byId('ogrodowa').len - 20, side: 1, gap: 2, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('ogrodowa'), { from: 40, to: byId('ogrodowa').len - 20, side: -1, gap: 1.6, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('polna'), { from: 30, to: byId('polna').len - 20, side: -1, gap: 2, wMin: 9, wMax: 11, dMin: 8, dMax: 10 });
rowAlong(byId('lipowa'), { from: 20, to: byId('lipowa').len - 20, side: 1, gap: 1.2 });
rowAlong(byId('lipowa'), { from: 20, to: byId('lipowa').len - 20, side: -1, gap: 1.2 });
rowAlong(byId('klonowa'), { from: 20, to: byId('klonowa').len - 20, side: 1, gap: 1.6, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('klonowa'), { from: 20, to: byId('klonowa').len - 20, side: -1, gap: 1.6, wMin: 9, wMax: 12, dMin: 8, dMax: 10 });
rowAlong(byId('sadowa'), { from: 14, to: byId('sadowa').len - 14, side: 1, gap: 1 });
rowAlong(byId('sadowa'), { from: 14, to: byId('sadowa').len - 14, side: -1, gap: 1 });

// A few cottages on the southern approach, along the existing grid strip.
for (let i = 0; i < 10; i++) {
  const x = 640 + rnd() * 840, y = -420 + rnd() * 90;
  if (Math.abs(x - 900) < 14 || Math.abs(x - 1200) < 14 || Math.abs(x - 1500) < 14) continue;
  cottage(x, y, rnd() * 360, { w: 9 + rnd() * 3, h: 7 + rnd() * 3 });
}

// ---------------------------------------------------------------- park
add(`<rect x="${f(px(662))}" y="${f(py(-940))}" width="${f(230 * SCALE)}" height="${f(225 * SCALE)}" fill="#6f8449" opacity=".7"/>`);
add(`<path d="M ${PP([672, -728])} L ${PP([712, -758])} L ${PP([746, -802])} L ${PP([760, -860])} L ${PP([746, -906])} L ${PP([700, -928])}" fill="none" stroke="#cdc2a2" stroke-width="${f(3 * SCALE)}" stroke-linecap="round"/>`);
add(`<path d="M ${PP([676, -906])} L ${PP([728, -884])} L ${PP([792, -848])} L ${PP([842, -806])} L ${PP([878, -752])}" fill="none" stroke="#cdc2a2" stroke-width="${f(3 * SCALE)}" stroke-linecap="round"/>`);
add(`<path d="M ${PP([728, -884])} L ${PP([740, -836])}" fill="none" stroke="#cdc2a2" stroke-width="${f(3 * SCALE)}" stroke-linecap="round"/>`);
add(`<ellipse cx="${f(px(POND.cx))}" cy="${f(py(POND.cy))}" rx="${f((POND.rx + 6) * SCALE)}" ry="${f((POND.ry + 6) * SCALE)}" fill="${C.reed}" opacity=".85"/>`);
add(`<ellipse cx="${f(px(POND.cx))}" cy="${f(py(POND.cy))}" rx="${f(POND.rx * SCALE)}" ry="${f(POND.ry * SCALE)}" fill="${C.water}"/>`);
add(`<ellipse cx="${f(px(POND.cx))}" cy="${f(py(POND.cy))}" rx="${f(POND.rx * 0.6 * SCALE)}" ry="${f(POND.ry * 0.6 * SCALE)}" fill="${C.waterDeep}" opacity=".5"/>`);
reserve(POND.cx, POND.cy, 44, 'pond');
add(`<circle cx="${f(px(848))}" cy="${f(py(-756))}" r="${f(5 * SCALE)}" fill="#b9a7c9" stroke="#6c5c4c" stroke-width=".6"/>`); // gazebo
add(`<circle cx="${f(px(700))}" cy="${f(py(-918))}" r="${f(4 * SCALE)}" fill="#c9a15a" stroke="#6c5c4c" stroke-width=".6"/>`); // kiosk

// ---------------------------------------------------------------- allotments
add(`<rect x="${f(px(1218))}" y="${f(py(-860))}" width="${f(124 * SCALE)}" height="${f(88 * SCALE)}" fill="#7f8a52" opacity=".55"/>`);
for (let col = 0; col < 5; col++) {
  for (const band of [0, 1]) {
    const x = 1220 + col * 24.6, y = band ? -812 : -858;
    add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(22 * SCALE)}" height="${f(40 * SCALE)}" fill="${band ? '#8b9556' : '#93995a'}" stroke="${C.hedge}" stroke-width=".8" stroke-dasharray="4 3" opacity=".95"/>`);
    for (let k = 1; k < 4; k++) {
      add(`<line x1="${f(px(x + 2))}" y1="${f(py(y + k * 9))}" x2="${f(px(x + 20))}" y2="${f(py(y + k * 9))}" stroke="#6f7a42" stroke-width="1.4" opacity=".8"/>`);
    }
    const sy = band ? y + 3 : y + 33;
    add(`<rect x="${f(px(x + 16))}" y="${f(py(sy))}" width="${f(4 * SCALE)}" height="${f(3.4 * SCALE)}" fill="#a8917a" stroke="#6c5c4c" stroke-width=".6"/>`);
    add(`<circle cx="${f(px(x + 4))}" cy="${f(py(y + 5))}" r="${f(1.4 * SCALE)}" fill="${C.tree}"/>`);
  }
}

// ---------------------------------------------------------------- cemetery
add(`<rect x="${f(px(1220))}" y="${f(py(-930))}" width="${f(120 * SCALE)}" height="${f(62 * SCALE)}" fill="#7d8b55" stroke="${C.hedge}" stroke-width="1" stroke-dasharray="5 3"/>`);
for (let r = 0; r < 5; r++) {
  for (let c = 0; c < 8; c++) {
    if (r === 2 && c > 2 && c < 6) continue; // chapel clearing
    add(`<rect x="${f(px(1226 + c * 14))}" y="${f(py(-924 + r * 11))}" width="${f(2 * SCALE)}" height="${f(4 * SCALE)}" fill="#a09a86" opacity=".9"/>`);
  }
}
for (const [x, y] of [[1226, -926], [1334, -926], [1226, -874], [1334, -874]]) {
  add(`<circle cx="${f(px(x))}" cy="${f(py(y))}" r="${f(2.6 * SCALE)}" fill="${C.pine}"/>`);
}

// ---------------------------------------------------------------- sports ground
add(`<rect x="${f(px(1215))}" y="${f(py(-654))}" width="${f(126 * SCALE)}" height="${f(86 * SCALE)}" fill="#6d8a4c" stroke="#4f6b3c" stroke-width="1"/>`);
add(`<rect x="${f(px(1222))}" y="${f(py(-648))}" width="${f(110 * SCALE)}" height="${f(68 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width="1.1" opacity=".9"/>`);
add(`<line x1="${f(px(1277))}" y1="${f(py(-648))}" x2="${f(px(1277))}" y2="${f(py(-580))}" stroke="#e8e2cf" stroke-width="1" opacity=".8"/>`);
add(`<circle cx="${f(px(1277))}" cy="${f(py(-614))}" r="${f(8 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width="1" opacity=".8"/>`);
add(`<rect x="${f(px(1222))}" y="${f(py(-632))}" width="${f(10 * SCALE)}" height="${f(36 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width=".8" opacity=".8"/>`);
add(`<rect x="${f(px(1322))}" y="${f(py(-632))}" width="${f(10 * SCALE)}" height="${f(36 * SCALE)}" fill="none" stroke="#e8e2cf" stroke-width=".8" opacity=".8"/>`);
reserve(1277, -612, 70, 'pitch');

// School yard
add(`<rect x="${f(px(1210))}" y="${f(py(-568))}" width="${f(96 * SCALE)}" height="${f(46 * SCALE)}" fill="none" stroke="${C.hedge}" stroke-width="1" stroke-dasharray="4 3"/>`);
add(`<rect x="${f(px(1280))}" y="${f(py(-558))}" width="${f(20 * SCALE)}" height="${f(16 * SCALE)}" fill="${C.sand}" stroke="${C.hedge}" stroke-width=".8"/>`);
add(`<circle cx="${f(px(1287))}" cy="${f(py(-550))}" r="${f(2.6 * SCALE)}" fill="#b2543c"/>`);
add(`<circle cx="${f(px(1294))}" cy="${f(py(-550))}" r="${f(2 * SCALE)}" fill="#5d7a8a"/>`);

// ---------------------------------------------------------------- trade yard
add(`<rect x="${f(px(1385))}" y="${f(py(-640))}" width="${f(165 * SCALE)}" height="${f(120 * SCALE)}" fill="#9a9a8e" opacity=".5"/>`);
add(`<rect x="${f(px(1385))}" y="${f(py(-640))}" width="${f(165 * SCALE)}" height="${f(120 * SCALE)}" fill="none" stroke="#6d6a5e" stroke-width="1" stroke-dasharray="6 4"/>`);
reserve(1467, -580, 92, 'trade');
drawBuilding(1428, -610, 64, 26, 0, { wall: '#c07a5f', roof: '#a4593f' });
drawBuilding(1428, -566, 36, 18, 0, { wall: '#b9b5aa', roof: '#8b8578' });
drawBuilding(1498, -600, 30, 20, 0, { wall: '#b9b5aa', roof: '#8b8578' });
add(`<text x="${f(px(1467))}" y="${f(py(-640) + 20)}" text-anchor="middle" font-size="8" fill="#3a3528" paint-order="stroke" stroke="${C.cream}" stroke-width="2.4" stroke-opacity=".8">SKŁADY</text>`);

// ---------------------------------------------------------------- petrol station
add(`<rect x="${f(px(1212))}" y="${f(py(-348))}" width="${f(40 * SCALE)}" height="${f(28 * SCALE)}" fill="#b3a78a" opacity=".8"/>`);
add(`<rect x="${f(px(1218))}" y="${f(py(-344))}" width="${f(28 * SCALE)}" height="${f(14 * SCALE)}" fill="#d8ccb2" stroke="#6c5c4c" stroke-width=".8"/>`);
add(`<rect x="${f(px(1228))}" y="${f(py(-342))}" width="${f(4 * SCALE)}" height="${f(8 * SCALE)}" fill="#b2543c"/>`);
add(`<rect x="${f(px(1238))}" y="${f(py(-342))}" width="${f(4 * SCALE)}" height="${f(8 * SCALE)}" fill="#b2543c"/>`);
add(`<rect x="${f(px(1216))}" y="${f(py(-324))}" width="${f(14 * SCALE)}" height="${f(8 * SCALE)}" fill="#e0d2b4" stroke="#6c5c4c" stroke-width=".7"/>`);
add(`<line x1="${f(px(1218))}" y1="${f(py(-304))}" x2="${f(px(1218))}" y2="${f(py(-348))}" stroke="#c1b48f" stroke-width="2.4"/>`);
reserve(1232, -336, 32, 'station');

// ---------------------------------------------------------------- water tower
add(`<circle cx="${f(px(1040))}" cy="${f(py(-1096))}" r="${f(7 * SCALE)}" fill="#9a9276" stroke="#5f5a4c" stroke-width="1"/>`);
add(`<path d="M ${f(px(1035))} ${f(py(-1090))} L ${f(px(1037))} ${f(py(-1082))} M ${f(px(1045))} ${f(py(-1090))} L ${f(px(1043))} ${f(py(-1082))}" stroke="#5f5a4c" stroke-width="1.4"/>`);
reserve(1040, -1096, 10, 'tower');

// ---------------------------------------------------------------- camping
add(`<path d="M ${PP([840, -945])} L ${PP([840, -964])}" fill="none" stroke="#b3a78a" stroke-width="${f(4.5 * SCALE)}"/>`);
add(`<path d="M ${PP([840, -964])} L ${PP([842, -990])} L ${PP([830, -1012])} L ${PP([802, -1022])} L ${PP([764, -1020])} L ${PP([736, -1006])} L ${PP([730, -978])} Z" fill="none" stroke="#b3a78a" stroke-width="${f(4.5 * SCALE)}" stroke-linejoin="round"/>`);
for (const [x, y] of [[744, -1004], [774, -1010], [804, -1004], [744, -984], [774, -988], [804, -986]]) {
  add(`<rect x="${f(px(x))}" y="${f(py(y))}" width="${f(7 * SCALE)}" height="${f(3.2 * SCALE)}" rx="1" fill="${['#e8e2cf', '#c9b795', '#d8ccb2'][Math.round(x) % 3]}" stroke="#6c5c4c" stroke-width=".6"/>`);
}
add(`<rect x="${f(px(812))}" y="${f(py(-974))}" width="${f(9 * SCALE)}" height="${f(5 * SCALE)}" fill="#cbb99b" stroke="#6c5c4c" stroke-width=".7"/>`);
reserve(782, -996, 66, 'camping');

// ---------------------------------------------------------------- trees / hedges
function tree(x, y, r = 3, tone = C.tree) {
  add(`<circle cx="${f(px(x))}" cy="${f(py(y))}" r="${f(r * SCALE)}" fill="${tone}" opacity=".92"/>`);
  add(`<circle cx="${f(px(x) + 1.5)}" cy="${f(py(y) - 1.5)}" r="${f(r * 0.5 * SCALE)}" fill="${C.treeLight}" opacity=".8"/>`);
}
// park planting
for (let i = 0; i < 34; i++) {
  const x = 668 + rnd() * 218, y = -934 + rnd() * 210;
  if (inPond(x, y, 8)) continue;
  if (Math.hypot(x - 848, y + 756) < 12 || Math.hypot(x - 700, y + 918) < 10) continue;
  tree(x, y, 2 + rnd() * 1.8, rnd() > .5 ? C.tree : (rnd() > .4 ? C.pine : C.treeLight));
}
// square trees
for (const [x, y] of [[1020, -754], [1080, -754], [1020, -720], [1080, -720]]) tree(x, y, 2.6);
// street allée along Główna
for (let y = -480; y > -1060; y -= 70) {
  const p = along(byId('glowna').s, -y - 300);
  if (!p) continue;
  tree(p.x + p.ty * 7, p.y - p.tx * 7, 2.2 + rnd() * .8, rnd() > .5 ? C.tree : C.pine);
}
// scattered countryside trees
for (let i = 0; i < 60; i++) {
  const x = 570 + rnd() * 1020, y = -1140 + rnd() * 870;
  if (inPond(x, y, 10)) continue;
  if (STREETS.some((st) => distToLine(st, x, y) < st.w / 2 + 4)) continue;
  if (OBST.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + 3)) continue;
  if (GRID_BANDS.some((b) => x > b.x1 - 4 && x < b.x2 + 4 && y > b.y1 - 4 && y < b.y2 + 4)) continue;
  tree(x, y, 1.8 + rnd() * 1.6, rnd() > .55 ? C.tree : (rnd() > .5 ? C.pine : C.treeLight));
}
// wood canopies
for (const [wx, wy, wrx, wry, n] of [[1280, -1080, 76, 46, 26], [600, -960, 46, 66, 16], [1560, -820, 42, 76, 16]]) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, k = Math.sqrt(rnd());
    tree(wx + Math.cos(a) * wrx * k, wy + Math.sin(a) * wry * k, 2 + rnd() * 1.8, rnd() > .5 ? C.pine : C.tree);
  }
}
// orchard rows
for (let ix = 0; ix < 5; ix++) for (let iy = 0; iy < 4; iy++) {
  tree(596 + ix * 18, -1002 + iy * 16, 1.7, iy % 2 ? C.tree : C.treeLight);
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

note(640, -312, '← MUCHOWIEC AIRFIELD', { size: 8.5, color: '#4a503c', anchor: 'start' });
note(1570, -312, 'PORT DISTRICT →', { size: 8.5, color: '#4a503c', anchor: 'end' });
note(1050, -726, 'RYNEK', { size: 8.5, bold: true });
note(770, -748, 'PARK MIEJSKI', { size: 9, color: '#3d4d2c' });
note(1280, -762, 'OGRODY DZIAŁKOWE', { size: 8, color: '#3d4d2c' });
note(1280, -936, 'CMENTARZ', { size: 8, color: '#4a503c' });
note(1277, -614, 'BOISKO', { size: 8.5, color: '#e8e2cf', haloColor: '#4f6b3c' });
note(1246, -528, 'SZKOŁA', { size: 8, color: '#4a503c' });

streetLabel(byId('glowna'), 300, 'Główna', -9);
streetLabel(byId('rynkowa'), 120, 'Rynkowa', -9);
streetLabel(byId('dolna'), 300, 'Dolna', 9);
streetLabel(byId('gorna'), 200, 'Górna', -8);
streetLabel(byId('szkolna'), 170, 'Szkolna', 8);
streetLabel(byId('koscielna'), 210, 'Kościelna', 8);
streetLabel(byId('ogrodowa'), 230, 'Ogrodowa', 8);
streetLabel(byId('polna'), 150, 'Polna', -7);
streetLabel(byId('lotnicza'), 70, 'Lotnicza', -7);

// ---------------------------------------------------------------- you are here
const HERE = { x: 1015, y: -258 };
add(`<circle cx="${f(px(HERE.x))}" cy="${f(py(HERE.y))}" r="11" fill="#0b0e13" opacity=".28"/>`);
add(`<circle cx="${f(px(HERE.x))}" cy="${f(py(HERE.y))}" r="8" fill="#0b0e13" opacity=".88"/>`);
add(`<path d="M ${f(px(HERE.x) + 7)} ${f(py(HERE.y))} L ${f(px(HERE.x) - 4)} ${f(py(HERE.y) - 4.5)} L ${f(px(HERE.x) - 1.5)} ${f(py(HERE.y))} L ${f(px(HERE.x) - 4)} ${f(py(HERE.y) + 4.5)} Z" fill="${C.marker}"/>`);
add(`<text x="${f(px(HERE.x) + 12)}" y="${f(py(HERE.y) - 6)}" font-size="8" font-weight="700" fill="${C.marker}" paint-order="stroke" stroke="${C.cream}" stroke-width="2.4" stroke-opacity=".85">YOU ARE HERE</text>`);

// ---------------------------------------------------------------- title, north, scale
add(`<rect x="${PAD}" y="18" width="620" height="60" rx="3" fill="${C.cream}" opacity=".94"/>`);
add(`<text x="${PAD + 10}" y="41" font-size="19" font-weight="700" fill="${C.ink}">Chomiaz North Town</text>`);
add(`<text x="${PAD + 10}" y="57" font-size="9.5" fill="#4a503c">a new town on the northern plain, between Muchowiec airfield and the port district</text>`);
add(`<text x="${PAD + 10}" y="69" font-size="8.5" fill="#6a6a55">concept sketch · working name · existing grid roads from src/data/world.js · 1 unit = 1 m</text>`);

add(`<g transform="translate(${f(W - PAD - 22)} ${TITLE + 24})"><circle r="15" fill="${C.cream}" opacity=".85"/><path d="M0 -11 L4 5 L0 1 L-4 5 Z" fill="#3a3528"/><text x="0" y="-16" text-anchor="middle" font-size="8.5" fill="#3a3528">N</text></g>`);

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
const col = (n) => { lx = 12 + n * 240; };
item(lx, ly, roadSw(C.road, 4), 'existing grid road'); ly += 19;
item(lx, ly, roadSw(C.townLane, 4), 'new town street'); ly += 19;
item(lx, ly, boxSw(C.square), 'market square'); ly += 19;
item(lx, ly, boxSw('#6f8449', '#4f6b3c'), 'town park / pond'); ly += 19;
item(lx, ly, (x, y) => add(`<rect x="${x}" y="${y - 4}" width="14" height="8" rx="1" fill="#e8e2cf" stroke="#6c5c4c" stroke-width=".6"/>`), 'camping / caravans'); ly += 19;

col(1); ly = 34;
item(lx, ly, boxSw(C.wall[0], C.roof[0]), 'terrace house'); ly += 19;
item(lx, ly, boxSw(C.civic, C.civicRoof), 'civic building'); ly += 19;
item(lx, ly, boxSw(C.shopWall, C.shopRoof), 'shopfront'); ly += 19;
item(lx, ly, (x, y) => add(`<rect x="${x}" y="${y - 4}" width="14" height="8" fill="#8b9556" stroke="${C.hedge}" stroke-width=".7" stroke-dasharray="3 2"/>`), 'allotment garden'); ly += 19;

col(2); ly = 34;
item(lx, ly, (x, y) => add(`<circle cx="${x + 7}" cy="${y}" r="4" fill="${C.tree}"/>`), 'trees / woods'); ly += 19;
item(lx, ly, (x, y) => add(`<rect x="${x}" y="${y - 4}" width="14" height="8" fill="${C.water}" stroke="${C.waterLine}" stroke-width=".6"/>`), 'pond'); ly += 19;
item(lx, ly, (x, y) => add(`<rect x="${x}" y="${y - 4}" width="14" height="8" fill="#9a9a8e" stroke="#6d6a5e" stroke-width=".6"/>`), 'works / stores'); ly += 19;
item(lx, ly, (x, y) => add(`<circle cx="${x + 7}" cy="${y}" r="4.5" fill="#0b0e13"/><path d="M ${x + 11} ${y} L ${x + 4} ${y - 3} L ${x + 5.5} ${y} L ${x + 4} ${y + 3} Z" fill="${C.marker}"/>`), 'your position'); ly += 19;
add(`</g>`);

add(`</svg>`);
fs.writeFileSync(OUT, S.join('\n'), 'utf8');

// ---------------------------------------------------------------- sanity checks
const landmarks = OBST.filter((o) => ['square', 'civic', 'pitch', 'trade', 'station', 'tower'].includes(o.owner)).length;
const checks = [
  ['street count', STREETS.length, 9],
  ['buildings + landmarks', OBST.length, 110],
  ['drawn elements', S.length, 500],
  ['landmarks', landmarks, 8],
];
for (const [label, value, min] of checks) {
  if (value < min) throw new Error(`LAYOUT: ${label} ${value} < ${min}`);
  console.log(`ok  ${label}: ${value}`);
}
for (const st of STREETS) {
  const mid = st.s[Math.floor(st.s.length / 2)];
  if (inPond(mid[0], mid[1], 0)) throw new Error(`STREET IN POND: ${st.id}`);
}
console.log('ok  no street centreline in the pond');
console.log(`wrote ${OUT} (${S.length} elements)`);
