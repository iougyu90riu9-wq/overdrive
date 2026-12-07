// Generates docs/stara-wies-revamp.svg — a top-down sketch of the proposed
// Stara Wieś revamp. Coordinates are game metres; no dependencies.
// Run: node docs/village-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('docs/stara-wies-revamp.svg');
const VB = { x: 520, y: 130, w: 900, h: 540 };
const S = [];
const add = (s) => S.push(s);
const f = (n) => Number(n).toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

const HOUSES = [0xb0876a, 0xc9b795, 0x9a7f66, 0xbfa48a, 0x8f8577].map(hex);
const ROOFS = [0x6b4a3a, 0x7c5541, 0x54443c, 0x8a6a4b, 0x5d5148].map(hex);
const ROAD = '#9f9370', SHOULDER = '#776d54', LANE = '#8b805f';
const GRASS = '#74814c', HEDGE = '#3d5730', TREE = '#46633a';
const DARK = '#2f3a26', CREAM = '#e8e2cf';

function rndFactory(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = rndFactory(73);
const pick = (a) => a[Math.floor(rnd() * a.length)];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const F = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [F(p0[0], p1[0], p2[0], p3[0]), F(p0[1], p1[1], p2[1], p3[1])];
}
function smooth(pts, per = 12) {
  const o = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < per; s++) o.push(catmull(p0, p1, p2, p3, s / per));
  }
  o.push(pts[pts.length - 1]);
  return o;
}
function along(pts, s) {
  const segs = []; let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1;
    segs.push({ dx, dy, l }); total += l;
  }
  let d = Math.max(0, Math.min(total, s));
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i];
    if (d <= g.l || i === segs.length - 1) {
      const t = g.l ? d / g.l : 0;
      return { x: pts[i][0] + g.dx * t, y: pts[i][1] + g.dy * t, tx: g.dx / g.l, ty: g.dy / g.l, total };
    }
    d -= g.l;
  }
}
const dOf = (pts) => 'M ' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ');

// ---------------------------------------------------------------- road network
const ROADS = [
  { id: 'zrodlena', name: 'Źródłana', w: 9, pts: [[600, 300], [690, 304], [780, 313], [870, 325], [960, 339], [1080, 353]] },
  { id: 'ogrodowa', name: 'Ogrodowa', w: 7, pts: [[628, 226], [720, 220], [810, 228], [900, 240], [990, 254], [1080, 266]] },
  { id: 'sloneczna', name: 'Słoneczna', w: 7, pts: [[600, 476], [700, 484], [800, 495], [900, 508], [990, 520], [1080, 532]] },
  { id: 'debowa', name: 'Dębowa', w: 7, pts: [[580, 280], [568, 212], [556, 150]] },
  { id: 'debowa-s', name: '', w: 7, pts: [[580, 320], [576, 392], [600, 476]] },
  { id: 'grabowa', name: 'Grabowa', w: 6.5, pts: [[960, 339], [966, 276], [970, 196]] },
  { id: 'dluga', name: 'Długa', w: 6.5, pts: [[700, 484], [742, 424], [784, 366], [812, 234]] },
  { id: 'lane-a', name: '', w: 5, pts: [[872, 326], [884, 280], [882, 248]] },
  { id: 'lane-b', name: '', w: 5, pts: [[1024, 346], [1036, 306], [1034, 276]] },
  { id: 'rabsztyn', name: 'Rabsztyn–Czarny Las', w: 9, pts: [[1080, 353], [1170, 357], [1250, 373], [1350, 402]] },
].map((r) => ({ ...r, smooth: smooth(r.pts) }));
const byId = (id) => ROADS.find((r) => r.id === id);

// ------------------------------------------------------------------ defs / base
add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" font-family="Segoe UI, Tahoma, sans-serif">`);
add(`<defs>
  <pattern id="cropV" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#929b52"/><line x1="1" y1="0" x2="1" y2="7" stroke="#78863f" stroke-width="2.2"/></pattern>
  <pattern id="cropH" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#a49b56"/><line x1="0" y1="1" x2="7" y2="1" stroke="#8b8145" stroke-width="2.2"/></pattern>
  <pattern id="wood" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#344d2b"/><circle cx="3" cy="4" r="3" fill="#3e5a33"/><circle cx="10" cy="10" r="3.4" fill="#2b4225"/></pattern>
  <pattern id="orchard" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#7d8b4a"/><circle cx="8" cy="8" r="3" fill="#4a6838"/></pattern>
</defs>`);
add(`<rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="${GRASS}"/>`);

