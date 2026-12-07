# Hybrid powertrain mechanics

The game supports hybrids without any per-model code. A car opts in by adding
a `hybrid` object to its spec (usually by referencing a preset in
`src/data/hybrid.js`), plus an optional `sound.motor` profile. Everything else
— physics, HUD, audio, AI — reads the same generic state. The first car to use
it is `PRIUS_XW10` in `src/data/cars.js`.

## Pieces

- `src/data/hybrid.js` — named config presets and the documented key contract.
- `src/physics/HybridDrive.js` — power-split controller: engine on/off, eCVT
  rpm target, motor assist, regen braking and SoC accounting. Pure logic, no
  Phaser or Web Audio dependency.
- `src/physics/CarPhysics.js` — creates a `HybridDrive` when `variant.hybrid`
  exists and blends its forces into the existing tire/load-transfer model.
  Non-hybrid cars follow the original gearbox path unchanged.
- `src/audio/EngineSound.js` — a data-driven electric motor whine that keeps
  playing while the combustion side is shut off (`setEngineRunning` fades the
  engine layers without closing the AudioContext).
- `src/scenes/DriveScene.js` — shows `D`/`R` instead of a gear number and an
  `EV MODE / ENGINE ON / CHARGING` line with live battery SoC.

## State exposed by `car.hybrid`

| Field | Meaning |
|---|---|
| `soc` | state of charge, clamped to `socMin..socMax` |
| `engineOn`, `engineRpm` | combustion state and its eCVT-controlled speed |
| `motorRpm`, `motorLoad` | motor shaft speed and drive load |
| `motorForce`, `motorTorque` | force/torque added at the driven axle |
| `regenForce`, `regenLoad`, `regenKw` | recovered braking |
| `chargeKw`, `chargeLoad`, `charging` | engine-driven battery charging |
| `evMode` | engine off and the car moving |

`car.rpm` mirrors `hybrid.engineRpm` (0 when shut off), so the tachometer,
audio and autopilot all see the same engine state.

## Behavior

1. **Launch** — the motor makes full torque from 0 rpm and is power-limited
   above its base speed. The engine stays off while SoC and speed allow it.
2. **Engine start** — the engine comes on when SoC drops to `engineStartSoc`,
   road speed exceeds `evMaxSpeed`, or pedal demand exceeds what the motor can
   deliver. RPM is chosen from demand and speed (not wheel rpm), so it behaves
   like an eCVT rather than a fixed gear.
3. **Engine stop** — after `engineOffDelay` seconds of low demand, adequate SoC
   and low speed. A restart is warm and silent (no choke or starter).
4. **Regen** — braking recovers up to `regenKw`, limited by motor torque, front
   axle grip and `regenMinSpeed`; the remainder goes to friction brakes.
5. **Charging** — with the engine already running and SoC below
   `chargeTargetSoc`, a generator load raises engine rpm and trickles charge in.
6. **Energy** — motor drive discharges the pack, regen and charging refill it;
   SoC can never leave the configured window.

### Battery-electric layout

`type: 'battery-electric'` (the GM EV1) skips the engine-start logic entirely:
no combustion, no starter, no exhaust note, `engineOn` always false. The motor
is the only traction source, with three additions:

- `tractionControl` limits motor force to a fraction of front-axle grip, so a
  flat-torque motor does not just spin the tires.
- `chargeKw: 0` — there is no engine to generate with; only regen refills the
  pack.
- The audio layer keeps its electric motor whine alive with no combustion
  layers, and the garage START button becomes POWER ON with motor-only revving.

## Adding a new hybrid

```js
export const MY_HYBRID = {
  ...specFields,
  hybrid: hybridPreset('power-split-gen1'), // or a literal override
  sound: { ...engineSound, motor: { hzPerRpm: 0.4, volume: 0.08 } },
  physics: { drive: 'fwd', gears: [1.0], finalDrive: 3.9, ... },
};
```

Then add it to `MODELS`/`ROSTER` as usual. Use `gears: [1.0]` for a single
planetary ratio (reverse is selected by the brake at rest). Tune the preset
with real kW/Nm/kWh figures; drag area still sets the top speed. No
`physics.speedLimit` electronic governor is applied.

New layouts (parallel, mild, plug-in) can be expressed by adding a preset with
different `motorKw`, `batteryKwh`, `evMaxSpeed` and charge thresholds. If a
fundamentally different control law is needed later, add a `type` branch in
`HybridDrive.step` — the physics and audio integration do not change.

## Validation

```
node test/hybrid.mjs       # EV launch, start/stop, regen, SoC bounds, limiter, AI lap
node test/audio-graph.mjs  # includes the motor whine + auto start/stop paths
```
