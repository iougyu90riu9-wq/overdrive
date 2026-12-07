// Headless validation of the on-foot mode: the pure Walker model, the three
// humie assets, and the scene wiring that exposes the mode. No Phaser needed.
// Run: npm run walk
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Walker, WALK, carGap, carContact } from '../src/physics/Walker.js';
import {
  HUMIE_PRESETS, HUMIE_DEFAULT, resolveHumieColor, nextHumieColor, humieColorName,
} from '../src/data/humie.js';
import { partPixel } from '../src/paint.js';
import { distanceGain, DISTANCE_AUDIO } from '../src/audio/distance.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// ---------- assets ----------
// All three frames share a 640x480 canvas so the legs layer exactly over the
// still body. Read the PNG IHDR rather than trusting the filenames.
const HUMIE = [
  ['human still.png', 'humie-still'],
  ['legs left.png', 'humie-left'],
  ['legs right.png', 'humie-right'],
];
const preload = fs.readFileSync(path.join(root, 'src', 'scenes', 'PreloadScene.js'), 'utf8');
for (const [file, key] of HUMIE) {
  const p = path.join(root, 'Assets', 'humie', file);
  check(fs.existsSync(p), `missing asset Assets/humie/${file}`);
  if (!fs.existsSync(p)) continue;
  const b = fs.readFileSync(p);
  check(b.subarray(1, 4).toString() === 'PNG', `${file}: not a PNG`);
  check(b.readUInt32BE(16) === 640 && b.readUInt32BE(20) === 480,
    `${file}: expected a 640x480 canvas`);
  check(preload.includes(`'${key}'`), `${key}: not loaded by PreloadScene`);
}

// ---------- movement model ----------
const w = new Walker(2, 3, 0);
check(near(w.x, 2) && near(w.y, 3) && near(w.heading, 0), 'constructor did not place the walker');
w.step(0, { x: 1, y: 0 });
check(near(w.x, 2) && near(w.phase, 0), 'a zero dt must not move the walker');

// Walking right accelerates toward the cap, then holds it.
for (let i = 0; i < 120; i++) w.step(1 / 60, { x: 1, y: 0 });
check(w.x > 2 && near(w.y, 3), 'walking right changed the wrong axis');
check(w.speed <= WALK.speed + 1e-6 && w.speed > WALK.speed - 0.01, 'walk speed did not settle at the cap');
check(near(w.heading, 0, 1e-3), 'heading did not turn toward travel direction');
check(w.distance > 0 && w.distance <= (w.x - 2) + 1e-6, 'odometer distance is wrong');
check(w.walking && w.bob !== 0, 'a moving walker should have a stride bob');

// Diagonals are normalised: pressing two keys must not be faster than one.
const d = new Walker(0, 0, 0);
for (let i = 0; i < 60; i++) d.step(1 / 60, { x: 1, y: 1 });
check(d.speed <= WALK.speed + 1e-6, 'diagonal movement exceeds the speed cap');
check(d.x > 0 && d.y > 0 && Math.abs(d.x - d.y) < 1e-6, 'diagonal movement is asymmetric');

// Releasing the keys coasts to a stop, then freezes the stride and distance.
for (let i = 0; i < 60; i++) w.step(1 / 60, { x: 0, y: 0 });
check(near(w.speed, 0), 'walker did not come to rest');
check(!w.walking && w.bob === 0, 'a standing walker should not bob');
const idleDistance = w.distance, idlePhase = w.phase;
for (let i = 0; i < 30; i++) w.step(1 / 60, { x: 0, y: 0 });
check(near(w.distance, idleDistance), 'walker kept drifting after stopping');
check(near(w.phase, idlePhase), 'stride phase advanced while standing still');

// Leg frames swap halfway through a stride and the phase wraps at one.
const stride = new Walker(0, 0, 0);
stride.vx = WALK.speed;
stride.phase = 0.49;
check(stride.legFrame === 0, 'first half of the stride should show the left leg');
stride.step(0.02, { x: 1, y: 0 });
check(stride.phase >= 0.5 && stride.legFrame === 1, 'leg frames did not swap at mid-stride');
stride.phase = 0.99;
stride.step(0.02, { x: 1, y: 0 });
check(stride.phase >= 0 && stride.phase < 1, 'stride phase left the [0,1) range');

// Turning takes the short way round the ±π seam.
const turn = new Walker(0, 0, 3.0);
for (let i = 0; i < 120; i++) turn.step(1 / 60, { x: 0, y: -1 });
check(Math.abs(Math.atan2(Math.sin(turn.heading + Math.PI / 2), Math.cos(turn.heading + Math.PI / 2))) < 1e-3,
  'heading did not settle facing up across the angle seam');

