// Generates docs/harbour-town.svg - a to-scale concept sketch of a harbour
// town on Chomiaz Lake, inspired by the aerials of Jastarnia and Hel:
// marina piers, a fishing quay and smokehouse, beach and camping on the quiet
// shore, dense low-rise blocks with pensions and a civic strip, a lighthouse
// mole and pine woods behind. Coordinates are game metres; the lake and the
// existing grid roads are read from the real world data, so the sketch sits
// exactly where it would be built. No dependencies.
// Run: node docs/harbour-town-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { LAKE, ROADS } from '../src/data/world.js';

const OUT = path.resolve('docs/harbour-town.svg');
const VIEW = { x: 1110, y: -430, w: 560, h: 620 };
const SCALE = 1.85;
const PAD = 40, TITLE = 104, LEGEND = 156;
const MAP_W = VIEW.w * SCALE, MAP_H = VIEW.h * SCALE;
const W = Math.round(MAP_W + PAD * 2), H = Math.round(TITLE + MAP_H + LEGEND);

const S = [];
const add = (s) => S.push(s);
const f = (n) => Number(n).toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------------------------------------------------------------- palette
const C = {
  grass: '#89955c', grassDark: '#76834f',
  sand: '#dcccA4', sandLine: '#c4b48c',
  water: '#4d7f8e', waterDark: '#3e6b79', waterLine: '#77a9b6',
  pine: '#3f5c3a', pineDark: '#2f4a2c', pineLight: '#547245',
  road: '#a89d80', shoulder: '#857a5f', lane: '#9b9073',
  hedge: '#4f6b3c',
  quay: '#8f8b7e', stone: '#a09b8e', timber: '#8a7556',
  cream: '#efe9d6', ink: '#2f3a26',
  roof: ['#b2593c', '#9c4c34', '#c2764f', '#a8613f', '#7a6f62', '#b0684a'],
  wall: '#e0d6be',
};

function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20260512);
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
      return { x: pts[i][0] + dx * t, y: pts[i][1] + dy * t, tx: dx / len, ty: dy / len, total: len };
    }
    d -= len;
  }
  return null;
}
const dOf = (pts) => 'M ' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ');

// Point on the lake shore: standard maths angle in degrees (0 = east,
// 90 = south in SVG space), offset in metres outward from the waterline.
const E = (deg, off = 0) => {
  const a = deg * Math.PI / 180;
  return [LAKE.cx + (LAKE.rx + off) * Math.cos(a), LAKE.cy + (LAKE.ry + off) * Math.sin(a)];
};
function arc(a1, a2, off, step = 6) {
  const pts = [];
  const dir = a2 >= a1 ? 1 : -1;
  for (let a = a1; dir > 0 ? a <= a2 : a >= a2; a += dir * step) pts.push(E(a, off));
  pts.push(E(a2, off));
  return pts;
}
function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.cx) / (LAKE.rx + pad), dy = (y - LAKE.cy) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

// ---------------------------------------------------------------- town roads
const townRoad = (id, name, w, knots) => ({ id, name, w, pts: smooth(knots) });
const ROADS_TOWN = [
  // Promenade wrapped round the north shore, from the beach road to Portowa.
  townRoad('promenada', 'Promenada', 7, [[1200, -208], [1245, -218], [1295, -230], [1350, -234], [1410, -228], [1455, -216], [1483, -203], [1512, -190]]),
  // Harbour lane: quay and marina on the east shore, down to the south road.
  townRoad('rybacka', 'Rybacka', 7, [[1500, -196], [1482, -172], [1476, -142], [1478, -110], [1490, -80], [1505, -52], [1508, -10]]),
  // Beach lane along the quiet shore.
  townRoad('plazowa', 'Plażowa', 6, [[1200, -100], [1240, -86], [1290, -72], [1345, -64], [1400, -68], [1450, -80], [1478, -100]]),
  // Into the pines and the camping ground.
  townRoad('sosnowa', 'Sosnowa', 6, [[1300, -230], [1302, -262], [1306, -300], [1310, -348]]),
  townRoad('campingowa', 'Campingowa', 5, [[1200, -262], [1160, -268], [1132, -262], [1120, -240]]),
  // Civic quarter east of the harbour road.
  townRoad('sportowa', 'Sportowa', 7, [[1500, -236], [1540, -242], [1580, -240], [1618, -230]]),
  townRoad('koscielna', 'Kościelna', 6, [[1512, -196], [1532, -150], [1546, -100], [1552, -56], [1550, -10]]),
  townRoad('targowa', 'Targowa', 5, [[1505, -160], [1536, -150], [1562, -140]]),
  townRoad('latarnicza', 'Latarnicza', 4, [[1490, -108], [1462, -102], [1444, -108]]),
];
const byId = (id) => ROADS_TOWN.find((r) => r.id === id) ?? GRID_ROADS.find((r) => r.id === id);

// Existing world grid roads crossing the town, drawn as real roads too.
const GRID_ROADS = (() => {
  const out = [];
  const names = { 'v1200': 'Morska', 'v1500': 'Portowa', 'h-300': 'Leśna', 'h0': 'Wjazdowa' };
  for (const r of ROADS) {
    const isV = r.axis === 'v';
    const lo = isV ? Math.min(r.from, r.to) : Math.min(r.from, r.to);
    const hi = isV ? Math.max(r.from, r.to) : Math.max(r.from, r.to);
    const at = r.at;
    if (isV && at > VIEW.x && at < VIEW.x + VIEW.w && hi > VIEW.y && lo < VIEW.y + VIEW.h) {
      const id = 'v' + at;
      out.push({ id, name: names[id] ?? '', w: r.width, pts: [[at, lo], [at, hi]], grid: true });
    }
    if (!isV && at > VIEW.y && at < VIEW.y + VIEW.h && hi > VIEW.x && lo < VIEW.x + VIEW.w) {
      const id = 'h' + at;
      out.push({ id, name: names[id] ?? '', w: r.width, pts: [[lo, at], [hi, at]], grid: true });
    }
  }
  return out;
})();

