// Functional performance parts — the mechanical counterpart to the cosmetic
// bolt-ons in tuning.js. Swaps replace the engine; mods tune what is left:
// tires, brakes, engine mapping, gearing and mass. Each part is a pure
// transformation of a roster-style variant, so the same build reaches
// CarPhysics, EngineSound, the spec sheet and the class checker.
//
// Slots are alternatives; different slots stack. Tire and brake parts carry a
// warm-up/wear or fade spec that CarPhysics reads through a small stateful
// model, so a cold semi-slick really is slower than a warm one. Nothing is
// applied by default: an unmodified car is byte-for-byte the old variant.

import { buildSwapVariant } from './swaps.js';
import { activeParts, parseTuning } from './tuning.js';
import { TIRE_COMPOUNDS, COMPOUND_IDS, wheelSet, withWheel } from './tireCompounds.js';

const wheeled = (m) => (m?.physics?.type ?? 'car') === 'car';
const conventional = (m) => wheeled(m) && !m.hybrid && (m.physics?.gears?.length ?? 0) > 1;
// Some roster cars predate the `fuelInjected` flag but carry an injected turbo
// (Cappuccino, F40), so accept either marker.
const injected = (m) => conventional(m) && !m.twoStroke && !m.diesel && !m.sound?.twoStroke
  && (m.fuelInjected === true || m.turbo === true);
const round = (n, places = 0) => {
  const k = 10 ** places;
  return Math.round(n * k) / k;
};

// Keep a build's identity fields while replacing the numbers. Physics is
// always merged, never replaced, so a swap's final drive and cda survive.
const derive = (v, patch = {}, physics = {}) => ({
  ...v,
  ...patch,
  physics: { ...v.physics, ...physics },
});

// Engine mapping: raise the torque curve, shift its peak and the limiter.
// hp/kw/torque are updated as well so the spec sheet and class eligibility
// see the same car the physics does.
// Forced induction multiplies torque() at runtime, so only the published
// power figure is updated here — scaling v.torque as well would count boost
// twice. Class checks read hp, which is why the estimate matters.
const forcedHp = (v, gain) => {
  const k = 1 + (gain - 1) * 0.85;
  return { hp: round(v.hp * k), kw: round(v.kw * k, 1) };
};

const remap = (v, power, rpmAdd, peakAdd, vmaxAdd) => derive(v, {
  hp: round(v.hp * power),
  kw: round(v.kw * power, 1),
  hpRpm: (v.hpRpm ?? 0) + rpmAdd,
  torque: round(v.torque * power),
  torqueRpm: (v.torqueRpm ?? 0) + peakAdd,
  redline: (v.redline ?? 6000) + rpmAdd,
  topSpeed: round((v.topSpeed ?? 0) + vmaxAdd),
});

export const MOD_SLOTS = [
  { id: 'tires', label: 'TIRES' },
  { id: 'tire-fl', label: 'FL' },
  { id: 'tire-fr', label: 'FR' },
  { id: 'tire-rl', label: 'RL' },
  { id: 'tire-rr', label: 'RR' },
  { id: 'brakes', label: 'BRAKES' },
  { id: 'abs', label: 'ABS' },
  { id: 'tc', label: 'TC' },
  { id: 'drivetrain', label: 'DIFF' },
  { id: 'engine', label: 'ENGINE' },
  { id: 'induction', label: 'INDUCTION' },
  { id: 'nitro', label: 'NITRO' },
  { id: 'gearing', label: 'GEARING' },
  { id: 'weight', label: 'WEIGHT' },
];