// reset() is used by both the menu entry and the hop-out/hop-in toggle.
w.reset(5, 6, 1);
check(near(w.x, 5) && near(w.y, 6) && near(w.heading, 1)
  && near(w.speed, 0) && near(w.phase, 0) && near(w.distance, 0),
'reset did not clear the walker state');

// ---------- sprinting ----------
const runner = new Walker(0, 0, 0);
for (let i = 0; i < 120; i++) runner.step(1 / 60, { x: 1, y: 0, sprint: true });
check(runner.speed > WALK.sprintSpeed - 0.01 && runner.speed <= WALK.sprintSpeed + 1e-6,
  'sprint speed did not settle at its higher cap');
check(runner.sprinting, 'sprinting flag not raised');
for (let i = 0; i < 60; i++) runner.step(1 / 60, { x: 1, y: 0, sprint: false });
check(Math.abs(runner.speed - WALK.speed) < 0.01, 'releasing sprint did not return to walking speed');
check(!runner.sprinting, 'sprinting flag stuck after release');
const diagonalSprint = new Walker(0, 0, 0);
for (let i = 0; i < 60; i++) diagonalSprint.step(1 / 60, { x: 1, y: 1, sprint: true });
check(diagonalSprint.speed <= WALK.sprintSpeed + 1e-6, 'diagonal sprint exceeds the speed cap');
const standing = new Walker(0, 0, 0);
standing.step(1 / 60, { x: 0, y: 0, sprint: true });
check(!standing.sprinting, 'holding sprint while standing should not count as sprinting');

// ---------- walker colors ----------
check(HUMIE_PRESETS.length >= 4, 'too few walker color presets');
check(new Set(HUMIE_PRESETS.map((p) => p.id)).size === HUMIE_PRESETS.length, 'duplicate walker color id');
check(resolveHumieColor('custom:c0392b', 'torso') === 0xc0392b, 'custom hex did not resolve');
check(resolveHumieColor('rust', 'legs') === 0xc0392b, 'preset id did not resolve');
check(resolveHumieColor(null, 'legs') === HUMIE_DEFAULT.legs, 'missing color did not fall back');
check(resolveHumieColor('nonsense', 'torso') === HUMIE_DEFAULT.torso, 'unknown preset did not fall back');
check(nextHumieColor(0xffffff) === HUMIE_PRESETS[0].hex, 'custom color did not start the preset ring');
check(humieColorName(0xc0392b) === 'Rust red', 'preset name lookup failed');
// The head stays yellow and the outlines stay black; only white fill repaints.
check(partPixel(255, 255, 255, 0x123456).join(',') === '18,52,86', 'white fill did not take the color');
check(partPixel(0, 0, 0, 0x123456).join(',') === '0,0,0', 'black outline was repainted');
check(partPixel(0xf2, 0xdd, 0x8a, 0x123456).join(',') === '242,221,138', 'yellow head was repainted');

// ---------- distance audio ----------
check(distanceGain(0) === 1 && distanceGain(DISTANCE_AUDIO.near) === 1,
  'vehicle sound should be at full volume up close');
check(distanceGain(DISTANCE_AUDIO.max) === 0, 'vehicle sound should be muted far away');
const g10 = distanceGain(10), g20 = distanceGain(20), g40 = distanceGain(40);
check(g10 < 1 && g10 > g20 && g20 > g40 && g40 > 0, 'distance roll-off is not smooth and monotonic');

// ---------- the parked car is solid ----------
const car = { x: 0, y: 0, heading: 0 };
const size = { length: 3.3, width: 1.5 };
const atNose = new Walker(1.9, 0, 0);
atNose.vx = -3; // walking into the nose
check(near(carGap(atNose, car, size), 0.25), 'gap should be measured from the car end');
check(carContact(atNose, car, size), 'overlapping walker was not pushed out of the car');
check(near(atNose.x, 1.65 + WALK.radius), 'walker was not pushed to the body edge');
check(near(atNose.vx, 0), 'inward velocity was not removed on contact');

const clear = new Walker(2.5, 0, 0);
check(carGap(clear, car, size) >= WALK.radius, 'clear walker should not overlap');
check(!carContact(clear, car, size) && near(clear.x, 2.5), 'clear walker was moved');

const atSide = new Walker(0, 1.0, 0);
carContact(atSide, car, size);
check(near(atSide.y, 0.75 + WALK.radius), 'side collision used the wrong half-width');

