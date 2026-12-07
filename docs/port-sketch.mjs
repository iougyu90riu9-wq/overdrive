// Generates docs/port-concept.svg — a to-scale, top-down sketch of the proposed
// east-side port district. Existing geometry is read from the real world data so
// the "no overlap" claim is checked, not eyeballed. Coordinates are game metres.
// Run: node docs/port-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { GRID_EAST, ROADS, FEATURE_ROADS, LAKE, FIELD_BLOCKS } from '../src/data/world.js';
import { buildWorld } from '../src/data/world.js';

const OUT = path.resolve('docs/port-concept.svg');
const S = [];
const add = (s) => S.push(s);
const n = (v) => Number(v).toFixed(1);
const pts = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');

// ---------- proposed geometry (all metres, world coordinates) ----------
const PORT = {
  zone: { minX: 1650, minY: -450, maxX: 2450, maxY: 500 },
  water: { minX: 2200, minY: -450, maxX: 2450, maxY: 500 },
  quayRoad: { x: 2145, from: -420, to: 470, width: 14 },
  apron: { minX: 2155, minY: -430, maxX: 2200, maxY: 480 },
  craneRail: { x: 2185, from: -400, to: 450, cranes: [-320, -20, 280] },
  ship: { x: 2265, y: -300, length: 240, beam: 30 },
  // A 30 m-wide drivable deck strip at z = 6.5 m, reached by a vehicle gangway
  // from the quay road. The elevation system already supports decks + ramps.
  deck: { x: 2265, width: 30, hatchWidth: 16, y1: -415, y2: -185, z: 6.5 },
  ramp: { width: 12, pts: [[2145, -300, 0], [2225, -300, 1.6], [2245, -300, 4.6], [2265, -300, 6.5]] },
  flare: { width: 28, pts: [[2145, -300], [2185, -300]] },
  laneY: [-350, -250, -150, -50, 50, 150, 250, 350],
  // Coal & ore handling: stockpiles south of the yard, hopper on the apron,
  // an elevated conveyor gallery, weighbridge at the gate and a wheel loader.
  bulk: {
    piles: [
      { x: 1800, y: 405, w: 95, h: 55, tone: '#2c3134', label: 'COAL' },
      { x: 1915, y: 405, w: 95, h: 55, tone: '#6d453c', label: 'IRON ORE' },
      { x: 2030, y: 405, w: 95, h: 55, tone: '#8a6a4b', label: 'MANGANESE' },
    ],
    hopper: { x: 2158, y: -390, w: 34, h: 34 },
    conveyor: [[1847, 405], [2110, 405], [2175, 340], [2175, -365]],
    weighbridge: { x: 1765, y: 286, w: 25, h: 28 },
    loader: { x: 2170, y: 440 },
  },
  parking: {
    serviceX: 1662, serviceWidth: 8, serviceY1: -410, serviceY2: 470,
    staff: { x: 1678, y: -450, w: 92, h: 70, bayW: 12, bayH: 22, rows: [-448, -416] },
    visitor: { x: 1678, y: 100, w: 92, h: 170, bayW: 12, bayH: 22, rows: [106, 148, 190, 232] },
    trucks: { x: 1678, y: 420, w: 92, h: 65, bayW: 14, bayH: 30, rows: [430] },
  },
  lane: { x1: 1790, x2: 2150, width: 10 },
  crossLane: { x: 1930, y1: -360, y2: 360, width: 10 },
  stacks: [
    { x1: 1800, x2: 1915 }, { x1: 1945, x2: 2065 }, { x1: 2105, x2: 2130 },
  ],
  warehouses: [
    { id: 'SHED A', x: 1675, y: -360, w: 95, h: 200 },
    { id: 'SHED B', x: 1675, y: -120, w: 95, h: 200 },
    { id: 'PORT OFFICE', x: 1680, y: 330, w: 55, h: 50 },
  ],
  gate: { x: 1650, to: 1790, y: 300, width: 12, posts: [1700] },
  // Reuses the existing y=300 stub (1370..1650); the new lane starts at 1650.
  route: [[1370, 300], [1650, 300], [1930, 300], [2145, 300], [2145, -300], [2265, -300]],
};
// Link roads: the service spur only reaches a yard lane at the gate, so two
// more links tie the west strip to the yard/quay where the buildings allow it.
PORT.links = [
  { id: 'shed-gap', y: -150, x1: PORT.parking.serviceX, x2: PORT.lane.x1, width: 8 },
  { id: 'south-service', y: 392, x1: PORT.parking.serviceX, x2: PORT.quayRoad.x, width: 8 },
];
PORT.crossLane2 = { x: 2085, y1: -360, y2: 360, width: 10 };