// ---------------------------------------------------------------- site checks
const checks = [];
function check(label, value, min) {
  checks.push({ label, value });
  if (value < min) throw new Error(`LAYOUT: ${label} (${f(value)} < ${min})`);
}
// Solid footprints, audited against every road surface before the sketch is written.
const OBSTACLES = [];
const obstacle = (x, y, w, h, ang, kind) => OBSTACLES.push({ x, y, w, h, a: ang * Math.PI / 180, kind });

// ---------------------------------------------------------------- drawing
add(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">`);
add(`<title id="t">Chomiaz harbour town sketch</title>`);
add(`<desc id="d">Top-down concept map of a harbour town on Chomiaz Lake inspired by Jastarnia and Hel.</desc>`);
add(`<defs>
  <style>
    .title { fill:${C.ink}; font:700 22px 'Segoe UI',Arial,sans-serif; letter-spacing:2px; }
    .sub { fill:#5a6048; font:12px 'Segoe UI',Arial,sans-serif; letter-spacing:.8px; }
    .street { fill:#4a4130; font:600 6.4px 'Segoe UI',Arial,sans-serif; letter-spacing:.3px; paint-order:stroke; stroke:#e9e3d0; stroke-width:2.2px; stroke-linejoin:round; }
    .place { fill:#3c3528; font:600 6.8px 'Segoe UI',Arial,sans-serif; paint-order:stroke; stroke:#e9e3d0; stroke-width:2.4px; stroke-linejoin:round; }
    .small { fill:#4d4a3b; font:5.6px 'Segoe UI',Arial,sans-serif; paint-order:stroke; stroke:#e9e3d0; stroke-width:2px; stroke-linejoin:round; }
    .water { fill:#2f5d6b; font:600 6.6px 'Segoe UI',Arial,sans-serif; letter-spacing:1px; paint-order:stroke; stroke:#d8e4e4; stroke-width:0; }
    .coord { fill:#7a745e; font:5px monospace; }
    .legend { fill:#4a4130; font:10px 'Segoe UI',Arial,sans-serif; }
    .lg-title { fill:${C.ink}; font:700 11px 'Segoe UI',Arial,sans-serif; letter-spacing:1.5px; }
  </style>
  <pattern id="water" width="16" height="9" patternUnits="userSpaceOnUse">
    <rect width="16" height="9" fill="${C.water}"/>
    <path d="M0 4.5 q2 -1.4 4 0 t4 0 t4 0 t4 0" stroke="${C.waterLine}" stroke-width=".6" fill="none" opacity=".55"/>
  </pattern>
  <pattern id="pines" width="11" height="11" patternUnits="userSpaceOnUse">
    <rect width="11" height="11" fill="#62714a"/>
    <circle cx="3" cy="3.4" r="2.1" fill="${C.pine}"/><circle cx="8.2" cy="8" r="2.3" fill="${C.pineDark}"/>
    <circle cx="8" cy="2.6" r="1.4" fill="${C.pineLight}"/>
  </pattern>
  <pattern id="sand" width="8" height="8" patternUnits="userSpaceOnUse">
    <rect width="8" height="8" fill="${C.sand}"/>
    <circle cx="2" cy="2" r=".45" fill="${C.sandLine}"/><circle cx="6" cy="5" r=".4" fill="${C.sandLine}"/>
    <circle cx="4" cy="7" r=".35" fill="#b9a87f"/>
  </pattern>
  <clipPath id="mapClip"><rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${VIEW.h}"/></clipPath>
</defs>`);
add(`<rect width="${W}" height="${H}" fill="${C.cream}"/>`);

// title band
add(`<text x="${PAD}" y="38" class="title">CHOMIAZ HARBOUR TOWN</text>`);
add(`<text x="${PAD}" y="60" class="sub">resort harbour on Chomiaz Lake · inspired by Jastarnia &amp; Hel · 1 unit = 1 m · existing lake + grid roads from src/data/world.js</text>`);
add(`<text x="${PAD}" y="78" class="sub">marina · fishing quay · beach &amp; camping · pensions · civic quarter · lighthouse mole</text>`);

// locator inset (pixel space)
{
  const loc = { x: W - 252, y: 14, w: 212, h: 80 };
  const wb = { minX: -600, minY: -1180, maxX: 2450, maxY: 1200 };
  const s = Math.min(loc.w / (wb.maxX - wb.minX), loc.h / (wb.maxY - wb.minY));
  const ox = loc.x + (loc.w - (wb.maxX - wb.minX) * s) / 2;
  const oy = loc.y + (loc.h - (wb.maxY - wb.minY) * s) / 2;
  const X = (x) => ox + (x - wb.minX) * s, Y = (y) => oy + (y - wb.minY) * s;
  add(`<rect x="${loc.x - 8}" y="${loc.y - 6}" width="${loc.w + 16}" height="${loc.h + 12}" rx="3" fill="#e5ddc6" stroke="#b5ab8e"/>`);
  add(`<rect x="${X(wb.minX)}" y="${Y(wb.minY)}" width="${(wb.maxX - wb.minX) * s}" height="${(wb.maxY - wb.minY) * s}" fill="#cfd3b4" stroke="#8a8468" stroke-width="1"/>`);
  add(`<rect x="${X(600)}" y="${Y(300)}" width="${300 * s}" height="${300 * s}" fill="#d9b878" opacity=".8"/>`);
  add(`<rect x="${X(1650)}" y="${Y(-450)}" width="${800 * s}" height="${950 * s}" fill="#9fb2b8" opacity=".8"/>`);
  add(`<rect x="${X(-420)}" y="${Y(-1180)}" width="${960 * s}" height="${880 * s}" fill="#b7b8a6" opacity=".7"/>`);
  add(`<ellipse cx="${X(LAKE.cx)}" cy="${Y(LAKE.cy)}" rx="${LAKE.rx * s}" ry="${LAKE.ry * s}" fill="#5d8b98"/>`);
  add(`<rect x="${X(VIEW.x)}" y="${Y(VIEW.y)}" width="${VIEW.w * s}" height="${VIEW.h * s}" fill="none" stroke="#b3542e" stroke-width="1.6"/>`);
  add(`<text x="${loc.x}" y="${loc.y + loc.h + 2}" style="fill:#5a6048;font:8.5px 'Segoe UI',Arial,sans-serif;letter-spacing:.6px">TOWN AREA · WORLD 3.05 × 2.38 km</text>`);
}

// ---------------------------------------------------------------- map frame
add(`<g clip-path="url(#mapClip)" transform="translate(${PAD},${TITLE}) scale(${SCALE}) translate(${-VIEW.x},${-VIEW.y})">`);

// ground
add(`<rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${VIEW.h}" fill="${C.grass}"/>`);
add(`<ellipse cx="1140" cy="120" rx="120" ry="90" fill="${C.grassDark}" opacity=".55"/>`);
add(`<ellipse cx="1650" cy="-380" rx="150" ry="110" fill="${C.grassDark}" opacity=".4"/>`);

// metre grid
for (let x = Math.ceil(VIEW.x / 100) * 100; x <= VIEW.x + VIEW.w; x += 100) {
  add(`<line x1="${x}" y1="${VIEW.y}" x2="${x}" y2="${VIEW.y + VIEW.h}" stroke="#6e7a4c" stroke-width=".35" opacity=".5"/>`);
  if (x % 200 === 0) add(`<text x="${x + 2}" y="${VIEW.y + 7}" class="coord">${x}</text>`);
}
for (let y = Math.ceil(VIEW.y / 100) * 100; y <= VIEW.y + VIEW.h; y += 100) {
  add(`<line x1="${VIEW.x}" y1="${y}" x2="${VIEW.x + VIEW.w}" y2="${y}" stroke="#6e7a4c" stroke-width=".35" opacity=".5"/>`);
  if (y % 200 === 0) add(`<text x="${VIEW.x + 2}" y="${y - 2}" class="coord">${y}</text>`);
}

// pine woods north of the town and along the west edge
function wood(x, y, rx, ry, rot = 0) {
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${rot})"><ellipse rx="${f(rx)}" ry="${f(ry)}" fill="url(#pines)" stroke="#4c5c3c" stroke-width=".8"/></g>`);
}
wood(1150, -370, 60, 45, -8);
wood(1300, -382, 100, 38, 3);
wood(1470, -370, 90, 42, -5);
wood(1630, -330, 55, 55, 6);
wood(1140, 60, 55, 80, -4);
wood(1625, 80, 60, 70, 5);

// dunes by the beach
function dune(x, y, w, h, rot) {
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><ellipse rx="${f(w / 2)}" ry="${f(h / 2)}" fill="#c9ba91" opacity=".9"/><ellipse cx="${f(-w * .15)}" cy="${f(-h * .1)}" rx="${f(w * .28)}" ry="${f(h * .22)}" fill="#d8cba4" opacity=".9"/></g>`);
}
dune(1175, -150, 46, 20, -18);
dune(1185, -108, 40, 16, -6);
dune(1160, -60, 34, 15, 12);
add(`<text x="1178" y="-176" class="small" text-anchor="middle">WYDMY</text>`);

// ---------------------------------------------------------------- water
add(`<ellipse cx="${LAKE.cx}" cy="${LAKE.cy}" rx="${LAKE.rx}" ry="${LAKE.ry}" fill="url(#water)" stroke="${C.waterDark}" stroke-width="1.1"/>`);
add(`<ellipse cx="${LAKE.cx - 18}" cy="${LAKE.cy + 8}" rx="55" ry="26" fill="${C.waterDark}" opacity=".35"/>`);
add(`<text x="${LAKE.cx}" y="${LAKE.cy - 42}" class="water" text-anchor="middle">CHOMIAZ LAKE</text>`);
// reeds at the shore (the game already grows them here)
for (let a = 0; a < 360; a += 9) {
  const p = E(a, 1.5);
  if (p[1] > -70) continue; // keep the harbour mouth clean
  add(`<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(p[0] + (rnd() - .5) * 3)}" y2="${f(p[1] - 2.2 - rnd())}" stroke="#6c7f43" stroke-width=".5" opacity=".8"/>`);
}

