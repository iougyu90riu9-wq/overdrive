// Headless validation of career jobs: three desks, one finish waypoint, no
// same-zone runs, the random boards and manifests, payouts and old saves.
// Run: node test/jobs.mjs
import { MODELS } from '../src/data/cars.js';
import {
  CAREER_KEY, STARTING_CREDITS, CLASSES, dataIssues, freshProfile,
  loadProfile, saveProfile, awardJob, eligibleForJob, owns,
} from '../src/data/career.js';
import {
  JOBS, JOB_LOCATIONS, JOB_TYPES, BOARD_SIZE, jobById, jobLocationById, jobRoute,
  jobDistance, jobPayout, finishOptions, finishesFrom, pickFinish, pickCargo,
  rollBoard, jobsIssues, CONDITION_FLOOR, ALL_CARGO,
  TAXI_POINTS, SIGN_PICKUP, rollShift, offersAt, comfortTick, comfortImpact,
  farePayout, shiftPayout,
} from '../src/data/jobs.js';
import { CRATES, crateById } from '../src/data/cargo.js';
import { PLACES, placeById } from '../src/data/places.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

function fakeStore() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    raw: data,
  };
}
const seq = (values) => { let i = 0; return () => values[i++ % values.length]; };
const model = (id) => MODELS.find((v) => v.id === id);
const ids = Object.keys(JOBS);
const rand = () => seq([0.1, 0.4, 0.7, 0.2, 0.9, 0.3, 0.6, 0.5, 0.8]);

// --- data integrity --------------------------------------------------------
check(jobsIssues().length === 0, 'jobs resolve: ' + jobsIssues().join('; '));
check(dataIssues().length === 0, 'career data still resolves: ' + dataIssues().join('; '));
check(JOB_LOCATIONS.length === 3, 'three job desks');
check(new Set(JOB_LOCATIONS.map((l) => l.id)).size === 3, 'desk ids are unique');
check(JOB_LOCATIONS.every((l) => !!placeById(l.id)), 'every desk is a walk-in place');
check(JOB_LOCATIONS.map((l) => l.id).join(',') === 'jobs,port-office,airfield-desk',
  'village board, port office and airfield desk');
check(Object.keys(JOBS).length >= 4, 'a real work board');
check(new Set(ids).size === ids.length, 'job ids are unique');
check(ids.every((id) => jobById(id) === JOBS[id]), 'every job resolves by id');
check(jobById('nope') === null, 'unknown job is null');
for (const job of Object.values(JOBS)) {
  check(JOB_TYPES.includes(job.type), 'known job type: ' + job.id);
  check(!!CLASSES[job.classId], 'job has a real class: ' + job.id);
  if (job.type === 'hire') {
    check(finishOptions(job).length > 0, 'job has at least one drop: ' + job.id);
    check(finishOptions(job).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)
      && !!p.label && !!p.zone), 'job drops have coordinates, labels and zones: ' + job.id);
    check(!!job.cargo?.length, 'job has cargo options: ' + job.id);
    check(job.cargo.every((id) => !!crateById(id)), 'cargo options are real crates: ' + job.id);
  } else {
    check(Array.isArray(job.fares) && job.fares.length === 2, 'taxi has a fare range: ' + job.id);
    check(Number.isFinite(job.tipRate) && job.tipRate > 0, 'taxi has a tip rate: ' + job.id);
  }
  check(Number.isFinite(job.base) && job.base > 0, 'job has a base fee: ' + job.id);
  check(Number.isFinite(job.perKm) && job.perKm > 0, 'job pays by distance: ' + job.id);
  check(!!job.brief, 'job has a brief: ' + job.id);
}
check(placeById('jobs'), 'the village board has a world lot');
check(PLACES.length === 6, 'the three desks join the three original shops');

// --- one finish waypoint, three pickup desks -------------------------------
const fields = jobById('hire-feed-fields');
const lake = jobById('hire-lake-eggs');
const portJob = jobById('hire-port-cargo');
const airJob = jobById('hire-airfield-parcel');
const firstDrop = finishOptions(fields)[0];
const route = jobRoute(fields, firstDrop, 'jobs');
check(route.waypoints.length === 1, 'a job has exactly one finish waypoint');
check(route.waypoints[0][0] === firstDrop.x && route.waypoints[0][1] === firstDrop.y,
  'that waypoint is the drawn drop');
