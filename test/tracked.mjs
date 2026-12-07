// Headless validation of the tracked drivetrain: clutch-and-brake steering,
// pivot turns, off-road governing, continuous track marks and an autopilot lap.
// Also smoke-tests the procedural track audio through a mock AudioContext.
// Run: npm run tracked
import { MODELS } from '../src/data/cars.js';
import { buildTrack, nearestOnTrack } from '../src/data/track.js';
import { TrackedPhysics } from '../src/physics/TrackedPhysics.js';
import { Autopilot } from '../src/physics/Autopilot.js';
import { TrackSound } from '../src/audio/TrackSound.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const ROAD = { mu: 0.8, extraDrag: 0, grass: false };
const GRASS = { mu: 0.45, extraDrag: 0.5, grass: true, kind: 'grass' };
const dt = 1 / 120;

const c2p = MODELS.find((m) => m.id === 'c2p');
check(!!c2p, 'C2P missing from MODELS');
if (!c2p) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
check(c2p.physics.type === 'tracked', 'C2P should declare the tracked physics type');
check(c2p.physics.steering.type === 'clutch-brake', 'C2P should use clutch-and-brake steering');
check(c2p.physics.trackGauge > 1 && c2p.physics.contactLength > 1, 'track geometry missing');

function drive(seconds, steer = 0, surface = ROAD, variant = c2p, throttle = 1) {
  const car = new TrackedPhysics(variant);
  for (let t = 0; t < seconds; t += dt) {
    car.step(dt, { throttle, brake: 0, steer, handbrake: false }, surface);
  }
  return car;
}

// Basic contract with the scenes and the autopilot.
const base = new TrackedPhysics(c2p);
check(typeof base.shift === 'function' && typeof base.engineLoad === 'function',
  'tracked physics must expose the CarPhysics interface');
check(typeof base.reset === 'function' && typeof base.toggleRange === 'function',
  'tracked physics must expose reset/range hooks used by the scene');
check(base.trackMarkPositions().length === 4, 'tracks should mark both ends of both belts');
check(base.drivenWheelPositions().length === 4 && base.rearWheelPositions().length === 4,
  'CarPhysics-compatible mark aliases should return the track patches');
check(base.shift(-1) === 'ok' && base.gear === -1, 'downshift at rest should engage reverse');
check(base.shift(1) === 'ok' && base.gear === 1, 'upshift out of reverse should work');

// Straight-line performance: accelerates past the old 40 km/h governor and
// tracks dead straight with no clamping brake. No speed-limit governor.
const straight = drive(9);
check(straight.speed > 11.1,
  `expected to accelerate past ~40 km/h, got ${(straight.speed * 3.6).toFixed(1)} km/h`);
check(Math.abs(straight.heading) < 0.01, 'straight throttle should not steer the tractor');
check(!straight.wheelspin, 'the tractor should not spin its tracks on tarmac at speed');

// Clutch steering: a gentle input arcs the vehicle round; full lock brakes the
// inside track into a near-pivot and scrubs off speed.
const gentle = drive(3, 0.5);
check(gentle.heading > 0.6 && gentle.yaw > 0.25,
  `half steering should turn right (heading ${gentle.heading.toFixed(2)})`);
check(gentle.speed > 4, 'gentle steering should keep most of the speed');
const hard = drive(3, 1);
check(hard.heading > 1.5 && hard.pivot === 1, 'full lock should produce a tight pivot');
check(hard.speed < gentle.speed * 0.5,
  `braking the inside track should scrub speed (${hard.speed.toFixed(2)} vs ${gentle.speed.toFixed(2)} m/s)`);
const left = drive(3, -0.5);
check(left.heading < -0.6, 'negative steering should turn left');

// The brake is what makes a tight turn; with the brake disabled the same
// clutch input should rotate the hull much less.
const noBrakeVariant = {
  ...c2p,
  physics: {
    ...c2p.physics,
    steering: { ...c2p.physics.steering, brakeForce: 0, brakeStart: 1 },
  },
};
const clutchOnly = drive(3, 0.5, ROAD, noBrakeVariant);
check(clutchOnly.heading < gentle.heading * 0.9,
  'an inside brake should turn tighter than the clutch alone');

// Tracks keep their grip where wheels spin: no wheelspin flag on turf, and
// soft ground slows it. No cross-country speed-limit governor.
const grass = drive(12, 0, GRASS);
check(!grass.wheelspin, 'tracks should not spin up on grass');
check(grass.speed > 5, 'the tractor should still pull strongly across country');