function field(x, y, w, h, id) { add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})"/>`); }
function wood(x, y, rx, ry) { add(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#wood)"/>`); }

field(596, 138, 400, 62, 'cropV');
field(524, 210, 60, 190, 'cropH');
field(1000, 138, 160, 60, 'cropH');
field(620, 556, 380, 110, 'cropH');
field(1090, 556, 200, 110, 'cropV');
field(616, 196, 118, 30, 'orchard');
wood(1350, 190, 90, 74);
wood(1348, 470, 90, 130);
wood(540, 160, 52, 38);
// pond with a reed rim
add(`<ellipse cx="1252" cy="562" rx="66" ry="30" fill="#5c6e3c"/><ellipse cx="1252" cy="562" rx="60" ry="25" fill="#6f8d92"/><ellipse cx="1252" cy="562" rx="52" ry="20" fill="#87a3a3" opacity=".7"/>`);

// -------------------------------------------------------------------- roads
for (const r of ROADS) {
  add(`<path d="${dOf(r.smooth)}" fill="none" stroke="${SHOULDER}" stroke-width="${r.w + 3}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
for (const r of ROADS) {
  add(`<path d="${dOf(r.smooth)}" fill="none" stroke="${r.w >= 9 ? ROAD : LANE}" stroke-width="${r.w}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
// faint centre dashes on the two through-roads only
for (const id of ['zrodlena', 'rabsztyn']) {
  add(`<path d="${dOf(byId(id).smooth)}" fill="none" stroke="#c6bc9c" stroke-width="0.7" stroke-dasharray="12 12" opacity=".55"/>`);
}
// roundabout at the western approach
add(`<circle cx="580" cy="300" r="16" fill="none" stroke="${SHOULDER}" stroke-width="13"/>`);
add(`<circle cx="580" cy="300" r="16" fill="none" stroke="${ROAD}" stroke-width="9"/>`);
add(`<circle cx="580" cy="300" r="10" fill="#778950"/><circle cx="580" cy="300" r="5" fill="${HEDGE}"/>`);

// ---------------------------------------------------------------- farmsteads
function farmstead(road, s, side, lotW, lotD) {
  const p = along(road.smooth, s);
  const ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
  const hw = 11 + rnd() * 5, hd = 9 + rnd() * 4;
  const bw = 10 + rnd() * 6, bd = 7 + rnd() * 4;
  const edge = road.w / 2 + 7;
  const hy = side * (edge + hd / 2);
  const by = side * (edge + hd + 7 + bd / 2);
  const body = pick(HOUSES), roof = pick(ROOFS);
  add(`<g transform="translate(${f(p.x)} ${f(p.y)}) rotate(${f(ang)})">`);
  // plot boundary: two hedgerows and a back line
  add(`<path d="M ${f(-lotW / 2)} ${f(side * (edge - 3))} L ${f(-lotW / 2)} ${f(side * lotD)} L ${f(lotW / 2)} ${f(side * lotD)} L ${f(lotW / 2)} ${f(side * (edge - 3))}" fill="none" stroke="${HEDGE}" stroke-width="1.5" stroke-dasharray="5 4" opacity=".85"/>`);
  // driveway
  add(`<line x1="0" y1="${f(side * (road.w / 2))}" x2="0" y2="${f(side * (edge + hd))}" stroke="#c1b48f" stroke-width="2.6"/>`);
  // house + roof + ridge
  add(`<rect x="${f(-hw / 2)}" y="${f(hy - hd / 2)}" width="${f(hw)}" height="${f(hd)}" fill="${body}" stroke="#6c5c4c" stroke-width="0.6"/>`);
  add(`<rect x="${f(-hw / 2 - 0.7)}" y="${f(hy - hd / 2 - 0.7)}" width="${f(hw + 1.4)}" height="${f(hd + 1.4)}" fill="none" stroke="${roof}" stroke-width="2.2"/>`);
  add(`<line x1="${f(-hw / 2)}" y1="${f(hy)}" x2="${f(hw / 2)}" y2="${f(hy)}" stroke="${roof}" stroke-width="1.4" opacity=".8"/>`);
  // deep barn / workshop
  add(`<rect x="${f(-bw / 2)}" y="${f(by - bd / 2)}" width="${f(bw)}" height="${f(bd)}" fill="${roof}" stroke="#3c322b" stroke-width="0.6"/>`);
  add(`<line x1="${f(-bw / 2 + 2)}" y1="${f(by)}" x2="${f(bw / 2 - 2)}" y2="${f(by)}" stroke="#a58a70" stroke-width="0.8" opacity=".6"/>`);
  // orchard / tall trees at the back of the plot
  for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
    const tx = (rnd() - 0.5) * (lotW - 8), ty = side * (edge + hd + 12 + rnd() * (lotD - edge - hd - 16));
    add(`<circle cx="${f(tx)}" cy="${f(ty)}" r="${f(2 + rnd() * 1.4)}" fill="${rnd() > .5 ? TREE : '#5c7440'}" opacity=".9"/>`);
  }
  add(`</g>`);
}

function frontage(road, { from = 0, to, step, sides = [-1, 1], skip = [], lotW = 30, lotD = 64 }) {
  for (let s = from; s <= to; s += step) {
    for (const side of sides) {
      if (skip.some((k) => k.side === side && s >= k.a && s <= k.b)) continue;
      farmstead(road, s + (rnd() - .5) * 4, side, lotW + (rnd() - .5) * 6, lotD);
    }
  }
}

frontage(byId('zrodlena'), { from: 26, to: 455, step: 34, skip: [
  { side: -1, a: 95, b: 200 },   // civic cluster between Źródłana and Ogrodowa
  { side: 1, a: 225, b: 300 },   // church square
], lotD: 68 });
frontage(byId('ogrodowa'), { from: 24, to: 430, step: 33, sides: [1, -1], skip: [
  { side: 1, a: 90, b: 175 },    // keeps the civic strip open
], lotW: 27, lotD: 55 });
frontage(byId('sloneczna'), { from: 30, to: 450, step: 38, sides: [-1], lotW: 30, lotD: 52 });
frontage(byId('dluga'), { from: 30, to: 245, step: 32, sides: [-1, 1], lotW: 26, lotD: 48 });
for (const id of ['lane-a', 'lane-b']) {
  frontage(byId(id), { from: 20, to: byId(id).smooth.length ? 52 : 52, step: 30, sides: [-1, 1], lotW: 23, lotD: 40 });
}

// ------------------------------------------------------------------ landmarks
function civic(x, y, w, h, label, color = '#c3ad8d') {
  add(`<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="${color}" stroke="#6c5c4c" stroke-width="0.8"/>`);
  add(`<rect x="${x - w / 2 - 1}" y="${y - h / 2 - 1}" width="${w + 2}" height="${h + 2}" fill="none" stroke="#6b4a3a" stroke-width="2"/>`);
  add(`<text x="${x}" y="${y + 3}" text-anchor="middle" font-size="8" fill="#3a3528">${esc(label)}</text>`);
}
// civic cluster in the gap between the two parallel streets
civic(690, 266, 22, 14, 'sołtys');
civic(726, 270, 18, 12, 'sklep');
civic(762, 274, 20, 13, 'klub');
add(`<circle cx="690" cy="244" r="3" fill="${TREE}"/><circle cx="758" cy="250" r="3" fill="${TREE}"/>`);

// church + square just south of Źródłana
add(`<rect x="834" y="386" width="56" height="46" fill="#9aa48a" opacity=".65"/>`);
add(`<rect x="850" y="398" width="24" height="22" fill="#cbb99b" stroke="#6b4a3a" stroke-width="1"/>`);
add(`<rect x="859" y="384" width="7" height="14" fill="#b7a483" stroke="#6b4a3a" stroke-width="0.8"/>`);
add(`<path d="M862.5 380 L862.5 390 M859 384 L866 384" stroke="#4a4034" stroke-width="1.3"/>`);
add(`<text x="886" y="414" font-size="9" fill="#3a3528">kościół</text>`);
for (const [tx, ty] of [[840, 394], [878, 394], [840, 424], [878, 424]]) add(`<circle cx="${tx}" cy="${ty}" r="3.4" fill="${TREE}"/>`);

// water tower by the roundabout
add(`<circle cx="612" cy="336" r="7" fill="#9a9276" stroke="#5f5a4c" stroke-width="1"/><path d="M607 343 L609 350 M617 343 L615 350" stroke="#5f5a4c" stroke-width="1.4"/>`);

// industrial edge along Rabsztyn–Czarny Las
function shed(x, y, w, h, label, color = '#b7b1a2') {
  add(`<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="${color}" stroke="#6d6a5e" stroke-width="1"/>`);
  for (let i = 1; i < 6; i++) add(`<line x1="${x - w / 2 + (w / 6) * i}" y1="${y - h / 2}" x2="${x - w / 2 + (w / 6) * i}" y2="${y + h / 2}" stroke="#8b8578" stroke-width="0.8" opacity=".7"/>`);
  add(`<text x="${x}" y="${y + 3}" text-anchor="middle" font-size="9" fill="#33352f" font-weight="bold">${esc(label)}</text>`);
}
add(`<rect x="1112" y="256" width="104" height="62" fill="#9a9a8e" opacity=".55"/>`); // yard
shed(1164, 287, 78, 34, 'METALBOX', '#c07a5f');
shed(1146, 330, 34, 18, 'hala', '#b9b5aa');
add(`<path d="M1112 256 L1216 256 L1216 318 L1112 318 Z" fill="none" stroke="#6d6a5e" stroke-width="1" stroke-dasharray="6 4"/>`);
add(`<rect x="1096" y="344" width="12" height="5" fill="#d8d2bd" stroke="#6d6a5e" stroke-width="0.6"/>`); // parked truck
shed(1252, 412, 44, 26, 'serwis', '#aeb4ab');
shed(1300, 430, 36, 22, 'hala', '#b9b5aa');
add(`<text x="1170" y="374" font-size="9" fill="#3a3528">Rabsztyn–Czarny Las</text>`);

// -------------------------------------------------------------------- labels
function label(road, s, text, off = 9, size = 11) {
  const p = along(road.smooth, s);
  const ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
  const x = p.x - (-p.ty) * off, y = p.y - p.tx * off;
  add(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})"><text x="0" y="0" text-anchor="middle" font-size="${size}" fill="#413b2c" font-weight="600">${esc(text)}</text></g>`);
}
label(byId('zrodlena'), 150, 'Źródłana');
label(byId('ogrodowa'), 210, 'Ogrodowa', 9);
label(byId('sloneczna'), 250, 'Słoneczna', -9);
label(byId('debowa'), 60, 'Dębowa', 9);
label(byId('grabowa'), 70, 'Grabowa', 9);
label(byId('dluga'), 140, 'Długa', -9);
add(`<rect x="524" y="136" width="352" height="38" rx="3" fill="${CREAM}" opacity=".86"/>`);
add(`<text x="530" y="152" font-size="18" font-weight="700" fill="#2f3a26">Stara Wieś — revamp sketch</text>`);
add(`<text x="530" y="166" font-size="9.5" fill="#4a503c">inspired by the aerials · core village + industrial edge · 1 unit = 1 m</text>`);

// north arrow
add(`<g transform="translate(1380 176)"><circle r="16" fill="#e8e2cf" opacity=".8"/><path d="M0 -12 L4 5 L0 1 L-4 5 Z" fill="#3a3528"/><text x="0" y="-18" text-anchor="middle" font-size="9" fill="#3a3528">N</text></g>`);

// legend
add(`<g transform="translate(540 566)"><rect width="250" height="86" rx="4" fill="${CREAM}" opacity=".92" stroke="#8a846f"/>
<text x="10" y="16" font-size="10" font-weight="700" fill="#2f3a26">LEGEND</text>
<rect x="10" y="24" width="12" height="8" fill="${ROAD}"/><text x="28" y="32" font-size="9">main street / through road</text>
<rect x="10" y="39" width="12" height="8" fill="${LANE}"/><text x="28" y="47" font-size="9">village lane</text>
<rect x="10" y="54" width="12" height="8" fill="${HOUSES[0]}"/><text x="28" y="62" font-size="9">farmstead house</text>
<rect x="10" y="69" width="12" height="8" fill="${ROOFS[2]}"/><text x="28" y="77" font-size="9">deep barn / workshop</text>
<circle cx="156" cy="28" r="4" fill="${TREE}"/><text x="166" y="32" font-size="9">trees / orchard</text>
<path d="M156 47 L168 47" stroke="${HEDGE}" stroke-width="1.5" stroke-dasharray="4 3"/><text x="174" y="51" font-size="9">hedge / plot line</text>
<rect x="156" y="62" width="12" height="8" fill="#c07a5f"/><text x="174" y="70" font-size="9">industrial</text>
</g>`);

add(`</svg>`);
fs.writeFileSync(OUT, S.join('\n'), 'utf8');
console.log(`wrote ${OUT} (${S.length} elements)`);
