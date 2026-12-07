// Headless validation of the elevation zone: data integrity, deck layering,
// slope physics, airborne launch/landing and unchanged flat behaviour.
// Run: node test/elevation.mjs   (or npm run elevation)
import { MODELS } from '../src/data/cars.js';
import { buildTrack } from '../src/data/track.js';
import { makeTrafficPaths } from '../src/physics/Traffic.js';
import { inLake, VILLAGE } from '../src/data/world.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { TrackedPhysics } from '../src/physics/TrackedPhysics.js';
import { HalfTrackPhysics } from '../src/physics/HalfTrackPhysics.js';
import {
  ZONE, HILLS, DECKS, groundAt, terrainHeight, terrainSlope,
  gradeAlong, inZone, FLAT, DECK_TIERS, carDrawDepth, ceilingAt, groundAndCeiling,
} from '../src/data/elevation.js';

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false, kind: 'road' };
const dt = 1 / 120;
let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) {
    console.error('FAIL ' + label);
    process.exitCode = 1;
  }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// ---------- zone isolation ----------
const track = buildTrack();
const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
ok(!overlap(ZONE, track.bounds), 'zone clears the test ring');
ok(!overlap(ZONE, VILLAGE), 'zone clears the village');
let lakeHit = false, trafficHit = false;
for (let x = ZONE.minX; x <= ZONE.maxX; x += 10) {
  for (let y = ZONE.minY; y <= ZONE.maxY; y += 10) {
    if (inLake(x, y, 5)) lakeHit = true;
  }
}
for (const path of makeTrafficPaths(track)) {
  for (const p of path.pts) if (inZone(p.x, p.y, 2)) trafficHit = true;
}
ok(!lakeHit, 'zone clears the lake');
ok(!trafficHit, 'no traffic loop enters the zone');
ok(near(groundAt(0, 0).z, 0) && near(groundAt(0, 0).slopeX, 0), 'world outside zone is flat');

// ---------- terrain ----------
let minH = Infinity, maxH = -Infinity, edgeMax = 0;
for (let x = ZONE.minX; x <= ZONE.maxX; x += 5) {
  for (let y = ZONE.minY; y <= ZONE.maxY; y += 5) {
    const h = terrainHeight(x, y);
    minH = Math.min(minH, h); maxH = Math.max(maxH, h);
  }
}
for (let x = ZONE.minX; x <= ZONE.maxX; x += 5) {
  edgeMax = Math.max(edgeMax, Math.abs(terrainHeight(x, ZONE.minY)), Math.abs(terrainHeight(x, ZONE.maxY)));
}
for (let y = ZONE.minY; y <= ZONE.maxY; y += 5) {
  edgeMax = Math.max(edgeMax, Math.abs(terrainHeight(ZONE.minX, y)), Math.abs(terrainHeight(ZONE.maxX, y)));
}
ok(maxH >= 3 && maxH <= 8, 'hill heights stay in the 3-8 m band');
ok(near(minH, 0, 0.01), 'terrain never dips below zero');
ok(edgeMax < 0.01, 'terrain falls to zero at the zone edge (no cliff)');
const slope = terrainSlope(980, -140);
ok(slope.x > 0.01, 'west flank of the hill slopes uphill to the east');
ok(gradeAlong({ slopeX: slope.x, slopeY: slope.y }, 0) > 0, 'gradeAlong reports uphill for heading east');
ok(gradeAlong({ slopeX: slope.x, slopeY: slope.y }, Math.PI) < 0, 'gradeAlong reports downhill heading west');

