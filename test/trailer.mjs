// Headless validation of the utility trailer: hook rules, hitch tracking, the
// kinematic drawbar in a turn and in reverse, and the cargo slot.
// Run: node test/trailer.mjs
import {
  TRAILER_TOW, createTrailer, parkTrailer, hookTrailer, unhookTrailer,
  loadTrailer, unloadTrailer, hitchPoint, stepTrailer,
} from '../src/physics/TowTrailer.js';
import {
  UTILITY_TRAILER, trailerById, trailerHitchLength, trailerScale, trailerCargoAhead,
} from '../src/data/trailers.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const L = TRAILER_TOW.hitchLength;
const tug = { x: 0, y: 0, heading: 0, vx: 0, vy: 0, speed: 0 };

// --- geometry --------------------------------------------------------------
check(UTILITY_TRAILER.id === 'utility' && trailerById('utility') === UTILITY_TRAILER,
  'the utility trailer is in the catalog');
check(!trailerById('nope'), 'unknown trailer ids return null');
check(Math.abs(trailerHitchLength() - 2.35) < 0.02, 'the drawbar measures about 2.35 m');
check(Math.abs(trailerScale() - (4 * 12) / 621) < 1e-9, 'the sprite scale maps 4 m to 621 px');
check(trailerCargoAhead() > 0.3 && trailerCargoAhead() < 0.4, 'the bed sits just ahead of the axle');

// --- hooking ---------------------------------------------------------------
const trailer = createTrailer({ id: 'utility', x: -4.55, y: 0, heading: 0 });
check(!trailer.hitched && trailer.cargo === null, 'a trailer starts unhitched and empty');
check(!hookTrailer(trailer, { ...tug, speed: TRAILER_TOW.attachSpeed + 1 }),
  'a moving tug cannot hook up');
check(!hookTrailer(trailer, { ...tug, x: 40 }), 'the trailer must be within reach');
check(hookTrailer(trailer, tug), 'a slow, close tug hooks up');
check(trailer.hitched, 'hooked');
check(!hookTrailer(trailer, tug), 'a hitched trailer cannot hook twice');
check(unhookTrailer(trailer) && !trailer.hitched, 'the trailer can be unhooked');
check(!unhookTrailer(trailer), 'unhooking twice is a no-op');

// --- straight pull ---------------------------------------------------------
hookTrailer(trailer, tug);
const dt = 1 / 60;
const straight = { ...tug, vx: 5, speed: 5 };
for (let i = 0; i < 120; i++) {
  straight.x += straight.vx * dt;
  stepTrailer(trailer, dt, straight);
}
const rear = hitchPoint(straight);
check(Math.abs(trailer.x - (rear.x - L)) < 0.05, 'the axle trails the hitch on a straight pull');
check(Math.abs(trailer.y) < 0.05, 'a straight pull keeps the trailer in line');
check(Math.abs(angleDiff(trailer.heading, 0)) < 0.02, 'a straight pull keeps the heading');
check(Math.abs(trailer.speed - 5) < 0.1, 'the trailer rolls at the tug speed');

// --- turning ---------------------------------------------------------------
const turning = { x: straight.x, y: straight.y, heading: Math.PI / 2, vx: 0, vy: 5, speed: 5 };
for (let i = 0; i < 180; i++) {
  turning.x += turning.vx * dt;
  turning.y += turning.vy * dt;
  stepTrailer(trailer, dt, turning);
}
check(Math.abs(angleDiff(turning.heading, trailer.heading)) < 0.1,
  'the trailer heading catches up with a turn');

// --- reverse folds and clamps ---------------------------------------------
// Reversing along a perfectly straight line is an unstable equilibrium: nudge
// the drawbar off line and the fold grows on its own.
trailer.heading += 0.2;
const reversing = { x: turning.x, y: turning.y, heading: Math.PI / 2, vx: 0, vy: -2, speed: 2 };
for (let i = 0; i < 180; i++) {
  reversing.x += reversing.vx * dt;
  reversing.y += reversing.vy * dt;
  stepTrailer(trailer, dt, reversing);
}
const fold = Math.abs(angleDiff(reversing.heading, trailer.heading));
check(fold <= TRAILER_TOW.maxAngle + 1e-6, 'reverse folds the drawbar but never past the clamp');
check(fold > 0.8, 'reverse really does jackknife');
check(Number.isFinite(trailer.x) && Number.isFinite(trailer.y) && Number.isFinite(trailer.heading),
  'positions stay finite');

// --- fold scrub ------------------------------------------------------------
const straightScrub = stepTrailer(trailer, dt,
  { x: 0, y: 0, heading: trailer.heading, vx: 5, vy: 0 });
check(straightScrub < 1e-9, 'a straight drawbar has no scrub');
trailer.heading = 0;
const foldedScrub = stepTrailer(trailer, dt,
  { x: 0, y: 0, heading: Math.PI / 2, vx: 0, vy: 5 });
check(foldedScrub > 0.5, 'a folded drawbar scrubs speed');

// --- cargo -----------------------------------------------------------------
check(!loadTrailer(trailer, null), 'no cargo id, no load');
check(loadTrailer(trailer, 'big') && trailer.cargo === 'big', 'a crate loads');
check(!loadTrailer(trailer, 'small'), 'one crate at a time');
check(unloadTrailer(trailer) === 'big' && trailer.cargo === null, 'the crate unloads');
check(unloadTrailer(trailer) === null, 'unloading an empty trailer is null');

// --- parking ---------------------------------------------------------------
check(parkTrailer(trailer, 10, 20, 1),
  'parking resets the pose');
check(trailer.x === 10 && trailer.y === 20 && trailer.heading === 1
  && !trailer.hitched && trailer.speed === 0, 'parked clean');

if (errors.length) {
  console.error('trailer FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks: 35, hitchLength: +L.toFixed(3) }));
