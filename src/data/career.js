// Career progression: profile persistence, a cash economy, the event book and
// class eligibility. Pure data and pure functions — no Phaser, no DOM — so the
// whole ladder can be validated headlessly in test/career.mjs.
//
// Ownership is by stable variant id, never by MODELS index: indices are
// append-only for old saved builds, ids survive roster edits. A career save is
// separate from the sandbox build slots (see CAREER_BUILDS_KEY in buildSlots).

import { MODELS } from './cars.js';
import { swapById } from './swaps.js';
import { TUNING_PARTS } from './tuning.js';
import { MODS, MOD_PRICES, buildVariant } from './mods.js';
import { crateById } from './cargo.js';
import { routeById } from './routes.js';
import {
  BARNS, BARN_CONDITIONS, barnById, barnPool, barnParts, collectorPayout, rollBarnCar,
  rollBarnCondition, barnPartCrate, barnPartRoute, barnIssues,
} from './barns.js';
import {
  JOBS, JOB_LOCATIONS, BOARD_SIZE, jobById, jobPayout, jobsIssues, rollBoard, withTaxi,
} from './jobs.js';

export const CAREER_KEY = 'od.career.v1';
export const MODE_KEY = 'od.mode.v1';
export const STARTING_CREDITS = 2500;
export const STARTER_VARIANT = '126-594';

const DRIVABLE = MODELS.filter((v) => !v.locked);
const IDS = new Set(DRIVABLE.map((v) => v.id));
export const MEDALS = ['finish', 'bronze', 'silver', 'gold'];
const RANK = { finish: 0, bronze: 1, silver: 2, gold: 3 };

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

// Hand-tuned rather than derived from hp: oddballs are worth more than their
// power suggests, and the F40 is the long-term horizon. Every drivable id has
// one entry so the dealership never shows a car without a price.
export const CAR_PRICES = {
  '126-594': 0,          // owned from the start
  '126p-652': 1800,
  '126-bis': 2400,
  'trabant-601': 2200,
  'fiat-500-nuova': 2000,
  'fiat-500-d': 2300,
  'fiat-500-f': 2600,
  'fiat-500-r': 2800,
  'fiat-500-sport': 6000,
  'abarth-595': 4500,
  'abarth-695-ss': 6500,
  'syrena-100': 3200,
  'syrena-sport': 9000,
  'mini-cooper': 5500,
  'mini-cooper-998': 5800,
  'mini-cooper-s-970': 8500,
  'mini-cooper-s-1071': 9000,
  'mini-cooper-s-1275': 11000,
  cappuccino: 12000,
  'cappuccino-ea21r-mt': 13500,
  'cappuccino-ea21r-at': 12500,
  'polonez-1300': 4200,
  'polonez-1500': 5500,
  'polonez-1500x': 6500,
  'polonez-2000': 7500,
  'ogar-ls': 9500,
  'fso-1100-coupe': 7000,
  'fso-1300-coupe': 8500,
  'fso-125p-coupe': 9000,
  'golf-1100': 4000,
  'golf-1500': 5000,
  'golf-gti-1600': 9500,
  'golf-gti-1800': 11000,
  'golf-cabrio': 10500,
  'beetle-1100': 3500,
  'beetle-1200': 3000,
  'beetle-1300': 3800,
  'beetle-1302': 4600,
  'beetle-1302-s': 6200,
  'beetle-1303': 6800,
  'beetle-1500-cabrio': 7500,
  'beetle-1303-cabrio': 9000,
  'beetle-1600': 5200,
  'beetle-1600i': 7000,
  'prius-xw10': 14000,
  'gm-ev1': 22000,
  'land-cruiser-j40': 18000,
  'land-cruiser-bj40': 16500,
  'fj40-f': 15000,
  'fj40-1979': 19000,
  'bj50-bandeirante': 17000,
  c2p: 28000,
  c4p: 32000,
  'star-25': 6800,
  'star-27': 8200,
  'zuk-a05': 4200,
  'zuk-a13': 5200,
  'zuk-a03': 3200,
  'zuk-a06b': 4800,
  'zuk-a07': 4600,
  'zuk-a13m': 4400,
  // Peel P50: originals are collectors; the revival is a new-build microcar.
  'peel-p50': 8000,
  'peel-p50-revival': 5000,
  'peel-p50-ev': 5500,
  // 1968 Oldsmobile Delta 88: the big American V8 is the premium of its group.
  'oldsmobile-delta-88-town-sedan': 9000,
  'oldsmobile-delta-88-holiday-sedan': 12000,
  'oldsmobile-delta-88-w33': 16000,
  'ferrari-f40': 120000,
};