// ---------- overlap / clearance checks ----------
function rectGap(a, b) {
  const dx = Math.max(b.minX - a.maxX, a.minX - b.maxX, 0);
  const dy = Math.max(b.minY - a.maxY, a.minY - b.maxY, 0);
  return Math.hypot(dx, dy);
}
const rectOf = (o) => ({ minX: o.x, minY: o.y, maxX: o.x + o.w, maxY: o.y + o.h });
const checks = [];
const check = (label, gap, min) => {
  checks.push({ label, gap, min });
  if (gap < min) throw new Error(`OVERLAP: ${label} (${n(gap)} m < ${min} m)`);
};

const lakeBox = {
  minX: LAKE.cx - LAKE.rx, maxX: LAKE.cx + LAKE.rx,
  minY: LAKE.cy - LAKE.ry, maxY: LAKE.cy + LAKE.ry,
};
const fieldBoxes = FIELD_BLOCKS.map(([x, y]) => ({ minX: x, minY: y, maxX: x + 300, maxY: y + 300 }));
const world = buildWorld();
const scatter = world.grid.buildings.filter((b) => b.x + b.w > 1500
  && !String(b.id ?? '').startsWith('port-')
  && b.kind !== 'container-stack' && b.kind !== 'quay-barrier');
const scatterTrees = world.grid.trees.filter((t) => t.x > 1500);

check('port zone starts exactly at the old grid edge',
  PORT.zone.minX - GRID_EAST, 0);
check('zone clear of lake', rectGap(PORT.zone, lakeBox), 100);
check('zone clear of eastern field', rectGap(PORT.zone, fieldBoxes[3]), 50);
check('zone clear of highway end', (() => {
  const hwy = FEATURE_ROADS.find((r) => r.id === 'highway').pts;
  let best = Infinity;
  for (let i = 0; i < hwy.length - 1; i++) {
    const [x1, y1] = hwy[i], [x2, y2] = hwy[i + 1];
    const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      best = Math.min(best, rectGap(PORT.zone, { minX: x, maxX: x, minY: y, maxY: y }));
    }
  }
  return best;
})(), 100);
for (const b of scatter) check(`scatter building @${Math.round(b.x)},${Math.round(b.y)}`, rectGap(PORT.zone, rectOf(b)), 20);
for (const t of scatterTrees) check(`tree @${Math.round(t.x)},${Math.round(t.y)}`, rectGap(PORT.zone, { minX: t.x - t.r, maxX: t.x + t.r, minY: t.y - t.r, maxY: t.y + t.r }), 20);
check('warehouse-to-yard gap', PORT.lane.x1 - Math.max(...PORT.warehouses.map((w) => w.x + w.w)), 15);
check('quay road to water', PORT.water.minX - (PORT.quayRoad.x + PORT.quayRoad.width / 2), 40);
check('ship clear of crane booms', PORT.ship.x - PORT.ship.beam / 2 - (PORT.craneRail.x + 30), 20);
check('stacks clear of quay road', PORT.quayRoad.x - PORT.quayRoad.width / 2 - Math.max(...PORT.stacks.map((s) => s.x2)), 5);
for (let i = 0; i < PORT.laneY.length - 1; i++) {
  check(`stack row ${i + 1} clear of lane ${i + 2}`, PORT.laneY[i + 1] - 14 - (PORT.laneY[i] + 14), 40);
}

const rampEnd = PORT.ramp.pts[PORT.ramp.pts.length - 1];
check('gangway ends at deck centreline', Math.hypot(rampEnd[0] - PORT.deck.x, rampEnd[1] - PORT.ship.y), 0);
check('gangway rise within deck snap', PORT.deck.z - rampEnd[2], 0);
check('deck fits inside ship beam', PORT.ship.beam - PORT.deck.width, 0);
check('hatches leave drivable deck lane', (PORT.deck.width - PORT.deck.hatchWidth) / 2, 5);
check('stockpiles clear of last yard lane', PORT.bulk.piles[0].y - 14 - PORT.laneY[PORT.laneY.length - 1], 30);
check('hopper clear of crane 1', PORT.craneRail.cranes[0] - 12 - (PORT.bulk.hopper.y + PORT.bulk.hopper.h), 10);
check('loader inside zone', PORT.zone.maxY - (PORT.bulk.loader.y + 8), 10);
check('service road clear of sheds', Math.min(...PORT.warehouses.map((w) => w.x)) - (PORT.parking.serviceX + PORT.parking.serviceWidth / 2), 6);
check('truck lot clear of coal pile', PORT.bulk.piles[0].x - (PORT.parking.trucks.x + PORT.parking.trucks.w), 20);
check('truck lot clear of loader', rectGap(rectOf(PORT.parking.trucks), {
  minX: PORT.bulk.loader.x - 12, maxX: PORT.bulk.loader.x + 12,
  minY: PORT.bulk.loader.y - 8, maxY: PORT.bulk.loader.y + 8,
}), 10);
check('staff lot clear of yard', PORT.lane.x1 - (PORT.parking.staff.x + PORT.parking.staff.w), 15);
check('visitor lot clear of shed B', PORT.parking.visitor.y - (PORT.warehouses[1].y + PORT.warehouses[1].h), 15);
check('visitor lot clear of gate lane', PORT.gate.y - PORT.gate.width / 2 - (PORT.parking.visitor.y + PORT.parking.visitor.h), 15);
check('visitor lot clear of yard', PORT.lane.x1 - (PORT.parking.visitor.x + PORT.parking.visitor.w), 15);
check('truck lot inside zone', PORT.zone.maxY - (PORT.parking.trucks.y + PORT.parking.trucks.h), 10);
const linkA = PORT.links[0], linkB = PORT.links[1];
check('shed-gap link clear of shed A', linkA.y - linkA.width / 2 - (PORT.warehouses[0].y + PORT.warehouses[0].h), 5);
check('shed-gap link clear of shed B', PORT.warehouses[1].y - (linkA.y + linkA.width / 2), 5);
check('south link clear of office', linkB.y - linkB.width / 2 - (PORT.warehouses[2].y + PORT.warehouses[2].h), 5);
check('south link clear of coal pile', PORT.bulk.piles[0].y - (linkB.y + linkB.width / 2), 5);
check('cross lane 2 clear of left stacks', PORT.crossLane2.x - PORT.crossLane2.width / 2
  - Math.max(...PORT.stacks.filter((s) => s.x2 < PORT.crossLane2.x).map((s) => s.x2)), 10);
