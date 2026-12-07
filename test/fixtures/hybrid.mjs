// A synthetic power-split hybrid used to validate the mechanics without
// adding a car to the roster. Values mirror the researched first-gen XW10
// powertrain, but the test rig checks the generic HybridDrive contract.
import { hybridPreset } from '../../src/data/hybrid.js';

export const HYBRID_TEST_VARIANT = {
  id: 'hybrid-test',
  name: 'Hybrid Test Rig',
  years: 'test',
  cc: 1497,
  engine: '1.5 L Atkinson I4 + 33 kW motor',
  hp: 70, kw: 52, hpRpm: 4500,
  torque: 110, torqueRpm: 4200,
  mass: 1254,
  topSpeed: 160,
  zeroTo100: 13.4,
  idleRpm: 1000,
  redline: 5000,
  cylinders: 4,
  aiSkill: 0.62,
  sound: {
    lilt: 0, brightness: 0.55, clatter: 0.4,
    motor: { hzPerRpm: 0.32, baseHz: 60, harmonic: 2.01, volume: 0.06 },
    starter: { drive: 'geared', whine: 820, chatter: 40, sag: 0.08 },
  },
  hybrid: hybridPreset('power-split-gen1'),
  physics: {
    drive: 'fwd',
    finalDrive: 3.905,
    gears: [1.0], // a single planetary ratio: engine speed is controller-driven
    rearWeight: 0.45,
    wheelbase: 2.55,
    wheelRadius: 0.31,
    halfTrack: 0.74,
    cda: 0.72,
  },
};
