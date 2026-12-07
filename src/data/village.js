// Organic Stara Wieś, ported from docs/village-sketch.mjs (v2). Pure data + geometry
// helpers: the roads are flattened into world.js's FEATURE_ROADS like every other
// polyline, and the farmstead lots are filtered through houseFits() there.
// No Phaser imports so this can be validated headlessly.

export const VILLAGE_BOUNDS = { minX: 540, minY: 140, maxX: 1400, maxY: 580 };

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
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

function road(id, name, width, knots) {
  return { id, name, kind: 'grid', surface: 'road', width, pts: smooth(knots) };
}

// The main street is the only marked thoroughfare (width 9 with kind 'grid');
// everything else is an unmarked 5–7 m village lane. Rabsztyn–Czarny Las is the
// approach to the industrial hardstand and also carries width 9.
export const VILLAGE_ROADS = [
  road('zrodlena', 'Źródłana', 9, [[620, 300], [710, 304], [800, 313], [890, 325], [980, 339], [1100, 353]]),
  road('ogrodowa', 'Ogrodowa', 7, [[648, 226], [740, 220], [830, 228], [920, 240], [1010, 254], [1100, 266]]),
  road('sloneczna', 'Słoneczna', 7, [[620, 476], [720, 484], [820, 495], [920, 508], [1010, 520], [1100, 532]]),
  road('debowa-n', 'Dębowa', 7, [[600, 280], [592, 212], [600, 140]]),
  road('debowa-s', '', 7, [[600, 320], [596, 392], [620, 476]]),
  road('grabowa', 'Grabowa', 6.5, [[980, 339], [986, 276], [990, 196]]),
  road('dluga', 'Długa', 6.5, [[720, 484], [762, 424], [804, 366], [832, 234]]),
  road('lane-a', '', 5, [[892, 326], [904, 280], [902, 248]]),
  road('lane-b', '', 5, [[1044, 346], [1056, 306], [1054, 276]]),
  road('rabsztyn', 'Rabsztyn–Czarny Las', 9, [[1100, 353], [1190, 357], [1270, 373], [1370, 402]]),
  // Reconnects the industrial approach to the surviving eastern grid arm.
  road('rabsztyn-link', '', 9, [[1370, 402], [1370, 300]]),
];

// Long farmstead parcels perpendicular to each street: house at the front,
// barn/workshop deep in the plot, drive, hedge boundaries and a few fruit trees.
const FRONTAGES = [
  { id: 'zrodlena', from: 26, to: 455, step: 34, sides: [-1, 1], lotW: 30, lotD: 68,
    skip: [{ side: -1, a: 95, b: 200 }, { side: 1, a: 225, b: 300 }] },
  { id: 'ogrodowa', from: 24, to: 430, step: 33, sides: [1, -1], lotW: 27, lotD: 55,
    skip: [{ side: 1, a: 90, b: 175 }] },
  { id: 'sloneczna', from: 30, to: 450, step: 38, sides: [-1], lotW: 30, lotD: 52 },
  { id: 'dluga', from: 30, to: 245, step: 32, sides: [-1, 1], lotW: 26, lotD: 48 },
  { id: 'lane-a', from: 20, to: 52, step: 30, sides: [-1, 1], lotW: 23, lotD: 40 },
  { id: 'lane-b', from: 20, to: 52, step: 30, sides: [-1, 1], lotW: 23, lotD: 40 },
];

const HOUSE_COLORS = [0xb0876a, 0xc9b795, 0x9a7f66, 0xbfa48a, 0x8f8577];
const ROOF_COLORS = [0x6b4a3a, 0x7c5541, 0x54443c, 0x8a6a4b, 0x5d5148];
const TREE_TONES = [0x3d5730, 0x46633a, 0x354c28, 0x506b3d];

function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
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

