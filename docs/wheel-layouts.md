# Three-wheel physics & no-reverse mechanics

Two generic, data-driven mechanics on `CarPhysics` (and, for no-reverse, on
`TrackedPhysics` and `HalfTrackPhysics` too). Neither keys off a car id; they
are pure `physics` fields, so any current or future machine can use them. Both
are validated by `npm run mechanics` (`test/mechanics.mjs`) against synthetic
test cars, and the suite asserts every stock model in `src/data/cars.js` is
bit-for-bit unchanged. `npm run sim`, `npm run mods`, `npm run tires`,
`npm run awd`, `npm run tracked`, `npm run halftrack`, `npm run hybrid` etc.
all still pass.

## `physics.wheelLayout` — contact patches

`src/physics/wheelLayout.js`. Selects which canonical tire corners touch the
ground. Default `four` reproduces the original two-axle bicycle model exactly.

| Value | Contact patches | Shape |
|---|---|---|
| `'four'` (default) | FL FR RL RR | two axles, two wheels each |
| `'delta'` | FL FR RL | two front, **single rear** |
| `'tadpole'` | FL RL RR | **single front**, two rear |

An inline object `{ front: 1, rear: 2 }` / `{ front: 2, rear: 1 }` is accepted
and mapped; unknown strings or unsupported counts fall back to `four`. The
related physics fields stay as they are: `wheelbase`, `halfTrack`,
`rearWeight` (CG → `a`/`b`), `wheelRadius`, `cgHeight`, `rearWeight`, drive
(`fwd`/`rwd`/`awd`). Two extra optional tracks: `frontHalfTrack`,
`rearHalfTrack` override per-axle track (a single-wheel axle defaults to `0`).

### Canonical slots stay FL/FR/RL/RR

Per-wheel arrays (`wheelDrive`, `wheelBrake`, `wheelSlip`, `wheelLoad`,
`wheelLock`) **stay length 4**. A single front wheel uses slot `FL`, a single
rear wheel uses slot `RL`, and the absent slot is always `0`. Consequences:

- `physics.wheels`, `wheelSet`, per-corner tires (`TIRE`/`PERF` parts in
  `src/data/mods.js`), LSD, ABS, TC and brake bias keep working; a part aimed
  at an absent corner simply has no effect, and no slot ever renumbers.
  Input `wheels` may be the canonical four or a compact array in
  occupied-slot order; `this.wheels` is always normalised to four.
- Occupied corners are listed in `car.slots`; `frontSlots` / `rearSlots` /
  `slotActive` / `wheelOffset` are exposed. The `npm run colors`,
  `npm run mods` and `npm run roofs` invariants are untouched.
- Skid marks use `frontWheelPositions()` / `rearWheelPositions()` /
  `drivenWheelPositions()`; array length follows the layout (3 for a trike).

### Physics behavior

- `CarPhysics` is otherwise unchanged. Axle slip angles, friction circles,
  `FzF`/`FzR` from longitudinal transfer and suspension geometry, `mu`, and
  grip are computed per occupied patch; front/rear means are over occupied
  patches only.
- **Lateral load transfer** uses the per-axle track (`frontHalfTrack` /
  `rearHalfTrack`). An axle with a single wheel has no left/right pair, so it
  cannot shift load between sides; its share of transfer is redirected to an
  axle that has two patches. For `delta`, all lateral transfer lands on the
  front pair; for `tadpole`, on the rear pair. Single rear wheel = constant
  rear load.
- **Torque / braking split** is per occupied patch. `splitAxleWheels` sends an
  axle's full share to a single patch (no phantom second wheel); open diff vs
  LSD only applies on two-wheel axles. A centred single wheel has offset `0`,
  so it contributes **no wheel-induced yaw** and cannot steer on the power;
  with LSD fitted, `tadpole` rear pairs can, `delta` rears cannot.
- `wheelspin`, `slipF` / `slipR`, tire warm/wear updates, `wheelLock`, and
  traction-control sums iterate occupied patches only; absent slots can never
  register spin or lock.
- The **brake-at-rest** behavior change (see below) is shared.

What is intentionally *not* modelled: real single-wheel roll stability /
tipping, asymmetric frames beyond track, or motorcycle two-wheel modes. Those
would be a separate drivetrain, not part of this flag.

## `physics.noReverse` — cars with no reverse gear

Boolean, default `false`. Works on every drivetrain type, independently of
`wheelLayout` (e.g. a no-reverse trike, a no-reverse tracked vehicle).

### Physics (`CarPhysics`, `TrackedPhysics`, `HalfTrackPhysics`)

- `this.noReverse` is set from `physics.noReverse`.
- `shift(dir < 0)` while in first returns `'none'`; downshifts from higher
  gears to first are unaffected; ordinary upshifts and automatic/eCVT ratio
  picking still work. The guard sits above the automatic / hybrid branches so
  no path can engage `gear = -1`. A defensive reset clears a stale `-1`.
- Reverse **force** is suppressed (`gear === -1 && !noReverse`) and
  `engineLoad` ignores reverse brake-throttle.
- **Brake-at-rest no longer kicks backwards.** Normally a brake pedal at
  `vf = 0` pushes towards reverse (`Math.sign(vf || 1)`); on a no-reverse car
  brake direction is `Math.sign(vf) || 0`, so at standstill no force is
  applied. Stopping in first stays stopped.
- `physics.reverseRatio` may still be set; it is simply never used.

### Scene (`DriveScene`)

- `engageReverseAtRest()` (brake key) is a no-op on no-reverse cars.
- `shiftGear(-1)` (`Q`, or `S`/`DOWN` path) does nothing; pressing it at rest
  in first shows **`NO REVERSE GEAR`** instead of silently ignoring input.
- Gear HUD can never show `R`. Tire HUD averages only occupied patches.

### Adding a no-reverse / trike car

```js
physics: {
  // ...usual fields...
  wheelLayout: 'delta',     // or 'tadpole', or { front: 2, rear: 1 }
  noReverse: true,          // selector stops at first; brake stays a brake
  halfTrack: 0.49,          // rear single / front single default to centred
  rearWeight: 0.55,         // CG bias for a microcar is still data
  wheelbase: 1.2,
  wheelRadius: 0.2,
}
```

See also `docs/tracked-vehicles.md`, `docs/half-tracks.md`,
`docs/hybrid-powertrain.md` for the other drivetrain types; `noReverse`
composes with any of them.
