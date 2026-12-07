// Generates docs/port-town.svg - a to-scale sketch of the port district as a
// harbour town: the real port geometry (quay, apron, container terminal,
// bulk piles, crane rail, the BULKER and her gangway) read from
// src/data/port.js, plus a proposed town layer - quay promenade, marina
// fingers, fish market square, fishermen's row and a lighthouse mole.
// Coordinates are game metres. No dependencies.
// Run: node docs/port-town-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  ZONE, WATER, QUAY_ROAD, APRON, LANES, CROSS_LANES, LINKS, GATE,
  CRANES, SHIP, HULL, HATCHES, GANGWAY, STACKS, BUILDINGS, PARKING, BULK,
  PORT_ROADS,
} from '../src/data/port.js';
import { ROADS } from '../src/data/world.js';

const OUT = path.resolve('docs/port-town.svg');
const VIEW = { x: 1590, y: -500, w: 920, h: 1040 };
const SCALE = 0.86;
const PAD = 40, TITLE = 104, LEGEND = 156;
const MAP_W = VIEW.w * SCALE, MAP_H = VIEW.h * SCALE;
const W = Math.round(MAP_W + PAD * 2), H = Math.round(TITLE + MAP_H + LEGEND);

const S = [];
const add = (s) => S.push(s);
const f = (n) => Number(n).toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

// ---------------------------------------------------------------- palette
const C = {
  grass: '#89955c', grassDark: '#76834f',
  concrete: '#b9b3a3', concreteLine: '#8f8979',
  road: '#a89d80', shoulder: '#857a5f', lane: '#9b9073',
  water: '#4d7f8e', waterDark: '#3e6b79', waterLine: '#77a9b6',
  quay: '#8f8b7e', stone: '#a09b8e', timber: '#8a7556',
  cream: '#efe9d6', ink: '#2f3a26',
  roof: ['#b2593c', '#9c4c34', '#c2764f', '#a8613f', '#7a6f62', '#b0684a'],
  hedge: '#4f6b3c', pine: '#3f5c3a', pineDark: '#2f4a2c', pineLight: '#547245',
};

function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20260605);
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ---------------------------------------------------------------- checks
const checks = [];
function check(label, value, min) {
  checks.push({ label, value });
  if (value < min) throw new Error(`LAYOUT: ${label} (${f(value)} < ${min})`);
}
const OBSTACLES = [];
const obstacle = (x, y, w, h, ang, kind, town = false) => OBSTACLES.push({ x, y, w, h, a: ang * Math.PI / 180, kind, town });

// ---------------------------------------------------------------- road context
// Grid arms west of the port edge (the port deliberately starts at x = 1650).
const GRID_WEST = (() => {
  const seen = new Set(), out = [];
  for (const r of ROADS) {
    if (r.axis !== 'h') continue;
    if (!(r.at > VIEW.y && r.at < VIEW.y + VIEW.h)) continue;
    const id = 'h' + r.at;
    if (seen.has(id)) continue;
    seen.add(id);
    const x1 = Math.max(VIEW.x, Math.min(r.from, r.to));
    const x2 = Math.min(ZONE.minX, Math.max(r.from, r.to));
    if (x2 - x1 < 2) continue;
    out.push({ id, w: r.width, at: r.at, pts: [[x1, r.at], [x2, r.at]] });
  }
  return out;
})();

// ---------------------------------------------------------------- drawing
add(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">`);
add(`<title id="t">Port district town sketch</title>`);
add(`<desc id="d">Top-down town map of the port district around the bulk carrier, built on the real port geometry.</desc>`);
add(`<defs>
  <style>
    .title { fill:${C.ink}; font:700 22px 'Segoe UI',Arial,sans-serif; letter-spacing:2px; }
    .sub { fill:#5a6048; font:12px 'Segoe UI',Arial,sans-serif; letter-spacing:.8px; }
    .street { fill:#4a4130; font:600 6.4px 'Segoe UI',Arial,sans-serif; letter-spacing:.3px; paint-order:stroke; stroke:#e9e3d0; stroke-width:2.2px; stroke-linejoin:round; }
    .place { fill:#3c3528; font:600 6.8px 'Segoe UI',Arial,sans-serif; paint-order:stroke; stroke:#e9e3d0; stroke-width:2.4px; stroke-linejoin:round; }
    .small { fill:#4d4a3b; font:5.6px 'Segoe UI',Arial,sans-serif; paint-order:stroke; stroke:#e9e3d0; stroke-width:2px; stroke-linejoin:round; }
    .water { fill:#2f5d6b; font:600 7px 'Segoe UI',Arial,sans-serif; letter-spacing:1.5px; }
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
  <pattern id="quayHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="8" height="8" fill="none"/>
    <line x1="0" y1="0" x2="0" y2="8" stroke="#8f8979" stroke-width="1.4" opacity=".5"/>
  </pattern>
  <clipPath id="mapClip"><rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${VIEW.h}"/></clipPath>
</defs>`);
add(`<rect width="${W}" height="${H}" fill="${C.cream}"/>`);

// title band
add(`<text x="${PAD}" y="38" class="title">PORT DISTRICT TOWN</text>`);
add(`<text x="${PAD}" y="60" class="sub">the harbour quarter around the BULKER · quay promenade · marina · fish market · container terminal · bulk handling</text>`);
add(`<text x="${PAD}" y="78" class="sub">1 unit = 1 m · existing port geometry from src/data/port.js · town layer is a proposal</text>`);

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
  add(`<rect x="${X(1650)}" y="${Y(-450)}" width="${800 * s}" height="${950 * s}" fill="#9fb2b8" opacity=".85"/>`);
  add(`<rect x="${X(-420)}" y="${Y(-1180)}" width="${960 * s}" height="${880 * s}" fill="#b7b8a6" opacity=".7"/>`);
  add(`<ellipse cx="${X(1350)}" cy="${Y(-150)}" rx="${110 * s}" ry="${70 * s}" fill="#5d8b98"/>`);
  add(`<circle cx="${X(SHIP.x)}" cy="${Y(SHIP.y)}" r="1.6" fill="#b36945"/>`);
  add(`<rect x="${X(VIEW.x)}" y="${Y(VIEW.y)}" width="${VIEW.w * s}" height="${VIEW.h * s}" fill="none" stroke="#b3542e" stroke-width="1.6"/>`);
  add(`<text x="${loc.x}" y="${loc.y + loc.h + 2}" style="fill:#5a6048;font:8.5px 'Segoe UI',Arial,sans-serif;letter-spacing:.6px">PORT AREA · WORLD 3.05 × 2.38 km</text>`);
}

