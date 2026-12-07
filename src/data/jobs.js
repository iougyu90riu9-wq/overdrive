// Repeatable paid work in career — distinct from the event book in career.js.
// Jobs have no medal, no best time and no first-clear bonus: the payout comes
// from the run itself. A job has exactly ONE finish waypoint and can be taken
// from one of three desks (village board, port office, airfield desk). Each
// desk has its own random board, rerolled after a job finished there. An offer
// never sends you back to the zone you picked it up in — no port → port runs.
// Pure data and pure functions, so test/jobs.mjs can validate it headlessly.

import { CRATES, crateById } from './cargo.js';
import { placeById } from './places.js';

// All nine manifests in Assets/delivery are available on every offer: one small
// crate, two/three/six/nine small, one/two/three medium, and one big crate.
export const ALL_CARGO = CRATES.map((c) => c.id);

// The three physical desks. Doors come from the walk-in places so the spawn
// pose, world sign and minimap marker all agree with the building the player
// actually walked into.
export const JOB_LOCATIONS = [
  { id: 'jobs', name: 'JOB BOARD', zone: 'village', door: placeById('jobs').door },
  { id: 'port-office', name: 'PORT OFFICE', zone: 'port', door: placeById('port-office').door },
  { id: 'airfield-desk', name: 'AIRFIELD DESK', zone: 'airfield', door: placeById('airfield-desk').door },
];

export const jobLocationById = (id) => JOB_LOCATIONS.find((l) => l.id === id) ?? JOB_LOCATIONS[0];

// The roof sign lives at the home garage: every taxi shift starts by fetching
// it before the first fare walks up.
export const SIGN_PICKUP = { ...placeById('garage').door, label: 'HOME GARAGE' };

// Named places where a fare can wait. Taxi work stays inside the desk's zone;
// the coordinates are all drivable landmarks, never runway or basin water.
export const TAXI_POINTS = {
  village: [
    { x: 886, y: 414, label: 'CHURCH SQUARE' },
    { x: 612, y: 336, label: 'WATER TOWER' },
    { x: 850, y: 532, label: 'DEALERSHIP' },
    { x: 898, y: 562, label: 'JOB BOARD' },
    { x: 1244, y: 392, label: 'CUSTOMS SHOP' },
  ],
  port: [
    { x: 1700, y: 300, label: 'PORT GATE' },
    { x: 1720, y: 180, label: 'VISITOR LOT' },
    { x: 1930, y: 0, label: 'CONTAINER YARD' },
    { x: 2145, y: 120, label: 'QUAY ROAD' },
    { x: 2145, y: -300, label: 'GANGWAY MOUTH' },
    { x: 1753, y: 320, label: 'PORT OFFICE' },
  ],
  airfield: [
    { x: 180, y: -1080, label: 'APRON' },
    { x: 250, y: -980, label: 'INPOST LOCKER' },
    { x: 42, y: -1045, label: 'AEROKLUB' },
    { x: 120, y: -970, label: 'HELIPAD' },
    { x: 143, y: -1020, label: 'AIRFIELD DESK' },
    { x: 260, y: -1070, label: 'FUEL BOWSER' },
  ],
};

