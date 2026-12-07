// Headless validation of the functional performance parts (no Phaser needed).
// Guards the registry/codes/sanitization, the build pipeline shared with the
// configurator and career, and the physics effects: tires warm and wear,
// brakes fade, aero loads the tires and gearing trades v-max for acceleration.
// Run: npm run mods
import { MODELS } from '../src/data/cars.js';
import {
  MODS, MOD_IDS, MOD_SLOTS, MOD_PRICES, defaultMods, modCode, parseMods,
  sanitizeMods, buildVariant, applyMods, modsSlotsFor, aeroFromParts,
} from '../src/data/mods.js';
import { UPGRADE_PRICES, effectiveSpec, eligible, CLASSES } from '../src/data/career.js';
import {
  SLOT_COUNT, emptySlots, loadSlots, saveBuildSlot, deleteBuildSlot, buildFromState,
} from '../src/data/buildSlots.js';
import { TUNING_PARTS, activeParts, parseTuning } from '../src/data/tuning.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { TireModel } from '../src/physics/TireModel.js';
import { EngineSound } from '../src/audio/EngineSound.js';
import { NitroSound } from '../src/audio/NitroSound.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const byId = (id) => MODELS.find((v) => v.id === id);
const maluch = byId('126p-652');
const cappuccino = byId('cappuccino');
check(!!maluch && !!cappuccino, 'fixture cars missing');

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
const GRASS = { mu: 0.45, extraDrag: 0.5, grass: true };
const dt = 1 / 120;

// ---------- registry ----------
check(new Set(MOD_IDS).size === MOD_IDS.length, 'duplicate mod id');
check(new Set(MOD_SLOTS.map((s) => s.id)).size === MOD_SLOTS.length, 'duplicate slot id');
for (const id of MOD_IDS) {
  const m = MODS[id];
  check(m.id === id && MOD_SLOTS.some((s) => s.id === m.slot), `${id}: bad id/slot`);
  check(typeof m.name === 'string' && typeof m.note === 'string' && m.note.length > 10,
    `${id}: missing UI copy`);
  check(typeof m.label === 'string' && m.label.length <= 5, `${id}: label too long for a chip`);
  check(typeof m.price === 'number' && m.price > 0, `${id}: no price`);
  check(MOD_PRICES[id] === m.price && UPGRADE_PRICES[id] === m.price, `${id}: price mismatch`);
  check(typeof m.fits === 'function' && typeof m.apply === 'function', `${id}: not applicable`);
  const applied = m.apply(maluch);
  check(applied && applied.physics && applied.mass > 0, `${id}: apply did not return a variant`);
}

// ---------- codes and sanitization ----------
const empty = defaultMods();
check(Object.values(empty).every((v) => v === 'none'), 'default mods has a part fitted');
check(modCode(empty) === '', 'bare car did not encode as empty');
check(modCode(null) === '', 'missing selection did not encode');
check(modCode(parseMods('tires-sport:brakes-race')) === 'tires-sport:brakes-race',
  'code did not round-trip');
check(parseMods('tires-sport:bogus:cam-sport').tires === 'tires-sport', 'unknown id was accepted');
check(parseMods('tires-sport:tires-track').tires === 'tires-sport',
  'two parts in one slot should keep the first one');
check(parseMods('').brakes === 'none' && parseMods(null).weight === 'none', 'empty code did not parse');

// Remaps are injected-only; the stock 126 is carburetted.
check(sanitizeMods({ engine: 'ecu-stage2' }, maluch).engine === 'none',
  'an ECU map followed the player into a carburetted car');
check(sanitizeMods({ engine: 'ecu-stage2' }, cappuccino).engine === 'ecu-stage2',
  'a valid remap was dropped');
check(sanitizeMods({ gearing: 'gear-short' }, byId('prius-xw10')).gearing === 'none',
  'a gearset landed in the eCVT hybrid');
check(sanitizeMods({ induction: 'turbo-large', nitro: 'nitro-large' }, byId('prius-xw10')).induction === 'none'
  && sanitizeMods({ induction: 'turbo-large', nitro: 'nitro-large' }, byId('prius-xw10')).nitro === 'none',
  'forced induction and nitrous landed on a hybrid');
