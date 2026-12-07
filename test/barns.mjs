// Headless validation of barn finds: data integrity, the rumor chain, the
// random tier roll, the save ledger and migration, parts delivery and
// restoration. No browser needed. Run: node test/barns.mjs
import { MODELS } from '../src/data/cars.js';
import {
  BARNS, BARN_TIERS, BARN_POOLS, barnById, barnNear, rollBarnCar, barnPartCrate,
  barnPartRoute, barnParts, barnIssues, PATINA_HEX, BARN_SEARCH_RADIUS, rollBarnCondition,
} from '../src/data/barns.js';
import {
  CAREER_KEY, CAR_PRICES, freshProfile, loadProfile, saveProfile, activeBarn,
  findBarn, barnProject, deliverBarnPart, restoreBarnCar, isBarnFind,
  isUnrestoredBarnFind, restorationFee, barnsOf, dataIssues, eventById, awardEvent,
  owns, pendingRecovery, recoverBarnCar, buyCar,
} from '../src/data/career.js';
import { routeById } from '../src/data/routes.js';
import { crateById } from '../src/data/cargo.js';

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
const model = (id) => MODELS.find((v) => v.id === id);
const DRIVABLE = new Set(MODELS.filter((v) => !v.locked).map((v) => v.id));

// --- data integrity --------------------------------------------------------
check(barnIssues().length === 0, 'barn data is structurally sound: ' + barnIssues().join('; '));
check(dataIssues().length === 0, 'career data references resolve: ' + dataIssues().join('; '));
check(BARNS.length === 8, 'eight barns');
check(new Set(BARNS.map((b) => b.id)).size === BARNS.length, 'barn ids are unique');
check(BARNS.every((b) => BARN_TIERS[b.tier]), 'every barn has a known tier');
check(BARNS.every((b, i) => i === 0 || b.requiresEvents >= BARNS[i - 1].requiresEvents),
  'the rumor chain never unlocks out of order');
for (const [tier, pool] of Object.entries(BARN_POOLS)) {
  check(pool.every((id) => DRIVABLE.has(id)), tier + ' pool cars are all drivable roster ids');
  check(pool.every((id) => model(id)), tier + ' pool cars resolve');
  check(!pool.includes('ferrari-f40'), tier + ' pool keeps the F40 as the horizon car');
}
for (let i = 0; i < 4; i++) {
  check(!!crateById(barnPartCrate(i)), 'parts crate resolves: ' + barnPartCrate(i));
  check(!!routeById(barnPartRoute(i)), 'parts route resolves: ' + barnPartRoute(i));
}
check(BARN_SEARCH_RADIUS >= 40 && BARN_SEARCH_RADIUS <= 120, 'search radius is a usable circle');
check(barnPartCrate(0) !== barnPartCrate(1) && barnPartRoute(0) !== barnPartRoute(1),
  'the parts manifest rotates crate and source between runs');
check(barnParts(BARNS[0]) === BARN_TIERS.early.parts
  && barnParts(BARNS.find((b) => b.tier === 'late')) === BARN_TIERS.late.parts,
'the manifest size follows the barn tier');
check(BARNS.every((b) => barnNear(b.door.x, b.door.y)?.id === b.id), 'the door is inside its own reach');
check(barnNear(0, 0) === null || !BARNS.some((b) => Math.hypot(b.door.x, b.door.y) < b.radius),
  'a barn only registers near its own door');
check(PATINA_HEX >= 0 && PATINA_HEX <= 0xffffff, 'patina is a 24-bit paint');

// --- the roll --------------------------------------------------------------
const early = BARN_POOLS.early[0];
check(rollBarnCar('early', [], () => 0) === early, 'a zero roll takes the first pool car');
check(rollBarnCar('early', [early], () => 0) !== early, 'owned cars are excluded from the roll');
check(rollBarnCar('early', BARN_POOLS.early, () => 0) === null, 'an exhausted pool rolls nothing');
check(rollBarnCar('nope', [], () => 0) === null, 'an unknown tier rolls nothing');
const sawAll = new Set();
for (let i = 0; i < 400; i++) sawAll.add(rollBarnCar('early', [], () => (i % 11) / 11));
check(sawAll.size === BARN_POOLS.early.length, 'the roll reaches every pool car');