export const MODS = {
  // Tires: grip, cornering stiffness, rolling resistance and a compound spec
  // consumed by TireModel. `coldGrip` is the fraction of grip available at
  // ambient temperature; `wetBonus` applies on low-mu surfaces.
  'tires-sport': {
    id: 'tires-sport', slot: 'tires', label: 'SPORT', name: 'Sport tires',
    price: 850, fits: wheeled,
    note: 'Summer road compound. Warms quickly, forgiving when cold, modest wear.',
    apply: (v) => derive(v, {}, {
      tireGrip: 1.10, corneringStiffnessF: 12.6, corneringStiffnessR: 12.0, crr: 0.017,
      tire: { temp: 95, warmRate: 1.0, coldGrip: 0.78, wearRate: 1.0, wetBonus: 1.05 },
      wheels: wheelSet('sport'),
    }),
  },
  'tires-track': {
    id: 'tires-track', slot: 'tires', label: 'TRACK', name: 'Semi-slick track tires',
    price: 1400, fits: wheeled,
    note: 'Big grip once hot, skittish and slow when cold, wears fast. Needs a few laps to come in.',
    apply: (v) => derive(v, {}, {
      tireGrip: 1.22, corneringStiffnessF: 14.0, corneringStiffnessR: 13.2, crr: 0.019,
      tire: { temp: 110, warmRate: 0.75, coldGrip: 0.62, wearRate: 2.8, wetBonus: 1.0 },
      wheels: wheelSet('track'),
    }),
  },
  'tires-wet': {
    id: 'tires-wet', slot: 'tires', label: 'WET', name: 'Wet-weather tires',
    price: 700, fits: wheeled,
    note: 'Soft compound that bites on grass, mud and wet tarmac, but gives up outright dry grip.',
    apply: (v) => derive(v, {}, {
      tireGrip: 0.94, corneringStiffnessF: 10.5, corneringStiffnessR: 10.0, crr: 0.015,
      tire: { temp: 55, warmRate: 1.4, coldGrip: 0.9, wearRate: 0.8, wetBonus: 1.35 },
      wheels: wheelSet('wet'),
    }),
  },

  // Brakes: pedal gain, bias and fade. Fade builds with brake work and speed
  // and recovers with airflow; the gain is reduced by up to `fade` at full heat.
  'brakes-sport': {
    id: 'brakes-sport', slot: 'brakes', label: 'SPORT', name: 'Sport pads and braided lines',
    price: 600, fits: wheeled,
    note: 'Sharper pedal and a little more bite. Fades late under repeated hard stops.',
    apply: (v) => derive(v, {}, {
      brakeGain: 1.18, brakeBias: 0.58, brakeFade: 0.10, brakeHeatRate: 0.9,
    }),
  },
  'brakes-race': {
    id: 'brakes-race', slot: 'brakes', label: 'RACE', name: 'Race pads and vented discs',
    price: 1100, fits: wheeled,
    note: 'Huge initial bite, rearward bias and very little fade. Cold pads need a shove.',
    apply: (v) => derive(v, {}, {
      brakeGain: 1.35, brakeBias: 0.60, brakeFade: 0.05, brakeHeatRate: 1.15,
    }),
  },

  // Driver aids. ABS caps each wheel's brake force at the grip it has left
  // and pulses just below lock; traction control caps engine force at the
  // driven wheels' grip, with a race setting that allows a little slip.
  'abs-street': {
    id: 'abs-street', slot: 'abs', label: 'STD', name: 'ABS · road',
    price: 650, fits: conventional,
    note: 'Intervenes early and pulses fast. Safe, but you give up the last few metres under braking.',
    apply: (v) => derive(v, {}, { abs: { limit: 0.90, pulse: 0.12, hz: 12 } }),
  },
  'abs-race': {
    id: 'abs-race', slot: 'abs', label: 'RACE', name: 'ABS · race',
    price: 1050, fits: conventional,
    note: 'Later intervention, shorter stopping distance, less steering left on the brake.',
    apply: (v) => derive(v, {}, { abs: { limit: 0.97, pulse: 0.05, hz: 14 } }),
  },
  'tc-street': {
    id: 'tc-street', slot: 'tc', label: 'STD', name: 'Traction control · road',
    price: 600, fits: conventional,
    note: 'Cuts drive at 88% of available grip. Calm in the wet, dull on the limit.',
    apply: (v) => derive(v, {}, { tc: { allowance: 0.88 } }),
  },
  'tc-race': {
    id: 'tc-race', slot: 'tc', label: 'RACE', name: 'Traction control · race',
    price: 950, fits: conventional,
    note: 'Cuts at 98% of grip: almost full torque, but no wheelspin.',
    apply: (v) => derive(v, {}, { tc: { allowance: 0.98 } }),
  },

  // Engine mapping. ECUs only fit injected engines; a sport cam is the period
  // alternative for the carburetted vintage cars.
  'ecu-stage1': {
    id: 'ecu-stage1', slot: 'engine', label: 'ECU 1', name: 'Stage 1 remap',
    price: 900, fits: injected,
    note: 'Mild fuel and ignition map: +6% torque, 150 rpm more at the top.',
    apply: (v) => remap(v, 1.06, 150, 100, 3),
  },
  'ecu-stage2': {
    id: 'ecu-stage2', slot: 'engine', label: 'ECU 2', name: 'Stage 2 remap',
    price: 1700, fits: injected,
    note: 'Aggressive map and raised limiter: +13% torque, but a peakier curve.',
    apply: (v) => remap(v, 1.13, 300, 200, 7),
  },
  'cam-sport': {
    id: 'cam-sport', slot: 'engine', label: 'CAM', name: 'Sport camshaft',
    price: 750, fits: conventional,
    note: 'Longer duration moves the torque band up the rev range. Weaker off the line.',
    apply: (v) => remap(v, 1.04, 250, 350, 3),
  },

  // Forced induction. Boost is a multiplier on the torque curve, eased by a
  // spool state in CarPhysics. A small turbo responds early, a big one needs
  // revs and has visible lag, and a supercharger is there from the first turn.
  // Both set the existing turbo/supercharged audio flags, so spool, whine and
  // blow-off come from the engine note the hardware implies.
  'turbo-small': {
    id: 'turbo-small', slot: 'induction', label: 'T1', name: 'Small turbo kit',
    price: 1300, fits: conventional,
    note: 'Quick-spooling turbo, modest boost from low revs. +20% torque when on song.',
    apply: (v) => derive(v, {
      ...forcedHp(v, 1.20), turbo: true, mass: v.mass + 18,
      topSpeed: round((v.topSpeed ?? 0) + 10),
    }, {
      boost: { gain: 1.20, tau: 0.28, threshold: 0.35, falloff: 0.04 },
      cdaDelta: (v.physics.cdaDelta ?? 0) + 0.01,
    }),
  },
  'turbo-large': {
    id: 'turbo-large', slot: 'induction', label: 'T2', name: 'Large turbo kit',
    price: 2100, fits: conventional,
    note: 'Big compressor and intercooler: +38% torque, but nothing until it spools.',
    apply: (v) => derive(v, {
      ...forcedHp(v, 1.38), turbo: true, mass: v.mass + 30,
      topSpeed: round((v.topSpeed ?? 0) + 20),
    }, {
      boost: { gain: 1.38, tau: 0.60, threshold: 0.5, falloff: 0.06 },
      cdaDelta: (v.physics.cdaDelta ?? 0) + 0.02,
    }),
  },
  'supercharger': {
    id: 'supercharger', slot: 'induction', label: 'S/C', name: 'Belt-driven supercharger',
    price: 1900, fits: conventional,
    note: 'Instant response straight off idle, but the boost bleeds away at the limiter.',
    apply: (v) => derive(v, {
      ...forcedHp(v, 1.25), supercharged: true, mass: v.mass + 25,
      topSpeed: round((v.topSpeed ?? 0) + 12),
    }, {
      boost: { gain: 1.25, tau: 0.05, threshold: 0, falloff: 0.12 },
      cdaDelta: (v.physics.cdaDelta ?? 0) + 0.015,
    }),
  },

  // Nitrous oxide: a consumable shot added at the wheels before the grip caps,
  // so it cannot invent traction. The bottle refills when a new build is driven
  // out of the studio/shop, not by resetting to a checkpoint mid-run.
  'nitro-small': {
    id: 'nitro-small', slot: 'nitro', label: 'N2O', name: 'Nitrous kit · small bottle',
    price: 700, fits: conventional,
    note: 'A 5-second shot. Hold N at wide-open throttle; watch the bottle in the HUD.',
    apply: (v) => derive(v, { mass: v.mass + 12 }, {
      nitro: { force: 2200, capacity: 5 },
    }),
  },
  'nitro-large': {
    id: 'nitro-large', slot: 'nitro', label: 'N2O+', name: 'Nitrous kit · large bottle',
    price: 1200, fits: conventional,
    note: 'An 8-second, harder shot. Quick to drain and easy to light the tires up.',
    apply: (v) => derive(v, { mass: v.mass + 20 }, {
      nitro: { force: 3800, capacity: 8 },
    }),
  },

  // Gearing. Ratios are rounded, as in the production gearbox tables.
  'gear-short': {
    id: 'gear-short', slot: 'gearing', label: 'SHORT', name: 'Short final drive',
    price: 450, fits: conventional,
    note: 'Accelerates harder, runs out of revs earlier. Good on tight circuits.',
    apply: (v) => derive(v, { topSpeed: round(v.topSpeed * 0.90) }, {
      finalDrive: round(v.physics.finalDrive * 1.15, 3),
      gears: v.physics.gears.map((g) => round(g * 1.07, 3)),
    }),
  },
  'gear-tall': {
    id: 'gear-tall', slot: 'gearing', label: 'TALL', name: 'Tall final drive',
    price: 450, fits: conventional,
    note: 'Long legs for the highway: slower off the line, higher top speed.',
    apply: (v) => derive(v, { topSpeed: round(v.topSpeed * 1.10) }, {
      finalDrive: round(v.physics.finalDrive * 0.85, 3),
      gears: v.physics.gears.map((g) => round(g * 0.94, 3)),
    }),
  },
  'gear-close': {
    id: 'gear-close', slot: 'gearing', label: 'CLOSE', name: 'Close-ratio gearset',
    price: 600, fits: (m) => conventional(m) && (m.physics?.gears?.length ?? 0) >= 4,
    note: 'Tighter steps between gears keep the engine on the power, top speed unchanged.',
    apply: (v) => derive(v, {}, {
      gears: v.physics.gears.map((g, i) => (i === 0 ? g : round(g * (1 - 0.05 * i), 3))),
    }),
  },

  // Limited-slip differential: unlike an open diff, it passes torque from a
  // spinning wheel to the one with grip. A 2-way also locks on the overrun,
  // which makes the car tighter off throttle.
  'lsd-1way': {
    id: 'lsd-1way', slot: 'drivetrain', label: '1-WAY', name: '1-way limited-slip diff',
    price: 900, fits: conventional,
    note: 'Locks under power only. Pulls out of a corner cleanly without fighting the steering.',
    apply: (v) => derive(v, {}, { lsd: { lock: 0.55, preload: 0.15, coast: 0 } }),
  },
  'lsd-2way': {
    id: 'lsd-2way', slot: 'drivetrain', label: '2-WAY', name: '2-way limited-slip diff',
    price: 1300, fits: conventional,
    note: 'Locks under power and on lift-off. Sharp turn-in, but it pushes if you trail the brake.',
    apply: (v) => derive(v, {}, { lsd: { lock: 0.9, preload: 0.3, coast: 0.7 } }),
  },

  // Weight reduction: mass feeds load transfer, braking and acceleration.
  'weight-light': {
    id: 'weight-light', slot: 'weight', label: 'LIGHT', name: 'Lightweight panels',
    price: 500, fits: (m) => wheeled(m) && (m.mass ?? 0) > 500,
    note: 'Aluminium bonnet, plastic windows and a thinner carpet: −45 kg.',
    apply: (v) => derive(v, { mass: v.mass - 45, topSpeed: round((v.topSpeed ?? 0) + 3) }),
  },
  'weight-strip': {
    id: 'weight-strip', slot: 'weight', label: 'STRIP', name: 'Stripped-out racer',
    price: 950, fits: (m) => wheeled(m) && (m.mass ?? 0) > 600,
    note: 'Rear seat, soundproofing and spare wheel out: −90 kg, more noise and vibration.',
    apply: (v) => derive(v, { mass: v.mass - 90, topSpeed: round((v.topSpeed ?? 0) + 6) }),
  },
};