// ---------------------------------------------------------------- map frame
add(`<g clip-path="url(#mapClip)" transform="translate(${PAD},${TITLE}) scale(${SCALE}) translate(${-VIEW.x},${-VIEW.y})">`);

// ground
add(`<rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${VIEW.h}" fill="${C.grass}"/>`);
add(`<ellipse cx="${1620}" cy="-420" rx="90" ry="80" fill="${C.grassDark}" opacity=".45"/>`);
add(`<ellipse cx="${1610}" cy="460" rx="70" ry="90" fill="${C.grassDark}" opacity=".4"/>`);

// metre grid
for (let x = Math.ceil(VIEW.x / 100) * 100; x <= VIEW.x + VIEW.w; x += 100) {
  add(`<line x1="${x}" y1="${VIEW.y}" x2="${x}" y2="${VIEW.y + VIEW.h}" stroke="#6e7a4c" stroke-width=".35" opacity=".5"/>`);
  if (x % 200 === 0) add(`<text x="${x + 2}" y="${VIEW.y + 7}" class="coord">${x}</text>`);
}
for (let y = Math.ceil(VIEW.y / 100) * 100; y <= VIEW.y + VIEW.h; y += 100) {
  add(`<line x1="${VIEW.x}" y1="${y}" x2="${VIEW.x + VIEW.w}" y2="${y}" stroke="#6e7a4c" stroke-width=".35" opacity=".5"/>`);
  if (y % 200 === 0) add(`<text x="${VIEW.x + 2}" y="${y - 2}" class="coord">${y}</text>`);
}

// port zone tint + boundary
add(`<rect x="${ZONE.minX}" y="${ZONE.minY}" width="${ZONE.maxX - ZONE.minX}" height="${ZONE.maxY - ZONE.minY}" fill="#b8b29e" opacity=".22"/>`);
add(`<rect x="${ZONE.minX}" y="${ZONE.minY}" width="${ZONE.maxX - ZONE.minX}" height="${ZONE.maxY - ZONE.minY}" fill="none" stroke="#8a846f" stroke-width="2" stroke-dasharray="12 8"/>`);
add(`<text x="${ZONE.minX + 8}" y="${ZONE.minY + 14}" class="place" style="letter-spacing:1.5px">PORT DISTRICT</text>`);

// ---------------------------------------------------------------- water
add(`<rect x="${WATER.minX}" y="${WATER.minY}" width="${WATER.maxX - WATER.minX}" height="${WATER.maxY - WATER.minY}" fill="url(#water)" stroke="${C.waterDark}" stroke-width="1.2"/>`);
add(`<line x1="${WATER.minX}" y1="${WATER.minY}" x2="${WATER.minX}" y2="${WATER.maxY}" stroke="#bfbdb3" stroke-width="4"/>`);
add(`<text x="2330" y="250" class="water" text-anchor="middle" style="font-size:9px">BASEN PORTOWY</text>`);
add(`<text x="2330" y="262" class="water" text-anchor="middle" style="font-size:5px;letter-spacing:.8px">HARBOUR BASIN</text>`);

