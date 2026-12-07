// Headless validation of the engine firing model (no Web Audio needed).
// Guards the per-car sound profiles: the Syrena's two-stroke S-15 must fire
// every revolution, while the four-stroke twins and triple fire per pair.
// Run: npm run audio
import { MODELS } from '../src/data/cars.js';
import { EngineSound } from '../src/audio/EngineSound.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const sound = new EngineSound();
const profile = {};
for (const m of MODELS) {
  sound.configure(m);
  profile[m.id] = {
    cylinders: sound.cylinders,
    pulsesPerRev: sound.pulsesPerRev,
    twoStroke: sound.twoStroke,
    turbo: sound.turbo,
    diesel: sound.diesel,
    lilt: sound.lilt,
  };
}

const expected = {
  '126-594': 1,       // air-cooled four-stroke twin
  '126p-652': 1,
  '126-bis': 1,       // flat twin, still four-stroke
  cappuccino: 1.5,    // four-stroke triple
  'cappuccino-ea21r-mt': 1.5,
  'cappuccino-ea21r-at': 1.5,
  'syrena-sport': 1,  // flat twin
  'syrena-100': 2,    // two-stroke twin: twice the firing rate
  'trabant-601': 2,   // air-cooled two-stroke twin
  'polonez-1300': 2,  // OHV four: two firings per rev
  'polonez-1500': 2,
  'polonez-2000': 2,  // Fiat twin cam: still an even-firing four
  'polonez-1500x': 2,
  'mini-cooper': 2,   // A-series four
  'mini-cooper-998': 2,
  'mini-cooper-s-970': 2,
  'mini-cooper-s-1071': 2,
  'mini-cooper-s-1275': 2,
  'fiat-500-nuova': 1, // air-cooled four-stroke twin
  'ferrari-f40': 4,    // four-stroke V8: four firings per revolution
  'oldsmobile-delta-88-town-sedan': 4, // 90-degree Rocket 455 V8
  'oldsmobile-delta-88-holiday-sedan': 4,
  'oldsmobile-delta-88-w33': 4,
  'land-cruiser-j40': 3, // 2F OHV six: three firings per revolution
  'land-cruiser-bj40': 2, // B diesel four: two firings per revolution
  'star-25': 3,       // S472 petrol inline-six: three firings per revolution
  'star-27': 3,       // S53 diesel inline-six: three firings per revolution
  'golf-1100': 2,      // EA111 four: two firings per revolution
  'golf-1500': 2,      // EA827 four
  'golf-gti-1600': 2,
  'golf-gti-1800': 2,
  'golf-cabrio': 2,
  'beetle-1100': 2,    // air-cooled flat-four: two firings per revolution
  'beetle-1200': 2,
  'beetle-1300': 2,
  'beetle-1302': 2,
  'beetle-1302-s': 2,
  'beetle-1303': 2,
  'beetle-1303-cabrio': 2,
  'beetle-1500-cabrio': 2,
  'beetle-1600': 2,
  'beetle-1600i': 2,
};
for (const [id, rate] of Object.entries(expected)) {
  check(profile[id]?.pulsesPerRev === rate,
    `${id}: expected ${rate} pulses/rev, got ${profile[id]?.pulsesPerRev}`);
}

