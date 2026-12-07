// Procedural weather audio, no assets. One looped noise buffer feeds three
// gently filtered beds: a broad hiss for rain, a brighter band for hail and a
// low rumble under the storm. Hail impacts add short, filtered noise clicks
// scheduled only on the cadence reported by the weather model, so a downpour
// costs no more than a handful of nodes per second.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class WeatherSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.layers = null;
    this.noiseBuf = null;
    this.volume = 0.4;
    this.time = 0;
    this.lastPing = -1;
    this.enabled = true;
  }

  initAudio() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 10;
    comp.ratio.value = 3;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // A second of white noise is long enough to loop without an audible seam
    // under the filters, and doubles as the source of each hail click.
    const len = Math.floor(ctx.sampleRate);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const bed = (type, freq, q, gain) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter); filter.connect(g); g.connect(this.master);
      src.start(0, Math.random());
      return { src, filter, g };
    };

    this.layers = {
      rain: bed('lowpass', 1500, 0.5, 0),
      hail: bed('bandpass', 3000, 0.8, 0),
      rumble: bed('lowpass', 190, 0.7, 0),
    };
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setEnabled(on) {
    this.enabled = !!on;
  }

  // One short bright click: a stone hitting metal or a hard roof panel.
  ping(strength) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2800 + Math.random() * 1800;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    const peak = 0.28 * clamp(strength, 0, 1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.8, 0.1);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
  }

  // `state` is the weather model; `impacts` is the count returned by its step.
  update(dt, state, impacts = 0) {
    this.time += dt;
    if (!this.enabled || !state || state.intensity <= 0.001) {
      if (this.ctx && this.layers) {
        const t = this.ctx.currentTime;
        for (const layer of Object.values(this.layers)) {
          layer.g.gain.setTargetAtTime(0, t, 0.15);
        }
      }
      return;
    }
    this.initAudio();
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const L = this.layers;
    const storm = state.mode === 'hail';
    const level = state.intensity;
    // A slow swell keeps the hiss from sounding like a looped test tone.
    const swell = 0.88 + 0.12 * Math.sin(this.time * 1.7);
    L.rain.g.gain.setTargetAtTime((storm ? 0.035 : 0.1) * level * swell, t, 0.12);
    L.hail.g.gain.setTargetAtTime((storm ? 0.09 : 0) * level, t, 0.12);
    L.rumble.g.gain.setTargetAtTime((storm ? 0.075 : 0.025) * level, t, 0.2);
    L.rain.filter.frequency.setTargetAtTime(1200 + level * 700, t, 0.2);
    L.hail.filter.frequency.setTargetAtTime(2600 + level * 900, t, 0.2);

    if (storm && impacts > 0 && t - this.lastPing > 0.04) {
      this.lastPing = t;
      this.ping(state.impactStrength);
    }
  }

  stop() {
    if (!this.ctx) return;
    for (const layer of Object.values(this.layers ?? {})) layer.src.stop();
    this.ctx = null;
    this.master = null;
    this.layers = null;
    this.noiseBuf = null;
    this.lastPing = -1;
  }
}
