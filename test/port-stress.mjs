// Stress pass for the east port update: query throughput, long runs, frame-rate
// invariance, ramp/deck entry under load, water drag, traffic containment and
// map/marker behaviour at the new world extent. No Phaser required.
// Run: node test/port-stress.mjs
import { MODELS } from '../src/data/cars.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { TrafficSystem } from '../src/physics/Traffic.js';
import {
  buildWorld, surfaceAt, zoneAt, collidersNear, ROAD_SEGMENTS, JUNCTIONS, WORLD, GRID_EAST,
} from '../src/world.js';
import { groundAt, elevatedSurface, DECKS } from '../src/data/elevation.js';
import {
  ZONE, SHIP, DECK, GANGWAY, STACKS, inPort, inWater,
} from '../src/data/port.js';
import { routeById } from '../src/data/routes.js';
import { fitView, project, edgeMarkers } from '../src/ui/minimap.js';

let checks = 0, failures = 0;
const ok = (cond, label) => {
  checks++;
  if (!cond) { failures++; console.error('FAIL ' + label); }
};
const finite = (v) => Number.isFinite(v);
const near = (a, b, eps) => Math.abs(a - b) <= eps;
const ms = (fn) => {
  const t = process.hrtime.bigint();
  fn();
  return Number(process.hrtime.bigint() - t) / 1e6;
};

// ---------- 1. query throughput ----------
const world = buildWorld();
const roadCount = ROAD_SEGMENTS.length;
const junctionCount = JUNCTIONS.length;
const surfaceMs = ms(() => {
  let acc = 0;
  for (let i = 0; i < 100000; i++) {
    acc += surfaceAt(world, 1600 + (i % 900), -440 + (i % 940)).mu;
  }
  if (!finite(acc)) throw new Error('surfaceAt produced NaN');
});
const groundMs = ms(() => {
  let acc = 0;
  for (let i = 0; i < 100000; i++) {
    acc += groundAt(1650 + (i % 800), -450 + (i % 950), 6.5, 1.15).z;
  }
  if (!finite(acc)) throw new Error('groundAt produced NaN');
});
ok(roadCount < 900, `road segment count stays bounded (${roadCount})`);
ok(junctionCount < 600, `junction count stays bounded (${junctionCount})`);
ok(surfaceMs < 1500, `100k surface queries under 1.5 s (${surfaceMs.toFixed(0)} ms)`);
ok(groundMs < 1500, `100k ground queries under 1.5 s (${groundMs.toFixed(0)} ms)`);
console.log('queries', { roadCount, junctionCount, surfaceMs: +surfaceMs.toFixed(1), groundMs: +groundMs.toFixed(1) });

// ---------- 2. frame-rate invariance on the quay approach ----------
function straight(dt, seconds = 20) {
  const car = new CarPhysics(MODELS[1]);
  car.reset({ x: 1700, y: 300, heading: 0 });
  for (let t = 0; t < seconds; t += dt) {
    const s = surfaceAt(world, car.x, car.y);
    const g = groundAt(car.x, car.y, car.elev.z, 1.15);
    car.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, elevatedSurface(s, g), g);
  }
  return { x: car.x, y: car.y, speed: car.speed, z: car.elev.z };
}
const at30 = straight(1 / 30), at60 = straight(1 / 60), at120 = straight(1 / 120);
const dx = Math.max(Math.abs(at30.x - at120.x), Math.abs(at60.x - at120.x));
ok(dx < 8, `30/60/120 Hz agree within 8 m over 20 s (max ${dx.toFixed(2)} m)`);
ok([at30, at60, at120].every((r) => finite(r.x) && finite(r.speed) && r.z >= -0.01), 'no NaN or negative height at any rate');
console.log('frame rates', { at30: +at30.x.toFixed(1), at60: +at60.x.toFixed(1), at120: +at120.x.toFixed(1), dx: +dx.toFixed(2) });

