# Starter / cranking sound research

Research into how a real starter motor sounds, done to guide the synthesized
start sequence in `src/audio/EngineSound.js`. Focus is the electric starter —
every car in the roster (Fiat 126/500, Syrena, Trabant, Polonez, Mini,
Cappuccino) uses one.

## 1. What a starter actually is (and why it sounds the way it does)

An electric starter is a **series-wound / permanent-magnet DC motor** that is
only powered for a few seconds. Turning the key energizes a **solenoid**, which
does two things at once:

1. pushes the **pinion** out of its housing to mesh with the **ring gear** on
   the engine's flywheel, and
2. closes the high-current contacts that spin the motor.

Once the engine lights, the key is released, a spring pulls the pinion back out,
and an **overrunning sprag clutch** lets the pinion freewheel if it stays
engaged a moment too long (otherwise the running engine would back-drive the
motor to destruction). On pre-1960s cars a **Bendix drive** did the same job with
a helical shaft; it could disengage on a false fire.

The motor is designed for *intermittent* duty — typically under 30 s of cranking
before it overheats. That is why a start is heard as a short, strained burst
rather than a continuous note. *(Wikipedia, "Starter (engine)")*

Two families matter sonically:

- **Direct-drive** (most older / small cars): motor and pinion on one shaft.
  Lower-pitched, harder, more chattery.
- **Gear-reduction** (Chrysler from 1962, most Japanese cars from the 70s–80s,
  modern cars): a 3.75:1 (often planetary) gear train between motor and pinion.
  Higher-pitched whine; Chrysler's unit was nicknamed the *"Highland Park
  Hummingbird"* for its distinctive sound. Modern planetary units whine even
  higher. *(Wikipedia; companion audio samples on the same page.)*

Other starter types exist — pneumatic (trucks, turbines), hydraulic (ships,
lifeboats), spring/wind-up (backup marine, old mowers), inertia/flywheel
(large radial aircraft), and small "pony" engines used to crank jets — but none
apply to this roster, so they are out of scope here.

## 2. Acoustic anatomy of one start, in order

| Phase | What you hear | Physical cause |
|---|---|---|
| 0. Key turn | Sharp **clack/click** | Solenoid plunger pulling in, contacts closing |
| 1. Engagement | Short metallic **rattle/chatter** as the pinion slams into the ring gear | Gear teeth coming into mesh, Bendix ratchet |
| 2. Spin-up | **Electric whine** rising in pitch over ~0.1–0.3 s | Armature/commutator, brush hiss; reduction-gear whine on top |
| 3. Cranking | Uneven **"rrr-rrr-rrr" / "wah-wah"** — speed and volume pulse | Each compression stroke loads the flywheel, then releases it |
| 4. Partial fires | Muffled **coughs/whumpfs**, out of time with the whine | Cylinders firing sporadically before the engine can sustain itself |
| 5. Catch | Fat low **thump**, swept **exhaust whoosh**, sharp cracks | First combustion pulses grab the flywheel; rpm jumps from cranking speed |
| 6. Disengage | Whine races upward, chatter thins, then a **click** as the pinion drops out | Overrunning clutch/solenoid release |
| 7. Settle | Fast, slightly rough idle that smooths as it warms (carb cars + choke) | Rich mixture, high idle stops |
| (injected only) | Preliminary low **pump hum** before any cranking | Electric fuel pump priming |

The key finding from the literature: **cranking is impulsive, not a flat tone.**
SAE 880080 (*Starting Motor Cranking Sound — Correlation of Objective Noise
Measurements to Subjective Jury Ratings*, Hartman/Holbrook/Politano, 1988)
states the cranking sound is "characteristically impulsive" and that torque
varies as the pistons pass through their compression strokes — every time a
piston starts a compression stroke a sudden load is applied, so the flywheel
slows and the whole drive train sags, then springs back between strokes. That
pulse is what separates a convincing crank from a buzzer.

Useful frequency anchors from sound-design practice (SoundCy guides, aimed at
game/film sound rather than measurement):

- Solenoid click / ignition crackle: broadband transient, a few ms
- Starter whine: roughly **2–4 kHz** for a geared modern starter; a direct-drive
  older unit sits much lower, in the hundreds of Hz
- Brush/commutator hiss: band around 1.5 kHz
- Cranking body / mechanical growl: **80–200 Hz**, with general crank energy in
  the **50–500 Hz** band
