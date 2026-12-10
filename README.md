# Overdrive

A semi-sim racing game with a generous roster of characterful machines —
tiny heroes and oddballs next to the fast stuff. Momentum, weight and nerve
over brute power: slip-angle tires, load transfer, rear-engined lift-off
oversteer. The Fiat 126 "Maluch" family is the first unlocked entry in the
garage; the roster grows with every milestone.

## Run it

```
python -m http.server 8123
```

then open http://localhost:8123 (any static server works; ES modules need http,
not `file://`). Phaser 3 is vendored in `vendor/`, so no internet is required.

### Selectable worlds

The starting menu has a **WORLD** choice under the save cards:

- **POLISH COUNTRYSIDE** — the original open world (2.9 × 2.25 km).
- **EUROPE** — a second, drivable map of the whole continent at **100 × 60 km**,
  with detailed Natural Earth country outlines, 876 cities as simple marks,
  and the real E-road network (51,000 road segments from 1:10m data). No
  synthetic in-town roads. A service plaza near Paris keeps all six desks
  working. Press `1` / `2` on the menu to switch, or click a world button;
  the choice is remembered for the next session.
  The atlas has `0`–`5` region zooms (all Europe, west, central, east,
  Scandinavia, Mediterranean) plus free zoom/pan on both worlds: mouse wheel,
  dragging, `+` / `-`, `R`.

Map art is still procedural — no image assets. The Europe data is generated:
`node docs/europe-data-gen.mjs` builds country outlines and cities into
`src/data/europeGeo.js`, `node docs/europe-roads-gen.mjs` builds the real
E-road / major-highway network into `src/data/europeRoads.js`. Natural Earth
data is public domain. The game never fetches anything at runtime.
Validate it headlessly with `node test/europe.mjs` (`npm run europe`). See
`docs/europe.md` for the projection and data layout.

## Current state — Milestone 2: Drive + M3 roster

- Semi-sim physics in real units (`src/physics/CarPhysics.js`): slip-angle
  tires with friction circles, longitudinal load transfer, traction-limited
  drive. Lift-off oversteer emerges from the RR weight bias, not a script.
  Drive torque is routed through either axle (`drive: 'fwd'` for both Syrenas)
  or split between both (`drive: 'awd'` for the Land Cruiser), with brakes
  limited by the grip each axle has left; per-model wheelbase, wheel radius,
  track, CG height, reverse ratio, drag area; no electronic speed-limiter.
  The F40 is the same model with a 43/57
  mid-engine balance and a five-speed gearbox — no special-case handling code.
  Steering is a critically damped response (`test/steering.mjs`): angle and rate
  both ease in, self-centre without overshoot, and settle the same way at any
  frame rate — no linear rate-limiter kink when a key changes state.
- **Four-wheel drive** (`src/physics/CarPhysics.js`, `test/awd.mjs`): the J40's
  part-time 4x4 uses a 50/50 locked-centre split that passes torque to the axle
  with grip left over, plus a driver-selectable two-speed transfer case
  (`G`: high 1:1 / low 1.959). Low range multiplies drive force and engine rpm;
  on grass the AWD car pulls away where an otherwise identical RWD one spins.
  Wheelspin marks come from all four driven wheels, the handbrake still marks
  the rear pair, and the tall body gets a raised CG for heavier load transfer.
- **Tracked vehicles** (`src/physics/TrackedPhysics.js`, `src/audio/TrackSound.js`,
  `docs/tracked-vehicles.md`): a second drivetrain model for continuous tracks,
  selected by `physics.type: 'tracked'`. Steering is authentic clutch-and-brake:
  the steering lever declutches the inside track and hands its torque to the
  outside one, then a progressive brake drags the inside track down — gentle
  input arcs the vehicle round, full lock pivots it inside its own gauge and
  scrubs off speed. Grousers resist sideways slide instead of tire slip angles,
  wide tracks keep grip on soft ground; no road/cross-country speed-limit
  governor is applied. The C2P Polish artillery tractor is the first tracked machine;
  `npm run tracked` validates it headlessly.
- **Half-tracks** (`src/physics/HalfTrackPhysics.js`, `docs/half-tracks.md`):
  a third drivetrain model combining a steered front axle (slip-angle tires,
  front-axle friction circle) with driven rear tracks. Hard steering
  progressively declutches and brakes the inside belt for a tighter turn, and
  a driver-selectable off-road reducer (`G`) multiplies drive force. Both tire
  and track audio beds play for a half-track. The C4P artillery tractor is the
  first entry; `npm run halftrack` validates it headlessly.
- **Hybrid powertrain foundation** (`src/data/hybrid.js`, `src/physics/HybridDrive.js`,
   `docs/hybrid-powertrain.md`): a data-driven power-split controller with EV
   launch, eCVT engine rpm, auto start/stop, blended regen and battery SoC.
   Electric motor whine and engine shut-off/restart are part of the synthesized
   audio. Opt-in via a `hybrid` spec, so every existing car is unchanged; the
   Toyota Prius XW10 is the first hybrid and the GM EV1 the first pure
   battery-electric car (no engine, no starter — motor and regen only, with
   traction control limiting its flat-torque launch).
- Manual gearboxes (`E`/`Q`) with **documented ratios per model**, not generic
  placeholders — see Gearing below. Early Fiat/Syrena/Trabant/Mini/Beetle boxes
  have no synchromesh on 1st: shift into it above ~7 km/h (in either direction)
  and you get a crunch and a grind noise. Reverse is unsynchronized on those
  cars too, so selecting it while still rolling — or leaving R for 1st — also
  crunches. Fully synchronized gearboxes shift cleanly. Reverse is selected
  with the brake pedal at a near-stop (a `noReverse` car ignores it). There is no shared reverse speed cap:
  like any gear with no upshift, reverse runs to the redline, so its top speed
  follows each model's reverse ratio, final drive and tyre size (~14 km/h for
  the C2P tractor, ~22–37 km/h for the vintage cars, faster for tall-geared
  modern ones).
- **Three-wheel cars & no reverse** (`src/physics/wheelLayout.js`,
   `docs/wheel-layouts.md`): `physics.wheelLayout` picks contact patches —
   `four` (default), `delta` (two front + single driven rear) or `tadpole`
   (single front + two rear). Canonical FL/FR/RL/RR slots keep per-corner
   tires, performance parts, skid marks and HUD arrays working unchanged; a
   single-wheel axle carries no left/right load transfer and no diff/LSD pair,
   and its centred patch adds no wheel-induced yaw. `physics.noReverse`
   (works on wheeled, tracked and half-tracked cars) blocks reverse on any
   drivetrain: the selector stops at first, the brake pedal stays a brake and
   can't push the car backwards at rest, brake-at-rest reverse selection is
   suppressed, and a `NO REVERSE GEAR` notice shows instead of silent input.
   `npm run mechanics` validates both mechanics on synthetic trikes and proves
   every stock car is unchanged.
- Solid scenery collisions: houses, trees and poles deflect the car with a
  damped bounce; glancing hits slide along the obstacle, corner hits add yaw,
  and impacts give a thud and small camera shake.
- Overdrive Test Ring (`src/data/track.js`): ~420 m closed circuit, Catmull-Rom
  centerline, 9 m asphalt, grass runoff (low grip + drag), 8 checkpoints,
  checkered start/finish, lap / last / best timing with invalid-lap handling.
- Skid marks (half-res render texture), tire smoke, speed-sensitive camera
  with look-ahead and zoom — twice as close (3.0×) while the car is still,
  blending back to the normal zoom by ~14 km/h — minimap with next-checkpoint
  marker, HUD (speed, gear, rpm bar, surface warning, toggleable FPS counter).
- Procedural tire audio (`src/audio/TireSound.js`, no assets): tread impacts
  tied to wheel rotation and a speed-linked roar, low clumps on grass and mud,
  and a gritty, inharmonic squeal that rises with slip angle, wheelspin and
  the handbrake. Tires chirp at breakaway and thump when the surface changes;
  narrow tires on the small cars sing higher than the wide ones.
- Living countryside: crop rows and hay bales in the fields, hedgerows with
  gates, tree copses and an orchard with fruiting, layered canopies (wild
  trees get a shaded underside and conifers a needle-star crown), overhead
  lines with top-down crossarms, paired conductors and the odd transformer
  cabinet down the road verges,
  layered lake shore with reeds, animated swells, drifting glints and rain
  rings, village roofs with chimneys and
  drifting smoke, circling birds and a turning windmill. The road network is
  more than a grid: a sweeping two-lane highway with diamond interchanges and
  ramps crosses the south of the map, three rutted dirt tracks cut through the
  fields (lower grip, more drag), five wavy off-angle shortcuts link grid
  corners, and a tree-lined roundabout replaces a square crossroads at the
  village edge. Roads have gravel shoulders, wheel ruts, dust and faint center
  dashes; the highway gets an asphalt centerline, dirt tracks get deep ruts
  and no markings, and the ring gets kerbs, asphalt flecks and a checkered
  start line. Markings stop at every junction, angled ones included, whose
  surfaces get their own grain; crop rows and overhead wires are clipped
  around the new roads too. Grain is keyed to world position so chunk borders
  never show a seam, and overlapping textures never paint over each other.
  Poles and houses keep a grassy verge instead of standing on the tarmac.
  Detail is batched into viewport-culled chunks, and road surfaces are culled
  to the camera, so it stays cheap at speed.
- **Day/night cycle** (`src/data/dayNight.js`, `test/day-night.mjs`): the world
  clock runs a full 24 hours in eight real minutes and grades the scene through
  dawn, noon, dusk and a deep-blue night. A screen-fixed ambient veil is tinted
  between warm dawn/dusk keys and midnight blue, and headlights (two projected
  beams plus a pool at the nose, a red pool at the tail, and warm lamps on every
  visible traffic car) fade in as the light goes. `L` cycles AUTO → ON → OFF;
  the HUD clock shows the hour and phase; the hour carries between drives
  through the registry. Headlights now are **occluded by solid things**
  (`src/data/lightShadows.js`, `docs/headlight-shadows.md`, `npm run shadows`):
  each beam is ray-cast against buildings, trees, poles, traffic and parked
  planes, and its texture is cropped at the first hit, so a trunk or a wall
  actually blocks the light instead of being lit straight through. The nose
  pool shrinks to the shortest clear distance around it. Console:
  `game.scene.getScene('Drive').setHour(21)` or `setDayCycle(false)`.
- **Rain and hail** (`src/data/weather.js`, `src/audio/WeatherSound.js`,
  `docs/weather.md`, `test/weather.mjs`): `K` (or the pause menu) cycles CLEAR → RAIN → HAIL →
  CLEAR, and the mode carries between drives like the clock. Intensity eases
  in over a couple of seconds; a grey-blue veil and pooled streaks or stones
  fall in screen space, so they read the same at the 3× idle zoom and at speed.
  Cloud cover cancels the warm dusk/dawn grade while it rains, so a rainy
  sunset reads as flat overcast instead of orange; a clear sky still glows.
  Wet tarmac loses up to 36% of its grip (30% in rain) and gains standing-water drag, loose
  ground less; the same resolved surface feeds all three drivetrains, the tire
  audio and the `WET` HUD flag. AI traffic eases off in bad weather, hail
  rattles the camera on a seeded cadence, and one procedural bed supplies the
  rain hiss, hail band, low rumble and impact ticks. Console:
  `game.scene.getScene('Drive').setWeather('rain')`, `setWeather('hail')`,
  `setWeather('clear')` or `cycleWeather()`.
- **Water effects** (`src/data/water.js`, `test/water.mjs`): the lake and the
  harbour basin animate with shore swells, wind glints and rain-impact rings.
  A moving car or the walker leaves expanding wake rings; speed and depth add
  spray from the wheels, and a fast entry throws a larger splash. The deep
  harbour sprays harder than the shallow lake, and a car crossing the carrier's
  deck stays dry because the effect follows the resolved surface, not the water
  polygon underneath. `npm run water` validates the body queries and the
  wake/spray cadence.
