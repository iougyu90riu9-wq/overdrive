// Headless validation of the career core: profile saves, cash purchases,
// class eligibility, event scoring and payouts. No browser needed.
// Run: node test/career.mjs
import { MODELS } from '../src/data/cars.js';
import {
  CAREER_KEY, MODE_KEY, STARTING_CREDITS, STARTER_VARIANT, CAR_PRICES, UPGRADE_PRICES,
  CLASSES, EVENTS, eventById, freshProfile, loadProfile, saveProfile, resetProfile,
  loadMode, saveMode, owns, hasUpgrade, shopAllows, buyCar, buyUpgrade, awardEvent, eligible, eligibleForEvent,
  isUnlocked, rateResult, payoutFor, betterResult, effectiveSpec, specAllowed,
  dataIssues,
} from '../src/data/career.js';
import {
  CAREER_BUILDS_KEY, loadSlots, saveBuildSlot, buildFromState,
} from '../src/data/buildSlots.js';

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

// --- data integrity --------------------------------------------------------
check(dataIssues().length === 0, 'data references resolve: ' + dataIssues().join('; '));
check(MODELS.filter((v) => !v.locked).every((v) => Number.isInteger(CAR_PRICES[v.id])), 'every drivable car has a price');
check(CAR_PRICES['ferrari-f40'] === Math.max(...Object.values(CAR_PRICES)), 'the F40 is the horizon');
check(CAR_PRICES[STARTER_VARIANT] === 0, 'the starter is free because it is owned');
check(EVENTS.length >= 8 && Object.keys(CLASSES).length >= 6, 'a real event book and class list');

// --- profile persistence ---------------------------------------------------
const store = fakeStore();
const fresh = freshProfile();
check(fresh.credits === STARTING_CREDITS && owns(fresh, STARTER_VARIANT), 'fresh profile owns only the starter');
check(fresh.upgrades.length === 0 && Object.keys(fresh.results).length === 0, 'fresh profile is otherwise empty');
check(loadProfile(store).credits === STARTING_CREDITS, 'empty storage reads as a fresh profile');
check(loadProfile(null).credits === STARTING_CREDITS, 'no storage is safe');

const saved = { ...fresh, credits: 777, owned: ['126-594', 'cappuccino'], upgrades: ['grille'] };
check(saveProfile(saved, store).credits === 777, 'save returns the profile');
check(loadProfile(store).owned.includes('cappuccino') && hasUpgrade(loadProfile(store), 'grille'), 'profile round-trip');
store.raw.set(CAREER_KEY, '{not json');
check(loadProfile(store).credits === STARTING_CREDITS, 'corrupt save reads as fresh');
for (const bad of [
  { ...fresh, credits: -1 },
  { ...fresh, owned: ['not-a-car'] },
  { ...fresh, owned: ['cappuccino'] },
  { ...fresh, results: { 'trial-shakedown': { medal: 'gold', best: 30, runs: 1 } } },
]) {
  store.raw.set(CAREER_KEY, JSON.stringify(bad));
  check(loadProfile(store).credits === STARTING_CREDITS, 'invalid profile rejected: ' + JSON.stringify(bad));
}
check(resetProfile(store).credits === STARTING_CREDITS && loadProfile(store).owned.length === 1, 'reset writes a fresh profile');

// Mode is a separate key so switching never mixes the two profiles.
check(loadMode(store) === 'sandbox', 'sandbox is the default mode');
check(saveMode('career', store) === 'career' && loadMode(store) === 'career', 'mode round-trip');
check(saveMode('nonsense', store) === 'sandbox' && loadMode(store) === 'sandbox', 'unknown mode falls back');
store.raw.set(MODE_KEY, '{bad');
check(loadMode(store) === 'sandbox', 'corrupt mode falls back');

