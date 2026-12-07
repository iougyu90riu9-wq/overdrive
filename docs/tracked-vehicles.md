# Tracked vehicles — config reference

`src/physics/TrackedPhysics.js` is a second drivetrain model alongside
`CarPhysics`. A model opts in with `physics.type: 'tracked'`; the drive scene,
autopilot, HUD, paint shop and saved builds need no vehicle-type flag of their
own. The C2P artillery tractor is the first entry. Half-tracks (steered front
axle plus driven rear belts) use the sibling `HalfTrackPhysics` model described
in `docs/half-tracks.md`.

## Why a separate model

A wheeled car steers by turning front wheels, generating lateral tire forces
at a slip angle, and rotates from the front/rear axle moment arm. A tracked
vehicle has no steered axle. Its two continuous belts resist sideways motion
along their whole contact length, and it turns by changing the *longitudinal*
force on each side. The C2P used clutch-and-brake steering: side clutches
disengage one belt, and a brake then slows it further.

The same public surface as `CarPhysics` is kept (`step`, `reset`, `shift`,
`engineLoad`, `x/y/heading/vx/vy/yaw/speed/vf/gear/rpm/slipF/slipR/wheelspin/
skid`, and the wheel-position aliases), so `Autopilot`, the HUD and skid-mark
code consume either drivetrain unchanged. `drivenWheelPositions()` returns the
four ends of the two contact patches, so the drive scene stamps two dark bands
instead of four round tire prints.

## Steering model

Steering input is the same scalar as the wheeled cars (`-1` left … `+1` right),
smoothed at 2.8 units/s. Positive steer brakes the **right** belt: the left
belt running faster rotates the hull to starboard.

For inside-belt steering fraction `u = |steer|`:

- `clutchSlip = clamp((u - clutchStart) / (1 - clutchStart), 0, 1)` — how far
  the inside clutch is pulled out.
- `brakePressure = clamp((u - brakeStart) / (1 - brakeStart), 0, 1)` — how hard
  the inside brake is applied.

The inside belt's share of engine torque is cut by `clutchCut * clutchSlip`
and handed to the outside belt by `torqueTransfer`. The inside brake force is
`mass * (dragInside * clutchSlip + brakeForce * brakePressure²)`, limited by
that belt's own friction circle. Consequences that fall out of the model:

- A small input declutches but barely brakes: a gentle arc with most of the
  speed kept.
- Full lock brakes one belt to a stop while the other drives: a pivot inside
  the track gauge, with heavy speed scrub.
- Steering under power costs speed, which is why the C2P was slow to manoeuvre
  while towing a gun.

Lateral grip is a single saturating force at the CG (`physics.lateralStiffness`
per m/s of lateral velocity, capped at `0.9 * mu * m * g`), so the hull barely
slides sideways. Rotation is damped separately by `physics.yawDamping` and
`physics.yawDampingQuad`; keeping these lighter than the belt-force moment is
what makes a pivot possible.

## Spec fields

| Field | Meaning | C2P value |
|---|---|---|
| `physics.type` | selects the tracked model | `'tracked'` |
| `physics.trackGauge` | centre-to-centre belt spacing, m | 1.45 |
| `physics.contactLength` | ground contact length, m | 2.1 |
| `physics.sprocketRadius` | effective drive radius, m | 0.22 |
| `physics.inertiaFactor` | yaw inertia as a multiple of mass | 1.6 |
| `physics.cda` | drag area, m² | 3.4 |
| `physics.rollingResistance` | steel-link rolling resistance | 0.045 |
| `physics.lateralStiffness` | lateral force per (m/s) per kg | 45 |
| `physics.yawDamping`, `yawDampingQuad` | rotational scrub, linear/quadratic | 1.5 / 0.2 |
| `physics.softGroundBonus` | grip multiplier on grass/dirt/mud | 0.3 |
| `physics.speedLimit`, `offRoadSpeedLimit` | not applied; no road / cross-country governor | — |
| `physics.steering.{type,clutchStart,brakeStart,clutchCut,brakeForce,dragInside,torqueTransfer}` | clutch-and-brake calibration | see `cars.js` |
| `physics.gears`, `finalDrive`, `reverseRatio` | gearbox, as on wheeled cars | ~3.6/2.1/1.35/1.0 · ~5.4 · ~4.0 |
| `sound.tracks.{linkPitch,clatter,brightness,brakeSqueal}` | track-audio character | 0.14 · 0.8 · 0.35 · 0.75 |

Publication facts for the C2P are marked in `cars.js`; the gearset, final
drive, sprocket size, drag area and steering coefficients are estimates. No
road or cross-country speed-limit governor is applied; published speeds are
reference only.

## Audio

`src/audio/TrackSound.js` is selected instead of `TireSound` for tracked
vehicles. It builds four looping beds with Web Audio only when the vehicle
first rolls:

- **clatter** — a buffer of 16 uneven metallic link strikes, played back at
  `speed / (linkPitch * 32)` so the rate follows track travel, not wheel rpm;
- **rumble** — a low-passed noise bed for hull speed;
- **grouser** — band-passed churn on grass, dirt and mud;
- **brake** — a high-Q band-passed grind driven by `steerBrake`, strongest at a
  pivot, plus a clutch clunk when the steering lever crosses its dead band.

A `bump()` thud covers surface transitions and impacts. No audio assets are
loaded. `npm run tracked` exercises every node path with a mock AudioContext.

## Adding another tracked vehicle

1. Add a spec to `src/data/cars.js` with `physics.type: 'tracked'` and full
   spec-sheet/display fields, then append it to `MODELS` **before** the locked
   teaser so saved build indices stay valid.
2. Add a `ROSTER` entry with an existing or new `BRANDS`/`COUNTRIES` row.
3. Load a 640×480 line-art PNG in `PreloadScene.js` and point `sprite` at its
   key; give it a `PAINT_COLORS`/`PALETTES` set if it needs factory colors.
4. Tune `physics.steering` in `docs/tracked-vehicles.md`
   terms; nothing in the scenes needs a branch beyond the type check already
   in `DriveScene.create()`.
5. Run `npm run tracked`, `npm run roster`, `npm run colors`, `npm run sim`
   and `node test/sim.mjs <index> 90` to check the headless lap.