// beach band on the west shore
{
  const a1 = 148, a2 = 252;
  const outer = [], inner = [];
  for (let a = a1; a <= a2; a += 4) { inner.push(E(a, .8)); outer.push(E(a, 14)); }
  const poly = [...inner, ...outer.reverse()];
  add(`<polygon points="${poly.map((p) => `${f(p[0])},${f(p[1])}`).join(' ')}" fill="url(#sand)" stroke="#bfae85" stroke-width=".7"/>`);
  add(`<path d="${dOf(arc(a1, a2, 3.2, 5))}" fill="none" stroke="#b7a67e" stroke-width=".7" opacity=".8" stroke-dasharray="3 2"/>`);
  add(`<text x="1253" y="-128" class="place" transform="rotate(-72 1253 -128)">PLAŻA</text>`);
}

// ---------------------------------------------------------------- piers, quay, mole
const PIERS = [
  { id: 'marina-a', a: [1452, -192], b: [1398, -192] },
  { id: 'marina-b', a: [1456, -158], b: [1400, -158] },
  { id: 'marina-c', a: [1452, -124], b: [1398, -124] },
];
for (const p of PIERS) {
  add(`<line x1="${p.a[0]}" y1="${p.a[1]}" x2="${p.b[0]}" y2="${p.b[1]}" stroke="#5e5646" stroke-width="4.6" stroke-linecap="round"/>`);
  add(`<line x1="${p.a[0]}" y1="${p.a[1]}" x2="${p.b[0]}" y2="${p.b[1]}" stroke="${C.timber}" stroke-width="3" stroke-linecap="round"/>`);
  for (let t = 0; t <= 1; t += 0.25) {
    const x = p.a[0] + (p.b[0] - p.a[0]) * t, y = p.a[1] + (p.b[1] - p.a[1]) * t;
    add(`<circle cx="${f(x)}" cy="${f(y)}" r=".7" fill="#4d4436"/>`);
  }
  check(`pier ${p.id} tip floats`, inLake(p.b[0], p.b[1], -6) ? 6 : 0, 5);
}