export const JOBS = {
  'hire-lake-eggs': {
    id: 'hire-lake-eggs', name: 'Eggs for the Lake', type: 'hire',
    classId: 'any', base: 110, perKm: 24,
    cargo: ALL_CARGO,
    finish: { x: 1350, y: -150, label: 'THE LAKE', zone: 'lake' },
    brief: 'A crate of eggs to the lake. Nobody pays for cracked shells.',
  },
  'hire-feed-fields': {
    id: 'hire-feed-fields', name: 'Feed the Fields', type: 'hire',
    classId: 'any', base: 140, perKm: 26,
    cargo: ALL_CARGO,
    // The drop is different every time this job is offered.
    finishes: [
      { x: 1050, y: 750, label: 'NORTH FIELD', zone: 'fields' },
      { x: 900, y: 780, label: 'OLD TRACK', zone: 'fields' },
      { x: 1200, y: 720, label: 'EAST FIELD', zone: 'fields' },
      { x: 1300, y: 850, label: 'FAR FIELD', zone: 'fields' },
    ],
    brief: 'Sacks of feed out to the farm tracks. Both the load and the drop vary.',
  },
  'hire-airfield-parcel': {
    id: 'hire-airfield-parcel', name: 'Parcel to Muchowiec', type: 'hire',
    classId: 'any', base: 250, perKm: 18,
    cargo: ALL_CARGO,
    finish: { x: 250, y: -980, label: 'INPOST LOCKER', zone: 'airfield' },
    brief: 'A parcel north to the InPost locker. Mind the hangars on the apron.',
  },
  'hire-port-cargo': {
    id: 'hire-port-cargo', name: 'Spares for the Carrier', type: 'hire',
    classId: 'any', base: 400, perKm: 16,
    cargo: ALL_CARGO,
    finish: { x: 2278, y: -300, label: 'CARRIER DECK', zone: 'port' },
    brief: 'Spare parts east through the port gate and up the gangway. Long miles, good money.',
  },
  'hire-heavy-haul': {
    id: 'hire-heavy-haul', name: 'Tractor Haul', type: 'hire',
    classId: 'tractor', base: 220, perKm: 30,
    cargo: ALL_CARGO,
    finishes: [
      { x: 1050, y: 750, label: 'NORTH FIELD', zone: 'fields' },
      { x: 900, y: 780, label: 'OLD TRACK', zone: 'fields' },
      { x: 1200, y: 720, label: 'EAST FIELD', zone: 'fields' },
    ],
    brief: 'The rutted tracks reward wide belts and low gearing. Bring a tractor.',
  },
  'hire-star-haul': {
    id: 'hire-star-haul', name: 'Star Freight Run', type: 'hire',
    classId: 'truck', base: 320, perKm: 34,
    cargo: ALL_CARGO,
    finishes: [
      { x: 1350, y: -150, label: 'THE LAKE', zone: 'lake' },
      { x: 1050, y: 750, label: 'NORTH FIELD', zone: 'fields' },
      { x: 1200, y: 720, label: 'EAST FIELD', zone: 'fields' },
    ],
    brief: 'A proper lorry load: out to the lake or the farm tracks. Slow, steady, well paid.',
  },
  'taxi-rounds': {
    id: 'taxi-rounds', name: 'Taxi Rounds', type: 'taxi',
    classId: 'any', base: 45, perKm: 30, tipRate: 0.3, fares: [2, 3],
    brief: 'Fetch the roof sign at the home garage, then work two or three local fares. Smooth driving pays tips.',
  },
};

export const JOB_TYPES = ['hire', 'taxi'];
export const BOARD_SIZE = 3;

export const jobById = (id) => JOBS[id] ?? null;
export const jobsOfType = (type) => Object.values(JOBS).filter((j) => j.type === type);

export const finishOptions = (job) => job?.finishes ?? (job?.finish ? [job.finish] : []);

// A desk cannot offer a run that ends in its own zone: the harbour never sends
// a truck back into the harbour, nor the airfield back onto its own apron.
export function finishesFrom(job, location = JOB_LOCATIONS[0]) {
  return finishOptions(job).filter((p) => p.zone !== location.zone);
}

export function pickFinish(job, rng = Math.random, location = JOB_LOCATIONS[0]) {
  const options = finishesFrom(job, location);
  if (!options.length) return null;
  const n = Math.min(options.length - 1, Math.max(0, Math.floor(rng() * options.length)));
  return { ...options[n] };
}

// Each crate asset already depicts its quantity (three small, two medium, one
// big), so a manifest is a single crate id with its own pay and fragility.
export function pickCargo(job, rng = Math.random) {
  const options = job?.cargo ?? [];
  if (!options.length) return null;
  const n = Math.min(options.length - 1, Math.max(0, Math.floor(rng() * options.length)));
  return options[n];
}

// Taxi work is generated from named points in the desk's own zone. The first
// leg is always the trip to the garage for the roof sign; each fare then starts
// where the last one dropped, so the shift chains into a continuous route.
export function offersAt(job, location = JOB_LOCATIONS[0]) {
  if (!job) return false;
  if (job.type === 'taxi') return (TAXI_POINTS[location.zone]?.length ?? 0) >= 2;
  return finishesFrom(job, location).length > 0;
}

