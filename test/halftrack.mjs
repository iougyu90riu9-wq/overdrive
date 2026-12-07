// Headless validation of the half-track drivetrain: steered front tires, driven
// rear belts, track-brake assist, off-road reducer and a mock-audio smoke test
// of both contact-sound beds. Run: npm run halftrack
import { MODELS } from '../src/data/cars.js';
import { buildTrack, nearestOnTrack } from '../src/data/track.js';
import { HalfTrackPhysics } from '../src/physics/HalfTrackPhysics.js';
import { Autopilot } from '../src/physics/Autopilot.js';
import { TireSound } from '../src/audio/TireSound.js';
import { TrackSound } from '../src/audio/TrackSound.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const ROAD = { mu: 0.8, extraDrag: 0, grass: false };
const GRASS = { mu: 0.45, extraDrag: 0.5, grass: true, kind: 'grass' };
const dt = 1 / 120;

const c4p = MODELS.find((m) => m.id === 'c4p');
check(!!c4p, 'C4P missing from MODELS');
if (!c4p) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
check(c4p.physics.type === 'halftrack', 'C4P should declare the halftrack type');
check(c4p.physics.halfTrack > 0.7 && c4p.physics.contactLength > 1, 'track geometry missing');
check(c4p.physics.transferCases?.length === 2, 'C4P should have an off-road reducer');

function drive(seconds, steer = 0, surface = ROAD, variant = c4p, low = false) {
  const car = new HalfTrackPhysics(variant);
  if (low) car.toggleRange();
  for (let t = 0; t < seconds; t += dt) {
    car.step(dt, { throttle: 1, brake: 0, steer, handbrake: false }, surface);
  }
  return car;
}

// Contract shared with the scenes and autopilot.
const base = new HalfTrackPhysics(c4p);
check(typeof base.shift === 'function' && typeof base.engineLoad === 'function',
  'half-track physics must expose the shared interface');
check(base.toggleRange() === 1 && Math.abs(base.rangeRatio() - 1.5) < 1e-9,
  'G should select the 1.5:1 off-road reducer');
base.reset();
check(Math.abs(base.rangeRatio() - 1.5) < 1e-9, 'the reducer is a lever, not a speed state');
check(base.shift(-1) === 'ok' && base.gear === -1 && base.shift(1) === 'ok',
  'reverse engagement and recovery should work');
check(base.frontWheelPositions().length === 2 && base.trackMarkPositions().length === 4,
  'front tires and rear belt patches should both be available');
check(base.drivenWheelPositions().length === 6, 'marks should come from both ends of the machine');

// Straight-line: accelerates past the old 30 km/h governor, no drift.
const straight = drive(10);
check(straight.speed > 8.5,
  `expected to accelerate past ~30 km/h, got ${(straight.speed * 3.6).toFixed(1)} km/h`);
check(Math.abs(straight.heading) < 0.01, 'straight throttle should not steer the half-track');
check(!straight.wheelspin, 'the belts should not spin on tarmac at cruising speed');

// Steering comes from the front axle in both directions.
const right = drive(3, 0.7);
const left = drive(3, -0.7);
check(right.heading > 0.5 && left.heading < -0.5,
  `front axle should steer both ways (${right.heading.toFixed(2)} / ${left.heading.toFixed(2)})`);
check(right.steerBrake > 0, 'hard steering should apply the inside track brake');

// The brake assist scrubs speed for a tighter radius than the front axle alone.
const noAssist = {
  ...c4p,
  physics: {
    ...c4p.physics,
    steering: { ...c4p.physics.steering, clutchCut: 0, brakeForce: 0, dragInside: 0 },
  },
};
const assisted = drive(2, 1);
const plain = drive(2, 1, ROAD, noAssist);
const assistedRadius = assisted.speed / Math.max(0.05, assisted.yaw);
const plainRadius = plain.speed / Math.max(0.05, plain.yaw);
check(assistedRadius < plainRadius * 0.9,
  `inside-track brake should tighten the turn (${assistedRadius.toFixed(1)} vs ${plainRadius.toFixed(1)} m)`);

// Low range pulls harder off the line; soft ground costs speed but the belts
// keep moving without spinning.
const highLaunch = drive(2);
const lowLaunch = drive(2, 0, ROAD, c4p, true);
check(lowLaunch.speed > highLaunch.speed * 1.1,
  `low range should help the launch (${highLaunch.speed.toFixed(2)} -> ${lowLaunch.speed.toFixed(2)} m/s)`);
const soft = drive(3, 0, GRASS);
const firm = drive(3);
check(soft.speed < firm.speed * 0.9 && !soft.wheelspin,
  'grass should slow the tractor without spinning the belts');

// Brakes bring it to a halt. Accelerate less (no speed governor) then brake
// long enough; still assert stopping.
const braking = new HalfTrackPhysics(c4p);
for (let t = 0; t < 3; t += dt) {
  braking.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ROAD);
}
for (let t = 0; t < 10; t += dt) {
  braking.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: false }, ROAD);
}
check(braking.speed < 1, `brakes should stop the half-track, got ${braking.speed.toFixed(2)} m/s`);

// Autopilot lap: the same AI that drives the cars must handle a steered front
// axle with driven belts.
const track = buildTrack();
const lapCar = new HalfTrackPhysics(c4p);
lapCar.reset(track.start);
const autopilot = new Autopilot(track, c4p.aiSkill ?? 0.4);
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
check(offTrack / (100 / dt) < 0.02, 'the half-track should stay on the ring');
check(grinds === 0, 'no handbrake grinding during the AI lap');

// Mock Web Audio: both contact beds must accept the shared state without a
// non-finite node parameter (TireSound uses window, TrackSound globalThis).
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
globalThis.window = { AudioContext: MockAudioContext };
try {
  for (const Sound of [TireSound, TrackSound]) {
    const sound = new Sound();
    sound.configure(c4p);
    sound.update(1 / 60, { speed: 0, surface: ROAD });
    check(sound.ctx === null, `${Sound.name} should be silent at a standstill`);
    sound.update(1 / 60, {
      speed: 12, surface: GRASS, slipF: 0.2, slipR: 0.4,
      slipL: 1.1, steer: 0.8, steerBrake: 4000, wheelspin: true,
    });
    sound.bump(1);
    if (sound.click) sound.click(1);
    sound.setVolume(0.5);
    sound.stop();
  }
} catch (e) {
  errors.push(`contact audio: ${e.message}`);
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  roadTopKmh: +(straight.speed * 3.6).toFixed(1),
  gentleTurnHeading: +right.heading.toFixed(2),
  reducerLaunchMps: +lowLaunch.speed.toFixed(2),
  grassMps: +soft.speed.toFixed(2),
  laps,
  offTrackPct: +(100 * offTrack / (100 / dt)).toFixed(1),
}, null, 2));