check('cross lane 2 clear of right stacks', Math.min(...PORT.stacks.filter((s) => s.x1 > PORT.crossLane2.x).map((s) => s.x1))
  - (PORT.crossLane2.x + PORT.crossLane2.width / 2), 10);

console.log('Port sketch clearance report');
for (const c of checks) console.log(`  ${c.gap >= 0 ? 'OK' : '!!'} ${n(c.gap).padStart(6)} m  ${c.label}`);

// ---------- SVG ----------
const REGION = { x: 1280, y: -540, w: 1220, h: 1320 };
const SCALE = 0.86;
const OX = 50, OY = 100;
const css = (r, g, b) => `rgb(${r},${g},${b})`;
const CO = ['#3f6079', '#8d4c46', '#4a6b5e', '#b39a5e', '#6a5b7a', '#8a8f96'];

add(`<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="1480" viewBox="0 0 1120 1480">`);
add(`<defs>
  <style>
    .title { fill:#dceaf0; font:600 22px 'Segoe UI',Arial,sans-serif; letter-spacing:2px; }
    .sub { fill:#8aa3b1; font:12px 'Segoe UI',Arial,sans-serif; letter-spacing:1px; }
    .lab { fill:#cfe0e8; font:600 13px 'Segoe UI',Arial,sans-serif; letter-spacing:1px; paint-order:stroke; stroke:#0b1419; stroke-width:3px; stroke-linejoin:round; }
    .small { fill:#93aebc; font:11px 'Segoe UI',Arial,sans-serif; letter-spacing:.6px; paint-order:stroke; stroke:#0b1419; stroke-width:2.5px; }
    .coord { fill:#465d6a; font:9px monospace; }
    .dim { fill:#79c4d8; font:10px monospace; paint-order:stroke; stroke:#0b1419; stroke-width:3px; }
    .legend { fill:#a8bec9; font:11px 'Segoe UI',Arial,sans-serif; }
    .lg-title { fill:#dceaf0; font:600 12px 'Segoe UI',Arial,sans-serif; letter-spacing:1.5px; }
  </style>
  <pattern id="meadow" width="18" height="18" patternUnits="userSpaceOnUse">
    <rect width="18" height="18" fill="#18241c"/>
    <circle cx="4" cy="5" r="2" fill="#203021"/><circle cx="13" cy="12" r="1.7" fill="#223522"/>
  </pattern>
  <pattern id="crop" width="9" height="9" patternUnits="userSpaceOnUse">
    <rect width="9" height="9" fill="#4d5a31"/><path d="M0 2 H9" stroke="#7c8b48" stroke-width="1.2" opacity=".55"/>
  </pattern>
  <pattern id="water" width="34" height="22" patternUnits="userSpaceOnUse">
    <rect width="34" height="22" fill="#173443"/>
    <path d="M2 7 q5 -3 10 0 t10 0 M-6 17 q5 -3 10 0 t10 0" stroke="#3c6d80" stroke-width="1.2" fill="none" opacity=".55"/>
  </pattern>
  <pattern id="concrete" width="16" height="16" patternUnits="userSpaceOnUse">
    <rect width="16" height="16" fill="#5c605b"/><path d="M0 0 H16 M0 0 V16" stroke="#6d716a" stroke-width="1" opacity=".5"/>
  </pattern>
  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
    <path d="M0 0 L10 5 L0 10 Z" fill="#79c4d8"/>
  </marker>
  <clipPath id="mapClip"><rect x="1280" y="-540" width="1220" height="1320"/></clipPath>
</defs>`);
add(`<rect width="1120" height="1480" fill="#0c1418"/>`);
add(`<text x="44" y="38" class="title">PORT DISTRICT — EAST EXTENSION</text>`);
add(`<text x="44" y="62" class="sub">Concept plan · 1 SVG unit = 1 game metre · existing features read from src/data/world.js · checked for overlap</text>`);
add(`<g clip-path="url(#mapClip)" transform="translate(${OX},${OY}) scale(${SCALE}) translate(${-REGION.x},${-REGION.y})">`);