// ---------------------------------------------------------------- roads
// apron first (wide hardstand under everything), then the road network
for (const r of PORT_ROADS) {
  const isApron = r.id === APRON.id;
  add(`<path d="M ${r.pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ')}" fill="none" stroke="${isApron ? '#77725f' : C.shoulder}" stroke-width="${r.width + (isApron ? 0 : 3)}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
for (const r of PORT_ROADS) {
  const isApron = r.id === APRON.id;
  add(`<path d="M ${r.pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ')}" fill="none" stroke="${isApron ? C.concrete : C.road}" stroke-width="${r.width}" stroke-linecap="round" stroke-linejoin="round"/>`);
  if (isApron) add(`<path d="M ${r.pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ')}" fill="none" stroke="${C.concreteLine}" stroke-width="${r.width}" stroke-dasharray="2 6" opacity=".5"/>`);
}
// grid arms west of the port
for (const r of GRID_WEST) {
  add(`<path d="M ${r.pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ')}" fill="none" stroke="${C.shoulder}" stroke-width="${r.w + 3}"/>`);
}
for (const r of GRID_WEST) {
  add(`<path d="M ${r.pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ')}" fill="none" stroke="${C.road}" stroke-width="${r.w}"/>`);
}

// ---------------------------------------------------------------- real port structures
// container stacks
for (const s of STACKS) {
  add(`<rect x="${f(s.x + 1.5)}" y="${f(s.y + 1.5)}" width="${f(s.w)}" height="${f(s.h)}" fill="#3a3428" opacity=".2"/>`);
  add(`<rect x="${f(s.x)}" y="${f(s.y)}" width="${f(s.w)}" height="${f(s.h)}" fill="${hex(s.color)}" stroke="#2b2b28" stroke-width=".6"/>`);
  for (let cx = s.x + 6; cx < s.x + s.w - 2; cx += 12) {
    add(`<line x1="${f(cx)}" y1="${f(s.y + 1)}" x2="${f(cx)}" y2="${f(s.y + s.h - 1)}" stroke="#ffffff" stroke-width=".3" opacity=".22"/>`);
  }
  add(`<line x1="${f(s.x + 1)}" y1="${f(s.y + s.h / 2)}" x2="${f(s.x + s.w - 1)}" y2="${f(s.y + s.h / 2)}" stroke="#1f1f1c" stroke-width=".3" opacity=".35"/>`);
}

// sheds, office, barriers
function shedBuilding(b, label) {
  obstacle(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, 0, label);
  add(`<rect x="${f(b.x + 2)}" y="${f(b.y + 2)}" width="${f(b.w)}" height="${f(b.h)}" fill="#3a3428" opacity=".2"/>`);
  add(`<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" fill="${hex(b.color)}" stroke="#6d6a5e" stroke-width=".7"/>`);
  for (let k = 1; k < 4; k++) add(`<line x1="${f(b.x)}" y1="${f(b.y + k * b.h / 4)}" x2="${f(b.x + b.w)}" y2="${f(b.y + k * b.h / 4)}" stroke="${hex(b.roof)}" stroke-width=".6" opacity=".7"/>`);
  add(`<line x1="${f(b.x + b.w / 2)}" y1="${f(b.y)}" x2="${f(b.x + b.w / 2)}" y2="${f(b.y + b.h)}" stroke="${hex(b.roof)}" stroke-width=".5" opacity=".5"/>`);
  add(`<g transform="translate(${f(b.x + b.w / 2)} ${f(b.y + b.h / 2)}) rotate(-90)"><text text-anchor="middle" class="place" style="font-size:6px">${esc(label)}</text></g>`);
}
for (const b of BUILDINGS) {
  if (b.kind === 'container-stack') continue;
  if (b.kind === 'quay-barrier') {
    add(`<line x1="${f(b.x + b.w / 2)}" y1="${f(b.y)}" x2="${f(b.x + b.w / 2)}" y2="${f(b.y + b.h)}" stroke="#5d5d57" stroke-width="2.2"/>`);
    for (let yy = b.y + 2; yy < b.y + b.h - 1; yy += 6) {
      add(`<line x1="${f(b.x - 1)}" y1="${f(yy)}" x2="${f(b.x + b.w + 1)}" y2="${f(yy)}" stroke="#8a8a82" stroke-width=".5"/>`);
    }
    continue;
  }
  if (b.kind === 'warehouse') shedBuilding(b, b.id === 'port-shed-a' ? 'MAGAZYN A' : 'MAGAZYN B');
  else if (b.kind === 'office') {
    obstacle(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, 0, 'BIURO PORTU');
    add(`<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" fill="${hex(b.color)}" stroke="#6d6a5e" stroke-width=".7"/>`);
    add(`<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" fill="none" stroke="${hex(b.roof)}" stroke-width="2"/>`);
    add(`<line x1="${f(b.x + 2)}" y1="${f(b.y + b.h / 2)}" x2="${f(b.x + b.w - 2)}" y2="${f(b.y + b.h / 2)}" stroke="${hex(b.roof)}" stroke-width=".6" opacity=".7"/>`);
    add(`<text x="${f(b.x + b.w / 2)}" y="${f(b.y + b.h / 2 + 2)}" text-anchor="middle" class="place" style="font-size:5.4px">BIURO PORTU</text>`);
  }
}

// parking lots with bays
function parkingLot(lot, label) {
  add(`<rect x="${f(lot.x)}" y="${f(lot.y)}" width="${f(lot.w)}" height="${f(lot.h)}" fill="#a8a292" stroke="${C.shoulder}" stroke-width=".7"/>`);
  for (const rowY of lot.rows) {
    for (let bx = lot.x + 3; bx + lot.bayW <= lot.x + lot.w - 1; bx += lot.bayW) {
      add(`<line x1="${f(bx)}" y1="${f(rowY)}" x2="${f(bx)}" y2="${f(rowY + lot.bayH)}" stroke="#efe9d6" stroke-width=".5" opacity=".85"/>`);
    }
    add(`<line x1="${f(lot.x + 2)}" y1="${f(rowY)}" x2="${f(lot.x + lot.w - 2)}" y2="${f(rowY)}" stroke="#efe9d6" stroke-width=".5" opacity=".85"/>`);
  }
  add(`<text x="${f(lot.x + 3)}" y="${f(lot.y + lot.h - 3)}" class="small" style="font-size:4.6px">${esc(label)}</text>`);
}
for (const lot of PARKING.lots) {
  parkingLot(lot, lot.label);
}

// bulk handling: coal / ore / manganese piles
for (const pile of BULK.piles) {
  obstacle(pile.x + pile.w / 2, pile.y + pile.h / 2, pile.w, pile.h, 0, pile.label + ' pile');
  const col = hex(pile.color);
  add(`<rect x="${f(pile.x + 2)}" y="${f(pile.y + 2)}" width="${f(pile.w)}" height="${f(pile.h)}" rx="10" fill="#3a3428" opacity=".2"/>`);
  add(`<rect x="${f(pile.x)}" y="${f(pile.y)}" width="${f(pile.w)}" height="${f(pile.h)}" rx="10" fill="${col}" stroke="#2b2b28" stroke-width=".6"/>`);
  add(`<rect x="${f(pile.x + 5)}" y="${f(pile.y + 5)}" width="${f(pile.w - 10)}" height="${f(pile.h - 10)}" rx="8" fill="none" stroke="#ffffff" stroke-width=".4" opacity=".18"/>`);
  for (let k = 0; k < 26; k++) {
    add(`<circle cx="${f(pile.x + 6 + rnd() * (pile.w - 12))}" cy="${f(pile.y + 6 + rnd() * (pile.h - 12))}" r="${f(.5 + rnd() * .8)}" fill="#000" opacity=".18"/>`);
  }
  add(`<text x="${f(pile.x + pile.w / 2)}" y="${f(pile.y + pile.h / 2 + 2)}" text-anchor="middle" class="place" style="font-size:5.2px">${esc(pile.label)}</text>`);
}

// elevated conveyor gallery
{
  const pts = BULK.conveyor;
  const d = 'M ' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ');
  add(`<path d="${d}" fill="none" stroke="#3a3a35" stroke-width="5" opacity=".35"/>`);
  add(`<path d="${d}" fill="none" stroke="#8b8578" stroke-width="2.6"/>`);
  add(`<path d="${d}" fill="none" stroke="#c9c2ae" stroke-width="1"/>`);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    for (let s = 0; s < len; s += 9) {
      const t = s / len, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      add(`<circle cx="${f(x)}" cy="${f(y)}" r=".8" fill="#5f5a4c" opacity=".7"/>`);
    }
  }
  add(`<g transform="translate(1980 398)"><text text-anchor="middle" class="small" style="font-size:4.8px">PRZENOŚNIK</text></g>`);
}

