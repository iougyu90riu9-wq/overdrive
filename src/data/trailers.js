// Towable trailer definitions. The art is a full 640x480 canvas like the cars,
// drawn facing left with the drawbar at the left edge, so the axle (the sprite
// origin) and the hitch eye are stored in canvas pixels and converted to world
// metres here. Pure data: DriveScene draws it, TowTrailer.js steps it and
// test/trailer.mjs validates the geometry headlessly.

export const TRAILERS = [
  {
    id: 'utility',
    name: 'UTILITY TRAILER',
    sprite: 'utility-trailer',
    length: 4.0,        // m, hitch eye to tail
    spriteWidthPx: 621, // opaque width of the art on the canvas
    axlePx: 400,        // canvas x of the axle: the sprite origin
    centreYPx: 230.5,   // canvas y of the painted centre
    hitchPx: 35,        // canvas x of the hitch eye
    bedPx: 345,         // canvas x of the bed centre (where a crate sits)
  },
];

export const UTILITY_TRAILER = TRAILERS[0];

export const trailerById = (id) => TRAILERS.find((t) => t.id === id) ?? null;

// Drawbar length: hitch eye to axle in metres.
export const trailerHitchLength = (t = UTILITY_TRAILER) =>
  ((t.axlePx - t.hitchPx) / t.spriteWidthPx) * t.length;

// Sprite scale for a given pixels-per-metre (the game's PPM is 12).
export const trailerScale = (t = UTILITY_TRAILER, ppm = 12) =>
  (t.length * ppm) / t.spriteWidthPx;

// How far ahead of the axle the load rides, in metres.
export const trailerCargoAhead = (t = UTILITY_TRAILER) =>
  ((t.axlePx - t.bedPx) / t.spriteWidthPx) * t.length;