// Per-corner tire overrides. The `tires` slot above sets the whole set; these
// four slots replace one wheel each, so a mixed set (track fronts, wet rear
// left) is just four ids in the build code. Applied after `tires` by slot
// order, so a set choice is a quick shorthand for four identical corners.
const CORNERS = [
  { slot: 'tire-fl', name: 'front-left', index: 0 },
  { slot: 'tire-fr', name: 'front-right', index: 1 },
  { slot: 'tire-rl', name: 'rear-left', index: 2 },
  { slot: 'tire-rr', name: 'rear-right', index: 3 },
];
for (const corner of CORNERS) {
  for (const compound of COMPOUND_IDS) {
    const id = `${corner.slot}-${compound}`;
    MODS[id] = {
      id,
      slot: corner.slot,
      label: compound.toUpperCase(),
      name: corner.name + ' · ' + compound + ' tire',
      price: compound === 'track' ? 500 : compound === 'sport' ? 300 : 250,
      fits: wheeled,
      note: 'Fit a ' + compound + ' compound to the ' + corner.name + ' corner only. '
        + 'Grip, warm-up and wear are tracked independently at that wheel.',
      apply: (v) => derive(v, {}, {
        wheels: withWheel(v.physics.wheels ?? wheelSet('stock'), corner.index, compound),
      }),
    };
  }
}