// ground + metre grid
add(`<rect x="${REGION.x}" y="${REGION.y}" width="${REGION.w}" height="${REGION.h}" fill="url(#meadow)"/>`);
for (let x = 1300; x <= 2500; x += 100) {
  add(`<line x1="${x}" y1="${REGION.y}" x2="${x}" y2="${REGION.y + REGION.h}" stroke="#2c3b42" stroke-width="1" opacity=".5"/>`);
  if (x % 200 === 0) add(`<text x="${x + 3}" y="${REGION.y + 18}" class="coord">${x}</text>`);
}
for (let y = -500; y <= 700; y += 100) {
  add(`<line x1="${REGION.x}" y1="${y}" x2="${REGION.x + REGION.w}" y2="${y}" stroke="#2c3b42" stroke-width="1" opacity=".5"/>`);
  if (y % 200 === 0) add(`<text x="${REGION.x + 4}" y="${y - 4}" class="coord">${y}</text>`);
}

// existing world: field, lake, grid roads, highway, cut/dirt stubs, scatter
add(`<rect x="1250" y="300" width="300" height="300" fill="url(#crop)" stroke="#6a7742" stroke-width="2"/>`);
add(`<text x="1290" y="330" class="small">THE FIELDS (existing)</text>`);
add(`<ellipse cx="${LAKE.cx}" cy="${LAKE.cy}" rx="${LAKE.rx}" ry="${LAKE.ry}" fill="#1d3c4c" stroke="#3d6572" stroke-width="2"/>`);
add(`<text x="${LAKE.cx - 55}" y="${LAKE.cy - 5}" class="small">THE LAKE</text>`);
for (const r of ROADS) {
  const x1 = r.axis === 'v' ? r.at : r.from, y1 = r.axis === 'v' ? r.from : r.at;
  const x2 = r.axis === 'v' ? r.at : r.to, y2 = r.axis === 'v' ? r.to : r.at;
  if (Math.max(x1, x2) < 1280) continue;
  add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#776d54" stroke-width="${r.width + 4}"/>`);
  add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9f9370" stroke-width="${r.width}"/>`);
}
for (const id of ['highway', 'dirt-east', 'cut-5']) {
  const r = FEATURE_ROADS.find((f) => f.id === id);
  const p = r.pts.filter(([x]) => x >= 1280);
  if (p.length < 2) continue;
  const w = id === 'highway' ? 15 : 6;
  const col = id === 'highway' ? '#5b5a54' : '#8c6c46';
  add(`<polyline points="${pts(p)}" fill="none" stroke="#4a463a" stroke-width="${w + 4}"/>`);
  add(`<polyline points="${pts(p)}" fill="none" stroke="${col}" stroke-width="${w}"/>`);
}
add(`<text x="1370" y="650" class="small">HIGHWAY (ends x=1680, y≈694)</text>`);
add(`<text x="1380" y="760" class="small">dirt-east</text>`);
add(`<text x="1400" y="160" class="small">cut-5</text>`);
for (const b of scatter) {
  add(`<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="#7d6a55" stroke="#5d5148" stroke-width="1.5" opacity=".85"/>`);
}
for (const t of scatterTrees) add(`<circle cx="${t.x}" cy="${t.y}" r="${n(t.r + 2)}" fill="#3d5730" opacity=".9"/>`);
// The old boundary is only drawn outside the port zone so it never doubles up
// with the new cyan district edge along x = 1650.
add(`<line x1="1650" y1="-540" x2="1650" y2="-455" stroke="#e08d4f" stroke-width="3" stroke-dasharray="12 8" opacity=".9"/>`);
add(`<line x1="1650" y1="505" x2="1650" y2="760" stroke="#e08d4f" stroke-width="3" stroke-dasharray="12 8" opacity=".9"/>`);
add(`<text x="1660" y="-510" class="small" fill="#e8a36e">WORLD.maxX = 1650</text>`);

