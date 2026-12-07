// Headless validation of the customs shop data (no Phaser / Web Audio needed).
// Guards every swap family: every engine must produce a drivable variant whose
// sound and physics agree with its spec sheet. The Fiat six keep their original
// ids so old saved builds still resolve. RGB paint is also checked here.
// Run: npm run customs
import { MODELS, PAINT_COLORS, resolveColor, customColor } from '../src/data/cars.js';
import {
  SWAP_BASE, SWAP_ENGINES, GOLF_SWAP_BASE, GOLF_SWAP_ENGINES,
  POLONEZ_SWAP_BASE, POLONEZ_SWAP_ENGINES, POLONEZ_STOCK_SWAP,
  FIAT_500_SWAP_BASE, FIAT_500_SWAP_ENGINES, FIAT_500_STOCK_SWAP,
  MINI_SWAP_BASE, MINI_SWAP_ENGINES, MINI_STOCK_SWAP,
  CAPPUCCINO_SWAP_BASE, CAPPUCCINO_SWAP_ENGINES, CAPPUCCINO_STOCK_SWAP,
  BEETLE_SWAP_BASE, BEETLE_SWAP_ENGINES, BEETLE_STOCK_SWAP,
  LC40_PETROL_SWAP_BASE, LC40_PETROL_SWAP_ENGINES, LC40_PETROL_STOCK_SWAP,
  LC40_DIESEL_SWAP_BASE, LC40_DIESEL_SWAP_ENGINES, LC40_DIESEL_STOCK_SWAP,
  OLDS_88_SWAP_BASE, OLDS_88_SWAP_ENGINES, OLDS_88_STOCK_SWAP,
  ZUK_SWAP_BASE, ZUK_SWAP_ENGINES, ZUK_STOCK_SWAP,
  STOCK_SWAP, swapById, swapFamilyForModel, buildSwapVariant, allSwapVariants,
} from '../src/data/swaps.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { EngineSound } from '../src/audio/EngineSound.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const FIAT_IDS = ['bmw-k75', 'hayabusa', 'fire-1200', 'honda-d16y2', 'vw-type4', 'subaru-ej22'];
const GOLF_IDS = ['vw-18t-20v', 'vw-20-16v', 'vw-20-tsi', 'vw-vr6-turbo', 'honda-b16'];
const POLONEZ_IDS = ['rover-k18', 'opel-c20xe', 'opel-c25xe', 'bmw-m52', 'mercedes-m111-kompressor'];
const CINQUECENTO_IDS = ['honda-b16-500', 'subaru-ej25-500', 'hayabusa-500', 'bmw-s1000rr-500'];
const MINI_IDS = ['honda-k20a2-mini', 'honda-b16-mini', 'yamaha-r1-mini'];
const CAPPUCCINO_IDS = ['honda-k20a2-cappuccino', 'hayabusa-cappuccino', 'gm-ecotec-cappuccino'];
const BEETLE_IDS = ['vw-type4-beetle', 'porsche-912-beetle', 'subaru-ej22-beetle',
  'subaru-ej25-beetle', 'vw-18t-20v-beetle', 'hayabusa-beetle', 'mazda-13b-beetle'];
const LC40_PETROL_IDS = ['3f-lc40', '3fe-lc40', '1fz-lc40'];
const LC40_DIESEL_IDS = ['2b-lc40', '3b-lc40', '13bt-lc40', '14bt-lc40', '2h-lc40'];
const OLDS_IDS = ['olds-diesel-57', 'cadillac-500', 'buick-455-stage1', 'mopar-426-hemi', 'chevy-ls3'];
const ZUK_IDS = ['andoria-4c90-zuk', 'andoria-4ct90-zuk', 'fso-15-zuk', 'fso-20-zuk',
  'xud9te-zuk', 'bmw-m52b20-zuk', 'bmw-m62b44-zuk'];
check(SWAP_ENGINES.length === 6 && FIAT_IDS.every((id) => SWAP_ENGINES.some((e) => e.id === id)),
  'the original six Fiat swaps changed');
check(GOLF_SWAP_ENGINES.length === 5 && GOLF_IDS.every((id) => GOLF_SWAP_ENGINES.some((e) => e.id === id)),
  'the five Golf swaps are incomplete');