check(profile['syrena-100']?.twoStroke === true, 'Syrena 100 must be flagged two-stroke');
check(profile['trabant-601']?.twoStroke === true, 'Trabant 601 must be flagged two-stroke');
check(profile['polonez-1300']?.twoStroke === false, 'Polonez 1300 is a four-stroke');
check(profile['polonez-1500']?.twoStroke === false, 'Polonez 1500 is a four-stroke');
check(profile['fiat-500-nuova']?.twoStroke === false, 'Nuova 500 is a four-stroke');
check(profile['fiat-500-nuova']?.lilt > 0.2, 'air-cooled 500 twin should have a strong lilt');
check(profile['mini-cooper']?.twoStroke === false, 'Mini Cooper is a four-stroke');
check(profile.cappuccino?.turbo === true, 'Cappuccino must be flagged turbo');
check(profile['ferrari-f40']?.turbo === true, 'F40 must be flagged turbo');
check(profile['ferrari-f40']?.lilt === 0, 'even-firing V8 should not have a twin\'s lilt');
check(profile['126-594']?.lilt > 0.2, 'Fiat 126 idle should have a strong lilt');
check(profile['126-bis']?.lilt < 0.1, 'flat twin should run smoothly');
check(profile.cappuccino?.lilt === 0, 'triple should fire evenly');
check(profile['land-cruiser-bj40']?.diesel === true, 'BJ40 must be flagged diesel');
check(profile['land-cruiser-j40']?.diesel === false, 'FJ40 petrol six must not be diesel');
check(profile['star-25']?.diesel === false, 'Star 25 petrol six must not be diesel');
check(profile['star-27']?.diesel === true, 'Star 27 must be flagged diesel');

// K-Jetronic Golfs prime instead of using a choke; the carburetted ones don't.
const fuel = new EngineSound();
fuel.configure(MODELS.find((m) => m.id === 'golf-gti-1600'));
check(fuel.carbureted === false, 'injected Mk1 GTI should not need a choke');
fuel.configure(MODELS.find((m) => m.id === 'golf-1100'));
check(fuel.carbureted === true, 'carburetted Golf 1.1 should use the choke model');
fuel.configure(MODELS.find((m) => m.id === 'beetle-1600i'));
check(fuel.carbureted === false, 'Digifant 1600i should not need a choke');
fuel.configure(MODELS.find((m) => m.id === 'beetle-1200'));
check(fuel.carbureted === true, 'carburetted Beetle 1200 should use the choke model');
fuel.configure(MODELS.find((m) => m.id === 'land-cruiser-bj40'));
check(fuel.diesel === true, 'BJ40 is a diesel');
check(fuel.carbureted === false, 'diesel must not use a choke/carburettor model');
check(fuel.floodLimit === Infinity, 'diesel cannot be flooded');
check(Math.abs(fuel.crankDuration() - 1.05) < 0.001, 'diesel crank is slower');
fuel.coldStart();
check(fuel.choke === 0, 'diesel starts with no choke');
check(fuel.flooded === false, 'diesel starts unflooded');
check(fuel.glow > 0, 'cold diesel warms glow plugs');
fuel.pushChoke(1);
check(fuel.choke === 0, 'diesel choke knob does nothing');

// configure() must not reset a live engine's rev target (garage car switching).
sound.running = true;
sound.target = 1234;
sound.configure(MODELS[0]);
check(sound.target === 1234, 'configure() reset the rpm target while running');

// Bare variants (e.g. engine-swap placeholder) fall back to sane defaults.
sound.configure({ idleRpm: 1000, redline: 6000 });
check(sound.cylinders === 2 && sound.pulsesPerRev === 1 && sound.lilt === 0.06,
  'default engine profile is wrong');

// Load comes from the engine's breathing at the current rpm, not raw pedal.
const car = new CarPhysics(MODELS[1]); // 126p: torque peak 3400, redline 5400
const pedal = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };
car.rpm = car.v.torqueRpm;
check(Math.abs(car.engineLoad(pedal) - 1) < 0.001, 'WOT at torque peak should be full load');
car.rpm = car.v.redline;
check(car.engineLoad(pedal) < 0.8, 'WOT at redline should be lighter than at torque peak');
car.rpm = car.v.idleRpm;
check(car.engineLoad({ ...pedal, throttle: 0.5 }) < 0.5, 'half throttle at idle cannot exceed half load');
check(car.engineLoad({ ...pedal, throttle: 0 }) >= 0.05, 'idle should keep a small load');
car.rpm = car.v.torqueRpm;
car.shiftCut = 0.1;
check(car.engineLoad(pedal) <= 0.15, 'a shift torque cut must drop the load');
car.shiftCut = 0;
car.gear = -1;
check(car.engineLoad({ ...pedal, throttle: 0, brake: 1 }) >= 0.7, 'reverse uses the brake as throttle');