- Fuel-pump prime: **50–100 Hz**, quiet
- Tooth/gear rattle: a fast metallic tick-train; the *rate*, not the pitch, is
  what reads as "cranking"

Cranking speed at the engine is only a few hundred rpm (commonly ~150–300 rpm;
the game uses `idle * 0.26`, about 200–260 rpm). The compression-pulse rate is
`(crankRpm / 60) × firingsPerRev`: a four-cylinder four-stroke at 250 rpm gives
~8.3 pulses/s, a two-cylinder four-stroke ~4.2/s, a two-stroke double that of an
equivalent four-stroke. Real starts last ~1–2 s; the spin-up alone is only a
fraction of that.

## 3. Per-engine character, applied to this roster

- **180° Fiat twins / Nuova 500 (four-stroke, 2 cylinders):** only one power
  pulse per two revolutions, big compression events, slowest and most uneven
  crank — the "lump" should be audible while cranking too.
- **Syrena 100, Trabant 601 (two-stroke twins):** fire every revolution, so a
  faster, finer pulse train and a sharper expansion-chamber ring; less valve
  clatter and easier/faster starting.
- **FSO Polonez, Mini Cooper (four-cylinder four-stroke):** more frequent,
  smaller compression pulses — a smoother, busier crank.
- **Suzuki Cappuccino (turbo triple, injected):** fuel-pump prime first, clean
  catch, no choke/flooding. Later gear-reduction starter → higher whine.
- **Later/urban cars (Polonez, Mini, Cappuccino)** plausibly use geared
  starters; the older Fiats/Syrena/Trabant are direct-drive. This is the main
  dimension the current model does not differentiate.

## 4. What the current code already does (and does well)

`src/audio/EngineSound.js` already models nearly the whole timeline:

| Real event | Current implementation |
|---|---|
| Solenoid clack | `pop()` before and at crank (`playStarter`), on release (`endCrank`) |
| Pinion rattle | `startRatchet()` — looped one-tooth noise buffer, rate follows crank rpm |
| Motor whine | sawtooth + bandpass, pitch ramps up as it spins (`playStarter`, `beginCrank`) |
| Brush hiss | bandpassed noise layer (`bg`) |
| Compression sag | `tickCrank()` — `crankPhase` from `crankRpm × pulsesPerRev`, ±11% speed and gain labour |
| Partial fires | `cough()` scheduled from `tickCrank`, count per engine type |
| Catch | `ignition()` — swept whoosh, low body thump, sharp pops |
| Pinion freewheel | `endCrank()` — whine/chatter race up then fade, release pop |
| Fuel-pump prime | square osc + bandpass before crank (`prime` on the Cappuccino) |
| Cold behaviour | choke, flooding/clearing, fast-idle taper, temperature surviving restart |

So the research mostly **validates** the existing design; it is not a from-scratch
job. The gains are in refinement and per-car differentiation.

## 5. Gaps / concrete improvements suggested by the research

1. **Differentiate starter type per car.** Add an optional per-variant starter
   profile (e.g. `sound.starterWhine`, `sound.starterDrive = 'direct' | 'geared'`).
   Direct-drive Fiats/Syrena/Trabant: lower base whine (~300–450 Hz), louder
   chatter. Geared Polonez/Mini/Cappuccino: higher whine (~700–1500 Hz with
   harmonics), quieter tooth rattle, more of a "hum".
2. **Amplitude-modulate the whine at the compression rate.** Today compression
   mainly bends pitch and a gain LFO (`4.5 Hz`) runs freely; real cranking has a
   strong *"wah"* locked to the compression phase. Multiply the motor-layer gain
   by `(1 - k × compression)` in `tickCrank()` so the note pulses in time with
   the load, not just in pitch.
3. **Lock the modulation to the actual engine, not a free LFO.** Drive the LFO
   or gain envelope from `crankPhase` so the pulse rate changes with crank speed
   and cylinder count (a two-stroke's rate is double a comparable four-stroke's).
4. **Longer held-crank reality.** Real cranking lasts 1–2 s; the one-shot
   `crankTime` is 0.24–0.44 s (fine as a button-start burst), while the Y-hold
   path asks for 0.55–1.1 s. Reasonable, but the higher-compression twins should
   sag harder and slow more visibly as the key is held.
5. **Optional weak-battery state** (future): low, laboured crank and rapid
   solenoid clicking are the classic failure sounds. The flooded-state sag is
   already a good approximation of a struggling crank; a battery variable could
   reuse that path.