// --- purchases -------------------------------------------------------------
const wallet = { ...fresh, credits: 5000 };
const bought = buyCar(wallet, '126p-652');
check(bought.ok && bought.profile.credits === 3200 && owns(bought.profile, '126p-652'), 'buying a car deducts cash and grants ownership');
check(wallet.credits === 5000 && wallet.owned.length === 1, 'a failed/successful buy never mutates the input');
check(buyCar(bought.profile, '126p-652').error === 'owned', 'duplicate buy rejected');
check(buyCar(wallet, 'not-a-car').error === 'unknown', 'unknown car rejected');
check(buyCar(wallet, 'ferrari-f40').error === 'funds', 'insufficient funds rejected');
check(buyCar(wallet, '126-594').error === 'owned', 'the starter cannot be bought twice');

const fitted = buyUpgrade(wallet, 'hayabusa');
check(fitted.ok && fitted.profile.credits === 800 && hasUpgrade(fitted.profile, 'hayabusa'), 'buying a swap grants the upgrade');
check(buyUpgrade(wallet, 'grille').ok && buyUpgrade(wallet, 'grille').profile.credits === 4750, 'cheap bolt-on price');
check(buyUpgrade(fitted.profile, 'hayabusa').error === 'owned', 'duplicate upgrade rejected');
check(buyUpgrade(wallet, 'nope').error === 'unknown', 'unknown upgrade rejected');
check(buyUpgrade({ ...wallet, credits: 100 }, 'bmw-s1000rr-500').error === 'funds', 'upgrade respects funds');
check(Object.keys(UPGRADE_PRICES).length >= 25, 'all swaps and tuning parts are priced');

// Career shop roster gating: only the dealership offers unowned cars.
check(shopAllows(fresh, 'garage', '126-594'), 'the owned starter is selectable in the garage');
check(!shopAllows(fresh, 'garage', 'ferrari-f40'), 'an unowned car is locked in the garage');
check(!shopAllows(fresh, 'customs', 'ferrari-f40'), 'an unowned car is locked at customs');
check(shopAllows(fresh, 'dealer', 'ferrari-f40'), 'the dealer offers unowned cars');
check(shopAllows(bought.profile, 'garage', '126p-652'), 'buying a car unlocks it in the garage');

// --- eligibility -----------------------------------------------------------
check(eligible(model('126-594'), 'maluch'), 'base 126 fits the Maluch Cup');
check(!eligible(model('golf-gti-1600'), 'maluch'), 'a Golf cannot enter the Maluch Cup');
check(eligible(model('cappuccino'), 'kei'), 'Cappuccino fits the kei limits');
check(!eligible(model('126-bis'), 'kei'), 'the 704 cc 126 Bis misses the kei cap');
check(eligible(model('126-594'), 'small') && !eligible(model('ferrari-f40'), 'small'), 'small class mass/hp caps');
check(eligible(model('c2p'), 'tractor') && !eligible(model('polonez-1500'), 'tractor'), 'tractor class uses physics type');
check(eligible(model('syrena-sport'), 'vintage') && !eligible(model('prius-xw10'), 'vintage'), 'vintage class uses year');
check(!eligible(model('126p-652'), 'missing-class'), 'unknown class rejects');
check(eligible(model('126-594'), 'small', 'hayabusa') === false, 'a swapped 126 cannot sneak into a small class');
check(effectiveSpec(model('126-594'), 'hayabusa').hp > 100, 'the swapped spec carries the new engine power');
check(effectiveSpec(model('126-594')).id === '126-594', 'family rules use the body id');
check(specAllowed({ id: 'x', type: 'car', mass: 900, hp: 70, cc: 700, year: 1980 }, { maxMass: 900, maxHp: 70 }), 'limits are inclusive');