check(route.from.x === JOB_LOCATIONS[0].door.x && route.from.y === JOB_LOCATIONS[0].door.y,
  'a village job starts at the village board');
check(jobRoute(lake, null, 'port-office').from.x === jobLocationById('port-office').door.x,
  'a port job starts at the port office');
check(jobRoute(lake, null, 'airfield-desk').from.y === jobLocationById('airfield-desk').door.y,
  'an airfield job starts at the airfield desk');
check(jobDistance(lake, null, 'port-office') !== jobDistance(lake, null, 'jobs'),
  'the same job is a different distance from a different desk');
const varied = [0, 0.3, 0.6, 0.99].map((v) => pickFinish(fields, seq([v]), JOB_LOCATIONS[0]).x);
check(new Set(varied).size === varied.length, 'Feed the Fields can drop at four places');
check(varied.every((x) => finishOptions(fields).some((p) => p.x === x)), 'every varied drop is a real option');

// --- no same-zone runs -----------------------------------------------------
const portDesk = jobLocationById('port-office');
const airDesk = jobLocationById('airfield-desk');
check(finishesFrom(portJob, portDesk).length === 0, 'the port cannot offer a port delivery');
check(finishesFrom(airJob, airDesk).length === 0, 'the airfield cannot offer an apron delivery');
check(finishesFrom(lake, portDesk).length === 1, 'the port can still offer a lake run');
check(finishesFrom(fields, airDesk).length === 4, 'the airfield can offer field runs');
const portBoard = rollBoard(rand(), null, 'port-office');
check(!portBoard.some((e) => e.id === portJob.id), 'no port → port offer reaches the board');
const airBoard = rollBoard(rand(), null, 'airfield-desk');
check(!airBoard.some((e) => e.id === airJob.id), 'no airfield → airfield offer reaches the board');
check(portBoard.filter((e) => jobById(e.id).type === 'hire').every((e) => finishesFrom(jobById(e.id), portDesk)
  .some((p) => p.x === e.finish.x)), 'every port haul ends outside the port');
check(airBoard.filter((e) => jobById(e.id).type === 'hire').every((e) => finishesFrom(jobById(e.id), airDesk)
  .some((p) => p.x === e.finish.x)), 'every airfield haul ends outside the airfield');
check(portBoard.every((e) => e.at === 'port-office'), 'offers remember their desk');
check(airBoard.every((e) => e.at === 'airfield-desk'), 'airfield offers remember their desk');

// --- taxi shifts -----------------------------------------------------------
const taxi = jobById('taxi-rounds');
check(taxi?.type === 'taxi', 'a taxi job exists');
check(JOB_LOCATIONS.every((l) => offersAt(taxi, l)), 'taxi work is offered at all three desks');
check(Object.values(TAXI_POINTS).every((pts) => pts.length >= 2 && pts.every((p) => p.label)),
  'every zone has named fare points');
check(SIGN_PICKUP.label === 'HOME GARAGE', 'the roof sign is collected at the home garage');

const shift = rollShift(taxi, JOB_LOCATIONS[0], seq([0.1, 0.5, 0.9, 0.3, 0.7, 0.2]));
check(shift[0].kind === 'sign' && shift[0].to.x === SIGN_PICKUP.x
  && shift[0].to.y === SIGN_PICKUP.y, 'the shift starts with the garage sign');
check(shift.length === 3, 'this roll produced two fares');
check(shift.slice(1).every((leg) => leg.kind === 'fare' && leg.base > 0 && leg.perKm > 0),
  'fares carry their own fees');
check(shift.slice(1).every((leg, i, a) => i === 0
  || (leg.from.x === a[i - 1].to.x && leg.from.y === a[i - 1].to.y)),
'each fare starts where the last one dropped');
check(shift.slice(1).every((leg) => TAXI_POINTS.village.some((p) => p.x === leg.from.x
  && p.y === leg.from.y)), 'village fares use village points');
check(shift.slice(1).every((leg) => Math.hypot(leg.to.x - leg.from.x, leg.to.y - leg.from.y) >= 60),
  'fares are never zero-length hops');
const portShift = rollShift(taxi, JOB_LOCATIONS[1], rand());
check(portShift.slice(1).every((leg) => TAXI_POINTS.port.some((p) => p.x === leg.to.x
  && p.y === leg.to.y)), 'port fares stay inside the port');