export function villageProps(seed = 417) {
  const rnd = mulberry32(seed);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const buildings = [], hedges = [], trees = [];
  const roads = new Map(VILLAGE_ROADS.map((r) => [r.id, r]));

  for (const f of FRONTAGES) {
    const road = roads.get(f.id);
    for (let s = f.from; s <= f.to; s += f.step) {
      for (const side of f.sides) {
        if (f.skip && f.skip.some((k) => k.side === side && s >= k.a && s <= k.b)) continue;
        const p = along(road.pts, s + (rnd() - 0.5) * 4);
        const nx = -p.ty, ny = p.tx;
        const hw = 11 + rnd() * 5, hh = 9 + rnd() * 4;
        const bw = 10 + rnd() * 6, bh = 7 + rnd() * 4;
        const edge = road.width / 2 + 7;
        const houseOff = edge + hh / 2;
        const barnOff = edge + hh + 7 + bh / 2;
        const houseX = p.x + nx * side * houseOff, houseY = p.y + ny * side * houseOff;
        const barnX = p.x + nx * side * barnOff, barnY = p.y + ny * side * barnOff;
        const color = pick(HOUSE_COLORS), roof = pick(ROOF_COLORS);
        buildings.push({ x: houseX - hw / 2, y: houseY - hh / 2, w: hw, h: hh,
          color, roof, chimney: (s / f.step) % 3 === 0 && side === 1, village: true });
        buildings.push({ x: barnX - bw / 2, y: barnY - bh / 2, w: bw, h: bh,
          color: roof, roof: 0x3c322b, village: true });
        // Plot boundaries: two side hedges and a back hedge.
        const corner = (alongOff, acrossOff) => [
          p.x + p.tx * alongOff + nx * side * acrossOff,
          p.y + p.ty * alongOff + ny * side * acrossOff,
        ];
        const a1 = corner(-f.lotW / 2, edge - 3), a2 = corner(-f.lotW / 2, f.lotD);
        const b1 = corner(f.lotW / 2, edge - 3), b2 = corner(f.lotW / 2, f.lotD);
        hedges.push({ x1: a1[0], y1: a1[1], x2: a2[0], y2: a2[1] });
        hedges.push({ x1: a2[0], y1: a2[1], x2: b2[0], y2: b2[1] });
        hedges.push({ x1: b1[0], y1: b1[1], x2: b2[0], y2: b2[1] });
        for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
          const off = (rnd() - 0.5) * (f.lotW - 8);
          const deep = edge + hh + 12 + rnd() * (f.lotD - edge - hh - 16);
          const tx = p.x + p.tx * off + nx * side * deep;
          const ty = p.y + p.ty * off + ny * side * deep;
          trees.push({ x: tx, y: ty, r: 1.6 + rnd() * 1.4,
            tone: TREE_TONES[Math.floor(rnd() * TREE_TONES.length)], village: true });
        }
      }
    }
  }
  return { buildings, hedges, trees };
}

// Civic strip, church square, water tower and the industrial hardstand.
// The church keeps its own landmark type; the rest are ordinary buildings plus
// two flat yard pads rendered as landmarks.
export const VILLAGE_LANDMARKS = [
  { type: 'church', x: 886, y: 414 },
  { type: 'waterTower', x: 612, y: 336 },
  { type: 'hall', x: 720, y: 287, w: 22, h: 14 },
  { type: 'hall', x: 794, y: 269, w: 20, h: 13 },
  { type: 'hall', x: 766, y: 274, w: 18, h: 12 },
  { type: 'yard', x: 1176, y: 298, w: 104, h: 62 },
  { type: 'yard', x: 1176, y: 398, w: 104, h: 62 },
];

export const INDUSTRIAL_BUILDINGS = [
  { x: 1125, y: 270, w: 78, h: 34, color: 0xc07a5f, roof: 0xa4593f, industrial: true },
  { x: 1129, y: 321, w: 34, h: 18, color: 0xb9b5aa, roof: 0x8b8578, industrial: true },
  { x: 1120, y: 380, w: 34, h: 18, color: 0xaeb4ab, roof: 0x8b938b, industrial: true },
  { x: 1282, y: 419, w: 36, h: 22, color: 0xb9b5aa, roof: 0x8b8578, industrial: true },
];
