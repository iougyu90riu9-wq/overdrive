// Headless checks for the AI traffic system. No browser, no Phaser.
// Run with: npm run traffic
import { TrafficSystem, makeTrafficPaths, TRAFFIC_COUNT, TRAFFIC_MODELS, TRAFFIC_STEP } from '../src/physics/Traffic.js';
import { buildTrack } from '../src/data/track.js';
import { buildWorld, surfaceAt } from '../src/data/world.js';

const world = buildWorld();
const track = buildTrack();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };
const headingGap = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
};

const paths = makeTrafficPaths(track);
ok(paths.length >= 5, 'ring, village and countryside loops exist: ' + paths.length);
const ids = new Set(paths.map((p) => p.id));
for (const need of ['ring', 'village', 'north', 'east', 'south', 'circle']) {
  ok(ids.has(need), need + ' loop exists');
}
for (const p of paths) {
  const minLength = p.id === 'circle' ? 100 : 300;
  ok(p.length > minLength && Number.isFinite(p.length), p.id + ' length sane: ' + p.length);
  ok(p.pts.length > 10, p.id + ' is sampled densely');
  let finite = true;
  for (const c of p.caps) if (!Number.isFinite(c) || c <= 0) finite = false;
  ok(finite, p.id + ' speed caps are finite and positive');
  ok(p.speedAt(0) > 0 && p.speedAt(p.length / 2) > 0, p.id + ' samples wrap around');

  // The path must be closed: stepping a whole lap returns to the same place.
  const a = p.poseAt(0, 0), b = p.poseAt(p.length, 0);
  ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.001, p.id + ' loop closes');

  // Lane offset is exactly two metres to the right of the centerline.
  const s = p.sample(0), lane = p.poseAt(0, 2);
  ok(Math.hypot(lane.x - (s.x + Math.sin(s.heading) * 2),
    lane.y - (s.y - Math.cos(s.heading) * 2)) < 1e-9, p.id + ' right-hand lane offset');
}

// Every lane position, not just the sampled 60 s, must stay on tarmac.
for (const p of paths) {
  let offTarmac = 0;
  for (let d = 0; d < p.length; d += 4) {
    const q = p.poseAt(d, p.lane);
    const k = surfaceAt(world, q.x, q.y).kind;
    if (k === 'grass' || k === 'mud') offTarmac++;
  }
  ok(offTarmac === 0, p.id + ' lane never cuts across grass: ' + offTarmac);
}

// Baked behaviour: signals, junction slow zones and overtaking windows.
for (const p of paths) {
  ok(p.signal.length === p.pts.length && p.junction.length === p.pts.length
    && p.overtake.length === p.pts.length, p.id + ' baked flags cover every sample');
  ok(Array.from(p.signal).every((v) => v <= 2), p.id + ' signal values are 0/1/2');
}
const village = paths[1];
ok(village.turns.length >= 4, 'village rectangle has four baked corners');
ok(village.turns.every((t) => t.dir === 1 || t.dir === -1), 'corners keep a direction');
const lit = village.signal.findIndex((v) => v !== 0);
ok(lit >= 0 && village.signalAt(village.cum[lit]) === village.signal[lit],
  'turn signal can be looked up by arc length');
ok(Array.from(village.overtake).some((v) => v === 1), 'straights permit overtaking');
ok(Array.from(village.overtake).some((v) => v === 0), 'corners/junctions forbid overtaking');
const junctionSample = Array.from(village.junction).findIndex((v) => v === 1);
ok(junctionSample >= 0, 'village junctions are baked into the path');
ok(village.caps[junctionSample] <= 7, 'junction caps speed: ' + village.caps[junctionSample]);

// A tight corner has a lower speed cap than a straight.
const road = paths[1];
const caps = Array.from(road.caps);
ok(Math.min(...caps) < Math.max(...caps) * 0.7, 'corners get a lower speed target than straights');