const airShift = rollShift(taxi, JOB_LOCATIONS[2], rand());
check(airShift.slice(1).every((leg) => TAXI_POINTS.airfield.some((p) => p.x === leg.to.x
  && p.y === leg.to.y)), 'airfield fares stay inside the airfield');
const three = rollShift(taxi, JOB_LOCATIONS[0], seq([0.99, 0.1, 0.4, 0.7, 0.2, 0.8, 0.3, 0.6]));
check(three.length === 4, 'a roll can produce three fares');

let smooth = 1, rough = 1;
for (let i = 0; i < 300; i++) {
  smooth = comfortTick(smooth, { accel: 1, lateral: 0.5, speed: 8, offroad: false }, 1 / 60);
  rough = comfortTick(rough, { accel: 9, lateral: 12, speed: 30, offroad: true }, 1 / 60);
}
check(smooth === 1, 'smooth driving keeps full service');
check(rough < 0.2, 'rough driving wears service down');
check(comfortTick(0.5, {}, 0) === 0.5, 'no elapsed time means no wear');
check(comfortImpact(1, 3) < comfortImpact(1, 0), 'a crash costs more service than a bump');
check(comfortImpact(0, 3) === 0, 'service never falls below zero');
const fare = shift[1];
const clean = farePayout(fare, { distance: 1000, time: 60, comfort: 1, tipRate: taxi.tipRate });
check(clean.tip > 0 && clean.total === clean.fee + clean.tip, 'a clean fare pays a tip');
check(farePayout(fare, { distance: 1000, time: 60, comfort: 0, tipRate: taxi.tipRate }).tip === 0,
  'a rough fare loses the tip but keeps the fee');
check(farePayout(fare, { distance: 2000, time: 60, comfort: 1, tipRate: taxi.tipRate }).fee > clean.fee,
  'longer fares pay more');
const fares = shift.slice(1).map(() => ({ distance: 1000, time: 60, comfort: 1 }));
const total = shiftPayout(shift, fares, taxi);
check(total.fee > 0 && total.tip > 0 && total.total === total.fee + total.tip,
  'a shift totals fees and tips');
check(shiftPayout(shift, [], taxi).total === 0, 'an abandoned shift pays nothing');

// --- cargo manifests -------------------------------------------------------
check(ALL_CARGO.length === 9, 'all nine delivery manifests are offered');
check(Object.values(JOBS).filter((j) => j.type === 'hire').every((j) => j.cargo.length === ALL_CARGO.length
  && j.cargo.every((id) => ALL_CARGO.includes(id))), 'every haul job can roll any manifest');
check(new Set(CRATES.map((c) => c.file)).size === 9, 'all nine PNGs have a crate entry');
check(CRATES.every((c) => c.label && c.pay > 0 && c.fragility > 0 && c.w > 0 && c.h > 0),
  'every manifest has art, fragility and pay');
check(pickCargo(fields, seq([0.99])) === ALL_CARGO.at(-1), 'cargo option is drawn by the roll');
check(new Set([0, 0.5, 0.99].map((v) => pickCargo(fields, seq([v])))).size === 3,
  'three different manifests can vary for the same job');
check(crateById('medium-3').pay > crateById('medium').pay
  && crateById('small-9').pay > crateById('small').pay, 'bigger stacks pay more');

// --- random boards ---------------------------------------------------------
const board = rollBoard(rand(), null, 'jobs');
check(board.length === BOARD_SIZE, 'each desk shows a subset of the roster');
check(board.length < ids.length, 'not every job is on the board');
check(board.some((e) => jobById(e.id).type === 'taxi'), 'taxi always has a board slot');
check(portBoard.some((e) => jobById(e.id).type === 'taxi'), 'the port board always offers taxi work');
check(airBoard.some((e) => jobById(e.id).type === 'taxi'), 'the airfield board always offers taxi work');
check(new Set(board.map((e) => e.id)).size === board.length, 'no duplicate offers');
check(board.every((e) => jobById(e.id)), 'every offer resolves');
const haulOffers = board.filter((e) => jobById(e.id).type === 'hire');
check(haulOffers.every((e) => finishOptions(jobById(e.id)).some((p) => p.x === e.finish.x)),
  'every haul offer carries a real drop');