// fishing quay along the north-east shore
add(`<path d="${dOf(arc(-52, -8, -3, 4))}" fill="none" stroke="${C.stone}" stroke-width="5" stroke-linecap="round"/>`);
add(`<path d="${dOf(arc(-52, -8, -3, 4))}" fill="none" stroke="${C.quay}" stroke-width="3" stroke-linecap="round"/>`);

// stone mole + lighthouse at the harbour entrance
const MOLE = [[1444, -108], [1428, -99], [1410, -92], [1396, -87]];
add(`<polyline points="${MOLE.map((p) => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="#5f584a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`);
add(`<polyline points="${MOLE.map((p) => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="${C.stone}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
for (let i = 0; i < 26; i++) {
  const t = rnd();
  const seg = t * (MOLE.length - 1), k = Math.floor(seg), u = seg - k;
  const x = MOLE[k][0] + (MOLE[k + 1][0] - MOLE[k][0]) * u + (rnd() - .5) * 4;
  const y = MOLE[k][1] + (MOLE[k + 1][1] - MOLE[k][1]) * u + (rnd() - .5) * 4;
  add(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(.4 + rnd() * .7)}" fill="#6e6757" opacity=".9"/>`);
}
{
  const [lx, ly] = MOLE[MOLE.length - 1];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    add(`<line x1="${f(lx + Math.cos(a) * 2.6)}" y1="${f(ly + Math.sin(a) * 2.6)}" x2="${f(lx + Math.cos(a) * 5.4)}" y2="${f(ly + Math.sin(a) * 5.4)}" stroke="#c9a24a" stroke-width=".6" opacity=".6"/>`);
  }
  add(`<circle cx="${lx}" cy="${ly}" r="2.6" fill="#efe9dc" stroke="#8a3f2c" stroke-width=".9"/>`);
  add(`<circle cx="${lx}" cy="${ly}" r="1.2" fill="#b04a32"/>`);
  add(`<text x="${lx - 2}" y="${ly + 10}" class="place">LATARNIA</text>`);
}

// bathing pier on the beach
add(`<line x1="1252" y1="-162" x2="1300" y2="-162" stroke="#5e5646" stroke-width="3.6"/>`);
add(`<line x1="1252" y1="-162" x2="1300" y2="-162" stroke="${C.timber}" stroke-width="2.2"/>`);
add(`<rect x="1296" y="-166" width="9" height="8" fill="${C.timber}" stroke="#5e5646" stroke-width=".5"/>`);
add(`<text x="1278" y="-155" class="small" text-anchor="middle">MOLO</text>`);

// hazard buoy outside the mole
add(`<circle cx="1380" cy="-72" r="1.5" fill="#c8503c" stroke="#f0e9d8" stroke-width=".5"/>`);

// ---------------------------------------------------------------- boats
function sailboat(x, y, ang, len = 5.4) {
  const h = len * .34;
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<path d="M ${f(-len / 2)} 0 Q 0 ${f(-h / 2)} ${f(len / 2)} 0 Q 0 ${f(h / 2)} ${f(-len / 2)} 0 Z" fill="#f0ebdd" stroke="#5b5346" stroke-width=".35"/>`);
  add(`<line x1="0" y1="${f(-h / 2 + .3)}" x2="0" y2="${f(h / 2 - .3)}" stroke="#5b5346" stroke-width=".25" opacity=".7"/>`);
  add(`<circle cx="${f(-len * .06)}" cy="0" r=".45" fill="#4a4238"/>`);
  add(`</g>`);
}
function fishingBoat(x, y, ang, len = 7.5) {
  const h = len * .36;
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<path d="M ${f(-len / 2)} ${f(-h * .2)} Q 0 ${f(-h / 2)} ${f(len / 2)} 0 Q 0 ${f(h / 2)} ${f(-len / 2)} ${f(h * .2)} Z" fill="#dfe3e0" stroke="#46504e" stroke-width=".4"/>`);
  add(`<rect x="${f(-len * .18)}" y="${f(-h * .18)}" width="${f(len * .3)}" height="${f(h * .36)}" fill="#c9d0cc" stroke="#46504e" stroke-width=".3"/>`);
  add(`<line x1="${f(len * .12)}" y1="0" x2="${f(len * .12)}" y2="${f(-h * .7)}" stroke="#5b5346" stroke-width=".3"/>`);
  add(`</g>`);
}
// moored along the marina fingers
for (const p of PIERS) {
  for (let k = 0; k < 3; k++) {
    const t = .22 + k * .3;
    const x = p.a[0] + (p.b[0] - p.a[0]) * t, y = p.a[1] + (p.b[1] - p.a[1]) * t;
    sailboat(x, y - 3.4, 0, 4.6 + rnd() * 1.4);
    sailboat(x + 1.5, y + 3.4, 180, 4.2 + rnd() * 1.2);
  }
}
// fishing boats at the quay
fishingBoat(1438, -214, -35);
fishingBoat(1430, -205, -25);
fishingBoat(1424, -196, -15, 6.8);
// a couple out on the lake
sailboat(1320, -175, 25, 5.2);
sailboat(1305, -120, -40, 4.6);