// Exhaust bursts read varying slices of the shared noise buffer.
const offsets = new Set();
for (let i = 0; i < 12; i++) offsets.add(sound.noiseOffset(0.1, 0.2).toFixed(5));
check(offsets.size > 8, 'noise burst offsets should vary between firings');
check(sound.noiseOffset(0.19, 0.2) <= 0.01, 'noise offset must leave room for the burst');

// Gear changes dip the note; a floored engine bounces off the rev stop.
sound.configure(MODELS[1]);
sound.running = true;
sound.drive = true;
sound.rpm = 4000;
sound.load = 0.8;
sound.shiftDip = 0;
sound.shift();
check(sound.shiftDip >= 120 && sound.shiftDip <= 500, 'a shift should dip the rpm');
check(Math.abs(sound.audibleRpm() - (4000 - sound.shiftDip)) < 0.001, 'audible rpm should include the dip');
sound.update(0.5);
check(sound.shiftDip === 0, 'the shift dip should decay away');

sound.rpm = sound.redline;
sound.load = 0.8;
sound.limiterCooldown = 0;
check(sound.limiterTrigger() === true, 'WOT at the stop should trip the limiter');
sound.bounceLimiter();
check(sound.limiterHold > 0 && sound.limiterCooldown > 0, 'limiter must cut ignition then cool down');
check(sound.audibleRpm() < sound.rpm, 'the limiter should drop the audible note');
check(sound.limiterTrigger() === false, 'limiter must not re-trigger during cooldown');
sound.limiterHold = 0;
sound.limiterCooldown = 0;
sound.load = 0.1;
check(sound.limiterTrigger() === false, 'coasting at the stop should not bounce');
sound.drive = false;
sound.target = sound.redline * 0.995;
check(sound.limiterTrigger() === true, 'garage floor-it should bounce off the stop');

// Each engine gets its own harmonic fingerprint from its data.
const profileFor = (id) => {
  sound.configure(MODELS.find((m) => m.id === id));
  return sound.harmonicProfile();
};
const twin = profileFor('126-594');
const flatTwin = profileFor('126-bis');
const four = profileFor('polonez-1500');
const twoStroke = profileFor('trabant-601');
const triple = profileFor('cappuccino');
check(twin[1] > flatTwin[1], 'lumpy 180-degree twin should be richer in the 2nd harmonic');
check(four.length > twin.length, 'an OHV four should carry more harmonics than a twin');
check(twoStroke[2] > twin[2], 'two-stroke should have a stronger upper overtone');
check(triple[0] === 1 && triple.length >= 5, 'triple should have its own harmonic profile');
sound.configure({ idleRpm: 900, redline: 5000, cylinders: 2, sound: { harmonics: [1, 0.9, 0.8] } });
check(sound.harmonicProfile().join(',') === '1,0.9,0.8', 'sound.harmonics should override the derived profile');

// Hold-to-crank durations vary by engine character.
sound.configure(MODELS[0]);
check(Math.abs(sound.crankDuration() - 1.1) < 0.001, 'a lumpy twin needs a long hold');
sound.configure(MODELS.find((m) => m.id === 'cappuccino'));
check(Math.abs(sound.crankDuration() - 0.75) < 0.001, 'the turbo catches sooner');
sound.configure(MODELS.find((m) => m.id === 'trabant-601'));
check(Math.abs(sound.crankDuration() - 0.55) < 0.001, 'a two-stroke catches quickly');

// Starter character: direct-drive units growl and chatter, later gear-reduction
// units whine higher and rattle less. Lumpy four-stroke twins sag hardest on
// each compression stroke; two-strokes barely labour at all.
const starterFor = (id) => {
  sound.configure(MODELS.find((m) => m.id === id));
  return sound.startProfile;
};
const maluchStart = starterFor('126-594');
const polonezStart = starterFor('polonez-1500');
const capStart = starterFor('cappuccino');
const trabantStart = starterFor('trabant-601');
check(maluchStart.drive === 'direct' && polonezStart.drive === 'geared',
  'starter drive type should follow the era of the car');
check(maluchStart.whine < polonezStart.whine && polonezStart.whine < capStart.whine,
  'geared starters should whine higher than direct-drive ones');
