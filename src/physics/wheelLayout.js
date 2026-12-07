// Wheel layouts for wheeled cars. `physics.wheelLayout` selects which of the
// canonical FL/FR/RL/RR tire corners actually touch the ground, so a single
// rear wheel does not renumber the slots used by saved builds, performance
// parts or the HUD. A missing slot simply carries no load and supplies no grip.
//
//   four    FL FR RL RR  — the ordinary two-axle car
//   delta   FL FR RL     — two front wheels, single driven rear wheel
//   tadpole FL    RL RR  — single front wheel, two rear wheels
//
// Both three-wheel layouts keep the longitudinal CG distances (`a`, `b`) and
// the same per-corner tire data; only track, load transfer and the number of
// contact patches change. An inline object `{ front: 1, rear: 2 }` is accepted
// too, so a future oddity can declare its axle counts directly.

export const WHEEL_LAYOUTS = {
  four: { id: 'four', front: 2, rear: 2 },
  delta: { id: 'delta', front: 2, rear: 1 },
  tadpole: { id: 'tadpole', front: 1, rear: 2 },
};

export function resolveWheelLayout(spec) {
  if (typeof spec === 'string') return WHEEL_LAYOUTS[spec] ?? WHEEL_LAYOUTS.four;
  if (spec && typeof spec === 'object') {
    const front = spec.front === 1 || spec.front === 2 ? spec.front : 2;
    const rear = spec.rear === 1 || spec.rear === 2 ? spec.rear : 2;
    const found = Object.values(WHEEL_LAYOUTS)
      .find((l) => l.front === front && l.rear === rear);
    if (found) return found;
  }
  return WHEEL_LAYOUTS.four;
}

// Slot ids in FL/FR/RL/RR order; a single front wheel uses the FL slot and a
// single rear wheel uses the RL slot. Keeping the ids sparse is deliberate:
// an RR bolt-on on a delta still means the same thing it does on a four-wheeler.
export function slotsForLayout(layout) {
  const front = layout.front === 2 ? [0, 1] : [0];
  const rear = layout.rear === 2 ? [2, 3] : [2];
  return { front, rear, all: [...front, ...rear] };
}