// ---------------------------------------------------------------- roads
// shoulders then surfaces; existing grid roads first so town lanes sit on top
for (const r of [...GRID_ROADS, ...ROADS_TOWN]) {
  add(`<path d="${dOf(r.pts)}" fill="none" stroke="${C.shoulder}" stroke-width="${r.w + 3}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
for (const r of [...GRID_ROADS, ...ROADS_TOWN]) {
  add(`<path d="${dOf(r.pts)}" fill="none" stroke="${r.grid ? C.road : r.w >= 7 ? C.road : C.lane}" stroke-width="${r.w}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
// centre dashes on the two through roads only
for (const id of ['v1500', 'h0']) {
  const r = GRID_ROADS.find((g) => g.id === id);
  if (r) add(`<path d="${dOf(r.pts)}" fill="none" stroke="#d8cdb0" stroke-width=".5" stroke-dasharray="7 7" opacity=".6"/>`);
}

// ---------------------------------------------------------------- buildings
const roofPalette = C.roof;
let houseMinClear = Infinity, houseWorst = null; // worst-case metres between a house and the waterline
function house(x, y, ang, w = 10, h = 8, roof = pick(roofPalette), tag = 'house') {
  const margin = Math.max(w, h) / 2 + 2;
  const v = Math.hypot((x - LAKE.cx) / (LAKE.rx + margin), (y - LAKE.cy) / (LAKE.ry + margin));
  if ((v - 1) * LAKE.ry < houseMinClear) {
    houseMinClear = (v - 1) * LAKE.ry;
    houseWorst = { x, y };
  }
  obstacle(x, y, w, h, ang, tag);
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<rect x="${f(-w / 2 + .7)}" y="${f(-h / 2 + .7)}" width="${f(w)}" height="${f(h)}" fill="#3a3428" opacity=".18"/>`);
  add(`<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" fill="${roof}" stroke="#4b3a2f" stroke-width=".45"/>`);
  add(`<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h / 2)}" fill="#fff" opacity=".12"/>`);
  add(`<line x1="${f(-w / 2)}" y1="0" x2="${f(w / 2)}" y2="0" stroke="#2b211a" stroke-width=".45" opacity=".5"/>`);
  if (rnd() < .35) add(`<rect x="${f(w * .16)}" y="${f(-h * .1)}" width="1.2" height="1.2" fill="#4a4238"/>`);
  add(`</g>`);
}
function tree(x, y, r = 2, tone = C.pine) {
  add(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${tone}" opacity=".92"/>`);
  add(`<circle cx="${f(x - r * .25)}" cy="${f(y - r * .25)}" r="${f(r * .55)}" fill="#5f7d4c" opacity=".7"/>`);
}
function hedgeLine(x1, y1, x2, y2) {
  add(`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${C.hedge}" stroke-width="1" stroke-dasharray="3.5 2.5" opacity=".85"/>`);
}
function landmark(x, y, w, h, ang, label, fill = '#d9cdb2', roof = '#7a6f62') {
  obstacle(x, y, w, h, ang, label);
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<rect x="${f(-w / 2 + .8)}" y="${f(-h / 2 + .8)}" width="${f(w)}" height="${f(h)}" fill="#3a3428" opacity=".2"/>`);
  add(`<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" fill="${fill}" stroke="#5d5346" stroke-width=".6"/>`);
  add(`<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" fill="none" stroke="${roof}" stroke-width="1.6"/>`);
  add(`<line x1="${f(-w / 2 + 1)}" y1="0" x2="${f(w / 2 - 1)}" y2="0" stroke="${roof}" stroke-width=".8" opacity=".7"/>`);
  add(`<text x="0" y="2" text-anchor="middle" style="fill:#3c3528;font:600 4.6px 'Segoe UI',Arial,sans-serif;letter-spacing:.2px">${esc(label)}</text>`);
  add(`</g>`);
}
function frontRow(roadId, { from, to, step, side = 1, wMin = 8, wMax = 12, depth = 8.5, jitter = 2, off: extra = 0, skip = [] }) {
  const road = byId(roadId);
  if (!road) return;
  for (let s = from; s <= to; s += step) {
    if (skip.some(([a, b]) => s >= a && s <= b)) continue;
    const p = along(road.pts, s + (rnd() - .5) * jitter * 2);
    if (!p) continue;
    const ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
    const nx = -p.ty, ny = p.tx;
    const away = (p.x - LAKE.cx) * nx + (p.y - LAKE.cy) * ny > 0 ? 1 : -1;
    const sd = side * away;
    const off = road.w / 2 + 3.5 + depth / 2 + extra;
    const x = p.x + nx * sd * off, y = p.y + ny * sd * off;
    house(x, y, ang, wMin + rnd() * (wMax - wMin), depth * (.85 + rnd() * .3), undefined, `${roadId}@${Math.round(s)}`);
    if (rnd() < .8) {
      const tOff = off + depth / 2 + 2.5 + rnd() * 4.5;
      tree(p.x + nx * sd * tOff + p.tx * (rnd() - .5) * 7, p.y + ny * sd * tOff + p.ty * (rnd() - .5) * 7, 1.3 + rnd() * 1.1);
    }
  }
}

// pensions along the promenade, facing the lake (gap at the Sosnowa junction)
frontRow('promenada', { from: 40, to: 280, step: 27, side: 1, wMin: 9, wMax: 13, depth: 9, skip: [[88, 100]] });
// back gardens with sheds along Leśna
for (let x = 1250; x <= 1470; x += 31) {
  house(x + (rnd() - .5) * 3, -288 + (rnd() - .5) * 2, 0, 6 + rnd() * 2.5, 4.5 + rnd() * 1.5, pick(['#7a6f62', '#8a8072', '#6d675f']));
  hedgeLine(x - 10, -280, x - 10, -252);
}
// beach-side row, set back behind the beach road
frontRow('plazowa', { from: 55, to: 205, step: 28, side: 1, wMin: 8, wMax: 11, depth: 8 });
// harbour lane frontage (gap where Portowa runs closest)
frontRow('rybacka', { from: 35, to: 130, step: 26, side: 1, wMin: 7, wMax: 10, depth: 7, skip: [[105, 120]] });
// civic quarter (gaps at the Targowa crossing)
frontRow('koscielna', { from: 35, to: 150, step: 25, side: -1, wMin: 7, wMax: 10, depth: 7.5, skip: [[30, 45]] });
frontRow('koscielna', { from: 55, to: 150, step: 27, side: 1, wMin: 7, wMax: 10, depth: 7.5, skip: [[50, 65]] });
frontRow('sportowa', { from: 22, to: 105, step: 26, side: 1, wMin: 8, wMax: 11, depth: 8 });
frontRow('targowa', { from: 12, to: 52, step: 24, side: 1, wMin: 6.5, wMax: 9, depth: 6.5, skip: [[8, 18]] });

// extra blocks east of Portowa, filling the quarter
for (let row = 0; row < 4; row++) {
  const y = -150 + row * 36;
  for (let x = 1585; x <= 1620; x += 30) {
    house(x + (rnd() - .5) * 4, y + (rnd() - .5) * 6, rnd() * 8 - 4, 7 + rnd() * 2.5, 7 + rnd() * 2);
    if (rnd() < .7) tree(x + 10 + rnd() * 6, y + 10 + rnd() * 6, 1.2 + rnd());
  }
}

// ---------------------------------------------------------------- landmarks
landmark(1468, -226, 9, 6, 0, 'WĘDZARNIA', '#d8cbb2', '#8a5a3c');       // fish smokehouse
landmark(1472, -170, 7, 5, 0, 'PRZYSTAŃ', '#d8d2c2', '#6d675f');       // marina office
landmark(1487, -140, 11, 7, 0, 'TARG RYBNY', '#e0d6be', '#7a6f62');    // fish market shed
landmark(1560, -92, 13, 17, 0, 'KOŚCIÓŁ', '#e6ddc8', '#6b4a3a');       // church
landmark(1572, -172, 24, 13, 0, 'SZKOŁA', '#dcd4c0', '#6d675f');       // school
landmark(1590, -216, 30, 16, 0, 'HALA SPORTOWA', '#cfd2cc', '#5c625f'); // sports hall
landmark(1592, -42, 24, 16, 4, 'TARG', '#e0d6be', '#7a6f62');          // market square
landmark(1190, -280, 8, 6, 0, 'RECEPCJA', '#dcd4ba', '#6b4a3a');       // camping reception
landmark(1428, -56, 10, 6, 0, 'SMAŻALNIA', '#e4d9c0', '#8a5a3c');      // fish fry
landmark(1518, -318, 16, 8, 0, 'REMZA', '#d8d2c2', '#6d675f');        // fire station

// church square trees + low wall
for (const [tx, ty] of [[1548, -104], [1572, -104], [1548, -80], [1572, -80]]) tree(tx, ty, 2.2, '#46633a');
add(`<rect x="1546" y="-108" width="28" height="30" fill="none" stroke="#8a846f" stroke-width=".8" stroke-dasharray="4 3"/>`);

// market stalls
for (let i = 0; i < 3; i++) {
  for (let j = 0; j < 2; j++) {
    obstacle(1582 + i * 7 + 2.5, -50 + j * 7 + 2, 5, 4, 0, 'stall');
    add(`<rect x="${1582 + i * 7}" y="${-50 + j * 7}" width="5" height="4" fill="${['#c05a3f', '#5d7f9a', '#7a8f5a'][i % 3]}" stroke="#5d5346" stroke-width=".4"/>`);
  }
}

// sports pitch beside the hall
obstacle(1586, -199, 28, 14, 0, 'pitch');
add(`<rect x="1572" y="-206" width="28" height="14" rx="1" fill="#7d9a58" stroke="#5d7444" stroke-width=".6"/>`);
add(`<line x1="1586" y1="-206" x2="1586" y2="-192" stroke="#e6e2ce" stroke-width=".5" opacity=".8"/>`);
add(`<circle cx="1586" cy="-199" r="2.6" fill="none" stroke="#e6e2ce" stroke-width=".5" opacity=".8"/>`);

// parking by the market square
obstacle(1609, -15, 26, 14, 0, 'parking');
add(`<rect x="1596" y="-22" width="26" height="14" fill="${C.road}" stroke="${C.shoulder}" stroke-width=".6"/>`);
for (let i = 0; i < 5; i++) add(`<line x1="${1598 + i * 5}" y1="-22" x2="${1598 + i * 5}" y2="-8" stroke="#efe9d6" stroke-width=".5" opacity=".8"/>`);
add(`<text x="1609" y="-26" class="small" text-anchor="middle">PARKING</text>`);

// allotment gardens across Wjazdowa, south-east of the market
add(`<path d="M 1522 22 L 1562 30 L 1604 38 L 1652 34" fill="none" stroke="#8a7d5f" stroke-width="2.4" stroke-dasharray="4 3"/>`);
for (let i = 0; i < 8; i++) {
  const x = 1540 + (i % 4) * 28, y = 34 + Math.floor(i / 4) * 30;
  add(`<rect x="${x}" y="${y}" width="20" height="24" fill="none" stroke="#6d7a4c" stroke-width=".6" stroke-dasharray="2 1.5"/>`);
  house(x + 10, y + 17, 0, 5, 3.6, pick(['#7a6f62', '#8a8072', '#6d675f']));
  tree(x + 4 + rnd() * 4, y + 5 + rnd() * 6, .9 + rnd() * .5, '#547245');
}
add(`<text x="1600" y="92" class="small" text-anchor="middle">OGRODY DZIAŁKOWE</text>`);

// camping ground: caravans and tents in the pines
for (let i = 0; i < 8; i++) {
  const x = 1146 + (i % 2) * 20, y = -244 + Math.floor(i / 2) * 26 + (rnd() - .5) * 3;
  obstacle(x, y, 6, 2.8, 0, 'caravan');
  add(`<rect x="${f(x - 3)}" y="${f(y - 1.4)}" width="6" height="2.8" rx=".8" fill="#e8e3d6" stroke="#6d675f" stroke-width=".4"/>`);
  add(`<rect x="${f(x - 1.8)}" y="${f(y - .8)}" width="1.1" height="1.6" fill="#9db4bd" opacity=".8"/>`);
  if (i % 3 === 0) {
    add(`<path d="M ${f(x + 8)} ${f(y + 3)} L ${f(x + 11)} ${f(y - 2)} L ${f(x + 14)} ${f(y + 3)} Z" fill="#d9a05b" stroke="#7a5a38" stroke-width=".4"/>`);
  }
}
add(`<text x="1157" y="-92" class="place" text-anchor="middle">CAMPING MEWA</text>`);

// beach furniture: lifeguard tower, umbrellas
add(`<rect x="1238" y="-196" width="3.4" height="3.4" fill="#d8b26a" stroke="#6d5a38" stroke-width=".4"/>`);
add(`<line x1="1240" y1="-196" x2="1240" y2="-200" stroke="#6d5a38" stroke-width=".4"/>`);
add(`<path d="M 1240 -200 L 1243 -198.5 L 1240 -197.5 Z" fill="#c8503c"/>`);
for (let i = 0; i < 14; i++) {
  const a = 160 + rnd() * 70;
  const p = E(a, 6 + rnd() * 5);
  add(`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="1.1" fill="${pick(['#d96b4e', '#e0b04f', '#5d8fa8', '#e8e2d2'])}" stroke="#7a6a50" stroke-width=".25" opacity=".9"/>`);
}

// garden trees scattered through the blocks
for (let i = 0; i < 70; i++) {
  const x = 1210 + rnd() * 410, y = -292 + rnd() * 292;
  if (inLake(x, y, 4)) continue;
  tree(x, y, .9 + rnd() * 1.3, pick(['#46633a', '#3d5730', '#547245']));
}

// ---------------------------------------------------------------- labels
function roadLabel(roadId, s, text, off = 6, size = 6.4) {
  const road = byId(roadId);
  if (!road) return;
  const p = along(road.pts, s);
  if (!p) return;
  const ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
  const x = p.x - (-p.ty) * off, y = p.y - p.tx * off;
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang > 90 || ang < -90 ? ang + 180 : ang)})"><text text-anchor="middle" class="street" style="font-size:${size}px">${esc(text)}</text></g>`);
}
roadLabel('promenada', 100, 'Promenada', -5);
roadLabel('plazowa', 120, 'Plażowa', -4.5);
roadLabel('rybacka', 68, 'Rybacka', -4.5);
roadLabel('koscielna', 90, 'Kościelna', -4);
roadLabel('sportowa', 55, 'Sportowa', -4.5);
roadLabel('sosnowa', 60, 'Sosnowa', -4);
roadLabel('targowa', 26, 'Targowa', -3.5);
roadLabel('campingowa', 40, 'Campingowa', -3.5);
roadLabel('v1200', 300, 'Morska', -6);
roadLabel('v1500', 270, 'Portowa', -6);
roadLabel('h-300', 180, 'Leśna', -6);
roadLabel('h0', 260, 'Wjazdowa', -6);