- **Elevation zone** (`src/data/elevation.js`, `src/physics/VerticalDynamics.js`,
  `test/elevation.mjs`): a self-contained 300 × 300 m block on the north grid
  (x 900–1200, y −300–0) holds smooth 3–5.5 m hills, an elevated road that
  climbs over them, a bridge that crosses it, and a jump ramp with a steep lip.
  The rest of the world — ring, traffic loops, village, lake and fields — stays
  flat, so traffic and all existing systems are untouched. Slope adds a gravity
  component to acceleration and reduces grip with `cos(slope)`; leaving a ramp
  lip carries the surface grade into a ballistic launch, with air time, a
  landing impact that shakes the camera and damages roof cargo, and a shadow
  that separates from the car as it flies. The car sprite lifts on screen and
  each deck is depth-sorted against it, so a car can drive *under* the bridge
  and then *over* it without any special-case rendering. Ground queries use
  the car's collision footprint, so a body touching a deck registers on it
  before its centre arrives, and deck ends have flat caps instead of
  overhanging circles. A deck low enough to fall inside the vehicle's height
  is a ceiling the car hits rather than something it snaps through to the top;
  a small step at a deck end stays a climbable ramp. `npm run elevation`
  validates zone isolation, deck layering, footprint registration, undersides,
  slope signs and a full jump.
- **On-foot exploration** (`src/physics/Walker.js`, `Assets/humie/`): hop out of
  a parked car with `H` and walk the same countryside as the humie — a still
  body sprite with two alternating leg frames, direct WASD movement, a closer
  fixed camera, pedestrian collision and a minimap marker that follows you.
  Hold `SHIFT` to sprint; `C`/`V` cycle torso and leg colors live. The parked
  car is solid to the walker, and getting back in is only possible from right
  beside it — the car stays where you left it. The build studio's WALKER tab
  gives both parts full RGB sliders and presets; EXPLORE ON FOOT (or `H` there)
  drops straight into the mode while parked.
- Pure-pursuit autopilot (`src/physics/Autopilot.js`) with curvature-based
  speed targets and proportional pedals (it eases off when the tires are
  saturated, so even the F40 can lap without ploughing off): headless handling
  validation now, AI rival base in M3.
  Toggle from the console: `game.scene.getScene('Drive').setAutopilot(true)`.
- **AI traffic** (`src/physics/Traffic.js`, `test/traffic.mjs`): a randomized
  fleet of about a dozen kinematic cars (ten to fourteen by default)
  circulates six precomputed loops — the test ring, four grid blocks around it
  and the village roundabout — in the right-hand lane, braking for corners,
  each other and the player. Every drive gets a fresh seed: models, paint,
  fleet size, path assignment and spacing phase are drawn at random, and cars
  can turn onto another loop where two loops cross (transfer points are
  precomputed once); an explicit seed still reproduces a run exactly. Corners,
  junction slow zones with staggered priority, safe overtaking windows and
  turn-signal timings are baked into each path as byte arrays at startup
  (~2 ms), so the frame loop only reads a flag by index; cars change lane
  behind a slower neighbour and signal on the approach to a bend. They are *not* full physics cars: arc-length paths with precomputed
  curvature speed caps replace per-car pure-pursuit scans, distant cars step at
  ~10 Hz, sprites and four baked light variants per model are view-culled and
  swapped by texture key, so the simulation costs ~30 ms per simulated minute in
  Node and adds no per-frame geometry. Path queries write into reused scratch
  objects, gap buckets are preallocated and an accumulator steps the sim in
  fixed 1/60 s ticks, so the loop allocates nothing and behaves the same at 30,
  60 or 120 Hz. A flat typed-array spatial grid answers collision and proximity
  queries, and an on-screen budget (16 sprites by default) caps drawn traffic if
  the count ever grows well past the default dozen. **`TrafficSound`** supplies one shared
  synthesized bed driven by
  the two nearest cars' distance and speed instead of a dozen engine graphs.
  Bumps are resolved with one **swept capsule pass per frame** (two circles
  strung along each car's axis, sampled at the start / middle / end of the
  frame), so side-swipes slide along a flank, off-centre hits get a real lever
  arm for spin and a fast car cannot pass clean through traffic between two
  rendered frames. A local grid pass also separates traffic from *other*
  traffic at junctions or after a shunt, and loose cars scrape along scenery
  instead of driving through it; on foot, cars yield for the walker. Mass
  splits the impulse between the two cars, so clipping a Maluch and a Polonez
  feel different, and a heavy car needs a harder closing speed before it is
  knocked off its line. A hard bump promotes up to two cars into a cheap free slide —
  impact velocity, a visible yaw before lateral scrub, and a short merge whose
  nose follows the *displacement* back to the lane instead of teleporting or
  crabbing sideways; recovery picks the nearest road, so a car shunted onto a
  neighbouring loop joins that loop. Lane changes steer into the gap the same
  way and only happen when the target lane is physically clear, while distant
  cars catch up immediately on re-entering range. Hit cars
  lift off with their brake tails lit, and a shared `CrashSound` grades the
  contact from a quiet tick through a grinding scrape to a full crunch with
  glass, horn, a camera punch and a short hit-stop, with pooled dust/spark
  specks at the contact point. Feedback escalates once per contact (NUDGE →
  SCRAPE → IMPACT! → CRASH!) instead of re-toasting. `T` toggles traffic —
  re-enabling rolls any car parked on the player forward along its path; the
  minimap shows nearby cars.
  Console: `game.scene.getScene('Drive').setTraffic(false)` or
  `setTraffic(true, 6)` to change the count at runtime.
- **Build studio** (`src/scenes/ConfiguratorScene.js`): one hub replaces the old
  garage and customs scenes. The left rail drills down country → brand → model →
  variant with a clickable breadcrumb and Back action; the center stage is a lit
  turntable with a live reflection and an always-available engine sound dock;
  the right panel has OVERVIEW / PAINT / ENGINE / TUNING / BUILD tabs. Tabs that
  don't fit the selected car disappear instead of dimming. Selection, paint,
  trim, swap and bolt-ons carry into the drive and back; paint and trim are
  stored as stable ids, so palettes can be edited without breaking saves.
- **Full 24-bit RGB paint** for **every drivable car** — three R/G/B sliders, a
  live sprite preview, a hex readout and that car's factory presets. For the
  Fiat 126 family the ENGINE tab offers six researched swaps (BMW K75,
  Suzuki Hayabusa, Fiat FIRE 1.2, Honda D16Y2, VW Type 4, Subaru EJ22); the VW
  Golf Mk I family gets five (1.8T 20V, 2.0 16V, 2.0 TSI, Turbo VR6, Honda
  B16A) and the FSO Polonez family five (Rover K 1.8, Opel 2.0 16V, Opel 2.5
  V6, BMW M52 2.8, Mercedes M111 Kompressor) and the Fiat Nuova 500 family
  four (Honda B16A, Subaru EJ25, Suzuki Hayabusa, BMW S1000RR). The TUNING
  tab fits six transparent bolt-on overlays from
  `Assets/tuning/` and stays Fiat-only; its wings and spoilers now add real
  downforce and drag. Swaps change power, torque, mass, rev
  character and the synthesized engine note. The PERF tab fits functional
  tires, brakes, engine maps, gearing and weight parts with warm-up, wear and
  fade — see Performance parts below. BUILD saves three localStorage slots.
- **East port district** (`src/data/port.js`, `test/port.mjs`): a drivable harbour
  beyond the old east edge, reached through the existing y=300 gate road. The
  yard has eight container lanes, two cross lanes, three portal cranes (one a
  grab unloader), coal/ore stockpiles under an elevated conveyor, a hopper, a
  weighbridge and three parking lots. A vehicle gangway climbs from the quay
  (z=0) onto the carrier at z=6.5, using the same deck model as the elevation
  zone; the drivable deck covers the whole tapering hull (34 m beam), and narrow
  hatch covers leave 9 m driving lanes. Crossing a cover thuds, hops the car and
  damages roof cargo — the side lanes are the clean line. Water is a high-drag
  surface, sheds and
  container stacks are solid, and the full-screen
  map and HUD name the new zone. `npm run port` validates the geometry, surface
  precedence, deck heights and route/career hookup.

### Build studio — roster and garage (Milestone 1)

- Country → brand → model → variant drill-down in the left rail, with a
  clickable breadcrumb and a Back action. Sixty-eight drivable machines across
  seven countries; Fiat 126 family unlocked (594 / 652 / Bis 704), VW Golf Mk I
  family (1.1 / 1.5 / GTI 1.6 / GTI 1.8 / Cabriolet, FF with two body styles)
  and the VW Type 1 Beetle family (1100 / 1200 / 1300 / 1302 / 1302 S / 1303 S /
  1303 Cabriolet / 1500 Cabriolet / 1600 / 1600i, RR with five shared bodies) plus
  the Fiat Nuova 500 (RR, air-cooled twin), Suzuki Cappuccino (EA11R /
  EA21R 5MT / 3AT, FR, turbo triple, kei power limit), FSO Syrena Sport and FSO
  Syrena 100 (both FF,
  front-drive), Trabant 601 (FF, two-stroke twin), FSO Polonez 1300 / 1500 /
  1500 X (FR, OHV four), 2000 (FR, Fiat twin cam) and the one-off Ogar LS
  (FR, 82 hp),
  Mini Cooper Mark I (FF, close-ratio A-series four: Cooper 997/998 cc and
  Cooper S 970/1071/1275 cc) and Ferrari F40
  (MR, twin-turbo V8, 2.90 final drive), and the Peel P50 (UK / Peel, 49 cc
   three-wheel `delta` microcar: original 1962–65 no-reverse 3-speed + 2010
   CVT revival with reverse + 2010 electric), and the 1968 Oldsmobile Delta 88
  (USA / Oldsmobile, 455 V8: 310 / 365 / W-33 390 hp, THM400). Locked countries,
  brands and models toast a teaser.
- Car-specific paint palettes with factory defaults (Maluch classics, period
  Syrena colors, sourced factory Cappuccino colors), baked onto the line-art sprite in
  code (`src/paint.js`). Swatches and the spec sheet are data-driven. An
  optional green/white/red **trim** (`texture trim.png`) can be toggled over
  the body paint; its transparent background is ignored, so the white middle
  band is real paint, and ink lands only on paintable body pixels — outlines
  and glass stay as drawn.
- Researched spec sheets with comparison bars; per-engine synthesized audio (no
  assets). Firing rate and timbre come from the real engine: lumpy 180° Fiat
  twins (126 family and Nuova 500), smoother boxers, the Syrena 100 and
  Trabant 601 two-stroke ring, the Polonez's and Mini's OHV fours, a turbo
  triple and the F40's even-firing twin-turbo V8, both with spool and blow-off.
  Revving tracks firing frequency, load comes
  from the torque curve rather than the pedal, lift-off brings overrun crackle,
  gear changes dip the note and pop, and holding it at the stop gives a
  rev-limiter bounce. Each exhaust burst reads a different slice of the noise
  buffer, so pulses don't sound stamped out, and each engine has its own
  harmonic fingerprint.
- Cold starts are now a stateful model, not a one-shot effect. The starter
  turns the engine at a few hundred rpm with an electric whine, airy brush
  hiss and a fast pinion rattle that labours against each compression stroke —
  the whine's amplitude is locked to crank phase, so the "wah" follows the
  engine's actual compression strokes rather than a free LFO, and each car has
  its own starter: direct-drive Fiats / Syrenas / Trabant growl lower and
  chatter harder, while the geared Polonez / Mini / Cappuccino / F40 whine
  higher and rattle less. Lumpy four-stroke twins sag hardest per stroke, two-strokes
  least. The whine accelerates rather than flattening out: each partial fire
  adds a little speed that stacks up, and on the catch the running engine
  back-drives the pinion so the note climbs 1 → 1.8 → 2.6× before the click-out.
  Partial fires
  kick the flywheel along, the pinion
  freewheels and clicks out after the catch, and the note stumbles up from
  cranking speed as cylinders pick up one by one — the catch itself lands with
  a fat ignition thump, a flywheel lurch, spark crackle and a swept exhaust
  whoosh, with a chuff from a rich cold mixture, so starting has some punch.
  The detail is in the layers: the solenoid is a bright contact tick plus a
  heavy plunger clunk with a seating bounce; teeth graze before they mesh;
  the commutator buzzes the whine into a rasp and an upper harmonic makes it
  sing; each tooth strike has inharmonic metal partials; the block groans under
  compression; missed firings sputter audibly. Release early and the motor
  winds down instead of stopping dead. Carbureted engines come out
  with the choke out and a fast idle that tapers as they warm (the injected
  Cappuccino and F40 prime their pumps and need no choke). Pumping the throttle while
  cranking squirts fuel into a carb and wets the plugs — hold it wide to clear
  a flood instead, and a two-stroke floods faster than a four. Choke,
  temperature and flooding are shown on the HUD, and a cold engine lays down
  a plume of rich exhaust smoke that fades as it warms. Temperature survives
  a restart, so a warm engine catches sooner and idles clean.
