// Walk-in businesses in Stara Wieś. Pure data: the world builder turns these
// into collidable buildings, DriveScene draws signs and handles approach/E,
// and the build studio opens the matching tab. No Phaser here, so reach and
// door placement can be tested headlessly in test/places.mjs.

export const PLACES = [
  {
    id: 'garage', name: 'HOME GARAGE', sign: 'GARAGE', icon: 'G',
    x: 664, y: 397, w: 32, h: 22, door: { x: 680, y: 423 },
    radius: 14, tab: 'build',
    color: 0x9aa7b5, roof: 0x35506b, marker: 0x5ad1ff,
    note: 'Your own patch of the village. Builds, paint and the trip planner.',
  },
  {
    id: 'customs', name: 'CUSTOMS SHOP', sign: 'CUSTOMS', icon: 'C',
    x: 1229, y: 395, w: 30, h: 19, door: { x: 1244, y: 392 },
    radius: 14, tab: 'engine',
    color: 0xb09a7a, roof: 0x6b4a3a, marker: 0xffb020,
    note: 'Swaps and bolt-on parts. The engine list is scoped to your car.',
  },
  {
    id: 'dealer', name: 'DEALERSHIP', sign: 'DEALER', icon: 'D',
    x: 834, y: 535, w: 32, h: 22, door: { x: 850, y: 532 },
    radius: 15, tab: 'dealer',
    color: 0x9fb3a1, roof: 0x2f6b57, marker: 0x5ce08a,
    note: 'A forecourt of everything you do not own yet. Career buys happen here.',
  },
  {
    id: 'jobs', name: 'JOB BOARD', sign: 'WORK', icon: 'J',
    x: 885, y: 536, w: 26, h: 18, door: { x: 898, y: 562 },
    radius: 14, tab: 'jobs',
    color: 0xb9a7c9, roof: 0x514160, marker: 0xff7ad9,
    note: 'Hire hauls and taxi shifts. Paid by the job, not by a medal.',
  },
  {
    id: 'port-office', name: 'PORT OFFICE', sign: 'WORK', icon: 'J',
    x: 1740, y: 320, w: 26, h: 18, door: { x: 1753, y: 320 },
    radius: 16, tab: 'jobs',
    color: 0xb9a7c9, roof: 0x514160, marker: 0xff7ad9,
    note: 'The harbour dispatch desk. Yard jobs only — nothing that ends back in the port.',
  },
  {
    id: 'airfield-desk', name: 'AIRFIELD DESK', sign: 'WORK', icon: 'J',
    x: 130, y: -1020, w: 26, h: 18, door: { x: 143, y: -1020 },
    radius: 16, tab: 'jobs',
    color: 0xb9a7c9, roof: 0x514160, marker: 0xff7ad9,
    note: 'Muchowiec ground desk. Runs out to the countryside, never back to the apron.',
  },
];

export const placeById = (id) => PLACES.find((p) => p.id === id) ?? null;

// Nearest door within reach. `pad` lets a moving car keep the prompt for a
// moment while it rolls past, without widening the actual entry radius.
export function placeNear(x, y, pad = 0) {
  let best = null, bestDist = Infinity;
  for (const p of PLACES) {
    const d = Math.hypot(x - p.door.x, y - p.door.y);
    if (d <= p.radius + pad && d < bestDist) { best = p; bestDist = d; }
  }
  return best;
}

// Where a career shop puts you when you start a drive from its menu. A few
// metres off the door on the open side, clear of the building footprint.
export function spawnPoseFor(placeOrId) {
  const p = typeof placeOrId === 'string' ? placeById(placeOrId) : placeOrId;
  if (!p) return null;
  const south = p.door.y > p.y + p.h / 2;
  return {
    x: p.door.x,
    y: p.door.y + (south ? 8 : -8),
    heading: 0,
  };
}

// Where the player is put back when they leave: the same spot, on the same
// side of the car (or on foot), so walking into a shop changes nothing outside.
export function poseAt(actor) {
  if (!actor) return null;
  return {
    x: actor.x,
    y: actor.y,
    heading: actor.heading ?? 0,
    onFoot: !!actor.onFoot,
  };
}