check(maluchStart.sag > starterFor('syrena-100').sag && maluchStart.sag > starterFor('polonez-1500').sag,
  'a lumpy four-stroke twin should labour harder than a two-stroke or a four');
check(polonezStart.rattle < maluchStart.rattle,
  'a geared starter should rattle less than a direct-drive one');
check(trabantStart.whine > maluchStart.whine, 'two-stroke starters should spin higher');
sound.configure({ idleRpm: 1000, redline: 6000 });
check(sound.startProfile.drive === 'direct' && sound.startProfile.whine === 380,
  'bare variants should fall back to a direct-drive starter');

// The compression "wah" is phase-locked to crankPhase, not a free LFO: the
// motor gain must dip as the engine comes onto a compression stroke.
sound.configure(MODELS[0]);
sound.manualCrank = true;
sound.coldStart();
sound.nextCough = 1e9; // no partial fires during this measurement
const gainCalls = [];
sound.ctx = { currentTime: 0 };
sound.crankNodes = {
  osc: { frequency: { setTargetAtTime: (v) => gainCalls.push(v) } },
  og: { gain: { setTargetAtTime: (v) => gainCalls.push(v) } },
  bg: { gain: { setTargetAtTime: () => {} } },
  ratchet: { playbackRate: { setTargetAtTime: () => {} } },
  rg: { gain: { setTargetAtTime: () => {} } },
  comm: { frequency: { setTargetAtTime: () => {} } },
  upper: { frequency: { setTargetAtTime: () => {} } },
  groan: { frequency: { setTargetAtTime: () => {} } },
  groanGain: { gain: { setTargetAtTime: () => {} } },
};
sound.crankPhase = 0;
sound.tickCrank(1 / 60);
const openGain = gainCalls[1];
gainCalls.length = 0;
sound.crankPhase = Math.PI / 2;
sound.tickCrank(1 / 60);
const loadedGain = gainCalls[1];
check(loadedGain < openGain * 0.9, 'compression should pull the starter whine gain down');
sound.crankNodes = null;
sound.ctx = null;
sound.manualCrank = false;

// The whine must accelerate as cylinders pick up, not sag back to a flat note.
// Test the mechanism directly rather than sampling random cough timings.
sound.configure(MODELS[0]);
sound.manualCrank = true;
const settleAt = (boost) => {
  sound.coldStart();
  sound.nextCough = 1e9; // isolate the pickup boost from random partial fires
  sound.startProfile.sag = 0; // and from the compression ripple
  sound.catchBoost = boost;
  for (let i = 0; i < 30; i++) sound.tickCrank(1 / 60);
  return sound.crankRpm;
};
const slowCrank = settleAt(0);
const pickingUp = settleAt(0.18);
sound.startProfile.sag = 0.19;
check(pickingUp > slowCrank * 1.12, 'the pickup boost should accelerate the cranking whine');
sound.coldStart();
sound.nextCough = 0; // force one partial fire on the next tick
const boostBefore = sound.catchBoost;
sound.tickCrank(1 / 60);
check(sound.catchBoost > boostBefore, 'each partial fire should build that boost');
sound.manualCrank = false;