check(modsSlotsFor(maluch).find((s) => s.id === 'engine').options.join() === 'none,cam-sport',
  'carburetted car should offer only the cam');
check(modsSlotsFor(cappuccino).find((s) => s.id === 'engine').options.length === 4,
  'injected car should see both ECU maps and the cam');

// ---------- build pipeline ----------
check(buildVariant(maluch) === maluch, 'an unmodified build must be the base variant');
const sports = buildVariant(maluch, null, 'tires-sport:brakes-race:gear-short:weight-light');
check(sports.physics.tireGrip === 1.1 && sports.physics.brakeGain === 1.35, 'tire/brake parts missing');
check(sports.physics.finalDrive > maluch.physics.finalDrive, 'short final drive was not applied');
check(sports.mass === maluch.mass - 45, 'weight reduction was not applied');
check(sports.hp === maluch.hp && sports.engine === maluch.engine, 'mods changed the engine identity');

const remapped = buildVariant(cappuccino, null, 'ecu-stage2');
check(remapped.hp > cappuccino.hp && remapped.torque > cappuccino.torque
  && remapped.redline === cappuccino.redline + 300, 'remap did not retune the engine');

const boosted = buildVariant(maluch, null, 'turbo-large');
const blown = buildVariant(maluch, null, 'supercharger');
const nos = buildVariant(maluch, null, 'nitro-large');
check(boosted.turbo === true && boosted.physics.boost.gain === 1.38 && boosted.hp > maluch.hp,
  'turbo kit did not add boost and a power estimate');
check(blown.supercharged === true && blown.physics.boost.threshold === 0
  && blown.physics.boost.tau < 0.1, 'supercharger is not instant');
check(nos.physics.nitro.capacity === 8 && nos.physics.nitro.force === 3800,
  'nitrous bottle was not installed');
check(modCode(parseMods('turbo-small:nitro-small')) === 'turbo-small:nitro-small',
  'induction and nitrous did not stack in one code');
check(buildVariant(maluch, null, 'turbo-large', 'grille:louver:none:mini-wing').physics.cdaDelta
  > buildVariant(maluch, null, '', 'grille:louver:none:mini-wing').physics.cdaDelta,
  'wing drag overwrote the intercooler drag');
const audio = new EngineSound();
audio.configure(boosted);
check(audio.turbo === true, 'a turbo kit did not enable the exhaust-driven audio');
audio.configure(blown);
check(audio.supercharged === true, 'a supercharger did not enable its belt whine');
const nosAudio = new NitroSound();
nosAudio.configure(nos);
check(nosAudio.enabled && nosAudio.intensity > 0.7, 'nitrous audio did not enable');
nosAudio.configure(maluch);
check(!nosAudio.enabled, 'nitrous audio played on a stock car');

const winged = buildVariant(maluch, null, '', 'grille:louver:none:mini-wing');
check(winged.physics.downforce > 1 && winged.physics.cdaDelta > 0,
  'a fitted wing did not add downforce and drag');
check(winged.physics.dfSplit < 0.5, 'a rear wing should load the rear axle more');
check(buildVariant(maluch, null, 'tires-sport', 'grille:louver:none:mini-wing').physics.tireGrip === 1.1
  && buildVariant(maluch, null, 'tires-sport', 'grille:louver:none:mini-wing').physics.downforce > 0,
  'performance parts and aero overlays did not stack');
check(aeroFromParts(activeParts(parseTuning('stock'))) === null, 'stock tuning added aero');
check(aeroFromParts([TUNING_PARTS.flatbed]) === null, 'the Star flatbed must stay cosmetic');
check(aeroFromParts([TUNING_PARTS.tent]) === null, 'the Żuk tent must stay cosmetic');

