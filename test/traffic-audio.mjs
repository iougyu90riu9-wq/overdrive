// Headless smoke test for the single shared traffic sound bed. A tiny mock
// AudioContext checks that no graph is created per car and that every node
// automation call valid. No browser, no Phaser.
// Run: node test/traffic-audio.mjs
import { TrafficSound } from '../src/audio/TrafficSound.js';

class Param {
  constructor(v = 0) { this.value = v; this.targets = []; }
  setTargetAtTime(v, t) {
    if (!Number.isFinite(v) || v < 0 || !Number.isFinite(t) || t < 0) {
      throw new Error(`bad setTargetAtTime(${v}, ${t})`);
    }
    this.value = v;
    this.targets.push(v);
  }
}

class Node {
  constructor(ctx) {
    this.ctx = ctx;
    this.gain = new Param(1);
    this.frequency = new Param(1);
    this.loop = false;
    this.type = '';
  }
  connect() { return this; }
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
    this.closed = false;
  }
  add(node) { this.nodes.push(node); return node; }
  createGain() { return this.add(new Node(this)); }
  createOscillator() { return this.add(new Node(this)); }
  createBufferSource() { return this.add(new Node(this)); }
  createBiquadFilter() { return this.add(new Node(this)); }
  createBuffer(ch, len, sr) {
    return { duration: len / sr, getChannelData: () => new Float32Array(len) };
  }
  resume() { return Promise.resolve(); }
  close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); }
}

globalThis.window = { AudioContext: MockAudioContext };

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };

const car = (x, y, speed = 12) => ({ x, y, speed, mode: 'path', vx: speed, vy: 0 });
const sound = new TrafficSound();

// No cars: no AudioContext at all, so driving with traffic off is free.
sound.update(1 / 60, [], { x: 0, y: 0 });
ok(sound.ctx === null, 'no graph is created without traffic');

// One nearby car at speed creates the one shared bed.
sound.update(1 / 60, [car(15, 0, 12)], { x: 0, y: 0 });
ok(sound.ctx !== null, 'near traffic starts the shared bed');
ok(sound.level > 0, 'near traffic produces audible level: ' + sound.level.toFixed(4));
ok(sound.cut > 180 && sound.pitch > 48, 'speed lifts the filter and pitch');
const oneGraph = sound.ctx.nodes.length;
ok(oneGraph <= 7, 'one graph is a handful of nodes: ' + oneGraph);

// Twelve cars must not add a single node: the bed tracks only the nearest two.
for (let i = 0; i < 12; i++) sound.update(1 / 60, [car(15, 0, 12), ...Array.from({ length: 11 }, (_, k) => car(400 + k, 400, 12))], { x: 0, y: 0 });
ok(sound.ctx.nodes.length === oneGraph, 'twelve cars use the same graph');

// Distance roll-off, mute and volume all drive the same master gain.
sound.update(1 / 60, [car(500, 500, 30)], { x: 0, y: 0 });
ok(sound.level === 0, 'distant cars fade the bed out');
sound.update(1 / 60, [car(15, 0, 12)], { x: 0, y: 0 });
ok(sound.level > 0, 'near traffic brings it back');
sound.setEnabled(false);
sound.update(1 / 60, [car(15, 0, 12)], { x: 0, y: 0 });
ok(sound.level === 0, 'traffic toggle mutes the bed');
sound.setEnabled(true);
sound.setVolume(0);
sound.update(1 / 60, [car(15, 0, 12)], { x: 0, y: 0 });
ok(sound.level === 0, 'zero volume mutes the bed');

sound.stop();
ok(sound.ctx === null && oneGraph > 0, 'stop tears the graph down');

console.log(fails ? fails + ' FAILURES' : 'traffic audio: all checks passed');
process.exit(fails ? 1 : 0);
