// Delivery cargo: crate sizes measured from the PNG art in Assets/delivery,
// plus the damage model. Each asset is a full 640x480 transparent canvas with
// the crate drawn off-centre, so cx/cy is its painted centre — used as the
// image origin when the crate is stuck to a car's roof.

export const CRATES = [
  {
    id: 'small', key: 'cargo-small', file: '3 Small wooden crate.png',
    label: 'THREE SMALL CRATES', cx: 320.5, cy: 242, w: 79, h: 116,
    fragility: 0.8, pay: 80,
  },
  {
    id: 'small-1', key: 'cargo-small-1', file: 'Small wooden crate.png',
    label: 'ONE SMALL CRATE', cx: 321, cy: 252.5, w: 80, h: 37,
    fragility: 0.6, pay: 40,
  },
  {
    id: 'small-2', key: 'cargo-small-2', file: '2 Small wooden crate.png',
    label: 'TWO SMALL CRATES', cx: 321, cy: 238.5, w: 80, h: 77,
    fragility: 0.7, pay: 60,
  },
  {
    id: 'small-6', key: 'cargo-small-6', file: '6 Small wooden crate.png',
    label: 'SIX SMALL CRATES', cx: 362.5, cy: 242.5, w: 163, h: 117,
    fragility: 1.0, pay: 120,
  },
  {
    id: 'small-9', key: 'cargo-small-9', file: '9 Small wooden crate.png',
    label: 'NINE SMALL CRATES', cx: 362.5, cy: 242.5, w: 163, h: 117,
    fragility: 1.2, pay: 160,
  },
  {
    id: 'big', key: 'cargo-big', file: 'Big wooden crate.png',
    label: 'BIG WOODEN CRATE', cx: 356.5, cy: 245.5, w: 145, h: 145,
    fragility: 1.2, pay: 140,
  },
  {
    id: 'medium', key: 'cargo-medium', file: '2 Medium wooden crate.png',
    label: 'TWO MEDIUM CRATES', cx: 363, cy: 228, w: 164, h: 179,
    fragility: 1.6, pay: 160,
  },
  {
    id: 'medium-1', key: 'cargo-medium-1', file: 'Medium wooden crate.png',
    label: 'ONE MEDIUM CRATE', cx: 322, cy: 229, w: 82, h: 180,
    fragility: 0.9, pay: 90,
  },
  {
    id: 'medium-3', key: 'cargo-medium-3', file: '3 Medium wooden crate.png',
    label: 'THREE MEDIUM CRATES', cx: 363.5, cy: 229, w: 165, h: 180,
    fragility: 2.0, pay: 220,
  },
];

export const crateById = (id) => CRATES.find((c) => c.id === id) ?? null;

// Biggest load that sits inside the measured roof with a little margin. The
// two-medium stack is the heaviest and needs the long estate/SUV roofs.
export function fitCrate(roof) {
  if (!roof) return CRATES[0];
  if (roof.w >= 320 && roof.h >= 190) return crateById('medium');
  if (roof.w >= 220 && roof.h >= 170) return crateById('big');
  return CRATES[0];
}

// Impact levels: 0 bump, 1 scrape, 2 impact, 3 crash — the same grades the
// scenery and traffic collision code already reports.
const BASE_DAMAGE = [0.03, 0.07, 0.14, 0.28];
export const damageFor = (level, fragility = 1) =>
  BASE_DAMAGE[Math.max(0, Math.min(3, Math.round(level ?? 0)))] * fragility;

export function conditionAfter(condition, level, fragility = 1) {
  return Math.max(0, Math.min(1, condition - damageFor(level, fragility)));
}