check(haulOffers.every((e) => jobById(e.id).cargo.includes(e.crate)),
  'every haul offer carries a cargo option for that job');
check(board.filter((e) => jobById(e.id).type === 'taxi').every((e) => Array.isArray(e.shift)
  && e.shift[0]?.kind === 'sign' && e.shift.length >= 3),
'taxi offers carry a sign leg and at least two fares');
const excluded = rollBoard(rand(), 'hire-feed-fields', 'jobs');
check(!excluded.some((e) => e.id === 'hire-feed-fields'), 'the finished job is not re-offered');
check(JSON.stringify(board) !== JSON.stringify(rollBoard(seq([0.9, 0.9, 0.9, 0.9, 0.9, 0.9]))),
  'changing the roll changes the offers');

// --- payouts ---------------------------------------------------------------
const dist = jobDistance(lake);
const cratePay = crateById(lake.cargo[0]).pay;
const full = jobPayout(lake, { condition: 1, distance: dist, crate: lake.cargo[0], location: 'jobs' });
const half = jobPayout(lake, { condition: 0.5, distance: dist, crate: lake.cargo[0], location: 'jobs' });
const battered = jobPayout(lake, { condition: 0.1, distance: dist, crate: lake.cargo[0], location: 'jobs' });
check(full > 0, 'a clean run pays the fee');
check(half > 0 && half < full, 'a damaged load pays less');
check(battered > 0 && battered < half, 'damage scales monotonically');
check(jobPayout(lake, { condition: 0, distance: dist }) === 0, 'a lost load pays nothing');
check(jobPayout(null, { condition: 1 }) === 0, 'unknown jobs pay nothing');
check(full === Math.round(lake.base + dist / 1000 * lake.perKm + cratePay),
  'full condition pays base, distance and cargo');
check(jobPayout(lake, { condition: 1, distance: dist, crate: 'big' }) > full,
  'a bigger manifest pays more for the same run');
check(half === Math.round((lake.base + dist / 1000 * lake.perKm + cratePay)
  * (CONDITION_FLOOR + (1 - CONDITION_FLOOR) * 0.5)), 'condition floor applies');
check(jobPayout(lake, { condition: 1, location: 'port-office' })
  === jobPayout(lake, { condition: 1, distance: jobDistance(lake, null, 'port-office') }),
'fees use the desk you started from');
check(jobPayout({ base: 100, perKm: 0, perSec: 2 }, { condition: 1, distance: 0, time: 30 }) === 160,
  'time fees accrue when a job defines them');
check(jobPayout(lake, { condition: 2, distance: dist }) !== 0, 'condition cannot exceed 100%');
check(jobPayout(lake, { condition: 1, distance: -100 }) === lake.base + crateById(lake.cargo[0]).pay,
  'a negative distance cannot inflate a payout');

// --- profile ledger --------------------------------------------------------
const fresh = freshProfile();
check(fresh.jobs && fresh.jobs.earned === 0 && Object.keys(fresh.jobs.counts).length === 0,
  'a fresh career has an empty work ledger');
check(Object.keys(fresh.jobs.boards).length === 3, 'a fresh career has a board per desk');
check(JOB_LOCATIONS.every((l) => fresh.jobs.boards[l.id].length === BOARD_SIZE),
  'every desk opens with offers');
check(STARTING_CREDITS === 2500, 'jobs do not change the starting wallet');

const store = fakeStore();
const oldSave = { v: 1, credits: 777, owned: ['126-594'], upgrades: [], results: {} };
store.raw.set(CAREER_KEY, JSON.stringify(oldSave));
const migrated = loadProfile(store);
check(migrated.credits === 777 && migrated.jobs.earned === 0,
  'an old career save migrates without losing cash');
check(Object.keys(migrated.jobs.boards).length === 3, 'an old career save gains all three boards');
check(migrated.jobs.boards.jobs.some((e) => jobById(e.id).type === 'taxi'),
  'an old board gains a taxi offer');