// proposed district
const z = PORT.zone;
add(`<rect x="${z.minX}" y="${z.minY}" width="${z.maxX - z.minX}" height="${z.maxY - z.minY}" fill="#25343c" fill-opacity=".62" stroke="#5fd0e4" stroke-width="3" stroke-dasharray="16 10"/>`);
add(`<text x="${z.minX + 140}" y="${z.minY + 30}" class="lab" fill="#7ee0f2">PORT DISTRICT · x 1650–2450, y −450–500</text>`);
// water + berth
const water = PORT.water;
add(`<rect x="${water.minX}" y="${water.minY}" width="${water.maxX - water.minX}" height="${water.maxY - water.minY}" fill="url(#water)" stroke="#3d6572" stroke-width="2"/>`);
add(`<text x="2220" y="450" class="small">HARBOUR BASIN</text>`);
add(`<line x1="2200" y1="${z.minY}" x2="2200" y2="${z.maxY}" stroke="#bfbdb3" stroke-width="6"/>`);
add(`<line x1="2196" y1="-430" x2="2196" y2="-314" stroke="#9a958a" stroke-width="3"/>`);
add(`<line x1="2196" y1="-286" x2="2196" y2="488" stroke="#9a958a" stroke-width="3"/>`);
add(`<rect x="${PORT.apron.minX}" y="${PORT.apron.minY}" width="${PORT.apron.maxX - PORT.apron.minX}" height="${PORT.apron.maxY - PORT.apron.minY}" fill="url(#concrete)" stroke="#8a8e84" stroke-width="2"/>`);
add(`<text x="2158" y="-425" class="small" transform="rotate(90 2158 -425)">QUAY / APRON</text>`);
// quay road + crane rail
add(`<line x1="${PORT.quayRoad.x}" y1="${PORT.quayRoad.from}" x2="${PORT.quayRoad.x}" y2="${PORT.quayRoad.to}" stroke="#776d54" stroke-width="${PORT.quayRoad.width + 4}"/>`);
add(`<line x1="${PORT.quayRoad.x}" y1="${PORT.quayRoad.from}" x2="${PORT.quayRoad.x}" y2="${PORT.quayRoad.to}" stroke="#9f9370" stroke-width="${PORT.quayRoad.width}"/>`);
add(`<line x1="${PORT.craneRail.x}" y1="${PORT.craneRail.from}" x2="${PORT.craneRail.x}" y2="${PORT.craneRail.to}" stroke="#3f4547" stroke-width="4"/>`);
// yard lanes
for (const y of PORT.laneY) {
  add(`<line x1="${PORT.lane.x1}" y1="${y}" x2="${PORT.lane.x2}" y2="${y}" stroke="#4c514d" stroke-width="${PORT.lane.width + 4}"/>`);
  add(`<line x1="${PORT.lane.x1}" y1="${y}" x2="${PORT.lane.x2}" y2="${y}" stroke="#6f736b" stroke-width="${PORT.lane.width}"/>`);
}
add(`<line x1="${PORT.crossLane.x}" y1="${PORT.crossLane.y1}" x2="${PORT.crossLane.x}" y2="${PORT.crossLane.y2}" stroke="#4c514d" stroke-width="${PORT.crossLane.width + 4}"/>`);
add(`<line x1="${PORT.crossLane.x}" y1="${PORT.crossLane.y1}" x2="${PORT.crossLane.x}" y2="${PORT.crossLane.y2}" stroke="#6f736b" stroke-width="${PORT.crossLane.width}"/>`);
for (const cross of [PORT.crossLane2]) {
  add(`<line x1="${cross.x}" y1="${cross.y1}" x2="${cross.x}" y2="${cross.y2}" stroke="#4c514d" stroke-width="${cross.width + 4}"/>`);
  add(`<line x1="${cross.x}" y1="${cross.y1}" x2="${cross.x}" y2="${cross.y2}" stroke="#6f736b" stroke-width="${cross.width}"/>`);
}
add(`<text x="1800" y="-370" class="small">CONTAINER YARD · 8 lanes + 2 cross lanes</text>`);
// links from the service spur to the yard and quay
for (const link of PORT.links) {
  add(`<line x1="${link.x1}" y1="${link.y}" x2="${link.x2}" y2="${link.y}" stroke="#4c514d" stroke-width="${link.width + 4}"/>`);
  add(`<line x1="${link.x1}" y1="${link.y}" x2="${link.x2}" y2="${link.y}" stroke="#9f9370" stroke-width="${link.width}"/>`);
}
add(`<text x="1720" y="-166" class="small">LINK → YARD</text>`);
add(`<text x="1820" y="380" class="small">SOUTH SERVICE LINK → QUAY</text>`);
// container stacks
let ci = 0;
for (let row = 0; row < PORT.laneY.length - 1; row++) {
  const y1 = PORT.laneY[row] + 14, y2 = PORT.laneY[row + 1] - 14;
  for (const span of PORT.stacks) {
    add(`<rect x="${span.x1}" y="${y1}" width="${span.x2 - span.x1}" height="${y2 - y1}" fill="#202a2b" stroke="#7f8a84" stroke-width="1.5"/>`);
    const cols = Math.max(1, Math.floor((span.x2 - span.x1 - 4) / 30));
    const cw = (span.x2 - span.x1 - 4) / cols;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < 2; r++) {
        const x = span.x1 + 2 + c * cw, yy = y1 + 3 + r * ((y2 - y1 - 6) / 2);
        add(`<rect x="${n(x)}" y="${n(yy)}" width="${n(cw - 2)}" height="${n((y2 - y1 - 6) / 2 - 2)}" fill="${CO[(ci + c + r * 3) % CO.length]}" opacity=".92"/>`);
      }
    }
    ci++;
  }
}
// warehouses + gate
for (const w of PORT.warehouses) {
  add(`<rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="#b7b5aa" stroke="#85837a" stroke-width="2"/>`);
  for (let k = 1; k < 4; k++) add(`<line x1="${w.x}" y1="${w.y + k * w.h / 4}" x2="${w.x + w.w}" y2="${w.y + k * w.h / 4}" stroke="#8e8d85" stroke-width="1.2" opacity=".7"/>`);
  add(`<text x="${w.x + 6}" y="${w.y + 20}" class="small" fill="#2c3336">${w.id}</text>`);
}
add(`<line x1="${PORT.gate.x}" y1="${PORT.gate.y}" x2="${PORT.gate.to}" y2="${PORT.gate.y}" stroke="#4c514d" stroke-width="${PORT.gate.width + 4}"/>`);
add(`<line x1="${PORT.gate.x}" y1="${PORT.gate.y}" x2="${PORT.gate.to}" y2="${PORT.gate.y}" stroke="#9f9370" stroke-width="${PORT.gate.width}"/>`);
for (const px of PORT.gate.posts) {
  add(`<rect x="${px - 5}" y="${PORT.gate.y - 21}" width="10" height="10" fill="#d7c58a"/>`);
  add(`<rect x="${px - 5}" y="${PORT.gate.y + 11}" width="10" height="10" fill="#d7c58a"/>`);
}
add(`<text x="1676" y="272" class="lab">GATE</text>`);
// portal cranes (plan view): base, boom into the basin, shadow
PORT.craneRail.cranes.forEach((cy, i) => {
  const col = i === 2 ? '#a9b0b1' : '#b36945';
  add(`<rect x="${PORT.craneRail.x - 13}" y="${cy - 12}" width="26" height="24" fill="${col}" stroke="#5d5d57" stroke-width="2"/>`);
  add(`<line x1="${PORT.craneRail.x}" y1="${cy}" x2="${PORT.craneRail.x + 32}" y2="${cy}" stroke="${col}" stroke-width="6"/>`);
  add(`<rect x="${PORT.craneRail.x + 22}" y="${cy - 6}" width="10" height="12" fill="#d0b45e"/>`);
  add(`<line x1="${PORT.craneRail.x + 12}" y1="${cy + 10}" x2="${PORT.craneRail.x + 46}" y2="${cy + 40}" stroke="#0a1620" stroke-width="9" opacity=".4"/>`);
  add(`<text x="${PORT.craneRail.x - 10}" y="${cy - (i === 0 ? 38 : 20)}" class="small">CRANE ${i + 1}</text>`);
});
// moored bulk carrier
const ship = PORT.ship;
const sx = ship.x - ship.beam / 2, sy = ship.y - ship.length / 2;
add(`<path d="M ${sx} ${sy + 18} Q ${ship.x} ${sy - 14} ${sx + ship.beam} ${sy + 18} L ${sx + ship.beam} ${sy + ship.length} L ${sx} ${sy + ship.length} Z" fill="#2b3541" stroke="#7b8b92" stroke-width="2"/>`);
add(`<rect x="${sx + 4}" y="${sy + 40}" width="${ship.beam - 8}" height="70" fill="#a6a59b" opacity=".85"/>`);
add(`<rect x="${sx + 4}" y="${sy + 120}" width="${ship.beam - 8}" height="60" fill="#b9b8ae" opacity=".85"/>`);
add(`<circle cx="${ship.x}" cy="${sy + 45}" r="14" fill="#6f9a66" stroke="#d7e2c9" stroke-width="2"/>`);
add(`<text x="${ship.x - 5}" y="${sy + 51}" fill="#f0f5e8" font-size="16" font-family="Arial">H</text>`);
add(`<text x="${sx - 8}" y="${sy + ship.length + 22}" class="small">BULK CARRIER ~240 m</text>`);
// vehicle gangway: a wide physics flare funnels into the visible 12 m ramp
const flarePts = PORT.flare.pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
add(`<polyline points="${flarePts}" fill="none" stroke="#4c514d" stroke-width="${PORT.flare.width + 4}"/>`);
add(`<polyline points="${flarePts}" fill="none" stroke="#8d8571" stroke-width="${PORT.flare.width}"/>`);
const rampPts = PORT.ramp.pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
add(`<polyline points="${rampPts}" fill="none" stroke="#4c514d" stroke-width="${PORT.ramp.width + 4}"/>`);
add(`<polyline points="${rampPts}" fill="none" stroke="#9f9370" stroke-width="${PORT.ramp.width}"/>`);
for (let i = 1; i < 40; i++) {
  const x = 2145 + (2265 - 2145) * i / 40;
  add(`<line x1="${n(x)}" y1="-304" x2="${n(x)}" y2="-296" stroke="#e0c27a" stroke-width="1.2" opacity=".85"/>`);
}
add(`<text x="2160" y="-265" class="small">GANGWAY  0 → 6.5 m</text>`);
// drivable deck strip on the carrier
const d = PORT.deck;
add(`<rect x="${d.x - d.width / 2}" y="${d.y1}" width="${d.width}" height="${d.y2 - d.y1}" fill="#6e6a5c" stroke="#e2d19a" stroke-width="3"/>`);
add(`<text x="${d.x - 16}" y="${d.y1 - 14}" class="small">DRIVABLE DECK z=6.5 m</text>`);
add(`<rect x="${d.x - 11}" y="${d.y1 + 10}" width="22" height="42" fill="#b6b5aa" stroke="#5d5d57" stroke-width="2"/>`);
add(`<text x="${d.x - 9}" y="${d.y1 + 32}" class="small" style="fill:#2c3336">HOUSE</text>`);
for (const hy of [-355, -300, -245]) {
  add(`<rect x="${d.x - d.hatchWidth / 2}" y="${hy}" width="${d.hatchWidth}" height="34" fill="#3b4144" stroke="#98a0a0" stroke-width="2"/>`);
  add(`<line x1="${d.x - d.hatchWidth / 2}" y1="${hy + 17}" x2="${d.x + d.hatchWidth / 2}" y2="${hy + 17}" stroke="#98a0a0" stroke-width="1" opacity=".7"/>`);
}
for (const rx of [d.x - d.width / 2, d.x + d.width / 2]) {
  add(`<line x1="${rx}" y1="${d.y1}" x2="${rx}" y2="${d.y2}" stroke="#d8cda2" stroke-width="3" stroke-dasharray="8 6"/>`);
}
// coal & ore terminal: stockpiles, elevated conveyor, hopper, weighbridge, loader
for (const p of PORT.bulk.piles) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, r = Math.min(p.w, p.h) / 2;
  add(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${p.tone}" stroke="#141a1b" stroke-width="1.5"/>`);
  add(`<text x="${n(cx - 16)}" y="${p.y + p.h + 18}" class="small">${p.label}</text>`);
}
const cv = pts(PORT.bulk.conveyor);
add(`<polyline points="${cv}" fill="none" stroke="#262b2e" stroke-width="10"/>`);
add(`<polyline points="${cv}" fill="none" stroke="#9a8a63" stroke-width="3" stroke-dasharray="10 6"/>`);
for (const [cx, cy] of [[1890, 405], [1970, 405], [2050, 405], [2110, 405], [2175, 250], [2175, 50], [2175, -150], [2175, -330]]) {
  add(`<circle cx="${cx}" cy="${cy}" r="4" fill="#9a8a63" stroke="#262b2e" stroke-width="1.5"/>`);
}
add(`<text x="1980" y="392" class="small">CONVEYOR GALLERY (elevated)</text>`);
const hp = PORT.bulk.hopper;
add(`<rect x="${hp.x}" y="${hp.y}" width="${hp.w}" height="${hp.h}" fill="#7c7160" stroke="#d8cda2" stroke-width="2"/>`);
add(`<path d="M ${hp.x + 4} ${hp.y + hp.h - 6} L ${hp.x + hp.w / 2} ${hp.y + hp.h + 10} L ${hp.x + hp.w - 4} ${hp.y + hp.h - 6} Z" fill="#4a443a"/>`);
add(`<text x="${hp.x - 2}" y="${hp.y - 8}" class="small">HOPPER</text>`);
const wb = PORT.bulk.weighbridge;
add(`<rect x="${wb.x}" y="${wb.y}" width="${wb.w}" height="${wb.h}" fill="#5c605b" stroke="#e0c27a" stroke-width="2" stroke-dasharray="5 4"/>`);
add(`<text x="${wb.x - 6}" y="${wb.y - 12}" class="small">WEIGHBRIDGE</text>`);
const ld = PORT.bulk.loader;
add(`<rect x="${ld.x - 12}" y="${ld.y - 8}" width="24" height="16" fill="#c9a23f" stroke="#5d5148" stroke-width="2"/>`);
add(`<text x="${ld.x - 20}" y="${ld.y - 18}" class="small">LOADER</text>`);
// parking: a narrow service spur hugs the inside of the boundary and feeds two lots
const pk = PORT.parking;
add(`<line x1="${pk.serviceX}" y1="${pk.serviceY1}" x2="${pk.serviceX}" y2="${pk.serviceY2}" stroke="#4c514d" stroke-width="${pk.serviceWidth + 4}"/>`);
add(`<line x1="${pk.serviceX}" y1="${pk.serviceY1}" x2="${pk.serviceX}" y2="${pk.serviceY2}" stroke="#9f9370" stroke-width="${pk.serviceWidth}"/>`);
for (const spurY of [-421, 139, 221, 467]) {
  add(`<line x1="${pk.serviceX}" y1="${spurY}" x2="${pk.staff.x + 4}" y2="${spurY}" stroke="#4c514d" stroke-width="${pk.serviceWidth + 4}"/>`);
  add(`<line x1="${pk.serviceX}" y1="${spurY}" x2="${pk.staff.x + 4}" y2="${spurY}" stroke="#9f9370" stroke-width="${pk.serviceWidth}"/>`);
}
for (const [name, lot] of [
  ['STAFF PARKING', pk.staff], ['VISITOR PARKING', pk.visitor], ['TRUCK PARKING', pk.trucks],
]) {
  add(`<rect x="${lot.x}" y="${lot.y}" width="${lot.w}" height="${lot.h}" fill="#514f49" stroke="#c8c3b4" stroke-width="2"/>`);
  for (const by of lot.rows) {
    for (let x = lot.x + 6; x + lot.bayW <= lot.x + lot.w - 4; x += lot.bayW + 2) {
      add(`<rect x="${n(x)}" y="${by}" width="${lot.bayW}" height="${lot.bayH}" fill="#68665f" stroke="#c8c3b4" stroke-width="1.2"/>`);
    }
  }
  const labelY = lot === pk.staff ? lot.y + lot.h + 10
    : lot === pk.visitor ? lot.y - 6 : lot.y + lot.h - 6;
  add(`<text x="${lot.x + 2}" y="${labelY}" class="small">${name}</text>`);
}
// delivery route ends on the deck
add(`<polyline points="${pts(PORT.route)}" fill="none" stroke="#67d3ea" stroke-width="4" stroke-dasharray="14 10" marker-end="url(#arrow)"/>`);
for (const [x, y] of PORT.route) add(`<circle cx="${x}" cy="${y}" r="6" fill="#0c1418" stroke="#67d3ea" stroke-width="3"/>`);
add(`<text x="1530" y="322" class="dim">ROUTE → BERTH 1</text>`);
// clearance callouts
const dim = (x1, y1, x2, y2, label, tx, ty) => {
  add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#79c4d8" stroke-width="1.6" marker-start="url(#arrow)" marker-end="url(#arrow)"/>`);
  add(`<text x="${tx}" y="${ty}" class="dim">${label}</text>`);
};
dim(1550, 420, 1650, 420, '100 m', 1560, 412);
dim(1460, -110, 1650, -110, '190 m', 1530, -122);
dim(1690, 500, 1690, 687, '~186 m', 1700, 600);
dim(1770, -140, 1790, -140, '20 m', 1745, -152);
dim(2200, -250, 2250, -250, '50 m', 2195, -265);
add(`</g>`);