// hopper + loader + weighbridge
{
  const hp = BULK.hopper;
  add(`<rect x="${f(hp.x)}" y="${f(hp.y)}" width="${f(hp.w)}" height="${f(hp.h)}" fill="url(#quayHatch)" stroke="#5d5d57" stroke-width=".9"/>`);
  add(`<rect x="${f(hp.x + 6)}" y="${f(hp.y + 6)}" width="${f(hp.w - 12)}" height="${f(hp.h - 12)}" fill="#b9b3a3" stroke="#5d5d57" stroke-width=".6"/>`);
  add(`<text x="${f(hp.x + hp.w / 2)}" y="${f(hp.y - 3)}" text-anchor="middle" class="small" style="font-size:4.8px">ZSUWNIA</text>`);
}
{
  const l = BULK.loader;
  add(`<rect x="${f(l.x - 5)}" y="${f(l.y - 2.5)}" width="10" height="5" rx="1" fill="#d8b26a" stroke="#6d5a38" stroke-width=".5"/>`);
  add(`<rect x="${f(l.x - 2)}" y="${f(l.y - 1.2)}" width="3" height="2.4" fill="#4a4238"/>`);
}
{
  const wb = BULK.weighbridge;
  add(`<rect x="${f(wb.x)}" y="${f(wb.y)}" width="${f(wb.w)}" height="${f(wb.h)}" fill="#8b8f88" stroke="#4c4c46" stroke-width=".8"/>`);
  add(`<rect x="${f(wb.x)}" y="${f(wb.y)}" width="${f(wb.w)}" height="${f(wb.h)}" fill="url(#quayHatch)" opacity=".6"/>`);
  add(`<text x="${f(wb.x + wb.w + 3)}" y="${f(wb.y + wb.h / 2 + 1)}" class="small" style="font-size:4.6px">WAGA</text>`);
}

// ---------------------------------------------------------------- the BULKER
{
  add(`<polygon points="${HULL.pts.map((p) => `${f(p[0])},${f(p[1])}`).join(' ')}" fill="#33414d" stroke="#7b8b92" stroke-width="1.2"/>`);
  add(`<polygon points="${HULL.pts.map((p) => `${f(p[0])},${f(p[1])}`).join(' ')}" fill="none" stroke="#c7d2d4" stroke-width=".4" opacity=".5"/>`);
  // hatch covers
  for (const h of HATCHES) {
    add(`<rect x="${f(h.x)}" y="${f(h.y)}" width="${f(h.w)}" height="${f(h.h)}" fill="#6f7a7a" stroke="#39423f" stroke-width=".6"/>`);
    add(`<rect x="${f(h.x + 1.4)}" y="${f(h.y + 1.4)}" width="${f(h.w - 2.8)}" height="${f(h.h - 2.8)}" fill="none" stroke="#a8b2ae" stroke-width=".4"/>`);
    add(`<line x1="${f(h.x + 2)}" y1="${f(h.y + h.h / 2)}" x2="${f(h.x + h.w - 2)}" y2="${f(h.y + h.h / 2)}" stroke="#39423f" stroke-width=".4" opacity=".7"/>`);
  }
  // stern superstructure + funnel
  add(`<rect x="${f(SHIP.x - 9)}" y="-420" width="18" height="14" fill="#c9cfc9" stroke="#4c544f" stroke-width=".7"/>`);
  add(`<rect x="${f(SHIP.x - 4)}" y="-414" width="8" height="5" fill="#8a6f4e" stroke="#4c4c46" stroke-width=".5"/>`);
  add(`<circle cx="${f(SHIP.x)}" cy="-413" r="1.6" fill="#3c3c38"/>`);
  // centreline + bollards
  add(`<line x1="${SHIP.x}" y1="-402" x2="${SHIP.x}" y2="-186" stroke="#c7d2d4" stroke-width=".4" stroke-dasharray="3 4" opacity=".7"/>`);
  for (let yy = -416; yy < -186; yy += 10) {
    add(`<circle cx="${f(SHIP.x - 16)}" cy="${f(yy)}" r=".6" fill="#d8d2bd"/>`);
    add(`<circle cx="${f(SHIP.x + 16)}" cy="${f(yy)}" r=".6" fill="#d8d2bd"/>`);
  }
  add(`<g transform="translate(${f(SHIP.x)} -255) rotate(-90)"><text text-anchor="middle" style="fill:#dfe8e6;font:600 4.6px 'Segoe UI',Arial,sans-serif;letter-spacing:1px">MS BULKER</text></g>`);
  // vehicle gangway
  const g = GANGWAY.pts;
  const gd = 'M ' + g.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ');
  add(`<path d="${gd}" fill="none" stroke="#4c514d" stroke-width="${GANGWAY.width + 3}" stroke-linecap="round"/>`);
  add(`<path d="${gd}" fill="none" stroke="#9f9370" stroke-width="${GANGWAY.width}" stroke-linecap="round"/>`);
  for (let x = 2150; x <= 2246; x += 6) {
    add(`<line x1="${f(x)}" y1="-303.5" x2="${f(x)}" y2="-296.5" stroke="#e0c27a" stroke-width=".5" opacity=".85"/>`);
  }
  add(`<line x1="2150" y1="-307" x2="2246" y2="-307" stroke="#5b5346" stroke-width=".6"/>`);
  add(`<line x1="2150" y1="-293" x2="2246" y2="-293" stroke="#5b5346" stroke-width=".6"/>`);
  add(`<g transform="translate(${f(2192)} -312)"><text text-anchor="middle" class="small" style="font-size:4.8px">MOSTEK 0 → 6,5 m</text></g>`);
}