- Lit turntable with a reflection and a small tachometer; `1`–`9`/`0` select at
  the current level, `↑`/`↓` and `[`/`]` step through it, `BACKSPACE`/`ESC` go
  back, `TAB` cycles tabs, `C` cycles paint, `T` toggles trim, `SPACE` holds the
  rev and `Y` holds the starter.

### Controls (drive)

| Input | Action |
|---|---|
| `W`/`↑` | throttle |
| `S`/`↓` | brake (reverse at standstill) |
| `A` `D` / `←` `→` | steer |
| `E` / `Q` | shift up / down (`E` enters a shop when parked at its door, searches a barn, or takes a found wreck); ignored by the self-shifting Cappuccino 3AT |
| `G` | transfer case high / low (Land Cruiser 40 Series) |
| `N` (hold) | nitrous shot, if fitted — needs throttle in a forward gear; drains the bottle |
| `SPACE` | handbrake |
| `R` | reset to last checkpoint (on foot: return to the car when close) |
| `H` | hop out on foot / get back in when near the car |
| `P` near a plane's nose gear | hook / release the pushback tow rope (Muchowiec airfield); near a barn-find wreck, hook / release it too; near the utility trailer, hook / unhook it (a crate moves onto its bed) |
| `Z` | reset the towed plane (or the wreck, or the trailer) to its parked pose |
| `M` / click the minimap | open the full-screen world atlas (`M` / `ESC` / CLOSE to return) |
| `T` | toggle AI traffic |
| `L` | headlights: auto → on → off |
| `K` | weather: clear → rain → hail → clear (also in the pause menu) |
| `F` | show / hide the FPS counter |
| `Y` (hold) | hold to crank; it catches after ~1 s (starts with it off) |
| `W` while cranking | tap to pump (floods a carb); hold wide to clear a flood |
| `C` | push the choke in (cold engine only; on foot: cycle torso color) |
| `V` (on foot) | cycle legs color |
| `SHIFT` (on foot) | sprint (~22 km/h instead of ~12) |
| BACKTICK | open / close the developer console (see [Developer console](#developer-console)) |
| `ESC` | pause menu (resume, restart run, traffic/FPS toggles, volume, back to studio or main menu) |

On foot the same `WASD` keys walk in eight directions (no gearbox, engine or
handbrake); hold `SHIFT` to sprint, with a longer stride so the leg frames keep
up. `C` and `V` cycle preset colors for the torso and legs — the yellow head,
black outlines and transparent surround are never repainted. The car is a
solid, oriented obstacle: you can't walk through it, and `R` or `H` gets you
back in only when you're standing right next to it — the car never moves while
you're away. Engine, tire and track sounds fade smoothly with distance from the
parked car, so a distant engine is quiet. A green HUD prompt tells you when
you're close enough. The leg frames swap at a fixed stride length, so the walk
cycle stays even at any frame rate.

Battery-electric cars need no cranking: the motor drives from the first
throttle input, and the engine HUD shows battery charge and regen instead.

The lap counter and circuit minimap unlock when you first cross the
start/finish stripe. Until then the minimap shows the local surroundings;
clicking it (or `M`) opens the full-screen world atlas; `M`, `ESC` or the CLOSE
button returns to the drive. Objectives and businesses that fall outside
the map are pinned to its edge as colored arrows with a distance readout —
yellow for the checkpoint, amber for the active waypoint, cyan for the garage,
orange for customs, green for the dealership.

### Controls (build studio)

| Input | Action |
|---|---|
| Click a rail row | descend country → brand → model, then pick a variant |
| Click the breadcrumb | jump back to a level; BACK / `BACKSPACE` / `ESC` go up one |
| `1`–`9` / `0`, `↑` / `↓`, `[` / `]` | select an entry at the current level |
| `TAB` / click a tab | switch OVERVIEW / PAINT / ENGINE / TUNING / TIRE / PERF / BUILD / WALKER |
| PAINT: click / drag a slider | mix that R, G or B channel (0–255) |
| PAINT: `R` / `G` / `B`, `↑` / `↓` | select a color channel |
| PAINT: `←` / `→` | decrease / increase the selected channel by 1 |
| PAINT: `1`–`9` | pick a factory preset; `C` cycles them |
| `T` / TRIM button | toggle the tricolore trim |
| ENGINE: `1`–`7` / `1`–`6` | choose stock or a swap (six Fiat 126 / five Golf Mk I / five Polonez; only the current family's list is shown) |
| ENGINE: HEAR SELECTED ENGINE | start that swap's firing order and starter |
| TUNING: click a part chip | fit it in that slot; click STOCK to remove it |
| PERF: click a part chip / `1`–`9` | fit a performance part in that slot; STOCK removes it |
| WALKER: click a swatch / drag a slider | recolor the torso or legs (head and outlines stay as drawn) |
| WALKER: `W`, `1`–`6`, `R`/`G`/`B`, `←` `→` | switch part, pick preset, select channel, adjust by 1 |
| BUILD: `1`–`3` / LOAD | load a saved slot; SAVE / DELETE manage it |
| `Y` (hold) / START ENGINE | hold to crank; release early and it won't catch |
| `SPACE` (hold) / REV button | rev the engine; while cranking, hold wide to clear a flood |
| `X` / CHOKE IN button | push the choke in on a cold engine |
| `H` / EXPLORE ON FOOT | start in on-foot mode beside the parked car |
| Click the car | pause / resume turntable |
| `ENTER` / BUILD & DRIVE | drive the built car in its custom color |

Four walk-in businesses sit in Stara Wieś: the **home garage** (builds and
paint), the **customs shop** (swaps and bolt-ons), the **dealership** and the
**job board** (repeatable paid work). Two more desks take the same work board
out of the village: the **port office** inside the harbour gate and the
**airfield desk** on the Muchowiec apron. Drive
up or walk to a door and press `E`; LEAVE SHOP returns you to the exact spot
you came from. In **sandbox** they open tabs of the single build studio. In
**career** each has its own menu — the garage has builds, paint and the event
book, the customs shop has swaps and bolt-ons, the dealership has the car list,
and the three work desks have the work board — and the build studio's pause-menu
shortcut is locked. Driving out of a
shop starts on that shop's doorstep; LEAVE SHOP still returns to exactly where
you parked. Cars you do not own are shown greyed out as BUY TO UNLOCK in the
garage and customs rails; only the dealership offers them for sale. Career
boots into the garage menu. Their locations are data in `src/data/places.js`, and the
village reserves those lots so no random house spawns inside them.

Stara Wieś itself is now an organic settlement (`src/data/village.js`, sketched in
`docs/stara-wies-revamp2.svg`): a winding Źródłana spine off the old roundabout,
parallel Ogrodowa and Słoneczna lanes, Długa and two short court lanes, deep
farmstead parcels with the house at the road and a barn behind it, hedged plot
boundaries and fruit trees, a civic strip and church square, a water tower, and
an industrial hardstand along Rabsztyn–Czarny Las with the customs workshop
beside the sheds. The straight grid arms that used to cross the village are
gone; the roundabout, the outer grid and the lake delivery route stay connected,
and the east traffic loop now circles the south-east blocks instead of running
through Stara Wieś.

The **starting menu** picks a save: **SANDBOX** (everything unlocked, as before)
or **CAREER**, which keeps its own wallet, owned cars, upgrades and event
results in `od.career.v1`. RESET CAREER lives on the career save card and takes
two clicks; MAIN MENU in the build studio or RETURN TO MAIN MENU in the pause
overlay takes you back to save selection. In career, the dealership sells cars,
the customs shop charges for swaps and bolt-ons, and you can only drive what you
own. Build slots are separate per mode too.

The **EVENTS** tab in the build studio is the event book. Trials and class cups
run on the test ring: complete the required number of clean laps to get a medal
(gold/silver/bronze by best lap) and, in career, a cash payout plus a
first-clear bonus. Class entry checks the built car — a swapped Maluch cannot
enter a stock-sized class. Results offer retry, a return to the garage or the
main menu; quitting an event from the pause menu pays nothing.

**Delivery** events are point-to-point runs with a crate strapped to the roof
(measured per car in `src/data/roofs.js`). Follow the waypoints on the minimap
from the village to the lake, from the ring road into the fields, out to the
Muchowiec airfield, or east through the port gate and up the gangway onto the
bulk carrier; bumps and crashes reduce cargo condition, scaled by the size of
the crate that fits your roof, and losing all of it ends the run. Medals need
both a healthy load and a time inside par. Routes and crate sizes live in
`src/data/routes.js` and `src/data/cargo.js`.

**Jobs** are separate from the event book: repeatable paid work with no medal,
no par time, no first-clear bonus and no unlock ladder, kept in an independent
work ledger in the career save (`src/data/jobs.js`, `awardJob` in
`src/data/career.js`). Three walk-in desks take work: the job board by the
village square, the port office inside the harbour gate, and the ground desk on
the Muchowiec apron. Each keeps its own random subset of the roster and
reshuffles after a job finished there, so an offer can be present one visit and
gone the next. Haul desks never offer a run that ends in their own zone — no
port → port or airfield → airfield deliveries.

Hire hauls have a single finish waypoint: you load at the desk's door, then
it's your own road to the drop. They reuse the roof crates and damage model of
a delivery event, but pay on cargo condition, distance and manifest instead of
grading against the clock — every crate stack in `Assets/delivery` is offered
somewhere on the board, from one small crate through two/three/six/nine small
and one/two/three medium to one big crate, each with its own fragility and fee.
A trashed load pays nothing; a battered one pays a fraction. "Feed the Fields"
picks a different field drop each time it appears.

Taxi shifts start with a run to the home garage for the roof sign, then work
two or three zone-local fares. Passengers are humie walkers waiting at named
points who get in when you stop; each fare starts where the last one dropped.
Service begins at 100% per passenger and wears down with hard acceleration,
fast cornering, rough ground, crashes and sustained speed. The fare still pays,
but the tip (up to 30%) scales with the service left at the drop; results show
the average across the shift.

Finishing any job pays once and leaves you in free drive at the drop rather
than pulling you back to the board. Every job is open from the start, limited
only by whether you own a car in the class it asks for.

**Barn finds** are career-only hidden classics (`src/data/barns.js`,
`test/barns.mjs`): eight collidable barns sit across the map, one rumor at a
time draws a 70 m search circle on the atlas, and a barn door only opens on
foot. The car inside is rolled per tier from the classic roster, excluding cars
you already own (an exhausted pool pays a collector instead), and appears
outside the barn as a patina-painted, rust-textured wreck. Its condition is
rolled fifty-fifty:
a **rough** runner catches after a long crank with a shrunken torque curve and
misfires - limp it to the home garage - while a **seized** one never catches and
has to be hooked behind your own car and towed home (P to hook, Z to put it
back). Recovery opens the restoration project; parts crates are then delivered
to the home garage by roof-cargo run from the dealership, port office or
airfield desk, and a labor fee finishes it. Unrestored finds cannot take engine
swaps, bolt-ons or performance parts. `npm run barns` and `npm run wreck-tow`
validate the ledger, the roll, save migration, deliveries, restoration and the
tow rope headlessly.

- **Utility trailer** (`src/physics/TowTrailer.js`, `src/data/trailers.js`,
  `test/trailer.mjs`): a single-axle flatbed waits at the home garage in free
  roam and beside the start of every crate run. `P` hooks it: the hitch eye
  rides the car's rear point and the axle follows, so the trailer lags in a
  turn and folds in reverse until the drawbar clamp stops it jackknifing into
  the body (folding drags speed off the car). On a delivery, hire haul or parts
  run, hooking moves the crate from the roof onto the trailer bed, where
  impacts cost it half the condition they would on the roof; `P` unhooks and
  puts it back on the roof, `Z` parks the trailer where it started. One
  load at a time, and the extra rolling mass is felt at the throttle.

`window.game` is exposed as a debug hook (scene access from the console).

### Developer console

Press **Backtick** (`` ` ``) in-game to open the **developer console**; press
Backtick or `ESC` to close. Type `help`. Built-ins: `help`, `clear`, `echo`,
`history`. Game commands: `pos`, `teleport <x> <y> [heading-deg]` (`tp`),
`speed [kmh]`, `reset`, `autopilot`, `hour`, `daynight`, `weather`, `traffic`,
`money`, `fps`, `scenes`, `js`. Command history (Up/Down), Tab completion and
quoted arguments are supported; while it's open the game keyboard is suspended.
`window.devConsole` exposes the console; register custom commands with
`window.devConsole.register(name, { run(args, ctx) { ... } })`. See
[docs/developer-console.md](docs/developer-console.md).

### Visual map editor

Open `/map-editor.html` on the local server. A standalone canvas editor creates
and edits closed Catmull-Rom circuit tracks: drag/insert/remove control points,
pan/zoom, snap, undo/redo, validation, local save, JSON import/export, track
width/name. See [docs/map-editor.md](docs/map-editor.md).

Exported JSON can be registered at runtime with `registerTrack(def)` from
`src/data/track.js` (also `window.registerTrack`; `js registerTrack(...)` in the
developer console), then start `Drive` with `{ trackId: def.id }`. In-game map
editor scene is not added; this is a separate app. `npm run map-editor` runs
its tests; `npm run serve` serves it.

### Europe map editor

Open `/europe-editor.html`. Full Europe base-map patching + visual editing for
**shorelines + cities, roads, scenery**. Includes source snapshot format,
validation, undo/redo, pan/zoom, selection, JSON import/export,
`applyEuropeSource()`, derived road + collision rebuild, rendered scene restart.
See [docs/europe-editor.md](docs/europe-editor.md). `npm run europe-editor`
runs tests.

## Roadmap

1. **Garage** (done) — roster, variants, colors, specs, engine sound; now the
   rail of the build studio.
2. **Drive** (done) — semi-sim physics, test ring, laps, skids, HUD, autopilot.
3. **Roster & upgrades** (done) — the roster is drivable:
   the three-variant Cappuccino family (EA11R / EA21R 5MT / 3AT), both FSO
   Syrenas, Trabant 601, all four Polonez variants,
   the five-variant Mini Cooper Mark I family (Cooper 997/998 cc, Cooper S
   970/1071/1275 cc), the seven-variant Fiat Nuova 500 family (500 N, Sport, D, F, R,
   Abarth 595 and 695 SS),
   Ferrari F40, Prius XW10, EV1, the five-variant Land Cruiser 40 family,
   the C2P tracked tractor, the C4P half-track, the two-variant FSC Star
   lorry family, the six-variant FSC Żuk family and the five-variant
   VW Golf Mk I family joined the Fiat 126 family. The build studio
   delivers full
   RGB paint, fifty-three researched swaps across eleven families, Fiat bolt-on parts
   a selectable flatbed body for the FSC Star and a camping tent for the Żuk
   A-13, A-13M and A-03. Lightweight AI traffic
   is in; racing rivals and a roof-luggage delivery mode are next.
4. **Juice** (in progress) — the menu revamp is done (one hub, shared UI kit,
   saved builds); dust/exhaust particles and remaining UI polish follow.

## Roster

| Machine | Status |
|---|---|
| Fiat 126 / 126p / 126 Bis | unlocked (Milestone 1) |
| VW Golf Mk I / GTI / Cabriolet | unlocked (five variants, Germany / VW) |
| VW Type 1 Beetle / Käfer | unlocked (ten variants on five sprites, RR air-cooled flat-four) |
| VW Beetle 1100 | unlocked (1945–53, 1,131 cc / 25 PS, basic beetle sprite) |
| VW Beetle 1200 / 1300 / 1302 / 1302 S / 1303 S | unlocked (carburetted saloons; 1600i is the injected one) |
| VW Beetle 1303 / 1500 Cabriolet | unlocked (Karmann open cars) |
| VW Beetle 1600 / 1600i | unlocked (last carburetted / Digifant-injected Beetles) |
| Fiat 500 N / Sport / D / F / R | unlocked (Milestone 3 — seven-variant family) |
| Fiat-Abarth 595 / 695 SS | unlocked (Milestone 3 — 500-family variants) |
| FSO Syrena Sport | unlocked (Milestone 3) |
| FSO Syrena 100 | unlocked (Milestone 3) |
| Trabant 601 | unlocked (Milestone 3) |
| FSO Polonez 1300 | unlocked (Milestone 3 — four-variant family) |
| FSO Polonez 1500 | unlocked (Milestone 3 — four-variant family) |
| FSO Polonez 1500 X | unlocked (four-variant family — five-speed AB) |
| FSO Polonez 2000 | unlocked (four-variant family — Fiat twin cam) |
| FSO Ogar LS | unlocked (Poland / FSO — 1977 one-off prototype, 1,481 cc OHV four, 82 hp) |
| Polski Fiat 1100 Coupé | unlocked (Poland / FSO — 1974 wedge prototype, 1,116 cc mid-engine, 56 hp) |
| FSO 1300 Coupé | unlocked (same body with the 1,290 cc Fiat 128 Rally four, 75 hp) |
| Polski Fiat 125p Coupé | unlocked (Poland / FSO — 1971 2+2 study on the 125p floorpan, twin-carb 1,481 cc OHV four, 90 hp, 170 km/h) |
| Mini Cooper Mark I — Cooper 997 / 998 cc | unlocked (Milestone 3 — five-variant family) |
| Mini Cooper Mark I — Cooper S 970 / 1071 / 1275 cc | unlocked (Mk I Cooper S variants) |
| Suzuki Cappuccino EA11R | unlocked (Milestone 3 first car) |
| Suzuki Cappuccino EA21R 5MT / 3AT | unlocked (K6A variants, 1995–98; 3AT self-shifts, HUD shows D / R) |
| Ferrari F40 | unlocked (Milestone 3) |
| Toyota Prius XW10 | unlocked (Milestone 3 — first hybrid) |
| GM EV1 | unlocked (Milestone 3 — first battery-electric) |
| Toyota Land Cruiser FJ40 (F) | unlocked (3.9-litre six, three-speed, 2.313 low) |
| Toyota Land Cruiser FJ40 | unlocked (2F six — first 4WD / low range) |
| Toyota Land Cruiser FJ40 (1979+) | unlocked (2F, square grille, 3.70 axle) |
| Toyota Land Cruiser BJ40 | unlocked (first diesel — B four, 4.56 axle) |
| Toyota Bandeirante (BJ50) | unlocked (14B diesel, five-speed) |
| C2P | unlocked (first tracked vehicle — clutch-and-brake steering) |
| C4P | unlocked (first half-track — steered front axle / rear belts) |
| FSC Star 25 | unlocked (Poland / FSC — 4.2-litre petrol six, 7.17 axle, optional flatbed) |
| FSC Star 27 | unlocked (Poland / FSC — 5.65-litre diesel six, glow plugs and cold-start soot) |
| FSC Żuk A-03 | unlocked (Poland / FSC — original pickup, M-20 flathead, three-speed, 5.125 axle, optional tent) |
| FSC Żuk A-05 | unlocked (Poland / FSC — early van, 2.12-litre petrol four, three-speed, 5.125 axle) |
| FSC Żuk A-06B | unlocked (Poland / FSC — B-series panel van, four-speed, 5.125 axle) |
| FSC Żuk A-07 | unlocked (Poland / FSC — towos, seven seats or 850 kg cargo) |
| FSC Żuk A-13M | unlocked (Poland / FSC — M-cab pickup, four-speed, 5.125 axle, optional tent) |
| FSC Żuk A-13 | unlocked (Poland / FSC — 2.42-litre 4C90 diesel, four-speed, 4.777 axle, optional tent) |
| Peel P50 | unlocked (UK / Peel — 49 cc single two-stroke, 3-speed, `delta` trike, no reverse; original + 2010 CVT revival + 2010 electric) |
| Oldsmobile Delta 88 / Holiday / W-33 | unlocked (USA / Oldsmobile — 7.5-litre Rocket 455 V8, THM400 auto, first American full-size car) |

## Engine swaps

Fifty-three swaps in eleven families. Each keeps the selected car's body,
gearbox and drive layout; only engine, mass, sound and tuned gearing change.
The Land Cruiser 40 family is split by fuel: petrol FJ40s see only petrol
swaps, diesel BJ40/BJ50s only diesel swaps.
Power and torque are researched production figures; installed mass and v-max
are game estimates, marked `~` in the ENGINE tab. The ENGINE list is scoped to
the current family, so a saved 126 swap can never land in a Golf, Polonez,
Cinquecento, Mini or Cappuccino.

### Fiat 126 family (any 126 / 126p / Bis variant)

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| BMW K75 | liquid-cooled inline-3 | 740 cc | 75 hp @ 8,500 | 68 Nm @ 6,750 | 8,500 | ~145 km/h |
| Suzuki Hayabusa | liquid-cooled inline-4 | 1,298 cc | 173 hp @ 9,800 | 138 Nm @ 7,000 | 10,500 | ~200 km/h |
| Fiat FIRE 1.2 | water-cooled 16V inline-4 | 1,242 cc | 79 hp @ 5,000 | 114 Nm @ 4,000 | 6,500 | ~160 km/h |
| Honda D16Y2 | SOHC VTEC inline-4 | 1,590 cc | 126 hp @ 6,500 | 144 Nm @ 5,200 | 7,000 | ~180 km/h |
| VW Type 4 | air-cooled flat-4 | 1,971 cc | 99 hp @ 5,000 | 157 Nm @ 3,500 | 5,200 | ~170 km/h |
| Subaru EJ22 | SOHC 16V flat-4 | 2,212 cc | 135 hp @ 5,800 | 190 Nm @ 4,800 | 6,200 | ~185 km/h |

### VW Golf Mk I family (any 1.1 / 1.5 / GTI / Cabrio variant)

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| VW 1.8T 20V | turbo DOHC 20V I4 (EA113 AUQ) | 1,781 cc | 180 hp @ 5,500 | 235 Nm @ 1,950 | 6,800 | ~220 km/h |
| VW 2.0 16V | DOHC 16V I4 (EA827 ABF) | 1,984 cc | 150 hp @ 6,000 | 180 Nm @ 4,800 | 6,800 | ~205 km/h |
| VW 2.0 TSI | turbo DOHC 16V I4 (EA888 CCTA) | 1,984 cc | 200 hp @ 5,100 | 280 Nm @ 1,700 | 6,500 | ~228 km/h |
| Turbo VR6 | turbo narrow-angle V6 (AAA-based) | 2,792 cc | 340 hp @ 6,000 | 420 Nm @ 3,500 | 6,800 | ~262 km/h |
| Honda B16A | DOHC VTEC I4 | 1,595 cc | 160 hp @ 7,600 | 152 Nm @ 7,000 | 8,200 | ~212 km/h |

### FSO Polonez family (any 1300 / 1500 / 1500 X / 2000 variant)

The Polonez keeps its 125p-derived four-speed box; final drive, drag area and
weight bias are retuned for each conversion.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Rover K 1.8 16V | all-alloy DOHC 16V I4 (18K4F) | 1,796 cc | 120 hp @ 5,600 | 168 Nm @ 3,500 | 7,000 | ~180 km/h |
| Opel 2.0 16V | DOHC 16V I4 (C20XE "Red Top") | 1,998 cc | 150 hp @ 6,000 | 196 Nm @ 4,000 | 6,800 | ~191 km/h |
| Opel 2.5 V6 | DOHC 24V 60° V6 (C25XE) | 2,498 cc | 170 hp @ 6,000 | 227 Nm @ 4,200 | 6,500 | ~200 km/h |
| BMW M52 2.8 | DOHC 24V inline-six (M52B28) | 2,793 cc | 193 hp @ 5,300 | 280 Nm @ 3,950 | 6,500 | ~215 km/h |
| Mercedes M111 Kompressor | supercharged DOHC 16V I4 (M111) | 1,998 cc | 163 hp @ 5,300 | 230 Nm @ 2,500 | 6,200 | ~192 km/h |

### FSC Żuk family (any A-03 / A-05 / A-06B / A-07 / A-13M / A-13)

The Żuk keeps its three-speed box and ladder frame; final drive, drag area and
weight bias are retuned for each conversion. The Andoria diesels are the
factory units, the FSO fours come from the 125p/Polonez parts bin, the XUD9TE
is a documented UK Żuk conversion and the BMW six and V8 are the wild modern
swaps.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Andoria 4C90 | SOHC diesel I4 | 2,417 cc | 70 hp @ 4,200 | 146 Nm @ 2,500 | 3,600 | ~95 km/h |
| Andoria 4CT90 | turbo SOHC diesel I4 | 2,417 cc | 90 hp @ 4,100 | 195 Nm @ 2,500 | 3,600 | ~108 km/h |
| FSO 1.5 OHV | OHV I4 (125p-derived) | 1,481 cc | 75 hp @ 5,200 | 114 Nm @ 3,400 | 5,800 | ~105 km/h |
| FSO 2.0 DOHC | DOHC I4 (Fiat twin cam) | 1,995 cc | 112 hp @ 5,600 | 158 Nm @ 3,000 | 6,200 | ~119 km/h |
| Peugeot XUD9TE | turbo SOHC diesel I4 | 1,905 cc | 92 hp @ 4,000 | 196 Nm @ 2,250 | 4,800 | ~113 km/h |
| BMW M52B20 | DOHC 24V inline-six | 1,991 cc | 150 hp @ 5,900 | 190 Nm @ 4,200 | 6,500 | ~120 km/h |
| BMW M62 4.4 V8 | DOHC 32V V8 | 4,398 cc | 286 hp @ 5,700 | 420 Nm @ 3,900 | 6,100 | ~172 km/h |

### Fiat Nuova 500 family (any 500 N / Sport / D / F / R, Abarth 595 / 695 SS)

The Cinquecento keeps its four-speed box and 2.97 m shell; final drive and
drag area are retuned for each conversion. Swap ids carry a `-500` suffix so
the Golf's B16A and the 126's Hayabusa stay independent entries.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Honda B16A | DOHC VTEC I4 | 1,595 cc | 160 hp @ 7,600 | 152 Nm @ 7,000 | 8,200 | ~195 km/h |
| Subaru EJ25 | DOHC 16V flat-4 (EJ25D) | 2,457 cc | 165 hp @ 5,600 | 220 Nm @ 4,000 | 6,500 | ~200 km/h |
| Suzuki Hayabusa | liquid-cooled DOHC inline-4 | 1,298 cc | 173 hp @ 9,800 | 138 Nm @ 7,000 | 10,500 | ~205 km/h |
| BMW S1000RR | liquid-cooled DOHC inline-4 | 999 cc | 193 hp @ 13,000 | 112 Nm @ 9,750 | 14,000 | ~215 km/h |

### Mini Cooper Mark I family (any Mk I Cooper variant)

The A-series gearbox lives in the sump, so the close-ratio four-speed stays;
final drive, drag area and installed mass are retuned for each conversion.
Swap ids carry a `-mini` suffix so the Golf and Cinquecento B16A entries stay
independent.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Honda K20A2 | DOHC i-VTEC I4 | 1,998 cc | 200 hp @ 7,400 | 193 Nm @ 6,000 | 7,900 | ~200 km/h |
| Honda B16A | DOHC VTEC I4 | 1,595 cc | 160 hp @ 7,600 | 152 Nm @ 7,000 | 8,200 | ~190 km/h |
| Yamaha R1 | liquid-cooled DOHC 20V inline-4 | 998 cc | 172 hp @ 12,500 | 107 Nm @ 10,500 | 13,750 | ~210 km/h |

### Suzuki Cappuccino family (any EA11R / EA21R variant)

The five-speed transaxle and 50:50 chassis stay; each conversion retunes
the final drive. There is no 137 km/h governor. Swap ids carry a
`-cappuccino` suffix to stay independent of the 126 Hayabusa and Mini K20A2.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Honda K20A2 | DOHC i-VTEC I4 | 1,998 cc | 200 hp @ 7,400 | 193 Nm @ 6,000 | 7,900 | ~220 km/h |
| Suzuki Hayabusa | liquid-cooled DOHC I4 | 1,298 cc | 173 hp @ 9,800 | 138 Nm @ 7,000 | 10,500 | ~228 km/h |
| GM Ecotec 2.0T | turbo DI DOHC I4 (LNF) | 1,998 cc | 260 hp @ 5,300 | 353 Nm @ 2,000 | 6,300 | ~235 km/h |

### VW Type 1 Beetle family (all ten Beetle variants)

The RR layout and four-speed transaxle stay; swap ids carry a `-beetle` suffix
so they cannot land in the 126, Golf or Cinquecento. V-max estimates are
trimmed to the high-drag Beetle body, so they are lower than the same engines
in a Golf.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| VW Type 4 2.0 | air-cooled injected flat-four (411/412, 914) | 1,971 cc | 99 hp @ 5,000 | 157 Nm @ 3,500 | 5,200 | ~160 km/h |
| Porsche 912 / 356 | twin-carb air-cooled flat-four (616) | 1,582 cc | 90 hp @ 5,800 | 122 Nm @ 3,500 | 6,100 | ~150 km/h |
| Subaru EJ22 | water-cooled SOHC 16V flat-four | 2,212 cc | 135 hp @ 5,800 | 190 Nm @ 4,800 | 6,200 | ~182 km/h |
| Subaru EJ25 | water-cooled DOHC 16V flat-four | 2,457 cc | 165 hp @ 5,600 | 220 Nm @ 4,000 | 6,500 | ~192 km/h |
| VW 1.8T 20V | turbo DOHC 20V I4 (EA113 AUQ) | 1,781 cc | 180 hp @ 5,500 | 235 Nm @ 1,950 | 6,800 | ~195 km/h |
| Suzuki Hayabusa | liquid-cooled DOHC I4 | 1,298 cc | 173 hp @ 9,800 | 138 Nm @ 7,000 | 10,500 | ~202 km/h |
| Mazda 13B | two-rotor Wankel (654 cc × 2) | 1,308 cc | 160 hp @ 6,500 | 180 Nm @ 4,000 | 9,000 | ~200 km/h |

### Land Cruiser 40 Series — petrol FJ40s (3 swaps)

Petrol engines only: the FJ40 F, 2F and 1979+ FJ40 share one body, one
palette and the H42/three-speed gearbox; only engine, mass and tuned drag
change. The EFI 3F-E and 1FZ-FE prime and cut the choke.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Toyota 3F | OHV carburetted inline-six | 3,955 cc | 155 hp @ 4,000 | 303 Nm @ 2,000 | 4,600 | ~135 km/h |
| Toyota 3F-E | EFI OHV inline-six | 3,955 cc | 155 hp @ 4,000 | 298 Nm @ 3,000 | 4,800 | ~137 km/h |
| Toyota 1FZ-FE | DOHC 24V EFI inline-six | 4,476 cc | 212 hp @ 4,600 | 373 Nm @ 3,200 | 5,600 | ~150 km/h |

### Land Cruiser 40 Series — diesel BJ40/BJ50 (5 swaps)

Diesel engines only — no petrol conversion can reach a B-series chassis.
All are compression-ignition with glow-plug starts, knock and no choke,
flooding or ignition crackle; the 13B-T and 14B-T add turbo spool.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Toyota 2B | IDI OHV diesel four | 3,168 cc | 92 hp @ 3,600 | 215 Nm @ 2,200 | 3,600 | ~110 km/h |
| Toyota 3B | IDI OHV diesel four | 3,432 cc | 90 hp @ 3,500 | 217 Nm @ 2,000 | 3,600 | ~112 km/h |
| Toyota 13B-T | turbo DI diesel four | 3,432 cc | 130 hp @ 3,400 | 294 Nm @ 2,000 | 3,600 | ~120 km/h |
| Toyota 14B-T | turbo DI diesel four | 3,661 cc | 140 hp @ 3,400 | 333 Nm @ 1,800 | 3,600 | ~125 km/h |
| Toyota 2H | IDI OHV diesel six | 3,980 cc | 105 hp @ 3,500 | 240 Nm @ 1,800 | 3,600 | ~115 km/h |

### Oldsmobile Delta 88 family (any Town Sedan / Holiday / W-33)

The 1968 full-size Olds keeps its THM400 three-speed automatic and 2.73 axle;
each conversion retunes weight bias only. Power and torque are period gross
ratings; installed mass, v-max and acceleration are game estimates, marked ~.

| Swap | Configuration | Displacement | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|---|
| Oldsmobile 5.7 Diesel | diesel OHV V8 (LF9) | 5,736 cc | 120 hp @ 3,600 | 298 Nm @ 1,900 | 3,600 | ~122 km/h |
| Cadillac 500 | OHV V8 | 8,194 cc | 400 hp @ 4,400 | 746 Nm @ 3,000 | 5,000 | ~201 km/h |
| Buick 455 Stage 1 | OHV V8 | 7,456 cc | 360 hp @ 4,600 | 691 Nm @ 2,800 | 5,500 | ~196 km/h |
| Chrysler 426 Hemi | OHV V8 (Street Hemi) | 6,981 cc | 425 hp @ 5,000 | 664 Nm @ 4,000 | 6,000 | ~204 km/h |
| Chevrolet LS3 6.2 | OHV V8, EFI | 6,162 cc | 430 hp @ 5,900 | 575 Nm @ 4,600 | 6,600 | ~205 km/h |

Audio follows the hardware: the BMW's triple runs at 1.5 pulses/rev with a
geared starter whine, the four-cylinder motorcycle and Honda motors rev high
and sing brighter, the pushrod VW boxer keeps the older direct-drive starter,
and the Subaru's flat-four has its own harmonic fingerprint. On the Golf side
the 1.8T and 2.0 TSI add boost character, the six-cylinder VR6 fires three
times per revolution, and the B16A carries Honda's high-rev VTEC fingerprint.
On the Beetle side the Type 4 and 912 boxers keep the direct-drive starter,
the Subarus and the 1.8T wind up on geared ones, and the rotary's two rotors
fire twice per eccentric-shaft revolution with a high, clear whine instead of
piston clatter.
In the Polonez family the Rover K and C20XE sing as high-rev sixteen-valvers,
both six-cylinder swaps fire three times per revolution with different harmonic
fingerprints, and the M111 Kompressor has a belt-driven whine that climbs with
crank speed instead of a turbo's load-dependent spool and blow-off. In the
Cinquecento family the B16A keeps its VTEC howl, the EJ25 its flat-four order,
and the two superbike fours their 10,500 / 14,000 rpm scream. The Mini's K20A2
and B16A sing with their own VTEC harmonic stacks, while the R1 howls to a
13,750 cut. In the Cappuccino family the Hayabusa sings at 10,500 while the
LNF Ecotec adds turbo spool and a 6,300 cut to the little roadster. In the
40 Series the 3F stays a carburetted pushrod six, the 3F-E and 1FZ-FE prime
and sing at their higher cuts, and every diesel swap knocks at 2/rev with a
glow-plug start — the turbo diesels add a low spool on top of the clatter.

## Visual tuning

The TUNING tab fits transparent overlays from `Assets/tuning/` over the
painted sprite. The Fiat 126 family gets six bolt-ons in four slots; the FSC
Star gets a flatbed body and the Żuk A-13/A-13M/A-03 a camping tent. Parts in one slot are
alternatives, parts in different slots can be combined. They are cosmetic only
— no handling or engine changes.

| Slot | Parts |
|---|---|
| Front | Front grille (`trunk grils.png`) |
| Rear glass | Rear-window louver |
| Roof | Roof spoiler, roof spoiler II |
| Rear wing | Rear lip spoiler (`back spioler.png`), Mini Integrale wing |
| Body (Star) | Flatbed (`FSC Star 25 flatbed.png`) |
| Camp (Żuk A-13 / A-13M / A-03) | Camping tent (`FSC Zuk tent.png`) |

WING and ROOF are painted: their white fill takes the current RGB body color
while their black outlines stay as drawn, and they follow the sliders live.
Source filenames are kept verbatim, including the original typos, so the
assets can be replaced without changing code. The fitted combination is saved
in the registry and applied to the car in DriveScene.

## Performance parts

The build studio's **TIRE** and **PERF** tabs (the customs shop in career)
fit functional parts. Like engine swaps, they are pure transformations of the
chosen variant (`src/data/mods.js`) and reach `CarPhysics`, `EngineSound`, the
spec sheet and the class checker through one pipeline: base car → swap →
performance parts → fitted aero overlays. `buildVariant()` is that pipeline;
`od.mods` and the `modsCode` field in saved builds keep selections stable, and
parts that do not fit a newly chosen car or engine are dropped automatically.

Everything fitted is **per car**: paint (RGB, trim), engine swap, tuning
overlays and performance parts are stored on the specific car they were
applied to and never migrate onto another. `src/data/carSetups.js` keys each
roster model's setup by its stable id under `od.carSetups` (session) and
`od.carSetups.v1.{sandbox,career}` (localStorage); an untouched car is stock,
and switching cars saves your work on one and restores what that car already
had on the other. `od.color` / `od.customHex` / `od.trim` / `od.swapId` /
`od.tuning` / `od.mods` still mirror the currently selected car for
DriveScene.

| Slot | Parts | Effect |
|---|---|---|
| Tires (set) | Sport, semi-slick track, wet | Grip, cornering stiffness, rolling resistance; temperature and wear per axle |
| Per-corner tires | FL / FR / RL / RR, each sport / track / wet | A mixed set; each corner warms, wears and grips independently |
| Brakes | Sport pads, race pads | Pedal gain, brake bias, heat build-up and fade |
| ABS | Road, race | Pulses just below lock per wheel, stops shorter, keeps steering under hard braking |
| Traction control | Road, race | Cuts drive at ~88% / 98% of the driven wheels' grip; no wheelspin |
| Diff | 1-way, 2-way LSD | Real per-wheel torque transfer from a slipping wheel to the one with grip |
| Engine | Stage 1 / 2 ECU (injected only), sport cam (vintage) | Torque, torque peak, hp/kw and rev limit |
| Induction | Small / large turbo, belt-driven supercharger | Load- and rpm-dependent boost with spool lag; engine audio spools, whines and blows off |
| Nitrous | Small / large bottle | Hold `N` at wide throttle for a consumable shot added *inside* the grip limit |
| Gearing | Short, tall, close-ratio | Final drive and individual ratios; simulated v-max follows |
| Weight | Lightweight panels, stripped-out | −45 / −90 kg, feeds load transfer, braking and acceleration |

Tires are stateful (`src/physics/TireModel.js`): a cold semi-slick gives only
~60% of its hot grip, warms from speed, slip angle and brake work, and wears
faster when sliding. Wet tires gain on grass, mud and dirt but give up dry
grip. Brake fade builds with pedal work and speed and recovers with airflow.
Boost multiplies the torque curve through a spool state — a small turbo comes
on early, a large one lags until it has revs, and a supercharger is there from
idle but bleeds at the limiter; `engineLoad()` sees the same state, so the
synthesized spool, whine and blow-off follow the hardware. Nitrous is a timed
shot added at the wheels before the friction-circle caps, so it cannot invent
traction; the bottle drains while firing and refills for a new build or a
restarted run/event — a mid-run checkpoint `R` does not refill it.
The HUD shows tire temperature/wear, brake condition, boost pressure and the
nitro bottle while those parts are fitted.

Per-corner tires or a diff or driver aid activate a per-wheel layer
(`src/physics/CarPhysics.js`): four `TireModel`s (FL/FR/RL/RR) with separate
load (lateral transfer), slip angle, compound grip and warm-up/wear; per-wheel
longitudinal caps inside each friction circle; `splitWheelForce()` implements
open-diff equal sharing vs LSD surplus transfer to the wheel with grip; ABS
clips and pulses each wheel's brake below lock (a wheel can still lock without
it, losing braking); TC trims total drive to a fraction of total driven grip;
left/right drive and brake imbalance adds yaw moment. Stock cars and cars
without those parts keep the original axle-level model bit-for-bit. The cosmetic wings and spoilers
from the TUNING tab now carry real downforce (v² load, split front/rear) and
extra drag — the flatbed and the tent stay purely visual. Unmodified cars keep the
original fixed-grip constants, so all published specs and gearbox tables are
unchanged.

Class checks use the built car: a remapped Cappuccino no longer qualifies for
the stock 70 hp class, and stripped or swapped machines are checked on their
actual mass and power. In career each part has a price in `UPGRADE_PRICES` and
must be bought at the customs shop before it can be driven.

## Gearing

All wheeled cars use **documented production ratios**; none are generic
placeholders. Only drag area (`cda`) is trimmed so simulated top speeds match
the published figures, instead of inventing gear ratios to force the number.
The C2P and C4P are the exceptions: period sources confirm their four-speed
plus reverse gearboxes and published speeds, but not individual ratios, so
their sets are estimates marked `~` and the limiters enforce the published
speeds. The C4P's 1.5:1 off-road reducer is also an estimate. The FSC Stars
have a documented 7.17 rear axle and five-speed box but no published gear
ratios, so their gearsets are marked `~`. The FSC Star has no electronic
governor; `cda` is left as-is, so stock speed can drift past the published
72 km/h and performance parts can take it further. The Żuk is the opposite
case: the FSC Lublin owner's manuals publish every gear and both axle ratios
(5.125 for the early three-speed, 4.777 for the late four-speed), so its
gearsets are documented rather than estimated.

| Model | Gear ratios | Final drive | Source |
|---|---|---|---|
| Fiat 126 / 126p (594, 652) | 3.25 / 2.067 / 1.30 / 0.872 (R 4.024) | 8/39 = 4.875 | centoventisei.it data sheet |
| Fiat 126 Bis (704) | same (R 4.024) | 9/39 = 4.333 | centoventisei.it data sheet |
| VW Golf 1.1 | 3.454 / 2.055 / 1.350 / 0.960 (R 3.167) | 4.570 | motor-car.net Mk1 data sheet · 020 reverse tooth counts |
| VW Golf 1.5 | 3.45 / 1.94 / 1.29 / 0.97 (020 GC, R 3.167) | 3.89 | Mk1 Golf Owners Club gear-ratio guide |
| VW Golf GTI 1.6 / Cabriolet | 3.45 / 2.12 / 1.44 / 1.13 / 0.91 (020 FM/FD/FK, R 3.167) | 3.89 | Mk1 Golf Owners Club gear-ratio guide |
| VW Golf GTI 1.8 | same close-ratio set (020 2H, R 3.167) | 3.94 | Mk1 Golf Owners Club gear-ratio guide |
| VW Beetle 1100 / 1200 | 3.60 / 1.88 / 1.22 / 0.89 (R 4.63) | 4.375 (8×35, AA) | Cool Air VW gearbox codes · dubberware ratio table |
| VW Beetle 1300 / 1302 | 3.80 / 2.06 / 1.32 / 0.89 (R 3.88) | 4.375 (AB / AM) | Cool Air VW gearbox codes · dubberware ratio table |
| VW Beetle 1302 S / 1500 Cabriolet | 3.80 / 2.06 / 1.32 / 0.89 (R 3.88) | 4.125 (8×33, AH / AC) | Cool Air VW gearbox codes · TheSamba ratio threads |
| VW Beetle 1303 S / 1303 Cabriolet / 1600 / 1600i | 3.80 / 2.06 / 1.32 / 0.89 (R 3.88) | 3.875 (8×31, AS / AT) | Cool Air VW gearbox codes · VW Newsroom 1303 data |
| Syrena Sport / Syrena 100 | 3.90 / 2.357 / 1.474 / 0.958 (R 7.50, early unsynchronised box) | 4.875 | Glinka, *Naprawa Samochodów Syrena* · Polish Wikipedia |
| Suzuki Cappuccino EA11R / EA21R 5MT | 3.478 / 2.021 / 1.352 / 1.0 / 0.790 (R 3.260) | 5.125 | Suzuki factory brochure · Cappuccino Owners Register |
| Suzuki Cappuccino EA21R 3AT | 2.727 / 1.536 / 1.000 (R 2.222) | 4.625 | Suzuki factory brochure · carfromjapan spec sheet |
| Trabant 601 | 4.08 / 2.32 / 1.52 / 1.103 (R 3.83) | 4.33 | Sachsenring *Betriebsanleitung Trabant 601* |
| FSO Polonez 1300 | 3.778 / 1.944 / 1.307 / 1.0 (R 3.867) | 4.30 | FIA homologation 656 · Żuk/Polonez workshop manual |
| FSO Polonez 1500 | 3.778 / 1.944 / 1.307 / 1.0 (R 3.867) | 4.10 | FIA homologation 656 · Żuk/Polonez workshop manual |
| FSO Polonez 1500 X | 3.778 / 1.944 / 1.307 / 1.0 / 0.880 (R 3.867) | 4.30 | English Wikipedia (1500 X) · FIA homologation 656 |
| FSO Polonez 2000 | 3.778 / 1.944 / 1.307 / 1.0 / 0.880 (R 3.244) | 4.10 | FIA homologation 657 · Żuk/Polonez workshop manual |
| Mini Cooper Mark I (997 / 998 / S 970 / S 1071) | 3.200 / 1.916 / 1.357 / 1.0 (R 3.200) | 3.76 | Mini gearbox master list · minimania A-type catalogue · Classic Mini archive |
| Mini Cooper Mark I S 1275 | 3.200 / 1.916 / 1.357 / 1.0 (R 3.200) | 3.44 | Classic Mini DIY archive (austinminiwebsearch.com) |
| Fiat 500 N / D / F / Abarth 595 | 3.70 / 2.067 / 1.30 / 0.875 (R 5.14; N/595 estimated) | 8/41 = 5.125 | Fiat customer-service sheets · Bacci Romano tables · motor-car.net |
| Fiat 500 Sport / 500 R | 3.70 / 2.067 / 1.30 / 0.875 (R ~5.14 / 4.024) | 8/39 = 4.875 | Fiat customer-service sheet (500 R) · Italian Wikipedia |
| Fiat Abarth 695 SS | 3.70 / 2.067 / 1.30 / 0.875 (R ~5.14) | 4.333 | motor-car.net Abarth 595/695 data sheet |
| Ferrari F40 | 2.77 / 1.71 / 1.23 / 0.96 / 0.77 (R 3.179) | 2.90 | Ferrari F40 technical manual (RM overall 9.220) |
| Toyota Prius XW10 | single planetary (eCVT), reverse by MG2 | ~3.905 | eCRoTech power-split device · Toyota Hybrid System data |
| GM EV1 | single-speed reduction, reverse by motor | 10.946 | V212 EV1 archive · GM EV1 technical specifications |
| Toyota Land Cruiser FJ40 (F) | 2.757 / 1.691 / 1.0 (3-speed, R 3.676) | 4.11 · transfer 1.0 / 2.313 | Toyota 40 Series transmission tables · Marks 4WD / ih8mud |
| Toyota Land Cruiser FJ40 | 3.555 / 2.292 / 1.410 / 1.0 (H42, R 4.271) | 4.11 · transfer 1.0 / 1.959 | Toyota 40 Series transmission tables · Marks 4WD / ih8mud |
| Toyota Land Cruiser FJ40 (1979+) | 3.555 / 2.292 / 1.410 / 1.0 (H42, R 4.271) | 3.70 · transfer 1.0 / 1.959 | Toyota 40 Series transmission tables · Wikipedia J40 timeline |
| Toyota Land Cruiser BJ40 | 3.555 / 2.292 / 1.410 / 1.0 (H42, R 4.271) | 4.56 · transfer 1.0 / 1.959 | Toyota 40 Series transmission tables · off-road.com diesel axle |
| Toyota Bandeirante (BJ50) | 4.84 / 2.61 / 1.51 / 1.0 / 0.84 (H55F, R 4.84) | 4.56 · transfer 1.0 / 1.959 | off-road.com transmission table · Toyota Bandeirante history |
| C2P | ~3.6 / 2.1 / 1.35 / 1.0 (R ~4.0) | ~5.4 · ~0.22 m sprocket | 4+1 gearbox and 40 km/h published; ratios estimated for the game |
| C4P | ~3.8 / 2.2 / 1.4 / 1.0 (R ~4.2) | ~6.1 · reducer 1.0 / ~1.5 | 4+1 gearbox, reducer and 30–35 km/h published; ratios estimated |
| FSC Star 25 / 27 | ~5.0 / 2.85 / 1.75 / 1.15 / 0.95 (R ~5.5) | 7.17 (Star 25 published; ~ for the 27) | Polish Wikipedia (5-speed unsynchronised), bezpiecznapodroz.org (axle, tires, 72 km/h); ratios estimated |
| FSC Żuk A-05 | 3.115 / 1.772 / 1.0 (R 3.7388) | 5.125 (41:8) | FSC Lublin *Instrukcja obsługi Żuk* (1976) |
| FSC Żuk A-13 | 3.752 / 2.372 / 1.482 / 1.0 (R 3.752) | 4.777 (43:9) | FSC Lublin *Instrukcja obsługi Żuk* (1994, A13.2) |
| Peel P50 | ~3.6 / 2.2 / 1.4 (no reverse) | ~8.0 chain | 3-speed production box and no reverse; final drive and ratios not published, ~ estimates |
| Peel P50 (2010 revival) | CVT ~3.0 / 1.0 (+ reverse) | ~8.0 | CVT; ratio not published, ~ estimate |

The Land Cruiser's 1.959 low range is the 1975–80 one-piece H42 transfer case;
the earlier 3-speed cars used 2.313 and the later split cases 2.276.
The ordinary 850/997 Mini box was 3.627 / 2.172 / 1.412 / 1.0; the Cooper
used the close-ratio set above. The Polonez's optional early 5-speed added
0.880 (later revised to 0.803); the 1300 and the 1500 X used a 4.30 final
drive, while the base 1500 used 4.10. Both five-speed cars use the early
0.880 overdrive (later revised to 0.803); the 2000's exact axle is not
published, so the game uses the 4.10 of the contemporary four-cylinder cars.
The 126's
redline speeds in gears 1–3
(32 / 51 / 80 km/h) line up with the published 30 / 50 / 80, and the Sport
used the Syrena 100 gearbox. Reverse ratios are the gearbox input-to-output
figures (final drive applied separately in the sim); the F40's 3.179 is its
workshop-manual overall 9.220 divided by the 2.90 final drive and its 1.333
reverse idler. Prius and EV1 have no reverse gear at all — the inverter simply
runs the motor backwards through the same single reduction.

## Validation

`test/sim.mjs` runs the physics + autopilot headlessly in Node (no browser);
`test/colors.mjs` validates the paint registry (ids, palettes, trims, defaults);
`test/audio.mjs` checks the engine firing profiles and the cold-start model
(cranking speed, flooding/clearing, the uneven catch and choke taper);
`test/audio-graph.mjs` runs every synthesis path through a mock AudioContext so
node scheduling and per-frame automation are exercised without a browser;
`test/customs.mjs` checks all fifty-three swaps across eleven families and the full-RGB color resolver;
`test/hybrid.mjs` validates EV launch, engine start/stop, regen, SoC bounds,
bounds and an eCVT autopilot lap; `test/tuning.mjs` validates the
bolt-on parts, slots and their source assets; `test/builds.mjs` checks the
saved-build slots with a fake storage (round-trip, isolate, delete, corrupt
save); `test/mods.mjs` checks the functional performance parts — registry and
codes, sanitization, the shared build pipeline, tire warm-up/wear, brake fade,
turbo spool, nitrous drain/grip limits, per-corner tires, ABS, traction
control, LSD torque transfer, aero load and gearing trade-offs;
`test/walk.mjs` validates the on-foot model,
its three humie assets and the scene wiring:

```
npm run colors         # paint registry integrity check
npm run audio          # engine firing-rate / character check
npm run audio:graph    # Web Audio graph smoke test (starts, cranks, catches)
npm run tires          # tire audio graph / slip + surface response check
npm run roster         # country/brand/model tree integrity check
npm run beetle         # Type 1 family: sprite sharing, gearsets, RR layout, drivability
npm run landcruiser    # 40 Series family: five variants, gearsets, fuel-specific swaps
npm run star           # FSC Star family: specs, diesel start, flatbed, truck class, drivability
npm run zuk            # FSC Żuk family: documented gear/axle ratios, paints, tent, diesel, drivability
npm run customs        # engine-swap specs/physics/audio + RGB paint checks
npm run hybrid         # eCVT start/stop, motor, regen, SoC bounds, AI lap
npm run tuning         # bolt-on part registry + slot/asset checks
npm run mods           # performance parts: codes, build pipeline, tire/brake/aero physics
npm run walk           # on-foot model, sprint, torso/legs colors + wiring
npm run builds         # saved-build slots: save/load/delete/corrupt-save
npm run jobs           # work board: routes, condition payouts, ledger, old-save migration
npm run world          # scenery / road-network integrity check
npm run water          # lake/harbour body queries + wake/spray cadence
npm run elevation      # hills, deck layering, slope physics, ramp launch + landing
npm run traffic        # AI traffic: random fleet/seed, junction routes, gaps, braking, LOD, contacts
npm run contact        # capsule overlap, contact lever arm and mass-split impulse shares
npm run traffic:audio  # one shared traffic audio bed, distance roll-off and mute
npm run crash:audio    # graded impact layers + tangential scrape bed (mock AudioContext)
npm run sim            # 90 s autopilot laps, model 1 (126p 652)
npm run steering       # critically damped steering: ease-in, centring, frame rate
npm run awd            # 4WD split, transfer case and grass-traction checks
npm run tracked        # clutch-brake steering, pivot turn, track audio + AI lap
npm run halftrack      # steered axle + rear belts, reducer, both audio beds, AI lap
node test/sim.mjs 5 60 # model index (5 = Syrena 100), seconds
$env:STRAIGHT='1'; node test/sim.mjs 4   # top-speed check vs published
$env:TRACE='1'; node test/sim.mjs 1 70   # 2 Hz position trace
```

Model indices: 0/1/2 = Fiat 126 family, 3 = Cappuccino EA11R, 4 = Syrena Sport,
5 = Syrena 100, 6 = Trabant 601, 7 = FSO Polonez 1500, 8 = Cooper 997cc,
9 = Fiat 500 N, 10 = Ferrari F40, 11 = Toyota Prius XW10, 12 = GM EV1,
13 = Toyota Land Cruiser J40, 14 = C2P tracked tractor, 15 = C4P half-track,
16/17/18/19/20 = VW Golf Mk I (1.1 / 1.5 / GTI 1.6 / GTI 1.8 / Cabriolet),
21 = FSO Polonez 1300, 22 = FSO Polonez 2000, 23 = FSO Polonez 1500 X,
24/25/26/27/28/29 = Fiat 500 Sport / D / F / R, Abarth 595 / 695 SS,
30/31/32/33 = Cooper 998 / S 970 / S 1071 / S 1275 cc (the extra Polonezes,
Cinquecentos and Coopers are appended after the original slots so earlier saved
indices stay valid), 34/35 = Cappuccino EA21R 5MT / 3AT,
36/37/38/39/40/41/42/43/44/45 = VW Type 1 Beetle (1200 / 1300 / 1302 /
1302 S / 1303 S / 1303 Cabriolet / 1500 Cabriolet / 1600 / 1600i / 1100),
46 = Toyota Land Cruiser BJ40, 47 = FJ40 F, 48 = FJ40 1979+, 49 = BJ50
Bandeirante, 50/51 = FSC Star 25 / Star 27, 52 = locked swap teaser (not listed
in the build studio).

All drivable models lap the test ring with 0% off-track and 0 grinds
(Fiats 30.57 / 30.35 / 30.43 s, Cappuccino 34.5 s, Syrenas 30.42 / 31.49 s,
Trabant 30.07 s, Polonez 1500 35.92 s, Mini 34.43 s, 500 N 31.64 s,
F40 33.99 s, Prius 37.11 s, EV1 37.84 s, J40 37.69 s, C2P 67.3 s, C4P 56.6 s,
Golfs 33.08 / 37.93 / 32.63 / 32.38 / 32.63 s, Beetles 44.15 / 41.07 /
40.24 / 38.26 / 37.89 / 38.89 / 41.61 / 38.72 / 38.45 / 47.63 s,
Polonez 1300 34.78 s,
Polonez 2000 34.38 s, Polonez 1500 X 34.87 s, 500 Sport 30.77 s,
500 D 30.96 s, 500 F 30.98 s, 500 R 30.48 s, Abarth 595 38.64 s,
695 SS 39.89 s — the two interwar tractors are slow but never
leave the ring). Straight-line
top speeds: Fiats 104.7 / 110.1 / 115.3
(published 105 / 110 / 115), Cappuccino 137.2 (137; EA21R 5MT/AT also 137.2), Syrena Sport 125.0
(125), Syrena 100 100.0 (100), Trabant 100.2 (100), Polonez 1500 144.3 (145),
Mini 136.8 (137), Cooper 998 138.0 (138), S 970 142.6 (143), S 1071 147.9
(147), S 1275 159.5 (159), 500 N 85.0 (85), 500 Sport 105.5 (105),
500 D 95.9 (95), 500 F 95.8 (95), 500 R 101.1 (100), Abarth 595 118.9 (120),
695 SS 139.6 (140), F40 323.4 (324 claimed; independent
tests measured 315-321), Prius 159.8 (160 governed), EV1 128.9 (129 governed),
J40 130.8 (~130), C2P 40.0 (40 road / 20 cross-country governed),
C4P 30.6 (30–35 published), Golfs 139.8 / 150.1 / 181.6 / 186.5 / 174.8
(140 / 150 / 182 / 187 / 175), Polonez 1300 139.4 (140), Polonez 2000 175.0
(175), Polonez 1500 X 154.5 (155), Beetles 115.5 / 125.8 / 125.2 / 134.5 /
134.8 / 129.7 / 126.1 / 134.6 / 131.6 / 100.0 (115 / 125 / 125 / 135 / 135 /
130 / 126 / 135 / 132 / 100). The Cappuccino reaches
100 km/h in ~9.4 s (published ~8.5);
the Prius takes ~12.5 s (published 13.4), the EV1 ~9.3 s (published ~8.9).
The J40 reaches 100 km/h in ~11.4 s against a published road-test ~16 s: the
simple torque curve flatters the big six's low-rpm pull, the one place the
game model diverges noticeably from the real car.

## Layout

```
index.html            entry point
vendor/phaser.min.js  Phaser 3 (local copy)
src/main.js           game config
src/data/cars.js      roster + specs + physics tuning + paint palettes
src/data/swaps.js     fifty-three researched swaps (six 126, five Golf, five Polonez, four 500, three Mini, three Cappuccino, seven Beetle, three LC petrol, five LC diesel, five Oldsmobile, seven Żuk) + variant builder
src/data/tuning.js    bolt-on part registry + model-scoped slots + selection codes
src/data/buildSlots.js three localStorage build slots (pure, injectable store)
src/data/career.js    career profile, prices, classes, event book and awards
src/data/jobs.js      repeatable paid work: routes, condition payouts, validation
src/data/hybrid.js    reusable hybrid/eCVT config presets + key contract
src/data/humie.js     walker color presets + stable id/hex resolver
src/paint.js          bakes a palette/RGB color + optional trim into each sprite
src/data/track.js     test ring centerline, checkpoints, surface queries
src/data/elevation.js  hills, elevated road decks, ground/slope queries for the zone
src/data/port.js       east harbour geometry, decks, surfaces, stacks, query helpers
src/data/water.js      lake/harbour body queries, wake + spray cadence for effects
docs/port-concept.svg  to-scale district plan (generated by docs/port-sketch.mjs)
docs/port-assets.svg   bulker + container sprite concept (docs/port-assets-sketch.mjs)
src/physics/VerticalDynamics.js  shared z / air time / landing for all drivetrains
src/physics/          CarPhysics (semi-sim), TrackedPhysics (clutch-brake),
                      HalfTrackPhysics (steered axle + rear belts),
                      Autopilot, HybridDrive (eCVT), Walker (on foot),
                      contact.js (capsule collision + mass-split impulse)
src/audio/EngineSound.js  per-engine synthesized engines + motor whine
src/audio/TireSound.js    synthesized tire roar, rumble and squeal
src/audio/TrackSound.js   synthesized link clatter, grousers, steering brake
src/audio/distance.js     listener-distance roll-off for vehicle sounds
src/audio/TrafficSound.js  one shared synthesized bed for nearby AI traffic
src/audio/CrashSound.js   one shared graded impact / scrape bed for collisions
docs/starter-sound-research.md  real starter acoustics → synthesis notes
docs/hybrid-powertrain.md  hybrid config reference + integration notes
docs/tracked-vehicles.md  tracked config reference + integration notes
docs/half-tracks.md   half-track config reference + sprite handoff notes
docs/vw-golf-mk1-research.md  Mk1 specs, gearsets, paint codes → game model
docs/vw-type1-beetle-research.md  Type 1 specs, transaxle codes, paint codes → ten variants
docs/polonez-research.md  four Polonez engines, gearing and paint research
docs/fsc-star-research.md Star 25/27 specs, gearbox/axle and source conflicts → game model
docs/fsc-zuk-research.md  Żuk A-05/A-13 specs, manual gearbox/axle ratios, paints and tent → game model
src/scenes/           Preload, Configurator, Drive
src/ui/               shared UI kit: tokens, primitives, standalone demo
ui-kit.html           standalone showcase for the UI kit (open in a browser)
test/sim.mjs          headless physics/autopilot validation
test/steering.mjs     headless steering-response validation
test/awd.mjs          headless 4WD / transfer-case validation
test/tracked.mjs      headless clutch-brake / pivot / track-audio validation
test/halftrack.mjs    headless half-track / reducer / dual-audio validation
test/star.mjs         headless Star family / diesel / flatbed / truck-class validation
test/zuk.mjs          headless Żuk family / gearbox and axle ratios / paint / tent / drivability validation
test/elevation.mjs    headless hill / bridge / ramp-launch validation
test/port.mjs         headless harbour / deck / route validation
test/water.mjs        headless lake/harbour water queries + effect cadence
test/port-stress.mjs  headless throughput / long-run / ramp / traffic stress pass
test/colors.mjs       headless paint-registry validation
test/roster.mjs       headless hierarchy validation
test/beetle.mjs       headless Type 1 family validation
test/customs.mjs      headless engine-swap + RGB validation
test/hybrid.mjs       headless hybrid powertrain validation
test/tuning.mjs       headless bolt-on part validation
test/builds.mjs       headless saved-build slot validation
test/walk.mjs         headless on-foot model / asset / wiring validation
test/traffic.mjs      headless AI traffic / path / behaviour / timing validation
test/contact.mjs      headless capsule overlap / lever arm / mass split validation
test/traffic-audio.mjs  headless shared traffic audio bed validation
test/crash-audio.mjs    headless graded collision audio / scrape validation
Assets/humie/         still body + two leg frames for the on-foot sprite
Assets/tuning/        six transparent 640x480 bolt-on overlays for the 126, plus the Żuk tent
Fiat 126.png          top-down line-art sprite (front faces left)
VW Golf Mk I.png      drivable hatchback sprite (1.1 / 1.5; front faces left)
VW Golf Mk I GTi.png  drivable GTI hatchback sprite (front faces left)
VW Golf Mk I Cabrio.png drivable Cabriolet sprite (front faces left)
VW Type 1 Beetle.png  drivable 1100 sprite (front faces left)
VW Type 1 Beetle 1300.png drivable 1200 / 1300 sprite
VW Type 1 Beetle 1303.png drivable 1302 / 1302 S / 1303 S / 1600 / 1600i sprite
VW Type 1 Beetle 1303 Cabriolet.png drivable Karmann Cabriolet sprite
VW Type 1 Beetle 1500 Cabriolet.png drivable Karmann Cabriolet sprite
SFO Syrena Sport.png  drivable sprite (filename typo: FSO)
FSO Syrena 100.png    drivable sprite
Suzuki Cappuccino.png drivable sprite (shared by all three EA11R / EA21R variants)
Trabant 601.png       drivable sprite
FSO Polonez.png       drivable sprite (shared by all four Polonez variants)
Morris Mini Cooper.png drivable sprite (shared by all five Mk I Cooper variants)
Fiat Nuova 500.png    drivable sprite
Ferrari F40.png       drivable sprite (front faces left; painted in code)
Toyota Prius XW10.png drivable sprite (first hybrid in the roster)
GM EV1.png            drivable sprite (first battery-electric car)
Toyota Land Cruiser J40.png drivable sprite shared by all five 40 Series variants (first 4WD and first diesel; front faces left)
C2P.png               drivable sprite (first tracked vehicle; front faces left)
C4P.png               drivable sprite (first half-track; front faces left)
FSC Star 25.png       drivable sprite shared by both Star variants (cab + chassis; front faces left)
FSC Zuk A-05.png      drivable sprite for the early Żuk family (shared by A-06B; front faces left)
FSC Zuk A-07.png      drivable sprite for the A-07 towos (front faces left)
FSC Zuk A-13.png      drivable sprite for the late Żuk family (shared by A-03/A-13M; front faces left)
Assets/FSC Star 25 flatbed.png  selectable flatbed body overlay (640x480, same canvas)
Assets/tuning/FSC Zuk tent.png  selectable camping-tent overlay for the Żuk A-13/A-13M/A-03
texture trim.png      optional tricolor paint-trim overlay (640x480, alpha)
```

## Data sources

Wikipedia (Fiat 126, FSO Syrena, Syrena Sport, Suzuki Cappuccino, Trabant 601,
FSO Polonez, Ferrari F40, Toyota Prius XW10, Volkswagen Golf Mk1), Volkswagen
Newsroom (Golf I and Beetle/1303 data profiles), Porsche 912/914 spec sheets,
Mazda newsroom 13B data and Subaru EJ tables (Beetle swap donors), Cool Air VW
and dubberware (VW Beetle gearbox codes and transaxle ratios), cricketseed.com / paintref.com
(1949–79 Beetle paint codes), Mk1 Golf Owners Club (020 gearbox ratios),
motor-car.net (Mk1 data sheet), DutchBuild (Mk1 paint codes), auto-data.net (NHW11 specs),
importarchive.com (2001–03 Prius factory paint codes), Toyota UK history and
eCRoTech (Prius Cd and power-split final drive), Wikipedia / AutoZine / V212
EV1 archive (EV1 motor, CdA 0.367 m², 10.946 reduction and 1997 paint codes),
Ferrari's official F40 data, supercars.net (F40
gearset and US-spec sheet), UltimateSpecs (F40 dimensions, mass and tires),
Motor Matchup (F40 43/57 weight split), fastestlaps (F40 performance tests),
carfolio.com, FCA Heritage, autoevolution, Silodrome / Classics
World buying guides, Auta5P, Lane Motor Museum, Suzuki Cappuccino Owners
Register, Carfolio and carfromjapan (EA21R masses and the 3AT axle), Erix7's
Cappuccino paint-code archive (sourced from the 1991 and 1995 dealer
brochures), Toyota's 75-year Vehicle Lineage (40 Series masses and dimensions),
Wikipedia's F/2F, B and H engine pages and Land Cruiser article, Marks 4WD /
ih8mud (H42 gearset, 2.313 / 1.959 low ranges), off-road.com (H55F and B/2B/3B
tables), engine-specs.net and Land Cruiser Heaven (1FZ-FE), Bring a Trailer
(3F-E), LandCruisersForSale 40-series spec sheet and
period FJ40 paint-code lists, Wikipedia / PZInż and Magnuski's *Karaluchy
przeciw panzerom* for the C2P (mass, dimensions, Fiat 122B output, 40/20 km/h
speeds, 4+1 gearbox, side clutches), Wikipedia and Michał Derela's C4P
monograph (3 t mass, 4.7 x 1.9 x 2.35 m, 30–35 km/h, Fiat 122B, 4+1 gearbox
with reducer, 300 mm tracks, 1.47 m centres, drum brakes), centoventisei.it
(Fiat 126 gearbox data), Z. Glinka *Naprawa
Samochodów Syrena* (Syrena gearbox data), Sachsenring *Betriebsanleitung
Trabant 601* (Trabant gearset, via Wikipedia), FIA Historic Database
homologation 5215 and the Żuk/Polonez workshop manual (Polonez gearset),
Polish Wikipedia's BA/AA/AB/2000 engine table and carfolio's 1978 data sheets
(1300 / 1500 power, torque, mass, top speeds and the 1300's 4.30 axle), Auta5P
(1300 bore and stroke, 1500 X output and 155 km/h), FIA homologation 45
(Mini Cooper GT), Classic Mini DIY's Mk I Cooper model archive
(austinminiwebsearch.com: 997/998/970/1071/1275 power, torque, mass, axle and top speed),
Acura News (2002 RSX Type-S K20A2 output and redline), Wikipedia's Honda K
and Yamaha YZF-R1 engine tables and Bennetts' 2004–06 R1 buyer's guide (swap
donor data), Wikipedia's Chevrolet Cobalt SS and GM Ecotec articles (LNF output
and redline), Mini gearbox master
list, Calver
workshop notes and minimania (Mini gearset), Italian Wikipedia *Caratteristiche
tecniche della Fiat Nuova 500* (500 family engine, axle and mass data), Bacci
Romano *Tabella velocità Fiat 500* (gearset), Fiat Group Press and FCA Heritage
(500 N / Sport / D / F outputs and speeds), autobelle.it's 500 D data sheet
(499.5 cc, 3.6 kgm and 42/58 weight split), FCA Heritage's *Six decades of
pure adrenalin: the story of the Abarth 595* (27 hp, 120 km/h), motor-car.net's
*Abarth 595/695* data sheet (gearset; 5.125 axle, 4.333 for the 695 SS),
microcarfan's 595/695 history and Axel Gerstl's 500 R sheet (18 PS, 3.7 mkg),
Autozine, trabant.gr, fastestlaps. Swap specs come from the
BMW Motorcycle Owners Club K75 sheet, Suzuki's GSX1300R archive, Wikipedia's
FIRE / Honda D / Subaru EJ pages, Volkswagen Newsroom's 914 engine table and
motorcyclespecs.co.za. Golf swap specs come from mymotorlist / meksta (EA113
AUQ 1.8T), auto-data.net (Golf IV 1.8T), Wikipedia's Volkswagen petrol-engine
list and EngineDNA (ABF 2.0 16V), VW's CCTA 2.0 TSI technical information
(EA888), Wikipedia's VR6 article and Bar-Tek's VR6 turbo guide, and Honda
Global's B16A technical feature. Polonez swap specs come from Wikipedia's Rover
K-series table and AROnline, Wikipedia / carfolio for the Opel C20XE and C25XE,
BMW M52B28 engine data and EngineDNA, and the Mercedes-Benz Public Archive SLK
200 Kompressor sheet plus Wikipedia's M111 article. The Cinquecento swaps use
Honda Global's B16A feature, Wikipedia's Subaru EJ page (EJ25D 165 hp / 220 Nm),
Suzuki's GSX1300R archive and BMW Motorrad's S 1000 RR launch data (193 hp @
13,000 / 112 Nm @ 9,750 / 59.8 kg). The FSC Lublin Żuk owner's manuals (1976 and 1994 editions) supply the Żuk
gearbox and axle ratios. Gearing is the documented
production hardware; drag
areas are tuned to match published top speeds (and, for swaps, the simulated
game speeds). This is a game model, not a factory service manual.