// The footprint rotates with the car rather than being an axis-aligned box.
const turned = { x: 0, y: 0, heading: Math.PI / 2 };
check(near(carGap(new Walker(0, 1.95, 0), turned, size), 0.3), 'gap did not rotate with the car');
const atTurnedNose = new Walker(0, 1.94, 0);
carContact(atTurnedNose, turned, size);
check(near(atTurnedNose.y, 1.95), 'rotated car pushed the walker the wrong way');

// A walker who somehow ends up inside leaves through the nearest face.
const inside = new Walker(0, 0, 0);
carContact(inside, car, size);
check(near(inside.y, 0.75 + WALK.radius), 'walker inside the car did not leave by the nearest face');
check(near(car.x, 0) && near(car.y, 0) && near(car.heading, 0), 'the car moved during a collision');

// Getting in is gated on the gap to the body, not on a teleport.
const inReach = new Walker(0, 0.75 + WALK.enterGap - 0.01, 0);
const outOfReach = new Walker(0, 0.75 + WALK.enterGap + 0.1, 0);
check(carGap(inReach, car, size) <= WALK.enterGap, 'close walker should be able to enter');
check(carGap(outOfReach, car, size) > WALK.enterGap, 'distant walker should not be able to enter');

// ---------- scene wiring ----------
const drive = fs.readFileSync(path.join(root, 'src', 'scenes', 'DriveScene.js'), 'utf8');
check(drive.includes("from '../physics/Walker.js'"), 'DriveScene does not import the Walker model');
check(drive.includes('keydown-H'), 'DriveScene does not bind the H walk toggle');
check(drive.includes('this.updateWalk('), 'DriveScene does not run the on-foot update loop');
check(drive.includes('humie-left') && drive.includes('humie-right'), 'leg frames are not animated');
check(drive.includes('onFoot'), 'DriveScene does not carry the on-foot flag');
check(drive.includes('carContact(') && drive.includes('carFootprint'),
  'the walker does not collide with the parked car');
check(drive.includes('carGap(') && drive.includes('WALK.enterGap'),
  'getting in is not gated on the gap to the car');
const toggle = drive.slice(drive.indexOf('  toggleWalk() {'), drive.indexOf('\n  refreshWalkHud()'));
check(!toggle.includes('car.reset'), 'toggleWalk teleports the car instead of returning to it');
check(toggle.includes('carGap('), 'toggleWalk does not check proximity before entering');
// Starting on foot skips the driving loop, so the parked car sprite must get
// its heading at creation time and stay synced while the walker is out.
const carSprite = drive.slice(drive.indexOf('  drawCarSprite() {'), drive.indexOf('\n  syncCarSprite()'));
check(carSprite.includes('setRotation(this.car.heading + Math.PI)'),
  'the parked car sprite is not rotated to its start heading');
const walkLoop = drive.slice(drive.indexOf('  updateWalk(time, dt, delta) {'), drive.indexOf('\n  // Small moving details'));
check(walkLoop.includes('syncCarSprite()'), 'the on-foot loop does not keep the car sprite in place');
// The walk loop must convert world metres to pixels with PPM, like the car loop;
// an undefined local alias threw every frame and froze the whole game.
check(walkLoop.includes('cam.setScroll(w.x * PPM'), 'on-foot camera scroll does not use PPM');
check(drive.includes('SHIFT') && drive.includes('sprint:'), 'sprint input is not wired to the walker');
check(drive.includes('cycleWalkerColor') && drive.includes('humieKey('),
  'on-foot color cycling is not wired to the painted textures');
check(drive.includes('setSoundDistance(') && drive.includes('soundBase'),
  'vehicle sounds are not attenuated by listener distance');
const paintSrc = fs.readFileSync(path.join(root, 'src', 'paint.js'), 'utf8');
check(paintSrc.includes('export function humieKey'), 'no humie repaint helper in the paint shop');
const config = fs.readFileSync(path.join(root, 'src', 'scenes', 'ConfiguratorScene.js'), 'utf8');
check(config.includes("id: 'walker'") && config.includes('renderWalker()'), 'no WALKER tab in the build studio');
check(config.includes('od.walkerTorso') && config.includes('walkerColors:'),
  'walker colors are not passed from the build studio to the drive scene');
check(config.includes('exploreOnFoot()') && config.includes('onFoot,'),
  'build studio has no on-foot entry point');
check(config.includes('EXPLORE ON FOOT'), 'no on-foot button in the build studio footer');

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, assets: HUMIE.length, stride: WALK.stride }));
