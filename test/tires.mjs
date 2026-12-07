// Headless check of the procedural tire audio: a mock AudioContext exercises
// every synthesis path (rolling, slip squeal, wheelspin, handbrake, soft ground,
// surface changes, chirps) and fails on bad node calls. Run: node test/tires.mjs
import { MODELS } from '../src/data/cars.js';
import { TireSound } from '../src/audio/TireSound.js';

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
  setTargetAtTime(v, t) {
    this.time(t);
    if (!Number.isFinite(v)) throw new Error(`non-finite target: ${v}`);
    this.value = v; this.events.push({ m: 'target', v, t }); return this;
  }
  cancelScheduledValues(t) { this.time(t); return this; }
  last() { return this.events.length ? this.events[this.events.length - 1].v : this.value; }
}

class Node {
  constructor(ctx) {
    this.ctx = ctx;
    for (const k of ['gain', 'frequency', 'Q', 'playbackRate', 'detune',
      'threshold', 'knee', 'ratio', 'attack', 'release']) this[k] = new Param(1);
  }
  connect() { return this; }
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
    this.currentTime = 5;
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
const ROAD = { kind: 'road' };
const GRASS = { kind: 'grass' };
const drive = (s, state) => s.update(1 / 60, { speed: 0, slipF: 0, slipR: 0, surface: ROAD, ...state });

for (const model of MODELS) {
  run(`${model.id} rolling and sliding`, () => {
    const s = new TireSound();
    s.configure(model);
    drive(s, { speed: 0 });
    check(s.ctx === null, `${model.id} should stay silent at a standstill`);
    drive(s, { speed: 12 });
    check(s.layers.sqGain.gain.last() < 0.001, `${model.id} should not squeal while rolling straight`);
    const treadSlow = s.layers.tread.src.playbackRate.last();
    drive(s, { speed: 24 });
    check(s.layers.tread.src.playbackRate.last() > treadSlow,
      `${model.id} tread rate must rise with wheel speed`);
    drive(s, { speed: 24, slipR: 0.22 });
    check(s.layers.sqGain.gain.last() > 0.02, `${model.id} slip should bring up the squeal`);
    check(s.lastChirp > 0, `${model.id} breakaway should chirp`);
    drive(s, { speed: 24, wheelspin: true, handbrake: true });
    drive(s, { speed: 18, surface: GRASS });
    check(s.layers.ground.g.gain.last() > 0.01, `${model.id} grass should add low rumble`);
    check(s.layers.sqGain.gain.last() < 0.02, `${model.id} rubber should not sing on grass`);
    drive(s, { speed: 18, surface: { kind: 'dirt' } });
    const dirtRumble = s.layers.ground.g.gain.last();
    check(dirtRumble > 0.03 && dirtRumble < 0.15, `${model.id} dirt should rumble less than grass`);
    drive(s, { speed: 18, surface: { kind: 'mud' } });
    drive(s, { speed: 18 });
    check(s.layers.ground.g.gain.last() === 0, `${model.id} rumble should fade out on tarmac`);
    s.chirp(0.8);
    s.bump(0.8);
    s.setVolume(0.5);
    s.stop();
  });
}

// The squeal frequency follows speed and slip rather than sitting at one pitch.
{
  const s = new TireSound();
  s.configure(MODELS[0]);
  drive(s, { speed: 8, slipR: 0.1 });
  const low = s.layers.sqA.frequency.last();
  drive(s, { speed: 28, slipR: 0.25 });
  check(s.layers.sqA.frequency.last() > low, 'squeal pitch should rise with speed and slip');
  check(Math.abs(s.layers.sqB.frequency.last() / s.layers.sqA.frequency.last() - 1.49) < 0.01,
    'the second squeal voice should stay inharmonic');
  s.stop();
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, models: MODELS.length }));