check(POLONEZ_SWAP_ENGINES.length === 5 && POLONEZ_IDS.every((id) => POLONEZ_SWAP_ENGINES.some((e) => e.id === id)),
  'the five Polonez swaps are incomplete');
check(FIAT_500_SWAP_ENGINES.length === 4 && CINQUECENTO_IDS.every((id) => FIAT_500_SWAP_ENGINES.some((e) => e.id === id)),
  'the four Cinquecento swaps are incomplete');
check(MINI_SWAP_ENGINES.length === 3 && MINI_IDS.every((id) => MINI_SWAP_ENGINES.some((e) => e.id === id)),
  'the three Mini swaps are incomplete');
check(CAPPUCCINO_SWAP_ENGINES.length === 3 && CAPPUCCINO_IDS.every((id) => CAPPUCCINO_SWAP_ENGINES.some((e) => e.id === id)),
  'the three Cappuccino swaps are incomplete');
check(BEETLE_SWAP_ENGINES.length === 7 && BEETLE_IDS.every((id) => BEETLE_SWAP_ENGINES.some((e) => e.id === id)),
  'the seven Beetle swaps are incomplete');
check(LC40_PETROL_SWAP_ENGINES.length === 3 && LC40_PETROL_IDS.every((id) => LC40_PETROL_SWAP_ENGINES.some((e) => e.id === id)),
  'the three Land Cruiser petrol swaps are incomplete');
check(LC40_DIESEL_SWAP_ENGINES.length === 5 && LC40_DIESEL_IDS.every((id) => LC40_DIESEL_SWAP_ENGINES.some((e) => e.id === id)),
  'the five Land Cruiser diesel swaps are incomplete');
check(OLDS_88_SWAP_ENGINES.length === 5 && OLDS_IDS.every((id) => OLDS_88_SWAP_ENGINES.some((e) => e.id === id)),
  'the five Oldsmobile swaps are incomplete');
check(ZUK_SWAP_ENGINES.length === 7 && ZUK_IDS.every((id) => ZUK_SWAP_ENGINES.some((e) => e.id === id)),
  'the seven Żuk swaps are incomplete');
check(LC40_PETROL_SWAP_ENGINES.every((e) => !e.diesel) && LC40_DIESEL_SWAP_ENGINES.every((e) => e.diesel),
  'Land Cruiser swaps must stay fuel-type specific');