// ---------------------------------------------------------------- cranes
CRANES.forEach((c, i) => {
  const col = hex(c.color);
  add(`<line x1="${c.x + 12}" y1="${c.y + 8}" x2="${c.x + 46}" y2="${c.y + 38}" stroke="#0a1620" stroke-width="9" opacity=".35"/>`);
  add(`<rect x="${f(c.x - 13)}" y="${f(c.y - 12)}" width="26" height="24" fill="${col}" stroke="#5d5d57" stroke-width="1.4"/>`);
  add(`<rect x="${f(c.x - 9)}" y="${f(c.y - 8)}" width="18" height="16" fill="none" stroke="#2f2f2b" stroke-width=".8" opacity=".6"/>`);
  add(`<line x1="${c.x}" y1="${c.y}" x2="${c.x + 32}" y2="${c.y}" stroke="${col}" stroke-width="5"/>`);
  add(`<line x1="${c.x + 10}" y1="${c.y}" x2="${c.x + 32}" y2="${c.y}" stroke="#2f2f2b" stroke-width=".7" stroke-dasharray="2 2" opacity=".7"/>`);
  add(`<rect x="${c.x + 22}" y="${c.y - 5}" width="9" height="10" fill="#d0b45e" stroke="#5d5d57" stroke-width=".5"/>`);
  add(`<text x="${f(c.x - 13)}" y="${f(c.y + 18)}" class="small" style="font-size:4.8px">ŻURAW ${i + 1}${c.kind === 'grab-unloader' ? ' · chwytak' : ''}</text>`);
});

// ---------------------------------------------------------------- town layer
// helper: town house
let houseMinInWater = Infinity, houseWorst = null;
function house(x, y, ang, w = 10, h = 8, roof = pick(C.roof), tag = 'house') {
  const margin = Math.max(w, h) / 2 + 2;
  const dx = Math.max(WATER.minX - margin - x, 0), dy = 0;
  const clear = Math.min(Math.max(WATER.minX - margin - x, 0), 4);
  if (clear < houseMinInWater) { houseMinInWater = clear; houseWorst = { x, y }; }
  void dx; void dy;
  obstacle(x, y, w, h, ang, tag, true);
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<rect x="${f(-w / 2 + .7)}" y="${f(-h / 2 + .7)}" width="${f(w)}" height="${f(h)}" fill="#3a3428" opacity=".18"/>`);
  add(`<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" fill="${roof}" stroke="#4b3a2f" stroke-width=".45"/>`);
  add(`<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h / 2)}" fill="#fff" opacity=".12"/>`);
  add(`<line x1="${f(-w / 2)}" y1="0" x2="${f(w / 2)}" y2="0" stroke="#2b211a" stroke-width=".45" opacity=".5"/>`);
  add(`<rect x="${f(w * .18)}" y="${f(-h * .12)}" width="1.2" height="1.2" fill="#4a4238"/>`);
  add(`</g>`);
}
function tree(x, y, r = 2, tone = C.pine) {
  add(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${tone}" opacity=".92"/>`);
  add(`<circle cx="${f(x - r * .25)}" cy="${f(y - r * .25)}" r="${f(r * .55)}" fill="#5f7d4c" opacity=".7"/>`);
}
function bench(x, y, ang = 0) {
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${ang})"><rect x="-2.2" y="-0.6" width="4.4" height="1.2" fill="#8a6a4b" stroke="#5b4a36" stroke-width=".3"/></g>`);
}
function lamp(x, y) {
  add(`<circle cx="${f(x)}" cy="${f(y)}" r=".8" fill="#f0e6b8" stroke="#6d5a38" stroke-width=".3"/>`);
}

// north square: fish market, smokehouse, chapel, kiosk, parcel locker
add(`<rect x="1800" y="-448" width="330" height="86" fill="#cdc6b0" opacity=".45"/>`);
add(`<rect x="1800" y="-448" width="330" height="86" fill="none" stroke="#a39a80" stroke-width=".8" stroke-dasharray="5 4"/>`);
add(`<text x="1810" y="-441" class="place" style="font-size:5.4px;letter-spacing:1px">PLAC RYBACKI</text>`);