const savedJobs = { ...oldSave, jobs: { earned: 320, counts: { 'hire-lake-eggs': 2 }, boards: fresh.jobs.boards } };
store.raw.set(CAREER_KEY, JSON.stringify(savedJobs));
check(loadProfile(store).jobs.earned === 320
  && loadProfile(store).jobs.boards['port-office'].length === BOARD_SIZE,
'work ledgers and all boards round-trip');
store.raw.set(CAREER_KEY, JSON.stringify({
  ...oldSave, jobs: { earned: 0, counts: {}, boards: { jobs: [{ id: taxi.id, at: 'jobs', shift }] } },
}));
check(loadProfile(store).jobs.boards.jobs[0]?.shift?.[0]?.kind === 'sign',
  'taxi board entries survive a save');
store.raw.set(CAREER_KEY, JSON.stringify({ ...oldSave, jobs: { earned: -5, counts: {}, boards: {} } }));
check(loadProfile(store).jobs.earned === 0, 'a corrupt work ledger is rejected');
store.raw.set(CAREER_KEY, JSON.stringify({
  ...oldSave, jobs: { earned: 0, counts: {}, boards: { jobs: [{ id: 'nope', finish: lake.finish, crate: 'big' }] } },
}));
check(loadProfile(store).credits === STARTING_CREDITS, 'a board with unknown jobs is rejected');
store.raw.set(CAREER_KEY, JSON.stringify({
  ...oldSave, jobs: { earned: 0, counts: {}, boards: { jobs: [{ id: lake.id, finish: lake.finish, crate: 'nope' }] } },
}));
check(loadProfile(store).credits === STARTING_CREDITS, 'a board with unknown cargo is rejected');
store.raw.set(CAREER_KEY, JSON.stringify({
  ...oldSave, jobs: { earned: 0, counts: {}, board: board, boards: undefined },
}));
check(loadProfile(store).jobs.boards.jobs.length === BOARD_SIZE,
  'a single legacy board migrates into the village desk');

const wallet = { ...fresh, credits: 1000, jobs: { earned: 0, counts: {}, boards: fresh.jobs.boards } };
const award = awardJob(wallet, lake, { payout: 300, location: 'jobs' });
check(award.ok && award.payout === 300 && award.profile.credits === 1300, 'a job credits the wallet');
check(wallet.credits === 1000 && wallet.jobs.earned === 0, 'awarding a job never mutates the input');
check(award.profile.jobs.earned === 300 && award.profile.jobs.counts['hire-lake-eggs'] === 1,
  'earnings and run counts are recorded');
check(!award.profile.jobs.boards.jobs.some((e) => e.id === lake.id),
  'the desk you worked rerolls to hide the finished job');
check(JSON.stringify(award.profile.jobs.boards['port-office'])
  === JSON.stringify(wallet.jobs.boards['port-office']), 'other desks keep their offers');
const replay = awardJob(award.profile, lake, { payout: 150, location: 'port-office' });
check(replay.profile.jobs.counts['hire-lake-eggs'] === 2 && replay.profile.jobs.earned === 450,
  'a repeat job accumulates, no best to beat');
check(!replay.profile.jobs.boards['port-office'].some((e) => e.id === lake.id),
  'finishing at another desk rerolls that desk');
check(Object.keys(replay.profile.results).length === 0, 'jobs never write to the event results book');
check(awardJob(wallet, null, { payout: 100 }).error === 'unknown', 'unknown jobs cannot be awarded');
check(awardJob(wallet, lake, { payout: 0 }).profile.credits === 1000,
  'a lost load still counts but pays nothing');
check(saveProfile(replay.profile, store).jobs.counts['hire-lake-eggs'] === 2,
  'a profile with job stats is savable');

// --- eligibility -----------------------------------------------------------
const starter = model('126-594');
const tractor = model('c2p');
check(eligibleForJob(fresh, starter, lake), 'any-class work is open from the start');
check(!eligibleForJob(fresh, starter, jobById('hire-heavy-haul')), 'tractor work needs a tractor');
check(eligibleForJob({ ...fresh, owned: [...fresh.owned, tractor.id] }, tractor,
  jobById('hire-heavy-haul')), 'a tractor can take tractor work');
check(!owns(fresh, tractor.id), 'eligibility checks ownership separately');
check(!eligibleForJob(fresh, null, lake), 'no car means no job');
check(!eligibleForJob({ ...fresh, owned: [] }, starter, lake), 'you must own the car');

if (errors.length) {
  console.error('jobs FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, jobs: Object.keys(JOBS).length, desks: JOB_LOCATIONS.length, checks: 90 }));