// ---------- 3. long run: follow the delivery route for 8 simulated minutes ----------
const route = routeById('dealer-port');
let idx = 0;
const car = new CarPhysics(MODELS[1]);
car.reset({ x: route.from.x, y: route.from.y, heading: 0 });
car.elev.reset(groundAt(car.x, car.y, Infinity, 1.15).z);
let worstSpeed = 0, worstZ = 0, airFrames = 0, waypoints = 0;
const dt = 1 / 60;
for (let t = 0; t < 480; t += dt) {
  const wp = route.waypoints[Math.min(idx, route.waypoints.length - 1)];
  const want = Math.atan2(wp[1] - car.y, wp[0] - car.x);
  const err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
  const steer = Math.max(-1, Math.min(1, err * 1.6));
  // A human lifts off for the quay turn and the gangway; the stress driver
  // does the same instead of arriving at 150 km/h and sailing into the water.
  const careful = idx >= 6 || Math.abs(err) > 0.35;
  const speedCap = idx >= 10 ? 9 : careful ? 14 : 40;
  const s = surfaceAt(world, car.x, car.y);
  const g = groundAt(car.x, car.y, car.elev.z, 1.15);
  car.step(dt, {
    throttle: careful && car.speed > speedCap ? 0 : 1,
    brake: careful && car.speed > speedCap + 2 ? 1 : 0,
    steer, handbrake: false,
  }, elevatedSurface(s, g), g);
  // A precise driver tightens the reach on the final quay/ramp turn; the
  // in-game 18 m guidance radius would let a lateness carry into the water.
  const reach = idx >= 10 ? 6 : 18;
  if (Math.hypot(car.x - wp[0], car.y - wp[1]) < reach && idx < route.waypoints.length - 1) {
    idx++; waypoints++;
  }
  worstSpeed = Math.max(worstSpeed, car.speed);
  worstZ = Math.max(worstZ, car.elev.z);
  if (car.elev.airborne) airFrames++;
  if (!finite(car.x) || !finite(car.y) || !finite(car.speed) || !finite(car.elev.z)) {
    ok(false, `long run produced NaN at t=${t.toFixed(1)}`); break;
  }
}
ok(waypoints >= route.waypoints.length - 2, `long run reached ${waypoints}/${route.waypoints.length - 1} waypoints`);
ok(worstZ <= DECK.z + 0.6, `car never rose above the carrier deck (peak ${worstZ.toFixed(2)} m)`);
ok(worstSpeed < 80, `speed stayed physical (${(worstSpeed * 3.6).toFixed(0)} km/h)`);
ok(airFrames < 480 * 60 * 0.1, `less than 10% airborne over the whole run (${airFrames} frames)`);
console.log('long run', {
  seconds: 480, waypoints, peakZ: +worstZ.toFixed(2), peakKmh: +(worstSpeed * 3.6).toFixed(1),
  airFrames, final: { x: +car.x.toFixed(1), y: +car.y.toFixed(1), z: +car.elev.z.toFixed(2) },
  nextTarget: route.waypoints[Math.min(idx, route.waypoints.length - 1)],
});

// ---------- 4. ramp entry at full throttle ----------
const rampCar = new CarPhysics(MODELS[1]);
rampCar.reset({ x: 2080, y: -300, heading: 0 });
rampCar.elev.reset(0);
let maxRampSpeed = 0, peakRampZ = 0;
for (let t = 0; t < 16; t += 1 / 120) {
  const s = surfaceAt(world, rampCar.x, rampCar.y);
  const g = groundAt(rampCar.x, rampCar.y, rampCar.elev.z, 1.15);
  const braking = rampCar.x >= DECK.x;
  rampCar.step(1 / 120,
    { throttle: braking ? 0 : 1, brake: braking ? 1 : 0, steer: 0, handbrake: false },
    elevatedSurface(s, g), g);
  maxRampSpeed = Math.max(maxRampSpeed, rampCar.speed);
  peakRampZ = Math.max(peakRampZ, rampCar.elev.z);
}
ok(rampCar.x > GANGWAY.pts[2][0], `car climbed past the mid-gangway ramp (x=${rampCar.x.toFixed(1)})`);
ok(peakRampZ >= DECK.z - 0.2, `car reached deck height while climbing (peak ${peakRampZ.toFixed(2)} m)`);
// A second car runs the length of the deck to check the surface holds at speed.
const deckCar = new CarPhysics(MODELS[1]);
deckCar.reset({ x: DECK.x, y: -300, heading: -Math.PI / 2 });
deckCar.elev.reset(DECK.z);
let minDeckZ = DECK.z, maxDeckDrift = 0;
for (let t = 0; t < 6; t += 1 / 120) {
  const s = surfaceAt(world, deckCar.x, deckCar.y);
  const g = groundAt(deckCar.x, deckCar.y, deckCar.elev.z, 1.15);
  deckCar.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, elevatedSurface(s, g), g);
  minDeckZ = Math.min(minDeckZ, deckCar.elev.z);
  maxDeckDrift = Math.max(maxDeckDrift, Math.abs(deckCar.x - DECK.x));
}
ok(minDeckZ >= DECK.z - 0.3, `deck holds the car at speed (min z=${minDeckZ.toFixed(2)})`);
ok(maxDeckDrift < DECK.width / 2, `car stays between the rails (max drift ${maxDeckDrift.toFixed(2)} m)`);
ok(!deckCar.elev.airborne, 'car is not left airborne on the deck');
console.log('ramp', { peakZ: +peakRampZ.toFixed(2), peakKmh: +(maxRampSpeed * 3.6).toFixed(1), deckMinZ: +minDeckZ.toFixed(2), drift: +maxDeckDrift.toFixed(2) });