function market(x, y, w, h, label, fill, roof) {
  obstacle(x, y, w, h, 0, label, true);
  add(`<rect x="${f(x - w / 2 + 1)}" y="${f(y - h / 2 + 1)}" width="${f(w)}" height="${f(h)}" fill="#3a3428" opacity=".2"/>`);
  add(`<rect x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" fill="${fill}" stroke="#6c5c4c" stroke-width=".6"/>`);
  add(`<rect x="${f(x - w / 2 - .6)}" y="${f(y - h / 2 - .6)}" width="${f(w + 1.2)}" height="${f(h + 1.2)}" fill="none" stroke="${roof}" stroke-width="1.6"/>`);
  add(`<line x1="${f(x - w / 2)}" y1="${f(y)}" x2="${f(x + w / 2)}" y2="${f(y)}" stroke="${roof}" stroke-width=".6" opacity=".7"/>`);
  add(`<text x="${f(x)}" y="${f(y + 1.6)}" text-anchor="middle" style="fill:#3c3528;font:600 4.6px 'Segoe UI',Arial,sans-serif">${esc(label)}</text>`);
}
market(1965, -406, 44, 22, 'HALA RYBNĄ', '#e0d6be', '#7a6f62');
market(1890, -404, 26, 13, 'WĘDZARNIA', '#d8cbb2', '#8a5a3c');
market(2036, -403, 17, 11, 'KAPLICA', '#e6ddc8', '#6b4a3a');
// chapel cross
add(`<path d="M 2036 -410 L 2036 -415 M 2033.5 -412.5 L 2038.5 -412.5" stroke="#4a4034" stroke-width=".7"/>`);
// kiosk + parcel locker
market(1830, -430, 9, 5.5, 'KIOSK', '#d8d2c2', '#6d675f');
{
  const px = 2090, py = -430, pw = 5.5, ph = 3;
  obstacle(px, py, pw, ph, 0, 'PACZKOMAT', true);
  add(`<rect x="${f(px - pw / 2)}" y="${f(py - ph / 2)}" width="${f(pw)}" height="${f(ph)}" fill="#3c4a3c" stroke="#1f2a20" stroke-width=".4"/>`);
  add(`<rect x="${f(px - pw / 2 + .6)}" y="${f(py - ph / 2 + .5)}" width="${f(pw - 1.2)}" height="${f(ph - 1)}" fill="none" stroke="#c9d480" stroke-width=".25"/>`);
  add(`<text x="${f(px)}" y="${f(py + 5)}" text-anchor="middle" class="small" style="font-size:4.2px">PACZKOMAT</text>`);
}
// square trees, benches
for (const [tx, ty] of [[1812, -372], [1849, -370], [2010, -370], [2075, -371], [2115, -376], [1812, -432], [2060, -434]]) tree(tx, ty, 1.7 + rnd() * .6, pick([C.pine, '#46633a', '#547245']));
bench(1922, -366, 0);
bench(2000, -366, 0);
bench(2060, -366, 0);
// path from the yard lane into the square
add(`<rect x="1948" y="-362" width="6" height="10" fill="${C.road}" opacity=".9"/>`);

// marina fingers with moored sailboats
function sailboat(x, y, ang, len = 5.4) {
  const h = len * .34;
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<path d="M ${f(-len / 2)} 0 Q 0 ${f(-h / 2)} ${f(len / 2)} 0 Q 0 ${f(h / 2)} ${f(-len / 2)} 0 Z" fill="#f0ebdd" stroke="#5b5346" stroke-width=".35"/>`);
  add(`<line x1="0" y1="${f(-h / 2 + .3)}" x2="0" y2="${f(h / 2 - .3)}" stroke="#5b5346" stroke-width=".25" opacity=".7"/>`);
  add(`</g>`);
}
function fishingBoat(x, y, ang, len = 7.5) {
  const h = len * .36;
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`);
  add(`<path d="M ${f(-len / 2)} ${f(-h * .2)} Q 0 ${f(-h / 2)} ${f(len / 2)} 0 Q 0 ${f(h / 2)} ${f(-len / 2)} ${f(h * .2)} Z" fill="#dfe3e0" stroke="#46504e" stroke-width=".4"/>`);
  add(`<rect x="${f(-len * .18)}" y="${f(-h * .18)}" width="${f(len * .3)}" height="${f(h * .36)}" fill="#c9d0cc" stroke="#46504e" stroke-width=".3"/>`);
  add(`</g>`);
}
const MARINA_YS = [-130, -10, 110];
for (const my of MARINA_YS) {
  add(`<line x1="2204" y1="${my}" x2="2236" y2="${my}" stroke="#5e5646" stroke-width="4.2" stroke-linecap="round"/>`);
  add(`<line x1="2204" y1="${my}" x2="2236" y2="${my}" stroke="${C.timber}" stroke-width="2.6" stroke-linecap="round"/>`);
  for (let x = 2206; x <= 2234; x += 5) add(`<circle cx="${x}" cy="${my}" r=".55" fill="#4d4436"/>`);
  sailboat(2212, my - 3.6, 0, 4.4 + rnd());
  sailboat(2222, my - 3.6, 0, 4.2 + rnd());
  sailboat(2216, my + 3.6, 180, 4.4 + rnd());
  sailboat(2228, my + 3.6, 180, 4.2 + rnd());
}
add(`<g transform="translate(2244 40) rotate(-90)"><text text-anchor="middle" class="place" style="font-size:5.6px;letter-spacing:1px">PRZYSTAŃ JACHTOWA</text></g>`);
fishingBoat(2210, 230, 90);
fishingBoat(2216, 255, 90, 6.8);
fishingBoat(2210, -165, 90, 6.6);