// Swaps and bolt-ons are the other cash sinks: the customs shop charges for
// installation in career mode, while sandbox fits everything for free.
export const UPGRADE_PRICES = {
  ...MOD_PRICES, // functional performance parts, priced in the customs shop
  'bmw-k75': 1800, hayabusa: 4200, 'fire-1200': 2200,
  'honda-d16y2': 2600, 'vw-type4': 2400, 'subaru-ej22': 3000,
  'vw-18t-20v': 3400, 'vw-20-16v': 2800, 'vw-20-tsi': 3800,
  'vw-vr6-turbo': 5500, 'honda-b16': 3000,
  'rover-k18': 2800, 'opel-c20xe': 2900, 'opel-c25xe': 3600,
  'bmw-m52': 4000, 'mercedes-m111-kompressor': 4600,
  'honda-b16-500': 3000, 'subaru-ej25-500': 3800,
  'hayabusa-500': 4200, 'bmw-s1000rr-500': 5000,
  'honda-k20a2-mini': 4200, 'honda-b16-mini': 3200, 'yamaha-r1-mini': 4800,
  'honda-k20a2-cappuccino': 4200, 'hayabusa-cappuccino': 4600, 'gm-ecotec-cappuccino': 5200,
  'vw-type4-beetle': 2400, 'porsche-912-beetle': 3200,
  'subaru-ej22-beetle': 3000, 'subaru-ej25-beetle': 3800,
  'vw-18t-20v-beetle': 3400, 'hayabusa-beetle': 4200,
  'mazda-13b-beetle': 4600,
  '3f-lc40': 5200, '3fe-lc40': 5800, '1fz-lc40': 8500,
  '2b-lc40': 3800, '3b-lc40': 4200, '13bt-lc40': 6200,
  '14bt-lc40': 7000, '2h-lc40': 5600,
  'back-spoiler': 250, 'mini-wing': 400, louver: 300,
  'roof-spoiler': 350, 'roof-spoiler-ii': 400, grille: 250,
  flatbed: 400, // Star body option, fitted from the BOLT-ON PARTS tab
  tent: 300, // Żuk A-13 camping annex, fitted from the BOLT-ON PARTS tab
  // Oldsmobile Delta 88 swaps: period iron is cheap, the Hemi and the LS3 are not.
  'olds-diesel-57': 3000,
  'cadillac-500': 6500,
  'buick-455-stage1': 5200,
  'mopar-426-hemi': 9000,
  'chevy-ls3': 8500,
};

export const priceOf = (id) => CAR_PRICES[id] ?? UPGRADE_PRICES[id] ?? null;

// ---------------------------------------------------------------------------
// Classes and eligibility
// ---------------------------------------------------------------------------

const yearOf = (years = '') => Number(/\b(19|20)\d{2}\b/.exec(years)?.[0] ?? 0);

export const CLASSES = {
  any: { id: 'any', name: 'Open class', rules: {} },
  small: { id: 'small', name: 'Small cars', rules: { maxMass: 900, maxHp: 70 } },
  kei: { id: 'kei', name: 'Kei & microcars', rules: { maxMass: 750, maxCc: 660 } },
  maluch: {
    id: 'maluch', name: 'Fiat 126 family',
    rules: { ids: ['126-594', '126p-652', '126-bis'] },
  },
  beetle: {
    id: 'beetle', name: 'VW Beetle family',
    rules: { ids: ['beetle-1100', 'beetle-1200', 'beetle-1300', 'beetle-1302', 'beetle-1302-s',
      'beetle-1303', 'beetle-1303-cabrio', 'beetle-1500-cabrio',
      'beetle-1600', 'beetle-1600i'] },
  },
  'hot-hatch': {
    id: 'hot-hatch', name: 'Hot hatch',
    rules: { maxMass: 1000, minHp: 50, maxHp: 140 },
  },
  vintage: { id: 'vintage', name: 'Vintage', rules: { minYear: 1955, maxYear: 1985 } },
  tractor: { id: 'tractor', name: 'Tractors & half-tracks', rules: { types: ['tracked', 'halftrack'] } },
  truck: { id: 'truck', name: 'FSC Star lorries', rules: { ids: ['star-25', 'star-27'] } },
};

// A swap or a performance part changes power, mass and displacement, so class
// checks must run on the *built* car — a remapped 126 must not slip into a 60
// hp cup and a stripped-out lorry must not claim a small-car class.
export function effectiveSpec(model, swapId = null, modsCode = '', tuningCode = 'stock') {
  const v = buildVariant(model, swapId, modsCode, tuningCode);
  return {
    id: model.id, // family/ids rules use the body, not the engine
    hp: v.hp ?? 0,
    mass: v.mass ?? 0,
    cc: v.cc ?? 0,
    year: yearOf(model.years),
    type: model.physics?.type ?? 'car',
  };
}

export function specAllowed(spec, rules = {}) {
  if (rules.ids && !rules.ids.includes(spec.id)) return false;
  if (rules.types && !rules.types.includes(spec.type)) return false;
  if (rules.minMass != null && spec.mass < rules.minMass) return false;
  if (rules.maxMass != null && spec.mass > rules.maxMass) return false;
  if (rules.minHp != null && spec.hp < rules.minHp) return false;
  if (rules.maxHp != null && spec.hp > rules.maxHp) return false;
  if (rules.minCc != null && spec.cc < rules.minCc) return false;
  if (rules.maxCc != null && spec.cc > rules.maxCc) return false;
  if (rules.minYear && spec.year < rules.minYear) return false;
  if (rules.maxYear && spec.year > rules.maxYear) return false;
  return true;
}

export function eligible(model, classId = 'any', swapId = null, modsCode = '', tuningCode = 'stock') {
  const cls = CLASSES[classId];
  if (!cls || !model) return false;
  return specAllowed(effectiveSpec(model, swapId, modsCode, tuningCode), cls.rules);
}

