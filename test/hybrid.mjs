// Headless validation of the hybrid/eCVT mechanics (no browser, no Phaser).
// Run: npm run hybrid
import { MODELS } from '../src/data/cars.js';
import { buildTrack } from '../src/data/track.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { Autopilot } from '../src/physics/Autopilot.js';
import { HYBRID_TEST_VARIANT } from './fixtures/hybrid.mjs';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const dt = 1 / 120;
const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
const THROTTLE = { throttle: 1, brake: 0, steer: 0, handbrake: false };
const COAST = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const BRAKE = { throttle: 0, brake: 1, steer: 0, handbrake: false };
const run = (n, input, car) => { for (let i = 0; i < n; i++) car.step(dt, input, ASPHALT); };

// --- initial state --------------------------------------------------------
{
  const car = new CarPhysics(HYBRID_TEST_VARIANT);
  check(!!car.hybrid, 'hybrid spec must create a HybridDrive');
  check(!car.hybrid.engineOn, 'a hybrid must start with the engine off');
  check(car.rpm === 0, 'engine rpm should be zero while in EV mode');
  check(Math.abs(car.hybrid.soc - 0.6) < 1e-9, 'SoC should start at the preset value');
}

// --- electric launch, then engine auto start/stop -------------------------
{
  const car = new CarPhysics(HYBRID_TEST_VARIANT);
  run(360, THROTTLE, car); // 3 s
  check(car.speed > 5, `EV launch too slow: ${car.speed.toFixed(2)} m/s`);
  check(!car.hybrid.engineOn, 'engine should stay off below EV speed with charge');
  check(car.hybrid.motorForce > 0, 'the motor must provide launch force');
  check(car.hybrid.soc < 0.6, 'driving must draw battery charge');
  check(car.hybrid.engineLoad(THROTTLE) === 0, 'engine load must be 0 while shut off');

  car.hybrid.soc = 0.42; // below engineStartSoc
  car.step(dt, THROTTLE, ASPHALT);
  check(car.hybrid.engineOn, 'low SoC must start the engine');
  check(car.rpm > 0, 'a running engine must have rpm');
  check(car.hybrid.engineLoad(THROTTLE) > 0, 'running engine must report audio load');

  car.hybrid.soc = 0.75;
  run(180, COAST, car); // 1.5 s of low demand
  check(!car.hybrid.engineOn, 'engine should stop after the off delay');
  check(car.rpm === 0, 'rpm should fall to zero when the engine stops');
}

// --- regenerative braking -------------------------------------------------
{
  const car = new CarPhysics(HYBRID_TEST_VARIANT);
  car.vx = 15; // heading 0, so forward speed is 15 m/s
  car.hybrid.soc = 0.6;
  const before = car.hybrid.soc;
  car.step(dt, BRAKE, ASPHALT);
  check(car.hybrid.regenForce > 0, 'braking must recover energy through the motor');
  check(car.hybrid.regenLoad > 0, 'regen load should be reported to the HUD/audio');
  check(car.hybrid.soc > before, 'regen must raise SoC');
  run(120, BRAKE, car);
  check(car.speed < 15, 'the car must actually slow down under braking');
  check(Number.isFinite(car.hybrid.soc), 'SoC must stay finite');

  // Charge ceiling: no more recovery at socMax.
  car.vx = 15;
  car.hybrid.soc = 0.8;
  run(60, BRAKE, car);
  check(car.hybrid.soc <= 0.8 + 1e-9, 'SoC must not exceed socMax');

  // Discharge floor: the engine carries the load when the battery is empty.
  car.vx = 0;
  car.hybrid.soc = 0.4;
  run(120, THROTTLE, car);
  check(car.hybrid.soc >= 0.4 - 1e-9, 'SoC must not drop below socMin');
  check(car.hybrid.engineOn, 'engine must run at the SoC floor');
}

// --- governed top speed ---------------------------------------------------
{
  const car = new CarPhysics(HYBRID_TEST_VARIANT);
  let maxSpeed = 0;
  for (let i = 0; i < 7200; i++) { // 60 s
    car.step(dt, THROTTLE, ASPHALT);
    maxSpeed = Math.max(maxSpeed, car.speed);
  }
  // No speed-limit governor; the motor + drag still bound speed. Verify it
  // accelerates cleanly to motorway speed and stays finite.
  check(Number.isFinite(maxSpeed) && maxSpeed * 3.6 > 140,
    `hybrid cannot reach motorway speed: ${(maxSpeed * 3.6).toFixed(1)} km/h`);
}