const traffic = new TrafficSystem({ track, count: TRAFFIC_COUNT, seed: 7 });
ok(traffic.cars.length === TRAFFIC_COUNT, 'bounded car count: ' + traffic.cars.length);
traffic.reset({ x: 0, y: 0 });
ok(traffic.cars.every((c) => Math.hypot(c.x, c.y) > 28), 'spawn keeps clear of the player');
ok(traffic.cars.every((c) => {
  const k = surfaceAt(world, c.x, c.y).kind;
  return k === 'road' || k === 'ring' || k === 'highway';
}), 'every car starts on tarmac');

// --- randomized fleet: same seed reproduces it, no seed varies it ----------
const fleetA = new TrafficSystem({ paths, count: 8, seed: 42 });
const fleetB = new TrafficSystem({ paths, count: 8, seed: 42 });
ok(fleetA.cars.every((c, i) => c.model.sprite === fleetB.cars[i].model.sprite
  && c.model.color === fleetB.cars[i].model.color
  && c.pathIndex === fleetB.cars[i].pathIndex), 'same seed, same fleet and routes');
ok(fleetA.cars.every((c) => TRAFFIC_MODELS.some((m) => m.sprite === c.model.sprite)
  && Number.isInteger(c.model.color)), 'every car has a real model and paint');
ok(fleetA.cars.every((c) => c.pathIndex >= 0 && c.pathIndex < paths.length),
  'every car is assigned to a loop');
const auto = new TrafficSystem({ paths }); // no seed, no count
ok(auto.seed >= 0 && auto.seed < 4294967296, 'default seed is randomized, not fixed');
ok(auto.count >= TRAFFIC_COUNT - 2 && auto.count <= TRAFFIC_COUNT + 2,
  'default fleet size varies within bounds: ' + auto.count);

// --- random routes: junction events are precomputed and can be taken ------
const router = new TrafficSystem({ paths, count: 1, seed: 7, routeChance: 1 });
const eventPath = router.routeTable.findIndex((list) => list.length > 0);
ok(eventPath >= 0, 'the loop network has junction transfer points');
const routeEvent = router.routeTable[eventPath][0];
const routeCar = router.cars[0];
routeCar.path = paths[eventPath];
routeCar.pathIndex = eventPath;
routeCar.homeLane = paths[eventPath].lane;
routeCar.lane = routeCar.homeLane;
routeCar.laneTarget = routeCar.homeLane;
routeCar.d = (routeEvent.d - 3 + paths[eventPath].length) % paths[eventPath].length;
routeCar.speed = 8; routeCar.cruise = 8; routeCar.routeTimer = 0; routeCar.mode = 'path';
const routePose = paths[eventPath].poseAt(routeCar.d, routeCar.lane);
routeCar.x = routePose.x; routeCar.y = routePose.y; routeCar.heading = routePose.heading;
const startPath = routeCar.pathIndex;
for (let i = 0; i < 180 && routeCar.pathIndex === startPath; i++) {
  router.update(1 / 60, { x: routeCar.x, y: routeCar.y });
}
ok(routeCar.pathIndex !== startPath, 'a car turns onto another loop at a junction');
ok(routeCar.mode === 'merge' || routeCar.mode === 'path', 'route change stays on the road');
const settled = router.cars[0];
for (let i = 0; i < 300 && settled.mode !== 'path'; i++) {
  router.update(1 / 60, { x: settled.x, y: settled.y });
}
ok(settled.mode === 'path', 'a routed car settles back onto its lane');