// ---------------------------------------------------------------------------
// Event book
// ---------------------------------------------------------------------------

// Trial/cup scores are best-lap seconds (lower is better). Delivery scores a
// run on cargo condition plus time over par (higher is better). Targets were
// checked against the headless autopilot lap in test/sim.mjs; a 126 laps in
// ~31 s, so the shakedown's 34 s gold is reachable but not a gift.
export const EVENTS = [
  {
    id: 'trial-shakedown', name: 'Maluch Shakedown', type: 'trial',
    classId: 'small', laps: 3, metric: 'bestLap',
    targets: { gold: 34, silver: 40, bronze: 50 },
    payout: { gold: 800, silver: 550, bronze: 350, finish: 150 },
    firstClear: 250, requires: [],
    brief: 'Three laps of the ring in something small. Bring it home clean.',
  },
  {
    id: 'trial-open', name: 'Overdrive Open', type: 'trial',
    classId: 'any', laps: 3, metric: 'bestLap',
    targets: { gold: 30, silver: 36, bronze: 45 },
    payout: { gold: 900, silver: 600, bronze: 400, finish: 180 },
    firstClear: 300, requires: ['trial-shakedown'],
    brief: 'Anything goes. The ring does not care what you paid for it.',
  },
  {
    id: 'cup-maluch', name: 'Maluch Cup', type: 'cup',
    classId: 'maluch', laps: 4, metric: 'bestLap',
    targets: { gold: 33, silver: 39, bronze: 48 },
    payout: { gold: 900, silver: 600, bronze: 380, finish: 160 },
    firstClear: 300, requires: ['trial-shakedown'],
    brief: 'Three generations of the little rear-engined fighter.',
  },
  {
    id: 'cup-beetle', name: 'Beetle Cup', type: 'cup',
    classId: 'beetle', laps: 4, metric: 'bestLap',
    targets: { gold: 39, silver: 45, bronze: 55 },
    payout: { gold: 1000, silver: 650, bronze: 400, finish: 170 },
    firstClear: 300, requires: ['trial-shakedown'],
    brief: 'Nine air-cooled Käfer on the ring. Lift-off oversteer is part of the deal.',
  },
  {
    id: 'cup-kei', name: 'Kei Challenge', type: 'cup',
    classId: 'kei', laps: 4, metric: 'bestLap',
    targets: { gold: 33, silver: 39, bronze: 48 },
    payout: { gold: 950, silver: 650, bronze: 400, finish: 170 },
    firstClear: 300, requires: ['cup-maluch'],
    brief: 'Under 660 cc and 750 kg. The Cappuccino is not cheating.',
  },
  {
    id: 'cup-hot-hatch', name: 'Hot Hatch Cup', type: 'cup',
    classId: 'hot-hatch', laps: 5, metric: 'bestLap',
    targets: { gold: 31, silver: 37, bronze: 46 },
    payout: { gold: 1200, silver: 800, bronze: 500, finish: 220 },
    firstClear: 400, requires: ['trial-open'],
    brief: 'The GTI, the Cappuccino and the quick Abarths.',
  },
  {
    id: 'cup-vintage', name: 'Vintage Trophy', type: 'cup',
    classId: 'vintage', laps: 5, metric: 'bestLap',
    targets: { gold: 33, silver: 39, bronze: 49 },
    payout: { gold: 1200, silver: 800, bronze: 500, finish: 220 },
    firstClear: 400, requires: ['trial-open'],
    brief: 'Built before 1986. Drum brakes and all.',
  },
  {
    id: 'trial-tractor', name: 'Tractor Trial', type: 'trial',
    classId: 'tractor', laps: 3, metric: 'bestLap',
    targets: { gold: 55, silver: 66, bronze: 82 },
    payout: { gold: 1300, silver: 900, bronze: 550, finish: 240 },
    firstClear: 400, requires: ['cup-kei'],
    brief: 'Clutch-and-brake steering on the ring. Treat the belts kindly.',
  },
  {
    id: 'delivery-village-lake', name: 'Eggs to the Lake', type: 'delivery',
    classId: 'any', route: 'village-lake', parTime: 150,
    targets: { gold: 0.9, silver: 0.75, bronze: 0.5 },
    payout: { gold: 1100, silver: 750, bronze: 500, finish: 200 },
    firstClear: 350, requires: ['trial-open'],
    brief: 'Stara Wieś to the lake. No bumps, no heroics.',
  },
  {
    id: 'delivery-ring-fields', name: 'Field Delivery', type: 'delivery',
    classId: 'any', route: 'ring-fields', parTime: 190,
    targets: { gold: 0.9, silver: 0.75, bronze: 0.5 },
    payout: { gold: 1300, silver: 900, bronze: 600, finish: 240 },
    firstClear: 400, requires: ['delivery-village-lake'],
    brief: 'Across the fields on the rutted tracks. The load is fragile.',
  },
  {
    id: 'delivery-airfield', name: 'Airfield Supply Run', type: 'delivery',
    classId: 'any', route: 'dealer-airfield', parTime: 280,
    targets: { gold: 0.9, silver: 0.75, bronze: 0.5 },
    payout: { gold: 1600, silver: 1100, bronze: 700, finish: 280 },
    firstClear: 500, requires: ['delivery-ring-fields'],
    brief: 'All the way north to the InPost locker at Muchowiec. Mind the hangars.',
  },
  {
    id: 'sprint-runway', name: 'Runway Sprint', type: 'sprint',
    classId: 'any', route: 'runway-sprint',
    targets: { gold: 26, silver: 34, bronze: 48 },
    payout: { gold: 1500, silver: 1000, bronze: 650, finish: 250 },
    firstClear: 500, requires: ['delivery-airfield'],
    brief: 'One runway, 05L to 23R. Flat out from the threshold — no second chance.',
  },
  {
    id: 'delivery-port', name: 'Cargo to the Carrier', type: 'delivery',
    classId: 'any', route: 'dealer-port', parTime: 360,
    targets: { gold: 0.9, silver: 0.75, bronze: 0.5 },
    payout: { gold: 2000, silver: 1400, bronze: 900, finish: 350 },
    firstClear: 600, requires: ['sprint-runway'],
    brief: 'All the way east, through the port gate and up the gangway onto the bulker.',
  },
  {
    id: 'trial-port-containers', name: 'Container Yard Dash', type: 'trial',
    classId: 'any', laps: 3, metric: 'bestLap', track: 'port-containers',
    targets: { gold: 55, silver: 68, bronze: 85 },
    payout: { gold: 1400, silver: 950, bronze: 600, finish: 250 },
    firstClear: 450, requires: ['delivery-port'],
    brief: 'Three laps around the container stacks. The cranes do not move — you should.',
  },
  {
    id: 'trial-bulker-deck', name: 'Bulker Deck Run', type: 'trial',
    classId: 'any', laps: 4, metric: 'bestLap', track: 'bulker-deck',
    targets: { gold: 28, silver: 35, bronze: 45 },
    payout: { gold: 1600, silver: 1100, bronze: 700, finish: 280 },
    firstClear: 500, requires: ['trial-port-containers'],
    brief: 'Four laps on the carrier deck. The hatches bite and the sea does not forgive.',
  },
  {
    id: 'sprint-port-apron', name: 'Port Apron Sprint', type: 'sprint',
    classId: 'any', route: 'port-apron-sprint',
    targets: { gold: 18, silver: 24, bronze: 32 },
    payout: { gold: 1200, silver: 800, bronze: 500, finish: 200 },
    firstClear: 400, requires: ['delivery-port'],
    brief: 'South to north along the port apron. Keep it straight and keep it dry.',
  },
  {
    id: 'trial-airfield-apron', name: 'Apron Hot Laps', type: 'trial',
    classId: 'any', laps: 3, metric: 'bestLap', track: 'airfield-apron',
    targets: { gold: 32, silver: 40, bronze: 52 },
    payout: { gold: 1300, silver: 900, bronze: 550, finish: 230 },
    firstClear: 450, requires: ['sprint-runway'],
    brief: 'Laps around the Muchowiec apron. Give way to nothing — there are no planes today.',
  },
  {
    id: 'trial-village-streets', name: 'Stara Wieś Street Race', type: 'trial',
    classId: 'any', laps: 3, metric: 'bestLap', track: 'village-streets',
    targets: { gold: 30, silver: 37, bronze: 48 },
    payout: { gold: 1100, silver: 750, bronze: 480, finish: 200 },
    firstClear: 350, requires: ['trial-open'],
    brief: 'Źródłana, Grabowa, Ogrodowa and Długa — tight village lanes, no shortcuts through the farmsteads.',
  },
  {
    id: 'sprint-village-dash', name: 'Village Dash', type: 'sprint',
    classId: 'any', route: 'village-dash',
    targets: { gold: 16, silver: 22, bronze: 30 },
    payout: { gold: 900, silver: 600, bronze: 380, finish: 160 },
    firstClear: 300, requires: ['trial-open'],
    brief: 'A flat-out sprint through Stara Wieś main street. Short, loud, over before you blink.',
  },
  {
    id: 'delivery-star-haul', name: 'Star Haul to the Carrier', type: 'delivery',
    classId: 'truck', route: 'dealer-port', parTime: 430,
    targets: { gold: 0.9, silver: 0.75, bronze: 0.5 },
    payout: { gold: 2600, silver: 1800, bronze: 1100, finish: 420 },
    firstClear: 700, requires: ['delivery-port'],
    brief: 'A load for the bulker, and only a Star is big enough. Mind the 7.17 axle on the gangway.',
  },
];

