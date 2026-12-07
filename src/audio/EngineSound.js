// Procedural engines, no audio assets. Each firing is a short exhaust burst
// layered over a continuous tone that tracks firing frequency, so revving
// changes pitch as well as pulse rate. Engine character comes from the car
// data: a 180-degree Fiat twin has a hard lilt, a boxer runs smoothly, the
// Syrena 100's two-stroke fires every rev with a high-pitched ring, and the
// Cappuccino's triple spools a turbo that dumps on lift-off.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class EngineSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.timer = null;
    this.layers = null;
    this.running = false;
    this.rpm = 0;
    this.target = 850;
    this.idle = 850;
    this.redline = 5200;
    this.nextTime = 0;
    this.pulse = 0;
    this.drive = false;
    this.load = 0;
    this.cylinders = 2;
    this.twoStroke = false;
    this.turbo = false;
    this.supercharged = false;
    this.pulsesPerRev = 1;
    this.lilt = 0;
    this.brightness = 0.6;
    this.clatter = 0.5;
    this.boost = 0;
    this.volume = 0.7;
    this.lastOverrun = -1;
    this.lastBlowoff = -1;
    this.shiftDip = 0;       // rpm the note drops during a gear-change torque cut
    this.limiterHold = 0;    // seconds of ignition cut left at the rev stop
    this.limiterDip = 0;
    this.limiterCooldown = 0;
    this.cold = false;       // carbureted fast idle on start
    this.warmIdle = 850;
    this.starter = 0;        // seconds of starter motor left
    this.prime = 0;          // fuel-pump prime before cranking (injected cars)
    this.crankTime = 0.38;
    this.manualCrank = false; // Y is being held, engine still off
    this.crankNodes = null;
    this.crankNeed = 0.85;   // seconds a held starter must turn before it catches
    // --- cold-start model ---------------------------------------------------
    this.carbureted = true;  // injected cars prime instead of needing a choke
    this.diesel = false;     // compression ignition: knock, glow plugs, no choke
    this.glow = 0;           // glow-plug indicator while a cold diesel starts
    this.temp = 0;           // 0 = stone cold, 1 = fully warm (survives a restart)
    this.choke = 0;          // choke knob: 1 = fully out (rich), 0 = fully in
    this.chokeAuto = true;   // tapers the choke off as the engine warms
    this.crankThrottle = false; // throttle held while cranking clears a flood
    this.crankFuel = 0;      // fuel accumulated during a crank attempt
    this.floodLimit = 2.4;   // fuel units before the plugs wet (per engine)
    this.flooded = false;    // needs throttle held to clear
    this.crankRpm = 0;       // engine speed while the starter turns it (readout)
    this.crankPhase = 0;     // compression cycle phase during cranking
    this.nextCough = 0;      // time to the next partial fire during cranking
    this.coughIndex = 0;
    this.catchBoost = 0;     // speed gained as cylinders start to pick up
    this.caughtRpm = 0;      // rpm at the instant the engine catches
    this.catchT = 0;         // seconds since the catch (uneven idle ramp)
    this.catchDur = 1.4;
    this.catchStumble = 0;   // brief dip as a late cylinder picks up
    this.revving = false;
    this.wander = 0;         // small idle-speed hunt
    this.harmonics = null;   // optional per-car override
    // Hybrid layer: a silent-by-default motor whine, driven by the physics'
    // HybridDrive. Combustion can stop/restart without closing the audio graph.
    this.hybrid = false;
    this.electricOnly = false; // battery-electric: no combustion at all
    this.motorProfile = null;
    this.motorRpm = 0;
    this.motorLoad = 0;
    this.motorRegen = 0;
    // Per-car starter motor character (configure() replaces this). Safe
    // defaults mean cranking works even before a car profile is loaded.
    this.startProfile = { drive: 'direct', whine: 380, chatter: 34, sag: 0.11, rattle: 1 };
  }

  configure(variant) {
    this.idle = variant.idleRpm ?? 850;
    this.redline = variant.redline ?? 5200;
    this.cylinders = variant.cylinders ?? variant.sound?.cylinders ?? 2;
    this.twoStroke = !!(variant.twoStroke ?? variant.sound?.twoStroke);
    this.turbo = !!(variant.turbo ?? variant.sound?.turbo);
    const sound = variant.sound ?? {};
    this.diesel = !!(variant.diesel ?? sound.diesel);
    // A Kompressor is belt-driven: its whine tracks crank rpm from the first
    // turn, and there is no wastegate to dump on lift-off.
    this.supercharged = !!(variant.supercharged ?? sound.supercharged);
    // Turbo and EFI cars prime their pump and never flood; the older
    // carbureted roster still wants a choke when cold and can be flooded.
    // A diesel has neither a carb nor a spark: it lights on compression after
    // the glow plugs have warmed, and pumping the throttle cannot flood it.
    this.carbureted = !(this.diesel || this.turbo || variant.fuelInjected || sound.fuelInjected);
    this.floodLimit = this.twoStroke ? 1.8 : this.carbureted ? 2.4 : Infinity;
    this.lilt = sound.lilt ?? (this.cylinders === 2 ? 0.06 : 0);
    this.brightness = sound.brightness ?? 0.6;
    this.clatter = sound.clatter ?? 0.5;
    this.harmonics = sound.harmonics ?? null;
    this.hybrid = !!(variant.hybrid ?? sound.hybrid);
    this.electricOnly = variant.hybrid?.type === 'battery-electric';
    const mp = sound.motor ?? {};
    this.motorProfile = this.hybrid ? {
      baseHz: mp.baseHz ?? 60,
      hzPerRpm: mp.hzPerRpm ?? 0.32,
      harmonic: mp.harmonic ?? 2.01,
      volume: mp.volume ?? 0.06,
      regenPitch: mp.regenPitch ?? 1.35,
    } : null;
    // Starter character: direct-drive units (older/small cars) growl and
    // chatter, gear-reduction units (later cars) spin faster and whine higher.
    // The defaults keep bare variants sounding like the old direct-drive twin.
    const st = sound.starter ?? {};
    const drive = st.drive ?? 'direct';
    this.startProfile = {
      drive,
      whine: st.whine ?? (this.twoStroke ? 500 : 380),
      chatter: st.chatter ?? (this.twoStroke ? 46 : 34),
      // Sag: how far compression drags the flywheel down each stroke. Big
      // lumpy four-stroke twins labour hardest; two-strokes least.
      sag: st.sag ?? (this.lilt > 0.15 ? 0.18 : this.cylinders >= 4 ? 0.08 : 0.11),
      rattle: st.rattle ?? (drive === 'geared' ? 0.65 : 1),
    };
    // Four-stroke: cylinders/2 firings per crank rev. Two-stroke: one each.
    this.pulsesPerRev = this.cylinders * (this.twoStroke ? 1 : 0.5);
    if (!this.running) this.target = this.idle;
    else if (this.cold) this.warmIdle = this.idle * 1.45;
    if (this.ctx) this.updateWave(); // switching cars keeps the engine running
  }

  // Harmonic content of the continuous note. Each engine gets its own
  // fingerprint from its data; sound.harmonics can override it outright.
  harmonicProfile() {
    if (this.harmonics) return this.harmonics;
    let p;
    if (this.diesel) p = [1, 0.42, 0.24, 0.14, 0.08]; // hard, low compression knock
    else if (this.twoStroke) p = [1, 0.7, 0.45, 0.3, 0.16]; // sharp expansion-chamber ring
    else if (this.cylinders === 6) p = [1, 0.78, 0.52, 0.36, 0.24, 0.15, 0.09]; // even pushrod six
    else if (this.cylinders >= 4) p = [1, 0.6, 0.4, 0.26, 0.16, 0.1]; // even, busy four
    else if (this.cylinders === 3) p = [1, 0.5, 0.38, 0.24, 0.14]; // 1.5-order triple
    else p = this.lilt > 0.12
      ? [1, 0.62, 0.28, 0.14, 0.08]  // lumpy 180-degree twin
      : [1, 0.45, 0.3, 0.12, 0.06];  // smooth flat twin
    const shine = 0.6 + this.brightness * 0.8;
    return p.map((a, i) => i === 0 ? a : a * shine);
  }

  buildWave() {
    const p = this.harmonicProfile();
    const real = new Float32Array(p.length + 1);
    const imag = new Float32Array(p.length + 1);
    for (let i = 0; i < p.length; i++) imag[i + 1] = p[i];
    return this.ctx.createPeriodicWave(real, imag);
  }

  updateWave() {
    if (!this.ctx || !this.layers) return;
    this.layers.note.setPeriodicWave(this.buildWave());
  }

  // Choke out, pinion in: a fast idle that settles over a few seconds. Carb
  // engines need a longer, coughier crank; the injected turbo primes first.
  // Temperature survives a stop/start, so a restart after a stall is warm.
  coldStart() {
    const warm = this.temp > 0.5;
    this.cold = true;
    // A diesel has no choke and cannot flood: the glow plugs heat for a beat,
    // then the starter turns a higher-compression engine more slowly. The
    // fast idle is smaller than a choked carb's and settles the same way.
    if (this.diesel) {
      this.warmIdle = warm ? this.idle : this.idle * 1.22;
      this.chokeAuto = true;
      this.choke = 0;
      this.prime = 0;
      this.glow = warm ? 0.25 : 1;
      this.flooded = false;
      this.crankFuel = 0;
      this.crankTime = 0.45;
      this.starter = this.crankTime;
      this.revving = false;
      this.wander = 0;
      this.crankRpm = this.idle * 0.22;
      this.rpm = this.crankRpm;
      this.crankPhase = 0;
      this.nextCough = 0.14 + Math.random() * 0.12;
      this.coughIndex = 0;
      this.catchBoost = 0;
      this.caughtRpm = 0;
      this.catchT = 0;
      this.catchStumble = 0;
      this.target = this.warmIdle;
      return;
    }
    this.glow = 0;
    this.warmIdle = warm ? this.idle : this.idle * 1.45;
    this.chokeAuto = true;
    this.choke = warm || !this.carbureted ? 0 : 1;
    this.prime = this.carbureted ? 0 : this.turbo ? 0.42 : 0.32;
    this.crankTime = this.twoStroke ? 0.24
      : this.turbo ? 0.28
        : this.cylinders >= 4 ? 0.32
          : this.lilt > 0.15 ? 0.44 : 0.34; // lumpy twins turn slowest
    this.starter = this.crankTime;
    this.revving = false;
    this.wander = 0;
    // The starter only turns an engine over at a couple of hundred rpm — not
    // the near-zero speed the old model used. rpm rises from here on the catch.
    this.crankRpm = this.idle * 0.26;
    this.rpm = this.crankRpm;
    this.crankPhase = 0;
    this.crankFuel = this.flooded ? this.floodLimit : 0;
    this.nextCough = 0.12 + Math.random() * 0.12;
    this.coughIndex = 0;
    this.catchBoost = 0;
    this.caughtRpm = 0;
    this.catchT = 0;
    this.catchStumble = 0;
    this.target = this.warmIdle;
  }

  cranking() {
    return this.prime > 0 || this.starter > 0;
  }

  // Scenes feed the throttle into the engine every frame while Y is held.
  // Each fresh press is an accelerator-pump shot: pump it a few times and a
  // carb wets its plugs, while holding it wide draws the fuel back out.
  setCrankThrottle(on) {
    on = !!on;
    if (this.carbureted && on && !this.crankThrottle && this.manualCrank && !this.flooded) {
      this.crankFuel += 1.1;
    }
    this.crankThrottle = on;
  }

  // The scene owns the stopwatch; the engine decides if it is ready to light.
  canCatch(held) {
    return held >= this.crankNeed && !this.flooded;
  }

  // Tachometer readout: cranking speed while the key is held, firing speed
  // once the engine is running.
  crankReadout() {
    return this.manualCrank ? this.crankRpm : this.audibleRpm();
  }

  // How much exhaust smoke to draw: rich cold mixture, a sooty flood, a
  // smoky first few seconds after the catch, then very little when warm.
  smokeRichness() {
    if (this.diesel) {
      // A cold diesel chuffs black on the catch; under load it puffs soot.
      if (!this.running) return 0;
      const catchPuff = this.catchT < this.catchDur
        ? 0.35 * (1 - this.catchT / this.catchDur) : 0;
      return clamp(catchPuff + (this.drive ? this.load * 0.22 : 0), 0, 1);
    }
    if (this.flooded) return 1;
    if (this.manualCrank) return 0.6;
    if (!this.running) return 0;
    if (this.catchT < this.catchDur) return 0.25 + 0.75 * (1 - this.catchT / this.catchDur);
    return clamp(this.choke + (this.cold ? 0.15 : 0), 0, 1);
  }

  // Push the choke knob in by `amount` (0..1). Doing it while the engine is
  // still cold leans it out too early: it coughs and the fast idle drops.
  pushChoke(amount = 1) {
    if (this.diesel || !this.running) return false;
    const before = this.choke;
    this.choke = clamp(this.choke - amount, 0, 1);
    this.chokeAuto = false; // a manual move overrides the automatic taper
    if (this.choke >= before) return true;
    this.warmIdle = this.idle + this.idle * 0.45 * this.choke * (this.cold ? 1 : 0.3);
    if (this.cold && this.choke < 0.08) {
      this.cold = false;
      this.warmIdle = this.idle;
    }
    if (before - this.choke > 0.05 && this.ctx) this.cough(this.ctx.currentTime + 0.01, 0.35);
    return true;
  }

  // Key held: advance the starter. Runs every frame from the scenes, even
  // though the engine note itself is not running yet.
  tickCrank(dt) {
    // Fuel / flooding: each throttle pump adds a shot (setCrankThrottle),
    // cranking shut adds a little more, and holding it wide clears a flood.
    // Injection never floods.
    if (this.carbureted) {
      this.crankFuel = clamp(
        this.crankFuel + (this.crankThrottle ? -1.6 : 0.8) * dt, 0, this.floodLimit);
      if (this.crankFuel >= this.floodLimit) this.flooded = true;
      else if (this.crankFuel <= 0.3) this.flooded = false;
    }

    // The glow plugs cool once the engine catches (or the key is let go).
    if (this.diesel) this.glow = Math.max(0, this.glow - dt * 0.8);

    // Compression ripple: the flywheel slows against each stroke and kicks
    // between firings, so the whirr is never a flat note. The sag is per-car:
    // a big four-stroke twin labours hard, a two-stroke barely notices. A
    // flooded engine drags noticeably slower on top of that.
    const base = this.diesel ? this.idle * 0.22
      : this.twoStroke ? this.idle * 0.31 : this.idle * 0.26;
    this.crankPhase += dt * (this.crankRpm / 60) * this.pulsesPerRev * Math.PI * 2;
    const compression = Math.max(0, Math.sin(this.crankPhase));
    const sag = this.startProfile.sag;
    // Once cylinders start to fire they help the starter, so the whine
    // accelerates into the catch instead of sitting at one speed. The boost
    // bleeds away slowly, which lets successive partial fires stack up.
    this.catchBoost = Math.max(0, this.catchBoost - dt * 0.05);
    const target = base * (1 + this.catchBoost - sag * compression
      - (this.flooded ? 0.22 : 0));
    this.crankRpm += (target - this.crankRpm) * Math.min(1, dt * 12);
    this.rpm = this.crankRpm;

    // Partial fires while held; each one gives the flywheel a little kick.
    this.nextCough -= dt;
    if (this.nextCough <= 0) {
      const wanted = this.diesel ? 3 : this.flooded ? 1 : this.turbo ? 0
        : this.twoStroke ? 1 : this.lilt > 0.15 ? 3 : 2;
      if (this.coughIndex < wanted) {
        if (this.ctx) this.cough(this.ctx.currentTime + 0.005,
          this.flooded ? 0.32 : (this.diesel ? 0.32 : 0.45) + this.coughIndex * 0.12);
        this.crankRpm += this.flooded ? 8 : this.diesel ? 18 : 26;
        if (!this.flooded) this.catchBoost = Math.min(0.18, this.catchBoost + 0.05);
        this.coughIndex++;
      }
      this.nextCough = 0.16 + Math.random() * 0.16;
    }

    // Labour the whine against compression with an amplitude dip locked to
    // crankPhase — the "wah" follows the engine's actual compression strokes,
    // not a free-running LFO. Tooth chatter follows the same speed, and the
    // brush/rattle beds dip with it, so a flooded engine clicks slower too.
    const nodes = this.crankNodes;
    if (nodes && this.ctx) {
      const t = this.ctx.currentTime;
      const ratio = this.crankRpm / base;
      const st = this.startProfile;
      const wah = clamp(1 - sag * compression * 2.2, 0.2, 1);
      nodes.osc.frequency.setTargetAtTime(
        st.whine * ratio * (1 - 0.06 * compression), t, 0.02);
      nodes.og.gain.setTargetAtTime(0.09 * (0.85 + 0.3 * ratio) * wah, t, 0.02);
      nodes.bg.gain.setTargetAtTime((this.flooded ? 0.055 : 0.09) * wah, t, 0.05);
      nodes.rg.gain.setTargetAtTime(
        (this.flooded ? 0.12 : 0.25) * st.rattle * (0.4 + 0.6 * wah), t, 0.05);
      // Mechanical irregularity: the ratchet never lands quite evenly.
      nodes.ratchet.playbackRate.setTargetAtTime(
        st.chatter * ratio * (0.96 + Math.random() * 0.08) / 40, t, 0.03);
      // A low groan rises with each compression stroke, giving the load weight.
      nodes.groan.frequency.setTargetAtTime(72 * (0.8 + 0.35 * ratio), t, 0.03);
      nodes.groanGain.gain.setTargetAtTime(0.018 + 0.05 * compression, t, 0.03);
      // Commutator segment rate and the motor's upper harmonic track the spin.
      nodes.comm.frequency.setTargetAtTime(st.chatter * 1.6 * ratio, t, 0.03);
      nodes.upper.frequency.setTargetAtTime(st.whine * 2.01 * ratio, t, 0.03);
    }
  }

  // Electric fuel pump before an injected engine turns over: a low square hum
  // with a resonant edge, fading as the starter takes over.
  pumpPrime(t0, crank, dest) {
    const ctx = this.ctx;
    const pump = ctx.createOscillator();
    pump.type = 'square';
    pump.frequency.value = 78;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 2.2;
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.0001, t0);
    pg.gain.exponentialRampToValueAtTime(0.055, t0 + 0.05);
    pg.gain.setValueAtTime(0.055, crank - 0.04);
    pg.gain.exponentialRampToValueAtTime(0.001, crank);
    pump.connect(bp); bp.connect(pg); pg.connect(dest);
    pump.start(t0); pump.stop(crank + 0.01);
  }

  // Cold diesel glow plugs: a low electrical hum and a soft element hiss
  // before the starter turns the high-compression engine over.
  glowPlug(t0, dur, dest) {
    const ctx = this.ctx;
    const hum = ctx.createOscillator();
    hum.type = 'square';
    hum.frequency.value = 96;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.03);
    g.gain.setValueAtTime(0.035, t0 + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    hum.connect(lp); lp.connect(g); g.connect(dest);
    hum.start(t0); hum.stop(t0 + dur + 0.01);
    this.pop(t0 + dur + 0.01, 0.18); // relay dropping the plugs
  }

  // The solenoid is two sounds: the bright electrical tick as its contacts
  // close, then the heavy clunk of the plunger throwing the pinion into the
  // ring gear, with a small spring bounce as it seats.
  solenoid(t, amp = 1) {
    const ctx = this.ctx;
    t = Math.max(ctx.currentTime, t);

    const tick = ctx.createBufferSource();
    tick.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3200;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(Math.max(0.002, 0.16 * amp), t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    tick.connect(hp); hp.connect(tg); tg.connect(this.master);
    tick.start(t, this.noiseOffset(0.02)); tick.stop(t + 0.02);

    const clunk = ctx.createBufferSource();
    clunk.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.4;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.3 * amp), t + 0.003);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    clunk.connect(bp); bp.connect(cg); cg.connect(this.master);
    clunk.start(t, this.noiseOffset(0.07)); clunk.stop(t + 0.08);

    const knock = ctx.createOscillator();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(130, t);
    knock.frequency.exponentialRampToValueAtTime(65, t + 0.05);
    const kg = ctx.createGain();
    kg.gain.setValueAtTime(Math.max(0.002, 0.18 * amp), t);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    knock.connect(kg); kg.connect(this.master);
    knock.start(t); knock.stop(t + 0.08);

    this.pop(t + 0.012, 0.28 * amp); // pinion seating bounce
  }

  // Teeth skid and graze before the pinion meshes — the brief grind you hear
  // at key-on on an older starter.
  meshGrind(t, dur) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(2600, t);
    bp.frequency.exponentialRampToValueAtTime(900, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t, this.noiseOffset(dur)); src.stop(t + dur + 0.02);
  }

  playStarter() {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const crank = t0 + this.prime;
    const dur = this.crankTime;

    // Electric pump hum before an injected engine turns over; a cold diesel
    // draws current through its glow plugs instead.
    if (this.prime > 0) this.pumpPrime(t0, crank, this.master);
    else if (this.diesel) this.glowPlug(t0, 0.4, this.master);

    // Solenoid clack, teeth skidding into mesh, then the pinion seating.
    const click = t0 + Math.max(0.005, this.prime - 0.02);
    this.solenoid(click, 0.75);
    this.meshGrind(click + 0.006, Math.min(0.1, dur * 0.3));
    this.pop(crank + 0.04, 0.35);

    // Motor whine: a high electric buzz, not a low drone. Direct-drive units
    // growl in the hundreds of Hz, gear-reduction units whine far higher.
    // Pitch rises as the starter spins up; the ratchet supplies the rattle.
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const st = this.startProfile;
    const base = st.whine;
    osc.frequency.setValueAtTime(base, crank);
    // 1 -> 1.8 while cranking, then 2.6 as the firing engine back-drives the
    // pinion. The whine keeps climbing all the way through the catch.
    osc.frequency.linearRampToValueAtTime(base * 1.8, crank + dur * 0.7);
    osc.frequency.linearRampToValueAtTime(base * 2.6, crank + dur + 0.08);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(base * 2.2, crank);
    lp.frequency.linearRampToValueAtTime(base * 3.6, crank + dur + 0.08);
    lp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, crank);
    g.gain.exponentialRampToValueAtTime(0.09, crank + 0.03);
    for (let i = 0; i < 3; i++) {
      const t = crank + dur * (0.23 + i * 0.22);
      g.gain.linearRampToValueAtTime(0.05, t);
      g.gain.linearRampToValueAtTime(0.085, t + dur * 0.08);
    }
    g.gain.exponentialRampToValueAtTime(0.001, crank + dur + 0.1);
    osc.connect(lp); lp.connect(g); g.connect(this.master);
    osc.start(crank); osc.stop(crank + dur + 0.12);

    // Commutator buzz: the armature's segment rate chews the whine into the
    // rough electric rasp a real starter makes, rather than a clean tone.
    const comm = ctx.createOscillator();
    comm.type = 'sawtooth';
    comm.frequency.setValueAtTime(st.chatter * 1.6, crank);
    comm.frequency.linearRampToValueAtTime(st.chatter * 2.9, crank + dur * 0.7);
    comm.frequency.linearRampToValueAtTime(st.chatter * 4.2, crank + dur + 0.08);
    const commDepth = ctx.createGain();
    commDepth.gain.setValueAtTime(0.03, crank);
    commDepth.gain.linearRampToValueAtTime(0.012, crank + dur + 0.1);
    comm.connect(commDepth); commDepth.connect(g.gain);
    comm.start(crank); comm.stop(crank + dur + 0.12);

    // A faint upper harmonic gives the electric note its singing edge.
    const upper = ctx.createOscillator();
    upper.type = 'sine';
    upper.frequency.setValueAtTime(base * 2.01, crank);
    upper.frequency.linearRampToValueAtTime(base * 3.6, crank + dur * 0.7);
    upper.frequency.linearRampToValueAtTime(base * 4.8, crank + dur + 0.08);
    const ug = ctx.createGain();
    ug.gain.setValueAtTime(0.0001, crank);
    ug.gain.exponentialRampToValueAtTime(0.018, crank + 0.05);
    ug.gain.exponentialRampToValueAtTime(0.001, crank + dur + 0.1);
    upper.connect(ug); ug.connect(this.master);
    upper.start(crank); upper.stop(crank + dur + 0.12);

    // Pinion rattle, speeding up with the whine and dropping out with it.
    const rate = st.chatter;
    const ratchet = this.startRatchet(crank, rate, this.master, st.rattle);
    ratchet.src.playbackRate.setValueAtTime(rate / 40, crank);
    ratchet.src.playbackRate.linearRampToValueAtTime(rate * 1.8 / 40, crank + dur * 0.7);
    ratchet.src.playbackRate.linearRampToValueAtTime(rate * 2.6 / 40, crank + dur + 0.08);
    ratchet.g.gain.setValueAtTime(0.25 * st.rattle, crank + 0.03);
    ratchet.g.gain.linearRampToValueAtTime(0.17 * st.rattle, crank + dur);
    ratchet.g.gain.linearRampToValueAtTime(0.07 * st.rattle, crank + dur + 0.08);
    ratchet.g.gain.exponentialRampToValueAtTime(0.0001, crank + dur + 0.1);
    ratchet.src.stop(crank + dur + 0.12);

    // Brush noise around the motor whine.
    const brushes = ctx.createBufferSource();
    brushes.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass'; hp.frequency.value = 1500; hp.Q.value = 0.6;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, crank);
    bg.gain.linearRampToValueAtTime(0.09, crank + 0.04);
    bg.gain.linearRampToValueAtTime(0.025, crank + dur * 0.9);
    bg.gain.linearRampToValueAtTime(0.0001, crank + dur + 0.1);
    brushes.connect(hp); hp.connect(bg); bg.connect(this.master);
    brushes.start(crank, this.noiseOffset(dur)); brushes.stop(crank + dur + 0.12);

    // Carbureted engines cough a few times before they catch; injected ones
    // light up cleanly.
    const coughs = this.turbo ? 0 : this.twoStroke ? 1 : this.cylinders >= 4 ? 2 : this.lilt > 0.15 ? 3 : 2;
    for (let i = 0; i < coughs; i++) {
      this.cough(crank + dur * (0.38 + i * 0.19) + Math.random() * 0.02, 0.55 + i * 0.18);
    }
  }

  // Gear-tooth chatter: one buffer of noise per strike, looped and sped up
  // with the starter. The tick is what makes cranking sound mechanical
  // instead of like a flat buzzer. Returns the nodes so callers can ride or
  // drop the rate as the engine catches.
  startRatchet(t, rate, dest, scale = 1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.toothBuf;
    src.loop = true;
    src.playbackRate.value = rate / 40;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22 * scale, t + 0.03);
    src.connect(bp); bp.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.012);
    return { src, g };
  }

  // Low, soft 'whumpf' of a partial fire during cranking.
  cough(t, amp, dest = this.master) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = this.diesel ? 340 : 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.24 * amp), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(lp); lp.connect(g); g.connect(dest);
    src.start(t, this.noiseOffset(0.09)); src.stop(t + 0.11);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120 + Math.random() * 40, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.08);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.13 * amp, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(og); og.connect(dest);
    osc.start(t); osc.stop(t + 0.12);

    if (this.diesel) {
      // No spark: a dry metal clack on top of the compression thump.
      const clack = ctx.createBufferSource();
      clack.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(Math.max(0.002, 0.13 * amp), t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      clack.connect(bp); bp.connect(cg); cg.connect(dest);
      clack.start(t, this.noiseOffset(0.04)); clack.stop(t + 0.05);
    } else {
      // The spark that lit it: a tiny bright crack sitting on the soft thump.
      const spark = ctx.createBufferSource();
      spark.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 2600;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(Math.max(0.002, 0.1 * amp), t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      spark.connect(hp); hp.connect(sg); sg.connect(dest);
      spark.start(t, this.noiseOffset(0.03)); spark.stop(t + 0.03);
    }
  }

  // The satisfying moment the engine catches: a fat low thump as the first
  // cylinders fire and a swept exhaust whoosh, with a couple of sharp cracks.
  // This is the payoff for holding the starter, so it reads as its own event.
  ignition(t, strength = 1) {
    const ctx = this.ctx;
    t = Math.max(ctx.currentTime, t);

    // Exhaust whoosh: noise swept down through a bandpass as the pipe lights.
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime((this.diesel ? 620 : 900) + Math.random() * 300, t);
    bp.frequency.exponentialRampToValueAtTime(this.diesel ? 120 : 180, t + 0.22);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.34 * strength, t + 0.012);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(bp); bp.connect(ng); ng.connect(this.master);
    src.start(t, this.noiseOffset(0.05)); src.stop(t + 0.3);

    // Low body thump: the flywheel grabbing on the first combustion pulses.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((this.diesel ? 110 : 150) + Math.random() * 30, t);
    osc.frequency.exponentialRampToValueAtTime(this.diesel ? 32 : 42, t + 0.16);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.01);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(og); og.connect(this.master);
    osc.start(t); osc.stop(t + 0.22);

    // Flywheel lurch: a resonant low-mid graze as the first cylinders grab.
    const lurch = ctx.createBufferSource();
    lurch.buffer = this.noiseBuf;
    const lb = ctx.createBiquadFilter();
    lb.type = 'bandpass'; lb.Q.value = 1.2;
    lb.frequency.setValueAtTime(340, t);
    lb.frequency.exponentialRampToValueAtTime(110, t + 0.14);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.0001, t);
    lg.gain.exponentialRampToValueAtTime(0.22 * strength, t + 0.008);
    lg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    lurch.connect(lb); lb.connect(lg); lg.connect(this.master);
    lurch.start(t, this.noiseOffset(0.17)); lurch.stop(t + 0.18);

    if (this.diesel) {
      // The catch is a run of dry compression knocks, not spark crackle, and
      // there is no rich chuff from a choke coming off.
      for (let i = 0; i < 4; i++) {
        this.cough(t + 0.004 + i * (0.026 + Math.random() * 0.014), 0.4 * strength);
      }
    } else {
      // Spark crackle: several tiny sharp cracks leading the whoosh.
      for (let i = 0; i < 3; i++) {
        this.pop(t + 0.003 + i * (0.012 + Math.random() * 0.01), 0.35 * strength);
      }
      this.pop(t + 0.01, 0.9 * strength);
      this.pop(t + 0.09 + Math.random() * 0.05, 0.5 * strength);

      // A rich cold mixture chuffs once as the choke comes off the catch.
      if (this.choke > 0.3) {
        this.cough(t + 0.28 + Math.random() * 0.12, 0.55 * strength);
        this.pop(t + 0.3, 0.3 * strength);
      }
    }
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
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // Reused for exhaust bursts, overrun pops, blow-off and intake hiss.
    const len = Math.floor(ctx.sampleRate * 0.2);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // One pinion-tooth strike, looped fast enough to read as "tra-ta-ta".
    // A real tooth strike is not filtered noise: it has inharmonic metal
    // partials riding on a very short impact transient. Those partials are
    // what make the chatter read as steel on steel instead of a tick.
    const toothLen = Math.floor(ctx.sampleRate / 40); // 40 strikes/s at rate 1
    this.toothBuf = ctx.createBuffer(1, toothLen, ctx.sampleRate);
    const td = this.toothBuf.getChannelData(0);
    const sr = ctx.sampleRate;
    for (let i = 0; i < toothLen; i++) {
      const tt = i / sr;
      const impact = (Math.random() * 2 - 1) * Math.exp(-tt * 2400);
      const metal = Math.sin(2 * Math.PI * 2100 * tt) * 0.5
        + Math.sin(2 * Math.PI * 3370 * tt) * 0.3
        + Math.sin(2 * Math.PI * 5310 * tt) * 0.18;
      td[i] = clamp((impact * 0.55 + metal * 0.45) * Math.exp(-tt * 950), -1, 1);
    }

    // Continuous layers: a per-engine harmonic wave + sine sub give the note
    // body, and a band of noise gives intake / valve clatter between firings.
    const note = ctx.createOscillator();
    note.setPeriodicWave(this.buildWave());
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.Q.value = 0.8;
    const toneGain = ctx.createGain();
    toneGain.gain.value = 0;
    note.connect(toneFilter); toneFilter.connect(toneGain); toneGain.connect(this.master);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    const subGain = ctx.createGain();
    subGain.gain.value = 0;
    sub.connect(subGain); subGain.connect(this.master);

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuf;
    air.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.Q.value = 0.6;
    const airGain = ctx.createGain();
    airGain.gain.value = 0;
    air.connect(airFilter); airFilter.connect(airGain); airGain.connect(this.master);

    // Spool layer exists for every car but stays silent unless configure()
    // flags a turbo — so switching cars with the engine running just works.
    const spool = ctx.createOscillator();
    spool.type = 'sawtooth';
    const spoolFilter = ctx.createBiquadFilter();
    spoolFilter.type = 'bandpass';
    spoolFilter.Q.value = 3;
    spoolFilter.frequency.value = 1100;
    const spoolGain = ctx.createGain();
    spoolGain.gain.value = 0;
    spool.connect(spoolFilter); spoolFilter.connect(spoolGain); spoolGain.connect(this.master);

    // Motor whine for hybrids: a saw through a bandpass plus a sine harmonic.
    // Created for every car but silent until setMotor() is called with a
    // configured motor profile, so switching cars keeps one graph alive.
    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = 'bandpass';
    motorFilter.Q.value = 1.2;
    motorFilter.frequency.value = 900;
    const motorGain = ctx.createGain();
    motorGain.gain.value = 0;
    const motor2 = ctx.createOscillator();
    motor2.type = 'sine';
    const motor2Gain = ctx.createGain();
    motor2Gain.gain.value = 0;
    motor.connect(motorFilter); motorFilter.connect(motorGain); motorGain.connect(this.master);
    motor2.connect(motor2Gain); motor2Gain.connect(this.master);

    note.start(); sub.start(); air.start(); spool.start();
    motor.start(); motor2.start();
    this.layers = { note, toneFilter, toneGain, sub, subGain, air, airFilter, airGain,
      spool, spoolGain, motor, motorFilter, motorGain, motor2, motor2Gain };
  }

  // How long Y must be held before this engine catches.
  crankDuration() {
    return this.diesel ? 1.05 : this.twoStroke ? 0.55 : this.turbo ? 0.75
      : this.lilt > 0.15 ? 1.1 : 0.85;
  }

  // Y held down: the starter spins, but the engine stays off until enough crank.
  beginCrank() {
    if (this.electricOnly) return false; // no starter on a battery-electric car
    if (this.running || this.manualCrank) return false;
    this.initAudio();
    this.coldStart();
    this.crankNeed = this.crankDuration() * (this.temp > 0.5 ? 0.6 : 1);
    this.manualCrank = true;
    this.crankThrottle = false;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Key-on detail: the solenoid throws the pinion, teeth graze before they
    // mesh, and an injected car's pump is already humming underneath.
    this.solenoid(t, 0.8);
    this.meshGrind(t + 0.006, 0.08);
    if (this.diesel) this.glowPlug(t, 0.38, this.master);
    else if (!this.carbureted) this.pumpPrime(t, t + 0.4, this.master);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.exponentialRampToValueAtTime(1, t + 0.04);
    bus.connect(this.master);

    const st = this.startProfile;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = st.whine;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass'; lp.frequency.value = st.whine * 2.2; lp.Q.value = 0.7;
    const og = ctx.createGain(); og.gain.value = 0.09;
    // A small free wobble gives the electric note some life; the dominant
    // compression "wah" is phase-locked to the engine in tickCrank().
    const lfo = ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 4.5;
    const lg = ctx.createGain(); lg.gain.value = 0.012;
    lfo.connect(lg); lg.connect(og.gain);
    osc.connect(lp); lp.connect(og); og.connect(bus);

    // Commutator segment buzz (a high rate chewed into the whine's gain) and
    // a faint upper harmonic give the electric motor its singing, raspy edge.
    const comm = ctx.createOscillator();
    comm.type = 'sawtooth';
    comm.frequency.value = st.chatter * 1.6;
    const commDepth = ctx.createGain(); commDepth.gain.value = 0.022;
    comm.connect(commDepth); commDepth.connect(og.gain);
    const upper = ctx.createOscillator();
    upper.type = 'sine';
    upper.frequency.value = st.whine * 2.01;
    const upperGain = ctx.createGain(); upperGain.gain.value = 0.016;
    upper.connect(upperGain); upperGain.connect(bus);

    // The engine block groans under each compression stroke.
    const groan = ctx.createOscillator();
    groan.type = 'triangle';
    groan.frequency.value = 72;
    const groanFilter = ctx.createBiquadFilter();
    groanFilter.type = 'lowpass'; groanFilter.frequency.value = 180;
    const groanGain = ctx.createGain(); groanGain.gain.value = 0.02;
    groan.connect(groanFilter); groanFilter.connect(groanGain); groanGain.connect(bus);

    const brushes = ctx.createBufferSource();
    brushes.buffer = this.noiseBuf; brushes.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.6;
    const bg = ctx.createGain(); bg.gain.value = 0.09;
    brushes.connect(bp); bp.connect(bg); bg.connect(bus);

    const ratchet = this.startRatchet(t, st.chatter, bus, st.rattle);
    osc.start(t); lfo.start(t); comm.start(t); upper.start(t);
    groan.start(t); brushes.start(t, Math.random() * 0.1);
    // Keep the gain nodes: tickCrank() labours the whine with compression and
    // bumps it on each partial fire instead of playing a flat drone.
    this.crankNodes = { bus, osc, lfo, comm, upper, groan, groanGain, brushes, og, bg,
      ratchet: ratchet.src, rg: ratchet.g };
    // Coughs are scheduled from tickCrank() so they can react to flooding.
    return true;
  }

  // Y released: fire up if it was held long enough, otherwise go quiet again.
  // On a successful catch the pinion freewheels for a beat before dropping out.
  endCrank(catchIt) {
    if (!this.manualCrank) return 'idle';
    this.manualCrank = false;
    this.crankThrottle = false;
    const nodes = this.crankNodes;
    this.crankNodes = null;
    if (nodes && this.ctx) {
      const t = this.ctx.currentTime;
      const gain = nodes.bus.gain;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(Math.max(0.001, gain.value), t);
      if (catchIt) {
        // Starter keeps spinning after the engine lights, then clicks out.
        const f = Math.max(30, nodes.osc.frequency.value);
        nodes.osc.frequency.cancelScheduledValues(t);
        nodes.osc.frequency.setValueAtTime(f, t);
        // The running engine back-drives the pinion: keep climbing to 2.6×
        // base and let it click out at the top of the rise.
        nodes.osc.frequency.exponentialRampToValueAtTime(
          Math.max(f * 1.12, this.startProfile.whine * 2.6), t + 0.22);
        nodes.comm.frequency.exponentialRampToValueAtTime(
          this.startProfile.chatter * 4.2, t + 0.18);
        nodes.upper.frequency.exponentialRampToValueAtTime(
          this.startProfile.whine * 4.8, t + 0.18);
        nodes.lfo.frequency.setValueAtTime(9, t);
        // The pinion races as it frees, chatter thinning out before it drops.
        if (nodes.ratchet) {
          const r = Math.max(0.5, nodes.ratchet.playbackRate.value);
          nodes.ratchet.playbackRate.cancelScheduledValues(t);
          nodes.ratchet.playbackRate.setValueAtTime(r, t);
          nodes.ratchet.playbackRate.linearRampToValueAtTime(r * 2.6, t + 0.22);
          nodes.rg.gain.setTargetAtTime(0.1 * this.startProfile.rattle, t, 0.08);
        }
        gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        for (const n of [nodes.osc, nodes.lfo, nodes.comm, nodes.upper,
          nodes.groan, nodes.brushes, nodes.ratchet]) {
          if (n) n.stop(t + 0.3);
        }
        this.solenoid(t + 0.26, 0.65); // pinion spring releases after the catch
      } else {
        // Released too early: the motor winds down instead of stopping dead.
        const f = Math.max(30, nodes.osc.frequency.value);
        nodes.osc.frequency.cancelScheduledValues(t);
        nodes.osc.frequency.setValueAtTime(f, t);
        nodes.osc.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.45), t + 0.18);
        gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        for (const n of [nodes.osc, nodes.lfo, nodes.comm, nodes.upper,
          nodes.groan, nodes.brushes, nodes.ratchet]) {
          if (n) n.stop(t + 0.22);
        }
        this.solenoid(t + 0.2, 0.35);
      }
    }
    if (catchIt) {
      this.start(true, this.crankRpm);
      return 'caught';
    }
    return this.flooded ? 'flooded' : 'short';
  }

  start(skipStarter = false, caughtRpm = null) {
    if (this.running) return;
    this.initAudio();
    if (this.electricOnly) {
      // "Start" means powering up the inverter, not lighting an engine.
      this.running = true;
      this.drive = true;
      this.setMotor(900, 0.1, 0);
      return;
    }
    const ctx = this.ctx;
    this.coldStart();
    if (skipStarter) {
      // The manual crank already made the noise; just light up and catch.
      this.starter = 0;
      this.prime = 0;
      // Begin at the speed the starter left the flywheel at, not at idle —
      // the note stumbles up from there over the next second or so.
      this.caughtRpm = caughtRpm ?? this.crankRpm;
      this.rpm = this.caughtRpm;
      this.catchT = 0;
      this.catchStumble = 0;
      this.ignition(ctx.currentTime + 0.01, 1);
    } else this.playStarter();
    this.nextTime = ctx.currentTime + 0.06;
    this.pulse = 0;
    this.boost = 0;
    this.lastOverrun = -1;
    this.lastBlowoff = -1;
    this.shiftDip = 0;
    this.limiterHold = 0;
    this.limiterDip = 0;
    this.limiterCooldown = 0;
    this.running = true;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stop() {
    this.endCrank(false); // silence a starter still being held
    // A hybrid may have shut the combustion side off while the motor layer is
    // still alive, so teardown must not depend on `running`.
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.running = false;
    this.drive = false;
    this.layers = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== 'closed') ctx.close();
  }

  // --- hybrid powertrain ---------------------------------------------------

  // Electric motor whine: pitch follows motor shaft speed, level follows
  // drive/regen load. Regen lifts the note a little as MG2 becomes a generator.
  setMotor(rpm, load = 0, regen = 0) {
    this.motorRpm = rpm;
    this.motorLoad = clamp(load, 0, 1);
    this.motorRegen = clamp(regen, 0, 1);
    if (!this.ctx || !this.layers || !this.motorProfile) return;
    const p = this.motorProfile, L = this.layers, t = this.ctx.currentTime;
    const f = clamp(p.baseHz + Math.abs(rpm) * p.hzPerRpm, 40, 5000);
    const pitch = f * (regen > 0.01 ? p.regenPitch : 1);
    L.motor.frequency.setTargetAtTime(pitch, t, 0.03);
    L.motorFilter.frequency.setTargetAtTime(clamp(pitch * 2.4, 300, 9000), t, 0.04);
    L.motorGain.gain.setTargetAtTime(
      p.volume * clamp(0.12 + this.motorLoad + this.motorRegen, 0, 1.2), t, 0.05);
    L.motor2.frequency.setTargetAtTime(pitch * p.harmonic, t, 0.03);
    L.motor2Gain.gain.setTargetAtTime(
      p.volume * 0.35 * clamp(this.motorLoad + this.motorRegen, 0, 1), t, 0.05);
  }

  // Engine auto start/stop keeps the Web Audio graph (and its motor layer)
  // alive: it does not call stop(), which closes the context on scene exit.
  setEngineRunning(on, rpm = this.idle) {
    if (on) {
      if (this.running) return;
      this.initAudio();
      // An automatic restart is a clean, warm catch — no choke, no starter.
      this.cold = false;
      this.choke = 0;
      this.warmIdle = this.idle;
      this.temp = Math.max(this.temp, 0.8);
      this.catchT = this.catchDur;
      this.caughtRpm = 0;
      this.rpm = Math.max(this.idle * 0.6, rpm);
      this.nextTime = this.ctx.currentTime + 0.02;
      this.pulse = 0;
      this.boost = 0;
      this.lastOverrun = -1;
      this.lastBlowoff = -1;
      this.shiftDip = 0;
      this.running = true;
      this.drive = true;
      this.timer = setInterval(() => this.schedule(), 25);
      return;
    }
    if (!this.running) return;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.running = false;
    this.drive = false;
    this.rpm = 0;
    if (this.ctx && this.layers) {
      const t = this.ctx.currentTime;
      for (const key of ['toneGain', 'subGain', 'airGain', 'spoolGain']) {
        this.layers[key].gain.setTargetAtTime(0.0001, t, 0.05);
      }
    }
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setRev(on) {
    if (this.electricOnly) {
      // Garage preview: revving spins the motor faster, no exhaust note.
      this.setMotor(on ? 4200 : 900, on ? 0.7 : 0.1, 0);
      return;
    }
    this.revving = !!on;
    // Floor it in the garage and you can bounce off the stop, just like outside.
    this.target = on ? this.redline * 0.995 : this.warmIdle;
  }

  // Drive mode: rpm and load are pushed from the physics each frame.
  setDriveRpm(rpm, load) {
    this.drive = true;
    // A cold engine still fast-idles when the car is stationary.
    this.rpm = this.cold && rpm < this.warmIdle ? this.warmIdle : rpm;
    load = clamp(load, 0, 1);
    const prev = this.load;
    this.load = load;
    // Lifting under load: compressor surge and a short overrun crackle.
    if (prev > 0.3 && load < 0.12 && rpm > 1600) {
      if (this.turbo) this.blowOff();
      this.overrunBurst();
    }
  }

  // Called on a completed gear change; the torque cut dips the note and pops.
  shift() {
    if (!this.running) return;
    if (this.drive) this.shiftDip = Math.max(120, Math.min(500, this.rpm * 0.1));
    if (this.ctx) {
      if (this.turbo && this.load > 0.2) this.blowOff();
      if (this.load > 0.2 && this.rpm > 2000) this.overrunBurst(0.6);
    }
  }

  grind() {
    if (!this.running) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(hp); hp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 0.32);
    // A couple of resonant metal squeals over the noise.
    for (const freq of [1400, 2100]) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.035, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(og); og.connect(this.master);
      osc.start(t); osc.stop(t + 0.24);
    }
  }

  update(dt) {
    if (this.electricOnly) return; // motor layers are driven by setMotor()
    // Holding the key: the starter drives this, not the firing scheduler.
    if (this.manualCrank) {
      this.tickCrank(dt);
      return;
    }
    if (!this.running) {
      // Engine off: it cools, and any in-flight starter/prime runs out.
      if (this.prime > 0) this.prime = Math.max(0, this.prime - dt);
      if (this.starter > 0) this.starter = Math.max(0, this.starter - dt);
      this.temp = Math.max(0, this.temp - dt / 180);
      return;
    }
    // Choke slowly closes: fast idle settles to normal over a few seconds.
    if (this.cold) {
      const rise = this.diesel ? 0.25 : 0.45;
      this.warmIdle = Math.max(this.idle, this.warmIdle - (this.idle * rise / 8) * dt);
      if (this.warmIdle === this.idle) this.cold = false;
    }
    // The automatic choke mirrors the falling fast idle unless the driver has
    // pushed it in by hand. A diesel has no choke; its glow indicator fades.
    if (this.chokeAuto) this.choke = this.diesel || !this.cold ? 0
      : clamp((this.warmIdle - this.idle) / (this.idle * 0.45), 0, 1);
    if (this.glow > 0) this.glow = Math.max(0, this.glow - dt * (this.running ? 1.2 : 0.5));
    if (this.prime > 0) this.prime = Math.max(0, this.prime - dt);
    // Cranking ends with a catch; the firing bursts take over from there.
    if (this.starter > 0) {
      this.starter = Math.max(0, this.starter - dt);
      if (this.starter === 0 && this.ctx) {
        this.ignition(this.ctx.currentTime, 0.85);
        // Even a button start stumbles up from cranking speed on the catch.
        this.caughtRpm = this.idle * 0.26;
        this.catchT = 0;
      }
    }
    // Temperature rises with use and cools slowly when running lightly.
    this.temp = clamp(this.temp + (this.drive ? 0.7 + 0.5 * this.load : 0.5) * dt / 40, 0, 1);
    if (this.catchT < this.catchDur) this.catchT += dt;
    if (!this.drive && !this.revving) this.target = this.warmIdle;
    const goal = this.target + (!this.revving && this.target < this.idle * 1.6 ? this.wander : 0);
    // The catch is not a step to idle: cylinders pick up one by one, the note
    // stumbles, then eases up over a second or so. Drive mode uses the cold
    // fast-idle as the destination; the physics rpm takes over afterwards.
    const catching = this.catchT < this.catchDur && this.caughtRpm > 0 && this.prime <= 0;
    if (catching) {
      const p = clamp(this.catchT / this.catchDur, 0, 1);
      const eased = 1 - Math.pow(1 - p, 2.2);
      if (Math.random() < 1.5 * dt) this.catchStumble = 60 + Math.random() * 90;
      this.catchStumble = Math.max(0, this.catchStumble - 220 * dt);
      const dest = this.drive ? (this.cold ? this.warmIdle : this.idle) : goal;
      const catchGoal = this.caughtRpm + (dest - this.caughtRpm) * eased - this.catchStumble;
      this.rpm += (catchGoal - this.rpm) * Math.min(1, dt * 10);
    } else if (!this.drive && this.prime <= 0) {
      const rate = goal > this.rpm ? (this.starter > 0 ? 1400 : 2600) : 1700;
      const d = goal - this.rpm;
      const step = rate * dt;
      this.rpm += Math.abs(d) < step ? d : Math.sign(d) * step;
    }
    // A carbureted twin hunts slightly at idle; it never sits perfectly still.
    this.wander = clamp(this.wander + (Math.random() - 0.5) * 90 * dt, -35, 35);
    // A turbo spools with exhaust load and dumps on lift-off; a supercharger
    // spins with the crank, so its whine is there from idle and tracks revs.
    const want = this.drive && this.supercharged
      ? clamp(0.2 + 0.8 * (this.rpm / this.redline), 0, 1)
      : this.drive && this.turbo ? clamp((this.load - 0.15) / 0.85, 0, 1) : 0;
    const rate = want > this.boost
      ? (this.supercharged ? 4 : 1.8)
      : (this.supercharged ? 6 : 5);
    this.boost += clamp(want - this.boost, -rate * dt, rate * dt);

    // A gear-change dip fades as the clutch takes up; limiter state is timed.
    if (this.shiftDip > 0) this.shiftDip = Math.max(0, this.shiftDip - 1800 * dt);
    if (this.limiterHold > 0) this.limiterHold = Math.max(0, this.limiterHold - dt);
    if (this.limiterCooldown > 0) this.limiterCooldown = Math.max(0, this.limiterCooldown - dt);
    if (this.limiterTrigger()) this.bounceLimiter();
  }

  // Sound-side rpm: the flywheel keeps spinning through a torque cut, but the
  // combustion note drops out for a moment.
  audibleRpm() {
    const dip = this.shiftDip + (this.limiterHold > 0 ? this.limiterDip : 0);
    // Cranking and the first second after the catch run below idle — the note
    // has to be allowed to climb from the starter's speed.
    const floor = this.cranking() ? 20
      : this.catchT < this.catchDur ? 120 : this.idle * 0.8;
    return Math.max(floor, this.rpm - dip);
  }

  limiterTrigger() {
    if (!this.running || this.limiterCooldown > 0) return false;
    if (this.rpm < this.redline * 0.985) return false;
    return this.drive ? this.load > 0.3 : this.target >= this.redline * 0.985;
  }

  bounceLimiter() {
    this.limiterHold = 0.06 + Math.random() * 0.045;
    this.limiterCooldown = 0.24 + Math.random() * 0.12;
    this.limiterDip = 90 + Math.random() * 80;
    if (this.ctx) this.pop(this.ctx.currentTime + 0.005, this.diesel ? 0.22 : 0.55);
  }

  // Each burst reads from a different slice of the noise buffer, so identical
  // pulses don't replay the exact same grain of noise.
  noiseOffset(decay, duration = this.noiseBuf.duration) {
    return Math.random() * Math.max(0, duration - decay - 0.03);
  }

  syncTone() {
    if (!this.running || !this.layers) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const rpm = this.audibleRpm();
    const f = Math.max(6, rpm / 60 * this.pulsesPerRev);
    const load = this.drive
      ? this.load
      : clamp((rpm - this.idle) / (this.redline - this.idle), 0, 1);
    const L = this.layers;
    const ignition = this.cranking() ? 0.05 : 1; // no combustion while starting

    L.note.frequency.setTargetAtTime(f, t, 0.02);
    L.sub.frequency.setTargetAtTime(Math.max(20, f * 0.5), t, 0.02);
    L.toneFilter.frequency.setTargetAtTime(
      clamp((150 + f * (2.2 + 1.5 * this.brightness) + load * (700 + 900 * this.brightness))
        * (this.diesel ? 0.55 : 1), 180, 6500), t, 0.03);
    // Diesel: little pitched note, more low-end throb and mechanical knock.
    L.toneGain.gain.setTargetAtTime((0.09 + 0.1 * load) * (this.diesel ? 0.4 : 1) * ignition, t, 0.04);
    L.subGain.gain.setTargetAtTime((0.1 + 0.08 * load) * (this.diesel ? 1.35 : 1) * ignition, t, 0.04);
    L.airFilter.frequency.setTargetAtTime(
      clamp(500 + f * 4 + load * 1800, 600, this.diesel ? 3200 : 7000), t, 0.04);
    L.airGain.gain.setTargetAtTime(
      (0.012 + 0.03 * load) * this.clatter * (this.diesel ? 2.2 : 1) * ignition, t, 0.05);
    L.spool.frequency.setTargetAtTime(this.supercharged ? 1150 + this.rpm * 0.42 : 700 + this.rpm * 0.28, t, 0.05);
    L.spoolGain.gain.setTargetAtTime((this.supercharged ? 0.055 : 0.075) * this.boost, t, 0.05);
  }

  schedule() {
    if (!this.running || this.electricOnly) return;
    const ctx = this.ctx;
    const ahead = ctx.currentTime + 0.12;
    // A backgrounded tab can leave nextTime far behind; don't dump a burst.
    if (this.nextTime < ctx.currentTime - 0.25) this.nextTime = ctx.currentTime + 0.02;
    this.syncTone();
    while (this.nextTime < ahead) {
      // The limiter and starting sequence both cut ignition: gaps in the train.
      // On the catch a cylinder now and then fails to light, so the engine
      // stumbles into its idle instead of snapping to a perfect rhythm.
      const miss = this.catchT < 0.7 && Math.random() < 0.22;
      if (this.limiterHold <= 0 && !this.cranking() && !miss) this.fire(this.nextTime);
      else if (miss && !this.cranking() && Math.random() < 0.55) {
        // A cylinder that fails to light is heard as a hollow sputter, not
        // just a gap in the rhythm — that stumbling is the start's character.
        this.cough(this.nextTime, 0.4);
      }
      const interval = 60 / Math.max(240, this.audibleRpm()) / this.pulsesPerRev;
      // Alternating long/short gaps give the Fiat twin its lumpy idle.
      const lilt = this.lilt > 0 && this.cylinders === 2
        ? (this.pulse % 2 === 0 ? 1 + this.lilt : 1 - this.lilt)
        : 1;
      const jitter = !this.drive && this.rpm < this.idle * 1.6 ? 0.11 : 0.06;
      const catchJitter = this.catchT < this.catchDur ? 0.28 : 0;
      const spread = jitter + catchJitter;
      this.nextTime += interval * lilt * (1 - spread + Math.random() * spread * 2);
      this.pulse++;
    }
    // Coasting at revs: occasional crackle from unburnt mixture in the exhaust.
    if (!this.diesel && this.drive && this.load < 0.08 && this.rpm > 2300 && Math.random() < 0.05) {
      this.pop(ctx.currentTime + Math.random() * 0.03, 0.5);
    }
  }

  fire(t) {
    const ctx = this.ctx;
    const rpm = this.audibleRpm();
    const load = this.drive
      ? this.load
      : clamp((rpm - this.idle) / (this.redline - this.idle), 0, 1);
    const f = Math.max(6, rpm / 60 * this.pulsesPerRev);
    const alt = this.pulse % 2 === 0;
    let amp = this.lilt > 0.15 && this.cylinders === 2 ? (alt ? 1 : 0.68) : 0.85;
    if (this.cylinders === 2 && load < 0.12 && Math.random() < 0.06 + this.lilt * 0.2) amp *= 0.2;
    amp *= (0.4 + 0.45 * load) * (0.94 + Math.random() * 0.12);
    const decay = this.diesel ? 0.035 + 0.025 * (1 - load)
      : 0.055 + 0.06 * (1 - load);

    // Exhaust burst: brightness follows firing rate and load. A fresh slice of
    // noise per pulse (plus a tiny HF tick) stops bursts sounding stamped out.
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = clamp(
      (90 + f * (1.6 + this.brightness) + load * 320)
      * (this.diesel ? 0.6 : 1) * (0.92 + Math.random() * 0.16),
      this.diesel ? 80 : 100, 2800);
    bp.Q.value = this.diesel ? 1.4 : 0.8 + this.brightness * 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.001, amp), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    src.connect(bp); bp.connect(g); g.connect(this.master);

    const tick = ctx.createBiquadFilter();
    tick.type = 'highpass';
    tick.frequency.value = (this.diesel ? 1500 : 2200) + Math.random() * 900;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(Math.max(0.001, amp * 0.22), t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.014);
    src.connect(tick); tick.connect(tg); tg.connect(this.master);

    src.start(t, this.noiseOffset(decay));
    src.stop(t + decay + 0.02);

    // Body of the note, tracked to firing frequency instead of a fixed 42 Hz.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const bodyF = clamp(f * (this.diesel ? 0.7 : 0.9), 28, 420);
    osc.frequency.setValueAtTime(bodyF, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, bodyF * 0.62), t + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(Math.max(0.001, amp * 0.45), t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(og); og.connect(this.master);
    osc.start(t); osc.stop(t + 0.13);

    // Two-stroke ring: the Syrena's S-15 has a sharper, higher overtone.
    if (this.twoStroke) {
      const ring = ctx.createOscillator();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(clamp(f * 2.4, 200, 1800), t);
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(Math.max(0.001, amp * 0.18), t);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      ring.connect(rg); rg.connect(this.master);
      ring.start(t); ring.stop(t + 0.15);
    }
  }

  // Short bright crackle used on overrun and gear changes.
  pop(t, amp) {
    const ctx = this.ctx;
    t = Math.max(ctx.currentTime, t); // scheduled events must not be in the past
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700 + Math.random() * 1400;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.22 * amp), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t, this.noiseOffset(0.08)); src.stop(t + 0.08);
  }

  overrunBurst(strength = 1) {
    if (!this.running) return;
    const t0 = this.ctx.currentTime + 0.02;
    if (t0 - this.lastOverrun < 0.25) return;
    this.lastOverrun = t0;
    const count = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      this.pop(t0 + i * (0.035 + Math.random() * 0.05), strength * (1 - i / (count + 1)));
    }
  }

  blowOff() {
    if (!this.running) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (t - this.lastBlowoff < 0.2) return;
    this.lastBlowoff = t;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(2600, t);
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 0.34);
    this.boost = 0;
  }
}
