// Procedural tire audio, no assets. Three continuous beds — tread impacts,
// road roar and soft-ground rumble — follow wheel speed and surface. Slip
// angle, wheelspin and the handbrake bring up a pair of inharmonic squeals
// plus a gritty scrub layer, and the instant a tire breaks away gets a short
// chirp. Narrow tires on the small cars sing a little higher than the wide
// ones on the Cappuccino and Polonez.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class TireSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.layers = null;
    this.noiseBuf = null;
    this.treadBuf = null;
    this.clodBuf = null;
    this.volume = 0.72;
    this.wheelR = 0.26;   // m, set from the car's physics profile
    this.width = 1;       // relative tire width: narrow tires sing higher
    this.pitch = 1;
    this.squeal = 1;      // per-car squeal character
    this.roughness = 0.5; // tread coarseness
    this.time = 0;
    this.skidding = false;
    this.lastChirp = -1;
    this.surfaceKind = null;
  }

  configure(variant) {
    const phys = variant.physics ?? {};
    const sound = variant.sound ?? {};
    const t = sound.tires ?? {};
    this.wheelR = phys.wheelRadius ?? this.wheelR;
    // Mass is a fair stand-in for tire size when the roster gives no width.
    this.width = t.width ?? clamp((variant.mass ?? 600) / 700, 0.7, 1.5);
    this.pitch = t.pitch ?? 1 / Math.sqrt(this.width);
    this.squeal = t.squeal ?? clamp(1.15 - 0.15 * this.width, 0.85, 1.2);
    this.roughness = t.roughness ?? clamp(0.65 - 0.15 * this.width, 0.35, 0.75);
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
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // White noise for road roar and the skid's grit component.
    const len = Math.floor(ctx.sampleRate * 0.6);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;

    // One revolution's worth of tread contacts: eight short impacts per cycle.
    // Playing it back at wheel revolutions/second turns rotation into a rumble
    // that rises and tightens with road speed instead of a flat hiss.
    const treadLen = Math.floor(ctx.sampleRate / 8);
    this.treadBuf = ctx.createBuffer(1, treadLen, ctx.sampleRate);
    const td = this.treadBuf.getChannelData(0);
    for (let i = 0; i < treadLen; i++) {
      const tt = i / ctx.sampleRate;
      const impact = (Math.random() * 2 - 1) * Math.exp(-tt * 1700);
      const body = Math.sin(2 * Math.PI * 92 * tt) * 0.35;
      td[i] = clamp((impact * 0.65 + body) * Math.exp(-tt * 320), -1, 1);
    }

    // Sparse soft-ground thuds: turf clumps and mud sucked off the tread.
    const clodLen = Math.floor(ctx.sampleRate * 0.5);
    this.clodBuf = ctx.createBuffer(1, clodLen, ctx.sampleRate);
    const cd = this.clodBuf.getChannelData(0);
    for (let i = 0; i < clodLen; i++) {
      const tt = i / ctx.sampleRate;
      const phase = (tt * 7) % 1;
      const hit = phase < 0.16 ? Math.exp(-phase * 42) : 0;
      cd[i] = clamp(((Math.random() * 2 - 1) * hit * 0.8
        + Math.sin(2 * Math.PI * 68 * tt) * hit * 0.4), -1, 1);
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

    const roar = loop(this.noiseBuf, 'bandpass', 900, 0.6, 0);
    const tread = loop(this.treadBuf, 'bandpass', 400, 0.8, 0);
    const ground = loop(this.clodBuf, 'lowpass', 300, 0.7, 0);
    const grit = loop(this.noiseBuf, 'bandpass', 2400, 1.4, 0);

    // Two slightly dissonant voices read as tread blocks skipping rather than
    // a pure electronic tone; both are faded in only under real slip.
    const sqA = ctx.createOscillator();
    sqA.type = 'sine';
    const sqB = ctx.createOscillator();
    sqB.type = 'triangle';
    const sqFilter = ctx.createBiquadFilter();
    sqFilter.type = 'bandpass'; sqFilter.frequency.value = 1400; sqFilter.Q.value = 1.1;
    const sqGain = ctx.createGain();
    sqGain.gain.value = 0;
    const sqBGain = ctx.createGain();
    sqBGain.gain.value = 0.38;
    sqA.connect(sqFilter); sqB.connect(sqBGain); sqBGain.connect(sqFilter);
    sqFilter.connect(sqGain); sqGain.connect(this.master);
    sqA.start(); sqB.start();

    this.layers = { roar, tread, ground, grit, sqA, sqB, sqFilter, sqGain };
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  start() { this.initAudio(); }

  // Called every frame from the drive scene. The context is created lazily on
  // the first frame the car actually rolls, so there is no audio node churn
  // while the car sits in the garage or at the start line.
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
    const muddy = kind === 'mud';
    // A dirt road is looser than tarmac but firmer than turf: a little of the
    // soft-ground rumble, a lower squeal ceiling and a coarser grit layer.
    const loose = dirt ? 0.4 : soft ? 1 : 0;
    const fast = clamp(speed / 30, 0, 1);
    const rolling = clamp(speed / 2.5, 0, 1);
    const wheelHz = Math.max(0.02, speed / (2 * Math.PI * this.wheelR));
    const rough = 0.75 + 0.5 * this.roughness;

    // Tread impacts and roar: both scale with speed, but soft ground trades
    // the crisp high band for low, irregular clumps.
    L.tread.src.playbackRate.setTargetAtTime(wheelHz, t, 0.02);
    L.tread.filter.frequency.setTargetAtTime(
      (dirt ? 190 : soft ? 150 : 220) + speed * (dirt ? 18 : soft ? 12 : 22), t, 0.04);
    L.tread.g.gain.setTargetAtTime(
      rolling * (soft ? 0.16 - 0.07 * (1 - loose) : 0.055 + 0.12 * fast) * rough, t, 0.05);
    L.roar.filter.frequency.setTargetAtTime(
      (dirt ? 500 : soft ? 360 : 620) + speed * (dirt ? 80 : soft ? 55 : 145), t, 0.04);
    L.roar.g.gain.setTargetAtTime(
      rolling * (soft ? 0.035 - 0.008 * (1 - loose) : 0.025 + 0.075 * fast) * rough, t, 0.05);
    L.ground.src.playbackRate.setTargetAtTime(
      clamp(0.25 + speed * 0.055, 0.08, 3), t, 0.03);
    L.ground.filter.frequency.setTargetAtTime(
      (muddy ? 180 : 260) + speed * 24, t, 0.04);
    L.ground.g.gain.setTargetAtTime(
      soft ? rolling * (muddy ? 0.38 : 0.25) * loose * (0.8 + 0.2 * Math.sin(this.time * 11))
        : 0, t, 0.04);

    // Slip: skid angles in radians, with wheelspin and handbrake as separate
    // routes into the same squeal. Off-road the rubber cannot sing, so the
    // grit layer takes over instead.
    const slip = Math.max(state.slipF ?? 0, state.slipR ?? 0);
    const slipAmt = clamp((slip - 0.045) / 0.18, 0, 1);
    const spin = state.wheelspin ? 0.85 : 0;
    const brake = state.handbrake && speed > 2 ? 0.75 : 0;
    const breakaway = Math.max(slipAmt, spin, brake);
    const gate = clamp((speed - 2.5) / 4, 0, 1);
    const squeal = breakaway * gate * (dirt ? 0.45 : soft ? 0.12 : 1) * this.squeal;
    const f = (560 + 1250 * fast + 260 * slipAmt) * this.pitch;
    L.sqA.frequency.setTargetAtTime(f, t, 0.03);
    L.sqB.frequency.setTargetAtTime(f * 1.49, t, 0.03);
    // A slow detune wander stops two steady tires from beating in perfect sync.
    L.sqA.detune.setTargetAtTime(Math.sin(this.time * 6.3) * 22, t, 0.03);
    L.sqB.detune.setTargetAtTime(Math.cos(this.time * 4.1) * 31, t, 0.03);
    L.sqFilter.frequency.setTargetAtTime(f * 1.35, t, 0.04);
    L.sqGain.gain.setTargetAtTime(0.14 * squeal, t, 0.04);
    L.grit.filter.frequency.setTargetAtTime(dirt ? 2000 : soft ? 1500 : 2600, t, 0.05);
    L.grit.g.gain.setTargetAtTime(
      rolling * (0.07 * squeal + (soft ? 0.03 * fast * loose : 0)), t, 0.04);

    // Surface transitions: a short squelch/chunk as the tread meets new ground.
    if (this.surfaceKind !== null && kind !== this.surfaceKind && speed > 3) {
      this.bump(soft ? 0.9 - 0.3 * (1 - loose) : 0.55);
    }
    this.surfaceKind = kind;

    // The chirp marks the instant of breakaway, not every frame of the slide.
    const nowSkidding = squeal > 0.28;
    if (nowSkidding && !this.skidding && speed > 4 && t - this.lastChirp > 0.3) {
      this.chirp(clamp(squeal, 0.4, 1.2));
      this.lastChirp = t;
    }
    this.skidding = nowSkidding;
  }

  // Brief rising-then-falling squeak as a tire loses grip.
  chirp(amp = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const top = 1850 * this.pitch;
    osc.frequency.setValueAtTime(top, t);
    osc.frequency.exponentialRampToValueAtTime(top * 0.42, t + 0.24);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = top * 0.8; bp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.16 * amp), t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(bp); bp.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.28);
  }

  // Low thud plus grit when the tread meets a different surface at speed.
  bump(amp = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.16 * amp), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.3); src.stop(t + 0.18);
  }

  stop() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (this.layers) {
      const L = this.layers;
      for (const l of [L.roar, L.tread, L.ground, L.grit]) l.src.stop(ctx.currentTime);
      L.sqA.stop(ctx.currentTime);
      L.sqB.stop(ctx.currentTime);
    }
    this.layers = null;
    this.ctx = null;
    this.master = null;
    this.skidding = false;
    this.surfaceKind = null;
    if (ctx.state !== 'closed') ctx.close();
  }
}