// ---------- deck layering ----------
const under = groundAt(1120, -130, 0);
const above = groundAt(1120, -130, 6);
ok(under.kind === 'terrain' && under.z < 3, 'a car at ground level passes under the bridge');
ok(above.kind === 'road' && above.deckId === 'bridge' && above.z > 4, 'a falling car lands on the bridge deck');
ok(groundAt(968, -100, 3).deckId === 'jump-ramp', 'ramp deck is drivable while climbing it');
ok(groundAt(968, -100, 0).deckId === null, 'ramp does not grab a car from below');
ok(DECKS.length >= 3, 'hill road, bridge and ramp decks are all authored');
ok(groundAt(968, -20, 0.5).deckId === 'jump-ramp', 'ramp start registers as on the deck at z=0');
ok(groundAt(1120, -292, 0.5).deckId === 'bridge', 'bridge start registers as on the deck at z=0');
ok(groundAt(1190, -95, 0.5).deckId === 'hill-road', 'hill road end registers as on the deck at z=0');
ok(groundAt(1195, -95, 0.5, 1.15).deckId === 'hill-road', 'a car body touching the deck end registers on it');
ok(groundAt(1195, -95, 0.5).deckId === null, 'without footprint padding the centre alone stays on terrain');

// Under/over render registration. A car on a low stretch of the hill road must
// sit above that road's whole tier but still below the taller bridge; on the
// bridge it must sit above both. This caught a bug where the hill road's crest
// depth hid the car on its lower sections.
const hillTier = DECK_TIERS.get('hill-road');
const bridgeTier = DECK_TIERS.get('bridge');
const rampTier = DECK_TIERS.get('jump-ramp');
ok(hillTier < bridgeTier && bridgeTier < rampTier, 'deck tiers are ordered by height');
const onHillDepth = carDrawDepth(groundAt(1135, -118, 2.1), 1.6);
ok(onHillDepth > hillTier && onHillDepth < bridgeTier, 'car on the hill road is above it but below the bridge');
const underDepth = carDrawDepth(groundAt(1120, -130, 1.8), 1.3);
ok(underDepth < bridgeTier, 'car passing under the bridge draws behind it');
const onBridgeDepth = carDrawDepth(groundAt(1120, -130, 5.7), 5.2);
ok(onBridgeDepth > bridgeTier && onBridgeDepth > hillTier, 'car on the bridge draws above both roads');
ok(carDrawDepth(groundAt(968, -100, 3.5), 2.1) > rampTier, 'car on the ramp draws above its deck');

// Undersides: a low deck above the wheels is a ceiling the car hits, not a
// surface it snaps through to the top. Ramp entry at ground level still works,
// and footprint padding must not widen sideways into a neighbouring bridge.
const lowPass = groundAndCeiling(1120, -250, 2.3, 1.5, 0);
ok(lowPass.ceiling && lowPass.ceiling.deckId === 'bridge', 'a low bridge registers as a ceiling');
ok(lowPass.ground.deckId === null, 'the car is not snapped on top of the low bridge');
const rampEntry = groundAndCeiling(968, -20, 0, 1.5, 1.15);
ok(!rampEntry.ceiling && rampEntry.ground.deckId === 'jump-ramp', 'ramp entry still climbs normally');
ok(groundAt(1126, -250, 0.5, 1.15).deckId === null, 'footprint pad does not widen a bridge sideways');
ok(ceilingAt(1120, -250, 4.8, 1.5, 0) === null, 'a car above the bridge has no ceiling');
ok(ceilingAt(1120, -250, 2.3, 1.5, 1.15)?.deckId === 'bridge',
  'an unconnected bridge still blocks an approach from below');

// The port gangway overlaps the carrier's hull deck before it reaches deck
// height. That continuation must never read as a ceiling: doing so stalls the
// car and drops it into the basin halfway up the ramp.
let rampZ = 0, rampCeilings = 0, rampDrops = 0;
for (let x = 2145; x <= 2265; x += 0.5) {
  const q = groundAndCeiling(x, -300, rampZ, 1.5, 1.15);
  if (q.ceiling) rampCeilings++;
  if (q.ground.deckId === null) rampDrops++;
  rampZ = q.ground.z;
}
ok(rampCeilings === 0, 'the gangway never reports the hull deck as a ceiling');
ok(rampDrops === 0, 'a car climbing the gangway stays on a deck, never in the basin');
ok(near(rampZ, 6.5, 0.01), 'the gangway delivers the car onto the carrier deck');