// Cars stay glued to their lane and keep sane speeds over a long run.
const observer = { x: 150, y: 150 };
let worstLane = 0, maxSpeed = 0, minGap = Infinity;
const t0 = performance.now();
for (let i = 0; i < 3600; i++) {
  traffic.update(1 / 60, observer);
  for (const c of traffic.cars) {
    // A car mid-merge (after a shunt or a random turn) is deliberately off
    // its lane; only settled path-followers are measured against it.
    if (c.mode === 'path') {
      const p = c.path.sample(c.d);
      worstLane = Math.max(worstLane, Math.hypot(c.x - p.x, c.y - p.y));
    }
    maxSpeed = Math.max(maxSpeed, c.speed);
    if (Number.isNaN(c.x + c.y + c.heading + c.speed)) fails++;
    if (c.gap < minGap) minGap = c.gap;
  }
}
const elapsed = performance.now() - t0;
ok(worstLane < 3, 'cars follow their lane, max deviation ' + worstLane.toFixed(3) + ' m');
ok(maxSpeed <= 24, 'speed cap respected: ' + maxSpeed.toFixed(2) + ' m/s');
ok(minGap > 3.5, 'following distance held: ' + minGap.toFixed(2) + ' m');
ok(traffic.cars.every((c) => {
  const k = surfaceAt(world, c.x, c.y).kind;
  return k === 'road' || k === 'ring' || k === 'highway';
}), 'cars still on tarmac after 60 s');
console.log('60 s of traffic simulation: ' + elapsed.toFixed(1) + ' ms for '
  + (3600 * TRAFFIC_COUNT) + ' car updates');
// Generous frame-budget guard: traffic simulation must stay far below 1 ms
// per frame even on a slow CI machine (16.7 ms is a whole 60 Hz frame).
ok(elapsed < 250, 'traffic simulation stays cheap: ' + elapsed.toFixed(1) + ' ms / 3600 frames');

// A stationary player directly ahead makes a car lift off.
const one = new TrafficSystem({ paths, count: 1, seed: 1 });
const c = one.cars[0];
c.path = road;
c.d = 100; // middle of the long x=300 straight
c.speed = 14; c.cruise = 14; c.lane = 2;
const ahead = road.poseAt(c.d + 30, 2);
for (let i = 0; i < 180; i++) one.update(1 / 60, ahead);
ok(c.speed < 5, 'car brakes for the player ahead, speed ' + c.speed.toFixed(2));
ok(Math.hypot(c.x - ahead.x, c.y - ahead.y) > 3, 'car keeps clear of the player');

// Distant cars still advance, just at a lower update rate.
const far = new TrafficSystem({ paths, count: 1, seed: 3 });
const fc = far.cars[0];
fc.path = road; fc.d = 200; fc.speed = 12; fc.cruise = 12;
const d0 = fc.d;
for (let i = 0; i < 12; i++) far.update(1 / 60, { x: -2000, y: -2000 });
ok(fc.d - d0 > 0.5, 'far cars keep circulating at LOD rate: ' + (fc.d - d0).toFixed(2) + ' m');

// Enabled flag and count changes are cheap and deterministic.
far.setEnabled(false);
const frozen = fc.d;
for (let i = 0; i < 60; i++) far.update(1 / 60, fc);
ok(fc.d === frozen, 'disabled traffic does not move');
far.setCount(4);
ok(far.cars.length === 4, 'count can be changed at runtime');

const a = new TrafficSystem({ track, count: 8, seed: 42 });
const b = new TrafficSystem({ track, count: 8, seed: 42 });
for (let i = 0; i < 300; i++) {
  a.update(1 / 60, observer);
  b.update(1 / 60, observer);
}
ok(a.cars.every((car, i) => Math.abs(car.d - b.cars[i].d) < 1e-9
  && car.pathIndex === b.cars[i].pathIndex), 'same seed, same traffic');

// --- impact-driven drift: promote-on-hit, bounded and recoverable ---------
function place(sys, car, path, d, speed) {
  car.path = path; car.d = d; car.speed = speed; car.cruise = speed;
  car.lane = path.lane; car.homeLane = path.lane; car.laneTarget = path.lane;
  car.mode = 'path'; car.yawRate = 0;
  car.freeTimer = 0; car.mergeD = d; car.mergeTimer = 0; car.cooldown = 0;
  car.passTimer = 0; car.passCooldown = 0; car.braking = false; car.signal = 0;
  car.ahead = null; car.gap = Infinity;
  car.heading = 0; // known orientation so the spin/slide checks are exact
  car.vx = speed; car.vy = 0;
  const pose = path.poseAt(d, car.lane);
  car.x = pose.x; car.y = pose.y;
}