// ---------- stateful tires ----------
const tire = new TireModel(MODS['tires-track'].apply(maluch).physics.tire);
tire.setSurface(0.8);
const coldGrip = tire.front;
for (let i = 0; i < 2400; i++) {
  tire.update(dt, {
    speed: 25, slipF: 0.02, slipR: 0.02,
    brakeF: 0, brakeR: 0, loadF: 3000, loadR: 3000,
  });
}
check(tire.tempF > 80, 'semi-slicks did not come up to temperature');
check(tire.front > coldGrip + 0.1, 'warm tires did not gain grip');
check(tire.wearF < 1 && tire.wearR < 1, 'tires did not wear with use');
tire.reset();
check(tire.tempF === 20 && tire.wearF === 1, 'tire reset did not restore a fresh set');
const wet = new TireModel(MODS['tires-wet'].apply(maluch).physics.tire);
wet.setSurface(0.8);
const dryGrip = wet.front;
wet.setSurface(0.4);
check(wet.front > dryGrip, 'wet compound gained nothing on a low-mu surface');

// ---------- physics effects ----------
function brakeDistance(variant) {
  const car = new CarPhysics(variant);
  car.reset({ x: 0, y: 0, heading: 0 });
  car.vx = 20; car.speed = 20;
  let d = 0, t = 0;
  while (t < 8 && car.speed > 0.5) {
    car.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: false }, ASPHALT);
    d += car.speed * dt;
    t += dt;
  }
  return d;
}
const stockStop = brakeDistance(maluch);
const padStop = brakeDistance(buildVariant(maluch, null, 'brakes-race'));
check(padStop < stockStop - 2, `race pads did not shorten the stop (${padStop.toFixed(1)} vs ${stockStop.toFixed(1)} m)`);
// Wings load the tires without asking the pedal for more force, so their
// benefit shows up in cornering rather than in a pedal-limited straight stop.
// Rear slip angle is the clearest readout: more rear load means the same
// steering input scrubs less before the tires let go.
function rearSlip(variant) {
  const car = new CarPhysics(variant);
  car.reset({ x: 0, y: 0, heading: 0 });
  car.vx = 25; car.speed = 25;
  let worst = 0;
  for (let i = 0; i < 240; i++) {
    car.step(dt, { throttle: 0.1, brake: 0, steer: 0.45, handbrake: false }, ASPHALT);
    worst = Math.max(worst, Math.abs(car.slipR));
  }
  return worst;
}
const stockSlip = rearSlip(maluch);
const wingSlip = rearSlip(winged);
check(wingSlip < stockSlip - 0.01,
  `aero did not add cornering grip (${wingSlip.toFixed(3)} vs ${stockSlip.toFixed(3)} rad slip)`);

// The 126 is drag-limited near its published v-max, so gearing shows up in
// acceleration rather than in a higher terminal speed.
function launchSpeed(variant) {
  const car = new CarPhysics(variant);
  car.reset({ x: 0, y: 0, heading: 0 });
  for (let i = 0; i < 240; i++) {
    if (car.rpm > variant.redline * 0.9 && car.gear < car.gears.length) car.shift(1);
    car.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ASPHALT);
  }
  return car.speed;
}
const shortSpeed = launchSpeed(buildVariant(maluch, null, 'gear-short'));
const tallSpeed = launchSpeed(buildVariant(maluch, null, 'gear-tall'));
check(shortSpeed > tallSpeed + 1,
  `short gearing did not improve acceleration (${shortSpeed.toFixed(1)} vs ${tallSpeed.toFixed(1)} m/s)`);

const stockCar = new CarPhysics(cappuccino);
const tunedCar = new CarPhysics(remapped);
check(tunedCar.torque(remapped.torqueRpm) > stockCar.torque(cappuccino.torqueRpm),
  'remap did not raise torque at its peak');

// Boost needs exhaust energy and time to build; a supercharger is immediate.
function spoolAfter(variant, seconds) {
  const car = new CarPhysics(variant);
  car.reset({ x: 0, y: 0, heading: 0 });
  car.vx = 25; car.speed = 25;
  for (let i = 0; i < seconds * 120; i++) {
    car.step(dt, { throttle: 1, brake: 0, steer: 0 }, ASPHALT);
  }
  return car.spool;
}
const smallSpool = spoolAfter(buildVariant(maluch, null, 'turbo-small'), 0.5);
const largeSpool = spoolAfter(boosted, 0.5);
check(smallSpool > largeSpool + 0.1 && largeSpool > 0.2,
  `turbo sizes did not spool differently (${smallSpool.toFixed(2)} vs ${largeSpool.toFixed(2)})`);