6. **Tooth-strike rate note.** Individual ring-gear teeth at ~250 rpm pass at
   hundreds of Hz, i.e. a buzz, not a "tra-ta-ta". The current ratchet is best
   read as the Bendix/clutch ratchet rather than literal teeth — keep it, but
   describe it that way so it isn't tuned as a literal tooth counter.

Nothing here requires audio assets: all of it fits the existing Web Audio
procedural approach and the `sound` block in `src/data/cars.js`.

## 6. Implemented sound-design detail (the "ear-candy" pass)

The synthesis now builds each phase from several small, distinct events rather
than one continuous texture:

- **Key-on:** `solenoid()` layers a bright contact tick (>3.2 kHz), a resonant
  plunger clunk (~420 Hz) with a low knock, and a seating bounce; `meshGrind()`
  sweeps a band of teeth-skid noise down as the pinion engages. Turbo cars also
  get the low pump hum under it.
- **Motor:** a sawtooth whine plus a faint upper harmonic (2.01×), amplitude
  modulated at the commutator segment rate to turn it from a pure tone into an
  electric rasp. A low triangle "block groan" rises with each compression
  stroke, and the commutator/upper partials track crank speed.
- **Teeth:** the looped tooth buffer is an impact transient *plus inharmonic
  partials at 2.1 / 3.37 / 5.31 kHz*, so the rattle reads as steel, not a click.
  Its rate gets small random jitter each frame so strikes never land evenly.
- **Compression:** gain, pitch, brush bed and rattle all dip with `crankPhase`;
  the phase-locked "wah" replaces the free LFO.
- **Partial fires:** `cough()` now has a spark crack on top of its soft thump.
  During the catch, a missed cylinder plays a hollow sputter instead of silence.
- **Acceleration:** the whine rises as cylinders pick up — each partial fire
  adds a persistent speed boost (`catchBoost`) instead of being pulled back to
  base speed. At the catch the running engine back-drives the pinion and the
  note keeps climbing before the click-out. The button-start path follows an
  explicit 1 → 1.8 → 2.6× climb (commutator buzz, upper harmonic, tooth rate and
  filter track it) and keeps the motor audible through that race rather than
  cutting it at the end of the crank.
- **Catch:** `ignition()` adds a resonant flywheel lurch, a cluster of spark
  cracks and — on a rich cold mixture — a delayed chuff/backfire.
- **Release:** the pinion spring clacks out after the catch; an *early* release
  (engine never lit) still winds the motor down with a falling whine.

`test/audio-graph.mjs` exercises all of these through a mock AudioContext.

## 7. Sources

- Wikipedia — *Starter (engine)*: construction, solenoid, pinion/ring gear,
  sprag clutch, Bendix, gear reduction and the "Highland Park Hummingbird",
  intermittent duty, plus sample audio of gear-reduction and Folo-Thru starters.
  https://en.wikipedia.org/wiki/Starter_(engine)
- Hartman, Holbrook & Politano (1988), *Starting Motor Cranking Sound —
  Correlation of Objective Noise Measurements to Subjective Jury Ratings*,
  SAE Technical Paper 880080: cranking sound is impulsive; torque varies with
  compression strokes. https://doi.org/10.4271/880080
- SoundCy — *Understanding the Distinct Sound of a Car Starter*: healthy start
  is a brief, consistent 1–2 s whirr; grinding, rapid clicking and whining are
  the failure colours. https://soundcy.com/article/what-does-a-starter-sound
- SoundCy — *Mastering the Art of Engine Start Sounds*: practical layering
  (crank + ignition + exhaust), fuel-pump hum 50–100 Hz, whine 2–4 kHz, growl
  80–200 Hz, uneven firing. https://soundcy.com/article/how-to-make-it-sound-like-an-engine-starts
- Honda R&D Technical Review — *Approaches to Reducing Cranking Noise*
  (PDF): cranking noise lasts longer and is a discomfort driver; counter-measures
  target start excitation frequencies.
  https://global.honda/en/technical-review/PDF/015-1/015-1_151e.pdf
- Boom Library — *The Car Engine Sound Primer* (Mike Caviezel): game-audio
  practice for layering engine start, gear whine and ignition detail.
  https://boomlibrary.com/blog/the-car-engine-sound-primer-mike-caviezel