// A gentle touch only sheds speed; it must not eject the car from its lane.
const soft = new TrafficSystem({ paths, count: 1, seed: 11 });
const sc = soft.cars[0];
place(soft, sc, road, 100, 10);
ok(soft.impact(sc, 1, 0, 1.0, 1.25) === false, 'soft hit does not promote');
ok(sc.mode === 'path' && Math.abs(sc.speed - 9.9) < 1e-9, 'soft hit only costs speed');

// A proper hit promotes the car into a cheap free slide with spin.
const hard = new TrafficSystem({ paths, count: 1, seed: 12 });
const hc = hard.cars[0];
place(hard, hc, road, 100, 10);
const hx0 = hc.x, hy0 = hc.y;
ok(hard.impact(hc, 1, 0, 8, 12) === true, 'hard hit promotes the car');
ok(hc.mode === 'free' && Math.abs(hc.yawRate) > 0.15, 'loose car has a yaw rate');
ok(hc.vx < 10, 'loose car takes the impact velocity');
for (let i = 0; i < 30; i++) hard.update(1 / 60, { x: hx0, y: hy0 });
ok(Math.hypot(hc.x - hx0, hc.y - hy0) > 0.5, 'loose car slides away');
ok(Math.abs(hc.heading) > 0.05, 'loose car rotates while adrift');
ok(hc.braking === true, 'a hit car keeps its brake tails lit while startled');
// An angled shunt must visibly rotate the car before it drifts; a car that
// only translates sideways reads as a crab, not a collision.
const angled = new TrafficSystem({ paths, count: 1, seed: 14 });
const ac = angled.cars[0];
place(angled, ac, road, 100, 10);
angled.impact(ac, 0.7, 0.7, 8, 10);
for (let i = 0; i < 20; i++) angled.update(1 / 60, { x: ac.x + 60, y: ac.y + 60 });
ok(Math.abs(ac.heading) > 0.15, 'angled shunt rotates before the slide: '
  + Math.abs(ac.heading).toFixed(3) + ' rad');
let rejoined = false, sawMerge = false, worstStep = 0, px = hc.x, py = hc.y;
let mergeFrames = 0, worstMergeCrab = 0;
for (let i = 0; i < 600 && !rejoined; i++) {
  hard.update(1 / 60, { x: hx0, y: hy0 });
  if (hc.mode === 'merge') {
    sawMerge = true;
    mergeFrames++;
    worstStep = Math.max(worstStep, Math.hypot(hc.x - px, hc.y - py));
    if (mergeFrames > 8) {
      worstMergeCrab = Math.max(worstMergeCrab,
        headingGap(hc.heading, Math.atan2(hc.vy, hc.vx)));
    }
  }
  px = hc.x; py = hc.y;
  rejoined = hc.mode === 'path';
}
ok(sawMerge, 'recovery passes through a merge phase instead of teleporting');
ok(worstStep < 2.5, 'merge moves smoothly, largest step ' + worstStep.toFixed(2) + ' m');
ok(worstMergeCrab < 0.35, 'merging car steers along its motion, crab '
  + worstMergeCrab.toFixed(3) + ' rad');
ok(rejoined, 'loose car rejoins its path');
ok(hc.cooldown > 0, 'rejoined car gets a no-instant-rekick cooldown');
ok(hc.braking === false, 'brake tails go out once the startle wears off');
ok(surfaceAt(world, hc.x, hc.y).kind === 'road', 'rejoined car is back on tarmac');
const before = hc.speed;
ok(hard.impact(hc, 1, 0, 8, 12) === false && hc.mode === 'path',
  'cooldown blocks an immediate second promotion');
ok(hc.speed < before, 'a blocked promotion still sheds speed');