export const eventById = (id) => EVENTS.find((e) => e.id === id) ?? null;

export function isUnlocked(profile, event) {
  return !!event && (event.requires ?? []).every((id) => !!profile.results[id]);
}

export function eligibleForEvent(profile, model, event, swapId = null, modsCode = '', tuningCode = 'stock') {
  return !!model && owns(profile, model.id) && isUnlocked(profile, event)
    && eligible(model, event.classId, swapId, modsCode, tuningCode);
}

// Jobs are open from the start: no prerequisite chain, only the car you drive
// and the class the work asks for. Keeping this separate from isUnlocked()
// stops a job from ever inheriting the event ladder.
export function eligibleForJob(profile, model, job, swapId = null, modsCode = '', tuningCode = 'stock') {
  return !!model && !!job && owns(profile, model.id)
    && eligible(model, job.classId, swapId, modsCode, tuningCode);
}

// ---------------------------------------------------------------------------
// Scoring and payouts
// ---------------------------------------------------------------------------

export function rateResult(event, result = {}) {
  if (!event) return 'finish';
  const targets = event.targets ?? {};
  if (event.type === 'delivery') {
    const condition = result.condition ?? 0;
    const time = result.time ?? Infinity;
    const slack = { gold: 1, silver: 1.15, bronze: 1.35 };
    for (const medal of ['gold', 'silver', 'bronze']) {
      if (condition >= (targets[medal] ?? 1) && time <= event.parTime * slack[medal]) {
        return medal;
      }
    }
    return 'finish';
  }
  // Sprint scores raw elapsed seconds, lower is better, same as a lap.
  if (event.type === 'sprint') {
    const time = result.time ?? Infinity;
    for (const medal of ['gold', 'silver', 'bronze']) {
      if (time <= (targets[medal] ?? Infinity)) return medal;
    }
    return 'finish';
  }
  const value = result.bestLap ?? result.time ?? Infinity;
  for (const medal of ['gold', 'silver', 'bronze']) {
    if (value <= (targets[medal] ?? Infinity)) return medal;
  }
  return 'finish';
}

