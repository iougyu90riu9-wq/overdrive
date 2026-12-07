// Headless smoke test for the shared collision sound. A tiny mock AudioContext
// exercises every graded impact layer and the scrape bed without a browser.
// Run: node test/crash-audio.mjs
import { CrashSound } from '../src/audio/CrashSound.js';

class Param {
  constructor(v = 1) { this.value = v; this.events = []; }
  time(t) {
    if (!Number.isFinite(t) || t < 0) throw new Error(`bad audio time ${t}`);
  }
  setValueAtTime(v, t) { this.time(t); this.value = v; this.events.push(v); return this; }
  linearRampToValueAtTime(v, t) { this.time(t); this.value = v; return this; }
  exponentialRampToValueAtTime(v, t) {
    this.time(t);
    if (!(v > 0)) throw new Error(`exponential ramp to ${v}`);
    this.value = v; return this;
  }
  setTargetAtTime(v, t) {
    this.time(t);
    if (!Number.isFinite(v) || v < 0) throw new Error(`bad target ${v}`);
    this.value = v; return this;
  }
  cancelScheduledValues(t) { this.time(t); return this; }
}

class Node {
  constructor(ctx) {
    this.ctx = ctx;
    for (const k of ['gain', 'frequency', 'Q', 'detune', 'threshold', 'knee',
      'ratio', 'attack', 'release', 'playbackRate']) this[k] = new Param(1);
    this.started = false;
    this.stopped = false;
  }
  connect() { return this; }
  start(t = 0, off = 0) {
    if (!Number.isFinite(t) || t < 0 || !Number.isFinite(off) || off < 0) {
      throw new Error(`bad start(${t}, ${off})`);
    }
    this.started = true;
  }
  stop(t = 0) {
    if (!Number.isFinite(t) || t < 0) throw new Error(`bad stop(${t})`);
    this.stopped = true;
  }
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
  add(n) { this.nodes.push(n); return n; }
  createGain() { return this.add(new Node(this)); }
  createOscillator() { return this.add(new Node(this)); }
  createBufferSource() { return this.add(new Node(this)); }
  createBiquadFilter() { return this.add(new Node(this)); }
  createDynamicsCompressor() { return this.add(new Node(this)); }
  createBuffer(ch, len, sr) {
    return { duration: len / sr, length: len, getChannelData: () => new Float32Array(len) };
  }
  resume() { return Promise.resolve(); }
  close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); }
}

globalThis.window = { AudioContext: MockAudioContext };

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };
const run = (label, fn) => {
  try { fn(); } catch (e) { fails++; console.log('FAIL: ' + label + ': ' + e.message); }
};

run('graded impacts', () => {
  const s = new CrashSound();
  s.update(1 / 60, 0);
  ok(s.ctx === null, 'idle collision audio creates no graph');

  s.hit(0.1);
  ok(s.ctx !== null, 'first contact creates the shared graph');
  const quietNodes = s.ctx.nodes.length;
  s.ctx.currentTime += 1;
  s.hit(0.4);
  const midNodes = s.ctx.nodes.length - quietNodes;
  s.ctx.currentTime += 1;
  s.hit(1, { horn: true });
  const loudNodes = s.ctx.nodes.length - quietNodes - midNodes;
  ok(midNodes > 0 && loudNodes > midNodes,
    'harder hits layer more sound: ' + quietNodes + '/' + midNodes + '/' + loudNodes);
  ok(s.ctx.nodes.every((n) => n === s.scrape.src || !n.started || n.stopped),
    'every one-shot source is scheduled to stop');
  ok(s.ctx.nodes.every((n) => Number.isFinite(n.gain.value) && n.gain.value >= 0),
    'all envelope gains stay finite and non-negative');

  // Repeated chatter inside the gate must not pile up nodes.
  const before = s.ctx.nodes.length;
  s.hit(1); s.hit(1); s.hit(0.2);
  ok(s.ctx.nodes.length === before, 'contact chatter is rate-limited');

  // The scrape bed follows tangential speed without creating nodes per frame.
  for (let i = 0; i < 60; i++) s.update(1 / 60, 6);
  ok(s.level > 0.03 && s.cut > 1400, 'scrape follows speed: '
    + s.level.toFixed(3) + ' @ ' + s.cut.toFixed(0) + ' Hz');
  ok(s.ctx.nodes.length === before, 'per-frame updates allocate no audio nodes');
  for (let i = 0; i < 60; i++) s.update(1 / 60, 0);
  ok(s.level < 0.005, 'scrape fades out when the contact ends');

  s.setVolume(0);
  ok(s.master.gain.value === 0, 'zero volume mutes the shared bed');
  s.setEnabled(false);
  const muted = s.ctx.nodes.length;
  s.hit(1); s.update(1 / 60, 10);
  ok(s.ctx.nodes.length === muted, 'disabled sound ignores hits and scrapes');
  s.setEnabled(true);
  const ctx = s.ctx;
  s.stop();
  ok(s.ctx === null && ctx.closed, 'stop tears the graph down');
});

console.log(fails ? fails + ' FAILURES' : 'crash audio: all checks passed');
process.exit(fails ? 1 : 0);