const ALL_ENGINES = [...SWAP_ENGINES, ...GOLF_SWAP_ENGINES, ...POLONEZ_SWAP_ENGINES, ...FIAT_500_SWAP_ENGINES, ...MINI_SWAP_ENGINES, ...CAPPUCCINO_SWAP_ENGINES, ...BEETLE_SWAP_ENGINES, ...LC40_PETROL_SWAP_ENGINES, ...LC40_DIESEL_SWAP_ENGINES, ...OLDS_88_SWAP_ENGINES, ...ZUK_SWAP_ENGINES];
check(new Set(ALL_ENGINES.map((e) => e.id)).size === ALL_ENGINES.length, 'duplicate swap id');
for (const id of [...FIAT_IDS, ...GOLF_IDS, ...POLONEZ_IDS, ...CINQUECENTO_IDS, ...MINI_IDS, ...CAPPUCCINO_IDS, ...BEETLE_IDS, ...LC40_PETROL_IDS, ...LC40_DIESEL_IDS, ...OLDS_IDS, ...ZUK_IDS]) check(!!swapById(id), `missing swap ${id}`);
check(swapById('does-not-exist') === null, 'unknown swap did not return null');
check(!!SWAP_BASE && SWAP_BASE.id === '126p-652', 'Fiat swap base is not the 126p');
check(!!GOLF_SWAP_BASE && GOLF_SWAP_BASE.id === 'golf-gti-1600', 'Golf swap base is not the GTI');
check(!!POLONEZ_SWAP_BASE && POLONEZ_SWAP_BASE.id === 'polonez-1500', 'Polonez swap base is not the 1500');
check(!!FIAT_500_SWAP_BASE && FIAT_500_SWAP_BASE.id === 'fiat-500-f', 'Cinquecento swap base is not the 500 F');
check(!!MINI_SWAP_BASE && MINI_SWAP_BASE.id === 'mini-cooper', 'Mini swap base is not the 997 Cooper');
check(!!CAPPUCCINO_SWAP_BASE && CAPPUCCINO_SWAP_BASE.id === 'cappuccino', 'Cappuccino swap base is not the EA11R');
check(swapFamilyForModel(SWAP_BASE)?.id === 'fiat-126', 'Fiat 126 family lookup failed');
check(swapFamilyForModel(GOLF_SWAP_BASE)?.id === 'vw-golf-mk1', 'Golf family lookup failed');
check(swapFamilyForModel(POLONEZ_SWAP_BASE)?.id === 'fso-polonez', 'Polonez family lookup failed');
check(swapFamilyForModel(FIAT_500_SWAP_BASE)?.id === 'fiat-500', 'Cinquecento family lookup failed');
check(swapFamilyForModel(MINI_SWAP_BASE)?.id === 'mini', 'Mini family lookup failed');
check(swapFamilyForModel(CAPPUCCINO_SWAP_BASE)?.id === 'suzuki-cappuccino', 'Cappuccino family lookup failed');
check(BEETLE_SWAP_BASE.id === 'beetle-1303', 'Beetle swap base is not the 1303 S');
check(swapFamilyForModel(BEETLE_SWAP_BASE)?.id === 'vw-beetle', 'Beetle family lookup failed');
check(!!OLDS_88_SWAP_BASE && OLDS_88_SWAP_BASE.id === 'oldsmobile-delta-88-town-sedan', 'Oldsmobile swap base is not the Town Sedan');
check(swapFamilyForModel(OLDS_88_SWAP_BASE)?.id === 'oldsmobile-88', 'Oldsmobile family lookup failed');
check(!!ZUK_SWAP_BASE && ZUK_SWAP_BASE.id === 'zuk-a05', 'Żuk swap base is not the A-05');
check(swapFamilyForModel(ZUK_SWAP_BASE)?.id === 'fsc-zuk', 'Żuk family lookup failed');
check(swapFamilyForModel(MODELS[4]) === null, 'a car with no swap programme got one');
check(STOCK_SWAP.id === 'stock' && STOCK_SWAP.cc === 652, 'Fiat 126 stock row is broken');
check(POLONEZ_STOCK_SWAP.id === 'stock' && POLONEZ_STOCK_SWAP.cc === 1481, 'Polonez stock row is broken');
check(FIAT_500_STOCK_SWAP.id === 'stock' && FIAT_500_STOCK_SWAP.cc === 499.5, 'Cinquecento stock row is broken');
check(MINI_STOCK_SWAP.id === 'stock' && MINI_STOCK_SWAP.cc === 997, 'Mini stock row is broken');
check(CAPPUCCINO_STOCK_SWAP.id === 'stock' && CAPPUCCINO_STOCK_SWAP.cc === 657, 'Cappuccino stock row is broken');
check(BEETLE_STOCK_SWAP.id === 'stock' && BEETLE_STOCK_SWAP.cc === 1584, 'Beetle stock row is broken');
check(LC40_PETROL_STOCK_SWAP.id === 'stock' && LC40_PETROL_STOCK_SWAP.cc === 4230, 'Land Cruiser petrol stock row is broken');
check(LC40_DIESEL_STOCK_SWAP.id === 'stock' && LC40_DIESEL_STOCK_SWAP.cc === 2977, 'Land Cruiser diesel stock row is broken');
check(OLDS_88_STOCK_SWAP.id === 'stock' && OLDS_88_STOCK_SWAP.cc === 7456, 'Oldsmobile stock row is broken');
check(ZUK_STOCK_SWAP.id === 'stock' && ZUK_STOCK_SWAP.cc === 2120, 'Żuk stock row is broken');
check(buildSwapVariant('nope') === null, 'unknown swap built a variant');

