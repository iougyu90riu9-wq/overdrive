// Overdrive port district — east extension of the world (x 1650–2450).
// Pure data + queries so it can be validated headlessly (test/port.mjs).
// Rendering lives in DriveScene and MapScene; nothing here imports Phaser.
// The road grid deliberately stops at the old east edge (x = 1650): the only
// connection is the existing y = 300 stub, which continues into the gate.

export const ZONE = { minX: 1650, minY: -450, maxX: 2450, maxY: 500 };
export const WATER = { minX: 2200, minY: -450, maxX: 2450, maxY: 500 };

export const QUAY_ROAD = { id: 'port-quay', x: 2145, from: -420, to: 470, width: 14 };
export const APRON = { id: 'port-apron', width: 45, pts: [[2177.5, -430], [2177.5, 480]] };
export const SERVICE_X = 1662;

export const LANES = {
  ys: [-350, -250, -150, -50, 50, 150, 250, 350],
  x1: 1790, x2: 2150, width: 10,
};
export const CROSS_LANES = [
  { id: 'yard-cross-1', x: 1930, width: 10 },
  { id: 'yard-cross-2', x: 2085, width: 10 },
];
export const LINKS = [
  { id: 'shed-gap-link', y: -150, x1: SERVICE_X, x2: LANES.x1, width: 8 },
  { id: 'south-link', y: 392, x1: SERVICE_X, x2: QUAY_ROAD.x, width: 8 },
];
export const GATE = { x1: 1650, x2: 1790, y: 300, width: 12, posts: [1700] };

export const CRANES = [
  { id: 'crane-1', x: 2185, y: -320, color: 0xb36945, kind: 'grab-unloader' },
  { id: 'crane-2', x: 2185, y: -20, color: 0xb36945, kind: 'portal' },
  { id: 'crane-3', x: 2185, y: 280, color: 0x9aa1a3, kind: 'portal' },
];

export const SHIP = {
  id: 'bulk-carrier', x: 2265, y: -300, length: 244, beam: 34,
  name: 'BULK CARRIER', spriteWidthPx: 1200,
};
// Hull stations. The deck is the whole hull footprint, not just a centre strip:
// driving onto the rust shoulders must read as road, never as basin water.
const HULL_SIDE = SHIP.beam / 2;
const STERN_TAPER = 5, BOW_TAPER = 6, BOW_SHOULDER = 22, BOW_SIDE = 12;
const HULL_Y1 = SHIP.y - SHIP.length / 2, HULL_Y2 = SHIP.y + SHIP.length / 2;
// [x, y] outline, stern tip to bow tip and back, shared with the renderer so
// the painted hull cannot drift away from the drivable surface.
export const HULL = {
  pts: [
    [SHIP.x, HULL_Y1],
    [SHIP.x + HULL_SIDE, HULL_Y1 + STERN_TAPER],
    [SHIP.x + HULL_SIDE, HULL_Y2 - BOW_SHOULDER],
    [SHIP.x + BOW_SIDE, HULL_Y2 - BOW_TAPER],
    [SHIP.x, HULL_Y2],
    [SHIP.x - BOW_SIDE, HULL_Y2 - BOW_TAPER],
    [SHIP.x - HULL_SIDE, HULL_Y2 - BOW_SHOULDER],
    [SHIP.x - HULL_SIDE, HULL_Y1 + STERN_TAPER],
  ],
};
// Centreline stations for the elevation deck: [x, y, z, width]. Width 0 at the
// two tips reproduces the hull's pointed ends exactly.
export const DECK_PTS = [
  [SHIP.x, HULL_Y1, 6.5, 0],
  [SHIP.x, HULL_Y1 + STERN_TAPER, 6.5, SHIP.beam],
  [SHIP.x, HULL_Y2 - BOW_SHOULDER, 6.5, SHIP.beam],
  [SHIP.x, HULL_Y2 - BOW_TAPER, 6.5, BOW_SIDE * 2],
  [SHIP.x, HULL_Y2, 6.5, 0],
];
export const DECK = {
  x: SHIP.x, width: SHIP.beam, hatchWidth: 16,
  y1: HULL_Y1, y2: HULL_Y2, z: 6.5, pts: DECK_PTS,
};
// Raised hatch covers, shared by the renderer and the driving code. Crossing
// one gives a thud and rattles roof cargo; the 9 m strips either side are clean.
export const HATCHES = [-355, -300, -245].map((y, i) => ({
  id: `hatch-${i + 1}`,
  x: DECK.x - DECK.hatchWidth / 2,
  y, w: DECK.hatchWidth, h: 34,
}));
export function hatchAt(x, y, pad = 0) {
  return HATCHES.find((h) => x >= h.x - pad && x <= h.x + h.w + pad
    && y >= h.y - pad && y <= h.y + h.h + pad) ?? null;
}
// The first 40 m stays deliberately shallow: with the route's 18 m waypoint
// radius a car can arrive a little past the mouth and still be inside the
// 0.4 m deck-snap tolerance, instead of dropping into the water under the ramp.
// The ramp then climbs at <=12% and ends flush at the hull's near edge; it no
// longer runs under the carrier deck, so the two decks cannot fight over the car.
export const GANGWAY = {
  width: 12,
  pts: [
    [2145, -300, 0], [2185, -300, 0.8], [2220, -300, 3.3],
    [SHIP.x - HULL_SIDE, -300, 6.5],
  ],
};
// A wider, physics-only flared mouth over the first 40 m. It shares the
// gangway's 2% grade, so it never disagrees about height; it simply catches a
// car that turned in a little early or late. The visible 12 m ramp sits inside.
export const GANGWAY_FLARE = {
  width: 28,
  pts: [[2145, -300, 0], [2185, -300, 0.8]],
};
// Drivable decks for the elevation system. All sit in this isolated zone.
export const DECKS = [
  { id: 'ship-deck', width: DECK.width, pts: DECK.pts },
  { id: 'ship-gangway', width: GANGWAY.width, pts: GANGWAY.pts },
  { id: 'gangway-flare', width: GANGWAY_FLARE.width, pts: GANGWAY_FLARE.pts },
];