check(spoolAfter(blown, 0.2) > 0.9, 'supercharger did not respond immediately');
const baseCar = new CarPhysics(maluch);
const boostedCar = new CarPhysics(boosted);
boostedCar.spool = 1;
check(boostedCar.torque(maluch.torqueRpm) > baseCar.torque(maluch.torqueRpm) * 1.3,
  'full boost did not raise the torque curve');

// Per-wheel layer: four independent compounds, left/right slip, locked-wheel
// detection. Order is FL, FR, RL, RR; `tires-X` sets all four, then corners
// override.
const mixed = buildVariant(maluch, null, 'tires-sport:tire-fl-track:tire-rr-wet');
check(mixed.physics.wheels.map((w) => w.id).join() === 'track,sport,sport,wet',
  `mixed tire set did not build FL/FR/RL/RR (${mixed.physics.wheels.map((w) => w.id).join()})`);
const wheelCar = new CarPhysics(mixed);
wheelCar.reset({ x: 0, y: 0, heading: 0 });
wheelCar.vx = 20; wheelCar.speed = 20;
for (let i = 0; i < 60; i++) {
  wheelCar.step(dt, { throttle: 0.3, brake: 0, steer: 0.4, handbrake: false }, ASPHALT);
}
check(wheelCar.wheels.length === 4 && Array.isArray(wheelCar.wheelLock),
  'per-wheel physics did not activate');
check(wheelCar.wheelSlip[0] !== wheelCar.wheelSlip[1],
  'left and right slip angles were not tracked separately');
check(wheelCar.wheels[0].spec.id === 'track' && wheelCar.wheels[3].spec.id === 'wet',
  'per-corner compounds did not reach the physics');

// ABS: same pads, no aid vs ABS, same car. Without it a wheel can lock; ABS
// stops shorter.
const splitBase = 'tires-sport:brakes-race';
check(brakeDistance(buildVariant(maluch, null, splitBase))
  > brakeDistance(buildVariant(maluch, null, splitBase + ':abs-race')),
'ABS did not shorten the stop');
check(buildVariant(maluch, null, splitBase + ':abs-race').physics.abs.limit === 0.97,
  'ABS data was not applied');

// Traction control: a spinning launch on grass is tamed.
const launchVariant = buildVariant(maluch, null, 'turbo-large');
function launchSpin(variant, secs = 3) {
  const car = new CarPhysics(variant);
  car.reset({ x: 0, y: 0, heading: 0 });
  for (let i = 0; i < secs * 120; i++) car.step(dt, { throttle: 1, brake: 0, steer: 0 }, GRASS);
  return { spin: car.wheelspin, speed: car.speed };
}
check(launchSpin(launchVariant).spin, 'baseline launch on grass did not spin');
check(!launchSpin(buildVariant(maluch, null, 'turbo-large:tc-street')).spin,
  'traction control did not stop wheelspin');

// LSD: proper torque transfer. An open diff gives equal torque and caps at
// the weaker wheel; an LSD shifts surplus to the wheel with grip left.
const lsdCar = new CarPhysics(maluch);
const lsd = { lock: 0.9, preload: 0.3, coast: 0.7 };
const [openL, openR] = lsdCar.splitWheelForce(1300, 800, 600, null);
const [lsdL, lsdR] = lsdCar.splitWheelForce(1300, 800, 600, lsd);
check(openL === 600 && openR === 600, `open diff was not equal (${openL}/${openR})`);
check(Math.abs(lsdL - 600) > 1 && lsdR === 600
  && lsdL + lsdR > openL + openR && lsdL + lsdR <= 1300,
`LSD did not transfer torque (${lsdL.toFixed(1)}/${lsdR.toFixed(1)})`);
check(buildVariant(maluch, null, 'lsd-2way').physics.lsd.lock === 0.9,
  'LSD data was not applied');