export function rollShift(job, location = JOB_LOCATIONS[0], rng = Math.random) {
  const points = TAXI_POINTS[location.zone] ?? TAXI_POINTS.village;
  const [lo, hi] = job.fares ?? [2, 3];
  const count = Math.min(points.length, lo + Math.floor(rng() * (hi - lo + 1)));
  const choose = (exclude) => {
    for (let tries = 0; tries < 12; tries++) {
      const p = points[Math.min(points.length - 1, Math.floor(rng() * points.length))];
      if (!exclude || Math.hypot(p.x - exclude.x, p.y - exclude.y) >= 60) return p;
    }
    return points[0];
  };
  const shift = [{ kind: 'sign', to: { ...SIGN_PICKUP } }];
  let from = null;
  for (let i = 0; i < count; i++) {
    const a = from ? { ...from } : { ...choose(null) };
    const to = { ...choose(a) };
    shift.push({ kind: 'fare', from: a, to, base: job.base, perKm: job.perKm });
    from = to;
  }
  return shift;
}

// Service starts at 100% for every passenger and decays with jerky driving,
// rough ground and sustained speed. Pure so a shift can be simulated headlessly.
export const COMFORT_RATES = {
  accelFree: 3.5, lateralFree: 4, speedFree: 22,
  accel: 0.02, lateral: 0.015, speed: 0.002, offroad: 0.03,
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function comfortTick(comfort, input = {}, dt = 1 / 60) {
  const r = COMFORT_RATES;
  const loss = (
    Math.max(0, Math.abs(input.accel ?? 0) - r.accelFree) * r.accel
    + Math.max(0, Math.abs(input.lateral ?? 0) - r.lateralFree) * r.lateral
    + Math.max(0, Math.abs(input.speed ?? 0) - r.speedFree) * r.speed
    + (input.offroad ? r.offroad : 0)
  ) * Math.max(0, dt ?? 0);
  return clamp01((comfort ?? 1) - loss);
}

export const IMPACT_COMFORT = [0.04, 0.09, 0.18, 0.32];
export function comfortImpact(comfort, level = 0) {
  const i = Math.max(0, Math.min(3, Math.round(level ?? 0)));
  return clamp01((comfort ?? 1) - IMPACT_COMFORT[i]);
}

export function farePayout(fare, result = {}) {
  const distance = Math.max(0, result.distance ?? 0);
  const time = Math.max(0, result.time ?? 0);
  const comfort = clamp01(result.comfort ?? 1);
  const fee = Math.round((fare.base ?? 0) + distance / 1000 * (fare.perKm ?? 0)
    + time * (fare.perSec ?? 0));
  const tip = Math.round(fee * (result.tipRate ?? 0.3) * comfort);
  return { fee, tip, total: fee + tip };
}

export function shiftPayout(shift, results = [], job = null) {
  const fares = (shift ?? []).filter((leg) => leg.kind === 'fare');
  let fee = 0, tip = 0;
  results.forEach((result, i) => {
    if (!fares[i]) return;
    const paid = farePayout(fares[i], { ...result, tipRate: job?.tipRate ?? 0.3 });
    fee += paid.fee;
    tip += paid.tip;
  });
  return { fee, tip, total: fee + tip };
}

// One waypoint only: the finish. The pickup is the desk's door.
export function jobRoute(job, finish = null, locationId = 'jobs') {
  const location = jobLocationById(locationId);
  const to = finish ?? pickFinish(job, Math.random, location)
    ?? { x: location.door.x, y: location.door.y, label: location.name };
  return {
    id: job.id, name: job.name,
    from: { ...location.door, label: location.name }, to: { ...to },
    waypoints: [[to.x, to.y]],
    note: job.brief,
  };
}

export function jobDistance(job, finish = null, locationId = 'jobs') {
  const location = jobLocationById(locationId);
  const to = finish ?? finishesFrom(job, location)[0] ?? finishOptions(job)[0];
  if (!to) return 0;
  return Math.hypot(to.x - location.door.x, to.y - location.door.y);
}

// A fraction of the fee survives a battered load; a lost load pays nothing.
export const CONDITION_FLOOR = 0.25;

export function jobPayout(job, result = {}) {
  if (!job) return 0;
  const condition = Math.max(0, Math.min(1, result.condition ?? 1));
  if (condition <= 0) return 0;
  const location = result.location ?? 'jobs';
  const distance = Math.max(0, result.distance
    ?? jobDistance(job, result.finish, location));
  const time = Math.max(0, result.time ?? 0);
  const crate = crateById(result.crate ?? job.cargo?.[0]);
  const fee = (job.base ?? 0) + (distance / 1000) * (job.perKm ?? 0)
    + time * (job.perSec ?? 0) + (crate?.pay ?? 0);
  return Math.round(fee * (CONDITION_FLOOR + (1 - CONDITION_FLOOR) * condition));
}

function makeOffer(job, location, locationId, rng) {
  const entry = { id: job.id, at: locationId };
  if (job.type === 'taxi') entry.shift = rollShift(job, location, rng);
  else {
    entry.finish = pickFinish(job, rng, location);
    entry.crate = pickCargo(job, rng);
  }
  return entry;
}

// One shuffled board per desk. The haul slots are random and exclude the job
// just finished, but taxi always has a slot so the work is never unreachable
// behind a bad roll. `rng` is injectable for tests.
export function rollBoard(rng = Math.random, excludeId = null, locationId = 'jobs') {
  const location = jobLocationById(locationId);
  const pool = Object.values(JOBS).filter((j) => j.id !== excludeId && offersAt(j, location));
  const taxi = pool.find((j) => j.type === 'taxi');
  const hauls = pool.filter((j) => j.type !== 'taxi');
  for (let i = hauls.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    [hauls[i], hauls[j]] = [hauls[j], hauls[i]];
  }
  const chosen = taxi ? [taxi] : [];
  chosen.push(...hauls.slice(0, BOARD_SIZE - chosen.length));
  return chosen.map((j) => makeOffer(j, location, locationId, rng));
}

// Older boards were rolled before taxi existed. Migration guarantees a taxi
// slot without throwing away the haul offers the player already had.
export function withTaxi(entries, locationId = 'jobs', rng = Math.random) {
  const list = [...(entries ?? [])];
  if (list.some((e) => jobById(e.id)?.type === 'taxi')) return list;
  const location = jobLocationById(locationId);
  const taxi = Object.values(JOBS).find((j) => j.type === 'taxi' && offersAt(j, location));
  if (!taxi) return list;
  const offer = makeOffer(taxi, location, locationId, rng);
  if (list.length >= BOARD_SIZE) list[list.length - 1] = offer;
  else list.push(offer);
  return list;
}

// Startup consistency check: each desk needs a door and work to offer, every
// haul needs a drop outside the desk's zone and a manifest, and the taxi needs
// its garage sign, fare pools and sensible fee rates.
export function jobsIssues() {
  const issues = [];
  const pointOk = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && !!p.label;
  if (!pointOk(SIGN_PICKUP)) issues.push('bad taxi sign pickup');
  for (const [zone, points] of Object.entries(TAXI_POINTS)) {
    if (points.length < 2 || !points.every(pointOk)) issues.push('bad taxi points: ' + zone);
  }
  for (const location of JOB_LOCATIONS) {
    const door = location.door;
    if (!door || !Number.isFinite(door.x) || !Number.isFinite(door.y)
      || !placeById(location.id)) {
      issues.push('bad job desk: ' + location.id);
    }
    if (!Object.values(JOBS).some((j) => offersAt(j, location))) {
      issues.push('no work at: ' + location.id);
    }
  }
  for (const job of Object.values(JOBS)) {
    if (!JOB_TYPES.includes(job.type)) issues.push('unknown type: ' + job.id);
    if (!Number.isFinite(job.base) || job.base <= 0) issues.push('missing base fee: ' + job.id);
    if (!Number.isFinite(job.perKm) || job.perKm < 0) issues.push('bad distance fee: ' + job.id);
    if (!job.brief) issues.push('missing brief: ' + job.id);
    if (job.type === 'taxi') {
      if (!Array.isArray(job.fares) || job.fares.length !== 2
        || !job.fares.every((n) => Number.isInteger(n) && n > 0)
        || job.fares[0] > job.fares[1]) issues.push('bad fare count: ' + job.id);
      if (!Number.isFinite(job.tipRate) || job.tipRate < 0 || job.tipRate > 1) {
        issues.push('bad tip rate: ' + job.id);
      }
      continue;
    }
    const options = finishOptions(job);
    if (!options.length) issues.push('no finish: ' + job.id);
    for (const p of options) {
      if (!pointOk(p)) issues.push('bad finish: ' + job.id);
      if (!p.zone) issues.push('finish without a zone: ' + job.id);
    }
    if (!job.cargo?.length) issues.push('no cargo: ' + job.id);
    for (const id of job.cargo ?? []) if (!crateById(id)) issues.push('unknown crate: ' + job.id + '/' + id);
  }
  return issues;
}
