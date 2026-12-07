// Headless validation of per-car setups (no browser needed).
// Mods — paint, engine swap, tuning, performance parts — are stored on the
// specific car they were fitted to. Nothing migrates from car to car, a
// fresh car is stock, saved entries are re-sanitized for that exact car,
// and the map round-trips through storage.
// Run: npm run car-setups
import { MODELS } from '../src/data/cars.js';
import {
  CAR_SETUPS_KEY, carKeyFor, emptyCarSetup, sanitizeCarSetup, setupForCar,
  loadCarSetups, persistCarSetups, clearCarSetups,
} from '../src/data/carSetups.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const maluch = MODELS.find((m) => m.id === '126p-652');
const star = MODELS.find((m) => m.id === 'star-25') ?? MODELS.find((m) => /star/i.test(m.id));
check(!!maluch, 'fixture car missing');

// ---------- identity ----------
check(carKeyFor(maluch) === maluch.id, 'car key is the stable model id');
check(carKeyFor(null) === '' && carKeyFor({}) === '', 'missing model has no key');

// ---------- stock defaults ----------
const stock = emptyCarSetup(maluch);
check(stock.swapId === null && stock.tuningCode === 'stock' && stock.modsCode === '',
  'fresh car starts stock');
check(stock.trimId === 'none', 'fresh car has no paint trim');
check(Number.isInteger(stock.hex) && stock.hex >= 0 && stock.hex <= 0xffffff,
  'fresh car has a valid paint hex');
check(setupForCar({}, maluch).modsCode === '', 'untouched car is stock');

// ---------- per-car isolation ----------
const kitted = {
  hex: 0x112233, colorId: 'custom', trimId: 'stripe', swapId: null,
  tuningCode: 'stock', modsCode: 'brakes-race:weight-light',
};
const setups = { [carKeyFor(maluch)]: kitted };
const mine = setupForCar(setups, maluch);
check(mine.hex === 0x112233 && mine.colorId === 'custom' && mine.trimId === 'stripe',
  'saved paint restores on this car');
check(mine.modsCode.includes('brakes-race') && mine.modsCode.includes('weight-light'),
  'saved performance parts restore on this car');
// The same parts must NOT appear on a different car.
const other = MODELS.find((m) => m.id !== maluch.id && m.physics?.type === 'car' && (m.mass ?? 0) > 600);
const otherSetup = setupForCar(setups, other);
check(otherSetup.modsCode === '' && otherSetup.swapId === null,
  'mods do not migrate to another car');
check(otherSetup.hex !== 0x112233 || other.paint === maluch.paint,
  'paint does not migrate to another car');

// ---------- sanitization against this exact car ----------
const bogus = sanitizeCarSetup({
  hex: -5, colorId: 123, trimId: 'nope', swapId: 'not-a-swap',
  tuningCode: 'bogus:louver', modsCode: 'not-a-part:brakes-sport',
}, maluch);
check(Number.isInteger(bogus.hex) && bogus.hex >= 0 && bogus.hex <= 0xffffff, 'bad hex rejected');
check(typeof bogus.colorId === 'string', 'bad color id rejected');
check(bogus.trimId === 'none', 'unknown trim rejected');
check(bogus.swapId === null, 'unknown swap rejected');
check(!bogus.tuningCode.includes('bogus'), 'unknown tuning part dropped');
check(!bogus.modsCode.includes('not-a-part'), 'unknown mod dropped');
check(bogus.modsCode.includes('brakes-sport'), 'fittable mod kept');
check(sanitizeCarSetup(null, maluch).modsCode === '', 'null entry is stock');
check(sanitizeCarSetup('junk', maluch).trimId === 'none', 'non-object entry is stock');

// A swap saved on one car cannot land on a car of another family.
const fiatSwapSaved = sanitizeCarSetup({ swapId: 'hayabusa' }, maluch);
check(fiatSwapSaved.swapId === 'hayabusa', 'family swap restores on its own car');
if (star) {
  const onStar = sanitizeCarSetup({ swapId: 'hayabusa' }, star);
  check(onStar.swapId === null, 'a swap cannot land on a car without that family');
}

// ---------- storage round-trip ----------
function fakeStore() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    raw: data,
  };
}
const store = fakeStore();
check(Object.keys(loadCarSetups(store)).length === 0, 'fresh storage is empty');
persistCarSetups(setups, store, CAR_SETUPS_KEY);
const readBack = loadCarSetups(store, CAR_SETUPS_KEY);
check(readBack[carKeyFor(maluch)]?.modsCode === kitted.modsCode, 'per-car map round-trips');
check(setupForCar(readBack, maluch).hex === 0x112233, 'restored from storage onto the same car');
check(setupForCar(readBack, other).modsCode === '', 'storage does not leak to another car');
store.raw.set(CAR_SETUPS_KEY, '{not json');
check(Object.keys(loadCarSetups(store, CAR_SETUPS_KEY)).length === 0, 'corrupt storage reads empty');
store.raw.set(CAR_SETUPS_KEY, JSON.stringify(['nope']));
check(Object.keys(loadCarSetups(store, CAR_SETUPS_KEY)).length === 0, 'non-object storage reads empty');
store.raw.set(CAR_SETUPS_KEY, JSON.stringify({ x: null, y: 5, z: [], [maluch.id]: { hex: 1 } }));
const filtered = loadCarSetups(store, CAR_SETUPS_KEY);
check(!('x' in filtered) && !('y' in filtered) && !('z' in filtered), 'junk entries filtered');
check(filtered[maluch.id]?.hex === 1, 'valid entries kept');
check(Object.keys(loadCarSetups(null)).length === 0, 'no storage is safe');
clearCarSetups(store, CAR_SETUPS_KEY);
check(Object.keys(loadCarSetups(store, CAR_SETUPS_KEY)).length === 0, 'clear wipes the map');
clearCarSetups(null); // no throw

if (errors.length) {
  console.error('car setups FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks: 24 }));
