// Headless validation of the semi-sim model + autopilot (no Phaser needed).
// Run: node test/sim.mjs [modelIndex] [seconds]
// (3 = Cappuccino, 6 = Trabant, 7 = Polonez 1500, 8 = Mini Cooper,
//  9 = Nuova 500, 10 = Ferrari F40, 11 = Toyota Prius XW10, 12 = GM EV1,
//  13 = Land Cruiser J40, 14 = C2P tracked tractor, 15 = C4P half-track,
//  16–20 = VW Golf Mk I family, 21/22/23 = Polonez 1300 / 2000 / 1500 X,
//  24/25/26/27/28/29 = Fiat 500 Sport / D / F / R, Abarth 595 / 695 SS,
//  30/31/32/33 = Cooper 998 / S 970 / S 1071 / S 1275,
//  34/35 = Cappuccino EA21R 5MT / 3AT,
//  36–45 = VW Type 1 Beetle family (1200 / 1300 / 1302 / 1302 S / 1303 S /
//          1303 Cabriolet / 1500 Cabriolet / 1600 / 1600i / 1100),
//  ...later indices append after; 52 = Peel P50, 53 = Peel P50 revival,
//  54 = locked swap-shop door)
import { MODELS } from '../src/data/cars.js';
import { buildTrack, nearestOnTrack } from '../src/data/track.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { TrackedPhysics } from '../src/physics/TrackedPhysics.js';
import { HalfTrackPhysics } from '../src/physics/HalfTrackPhysics.js';
import { Autopilot } from '../src/physics/Autopilot.js';

const vi = Number(process.argv[2] ?? 1);
const seconds = Number(process.argv[3] ?? 90);
const variant = MODELS[vi];
if (!variant) {
  console.log(JSON.stringify({ error: 'unknown variant index', index: vi }));
  process.exit(1);
}
if (!variant.physics) {
  console.log(JSON.stringify({ variant: variant.id, skipped: true, reason: 'locked teaser has no physics' }));
  process.exit(0);
}
const track = buildTrack();
const type = variant.physics.type;
const Physics = type === 'tracked' ? TrackedPhysics
  : type === 'halftrack' ? HalfTrackPhysics : CarPhysics;
const car = new Physics(variant);
car.reset(track.start);
const ap = new Autopilot(track, variant.aiSkill ?? 0.8);

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
const GRASS = { mu: 0.45, extraDrag: 0.5, grass: true };

const dt = 1 / 120;
let nextCp = 1, laps = 0, offTrack = 0, grinds = 0, maxSpeed = 0;
let lapStart = 0, best = null, last = null;
const lapTimes = [];
let t = 0;
const trace = [];

if (process.env.STRAIGHT) {
  // full-throttle straight line: verify gearing against published top speeds
  while (t < 60) {
    if (car.rpm > variant.redline * 0.9 && car.gear < car.gears.length) car.shift(1);
    car.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ASPHALT);
    maxSpeed = Math.max(maxSpeed, car.speed);
    t += dt;
  }
  console.log(JSON.stringify({
    variant: variant.id, topSpeedKmh: +(maxSpeed * 3.6).toFixed(1),
    publishedKmh: variant.topSpeed, gear: car.gear, rpmAtTop: Math.round(car.rpm),
  }));
  process.exit(0);
}

while (t < seconds) {
  const input = ap.drive(car);
  const near = nearestOnTrack(track, car.x, car.y);
  const surface = near.dist > track.width / 2 ? GRASS : ASPHALT;
  if (surface.grass) offTrack++;
  car.step(dt, input, surface);
  maxSpeed = Math.max(maxSpeed, car.speed);
  const cp = track.cps[nextCp];
  if (Math.hypot(car.x - cp.x, car.y - cp.y) < track.width) {
    if (nextCp === 0) {
      laps++;
      last = t - lapStart;
      lapTimes.push(+last.toFixed(2));
      if (best === null || last < best) best = last;
      lapStart = t;
      nextCp = 1;
    } else {
      nextCp = (nextCp + 1) % track.cps.length;
    }
  }
  if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) {
    trace.push([+t.toFixed(1), Math.round(car.x), Math.round(car.y), +car.speed.toFixed(1), car.gear, nextCp, surface.grass ? 1 : 0]);
  }
  t += dt;
}

console.log(JSON.stringify({
  variant: variant.id, seconds, laps, lapTimes,
  best: best && +best.toFixed(2), maxSpeedKmh: +(maxSpeed * 3.6).toFixed(1),
  offTrackFrames: offTrack, offTrackPct: +(100 * offTrack / (seconds * 120)).toFixed(1),
  grinds,
}, null, 1));
if (process.env.TRACE) console.log(trace.map(r => r.join(',')).join('\n'));
