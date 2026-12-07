# Half-tracks — config reference

`src/physics/HalfTrackPhysics.js` is the third drivetrain model, between
`CarPhysics` (four tires) and `TrackedPhysics` (two full belts). A model opts in
with `physics.type: 'halftrack'`. The C4P artillery tractor is the first entry.

## The combination

A half-track steers like a truck and pulls like a tractor:

- **Steered front axle** — a slip-angle tire model with speed-sensitive lock,
  cornering stiffness and a front-axle friction circle. It carries 40% of the
  weight (`physics.frontWeight`) and brakes, but is not driven.
- **Driven rear belts** — the engine turns two sprockets through a gearbox and
  final drive. Each belt has its own grip cap, a lateral scrub force along the
  contact length, rolling resistance and a drum brake.
- **Track-brake assist** — beyond `steering.assistStart`, the inside belt is
  partially declutched and braked, tightening the turn at the cost of speed.
  The front axle remains the primary steering input, so the assist is much
  milder than the C2P's full clutch-and-brake system.
- **Off-road reducer** — `physics.transferCases` gives the C4P a G-lever low
  range, exactly like the Land Cruiser's transfer case.

Yaw comes from three moments: front-tire lateral force about the CG, rear-belt
lateral scrub, and the left/right difference in belt traction. Grousers give a
small grip bonus on grass, dirt and mud.

## Spec fields

| Field | Meaning | C4P value |
|---|---|---|
| `physics.type` | selects the half-track model | `'halftrack'` |
| `physics.wheelbase` | front axle to belt centre, m | 3.4 |
| `physics.frontWeight` | static share on the front axle | 0.4 |
| `physics.halfTrack` | wheel / track centre half-spacing, m | 0.735 |
| `physics.wheelRadius`, `sprocketRadius` | front tire and rear sprocket, m | 0.45 / 0.22 |
| `physics.contactLength` | rear belt contact length, m | 1.6 |
| `physics.frontStiffness`, `trackStiffness` | lateral grip | 12 / 40 |
| `physics.yawDamping` | rotational scrub, linear | 0.8 |
| `physics.softGroundBonus` | grip bonus on soft surfaces | 0.2 |
| `physics.speedLimit` | not applied; no road governor | — |
| `physics.transferCases` | high / low reducer ratios | [1.0, 1.5] |
| `physics.steering.{assistStart,clutchCut,torqueTransfer,brakeForce,dragInside}` | belt-assist calibration | see `cars.js` |
| `physics.gears`, `finalDrive`, `reverseRatio` | gearbox | ~3.8/2.2/1.4/1.0 · ~6.1 · ~4.2 |

The C4P's mass, dimensions, engine, speeds, 4+1 gearbox, reducer, 300 mm track
width and 1.47 m track centres are published. Ratios, sprocket size, drag area
and handling coefficients are game estimates, marked `~` in `cars.js`.

## Audio

DriveScene runs **both** contact beds for a half-track: `TireSound` for the
front tires and `TrackSound` for the rear belts, sharing one state object each
frame. `sound.tires` and `sound.tracks` tune them independently. The engine is
the same six-cylinder profile as the C2P's Fiat 122B.

## Artwork

The sprite key is `c4p-halftrack`, loaded from `C4P.png` — a 640×480
transparent line-art drawing with the front (steered wheels) facing left and
the rear belts to the right. Its near-white body pixels take paint, while black
outlines and dark-grey track details stay as drawn. Measured ink width is 621
px, recorded as `spriteWidthPx` in `cars.js`; update that value if the artwork
is replaced with a different-width drawing.

## Validation

`npm run halftrack` checks the shared interface, reducer behavior, steering
direction and brake assist, front/rear grip, stop distance, both audio graphs
and an autopilot lap. `node test/sim.mjs 15 120` reports the headless lap times.