// south mole + lighthouse
{
  const a = [2200, 488], b = [2380, 488];
  add(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#5f584a" stroke-width="8" stroke-linecap="round"/>`);
  add(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${C.stone}" stroke-width="5.5" stroke-linecap="round"/>`);
  for (let k = 0; k < 24; k++) {
    add(`<circle cx="${f(2204 + rnd() * 172)}" cy="${f(485 + rnd() * 6)}" r="${f(.4 + rnd() * .7)}" fill="#6e6757" opacity=".9"/>`);
  }
  const lx = 2380, ly = 488;
  for (let i = 0; i < 12; i++) {
    const ang = i * Math.PI / 6;
    add(`<line x1="${f(lx + Math.cos(ang) * 2.6)}" y1="${f(ly + Math.sin(ang) * 2.6)}" x2="${f(lx + Math.cos(ang) * 5.4)}" y2="${f(ly + Math.sin(ang) * 5.4)}" stroke="#c9a24a" stroke-width=".6" opacity=".6"/>`);
  }
  add(`<circle cx="${lx}" cy="${ly}" r="2.6" fill="#efe9dc" stroke="#8a3f2c" stroke-width=".9"/>`);
  add(`<circle cx="${lx}" cy="${ly}" r="1.2" fill="#b04a32"/>`);
  add(`<text x="${f(lx)}" y="${f(ly - 6)}" text-anchor="middle" class="place" style="font-size:5.4px">LATARNIA</text>`);
  add(`<g transform="translate(2290 495)"><text text-anchor="middle" class="small" style="font-size:4.6px">FALOCHRON</text></g>`);
}

// fishermen's row along the south edge
for (let i = 0; i < 8; i++) {
  const x = 1808 + i * 40;
  house(x, 486, 0, 9, 7, pick(C.roof), 'rybacka');
  if (i < 7) add(`<line x1="${x + 20}" y1="480" x2="${x + 20}" y2="492" stroke="${C.hedge}" stroke-width="1" stroke-dasharray="2.5 2"/>`);
}
add(`<text x="1965" y="477" text-anchor="middle" class="place" style="font-size:5.6px;letter-spacing:.8px">OSIEDLE RYBACKIE</text>`);

// quay promenade: trees, lamps, benches along the apron
{
  const craneYs = CRANES.map((c) => c.y);
  for (let y = -250; y <= 450; y += 40) {
    if (craneYs.some((cy) => Math.abs(cy - y) < 22) || Math.abs(y + 300) < 18) continue;
    tree(2164, y, 1.6 + rnd() * .7, pick([C.pine, '#46633a', '#547245']));
    if ((y / 40) % 2 === 0) bench(2158, y + 14, 90);
    else lamp(2158, y + 14);
  }
  add(`<line x1="2172" y1="-420" x2="2172" y2="470" stroke="#a39a80" stroke-width=".5" stroke-dasharray="4 5" opacity=".7"/>`);
  add(`<g transform="translate(2191 -120) rotate(-90)"><text text-anchor="middle" class="place" style="font-size:5.4px;letter-spacing:1px">PROMENADA NADWODNA</text></g>`);
}

// gate
{
  const gy = GATE.y;
  for (const px of GATE.posts) {
    add(`<rect x="${px - 4}" y="${gy - 14}" width="8" height="8" fill="#d7c58a" stroke="#6d5a38" stroke-width=".6"/>`);
    add(`<rect x="${px - 4}" y="${gy + 6}" width="8" height="8" fill="#d7c58a" stroke="#6d5a38" stroke-width=".6"/>`);
    add(`<line x1="${px}" y1="${gy - 10}" x2="${px + 26}" y2="${gy - 10}" stroke="#c94f3a" stroke-width="1.2"/>`);
    add(`<line x1="${px}" y1="${gy + 10}" x2="${px + 26}" y2="${gy + 10}" stroke="#c94f3a" stroke-width="1.2"/>`);
  }
  add(`<text x="1658" y="${gy - 22}" class="place" style="font-size:5.8px">BRAMA PORTU</text>`);
}

// ---------------------------------------------------------------- labels
function labelRot(x, y, text, ang, cls = 'street', size = null) {
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${ang})"><text text-anchor="middle" class="${cls}"${size ? ` style="font-size:${size}px"` : ''}>${esc(text)}</text></g>`);
}
labelRot(2137, 160, 'NABRZEŻE', -90);
labelRot(1654, 200, 'PORTOWA', -90);
labelRot(1725, -143, 'ŁĄCZNIK PÓŁNOCNY', 0, 'street', 5);
labelRot(1965, 372, 'TERMINAL KONTENEROWY', 0, 'street', 5.6);
labelRot(2320, -300, 'BULKER', 0, 'place', 6.6);
labelRot(1930, 320, 'POPRZECZNA', -90, 'street', 5);

// context road names
for (const r of GRID_WEST) {
  const name = r.at === -300 ? 'LEŚNA' : r.at === 0 ? 'WJAZDOWA' : r.at === 300 ? '' : '';
  if (name) add(`<text x="${VIEW.x + 6}" y="${r.at - 6}" class="street" style="font-size:5.4px">← ${name}</text>`);
}
add(`<text x="${VIEW.x + 6}" y="292" class="street" style="font-size:5.4px">← STARA WIEŚ</text>`);
add(`<text x="${ZONE.maxX - 8}" y="${WATER.minY + 14}" text-anchor="end" class="small">ZALEW · BASIN</text>`);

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
    ['road', 'street / yard road'],
    ['quay', 'quay apron'],
    ['water', 'harbour basin'],
    ['stack', 'container stack'],
    ['warehouse', 'warehouse / shed'],
    ['crane', 'portal crane'],
    ['ship', 'bulk carrier BULKER'],
    ['pile', 'bulk pile'],
    ['parking', 'parking'],
    ['pier', 'marina pier'],
    ['square', 'town square'],
    ['house', 'town house'],
    ['lighthouse', 'lighthouse'],
  ];
  let x = 14, y = 40;
  for (const [kind, label] of items) {
    if (kind === 'road') add(`<rect x="${x}" y="${y - 6}" width="18" height="5" fill="${C.road}"/>`);
    else if (kind === 'quay') add(`<rect x="${x}" y="${y - 6}" width="18" height="5" fill="${C.concrete}" stroke="${C.concreteLine}" stroke-width=".4"/>`);
    else if (kind === 'water') { add(`<rect x="${x}" y="${y - 8}" width="18" height="8" fill="${C.water}"/><path d="M ${x + 2} ${y - 4} q2 -1 4 0 t4 0 t4 0" stroke="${C.waterLine}" stroke-width=".8" fill="none"/>`); }
    else if (kind === 'stack') add(`<rect x="${x}" y="${y - 8}" width="14" height="7" fill="#3f6079" stroke="#2b2b28" stroke-width=".4"/>`);
    else if (kind === 'warehouse') add(`<rect x="${x}" y="${y - 8}" width="14" height="7" fill="#b7b5aa" stroke="#6d6a5e" stroke-width=".5"/>`);
    else if (kind === 'crane') { add(`<rect x="${x + 4}" y="${y - 8}" width="8" height="7" fill="#b36945"/>`); add(`<line x1="${x + 8}" y1="${y - 4.5}" x2="${x + 18}" y2="${y - 4.5}" stroke="#b36945" stroke-width="2"/>`); }
    else if (kind === 'ship') add(`<path d="M ${x + 7} ${y - 9} L ${x + 12} ${y - 7} L ${x + 12} ${y - 2} L ${x + 7} ${y} L ${x + 2} ${y - 2} L ${x + 2} ${y - 7} Z" fill="#33414d" stroke="#7b8b92" stroke-width=".5"/>`);
    else if (kind === 'pile') add(`<rect x="${x}" y="${y - 7}" width="14" height="6" rx="2.5" fill="#2c3134" stroke="#2b2b28" stroke-width=".4"/>`);
    else if (kind === 'parking') add(`<rect x="${x}" y="${y - 7}" width="14" height="6" fill="#a8a292" stroke="#857a5f" stroke-width=".5"/><line x1="${x + 4.5}" y1="${y - 7}" x2="${x + 4.5}" y2="${y - 1}" stroke="#efe9d6" stroke-width=".4"/><line x1="${x + 9.5}" y1="${y - 7}" x2="${x + 9.5}" y2="${y - 1}" stroke="#efe9d6" stroke-width=".4"/>`);
    else if (kind === 'pier') add(`<line x1="${x}" y1="${y - 4}" x2="${x + 18}" y2="${y - 4}" stroke="${C.timber}" stroke-width="3"/>`);
    else if (kind === 'square') add(`<rect x="${x}" y="${y - 8}" width="14" height="7" fill="#cdc6b0" stroke="#a39a80" stroke-width=".5" stroke-dasharray="2 1.5"/>`);
    else if (kind === 'house') add(`<rect x="${x}" y="${y - 8}" width="12" height="7" fill="${C.roof[0]}" stroke="#4b3a2f" stroke-width=".5"/><line x1="${x}" y1="${y - 4.5}" x2="${x + 12}" y2="${y - 4.5}" stroke="#2b211a" stroke-width=".5" opacity=".5"/>`);
    else if (kind === 'lighthouse') { add(`<circle cx="${x + 6}" cy="${y - 4}" r="3" fill="#efe9dc" stroke="#8a3f2c" stroke-width=".8"/>`); add(`<circle cx="${x + 6}" cy="${y - 4}" r="1.2" fill="#b04a32"/>`); }
    add(`<text x="${x + 26}" y="${y - 1}" class="legend">${label}</text>`);
    x += 150;
    if (x > W - PAD * 2 - 130) { x = 14; y += 22; }
  }
  add(`</g>`);
}