export const payoutFor = (event, medal) => event?.payout?.[medal] ?? event?.payout?.finish ?? 0;

const resultValue = (event, result) => event?.type === 'delivery'
  ? (result.condition ?? 0)
  : (result.bestLap ?? result.time ?? Infinity);

export function betterResult(event, previous, next) {
  const a = previous?.medal ?? 'finish';
  const b = next?.medal ?? 'finish';
  const medal = RANK[b] > RANK[a] ? b : a;
  const oldValue = previous?.best ?? (event?.type === 'delivery' ? -Infinity : Infinity);
  const value = resultValue(event, next);
  const best = event?.type === 'delivery'
    ? Math.max(oldValue, value) : Math.min(oldValue, value);
  return { medal, best, runs: (previous?.runs ?? 0) + 1 };
}

// ---------------------------------------------------------------------------
// Profile persistence and purchases
// ---------------------------------------------------------------------------

// Barn finds keep their own ledger: which barn holds what, restoration
// projects by car id, and which finds are already restored.
export const freshBarns = () => ({ finds: {}, projects: {}, restored: [] });

export const freshProfile = () => ({
  v: 1,
  credits: STARTING_CREDITS,
  owned: [STARTER_VARIANT],
  upgrades: [],
  results: {},
  // Jobs keep their own ledger: event results are a medal ladder, jobs are
  // repeatable income. Each desk has its own random set of offers.
  jobs: {
    earned: 0, counts: {},
    boards: Object.fromEntries(JOB_LOCATIONS.map((l) => [l.id, rollBoard(Math.random, null, l.id)])),
  },
  barns: freshBarns(),
});

const pointOk = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const validLeg = (leg) => leg && (leg.kind === 'sign'
  ? pointOk(leg.to)
  : leg.kind === 'fare' && pointOk(leg.from) && pointOk(leg.to));
const validOffer = (entry) => entry && jobById(entry.id)
  && (entry.crate == null || crateById(entry.crate))
  && (entry.at == null || JOB_LOCATIONS.some((l) => l.id === entry.at))
  && (Array.isArray(entry.shift)
    ? entry.shift.length >= 2 && entry.shift.every(validLeg)
    : pointOk(entry.finish));

const validBoard = (b) => Array.isArray(b) && b.length <= BOARD_SIZE && b.every(validOffer);

const validJobs = (j) => !!j && typeof j === 'object' && !Array.isArray(j)
  && Number.isInteger(j.earned) && j.earned >= 0
  && !!j.counts && typeof j.counts === 'object' && !Array.isArray(j.counts)
  && Object.entries(j.counts).every(([id, n]) => jobById(id)
    && Number.isInteger(n) && n >= 0)
  && (j.board == null || validBoard(j.board))
  && (j.boards == null || (typeof j.boards === 'object' && !Array.isArray(j.boards)
    && Object.values(j.boards).every(validBoard)));

// A find is either a car (now owned) or a collector payout, never both. A
// project belongs to a found car, and a restored car cannot still be a project.
const validBarns = (b) => {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return false;
  if (!b.finds || typeof b.finds !== 'object' || Array.isArray(b.finds)) return false;
  if (!b.projects || typeof b.projects !== 'object' || Array.isArray(b.projects)) return false;
  if (!Array.isArray(b.restored)) return false;
  const foundCars = new Set();
  for (const [id, f] of Object.entries(b.finds)) {
    if (!barnById(id) || !f || typeof f !== 'object') return false;
    const hasCar = typeof f.car === 'string' && IDS.has(f.car);
    const hasCredits = Number.isInteger(f.credits) && f.credits > 0;
    if (hasCar === hasCredits) return false;
    if (hasCar && f.condition != null && !BARN_CONDITIONS.includes(f.condition)) return false;
    if (hasCar && f.recovered != null && typeof f.recovered !== 'boolean') return false;
    if (hasCar) foundCars.add(f.car);
  }
  for (const [car, p] of Object.entries(b.projects)) {
    if (!IDS.has(car) || !foundCars.has(car) || !p || !barnById(p.barn)) return false;
    if (!Number.isInteger(p.delivered) || p.delivered < 0 || p.delivered > barnParts(p.barn)) return false;
  }
  return b.restored.every((id) => typeof id === 'string' && foundCars.has(id) && !b.projects[id]);
};

