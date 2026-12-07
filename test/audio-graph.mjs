// Smoke-test the Web Audio graph without a browser: a tiny mock AudioContext
// exercises every synthesis path (button start, held crank, catch, early
// release, firing, gear shift, turbo, limiter) and fails on bad node calls.
// Run: node test/audio-graph.mjs
import { MODELS } from '../src/data/cars.js';
import { EngineSound } from '../src/audio/EngineSound.js';
import { NitroSound } from '../src/audio/NitroSound.js';
import { buildVariant } from '../src/data/mods.js';
import { HYBRID_TEST_VARIANT } from './fixtures/hybrid.mjs';

class Param {
  constructor(v = 0) { this.value = v; this.events = []; }
  time(t) {
    if (!Number.isFinite(t) || t < 0) throw new Error(`non-finite/negative audio time: ${t}`);
  }
  setValueAtTime(v, t) { this.time(t); this.value = v; this.events.push({ m: 'set', v, t }); return this; }
  linearRampToValueAtTime(v, t) { this.time(t); this.value = v; this.events.push({ m: 'linear', v, t }); return this; }
  exponentialRampToValueAtTime(v, t) {
    this.time(t);
    if (v <= 0) throw new Error(`exponential ramp to ${v}`);
    this.value = v; this.events.push({ m: 'exp', v, t }); return this;
  }
  setTargetAtTime(v, t) { this.time(t); this.value = v; this.events.push({ m: 'target', v, t }); return this; }
  cancelScheduledValues(t) { this.time(t); return this; }
}

class Node {
  constructor(ctx) {
    this.ctx = ctx;
    for (const k of ['gain', 'frequency', 'Q', 'playbackRate', 'threshold',
      'knee', 'ratio', 'attack', 'release', 'detune']) this[k] = new Param(1);
  }
  connect() { return this; }
  setPeriodicWave() { return this; }
  start(t = 0, off = 0) {
    if (!Number.isFinite(t) || t < 0 || !Number.isFinite(off) || off < 0) {
      throw new Error(`bad start(${t}, ${off})`);
    }
  }
  stop(t = 0) {
    if (!Number.isFinite(t) || t < 0) throw new Error(`bad stop(${t})`);
  }
}

class MockAudioContext {
  constructor() {
    this.currentTime = 10;
    this.sampleRate = 44100;
    this.state = 'running';
    this.destination = new Node(this);
    this.nodes = [];
  }
  add(node) { this.nodes.push(node); return node; }
  createGain() { return this.add(new Node(this)); }
  createOscillator() { return this.add(new Node(this)); }
  createBufferSource() { return this.add(new Node(this)); }
  createBiquadFilter() { return this.add(new Node(this)); }
  createDynamicsCompressor() { return this.add(new Node(this)); }
  createPeriodicWave() { return {}; }
  createBuffer(ch, len, sr) {
    const data = new Float32Array(len);
    return { duration: len / sr, length: len, getChannelData: () => data };
  }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

globalThis.window = { AudioContext: MockAudioContext };

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const run = (label, fn) => {
  try { fn(); } catch (e) { errors.push(`${label}: ${e.message}`); }
};

for (const model of MODELS) {
  // Button start: prime/whine/coughs, the firing scheduler, a shift and stop.
  run(`${model.id} button start`, () => {
    const s = new EngineSound();
    s.configure(model);
    s.start();
    s.drive = true;
    for (let i = 0; i < 30; i++) s.update(1 / 60);
    s.load = 0.9;
    s.schedule();
    s.shift();
    s.setDriveRpm(s.idle * 2, 0.8);
    s.setDriveRpm(s.idle * 2, 0.05);
    s.bounceLimiter();
    s.grind();
    s.stop();
  });

  // Held crank that catches: every per-frame node automation must exist.
  // Battery-electric cars have no starter, so crank paths do not apply.
  if (model.hybrid?.type === 'battery-electric') continue;
  run(`${model.id} held crank`, () => {
    const s = new EngineSound();
    s.configure(model);
    s.beginCrank();
    for (let i = 0; i < 80; i++) s.tickCrank(1 / 60);
    s.setCrankThrottle(true);
    for (let i = 0; i < 40; i++) s.tickCrank(1 / 60);
    s.setCrankThrottle(false);
    s.endCrank(true);
    for (let i = 0; i < 40; i++) s.update(1 / 60);
    s.schedule();
    s.stop();
  });

  // Released early: the motor must spin down and the pinion click out.
  run(`${model.id} short crank`, () => {
    const s = new EngineSound();
    s.configure(model);
    s.beginCrank();
    for (let i = 0; i < 5; i++) s.tickCrank(1 / 60);
    s.endCrank(false);
    s.cough(s.ctx.currentTime + 0.01, 0.5);
    s.ignition(s.ctx.currentTime + 0.01, 1);
    s.stop();
  });
}

// Hybrid: motor whine plus combustion auto start/stop must not disturb the
// graph (no context close on engine stop, gains restored on restart).
run('hybrid motor + auto start/stop', () => {
  const s = new EngineSound();
  s.configure(HYBRID_TEST_VARIANT);
  s.setMotor(0, 0, 0);
  s.start();
  s.setEngineRunning(false, 0);
  s.setMotor(2400, 0.7, 0);
  s.setMotor(1800, 0, 0.5);
  s.setEngineRunning(true, 1800);
  s.setDriveRpm(1800, 0.6);
  s.update(1 / 60);
  s.schedule();
  s.setEngineRunning(false, 0);
  s.setMotor(0, 0, 0);
  s.stop();
});

// Battery-electric: no starter or firing scheduler, just the motor layer.
const ev1 = MODELS.find((m) => m.id === 'gm-ev1');
run('GM EV1 power on / motor / power off', () => {
  const s = new EngineSound();
  s.configure(ev1);
  check(s.electricOnly, 'EV1 audio must be electric-only');
  check(!s.beginCrank(), 'a battery-electric car must not crank');
  s.start();
  s.setRev(true);
  s.update(1 / 60);
  s.setRev(false);
  s.stop();
});

// The button-start whine must follow the 1 -> 1.8 -> 2.6 climb.
{
  const s = new EngineSound();
  s.configure(MODELS[0]);
  s.start();
  const base = s.startProfile.whine;
  const ramps = s.ctx.nodes.flatMap((n) => n.frequency.events
    .filter((e) => e.m === 'linear').map((e) => e.v));
  const near = (x) => ramps.some((v) => Math.abs(v / base - x) < 0.01);
  check(near(1.8), 'button start should ramp the whine to 1.8x base');
  check(near(2.6), 'the catch race should ramp the whine to 2.6x base');
  s.stop();
}

// Nitrous: the noise bed is created on the first firing, then follows the
// shot state and releases cleanly when the bottle stops flowing.
run('nitrous shot graph', () => {
  const n = new NitroSound();
  n.configure(buildVariant(MODELS[1], null, 'nitro-large'));
  check(n.enabled, 'nitrous bed was not enabled by the fitted kit');
  n.setVolume(0.4);
  n.update(1 / 60, false, 0);
  for (let i = 0; i < 30; i++) n.update(1 / 60, true, 4000);
  check(n.level > 0.5, 'nitrous bed did not open on the shot');
  n.setVolume(0.2);
  for (let i = 0; i < 60; i++) n.update(1 / 60, false, 2000);
  check(n.level < 0.01, 'nitrous bed did not release');
});

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, models: MODELS.length, paths: MODELS.length * 3 + 1 }));