const STACK_SPANS = [[1800, 1915], [1945, 2065], [2105, 2130]];
const STACK_COLORS = [0x3f6079, 0x8d4c46, 0x4a6b5e, 0xb39a5e, 0x6a5b7a, 0x8a8f96];
// Collidable container blocks, one per lane gap and span.
export const STACKS = [];
for (let row = 0; row < LANES.ys.length - 1; row++) {
  for (let col = 0; col < STACK_SPANS.length; col++) {
    const [x1, x2] = STACK_SPANS[col];
    STACKS.push({
      id: `stack-${row + 1}-${col + 1}`,
      x: x1, y: LANES.ys[row] + 14, w: x2 - x1, h: LANES.ys[row + 1] - LANES.ys[row] - 28,
      kind: 'container-stack', color: STACK_COLORS[(row + col) % STACK_COLORS.length],
    });
  }
}

export const BUILDINGS = [
  { id: 'port-shed-a', x: 1675, y: -360, w: 95, h: 200, color: 0xb7b5aa, roof: 0x8e8d85, kind: 'warehouse' },
  { id: 'port-shed-b', x: 1675, y: -120, w: 95, h: 200, color: 0xb7b5aa, roof: 0x8e8d85, kind: 'warehouse' },
  { id: 'port-office', x: 1680, y: 330, w: 55, h: 50, color: 0xc4b59b, roof: 0x6b4a3a, kind: 'office' },
  ...STACKS,
  // Quay-edge barrier: solid except for the 20 m gap at the gangway mouth, so
  // a late turn slides along the apron instead of dropping into the basin.
  { id: 'quay-barrier-n', x: 2196, y: -430, w: 2, h: 116, color: 0x9a958a, roof: 0x5d5d57, kind: 'quay-barrier' },
  { id: 'quay-barrier-s', x: 2196, y: -286, w: 2, h: 774, color: 0x9a958a, roof: 0x5d5d57, kind: 'quay-barrier' },
];

