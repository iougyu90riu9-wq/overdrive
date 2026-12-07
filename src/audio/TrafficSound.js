// One shared sound bed for all AI traffic. Instantiating EngineSound per car
// would mean a dozen Web Audio graphs with rich per-frame synthesis — the
// easiest way to turn a cheap traffic sim into a stutter. Here a single looped
// noise bed plus a low triangle hum are driven by the two nearest cars: their
// distance sets the level (through the same roll-off as the other vehicle
// sounds) and their speed sets the filter cutoff and pitch. Nothing is created
// per car, and the bed fades to silence when no car is near.
import { distanceGain } from './distance.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class TrafficSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.osc = null;
    this.noise = null;
    this.volume = 0.16;
    this.enabled = true;
    // Last values sent to the graph; automation is only scheduled on change.
    this.level = 0;
    this.cut = 0;
    this.pitch = 0;
  }

  initAudio() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // A couple of seconds of noise, looped forever: tire/engine wash without
    // scheduling events. The filter opens up as the nearest cars speed up.
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buf;
    this.noise.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 180;
    const wash = ctx.createGain();
    wash.gain.value = 0.55;
    this.noise.connect(this.filter);
    this.filter.connect(wash);
    wash.connect(this.master);
    this.noise.start();

    // A mellow triangle an octave or two below the wash gives the bed a note
    // that rises with traffic speed instead of sounding like pure static.
    this.osc = ctx.createOscillator();
    this.osc.type = 'triangle';
    this.osc.frequency.value = 48;
    const hum = ctx.createGain();
    hum.gain.value = 0.22;
    this.osc.connect(hum);
    hum.connect(this.master);
    this.osc.start();
  }

  // `cars` is the traffic array (an empty array when traffic is off);
  // `listener` is the player car on wheels or the walker on foot.
  update(dt, cars, listener) {
    if (!this.enabled || !cars || cars.length === 0) {
      if (this.ctx && this.level !== 0) {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
        this.level = 0;
      }
      return;
    }
    if (!this.ctx) this.initAudio();
    const lx = listener?.x ?? 0, ly = listener?.y ?? 0;
    let d1 = Infinity, d2 = Infinity, a = null, b = null;
    for (const car of cars) {
      const dx = car.x - lx, dy = car.y - ly;
      const sq = dx * dx + dy * dy;
      if (sq < d1) { d2 = d1; b = a; d1 = sq; a = car; }
      else if (sq < d2) { d2 = sq; b = car; }
    }
    const speed = (car) => car
      ? (car.mode === 'free' ? Math.hypot(car.vx, car.vy) : car.speed)
      : 0;
    const w1 = distanceGain(Math.sqrt(d1)) * (0.3 + Math.min(1, speed(a) / 16) * 0.7);
    const w2 = distanceGain(Math.sqrt(d2)) * (0.3 + Math.min(1, speed(b) / 16) * 0.7) * 0.45;
    const strength = Math.min(1, w1 + w2);
    const avg = (speed(a) * w1 + speed(b) * w2) / Math.max(1e-6, w1 + w2);

    const t = this.ctx.currentTime;
    const targetLevel = this.volume * strength;
    if (Math.abs(targetLevel - this.level) > 0.008) {
      this.master.gain.setTargetAtTime(targetLevel, t, 0.18);
      this.level = targetLevel;
    }
    const targetCut = 180 + avg * 55;
    if (Math.abs(targetCut - this.cut) > 8) {
      this.filter.frequency.setTargetAtTime(targetCut, t, 0.25);
      this.cut = targetCut;
    }
    const targetPitch = 48 + avg * 3.4;
    if (Math.abs(targetPitch - this.pitch) > 2) {
      this.osc.frequency.setTargetAtTime(targetPitch, t, 0.25);
      this.pitch = targetPitch;
    }
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
  }

  setEnabled(on) {
    this.enabled = !!on;
  }

  stop() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (this.noise) this.noise.stop();
    if (this.osc) this.osc.stop();
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.osc = null;
    this.noise = null;
    this.level = 0; this.cut = 0; this.pitch = 0;
    if (ctx.state !== 'closed') ctx.close();
  }
}