add(`<text x="1216" y="-300" class="place">DO MIASTA →</text>`);
add(`<text x="1636" y="-150" class="place" transform="rotate(90 1636 -150)">PORT →</text>`);
add(`<text x="1470" y="6" class="small">STARA WIEŚ ↓</text>`);

// compass + scale bar
{
  const cx = VIEW.x + VIEW.w - 26, cy = VIEW.y + 30;
  add(`<circle cx="${cx}" cy="${cy}" r="13" fill="${C.cream}" opacity=".85"/>`);
  add(`<path d="M ${cx} ${cy - 10} L ${cx + 3.4} ${cy + 5} L ${cx} ${cy + 1.6} L ${cx - 3.4} ${cy + 5} Z" fill="#3a3528"/>`);
  add(`<text x="${cx}" y="${cy - 14}" text-anchor="middle" style="fill:#3a3528;font:600 6px 'Segoe UI',Arial,sans-serif">N</text>`);
  const bx = VIEW.x + 18, by = VIEW.y + VIEW.h - 16;
  add(`<line x1="${bx}" y1="${by}" x2="${bx + 50}" y2="${by}" stroke="#3a3528" stroke-width="1.4"/>`);
  add(`<line x1="${bx}" y1="${by - 2.5}" x2="${bx}" y2="${by + 2.5}" stroke="#3a3528" stroke-width="1.4"/>`);
  add(`<line x1="${bx + 50}" y1="${by - 2.5}" x2="${bx + 50}" y2="${by + 2.5}" stroke="#3a3528" stroke-width="1.4"/>`);
  add(`<text x="${bx + 25}" y="${by - 4}" text-anchor="middle" class="small">50 m</text>`);
}

