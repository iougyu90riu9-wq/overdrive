// Procedural contact audio for collisions with AI traffic: one shared graph,
// not one per car. A quiet scrape bed follows the tangential speed of a
// side-swipe, while each real impact fires a short layered transient — a body
// thud, a sheet-metal crunch, a couple of inharmonic rings and (on a hard hit)
// glass tinkles and a horn blast. Every transient node is one-shot and stops
// itself, so a long scrape costs nothing beyond the single looped noise source.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class CrashSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.scrape = null;
    this.volume = 0.6;
    this.enabled = true;
    this.level = 0;
    this.cut = 0;
    this.lastHit = -1;
    this.lastAmp = 0;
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
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.14;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 0.5);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // The grind of metal sliding along metal. Its gain follows the tangential
    // speed reported by the collision pass, so it fades out with the scrape.
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 1.5;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(0, Math.random() * 0.2);
    this.scrape = { src, filter, gain };
  }

  // One graded event. `amp` is 0..1: a bumper kiss gets a tick, a real hit gets
  // the full crunch. `horn` adds the startled driver's blip on the hardest hits.
  hit(amp = 1, opts = {}) {
    if (!this.enabled) return;
    amp = clamp(amp, 0, 1);
    if (!this.ctx) this.initAudio();
    const ctx = this.ctx, t = ctx.currentTime;
    // Contact chatter during one long scraping pass must not machine-gun.
    const gap = amp > 0.45 ? 0.18 : 0.07;
    if (t - this.lastHit < gap && amp <= this.lastAmp) return;
    this.lastHit = t; this.lastAmp = amp;

    // Low body blow.
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(92 + amp * 28, t);
    body.frequency.exponentialRampToValueAtTime(46, t + 0.19);
    const bodyG = ctx.createGain();
    bodyG.gain.setValueAtTime(0.0001, t);
    bodyG.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.24 * amp), t + 0.008);
    bodyG.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    body.connect(bodyG); bodyG.connect(this.master);
    body.start(t); body.stop(t + 0.24);

    // Crunched sheet metal: a short noise burst through a sweeping bandpass.
    const crush = ctx.createBufferSource();
    crush.buffer = this.noiseBuf;
    const cf = ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.setValueAtTime(900 + amp * 700, t);
    cf.frequency.exponentialRampToValueAtTime(420, t + 0.16);
    cf.Q.value = 0.8;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.2 * amp), t + 0.006);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.16 + amp * 0.14);
    crush.connect(cf); cf.connect(cg); cg.connect(this.master);
    crush.start(t, Math.random() * 0.2); crush.stop(t + 0.34);

    if (amp > 0.28) {
      // Two inharmonic rings give the crunch a panel's pitch without turning
      // it into a clean musical note.
      for (let i = 0; i < 2; i++) {
        const ring = ctx.createOscillator();
        ring.type = 'triangle';
        ring.frequency.value = (i ? 521 : 337) * (0.94 + Math.random() * 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.03 * amp), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1 + i * 0.04);
        ring.connect(g); g.connect(this.master);
        ring.start(t); ring.stop(t + 0.16);
      }
    }
    if (amp > 0.5) {
      // A handful of glass pings, each a slightly different pitch and decay.
      for (let i = 0; i < 3; i++) {
        const ping = ctx.createOscillator();
        ping.type = 'sine';
        ping.frequency.value = 1900 + i * 520 + (Math.random() - 0.5) * 180;
        const g = ctx.createGain();
        const at = t + 0.012 + i * 0.018;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.014 * amp), at + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.07 + i * 0.02);
        ping.connect(g); g.connect(this.master);
        ping.start(t); ping.stop(at + 0.12);
      }
    }
    if (opts.horn) {
      // Two-tone horn, short and slightly late: the driver reacts after the hit.
      const at = t + 0.04;
      for (const f of [340, 408]) {
        const horn = ctx.createOscillator();
        horn.type = 'sawtooth';
        horn.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.045 * amp), at + 0.012);
        g.gain.setValueAtTime(Math.max(0.002, 0.045 * amp), at + 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.19);
        horn.connect(g); g.connect(this.master);
        horn.start(t); horn.stop(at + 0.2);
      }
    }
  }

  // Called once per frame with the total tangential speed of current contacts
  // (m/s). The bed eases in and out so a glancing scrape doesn't click.
  update(dt, tangential = 0) {
    if (!this.enabled || !this.ctx) return;
    const target = clamp(tangential / 9, 0, 1) * 0.09;
    this.level += (target - this.level) * (1 - Math.exp(-12 * clamp(dt, 0, 0.1)));
    const t = this.ctx.currentTime;
    if (Math.abs(this.scrape.gain.gain.value - this.level) > 0.0015) {
      this.scrape.gain.gain.setTargetAtTime(this.level, t, 0.04);
    }
    const cut = 1100 + clamp(tangential, 0, 20) * 150;
    if (Math.abs(cut - this.cut) > 30) {
      this.scrape.filter.frequency.setTargetAtTime(cut, t, 0.05);
      this.cut = cut;
    }
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  setEnabled(on) { this.enabled = !!on; }

  stop() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (this.scrape) this.scrape.src.stop();
    this.ctx = null; this.master = null; this.noiseBuf = null; this.scrape = null;
    this.level = 0; this.cut = 0; this.lastHit = -1; this.lastAmp = 0;
    if (ctx.state !== 'closed') ctx.close();
  }
}