export const MOD_IDS = Object.keys(MODS);
export const MOD_PRICES = Object.fromEntries(MOD_IDS.map((id) => [id, MODS[id].price]));

export function defaultMods() {
  const sel = {};
  for (const slot of MOD_SLOTS) sel[slot.id] = 'none';
  return sel;
}

export function modById(id) { return MODS[id] ?? null; }

// Compact code: only fitted ids, in slot order. Appending slots or parts never
// changes the meaning of an older code. '' means no performance parts.
export function modCode(selection) {
  const ids = MOD_SLOTS.map((s) => selection?.[s.id]).filter((id) => id && MODS[id]);
  return ids.length ? ids.join(':') : '';
}

export function parseMods(code) {
  const sel = defaultMods();
  if (!code) return sel;
  for (const id of String(code).split(':')) {
    const mod = MODS[id];
    if (mod && sel[mod.slot] === 'none') sel[mod.slot] = id;
  }
  return sel;
}

// Build the variant a car/swap actually drives with, for both checks and sim.
export function builtVariantFor(model, swapId = null, code = '', tuning = 'stock') {
  let v = swapId ? (buildSwapVariant(swapId, model) ?? model) : model;
  v = applyMods(v, parseMods(code));
  const aero = aeroFromParts(activeParts(parseTuning(tuning)));
  if (aero) {
    // Wings add drag on top of an intercooler, not instead of it.
    v = {
      ...v,
      physics: {
        ...v.physics, ...aero,
        cdaDelta: round((v.physics.cdaDelta ?? 0) + aero.cdaDelta, 3),
      },
    };
  }
  return v;
}

