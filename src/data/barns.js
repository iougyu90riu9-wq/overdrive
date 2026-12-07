// Barn finds: hidden classic cars for career mode. A rumor points at a barn
// with a search circle; the car inside is rolled from the barn's tier pool and
// restored with parts delivered to the home garage. Pure data and queries, no
// Phaser and no career imports, so it stays cycle-free and headless-testable.
//
// A barn is an ordinary collidable building tagged with a barnId, exactly like
// PLACES: world generation, chunk culling and scenery response need no second
// physics path. Only career mode gives one a door prompt.

export const BARN_TIERS = {
  early: { id: 'early', name: 'Early finds', parts: 2, collector: 1500 },
  mid: { id: 'mid', name: 'Mid finds', parts: 3, collector: 3500 },
  late: { id: 'late', name: 'Late finds', parts: 4, collector: 7000 },
};

// Ordered chain: only the first unfound barn can be rumored, and it waits for
// requiresEvents cleared events. Coordinates are hand-picked clear spots
// (probe-verified against roads, houses, poles, trees and the test ring).
export const BARNS = [
  {
    id: 'barn-village-south', name: 'THE SOUTH FARMSTEAD', zone: 'STARA WIES',
    tier: 'early', requiresEvents: 0,
    x: 610, y: 570, w: 13, h: 9, door: { x: 607, y: 575 }, radius: 9,
    color: 0x8a6a4f, roof: 0x4f3d30,
  },
  {
    id: 'barn-fields-west', name: 'THE WEEDY FIELD BARN', zone: 'THE FIELDS',
    tier: 'early', requiresEvents: 2,
    x: -156, y: 745, w: 12, h: 9, door: { x: -142, y: 749 }, radius: 9,
    color: 0x7d6248, roof: 0x463a2e,
  },
  {
    id: 'barn-lake-north', name: 'THE LAKESIDE BOATHOUSE', zone: 'CHOMIAZ LAKE',
    tier: 'early', requiresEvents: 4,
    x: 1344, y: -265, w: 12, h: 9, door: { x: 1350, y: -253 }, radius: 9,
    color: 0x6f6550, roof: 0x3f4a44,
  },
  {
    id: 'barn-village-north', name: 'THE NORTH YARD', zone: 'STARA WIES',
    tier: 'mid', requiresEvents: 6,
    x: 715, y: 150, w: 12, h: 9, door: { x: 721, y: 162 }, radius: 9,
    color: 0x8a6a4f, roof: 0x4f3d30,
  },
  {
    id: 'barn-airfield-west', name: 'THE MUCHOWIEC SHED', zone: 'MUCHOWIEC AIRFIELD',
    tier: 'mid', requiresEvents: 8,
    x: -348, y: -816, w: 12, h: 9, door: { x: -333, y: -811 }, radius: 9,
    color: 0x707a72, roof: 0x3d4a4f,
  },
  {
    id: 'barn-port-yard', name: 'THE PORT SHED', zone: 'EAST PORT',
    tier: 'mid', requiresEvents: 10,
    x: 1782, y: -216, w: 12, h: 9, door: { x: 1788, y: -204 }, radius: 9,
    color: 0x7a6e5c, roof: 0x4a4038,
  },
  {
    id: 'barn-highway-south', name: 'THE HIGHWAY BARN', zone: 'SOUTH FIELDS',
    tier: 'late', requiresEvents: 12,
    x: 1344, y: 745, w: 12, h: 9, door: { x: 1350, y: 742 }, radius: 9,
    color: 0x6d5a44, roof: 0x3f332a,
  },
  {
    id: 'barn-north-field', name: 'THE OLD ROOKERY', zone: 'NORTH FIELD',
    tier: 'late', requiresEvents: 14,
    x: 144, y: -154, w: 12, h: 9, door: { x: 150, y: -142 }, radius: 9,
    color: 0x80705a, roof: 0x4a4034,
  },
];