// Autopilot lap: the same AI that drives the wheels must handle track steering.
const track = buildTrack();
const lapCar = new TrackedPhysics(c2p);
lapCar.reset(track.start);
const autopilot = new Autopilot(track, c2p.aiSkill ?? 0.8);
let laps = 0, offTrack = 0, nextCp = 1, grinds = 0;
for (let t = 0; t < 100; t += dt) {
  const input = autopilot.drive(lapCar);
  const near = nearestOnTrack(track, lapCar.x, lapCar.y);
  const surface = near.dist > track.width / 2 ? GRASS : ROAD;
  if (surface.grass) offTrack++;
  lapCar.step(dt, input, surface);
  const cp = track.cps[nextCp];
  if (Math.hypot(lapCar.x - cp.x, lapCar.y - cp.y) < track.width) {
    nextCp = nextCp === 0 ? 1 : (nextCp + 1) % track.cps.length;
    if (nextCp === 1) laps++;
  }
  if (input.handbrake && lapCar.speed > 2) grinds++;
}
check(laps >= 1, 'the autopilot should complete at least one lap on the ring');
check(offTrack / (100 / dt) < 0.02, 'the tractor should stay on the ring');
check(grinds === 0, 'no handbrake grinding during the AI lap');

// Procedural track audio: every node path must accept finite values.
class Param {
  constructor(v = 0) { this.value = v; }
  time(t) { if (!Number.isFinite(t) || t < 0) throw new Error(`bad audio time ${t}`); }
  setValueAtTime(v, t) { this.time(t); this.value = v; return this; }
  exponentialRampToValueAtTime(v, t) {
    this.time(t);
    if (!(v > 0)) throw new Error(`exponential ramp to ${v}`);
    this.value = v; return this;
  }
  setTargetAtTime(v, t) {
    this.time(t);
    if (!Number.isFinite(v)) throw new Error(`non-finite target ${v}`);
    this.value = v; return this;
  }
}
class Node {
  constructor() {
    for (const k of ['gain', 'frequency', 'Q', 'playbackRate', 'detune',
      'threshold', 'knee', 'ratio', 'attack', 'release']) this[k] = new Param(1);
  }
  connect() { return this; }
  start(t = 0, off = 0) {
    if (!Number.isFinite(t) || t < 0 || !Number.isFinite(off) || off < 0) {
      throw new Error(`bad start(${t}, ${off})`);
    }
  }
  stop(t = 0) { if (!Number.isFinite(t) || t < 0) throw new Error(`bad stop(${t})`); }
}
class MockAudioContext {
  constructor() {
    this.currentTime = 5;
    this.sampleRate = 44100;
    this.state = 'running';
    this.destination = new Node();
  }
  createGain() { return new Node(); }
  createOscillator() { return new Node(); }
  createBufferSource() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createDynamicsCompressor() { return new Node(); }
  createBuffer(ch, len, sr) {
    const data = new Float32Array(len);
    return { duration: len / sr, length: len, getChannelData: () => data };
  }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}
globalThis.AudioContext = MockAudioContext;
try {
  const sound = new TrackSound();
  sound.configure(c2p);
  sound.update(1 / 60, { speed: 0, surface: ROAD });
  check(sound.ctx === null, 'track audio should stay silent at a standstill');
  sound.update(1 / 60, { speed: 8, surface: ROAD, steer: 0.6, steerBrake: 1300 });
  const slowRate = sound.layers.clatter.src.playbackRate.value;
  sound.update(1 / 60, { speed: 18, surface: GRASS, slipL: 1.2, pivot: 1, wheelspin: true });
  check(sound.layers.clatter.src.playbackRate.value > slowRate,
    'link clatter should rise with track speed');
  check(sound.layers.grouser.g.gain.value > 0.01, 'grousers should churn on grass');
  sound.bump(1);
  sound.click(1);
  sound.setVolume(0.5);
  sound.stop();
} catch (e) {
  errors.push(`track audio: ${e.message}`);
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  roadTopKmh: +(straight.speed * 3.6).toFixed(1),
  gentleTurnHeading: +gentle.heading.toFixed(2),
  pivotTurnHeading: +hard.heading.toFixed(2),
  grassTopKmh: +(grass.speed * 3.6).toFixed(1),
  laps,
  offTrackPct: +(100 * offTrack / (100 / dt)).toFixed(1),
}, null, 2));