// ---------------------------------------------------------------- audits
// Rotated-rect distance from a point: the road must be wider than the gap.
function rectDist(px, py, o) {
  const dx = px - o.x, dy = py - o.y;
  const c = Math.cos(-o.a), s = Math.sin(-o.a);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.hypot(Math.max(Math.abs(lx) - o.w / 2, 0), Math.max(Math.abs(ly) - o.h / 2, 0));
}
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
const ROAD_LINES = PORT_ROADS.map((r) => ({ r, pts: sampleLine(r.pts) }));
const roadOverlaps = [];
let roadWorst = { gap: Infinity, o: null, r: null };
for (const o of OBSTACLES) {
  for (const { r, pts } of ROAD_LINES) {
    let min = Infinity;
    for (const [px, py] of pts) min = Math.min(min, rectDist(px, py, o));
    const gap = min - r.width / 2;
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

// Town layer must not sit inside existing port solids (sheds, stacks, piles...).
const REAL_SOLIDS = [
  ...STACKS.map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2, w: s.w, h: s.h, kind: s.id })),
  ...BUILDINGS.filter((b) => b.kind === 'warehouse' || b.kind === 'office')
    .map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h, kind: b.id })),
  ...BULK.piles.map((p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2, w: p.w, h: p.h, kind: p.id })),
  { x: BULK.hopper.x + 17, y: BULK.hopper.y + 17, w: 34, h: 34, kind: 'hopper' },
  ...PARKING.lots.map((l) => ({ x: l.x + l.w / 2, y: l.y + l.h / 2, w: l.w, h: l.h, kind: 'parking-' + l.id })),
];
const solidHits = [];
for (const o of OBSTACLES.filter((o) => o.town)) {
  for (const r of REAL_SOLIDS) {
    if (Math.abs(o.x - r.x) < (o.w + r.w) / 2 && Math.abs(o.y - r.y) < (o.h + r.h) / 2) {
      solidHits.push({ o, r });
    }
  }
}
if (solidHits.length) {
  for (const hit of solidHits.slice(0, 15)) {
    console.log(`  !! ${hit.o.kind} @ ${f(hit.o.x)},${f(hit.o.y)} overlaps ${hit.r.kind}`);
  }
  throw new Error(`${solidHits.length} town footprints overlap existing port structures`);
}

fs.writeFileSync(OUT, S.join('\n'), 'utf8');
check(`town houses clear of the water (worst @ ${f(houseWorst.x)},${f(houseWorst.y)})`, houseMinInWater, 0);
check(`nothing built on a road (closest: ${roadWorst.o.kind} to ${roadWorst.r.id})`, roadWorst.gap, 0);
check('town layer clear of existing port structures', solidHits.length ? 0 : 1, 1);
console.log(`wrote ${OUT} (${S.length} elements)`);
console.log('Port town layout checks');
for (const c of checks) console.log(`  OK ${f(c.value).padStart(5)} m  ${c.label}`);