// Random per tier, excluding what the player already owns. These are the
// characterful classics, not the F40 horizon car or modern machines.
export const BARN_POOLS = {
  early: [
    'trabant-601', 'beetle-1100', 'beetle-1200', 'beetle-1300',
    'fiat-500-nuova', 'fiat-500-d', 'fiat-500-f', 'fiat-500-r',
    'syrena-100', 'polonez-1300', 'golf-1100',
  ],
  mid: [
    'syrena-sport', 'mini-cooper', 'mini-cooper-998', 'mini-cooper-s-1071',
    'cappuccino', 'polonez-2000', 'golf-gti-1600', 'beetle-1600',
    'peel-p50', 'star-25', 'abarth-595', 'fiat-500-sport', 'land-cruiser-j40',
  ],
  late: [
    'oldsmobile-delta-88-town-sedan', 'oldsmobile-delta-88-w33',
    'c2p', 'c4p', 'mini-cooper-s-1275', 'abarth-695-ss',
    'land-cruiser-bj40', 'star-27',
  ],
};

// As-found paint: a weathered brown that no factory palette offers. It is
// forced onto an unrestored find and stays available afterwards as a preset.
export const PATINA_HEX = 0x7d6450;
export const PATINA_COLOR_ID = 'barn-patina';
export const PATINA_NAME = 'As Found';

// How wide the rumor circle is. The barn door itself uses each barn's radius.
export const BARN_SEARCH_RADIUS = 70;

// Condition rolled when a barn is opened, kept for the whole recovery:
// 'rough' catches after a long crank but limps; 'seized' never catches and has
// to be towed. Fifty-fifty, and the roll is persisted with the find.
export const BARN_CONDITIONS = ['rough', 'seized'];
export function rollBarnCondition(rng = Math.random) {
  return rng() < 0.5 ? 'rough' : 'seized';
}

// Each restoration crate is one roof-cargo delivery run to the home garage.
// Crate and source cycle so a four-crate project visits every desk.
export const PROJECT_CRATES = ['small-1', 'medium-1', 'small-2', 'medium'];
export const PROJECT_ROUTES = ['dealer-garage', 'port-garage', 'airfield-garage'];

export const barnById = (id) => BARNS.find((b) => b.id === id) ?? null;
export const barnTier = (barnOrId) => {
  const barn = typeof barnOrId === 'string' ? barnById(barnOrId) : barnOrId;
  return BARN_TIERS[barn?.tier] ?? null;
};
export const barnParts = (barnOrId) => barnTier(barnOrId)?.parts ?? 0;
export const collectorPayout = (barnOrId) => barnTier(barnOrId)?.collector ?? 0;
export const barnPool = (tier) => BARN_POOLS[tier] ?? [];

// Deterministic when handed a seeded rng; the caller persists the result.
export function rollBarnCar(tier, owned = [], rng = Math.random) {
  const pool = barnPool(tier).filter((id) => !owned.includes(id));
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

export const barnPartCrate = (index) => PROJECT_CRATES[index % PROJECT_CRATES.length];
export const barnPartRoute = (index) => PROJECT_ROUTES[index % PROJECT_ROUTES.length];

// Nearest barn door within reach. `pad` lets a rolling car keep the prompt a
// moment longer without widening the actual entry radius (same as placeNear).
export function barnNear(x, y, pad = 0) {
  let best = null, bestDist = Infinity;
  for (const b of BARNS) {
    const d = Math.hypot(x - b.door.x, y - b.door.y);
    if (d <= b.radius + pad && d < bestDist) { best = b; bestDist = d; }
  }
  return best;
}

// Structural checks only; the career test resolves pools against the roster
// and routes against the route table.
export function barnIssues() {
  const issues = [];
  const ids = new Set();
  for (const b of BARNS) {
    if (ids.has(b.id)) issues.push('duplicate barn: ' + b.id);
    ids.add(b.id);
    if (!BARN_TIERS[b.tier]) issues.push('unknown barn tier: ' + b.id);
    if (!(b.w > 0 && b.h > 0 && b.door && b.radius > 0)) issues.push('bad barn geometry: ' + b.id);
    if (b.door.x >= b.x && b.door.x <= b.x + b.w && b.door.y >= b.y && b.door.y <= b.y + b.h) {
      issues.push('barn door inside its walls: ' + b.id);
    }
  }
  for (const [tier, pool] of Object.entries(BARN_POOLS)) {
    if (!BARN_TIERS[tier]) issues.push('pool for unknown tier: ' + tier);
    if (!pool.length) issues.push('empty barn pool: ' + tier);
    if (new Set(pool).size !== pool.length) issues.push('duplicate car in barn pool: ' + tier);
  }
  if (!BARNS.length) issues.push('no barns');
  if (!PROJECT_CRATES.length || !PROJECT_ROUTES.length) issues.push('empty parts manifest');
  return issues;
}
