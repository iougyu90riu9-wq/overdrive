# Headlight shadows

Headlights are additive light stamps over a dark world, so a solid object used
to be lit straight through. `src/data/lightShadows.js` ray-casts the beam
against the same colliders the car collides with, and
`DriveScene.updateLightOcclusion()` clips each beam stamp to the lit part of
its cone.

## Geometry

Everything is in world metres and uses the same collider records as physical
contact: top-left boxes `{ x, y, w, h }` and centre circles `{ x, y, r }`.

- `castRay(light, obstacles, angle, reach)` returns the nearest hit along one
  ray, capped at the light's reach. Circles use a quadratic ray/ circle
  intersection (a lamp inside one is blocked at once), boxes a slab test.
  Grazing rays count as hits, and a zero-radius circle blocks nothing.
- `nearestBlock(light, obstacles)` casts along the lamp heading: how far the
  beam gets.
- `clearRadius(light, obstacles)` casts eight rays around the lamp: the pool
  at the nose shrinks to the shortest clear distance so it stays off a wall.
- `visibilityFan(light, obstacles, halfAngle, rays)` returns the lit part of
  the cone as a fan of world points around the lamp: even samples across the
  cone plus the exact silhouette angles of nearby blockers (box corners,
  circle tangents and centres), each point at its first hit. The polygon is
  star-shaped around the lamp, so it fills cleanly. Hits are clamped to a
  0.35 m minimum so a lamp pressed against a wall keeps a small stub of light
  instead of the fan collapsing and flickering off.

The module is pure maths, validated headlessly by `npm run shadows` including
degenerate shapes, lamps inside obstacles, rotated headings, a fan split around
a wall corner and a sweep for NaN distances.

## Rendering

Each of the two beam stamps is a 256 × 128 texture stretched over 9 m × 6 m.
The texture is an analytic soft cone generated once in `buildNightTextures()`:
a feathered angular edge, a near-field hotspot and a long fading tail, written
straight into the canvas pixels - no hard triangle side.

Both stamps share one `GeometryMask`, rebuilt every frame from
`visibilityFan()`: the stencil keeps the soft beam texture but only where the
fan is lit. A wall corner therefore shadows a wedge of the cone while the rest
of the light still carries past it, instead of the whole beam stopping at the
first hit. The two stamps are toed out slightly (`BEAM_TOE`) so they read as
two lamps; additive blending does not care about their draw order and one
shared stencil geometry cannot fight itself the way two masks can. The nose
pool's scale follows `clearRadius`.

The blocker list is `collidersNear()` (buildings, trees, poles) plus traffic
cars using their model length as a circle radius and parked tow planes. It is
gathered once per frame around the car centre and shared by both lamps and the
pool, since all three sit within a metre of each other. Other visual-only props
(hay bales, reeds, port cranes) are not solid to the car and deliberately do not
block the beam.

Cost: ~50 short ray casts per frame against the nearby colliders plus two small
stencil passes - no extra sprites, no render targets and no per-frame texture
work.