// No matter how many times the player connects, only maxFree cars are loose.
const many = new TrafficSystem({ paths, count: 3, seed: 13 });
for (let i = 0; i < 3; i++) place(many, many.cars[i], road, 100 + i * 60, 10);
for (const car of many.cars) many.impact(car, 1, 0, 6, 7.5);
const loose = many.cars.filter((c) => c.mode === 'free').length;
ok(loose <= many.maxFree, 'free-car budget holds: ' + loose + ' of ' + many.maxFree);
ok(many.cars[0].mode === 'merge', 'oldest loose car starts merging home first');

// Traffic that overlaps another car (a junction conflict or a shunt into a
// neighbour) separates instead of driving straight through it.
const pair = new TrafficSystem({ paths: [road], count: 2, seed: 15 });
const pa = pair.cars[0], pb = pair.cars[1];
place(pair, pa, road, 100, 8);
place(pair, pb, road, 101.2, 8);
const pairD0 = Math.hypot(pa.x - pb.x, pa.y - pb.y);
pair.update(1 / 60, { x: pa.x + 60, y: pa.y + 60 });
const pairD1 = Math.hypot(pa.x - pb.x, pa.y - pb.y);
ok(pairD1 > pairD0 + 0.2, 'overlapping traffic cars are pushed apart: '
  + pairD0.toFixed(2) + ' -> ' + pairD1.toFixed(2));
ok(pa.speed < 8 || pb.speed < 8, 'a car-to-car rub bleeds speed');

// Recovery adopts the nearest road instead of dragging a stranded car back
// across the map to its original loop.
const switched = new TrafficSystem({ paths, count: 1, seed: 16 });
const sw = switched.cars[0];
place(switched, sw, road, 100, 8);
const driftPose = paths[0].poseAt(0, paths[0].lane);
sw.x = driftPose.x; sw.y = driftPose.y; sw.mode = 'free'; sw.d = 100;
switched.rejoin(sw);
ok(sw.path.id !== road.id && sw.pathIndex === 0,
  'a stranded car merges onto the nearest loop: ' + sw.path.id);

// A heavier car takes a smaller share of a hit and needs more closing speed
// before it is knocked off its line.
const lightKick = new TrafficSystem({ paths, count: 1, seed: 17 });
const lk = lightKick.cars[0];
place(lightKick, lk, road, 100, 10);
ok(lightKick.impact(lk, 1, 0, 2.8, 4, { share: 0.5 }) === true,
  'an equal-mass share keeps the normal kick threshold');
const heavyKick = new TrafficSystem({ paths, count: 1, seed: 18 });
const hk = heavyKick.cars[0];
place(heavyKick, hk, road, 100, 10);
ok(heavyKick.impact(hk, 1, 0, 2.8, 4, { share: 0.3 }) === false,
  'a heavy traffic car resists the same shunt');

// Overtaking must check physical occupancy of the target lane, not just the
// lane numbers of the car in front.
let blockD = 0;
for (let d = 0; d < village.length; d += 5) {
  if (village.overtakeAt(d) && village.overtakeAt(d + 20)) { blockD = d; break; }
}
const blocked = new TrafficSystem({ paths: [village], count: 3, seed: 19 });
const bf = blocked.cars[0], bl = blocked.cars[1], other = blocked.cars[2];
place(blocked, bf, village, blockD, 12);
place(blocked, bl, village, blockD + 10, 4);
place(blocked, other, village, blockD - 4, 12);
other.lane = village.lane - 2.8; other.laneTarget = other.lane;
other.passTimer = 3.2;
blocked.rebuildCells(); // place() moved the cars; the grid is rebuilt each frame in play
blocked.update(1 / 60, { x: bf.x + 60, y: bf.y + 60 });
ok(bf.passTimer === 0, 'an occupied left lane blocks the overtake');