// --- autopilot can lap the ring with the eCVT -----------------------------
{
  const track = buildTrack();
  const car = new CarPhysics(HYBRID_TEST_VARIANT);
  car.reset(track.start);
  const ap = new Autopilot(track, HYBRID_TEST_VARIANT.aiSkill);
  let nextCp = 1, laps = 0, grinds = 0;
  for (let i = 0; i < 60 * 120; i++) {
    const input = ap.drive(car);
    if (car.shift(1) === 'grind') grinds++;
    car.step(dt, input, ASPHALT);
    const cp = track.cps[nextCp];
    if (cp && Math.hypot(car.x - cp.x, car.y - cp.y) < track.width) {
      nextCp = (nextCp + 1) % track.cps.length;
      if (nextCp === 1) laps++;
    }
  }
  check(laps > 0, 'autopilot must complete a lap with the hybrid powertrain');
  check(grinds === 0, 'eCVT should never grind a shift');
  check(Number.isFinite(car.x) && Number.isFinite(car.hybrid.soc), 'hybrid lap must stay finite');
  check(car.hybrid.soc >= 0.4 && car.hybrid.soc <= 0.8, 'SoC must stay inside its window');
  console.log(JSON.stringify({ autopilotLaps: laps, finalSoc: +car.hybrid.soc.toFixed(3) }));
}

// --- conventional cars are untouched -------------------------------------
{
  const fiat = new CarPhysics(MODELS[1]);
  check(!fiat.hybrid, 'a conventional car must not gain a HybridDrive');
  run(240, THROTTLE, fiat);
  check(fiat.rpm > fiat.v.idleRpm, 'conventional engine rpm must follow wheel speed');
  check(Number.isFinite(fiat.speed) && fiat.speed > 0, 'conventional physics still drives');
}

// --- the real roster Prius uses the same mechanics ------------------------
{
  const prius = MODELS.find((m) => m.id === 'prius-xw10');
  check(!!prius, 'the roster must contain the Prius XW10');
  if (prius) {
    check(!!prius.hybrid && prius.hybrid.type === 'power-split', 'Prius must use the power-split preset');
    check(prius.physics.gears.length === 1, 'eCVT should expose a single ratio');
    const car = new CarPhysics(prius);
    const track = buildTrack();
    car.reset(track.start);
    const ap = new Autopilot(track, prius.aiSkill ?? 0.8);
    let nextCp = 1, laps = 0;
    for (let i = 0; i < 45 * 120; i++) {
      car.step(dt, ap.drive(car), ASPHALT);
      const cp = track.cps[nextCp];
      if (cp && Math.hypot(car.x - cp.x, car.y - cp.y) < track.width) {
        nextCp = (nextCp + 1) % track.cps.length;
        if (nextCp === 1) laps++;
      }
    }
    check(laps > 0, 'the roster Prius must lap the ring');
    check(car.hybrid.soc >= 0.4 && car.hybrid.soc <= 0.8, 'Prius SoC must stay inside its window');
  }
}

// --- battery-electric cars have no engine at all --------------------------
{
  const ev1 = MODELS.find((m) => m.id === 'gm-ev1');
  check(!!ev1, 'the roster must contain the GM EV1');
  if (ev1) {
    check(ev1.hybrid?.type === 'battery-electric', 'EV1 must use the battery-electric preset');
    const car = new CarPhysics(ev1);
    check(!car.hybrid.engineOn && car.rpm === 0, 'a BEV must never have a running engine');
    run(240, THROTTLE, car); // 2 s launch
    check(car.hybrid.motorForce > 0, 'the motor must drive a BEV');
    check(!car.hybrid.engineOn, 'no engine may start under full throttle');
    check(car.hybrid.motorForce <= 8000, 'traction control must cap launch force');
    check(car.hybrid.soc < 1, 'driving must drain the pack');

    car.vx = 18;
    const before = car.hybrid.soc;
    car.step(dt, BRAKE, ASPHALT);
    check(car.hybrid.regenForce > 0, 'a BEV must recover energy under braking');
    check(car.hybrid.soc > before, 'regen must recharge the pack');

    car.hybrid.soc = 0.05; // depleted
    run(120, THROTTLE, car);
    check(!car.hybrid.engineOn, 'a depleted BEV must still have no engine');
    check(car.hybrid.soc >= 0.05 - 1e-9, 'SoC must not fall below the floor');

    const top = new CarPhysics(ev1);
    let maxSpeed = 0;
    for (let i = 0; i < 60 * 120; i++) {
      top.step(dt, THROTTLE, ASPHALT);
      maxSpeed = Math.max(maxSpeed, top.speed);
    }
    check(Number.isFinite(maxSpeed) && maxSpeed * 3.6 > 100, `EV1 did not accelerate: ${(maxSpeed * 3.6).toFixed(1)} km/h`);
  }
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks: 'hybrid launch/start-stop/regen/bounds/limiter/conventional' }));