// ---------- slope physics ----------
function runSlope(slopeX, seconds = 4) {
  const car = new CarPhysics(MODELS[1]);
  car.reset({ x: 0, y: 0, heading: 0 });
  const ground = { z: 0, slopeX, slopeY: 0, kind: 'terrain', deckId: null };
  for (let t = 0; t < seconds; t += dt) {
    car.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ASPHALT, ground);
  }
  return car.speed;
}
const flatSpeed = runSlope(0);
const uphillSpeed = runSlope(0.12);
const downhillSpeed = runSlope(-0.12);
ok(uphillSpeed < flatSpeed, 'uphill slows the car');
ok(downhillSpeed > flatSpeed, 'downhill accelerates the car');
ok(uphillSpeed > 0, 'an 12% grade is climbable');

// Flat behaviour must survive the new argument entirely.
const a = new CarPhysics(MODELS[1]);
const b = new CarPhysics(MODELS[1]);
a.reset({ x: 0, y: 0, heading: 0 });
b.reset({ x: 0, y: 0, heading: 0 });
for (let t = 0; t < 2; t += dt) {
  a.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ASPHALT);
  b.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, ASPHALT, FLAT);
}
ok(near(a.speed, b.speed, 1e-9) && near(a.x, b.x, 1e-9), 'flat car is unchanged with a ground argument');
ok(near(b.elev.z, 0) && !b.elev.airborne, 'flat car never leaves z=0');

// Every drivetrain accepts the new argument without special-casing.
for (const [Model, index] of [[TrackedPhysics, 14], [HalfTrackPhysics, 15]]) {
  const car = new Model(MODELS[index]);
  car.reset({ x: 0, y: 0, heading: 0 });
  car.step(dt, { throttle: 0.5, brake: 0, steer: 0, handbrake: false }, ASPHALT, FLAT);
  ok(Number.isFinite(car.x) && Number.isFinite(car.heading) && near(car.elev.z, 0),
    `${MODELS[index].id} steps with a ground query`);
}

// ---------- ramp launch and landing ----------
const jumper = new CarPhysics(MODELS[1]);
jumper.reset({ x: 968, y: -148, heading: -Math.PI / 2 }); // north, at the lip approach
jumper.elev.reset(groundAt(jumper.x, jumper.y, Infinity).z);
jumper.vy = -12;
let airborneFrames = 0, maxZ = jumper.elev.z, landings = 0;
for (let t = 0; t < 4; t += dt) {
  const ground = groundAt(jumper.x, jumper.y, jumper.elev.z);
  jumper.step(dt, { throttle: 0, brake: 0, steer: 0, handbrake: false },
    ground.kind === 'road' ? ASPHALT : { mu: 0.45, extraDrag: 0.5, grass: true }, ground);
  if (jumper.elev.airborne) airborneFrames++;
  maxZ = Math.max(maxZ, jumper.elev.z);
  if (jumper.elev.justLanded) landings++;
}
ok(jumper.y < -166, 'the car reaches the ramp lip');
ok(airborneFrames > 20, 'the car leaves the ground at the lip');
ok(maxZ > 5.25, 'launch carries the car above the lip height');
ok(landings > 0 && jumper.elev.landing > 0, 'the car lands with a measurable impact');
ok(!jumper.elev.airborne && near(jumper.elev.z, groundAt(jumper.x, jumper.y, jumper.elev.z).z, 0.2),
  'the car settles back onto the surface');

console.log(JSON.stringify({
  checks, failures: process.exitCode ? 1 : 0,
  hills: HILLS.length, decks: DECKS.length,
  hillMaxM: +maxH.toFixed(2), edgeMaxM: +edgeMax.toFixed(4),
  speedsKmh: {
    flat: +(flatSpeed * 3.6).toFixed(1),
    uphill: +(uphillSpeed * 3.6).toFixed(1),
    downhill: +(downhillSpeed * 3.6).toFixed(1),
  },
  jump: { heightM: +maxZ.toFixed(2), airborneFrames, landings, impact: +jumper.elev.landing.toFixed(2) },
}, null, 1));