add(`</g>`); // map clip

// ---------------------------------------------------------------- legend (pixel space)
{
  const y0 = TITLE + MAP_H + 26;
  add(`<g transform="translate(${PAD} ${y0})">`);
  add(`<rect width="${W - PAD * 2}" height="${LEGEND - 46}" rx="4" fill="#e7e0cb" stroke="#b5ab8e"/>`);
  add(`<text x="14" y="18" class="lg-title">LEGEND</text>`);
  const items = [
    ['road', 'street / lane'],
    ['existing', 'existing world grid road'],
    ['water', 'Chomiaz Lake'],
    ['beach', 'beach'],
    ['pine', 'pine wood'],
    ['house', 'pension / house'],
    ['landmark', 'civic / landmark'],
    ['pier', 'marina pier'],
    ['quay', 'quay / mole'],
    ['camping', 'camping'],
    ['boat', 'boats'],
  ];
  let x = 14, y = 40;
  for (const [kind, label] of items) {
    if (kind === 'road') { add(`<rect x="${x}" y="${y - 6}" width="18" height="5" fill="${C.road}"/>`); }
    else if (kind === 'existing') { add(`<rect x="${x}" y="${y - 6}" width="18" height="5" fill="${C.road}" opacity=".7"/><line x1="${x}" y1="${y - 3.5}" x2="${x + 18}" y2="${y - 3.5}" stroke="#d8cdb0" stroke-width=".8" stroke-dasharray="3 2"/>`); }
    else if (kind === 'water') { add(`<rect x="${x}" y="${y - 8}" width="18" height="8" fill="${C.water}"/><path d="M ${x + 2} ${y - 4} q2 -1 4 0 t4 0 t4 0" stroke="${C.waterLine}" stroke-width=".8" fill="none"/>`); }
    else if (kind === 'beach') { add(`<rect x="${x}" y="${y - 8}" width="18" height="8" fill="${C.sand}" stroke="#bfae85" stroke-width=".5"/>`); }
    else if (kind === 'pine') { add(`<circle cx="${x + 6}" cy="${y - 4}" r="4" fill="${C.pine}"/><circle cx="${x + 12}" cy="${y - 4}" r="3.4" fill="${C.pineDark}"/>`); }
    else if (kind === 'house') { add(`<rect x="${x}" y="${y - 8}" width="12" height="7" fill="${C.roof[0]}" stroke="#4b3a2f" stroke-width=".5"/><line x1="${x}" y1="${y - 4.5}" x2="${x + 12}" y2="${y - 4.5}" stroke="#2b211a" stroke-width=".5" opacity=".5"/>`); }
    else if (kind === 'landmark') { add(`<rect x="${x}" y="${y - 8}" width="12" height="7" fill="#d9cdb2" stroke="#7a6f62" stroke-width="1"/>`); }
    else if (kind === 'pier') { add(`<line x1="${x}" y1="${y - 4}" x2="${x + 18}" y2="${y - 4}" stroke="${C.timber}" stroke-width="3"/>`); }
    else if (kind === 'quay') { add(`<line x1="${x}" y1="${y - 4}" x2="${x + 18}" y2="${y - 4}" stroke="${C.stone}" stroke-width="5"/>`); }
    else if (kind === 'camping') { add(`<rect x="${x + 1}" y="${y - 7}" width="10" height="5" rx="1.5" fill="#e8e3d6" stroke="#6d675f" stroke-width=".5"/><path d="M ${x + 13} ${y - 2} L ${x + 15.5} ${y - 7} L ${x + 18} ${y - 2} Z" fill="#d9a05b"/>`); }
    else if (kind === 'boat') { add(`<path d="M ${x} ${y - 4} Q ${x + 9} ${y - 7} ${x + 18} ${y - 4} Q ${x + 9} ${y - 1} ${x} ${y - 4} Z" fill="#f0ebdd" stroke="#5b5346" stroke-width=".5"/>`); }
    add(`<text x="${x + 26}" y="${y - 1}" class="legend">${label}</text>`);
    x += 150;
    if (x > W - PAD * 2 - 130) { x = 14; y += 22; }
  }
  add(`</g>`);
}