// Each family gets its own base, stock row and tuned engine list.
const FAMILIES = [
  { id: 'fiat-126', base: SWAP_BASE, engines: SWAP_ENGINES, built: allSwapVariants() },
  { id: 'vw-golf-mk1', base: GOLF_SWAP_BASE, engines: GOLF_SWAP_ENGINES, built: allSwapVariants('vw-golf-mk1') },
  { id: 'fso-polonez', base: POLONEZ_SWAP_BASE, engines: POLONEZ_SWAP_ENGINES, built: allSwapVariants('fso-polonez') },
  { id: 'fiat-500', base: FIAT_500_SWAP_BASE, engines: FIAT_500_SWAP_ENGINES, built: allSwapVariants('fiat-500') },
  { id: 'mini', base: MINI_SWAP_BASE, engines: MINI_SWAP_ENGINES, built: allSwapVariants('mini') },
  { id: 'suzuki-cappuccino', base: CAPPUCCINO_SWAP_BASE, engines: CAPPUCCINO_SWAP_ENGINES, built: allSwapVariants('suzuki-cappuccino') },
  { id: 'vw-beetle', base: BEETLE_SWAP_BASE, engines: BEETLE_SWAP_ENGINES, built: allSwapVariants('vw-beetle') },
  { id: 'lc40-petrol', base: LC40_PETROL_SWAP_BASE, engines: LC40_PETROL_SWAP_ENGINES, built: allSwapVariants('lc40-petrol') },
  { id: 'lc40-diesel', base: LC40_DIESEL_SWAP_BASE, engines: LC40_DIESEL_SWAP_ENGINES, built: allSwapVariants('lc40-diesel') },
  { id: 'oldsmobile-88', base: OLDS_88_SWAP_BASE, engines: OLDS_88_SWAP_ENGINES, built: allSwapVariants('oldsmobile-88') },
  { id: 'fsc-zuk', base: ZUK_SWAP_BASE, engines: ZUK_SWAP_ENGINES, built: allSwapVariants('fsc-zuk') },
];
check(FAMILIES.map((f) => f.built.length).join(',') === '6,5,5,4,3,3,7,3,5,5,7',
  'a family lost an engine in allSwapVariants()');
check(swapFamilyForModel(MODELS.find((m) => m.id === 'land-cruiser-j40'))?.id === 'lc40-petrol',
  'FJ40 must only offer petrol swaps');
check(swapFamilyForModel(MODELS.find((m) => m.id === 'land-cruiser-bj40'))?.id === 'lc40-diesel',
  'BJ40 must only offer diesel swaps');

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
for (const family of FAMILIES) {
  for (const e of family.engines) {
    const v = buildSwapVariant(e.id, family.base);
    check(v.id === `${family.base.id}-${e.id}`, `${e.id}: wrong variant id`);
    check(v.name.includes(e.name), `${e.id}: name missing from variant`);
    check(v.mass > family.base.mass, `${e.id}: installed mass did not increase`);
    check(v.redline > (e.diesel ? 3000 : 4000) && v.redline <= 15000,
      `${e.id}: implausible redline`);
    check(v.engine === e.engine && v.cc === e.cc, `${e.id}: spec sheet did not follow the engine`);
    check(v.sound === e.sound, `${e.id}: sound profile was not applied`);
    check(v.physics.finalDrive === e.physics.finalDrive && v.physics.cda === e.physics.cda,
      `${e.id}: tuned physics was not applied`);
    check(v.sprite === family.base.sprite && v.physics.gears === family.base.physics.gears,
      `${e.id}: the car body / gearbox got replaced along with the engine`);
    check(v.swap?.family === family.id, `${e.id}: swap family metadata missing`);
    check(typeof e.source === 'string' && e.source.length > 10, `${e.id}: no research source`);
    check(e.torque > 0 && e.hp > 0 && e.cc > 500, `${e.id}: implausible specs`);

    // Firing rate follows cylinder count; aspiration/cycle flags follow the
    // engine, so the turbo fours and the six actually sound like themselves.
    const sound = new EngineSound();
    sound.configure(v);
    check(sound.cylinders === e.cylinders, `${e.id}: cylinder count wrong in audio`);
    check(sound.twoStroke === !!e.twoStroke && sound.turbo === !!e.turbo
      && sound.diesel === !!e.diesel, `${e.id}: wrong cycle/aspiration/fuel flags`);
    check(Math.abs(sound.pulsesPerRev - e.cylinders / 2) < 0.001,
      `${e.id}: wrong firing rate ${sound.pulsesPerRev}`);
    check(sound.startProfile.whine === e.sound.starter.whine,
      `${e.id}: starter whine not configured`);
    check(sound.supercharged === !!e.sound.supercharged,
      `${e.id}: supercharger flag not configured`);

    // The variant must actually drive: no NaNs, an honest rpm readout and a
    // straight-line top speed close to the estimate printed in the shop.
    const car = new CarPhysics(v);
    let t = 0, maxSpeed = 0;
    while (t < 45) {
      if (car.rpm > v.redline * 0.9 && car.gear < car.gears.length) car.shift(1);
      car.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ASPHALT);
      maxSpeed = Math.max(maxSpeed, car.vx);
      t += 1 / 120;
    }
    const top = maxSpeed * 3.6;
    check(Number.isFinite(car.x) && Number.isFinite(car.y) && Number.isFinite(car.rpm),
      `${e.id}: physics produced NaN`);
    check(car.rpm <= v.redline, `${e.id}: engine revved past the redline`);
    check(Math.abs(top - v.topSpeed) <= 8,
      `${e.id}: top speed ${top.toFixed(1)} does not match estimate ${v.topSpeed}`);
  }
}

