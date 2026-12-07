// Tire compound data shared by the performance parts and the per-wheel
// physics layer. A compound is a small pure spec: dry grip, cornering
// stiffness and the warm-up/wear curve consumed by TireModel.
//
// `wheels` on a built variant is always four entries in FL, FR, RL, RR order.
// The stock entries have no wear or warm-up effects; a fitted compound simply
// replaces the entry for that corner, so a mixed set is just data.

export const TIRE_COMPOUNDS = {
  stock: {
    id: 'stock', grip: 1, stiffness: 11, crr: 0.015,
    temp: 95, warmRate: 1, coldGrip: 1, wearRate: 0, wetBonus: 1,
  },
  sport: {
    id: 'sport', grip: 1.10, stiffness: 12.6, crr: 0.017,
    temp: 95, warmRate: 1.0, coldGrip: 0.78, wearRate: 1.0, wetBonus: 1.05,
  },
  track: {
    id: 'track', grip: 1.22, stiffness: 14.0, crr: 0.019,
    temp: 110, warmRate: 0.75, coldGrip: 0.62, wearRate: 2.8, wetBonus: 1.0,
  },
  wet: {
    id: 'wet', grip: 0.94, stiffness: 10.5, crr: 0.015,
    temp: 55, warmRate: 1.4, coldGrip: 0.9, wearRate: 0.8, wetBonus: 1.35,
  },
};

export const COMPOUND_IDS = Object.keys(TIRE_COMPOUNDS).filter((id) => id !== 'stock');

// Rear rubber needs slightly less cornering stiffness than the front on the
// stock car; the original bicycle model used 11 / 10.5.
export function stockWheels() {
  return [
    TIRE_COMPOUNDS.stock, TIRE_COMPOUNDS.stock,
    { ...TIRE_COMPOUNDS.stock, stiffness: 10.5 },
    { ...TIRE_COMPOUNDS.stock, stiffness: 10.5 },
  ];
}

export function wheelSet(id) {
  const c = TIRE_COMPOUNDS[id] ?? TIRE_COMPOUNDS.stock;
  return [
    c, c,
    { ...c, stiffness: c.stiffness * (10.5 / 11) },
    { ...c, stiffness: c.stiffness * (10.5 / 11) },
  ];
}

export function withWheel(wheels, index, id) {
  // Preserve whatever set we were given, padded/trimmed to canonical FL/FR/RL/RR;
  // an absent corner on a three-wheeler simply keeps stock data it never uses.
  const out = stockWheels();
  if (Array.isArray(wheels)) wheels.slice(0, 4).forEach((w, i) => { out[i] = w; });
  const c = TIRE_COMPOUNDS[id] ?? TIRE_COMPOUNDS.stock;
  out[index] = index >= 2 ? { ...c, stiffness: c.stiffness * (10.5 / 11) } : c;
  return out;
}