// Old barn ledgers predate the recovery stage: a car that already has a
// project was recovered, one without is still waiting at its barn.
export function normalizeBarns(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return freshBarns();
  const finds = {};
  for (const [id, f] of Object.entries(b.finds ?? {})) {
    if (!f || typeof f !== 'object') continue;
    if (typeof f.car === 'string') {
      finds[id] = {
        car: f.car,
        condition: BARN_CONDITIONS.includes(f.condition) ? f.condition : 'rough',
        recovered: typeof f.recovered === 'boolean' ? f.recovered : !!b.projects?.[f.car],
      };
    } else if (Number.isInteger(f.credits) && f.credits > 0) {
      finds[id] = { credits: f.credits };
    }
  }
  const projects = {};
  for (const [car, p] of Object.entries(b.projects ?? {})) {
    if (p && barnById(p.barn)) {
      projects[car] = { barn: p.barn, delivered: Number.isInteger(p.delivered) ? p.delivered : 0 };
    }
  }
  const foundCars = new Set(Object.values(finds).map((f) => f.car).filter(Boolean));
  return {
    finds, projects,
    restored: (Array.isArray(b.restored) ? b.restored : []).filter((id) => foundCars.has(id)),
  };
}

function validProfile(p) {
  return !!p && Number.isInteger(p.v) && p.v === 1
    && Number.isInteger(p.credits) && p.credits >= 0
    && Array.isArray(p.owned) && p.owned.every((id) => typeof id === 'string' && IDS.has(id))
    && p.owned.includes(STARTER_VARIANT)
    && Array.isArray(p.upgrades) && p.upgrades.every((id) => typeof id === 'string' && id in UPGRADE_PRICES)
    && !!p.results && typeof p.results === 'object' && !Array.isArray(p.results)
    && Object.entries(p.results).every(([id, r]) => eventById(id)
      && r && MEDALS.includes(r.medal) && Number.isFinite(r.best) && r.best > 0)
    && (p.jobs == null || validJobs(p.jobs))
    && (p.barns == null || validBarns(p.barns));
}

