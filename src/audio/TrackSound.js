// Procedural continuous-track audio, no assets. Steel links clatter at a rate
// set by track speed (not wheel revolutions), a low rumble follows the hull,
// grousers churn soft ground, and the steering brake grinds when the inside
// clutch is pulled out far enough to bite. Loudness and timbre are per-model
// through sound.tracks, so a future tracked vehicle can sound different
// without new code.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The link buffer holds 16 impacts in half a second: at playbackRate 1 it
// reproduces 32 links/s, and playbackRate is scaled to the real link rate.
const LINKS_PER_CYCLE = 16;
const CYCLE_SECONDS = 0.5;
const BASE_LINK_HZ = LINKS_PER_CYCLE / CYCLE_SECONDS;

export class TrackSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.layers = null;
    this.noiseBuf = null;
    this.linkBuf = null;
    this.volume = 0.72;
    this.linkPitch = 0.14; // m per link, set from the vehicle's track spec
    this.clatter = 0.7;
    this.brightness = 0.75;
    this.brakeSqueal = 0.6;
    this.time = 0;
    this.surfaceKind = null;
    this.clutchOn = false;
  }

  configure(variant) {
    const p = variant.physics ?? {};
    const t = variant.sound?.tracks ?? {};
    this.linkPitch = t.linkPitch ?? p.trackLinkPitch ?? 0.14;
    this.clatter = t.clatter ?? 0.7;
    this.brightness = t.brightness ?? 0.75;
    this.brakeSqueal = t.brakeSqueal ?? 0.6;
  }

  initAudio() {
    if (this.ctx) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    const noiseLen = Math.floor(ctx.sampleRate * 0.6);
    this.noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

    // One link strike: a metallic transient plus two inharmonic partials,
    // repeated at even intervals across the cycle. The uneven amplitudes stop
    // the track from sounding like an electronic metronome.
    const linkLen = Math.floor(ctx.sampleRate * CYCLE_SECONDS);
    this.linkBuf = ctx.createBuffer(1, linkLen, ctx.sampleRate);
    const ld = this.linkBuf.getChannelData(0);
    for (let k = 0; k < LINKS_PER_CYCLE; k++) {
      const start = Math.floor(k * ctx.sampleRate * CYCLE_SECONDS / LINKS_PER_CYCLE);
      const amp = 0.55 + 0.45 * Math.random();
      for (let i = 0; i < ctx.sampleRate * 0.05 && start + i < linkLen; i++) {
        const tt = i / ctx.sampleRate;
        const strike = (Math.random() * 2 - 1) * Math.exp(-tt * 1500);
        const metal = Math.sin(2 * Math.PI * 230 * tt) * 0.28
          + Math.sin(2 * Math.PI * 357 * tt) * 0.18
          + Math.sin(2 * Math.PI * 521 * tt) * 0.11;
        ld[start + i] = clamp(ld[start + i] + (strike * 0.6 + metal)
          * Math.exp(-tt * 420) * amp, -1, 1);
      }
    }

    const loop = (buffer, filterType, frequency, q, gain) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter); filter.connect(g); g.connect(this.master);
      src.start(0, Math.random() * Math.min(0.1, buffer.duration));
      return { src, filter, g };
    };

    const clatter = loop(this.linkBuf, 'bandpass', 700, 0.9, 0);
    const rumble = loop(this.noiseBuf, 'lowpass', 200, 0.7, 0);
    const grouser = loop(this.noiseBuf, 'bandpass', 1400, 1.1, 0);
    const brake = loop(this.noiseBuf, 'bandpass', 1900, 4.5, 0);

    // A quiet sprocket ring sits under the link noise and rises with speed.
    const sprocket = ctx.createOscillator();
    sprocket.type = 'triangle';
    const sprocketGain = ctx.createGain();
    sprocketGain.gain.value = 0;
    sprocket.connect(sprocketGain); sprocketGain.connect(this.master);
    sprocket.start();

    this.layers = { clatter, rumble, grouser, brake, sprocket, sprocketGain };
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  start() { this.initAudio(); }

  // state: { speed, surface, slipL, slipR, steer, steerBrake, pivot,
  //          wheelspin, handbrake }
  update(dt, state = {}) {
    this.time += dt;
    const speed = Math.abs(state.speed ?? 0);
    if (!this.ctx && speed < 0.4) return;
    this.initAudio();
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const L = this.layers;
    const kind = state.surface?.kind ?? 'road';
    const dirt = kind === 'dirt';
    const soft = kind === 'grass' || kind === 'mud' || dirt;
    const rolling = clamp(speed / 2.5, 0, 1);
    const fast = clamp(speed / 20, 0, 1);
    const linkHz = Math.max(0.02, speed / (this.linkPitch * BASE_LINK_HZ));
    const bright = 0.7 + 0.6 * this.brightness;

    // Link impacts and the low rumble they sit on. Soft ground muffles the
    // steel and trades it for a churning grouser layer.
    L.clatter.src.playbackRate.setTargetAtTime(linkHz, t, 0.02);
    L.clatter.filter.frequency.setTargetAtTime(
      (soft ? 380 : 620) + speed * (soft ? 16 : 28), t, 0.04);
    L.clatter.g.gain.setTargetAtTime(
      rolling * this.clatter * (soft ? 0.05 : 0.09 + 0.06 * fast) * bright, t, 0.05);
    L.rumble.filter.frequency.setTargetAtTime(160 + speed * 22, t, 0.04);
    L.rumble.g.gain.setTargetAtTime(rolling * (0.035 + 0.075 * fast), t, 0.05);
    L.grouser.filter.frequency.setTargetAtTime(dirt ? 1100 : soft ? 850 : 1500, t, 0.05);
    L.grouser.g.gain.setTargetAtTime(
      rolling * (soft ? 0.13 : 0.02) * (0.85 + 0.15 * Math.sin(this.time * 9)), t, 0.05);
    L.sprocket.frequency.setTargetAtTime(85 + speed * 10, t, 0.04);
    L.sprocketGain.gain.setTargetAtTime(rolling * 0.012 * bright, t, 0.05);

    // Clutch-and-brake steering: the inside brake's ring is a metallic grind,
    // strongest at low speed when the track is being dragged around a pivot.
    const brakeAmt = clamp((state.steerBrake ?? 0) / 8000, 0, 1);
    const pivot = clamp(state.pivot ?? 0, 0, 1);
    const slip = Math.max(state.slipL ?? 0, state.slipR ?? 0);
    const scrub = clamp((slip - 0.7) / 0.8, 0, 1) + (state.wheelspin ? 0.4 : 0);
    const grind = clamp(brakeAmt * (0.5 + 0.5 * pivot) + 0.35 * scrub, 0, 1)
      * clamp((speed - 1) / 3, 0, 1) * this.brakeSqueal;
    L.brake.filter.frequency.setTargetAtTime(
      1400 + 900 * brakeAmt + Math.sin(this.time * 17) * 180, t, 0.02);
    L.brake.g.gain.setTargetAtTime(0.11 * grind, t, 0.04);

    // The steering clutch lets out with a distinct clunk as it is pulled.
    const clutch = Math.abs(state.steer ?? 0) > 0.12;
    if (clutch !== this.clutchOn) {
      this.clutchOn = clutch;
      if (speed > 1) this.click(clutch ? 0.5 : 0.35);
    }

    if (this.surfaceKind !== null && kind !== this.surfaceKind && speed > 3) {
      this.bump(soft ? 0.85 : 0.55);
    }
    this.surfaceKind = kind;
  }

  // Short mechanical clunk when a steering clutch engages or releases.
  click(amp = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.linkBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.1 * amp), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.3); src.stop(t + 0.12);
  }

  // Low thud as the tracks meet a new surface at speed.
  bump(amp = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 460;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.16 * amp), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.3); src.stop(t + 0.2);
  }

  stop() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (this.layers) {
      const L = this.layers;
      for (const l of [L.clatter, L.rumble, L.grouser, L.brake]) l.src.stop(ctx.currentTime);
      L.sprocket.stop(ctx.currentTime);
    }
    this.layers = null;
    this.ctx = null;
    this.master = null;
    this.surfaceKind = null;
    this.clutchOn = false;
    if (ctx.state !== 'closed') ctx.close();
  }
}