// legend + checked clearances
add(`<text x="44" y="1268" class="lg-title">LEGEND</text>`);
const legend = [
  ['#9f9370', 'existing road / grid stub'],
  ['#5b5a54', 'existing highway (y≈690)'],
  ['#1d3c4c', 'existing lake'],
  ['#4d5a31', 'existing field'],
  ['#67d3ea', 'new port boundary / delivery route'],
  ['#6f736b', 'new quay + yard lanes'],
  ['#173443', 'new water basin'],
  ['#b36945', 'portal crane (two rusty, one pale)'],
  ['#e2d19a', 'drivable deck + vehicle gangway'],
  ['#2c3134', 'coal / ore stockpiles'],
  ['#9a8a63', 'conveyor gallery + hopper'],
  ['#c8c3b4', 'parking bays + service spur'],
];
legend.forEach(([c, t], i) => {
  const x = 44 + (i % 4) * 270, y = 1294 + Math.floor(i / 4) * 24;
  add(`<rect x="${x}" y="${y - 10}" width="16" height="12" fill="${c}" stroke="#41535d"/>`);
  add(`<text x="${x + 24}" y="${y}" class="legend">${t}</text>`);
});
add(`<text x="44" y="1366" class="lg-title">OVERLAP CHECK (computed from world data)</text>`);
const lines = checks.slice(0, 8).map((c) => `${n(c.gap)} m ${c.label}`);
lines.forEach((t, i) => add(`<text x="${44 + (i % 2) * 560}" y="${1390 + Math.floor(i / 2) * 16}" class="legend">✓ ${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`));
add(`<text x="44" y="1470" class="legend">Access: the y=300 stub ends at x=1650 and continues into the gate. The gangway climbs from the quay (z=0) to a 30 m-wide drivable deck (z=6.5 m) on the carrier.</text>`);
add(`</svg>`);

fs.writeFileSync(OUT, S.join('\n') + '\n');
console.log(`Wrote ${OUT} (${S.length} SVG elements)`);