// The triple must sound different from the VW flat-four (different harmonic
// fingerprints and starter motors, not just different power numbers).
const triple = new EngineSound();
triple.configure(buildSwapVariant('bmw-k75'));
const boxer = new EngineSound();
boxer.configure(buildSwapVariant('vw-type4'));
check(triple.harmonicProfile().join(',') !== boxer.harmonicProfile().join(','),
  'triple and boxer share a harmonic profile');
check(triple.startProfile.drive === 'geared' && boxer.startProfile.drive === 'direct',
  'starter drive types did not follow the engines');

// The two-rotor Wankel fires once per rotor per eccentric-shaft turn, i.e.
// twice per revolution. It is modelled as an even four so the firing rate is
// right, but its fingerprint and starter must not be the air-cooled boxer's.
const rotary = new EngineSound();
rotary.configure(buildSwapVariant('mazda-13b-beetle'));
check(rotary.pulsesPerRev === 2, '13B should fire twice per revolution');
check(rotary.carbureted === false, 'injected 13B should not need a choke');
check(rotary.harmonicProfile().join(',') !== boxer.harmonicProfile().join(','),
  'rotary and boxer share a harmonic profile');
check(rotary.startProfile.drive === 'geared', '13B starter should be geared');

// A Kompressor's boost is belt-driven: it is present at part load and tracks
// crank speed, unlike a turbo that only spools under exhaust load and dumps on
// lift-off. Both six-cylinder swaps must stay naturally aspirated.
const kompressor = new EngineSound();
kompressor.configure(buildSwapVariant('mercedes-m111-kompressor'));
kompressor.running = true;
kompressor.drive = true;
kompressor.rpm = 4000;
kompressor.load = 0.4;
for (let i = 0; i < 60; i++) kompressor.update(1 / 60);
check(kompressor.supercharged === true && kompressor.turbo === false,
  'M111 should supercharge without turbo blow-off');
check(kompressor.boost > 0.2, 'the Kompressor whine did not build with crank speed');
const straightSix = new EngineSound();
straightSix.configure(buildSwapVariant('bmw-m52'));
check(straightSix.supercharged === false,
  'a naturally aspirated six must not inherit the supercharger whine');

// Full RGB paint: any 24-bit hex resolves to a paintable color object, while
// the existing stable ids and legacy palette indexes still work.
check(customColor(0x123456).hex === 0x123456, 'customColor lost the hex');
check(customColor(0xff123456).hex === 0x123456, 'customColor did not mask to 24 bits');
check(resolveColor('custom:ff8800').hex === 0xff8800, 'registry custom hex did not resolve');
check(resolveColor({ hex: 0x00ffcc }).hex === 0x00ffcc, 'color object did not resolve');
check(resolveColor(12345).hex === 12345, 'large numeric value should be treated as hex');
check(resolveColor(0).id === PAINT_COLORS.rosso.id, 'legacy palette index broke');
check(resolveColor('cap-sonic').hex === 0x2f6fa8, 'stable color id broke');
check(resolveColor('custom:zzz', MODELS[1]).id === resolveColor(null, MODELS[1]).id,
  'malformed custom hex did not fall back to the factory color');

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  swaps: ALL_ENGINES.length,
  families: FAMILIES.map((f) => `${f.id}:${f.engines.length}`),
  topSpeeds: FAMILIES.flatMap((f) => f.built.map((v) => `${v.swap.id}:${v.topSpeed}`)),
}));