// --- profile ledger and migration -----------------------------------------
const store = fakeStore();
const fresh = freshProfile();
check(barnsOf(fresh).finds && Object.keys(barnsOf(fresh).finds).length === 0, 'fresh profile has an empty barn ledger');
check(activeBarn(fresh)?.id === BARNS[0].id, 'the first barn is rumored from the start');
check(activeBarn({ ...fresh, results: {} })?.id === BARNS[0].id, 'no events cleared still allows the first barn');
check(activeBarn({ ...fresh, barns: { ...fresh.barns, finds: { [BARNS[0].id]: { car: BARN_POOLS.early[0], condition: 'rough', recovered: true } } } }) === null,
  'the next barn waits for its event gate');
check(saveProfile(fresh, store).credits === fresh.credits, 'a profile with the barn ledger saves');
check(!!loadProfile(store).barns, 'it loads back with the ledger');

// Old saves predate barns: loadProfile fills the ledger instead of rejecting.
const legacy = { ...fresh };
delete legacy.barns;
store.raw.set(CAREER_KEY, JSON.stringify(legacy));
const migrated = loadProfile(store);
check(migrated.credits === fresh.credits && !!migrated.barns, 'legacy save migrates to the barn ledger');

// Ledgers from before the recovery stage: a find with a project was already
// recovered; a find without one is still waiting at its barn.
store.raw.set(CAREER_KEY, JSON.stringify({
  ...fresh,
  barns: {
    finds: { [BARNS[0].id]: { car: BARN_POOLS.early[0] } },
    projects: { [BARN_POOLS.early[0]]: { barn: BARNS[0].id, delivered: 1 } },
    restored: [],
  },
}));
const oldFind = loadProfile(store).barns.finds[BARNS[0].id];
check(oldFind.recovered === true && oldFind.condition === 'rough', 'a legacy find with a project migrates to recovered');
store.raw.set(CAREER_KEY, JSON.stringify({
  ...fresh,
  barns: { finds: { [BARNS[0].id]: { car: BARN_POOLS.early[0] } }, projects: {}, restored: [] },
}));
check(loadProfile(store).barns.finds[BARNS[0].id].recovered === false, 'a legacy find without a project still waits');

// Bad ledgers are rejected wholesale, like every other corrupt profile field.
for (const bad of [
  { finds: { 'not-a-barn': { car: BARN_POOLS.early[0] } }, projects: {}, restored: [] },
  { finds: { [BARNS[0].id]: { car: 'not-a-car' } }, projects: {}, restored: [] },
  { finds: { [BARNS[0].id]: { car: BARN_POOLS.early[0], credits: 500 } }, projects: {}, restored: [] },
  { finds: { [BARNS[0].id]: { car: BARN_POOLS.early[0] } }, projects: { [BARN_POOLS.early[0]]: { barn: BARNS[0].id, delivered: 99 } }, restored: [] },
  { finds: {}, projects: {}, restored: [BARN_POOLS.early[0]] },
]) {
  store.raw.set(CAREER_KEY, JSON.stringify({ ...fresh, barns: bad }));
  check(loadProfile(store).credits === fresh.credits, 'invalid barn ledger rejected: ' + JSON.stringify(bad));
}

// --- finding and recovery --------------------------------------------------
const rng = () => 0; // first eligible pool car, then a 'rough' condition
const firstFind = findBarn(fresh, BARNS[0].id, rng);
check(firstFind.ok && firstFind.car === BARN_POOLS.early[0], 'opening the barn rolls a car');
check(firstFind.condition === 'rough', 'the condition rolls with the find');
check(!owns(firstFind.profile, firstFind.car), 'the car waits at the barn, not in the garage');
check(isBarnFind(firstFind.profile, firstFind.car), 'the find is stamped on the car');
check(!isUnrestoredBarnFind(firstFind.profile, firstFind.car), 'no project before recovery');
check(pendingRecovery(firstFind.profile)?.car === firstFind.car, 'the wreck is pending recovery');
check(buyCar({ ...firstFind.profile, credits: 999999 }, firstFind.car).error === 'reserved',
  'a car waiting at its barn cannot also be bought');