// Scripted impacts stay deterministic.
const d1 = new TrafficSystem({ paths, count: 4, seed: 21 });
const d2 = new TrafficSystem({ paths, count: 4, seed: 21 });
for (let i = 0; i < 240; i++) {
  if (i === 60) {
    d1.impact(d1.cars[0], 1, 0, 8, 10); d2.impact(d2.cars[0], 1, 0, 8, 10);
  }
  d1.update(1 / 60, observer); d2.update(1 / 60, observer);
}
ok(d1.cars.every((car, i) => car.d === d2.cars[i].d
  && car.mode === d2.cars[i].mode && car.x === d2.cars[i].x),
  'impacts keep traffic deterministic');

// Junction priority: a baked slow zone makes a fast arrival brake, with a
// different yield factor per car so the crossing looks staggered.
const yieldSys = new TrafficSystem({ paths: [village], count: 1, seed: 31 });
const yc = yieldSys.cars[0];
place(yieldSys, yc, village, village.cum[junctionSample], 12);
const yieldObs = { x: yc.x + 60, y: yc.y + 60 }; // close enough for full-rate LOD
yieldSys.update(1 / 60, yieldObs);
ok(yc.braking === true, 'junction slow zone makes an approaching car brake');
ok(yc.speed < 12, 'junction car sheds speed: ' + yc.speed.toFixed(2));
ok(yc.yieldFactor !== 1, 'cars have staggered junction priority');

// A car stopped dead in a queue keeps facing its road: at zero speed the
// travel vector vanishes and atan2(0, ±0) is 0 or π, which used to slowly
// rotate the car to face east/west while it waited.
const queued = new TrafficSystem({ paths: [village], count: 1, seed: 35 });
const qc = queued.cars[0];
let southD = 0;
for (let d = 0; d < village.length; d += 2) {
  if (Math.abs(village.sample(d).heading + Math.PI / 2) < 0.05) { southD = d; break; }
}
place(queued, qc, village, southD, 0);
qc.heading = village.sample(southD).heading;
qc.cruise = 0;
for (let i = 0; i < 120; i++) queued.update(1 / 60, { x: qc.x + 50, y: qc.y + 50 });
const stopGap = headingGap(qc.heading, village.sample(southD).heading);
ok(qc.speed === 0, 'the queue car stays stopped');
ok(stopGap < 0.05, 'a stopped car keeps facing its road, gap ' + stopGap.toFixed(3));

// Signalling follows the baked corner index rather than a runtime scan.
const sigD = village.cum[lit];
const sigSys = new TrafficSystem({ paths: [village], count: 1, seed: 32 });
const sc2 = sigSys.cars[0];
place(sigSys, sc2, village, sigD, 8);
sigSys.update(1 / 60, { x: sc2.x + 60, y: sc2.y + 60 });
ok(sc2.signal === village.signal[lit], 'corner signal reaches the car state');

// Overtaking: a car behind a genuinely slower one changes lane on a straight.
let safeD = 0;
for (let d = 0; d < village.length; d += 5) {
  if (village.overtakeAt(d) && village.overtakeAt(d + 20)) { safeD = d; break; }
}
const passSys = new TrafficSystem({ paths: [village], count: 2, seed: 33 });
const follower = passSys.cars[0], leader = passSys.cars[1];
place(passSys, follower, village, safeD, 12);
place(passSys, leader, village, safeD + 10, 4);
const passObs = { x: follower.x + 60, y: follower.y + 60 };
passSys.update(1 / 60, passObs);
ok(follower.passTimer > 0, 'slow leader triggers an overtake on a straight');
ok(follower.laneTarget < follower.homeLane, 'overtake targets the left lane');
ok(follower.passCooldown > 0, 'overtake has a cooldown');
const lane0 = follower.lane;
for (let i = 0; i < 90; i++) passSys.update(1 / 60, passObs);
ok(follower.lane < lane0 - 0.5, 'lane change actually moves the car across');
ok(follower.braking === false, 'once clear of the leader it stops braking for the gap');
// Mid-change, the nose points into the gap rather than staying parallel to
// the verge while the car slides sideways.
const laneSys2 = new TrafficSystem({ paths: [village], count: 2, seed: 34 });
const f2 = laneSys2.cars[0], l2 = laneSys2.cars[1];
place(laneSys2, f2, village, safeD, 12);
place(laneSys2, l2, village, safeD + 10, 4);
const obs2 = { x: f2.x + 60, y: f2.y + 60 };
for (let i = 0; i < 25; i++) laneSys2.update(1 / 60, obs2);
const laneCrab = headingGap(f2.heading, Math.atan2(f2.vy, f2.vx));
ok(f2.laneTarget < f2.homeLane && laneCrab < 0.1,
  'lane change steers along travel, crab ' + laneCrab.toFixed(3) + ' rad');

