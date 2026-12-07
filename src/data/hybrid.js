// Hybrid powertrain configuration presets. A car opts in with `hybrid: {...}`
// on its spec, so the same mechanics can drive a mild hybrid, a full
// power-split hybrid or a plug-in without any model-specific code.
//
// The shape below is the contract: `HybridDrive` reads these keys (with
// fallbacks for anything omitted) and ignores future keys, so new layouts can
// be added by extending the preset rather than the physics.
//
//   type            'power-split' | 'battery-electric' | 'parallel' | 'mild'
//   motorKw         peak motor power (kW), power-limits motor torque
//   motorNm         peak motor torque at the motor shaft (Nm)
//   motorMaxRpm     motor speed limit (rpm)
//   motorRatio      reduction between motor shaft and wheels (final drive)
//   batteryKwh      usable battery energy (kWh)
//   socStart        state of charge at reset (0..1)
//   socMin/socMax   usable window; motor cuts at min, regen stops at max
//   engineStartSoc  SoC at/below which the engine must run
//   engineStopSoc   SoC at/above which the engine may shut off
//   chargeTargetSoc SoC the engine tries to hold while cruising
//   chargeKw        generator draw when the engine tops the battery up
//   regenKw         peak recovered power during braking
//   regenEfficiency fraction of wheel energy that reaches the battery
//   regenMinSpeed   below this speed braking is friction only (m/s)
//   evMaxSpeed      engine starts above this speed unless config says otherwise
//   engineMinRpm    idle floor while running (eCVT is not tied to wheel speed)
//   engineMaxRpm    upper control limit (usually the real engine redline)
//   rpmPerThrottle  eCVT rpm rise at full pedal
//   rpmPerSpeed     eCVT rpm rise per m/s of road speed
//   rpmPerCharge    extra rpm when the engine is charging the battery
//   rpmRate         how fast the eCVT can change engine speed (rpm/s)
//   engineOffDelay  seconds of low demand before the engine stops
//   driveEfficiency drivetrain loss applied to motor discharge
//   generationEfficiency engine-to-battery loss (reserved for future use)
//   tractionControl    fraction of front grip allowed for motor torque (BEV)

export const HYBRID_PRESETS = {
  // GM EV1 (Gen I): a pure battery-electric coupe with no combustion engine.
  // 102 kW / 150 Nm AC induction motor, single-speed 10.946:1 reduction,
  // 16.5 kWh lead-acid pack; no electronic speed governor. `tractionControl` is the
  // fraction of front-axle grip the inverter allows at launch, which keeps
  // the flat 150 Nm from simply lighting the narrow low-rolling-resistance
  // tires. Sources: Wikipedia, AutoZine, V212 EV1 archive (CdA 0.367 m2).
  'battery-electric-gen1': {
    type: 'battery-electric',
    motorKw: 102,
    motorNm: 150,
    motorMaxRpm: 13000,
    motorRatio: 10.946,
    batteryKwh: 16.5,
    socStart: 1,
    socMin: 0.05,
    socMax: 1,
    chargeKw: 0, // no engine to generate with
    regenKw: 30,
    regenEfficiency: 0.7,
    regenMinSpeed: 1.2,
    tractionControl: 0.98,
    driveEfficiency: 0.9,
  },

  // First-generation Toyota Hybrid System (NHW11 XW10): 1NZ-FXE Atkinson
  // four + 33 kW MG2 with 350 Nm from rest through a ~3.905:1 reduction,
  // 1.78 kWh Ni-MH pack held roughly between 40 and 80% charge. Sources:
  // Wikipedia "Toyota Prius (XW10)", auto-data.net NHW11 specs, eCRoTech
  // power-split device tooth counts.
  'power-split-gen1': {
    type: 'power-split',
    motorKw: 33,
    motorNm: 350,
    motorMaxRpm: 6000,
    motorRatio: 3.905,
    batteryKwh: 1.78,
    socStart: 0.6,
    socMin: 0.4,
    socMax: 0.8,
    engineStartSoc: 0.45,
    engineStopSoc: 0.62,
    chargeTargetSoc: 0.7,
    chargeKw: 10,
    regenKw: 20,
    regenEfficiency: 0.7,
    regenMinSpeed: 1.2,
    evMaxSpeed: 13.9, // ~50 km/h, typical EV-only ceiling for the generation
    engineMinRpm: 1000,
    engineMaxRpm: 4500, // hybrid control holds the Atkinson four at its power peak
    rpmPerThrottle: 2200,
    rpmPerSpeed: 45,
    rpmPerCharge: 700,
    rpmRate: 2600,
    engineOffDelay: 0.8,
    driveEfficiency: 0.9,
    generationEfficiency: 0.85,
  },

  // Small single-speed electric microcar (e.g. the 2010 revival Peel P50 EV):
  // 2.3 kW-class brushless motor, single reduction, small pack, reverse kept.
  // Figures marked ~ are estimates where production data isn't published.
  'battery-electric-micro': {
    type: 'battery-electric',
    motorKw: 2.3,
    motorNm: 8, // ~
    motorMaxRpm: 6000,
    motorRatio: 8.0, // ~ single reduction to the driven wheel
    batteryKwh: 1.5, // ~ small gel/lithium pack
    socStart: 1,
    socMin: 0.03,
    socMax: 1,
    chargeKw: 0, // no engine to generate with
    regenKw: 2,
    regenEfficiency: 0.6,
    regenMinSpeed: 0.8,
    tractionControl: 0.98,
    driveEfficiency: 0.9,
  },
};

export function hybridPreset(id) {
  return HYBRID_PRESETS[id] ? { ...HYBRID_PRESETS[id] } : null;
}