check(activeBarn(firstFind.profile) === null, 'a pending recovery holds the next rumor');
check(findBarn(firstFind.profile, BARNS[0].id, rng).error === 'locked', 'an opened barn cannot be opened twice');
check(findBarn(fresh, BARNS[1].id, rng).error === 'locked', 'a later barn is locked until the chain reaches it');
check(!owns(fresh, firstFind.car) && !fresh.barns.finds[BARNS[0].id]
  && fresh.owned.length === 1, 'finding never mutates the input profile');
check(rollBarnCondition(() => 0) === 'rough' && rollBarnCondition(() => 0.9) === 'seized',
  'condition is a fifty-fifty roll');

const recovered = recoverBarnCar(firstFind.profile, BARNS[0].id);
check(recovered.ok && owns(recovered.profile, firstFind.car), 'recovery delivers the car to the garage');
check(isUnrestoredBarnFind(recovered.profile, firstFind.car), 'recovery opens the restoration project');
check(barnProject(recovered.profile, firstFind.car)?.total === barnParts(BARNS[0]), 'the project has the tier manifest');
check(!pendingRecovery(recovered.profile), 'the wreck is no longer pending');
check(recoverBarnCar(recovered.profile, BARNS[0].id).error === 'none', 'a recovered car cannot be recovered twice');
check(recoverBarnCar(fresh, BARNS[0].id).error === 'none', 'an unrecovered find cannot be recovered');

// Two cleared events open the second barn once the first is recovered.
let twoEvents = fresh;
for (const id of ['trial-shakedown', 'trial-open']) {
  const r = awardEvent(twoEvents, eventById(id), { bestLap: 1 });
  twoEvents = r.profile;
}
const foundFirst = findBarn(twoEvents, BARNS[0].id, rng);
const recoveredFirst = recoverBarnCar(foundFirst.profile, BARNS[0].id);
check(activeBarn(recoveredFirst.profile)?.id === BARNS[1].id, 'two cleared events unlock the second rumor');

// Collector path: own the whole tier and the barn pays cash instead.
const rich = {
  ...twoEvents,
  owned: [...new Set([...twoEvents.owned, ...BARN_POOLS.early])],
};
const collector = findBarn(rich, BARNS[0].id, rng);
check(collector.ok && collector.car === null && collector.credits > 0, 'an exhausted pool pays the collector');
check(collector.profile.credits === rich.credits + collector.credits, 'collector cash is credited');
check(collector.profile.owned.length === rich.owned.length, 'collector path adds no car');
check(!!collector.profile.barns.finds[BARNS[0].id]?.credits, 'the collector find is recorded');
check(!pendingRecovery(collector.profile), 'a collector payout leaves no wreck');

// --- parts delivery and restoration ---------------------------------------
let project = recovered.profile;
const car = firstFind.car;
const total = barnProject(project, car).total;
check(barnProject(project, car).crate === barnPartCrate(0), 'the project starts on the first crate');
for (let i = 0; i < total; i++) {
  const r = deliverBarnPart(project, car);
  check(r.ok && r.delivered === i + 1, 'part ' + (i + 1) + ' delivered');
  project = r.profile;
}
check(deliverBarnPart(project, car).error === 'complete', 'the manifest cannot over-deliver');
check(barnProject(project, car).delivered === total, 'every part is in');

const fee = restorationFee(car);
const poor = { ...project, credits: fee - 1 };
check(restoreBarnCar(poor, car).error === 'funds', 'restoration needs the labor fee');
const restored = restoreBarnCar(project, car);
check(restored.ok && restored.fee === fee, 'restoration charges the fee');
check(restored.profile.credits === project.credits - fee, 'the fee is deducted');
check(!isUnrestoredBarnFind(restored.profile, car), 'a restored car leaves the project list');
check(isBarnFind(restored.profile, car), 'it keeps its barn-find stamp');
check(restored.profile.barns.restored.includes(car), 'it is recorded as restored');
check(restoreBarnCar(restored.profile, car).error === 'none', 'a restored car has no project left');
check(deliverBarnPart(recovered.profile, car).ok, 'an untouched project can start delivering');
check(restoreBarnCar(recovered.profile, car).error === 'parts', 'restoration waits for every part');
check(fee > 0 && fee === Math.round(fee / 50) * 50, 'the labor fee is a round number');

if (errors.length) {
  console.error('barns FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, barns: BARNS.length, pools: Object.fromEntries(Object.entries(BARN_POOLS).map(([k, v]) => [k, v.length])) }));