// ---------- 5. water drag vs road ----------
function coast(x, y, seconds = 4) {
  const c = new CarPhysics(MODELS[1]);
  c.reset({ x, y, heading: 0 });
  c.speed = 22; c.vx = 22; c.vy = 0;
  const s = surfaceAt(world, x, y);
  for (let t = 0; t < seconds; t += 1 / 120) {
    c.step(1 / 120, { throttle: 0, brake: 0, steer: 0, handbrake: false }, s, groundAt(x, y, 0, 1.15));
  }
  return c.speed;
}
const waterSpeed = coast(2300, 0), roadSpeed = coast(1900, 200);
ok(surfaceAt(world, 2300, 0).kind === 'water', 'coast test starts on water');
ok(waterSpeed < roadSpeed * 0.75, `water drags harder than tarmac (${waterSpeed.toFixed(1)} vs ${roadSpeed.toFixed(1)} m/s)`);
console.log('coast', { water: +waterSpeed.toFixed(2), road: +roadSpeed.toFixed(2) });

// ---------- 6. stack colliders hold at coarse frame rates ----------
const stack = STACKS.find((s) => s.id === 'stack-2-1');
const hit = collidersNear(world, stack.x + stack.w / 2, stack.y + stack.h / 2, 3)
  .filter((c) => c.type === 'box' && c.id === stack.id);
ok(hit.length === 1, 'a container stack is present as a solid box collider');
for (const step of [1 / 30, 1 / 60, 1 / 120]) {
  let x = stack.x - 8, firstHit = null;
  for (let i = 0; i < 200; i++) {
    x += 40 * step; // 40 m/s, the worst case a car can reach in the yard
    const nearBox = collidersNear(world, x, stack.y + stack.h / 2, 1.5)
      .some((c) => c.type === 'box' && c.id === stack.id);
    if (nearBox && firstHit === null) firstHit = x;
  }
  ok(firstHit !== null && firstHit <= stack.x + 0.5,
    `collider is detected before a 40 m/s car enters the stack at ${Math.round(1 / step)} Hz`);
}

// ---------- 7. traffic stays out of the new district ----------
const traffic = new TrafficSystem({ count: 24, seed: 7 });
for (let i = 0; i < 9000; i++) traffic.update(1 / 30, { x: 1900, y: 0 });
const escaped = traffic.cars.filter((c) => inPort(c.x, c.y, 40));
ok(escaped.length === 0, `no AI traffic entered the port in 5 simulated minutes (${escaped.length})`);
ok(traffic.cars.every((c) => finite(c.x) && finite(c.y) && finite(c.heading)), 'traffic state stayed finite');
console.log('traffic', { cars: traffic.cars.length, seconds: 300, escaped: escaped.length });

// ---------- 8. map / markers at the new extent ----------
const area = { x: 16, y: 16, w: 568, h: 564 };
const frame = fitView(WORLD, area, 40);
const p = project(2000, -200, frame.view, frame.s, frame.ox, frame.oy);
const pins = edgeMarkers([
  { tx: p.x, ty: p.y, priority: 0, d: 0 },
  { tx: frame.ox, ty: frame.oy, priority: 1, d: 100 },
], { x: area.x, y: area.y, w: area.w, h: area.h });
ok(finite(p.x) && finite(p.y) && finite(frame.s), 'port point projects to finite map coordinates');
ok(p.x >= area.x && p.x <= area.x + area.w && p.y >= area.y && p.y <= area.y + area.h, 'port point fits inside the atlas panel');
ok(pins.length === 1 && finite(pins[0].angle), 'off-screen port marker gets an edge angle');
ok(WORLD.maxX > GRID_EAST && zoneAt(world, SHIP.x, SHIP.y) === 'PORT DISTRICT', 'zone naming follows the extended bounds');
ok(DECKS.length >= 5 && inWater(2300, 0) && !inWater(2100, SHIP.y), 'port deck/water queries remain isolated');

console.log(`${checks} stress checks, ${failures} failure${failures === 1 ? '' : 's'}`);
if (failures) process.exitCode = 1;