// --- event scoring ---------------------------------------------------------
const shakedown = eventById('trial-shakedown');
check(rateResult(shakedown, { bestLap: 33 }) === 'gold', 'trial gold');
check(rateResult(shakedown, { bestLap: 39 }) === 'silver', 'trial silver');
check(rateResult(shakedown, { bestLap: 49 }) === 'bronze', 'trial bronze');
check(rateResult(shakedown, { bestLap: 51 }) === 'finish', 'participation floor');
check(payoutFor(shakedown, 'finish') === 150, 'a bad run still pays');
const delivery = eventById('delivery-village-lake');
check(rateResult(delivery, { condition: 0.95, time: 140 }) === 'gold', 'delivery gold');
check(rateResult(delivery, { condition: 0.8, time: 170 }) === 'silver', 'delivery silver with par slack');
check(rateResult(delivery, { condition: 0.6, time: 300 }) === 'finish', 'slow delivery drops to finish');
check(betterResult(shakedown, { medal: 'silver', best: 38, runs: 1 }, { medal: 'bronze', bestLap: 47 }).medal === 'silver', 'best medal is retained');
check(betterResult(shakedown, { medal: 'bronze', best: 47, runs: 1 }, { medal: 'bronze', bestLap: 44 }).best === 44, 'best lap improves');
check(betterResult(delivery, { medal: 'bronze', best: 0.6, runs: 1 }, { medal: 'silver', condition: 0.8 }).best === 0.8, 'best condition improves');
const sprint = eventById('sprint-runway');
check(sprint?.type === 'sprint' && sprint.classId === 'any', 'runway sprint is a class-any event');
check(rateResult(sprint, { time: 25 }) === 'gold', 'sprint gold');
check(rateResult(sprint, { time: 30 }) === 'silver', 'sprint silver');
check(rateResult(sprint, { time: 50 }) === 'finish', 'slow sprint drops to finish');
check(betterResult(sprint, { medal: 'bronze', best: 44, runs: 1 }, { medal: 'bronze', time: 38 }).best === 38,
  'best sprint time improves');

// --- unlock chain and awards -----------------------------------------------
check(isUnlocked(fresh, shakedown), 'the first event is open');
check(!isUnlocked(fresh, eventById('trial-open')), 'later events are locked');
const first = awardEvent(fresh, shakedown, { bestLap: 33 });
check(first.ok && first.medal === 'gold', 'event rated gold');
check(first.payout === 800 + shakedown.firstClear && first.firstClear, 'first clear pays a bonus');
check(first.profile.credits === STARTING_CREDITS + 1050, 'payout is credited');
check(isUnlocked(first.profile, eventById('trial-open')), 'a result unlocks the next event');
const replay = awardEvent(first.profile, shakedown, { bestLap: 38 });
check(replay.ok && !replay.firstClear && replay.payout === 550, 'replay pays no first-clear bonus');
check(replay.profile.results['trial-shakedown'].medal === 'gold', 'a worse replay cannot downgrade the medal');
check(replay.profile.results['trial-shakedown'].runs === 2, 'run count increases');
check(awardEvent(fresh, eventById('trial-open'), { bestLap: 30 }).error === 'locked', 'locked events pay nothing');
check(awardEvent(fresh, null, {}).ok === false, 'missing event rejected');

// Ownership, unlock and class are all checked together at entry time.
check(eligibleForEvent(first.profile, model('126-594'), shakedown), 'owned eligible car can enter');
check(!eligibleForEvent(fresh, model('ferrari-f40'), shakedown), 'unowned car cannot enter');
check(!eligibleForEvent(first.profile, model('ferrari-f40'), shakedown), 'wrong class cannot enter');
check(!eligibleForEvent(fresh, model('126-594'), eventById('trial-open')), 'locked event cannot be entered');

// --- career build slots are separate from sandbox --------------------------
const build = buildFromState({
  variantIndex: 1, hex: 0xf1c40f, colorId: 'giallo', trimId: 'none',
  swapId: null, tuningCode: 'stock',
});
saveBuildSlot(0, build, store);
check(loadSlots(store)[0]?.hex === 0xf1c40f, 'sandbox slot saved');
check(loadSlots(store, CAREER_BUILDS_KEY)[0] === null, 'career slots stay empty');
saveBuildSlot(0, buildFromState({
  variantIndex: 3, hex: 0x123456, colorId: 'blu', trimId: 'none',
  swapId: null, tuningCode: 'stock',
}), store, CAREER_BUILDS_KEY);
check(loadSlots(store)[0].hex === 0xf1c40f && loadSlots(store, CAREER_BUILDS_KEY)[0].hex === 0x123456, 'the two slot sets never cross');

if (errors.length) {
  console.error('career FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, events: EVENTS.length, classes: Object.keys(CLASSES).length, checks: 67 }));
