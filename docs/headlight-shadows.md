# Headlight shadows

Headlights are additive light stamps over a dark world, so a solid object used
to be lit straight through. `src/data/lightShadows.js` ray-casts the beam
against the same colliders the car collides with, and
`DriveScene.updateLightOcclusion()` shortens the beam stamps to the first hit.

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

The module is pure maths, validated headlessly by `npm run shadows` including
degenerate shapes, lamps inside obstacles, rotated headings and a sweep for
NaN distances.

## Rendering

Each of the two beam stamps is a 256 × 128 texture stretched over 9 m × 6 m.
`setCrop(0, 0, 256 * t / 9, 128)` keeps the origin edge - the lamp - and hides
the rest, so the cone simply ends at the blocker. Cropping acts on the texture,
which makes the cut exact regardless of camera zoom, rotation or blend mode; a
stencil mask was tried first and landed at the wrong distance in this Phaser
build. Both beams are cast from their own lamp position (offset ±26% of body
width), and the nose pool's scale follows `clearRadius`.

The blocker list is `collidersNear()` (buildings, trees, poles) plus traffic
cars using their model length as a circle radius and parked tow planes. Other
visual-only props (hay bales, reeds, port cranes) are not solid to the car and
deliberately do not block the beam. With the headlights off, the crop is
cleared.

A thin trunk can shorten the whole cone rather than just its sliver, since one
crop covers the full beam width. In practice this reads as light stopping at
the tree, which is the intended look.