export const PARKING = {
  service: { x: SERVICE_X, width: 8, y1: -410, y2: 470 },
  spurs: [-421, 139, 221, 467],
  lots: [
    { id: 'staff', x: 1678, y: -450, w: 92, h: 70, bayW: 12, bayH: 22, rows: [-448, -416], label: 'STAFF PARKING' },
    { id: 'visitor', x: 1678, y: 100, w: 92, h: 170, bayW: 12, bayH: 22, rows: [106, 148, 190, 232], label: 'VISITOR PARKING' },
    { id: 'trucks', x: 1678, y: 420, w: 92, h: 65, bayW: 14, bayH: 30, rows: [430], label: 'TRUCK PARKING' },
  ],
};

export const BULK = {
  piles: [
    { id: 'coal', x: 1800, y: 405, w: 95, h: 55, color: 0x2c3134, label: 'COAL' },
    { id: 'ore', x: 1915, y: 405, w: 95, h: 55, color: 0x6d453c, label: 'IRON ORE' },
    { id: 'manganese', x: 2030, y: 405, w: 95, h: 55, color: 0x8a6a4b, label: 'MANGANESE' },
  ],
  hopper: { x: 2158, y: -390, w: 34, h: 34 },
  conveyor: [[1847, 405], [2110, 405], [2175, 340], [2175, -365]],
  weighbridge: { x: 1765, y: 286, w: 25, h: 28 },
  loader: { x: 2170, y: 440 },
};

// Ready-to-spread FEATURE_ROADS entries. Every surface is resolved from the
// same polylines that draw it; the elevated gangway is a deck, not a road here.
export const PORT_ROADS = [
  { id: 'port-gate', kind: 'road', surface: 'quay', width: GATE.width, pts: [[GATE.x1, GATE.y], [GATE.x2, GATE.y]] },
  ...LANES.ys.map((y, i) => ({
    id: `yard-lane-${i + 1}`, kind: 'road', surface: 'quay', width: LANES.width,
    pts: [[LANES.x1, y], [LANES.x2, y]],
  })),
  ...CROSS_LANES.map((c) => ({
    id: c.id, kind: 'road', surface: 'quay', width: c.width, pts: [[c.x, -360], [c.x, 360]],
  })),
  ...LINKS.map((l) => ({
    id: l.id, kind: 'road', surface: 'quay', width: l.width, pts: [[l.x1, l.y], [l.x2, l.y]],
  })),
  { id: QUAY_ROAD.id, kind: 'road', surface: 'quay', width: QUAY_ROAD.width, pts: [[QUAY_ROAD.x, QUAY_ROAD.from], [QUAY_ROAD.x, QUAY_ROAD.to]] },
  { id: 'port-service', kind: 'road', surface: 'quay', width: PARKING.service.width, pts: [[SERVICE_X, PARKING.service.y1], [SERVICE_X, PARKING.service.y2]] },
  ...PARKING.spurs.map((y, i) => ({
    id: `parking-spur-${i + 1}`, kind: 'road', surface: 'quay', width: PARKING.service.width,
    pts: [[SERVICE_X, y], [PARKING.lots[0].x + 4, y]],
  })),
  { id: APRON.id, kind: 'apron', surface: 'apron', width: APRON.width, pts: APRON.pts },
];

export function inPort(x, y, pad = 0) {
  return x > ZONE.minX - pad && x < ZONE.maxX + pad
    && y > ZONE.minY - pad && y < ZONE.maxY + pad;
}

export function inWater(x, y, pad = 0) {
  return x > WATER.minX - pad && x < WATER.maxX + pad
    && y > WATER.minY - pad && y < WATER.maxY + pad;
}

// Only the water needs a surface override: every paved area is a FEATURE_ROAD,
// and the elevated deck/gangway are resolved by the elevation system.
export function surfaceAt(x, y) {
  if (!inPort(x, y)) return null;
  if (inWater(x, y)) return 'water';
  return null;
}

export function stackAt(id) {
  return STACKS.find((s) => s.id === id) ?? null;
}

export function laneNear(y, tol = LANES.width / 2 + 2) {
  return LANES.ys.find((ly) => Math.abs(ly - y) <= tol) ?? null;
}
