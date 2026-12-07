// Headless checks for the smoothed steering response. No Phaser, no browser.
// Run: node test/steering.mjs
import { MODELS } from '../src/data/cars.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };

const car = new CarPhysics(MODELS[1]);
car.reset();
const target = car.maxSteer(0); // 0.5 rad of lock at a standstill
const dt = 1 / 480;

// Turn-in eases in quadratically rather than jumping to a constant rate.
car.smoothSteer(target, dt);
const firstStep = car.steer;
const oldLinearStep = 3.5 * dt; // what the previous rate limiter did on frame 1
ok(firstStep > 0, 'steering moves toward the target');
ok(firstStep < oldLinearStep * 0.2, 'turn-in starts gently: '
  + firstStep.toFixed(6) + ' vs linear ' + oldLinearStep.toFixed(6));

let prev = firstStep;
for (let i = 0; i < 240; i++) {
  car.smoothSteer(target, dt);
  ok(car.steer >= prev - 1e-12, 'steer never moves backwards while turning in');
  prev = car.steer;
}
ok(car.steer <= target + 1e-9, 'no overshoot past full lock');
ok(car.steer > target * 0.9, 'settles near full lock: ' + car.steer.toFixed(4));

// Releasing eases back to centre without crossing it or snapping.
for (let i = 0; i < 240; i++) {
  const before = car.steer;
  car.smoothSteer(0, dt);
  ok(car.steer <= prev + 1e-12, 'steer unwinds monotonically');
  if (i === 0) {
    ok(Math.abs(car.steer - before) < 0.001, 'no angle snap on release');
    ok(Math.abs(car.steerVel) < 1, 'self-centring rate builds up instead of snapping');
  }
  prev = car.steer;
}
ok(car.steer >= -1e-9 && car.steer < target * 0.1, 'returns to centre without overshoot');

// The closed form is frame-rate independent over the same elapsed time.
const a = new CarPhysics(MODELS[1]); a.reset();
const b = new CarPhysics(MODELS[1]); b.reset();
for (let i = 0; i < 60; i++) a.smoothSteer(0.3, 1 / 120);
for (let i = 0; i < 240; i++) b.smoothSteer(0.3, 1 / 480);
ok(Math.abs(a.steer - b.steer) < 1e-9, 'same result at 120 and 480 Hz');

// Speed still trims the available lock.
ok(car.maxSteer(0) > car.maxSteer(10) && car.maxSteer(10) > car.maxSteer(25),
  'speed-sensitive lock is preserved');

console.log(fails ? fails + ' FAILURES' : 'steering: all checks passed');
process.exit(fails ? 1 : 0);