// Alias used by the scenes and class checks.
export const buildVariant = builtVariantFor;

export function applyMods(variant, selection) {
  let v = variant;
  for (const slot of MOD_SLOTS) {
    const mod = MODS[selection?.[slot.id]];
    if (mod) v = mod.apply(v);
  }
  return v;
}

export function activeMods(selection) {
  const sel = selection ?? defaultMods();
  return MOD_SLOTS.map((s) => MODS[sel[s.id]]).filter(Boolean);
}

export function modsSlotsFor(model, swapId = null) {
  const base = swapId ? (buildSwapVariant(swapId, model) ?? model) : model;
  return MOD_SLOTS.map((slot) => ({
    ...slot,
    options: ['none', ...MOD_IDS.filter((id) => MODS[id].slot === slot.id && MODS[id].fits(base))],
  })).filter((slot) => slot.options.length > 1);
}

// A part fitted to an injected car cannot follow a swap into a carburetted
// one; a gearset cannot land in an eCVT. Sanitize after any swap/model change.
export function sanitizeMods(selection, model, swapId = null) {
  const sel = { ...defaultMods(), ...(selection ?? {}) };
  const base = swapId ? (buildSwapVariant(swapId, model) ?? model) : model;
  for (const slot of MOD_SLOTS) {
    const id = sel[slot.id];
    if (id !== 'none' && !MODS[id]?.fits(base)) sel[slot.id] = 'none';
  }
  return sel;
}

export function aeroFromParts(parts) {
  const fitted = (parts ?? []).filter((p) => p.aero);
  if (!fitted.length) return null;
  let downforce = 0, cdaDelta = 0, frontMoment = 0;
  for (const part of fitted) {
    const a = part.aero;
    const lift = a.downforce ?? 0;
    downforce += lift;
    cdaDelta += a.cda ?? 0;
    frontMoment += lift * (a.front ?? 0.5);
  }
  return {
    downforce: round(downforce, 3),
    dfSplit: downforce > 0 ? round(frontMoment / downforce, 3) : 0.5,
    cdaDelta: round(cdaDelta, 3),
  };
}