// ---------------------------------------------------------------- road audit
// Every solid footprint is measured against every road surface: the distance
// from the road centreline to the rotated rectangle must stay wider than the
// road's half width. Sampling at 0.5 m makes the smoothed polylines exact enough.
function sampleLine(pts, step = 0.5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step));
    for (let k = 0; k < n; k++) out.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function rectDist(px, py, o) {
  const dx = px - o.x, dy = py - o.y;
  const c = Math.cos(-o.a), s = Math.sin(-o.a);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.hypot(Math.max(Math.abs(lx) - o.w / 2, 0), Math.max(Math.abs(ly) - o.h / 2, 0));
}
const ROAD_LINES = [...GRID_ROADS, ...ROADS_TOWN].map((r) => ({ r, pts: sampleLine(r.pts) }));
const roadOverlaps = [];
let roadWorst = { gap: Infinity, o: null, r: null };
for (const o of OBSTACLES) {
  for (const { r, pts } of ROAD_LINES) {
    let min = Infinity;
    for (const [px, py] of pts) min = Math.min(min, rectDist(px, py, o));
    const gap = min - r.w / 2;
    if (gap < roadWorst.gap) roadWorst = { gap, o, r };
    if (gap < 0) roadOverlaps.push({ o, r, gap });
  }
}
if (roadOverlaps.length) {
  for (const hit of roadOverlaps.slice(0, 15)) {
    console.log(`  !! ${hit.o.kind} @ ${f(hit.o.x)},${f(hit.o.y)} overlaps ${hit.r.id} by ${f(-hit.gap)} m`);
  }
  throw new Error(`${roadOverlaps.length} solid footprints overlap roads`);
}

add(`</svg>`);
check(`all houses clear of the water (worst @ ${f(houseWorst.x)},${f(houseWorst.y)})`, houseMinClear, 0);
check(`nothing built on a road (closest: ${roadWorst.o.kind} to ${roadWorst.r.id})`, roadWorst.gap, 0);
fs.writeFileSync(OUT, S.join('\n'), 'utf8');
console.log(`wrote ${OUT} (${S.length} elements)`);
console.log('Harbour town layout checks');
for (const c of checks) console.log(`  OK ${f(c.value).padStart(5)} m  ${c.label}`);