// Cold start: starter motor, raised idle, then settle; idle hunts slightly.
sound.configure(MODELS[1]);
sound.drive = false;
sound.coldStart();
check(sound.cold && sound.starter > 0, 'cold start should crank the starter');
check(sound.warmIdle > sound.idle * 1.3, 'the choke should raise cold idle');
check(sound.audibleRpm() < sound.idle * 0.3, 'cranking rpm should be low');
check(sound.cranking() && sound.prime === 0, 'a carbureted twin cranks with no pump prime');
const twinCrank = sound.crankTime;
sound.configure(MODELS.find((m) => m.id === 'cappuccino'));
sound.coldStart();
check(sound.prime > 0.3 && sound.crankTime < twinCrank, 'turbo primes the pump then cranks quickly');
sound.configure(MODELS.find((m) => m.id === 'trabant-601'));
sound.coldStart();
check(sound.crankTime < twinCrank, 'a two-stroke should catch faster than a lumpy twin');
sound.update(1);
check(!sound.cranking(), 'the starting sequence should finish');
sound.configure(MODELS[1]);
sound.coldStart();
sound.setRev(false);
check(sound.target === sound.warmIdle, 'releasing rev while cold should return to fast idle');
sound.update(9);
check(!sound.cold && sound.warmIdle === sound.idle, 'the engine should warm up to normal idle');
sound.coldStart();
sound.drive = true;
sound.setDriveRpm(sound.idle, 0.05);
check(sound.rpm >= sound.warmIdle, 'a cold engine should fast-idle in drive too');
sound.drive = false;
for (let i = 0; i < 200; i++) sound.update(0.05);
check(Math.abs(sound.wander) <= 35, 'idle wander should stay bounded');
sound.setRev(true);
check(sound.revving && sound.target > sound.redline * 0.99, 'garage floor-it should rev to the stop');

// Cold-start model: realistic cranking speed, flooding/clearing, uneven catch
// and a manual choke. tickCrank() is safe without a Web Audio context.
sound.configure(MODELS[1]); // 126p, carbureted lumpy twin
sound.temp = 0;
sound.coldStart();
sound.manualCrank = true;
for (let i = 0; i < 90; i++) sound.tickCrank(1 / 60); // 1.5 s on the starter
check(sound.crankRpm > sound.idle * 0.18 && sound.crankRpm < sound.idle * 0.4,
  'the starter should turn the engine at a few hundred rpm');
check(!sound.flooded, 'a short crank with the throttle shut should not flood');
check(sound.canCatch(0.5) === false && sound.canCatch(sound.crankNeed + 0.01) === true,
  'the engine should only catch after enough cranking');
// Pumping the throttle while cranking is the classic way to flood a carb —
// the auto-catch would otherwise stop a long crank before fuel could build.
for (let pump = 0; pump < 4; pump++) {
  sound.setCrankThrottle(true);
  for (let i = 0; i < 6; i++) sound.tickCrank(1 / 60);
  sound.setCrankThrottle(false);
  for (let i = 0; i < 6; i++) sound.tickCrank(1 / 60);
}
check(sound.flooded, 'pumping the throttle while cranking should flood a carb');
check(sound.canCatch(10) === false, 'a flooded engine should refuse to catch');
sound.setCrankThrottle(true);
for (let i = 0; i < 120; i++) sound.tickCrank(1 / 60); // hold it wide
check(!sound.flooded, 'holding the throttle wide should clear a flood');
sound.setCrankThrottle(false);
sound.manualCrank = false;

// Simulate the catch and the first seconds of idle.
sound.running = true;
sound.drive = false;
sound.cold = true;
sound.choke = 1;
sound.chokeAuto = true;
sound.warmIdle = sound.idle * 1.45;
sound.target = sound.warmIdle;
sound.caughtRpm = sound.crankRpm;
sound.catchT = 0;
sound.rpm = sound.caughtRpm;
const catchStart = sound.rpm;
check(sound.smokeRichness() > 0.5, 'a fresh cold catch should make rich smoke');
for (let i = 0; i < 12; i++) sound.update(1 / 60);
check(sound.rpm > catchStart && sound.rpm < sound.idle,
  'the note should stumble up from cranking speed rather than jump to idle');
check(sound.choke > 0 && sound.choke <= 1, 'the choke should taper out with the fast idle');
check(sound.pushChoke(0.5) === true && sound.choke <= 0.5, 'pushing the choke in should lean the mixture');
for (let i = 0; i < 600; i++) sound.update(1 / 60);
check(!sound.cold && sound.temp > 0.1, 'a warmed engine should settle to normal idle');
// A manual choke stays where the driver left it, so smoke tracks the knob.
check(Math.abs(sound.smokeRichness() - sound.choke) < 0.01,
  'a partly open manual choke should still smoke');
sound.pushChoke(1);
check(sound.smokeRichness() < 0.01, 'a warm engine with the choke in should run clean');

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, models: Object.keys(profile).length }));