// Allocation-free queries and reused gap buckets: the hot loop creates none.
const scratch = { x: 0, y: 0, heading: 0, idx: 0 };
ok(road.sampleInto(10, scratch) === scratch, 'sampleInto writes into a caller scratch');
ok(road.poseInto(10, 2, scratch) === scratch, 'poseInto writes into the same scratch');
const buckets = traffic._gapGroups;
traffic.updateGaps();
ok(traffic._gapGroups === buckets && buckets.every(Array.isArray), 'gap buckets are reused');

// Fixed timestep: 1 s of wall time at 60, 30 or 120 Hz gives the same state.
const fixedA = new TrafficSystem({ paths, count: 4, seed: 44 });
const fixedB = new TrafficSystem({ paths, count: 4, seed: 44 });
const fixedC = new TrafficSystem({ paths, count: 4, seed: 44 });
for (let i = 0; i < 60; i++) fixedA.update(1 / 60, observer);
for (let i = 0; i < 30; i++) fixedB.update(1 / 30, observer);
for (let i = 0; i < 120; i++) fixedC.update(1 / 120, observer);
const same = (a, b) => a.cars.every((car, i) => Math.abs(car.d - b.cars[i].d) < 1e-6
  && Math.abs(car.x - b.cars[i].x) < 1e-6);
ok(Math.abs(TRAFFIC_STEP - 1 / 60) < 1e-12, 'fixed step is 1/60 s');
ok(same(fixedA, fixedB), 'same state at 60 and 30 Hz');
ok(same(fixedA, fixedC), 'same state at 60 and 120 Hz');

// Spatial buckets keep collision/proximity queries local at high car counts.
const grid = new TrafficSystem({ paths, count: 24, seed: 55, visibleBudget: 3 });
grid.update(1 / 60, { x: 0, y: 0 });
const query = grid.cars[0];
const buf = [];
const near = grid.carsNear(query.x, query.y, 20, buf);
ok(near.includes(query), 'carsNear finds a car at the query point');
ok(near.every((c) => Math.hypot(c.x - query.x, c.y - query.y) <= 20),
  'carsNear respects the radius');
const farCar = grid.cars.find((c) => Math.hypot(c.x - query.x, c.y - query.y) > 100);
ok(farCar && !near.includes(farCar), 'carsNear excludes distant cars');

// On-screen budget: at most `max` indices, nearest first, inside the window.
const vis = grid.visibleCars(150, 150, 400, 400, 3, buf);
ok(vis.length <= 3, 'visible budget caps the posed sprites: ' + vis.length);
let prevSq = -1;
for (const i of vis) {
  const sq = (grid.cars[i].x - 150) ** 2 + (grid.cars[i].y - 150) ** 2;
  ok(sq >= prevSq, 'visible cars are ordered nearest first');
  prevSq = sq;
}
const all = grid.visibleCars(150, 150, 1e6, 1e6, 100, buf);
ok(all.length === grid.cars.length, 'an unlimited budget shows every car in view');
ok(traffic.visibleBudget === 16, 'default on-screen budget is bounded');

console.log(fails ? fails + ' FAILURES' : 'traffic: all checks passed');
process.exit(fails ? 1 : 0);