// Nitrous only fires on throttle in a forward gear, drains, and stays empty
// through a checkpoint reset. On grass it hits the grip cap and spins.
const nosCar = new CarPhysics(nos);
nosCar.reset({ x: 0, y: 0, heading: 0 });
nosCar.vx = 15; nosCar.speed = 15;
for (let i = 0; i < 60; i++) {
  nosCar.step(dt, { throttle: 1, brake: 0, steer: 0, nitro: true }, ASPHALT);
}
const usedBottle = nosCar.nitroCharge;
check(nosCar.nitroActive && usedBottle < nos.physics.nitro.capacity,
  'nitrous did not fire or drain the bottle');
nosCar.reset({ x: 0, y: 0, heading: 0 });
check(nosCar.nitroCharge === usedBottle, 'a checkpoint reset refilled the bottle');
nosCar.refillNitro();
check(nosCar.nitroCharge === nos.physics.nitro.capacity, 'a fresh run did not refill the bottle');
const coasting = new CarPhysics(nos);
coasting.reset({ x: 0, y: 0, heading: 0 });
coasting.vx = 15; coasting.speed = 15;
coasting.step(dt, { throttle: 0, brake: 0, steer: 0, nitro: true }, ASPHALT);
check(!coasting.nitroActive, 'nitrous fired with the throttle shut');
const grassNos = new CarPhysics(nos);
grassNos.reset({ x: 0, y: 0, heading: 0 });
grassNos.vx = 12; grassNos.speed = 12;
for (let i = 0; i < 30; i++) {
  grassNos.step(dt, { throttle: 1, brake: 0, steer: 0, nitro: true }, GRASS);
}
check(grassNos.wheelspin, 'nitrous ignored the traction limit on grass');

// Brake fade must recover when the pedal is released.
const fading = new CarPhysics(buildVariant(maluch, null, 'brakes-sport'));
fading.reset({ x: 0, y: 0, heading: 0 });
fading.vx = 25; fading.speed = 25;
for (let i = 0; i < 240; i++) {
  fading.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: false }, ASPHALT);
}
const hot = fading.brakeTemp;
check(hot > 0.2, 'brakes did not heat up under hard use');
for (let i = 0; i < 480; i++) {
  fading.step(dt, { throttle: 0, brake: 0, steer: 0, handbrake: false }, ASPHALT);
}
check(fading.brakeTemp < hot * 0.5, 'brakes did not cool down');

// ---------- career and saves ----------
const spec = effectiveSpec(cappuccino, null, 'ecu-stage2');
check(spec.hp === remapped.hp && spec.mass === cappuccino.mass, 'class spec ignored the mod');
check(eligible(cappuccino, 'small') && !eligible(cappuccino, 'small', null, 'ecu-stage2'),
  'a remapped kei car must not pass as a stock 70 hp entry');
check(!eligible(byId('golf-gti-1600'), 'kei'), 'sanity: the Golf is not a kei car');

function fakeStore() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    raw: data,
  };
}
const store = fakeStore();
const build = buildFromState({
  variantIndex: 1, hex: 0xf1c40f, colorId: 'giallo', trimId: 'none',
  swapId: null, tuningCode: 'stock', modsCode: 'tires-track:brakes-sport',
});
check(build.modsCode === 'tires-track:brakes-sport' && SLOT_COUNT === 3, 'build did not carry mods');
check(saveBuildSlot(0, build, store)[0]?.modsCode === build.modsCode, 'mods code was not saved');
check(loadSlots(store)[0].modsCode === build.modsCode, 'mods code did not survive a reload');
check(deleteBuildSlot(0, store).every((s) => s === null), 'delete failed');
const legacy = { ...build };
delete legacy.modsCode;
store.raw.set('od.builds.v1', JSON.stringify([legacy, null, null]));
check(loadSlots(store)[0]?.tuningCode === 'stock', 'a save made before performance parts was rejected');
check(emptySlots().length === SLOT_COUNT, 'slot count changed');

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, mods: MOD_IDS.length, slots: MOD_SLOTS.length }));