function defaultStore() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function loadProfile(store = defaultStore()) {
  const fresh = freshProfile();
  if (!store) return fresh;
  try {
    const raw = store.getItem(CAREER_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    if (!validProfile(parsed)) return fresh;
    // Migrate the single old village board into one board per desk, and fill
    // any missing desk, without touching cash, cars or event results.
    const saved = parsed.jobs ?? {};
    const boards = {};
    for (const location of JOB_LOCATIONS) {
      const legacy = location.id === 'jobs' ? saved.board : null;
      const source = Array.isArray(saved.boards?.[location.id]) ? saved.boards[location.id]
        : Array.isArray(legacy) ? legacy : rollBoard(Math.random, null, location.id);
      boards[location.id] = withTaxi(source.map((e) => ({
        ...e, at: location.id,
        crate: crateById(e.crate) ? e.crate : (jobById(e.id)?.cargo?.[0] ?? 'small'),
      })), location.id);
    }
    return {
      ...parsed,
      jobs: { earned: saved.earned ?? 0, counts: saved.counts ?? {}, boards },
      // Old saves predate barn finds: fill the ledger without touching cash,
      // cars, upgrades or event results.
      barns: normalizeBarns(parsed.barns),
    };
  } catch { return fresh; }
}

export function saveProfile(profile, store = defaultStore()) {
  if (!validProfile(profile)) return loadProfile(store);
  try { store?.setItem(CAREER_KEY, JSON.stringify(profile)); } catch { /* blocked or full */ }
  return profile;
}

export function resetProfile(store = defaultStore()) {
  const fresh = freshProfile();
  try { store?.setItem(CAREER_KEY, JSON.stringify(fresh)); } catch { /* ignored */ }
  return fresh;
}

// The mode lives outside both profiles: switching it never mixes cash or
// ownership between sandbox and career.
export function loadMode(store = defaultStore()) {
  try {
    const raw = store?.getItem(MODE_KEY);
    return raw === 'career' ? 'career' : 'sandbox';
  } catch { return 'sandbox'; }
}

export function saveMode(mode, store = defaultStore()) {
  const value = mode === 'career' ? 'career' : 'sandbox';
  try { store?.setItem(MODE_KEY, value); } catch { /* ignored */ }
  return value;
}

export const owns = (profile, id) => !!profile?.owned?.includes(id);
export const hasUpgrade = (profile, id) => !!profile?.upgrades?.includes(id);

// Roster rows the career shops will actually let you select: the dealership
// exists to sell unowned cars, the garage and customs shop only work on cars
// you already have. Sandbox skips this rule entirely.
export function shopAllows(profile, shop, variantId) {
  return shop === 'dealer' ? true : owns(profile, variantId);
}

// Purchases are pure: the caller decides when to save. That keeps a failed buy
// from writing anything and makes every rule testable without a fake clock.
export function buyCar(profile, id) {
  const price = CAR_PRICES[id];
  if (price == null || !IDS.has(id)) return { ok: false, error: 'unknown', profile };
  if (owns(profile, id)) return { ok: false, error: 'owned', profile };
  // A found car waiting at its barn is already spoken for.
  if (pendingRecovery(profile)?.car === id) return { ok: false, error: 'reserved', profile };
  if (profile.credits < price) return { ok: false, error: 'funds', profile };
  return {
    ok: true, price,
    profile: { ...profile, credits: profile.credits - price, owned: [...profile.owned, id] },
  };
}

export function buyUpgrade(profile, id) {
  const price = UPGRADE_PRICES[id];
  if (price == null) return { ok: false, error: 'unknown', profile };
  if (hasUpgrade(profile, id)) return { ok: false, error: 'owned', profile };
  if (profile.credits < price) return { ok: false, error: 'funds', profile };
  return {
    ok: true, price,
    profile: { ...profile, credits: profile.credits - price, upgrades: [...profile.upgrades, id] },
  };
}

export function awardEvent(profile, event, result) {
  if (!event || !isUnlocked(profile, event)) return { ok: false, error: 'locked', profile };
  const medal = rateResult(event, result);
  const firstClear = !profile.results[event.id];
  const payout = payoutFor(event, medal) + (firstClear ? (event.firstClear ?? 0) : 0);
  return {
    ok: true, medal, payout, firstClear,
    profile: {
      ...profile,
      credits: profile.credits + payout,
      results: { ...profile.results, [event.id]: betterResult(event, profile.results[event.id], { ...result, medal }) },
    },
  };
}

// Job payouts never write to results: replaying a run only changes the wallet
// and the work ledger. A lost load still counts as a completed job at €0.
export function awardJob(profile, job, result = {}) {
  if (!job) return { ok: false, error: 'unknown', profile };
  const payout = Math.max(0, Math.round(result.payout ?? jobPayout(job, result)));
  const jobs = profile.jobs ?? freshProfile().jobs;
  const location = result.location ?? 'jobs';
  const boards = { ...(jobs.boards ?? {}) };
  // Only the desk you worked rerolls, and never immediately re-offers the job
  // you just finished there. The other two desks keep their offers.
  boards[location] = rollBoard(Math.random, job.id, location);
  return {
    ok: true, payout,
    profile: {
      ...profile,
      credits: profile.credits + payout,
      jobs: {
        earned: jobs.earned + payout,
        counts: { ...jobs.counts, [job.id]: (jobs.counts[job.id] ?? 0) + 1 },
        boards,
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Barn finds
// ---------------------------------------------------------------------------

export const barnsOf = (profile) => profile?.barns ?? freshBarns();

export function barnFindFor(profile, variantId) {
  for (const [barnId, f] of Object.entries(barnsOf(profile).finds)) {
    if (f?.car === variantId) return barnById(barnId);
  }
  return null;
}
export const isBarnFind = (profile, variantId) => !!barnFindFor(profile, variantId);
export const isUnrestoredBarnFind = (profile, variantId) => !!profile?.barns?.projects?.[variantId];

// The rumor chain: the first unfound barn, once enough events are cleared.
// Returning null means no rumor yet, which keeps exactly one search active.
// A car waiting to be recovered also holds the chain: you finish the last
// find before hearing about the next one.
export function activeBarn(profile) {
  if (pendingRecovery(profile)) return null;
  const cleared = Object.keys(profile?.results ?? {}).length;
  const finds = barnsOf(profile).finds;
  for (const barn of BARNS) {
    if (finds[barn.id]) continue;
    return cleared >= (barn.requiresEvents ?? 0) ? barn : null;
  }
  return null;
}

// A car found but not yet brought home: it sits in its barn, unfinished.
export function pendingRecovery(profile) {
  for (const barn of BARNS) {
    const f = barnsOf(profile).finds[barn.id];
    if (f?.car && !f.recovered) {
      return { barnId: barn.id, barn, car: f.car, condition: f.condition ?? 'rough' };
    }
  }
  return null;
}

// Claim the barn: roll from its tier pool, excluding owned cars, and roll how
// badly it has fared. An exhausted pool pays a collector instead of handing
// out a duplicate. The find is written into the save immediately by the
// caller, so there is no reroll. The car joins the garage only after recovery.
export function findBarn(profile, barnId, rng = Math.random) {
  const barn = barnById(barnId);
  if (!barn || activeBarn(profile)?.id !== barnId) return { ok: false, error: 'locked', profile };
  const car = rollBarnCar(barn.tier, profile.owned, rng);
  const barns = barnsOf(profile);
  if (!car) {
    const credits = collectorPayout(barn);
    return {
      ok: true, car: null, credits, barn,
      profile: {
        ...profile, credits: profile.credits + credits,
        barns: { ...barns, finds: { ...barns.finds, [barnId]: { credits } } },
      },
    };
  }
  const condition = rollBarnCondition(rng);
  return {
    ok: true, car, condition, credits: 0, barn,
    profile: {
      ...profile,
      barns: {
        ...barns,
        finds: { ...barns.finds, [barnId]: { car, condition, recovered: false } },
      },
    },
  };
}

// Bring the wreck home: it joins the garage and its restoration project opens.
// Called when the car limps into the garage or the tow reaches it.
export function recoverBarnCar(profile, barnId) {
  const pending = pendingRecovery(profile);
  if (!pending || pending.barnId !== barnId) return { ok: false, error: 'none', profile };
  const barns = barnsOf(profile);
  const f = barns.finds[barnId];
  const owned = profile.owned.includes(f.car) ? profile.owned : [...profile.owned, f.car];
  const projects = barns.projects[f.car] ? barns.projects
    : { ...barns.projects, [f.car]: { barn: barnId, delivered: 0 } };
  return {
    ok: true, car: f.car, barn: pending.barn, condition: f.condition ?? 'rough',
    profile: {
      ...profile, owned,
      barns: {
        ...barns,
        finds: { ...barns.finds, [barnId]: { ...f, recovered: true } },
        projects,
      },
    },
  };
}

export function restorationFee(variantId) {
  const price = CAR_PRICES[variantId] ?? 3000;
  return Math.max(150, Math.round((price * 0.1) / 50) * 50);
}

// One project by car id: the barn it came from, the parts still to fetch and
// the next crate/route a delivery run would carry.
export function barnProject(profile, variantId) {
  const p = profile?.barns?.projects?.[variantId];
  if (!p) return null;
  const barn = barnById(p.barn);
  const total = barnParts(barn);
  return {
    car: variantId, barn, barnId: p.barn, delivered: p.delivered, total,
    crate: barnPartCrate(p.delivered), route: barnPartRoute(p.delivered),
    fee: restorationFee(variantId), restored: false,
  };
}

export function deliverBarnPart(profile, variantId) {
  const project = barnProject(profile, variantId);
  if (!project) return { ok: false, error: 'none', profile };
  if (project.delivered >= project.total) return { ok: false, error: 'complete', profile };
  const delivered = project.delivered + 1;
  const barns = barnsOf(profile);
  return {
    ok: true, delivered, total: project.total, project,
    profile: {
      ...profile,
      barns: {
        ...barns,
        projects: { ...barns.projects, [variantId]: { barn: project.barnId, delivered } },
      },
    },
  };
}

export function restoreBarnCar(profile, variantId) {
  const project = barnProject(profile, variantId);
  if (!project) return { ok: false, error: 'none', profile };
  if (project.delivered < project.total) return { ok: false, error: 'parts', profile };
  const fee = restorationFee(variantId);
  if (profile.credits < fee) return { ok: false, error: 'funds', profile };
  const barns = barnsOf(profile);
  const projects = { ...barns.projects };
  delete projects[variantId];
  return {
    ok: true, fee,
    profile: {
      ...profile, credits: profile.credits - fee,
      barns: { ...barns, projects, restored: [...barns.restored, variantId] },
    },
  };
}


// Startup consistency check used by the tests: every price, class and event
// reference must resolve, or the shop/event book would show dead rows.
export function dataIssues() {
  const issues = [];
  for (const v of DRIVABLE) {
    if (!Number.isInteger(CAR_PRICES[v.id])) issues.push('missing price: ' + v.id);
  }
  for (const id of Object.keys(CAR_PRICES)) if (!IDS.has(id)) issues.push('price for unknown car: ' + id);
  for (const e of EVENTS) {
    if (!CLASSES[e.classId]) issues.push('unknown class: ' + e.id);
    for (const r of e.requires ?? []) if (!eventById(r)) issues.push('unknown prerequisite: ' + r);
    for (const m of MEDALS) if (!Number.isFinite(e.payout?.[m])) issues.push('missing payout: ' + e.id + '/' + m);
    if (e.type === 'delivery' && !e.parTime) issues.push('delivery without par time: ' + e.id);
    if ((e.type === 'delivery' || e.type === 'sprint') && !e.route) {
      issues.push('point-to-point event without a route: ' + e.id);
    }
  }
  for (const job of Object.values(JOBS)) {
    if (!CLASSES[job.classId]) issues.push('unknown job class: ' + job.id);
  }
  issues.push(...jobsIssues());
  issues.push(...barnIssues());
  for (const barn of BARNS) {
    for (const id of barnPool(barn.tier)) {
      if (!IDS.has(id)) issues.push('barn pool car unknown: ' + id);
      if (id === 'ferrari-f40') issues.push('the F40 is not a barn find');
    }
  }
  for (let i = 0; i < Math.max(4, ...BARNS.map((b) => barnParts(b))); i++) {
    if (!crateById(barnPartCrate(i))) issues.push('unknown parts crate: ' + barnPartCrate(i));
    if (!routeById(barnPartRoute(i))) issues.push('unknown parts route: ' + barnPartRoute(i));
  }
  for (const id of Object.keys(UPGRADE_PRICES)) {
    if (!swapById(id) && !TUNING_PARTS[id] && !MODS[id]) {
      issues.push('price for unknown upgrade: ' + id);
    }
  }
  return issues;
}
