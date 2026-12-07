// Procedural nitrous audio, no assets. A single noise bed through a sweeping
// bandpass gives the bottle hiss; its level follows the shot state from
// CarPhysics, so the sound starts and stops exactly with the thrust.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class NitroSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.noiseBuf = null;
    this.level = 0;
    this.enabled = false;
    this.intensity = 0.7;
    this.volume = 0.5;
  }

  configure(variant) {
    const n = variant?.physics?.nitro;
    this.enabled = !!n;
    this.intensity = clamp((n?.force ?? 2200) / 3800, 0.65, 1);
  }

  initAudio() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const ctx = this.ctx;
    this.noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.filter.Q.value = 0.9;
    this.filter.frequency.value = 1100;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    src.connect(this.filter);
    this.filter.connect(this.master);
    this.master.connect(ctx.destination);
    src.start();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume * this.level, this.ctx.currentTime, 0.02);
    }
  }

  update(dt, active = false, rpm = 0) {
    if (!this.enabled) return;
    if (active && !this.ctx) this.initAudio();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const want = active ? this.intensity : 0;
    const rate = active ? 12 : 6;
    this.level += clamp(want - this.level, -rate * dt, rate * dt);
    this.master.gain.setTargetAtTime(this.volume * this.level, t, 0.02);
    this.filter.frequency.setTargetAtTime(900 + clamp(rpm / 7000, 0, 1) * 1400, t, 0.05);
  }
}
