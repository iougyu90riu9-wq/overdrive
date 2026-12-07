// Headless smoke test for the procedural weather bed. A tiny mock
// AudioContext checks that the graph is created lazily, stays small and only
// schedules valid automation (including hail clicks). No browser, no Phaser.
// Run: node test/weather-audio.mjs
import { WeatherSound } from '../src/audio/WeatherSound.js';

class Param {
  constructor(v = 0) { this.value = v; }
  setTargetAtTime(v, t) {
    if (!Number.isFinite(v) || v < 0 || !Number.isFinite(t) || t < 0) {
      throw new Error(`bad setTargetAtTime(${v}, ${t})`);
    }
    this.value = v;
  }
  setValueAtTime(v, t) {
    if (!(v > 0) || !Number.isFinite(t) || t < 0) throw new Error(`bad setValueAtTime(${v}, ${t})`);
    this.value = v;
  }
  exponentialRampToValueAtTime(v, t) {
    if (!(v > 0) || !Number.isFinite(t) || t < 0) {
      throw new Error(`bad exponentialRampToValueAtTime(${v}, ${t})`);
    }
    this.value = v;
  }
}

class Node {
  constructor(ctx) {
    this.ctx = ctx;
    this.gain = new Param(1);
    this.frequency = new Param(1);
    this.Q = new Param(1);
    this.loop = false;
    this.type = '';
    this.onended = null;
  }
  connect() { return this; }
  disconnect() {}
  start(t = 0) { if (!Number.isFinite(t) || t < 0) throw new Error('bad start'); }
  stop(t = 0) { if (!Number.isFinite(t) || t < 0) throw new Error('bad stop'); }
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
  createBiquadFilter() { return this.add(new Node(this)); }
  createBufferSource() { return this.add(new Node(this)); }
  createBuffer(ch, len, sr) {
    return { duration: len / sr, getChannelData: () => new Float32Array(len) };
  }
  createDynamicsCompressor() {
    const n = new Node(this);
    n.threshold = new Param(0); n.knee = new Param(0); n.ratio = new Param(1);
    n.attack = new Param(0); n.release = new Param(0);
    return this.add(n);
  }
  resume() { return Promise.resolve(); }
}

globalThis.window = { AudioContext: MockAudioContext };

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };

const sound = new WeatherSound();
const dry = { mode: 'clear', intensity: 0, impactStrength: 0 };

// A dry drive never opens an AudioContext.
sound.update(1 / 60, dry, 0);
ok(sound.ctx === null, 'clear weather creates no audio graph');

// Rain opens one small bed and brings up the broad hiss only.
sound.update(1 / 60, { mode: 'rain', intensity: 0.85, impactStrength: 0 }, 0);
ok(sound.ctx !== null, 'rain starts the bed');
ok(sound.ctx.nodes.length <= 11, 'the bed is a handful of nodes: ' + sound.ctx.nodes.length);
ok(sound.layers.rain.g.gain.value > 0, 'rain hiss is audible');
ok(sound.layers.hail.g.gain.value === 0, 'hail band is silent in rain');
const graphSize = sound.ctx.nodes.length;

// Hail adds its band and rumble, and one impact schedules a short click.
sound.update(1 / 60, { mode: 'hail', intensity: 1, impactStrength: 0.8 }, 1);
ok(sound.layers.hail.g.gain.value > 0, 'hail band opens in a storm');
ok(sound.layers.rumble.g.gain.value > sound.layers.rain.g.gain.value, 'rumble sits under the storm');
ok(sound.ctx.nodes.length > graphSize, 'an impact schedules a click');
const clicks = sound.ctx.nodes.length;
sound.update(1 / 60, { mode: 'hail', intensity: 1, impactStrength: 0.8 }, 10);
ok(sound.ctx.nodes.length === clicks, 'impacts in the same instant do not spam clicks');

// Volume clamps, muting clears the beds, and shutdown releases the graph.
sound.setVolume(5);
ok(sound.volume === 1 && sound.master.gain.value === 1, 'volume clamps to one');
sound.setEnabled(false);
sound.update(1 / 60, { mode: 'rain', intensity: 1, impactStrength: 0 }, 0);
ok(sound.layers.rain.g.gain.value === 0, 'disabling weather fades the beds');
sound.stop();
ok(sound.ctx === null && sound.layers === null, 'stop releases the graph');

if (fails) process.exit(1);
console.log(JSON.stringify({ ok: true, fails }));
