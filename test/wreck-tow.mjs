// Headless validation of towing a dead barn find home: hook rules, the rope
// spring, speed cap, snap, and the delivery check. Run: node test/wreck-tow.mjs
import {
  WRECK_TOW, createWreck, parkWreck, tryAttachWreck, detachWreck, stepWreckTow,
  wreckDelivered,
} from '../src/physics/TowWreck.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const tug = { x: 0, y: 0, heading: 0, vx: 0, vy: 0, speed: 0 };

// --- hooking ---------------------------------------------------------------
const wreck = createWreck({ id: 'w', x: -9.5, y: 0, heading: 0, nose: 1.8, condition: 'seized' });
check(wreck.condition === 'seized' && !wreck.hitched, 'a wreck starts unhitched');
check(!tryAttachWreck(wreck, { ...tug, speed: WRECK_TOW.attachSpeed + 1 }), 'a moving tug cannot hook up');
check(!tryAttachWreck(wreck, { ...tug, x: 30 }), 'the wreck must be within reach');
check(tryAttachWreck(wreck, tug), 'a slow, close tug hooks up');
check(wreck.hitched && wreck.speed === 0, 'hooked with no speed yet');
check(!tryAttachWreck(wreck, tug), 'a hitched wreck cannot hook twice');
check(detachWreck(wreck) && !wreck.hitched, 'the rope can be released');
check(!detachWreck(wreck), 'releasing twice is a no-op');

// --- pulling ---------------------------------------------------------------
tryAttachWreck(wreck, tug);
const startX = wreck.x;
const moving = { ...tug, vx: 3, vy: 0, speed: 3 };
for (let i = 0; i < 120; i++) stepWreckTow(wreck, 1 / 60, moving);
check(wreck.x > startX + 1, 'the wreck follows the tug');
check(wreck.speed > 0 && wreck.speed <= WRECK_TOW.maxSpeed + 1e-9, 'speed stays under the tow cap');
check(Number.isFinite(wreck.x) && Number.isFinite(wreck.y), 'positions stay finite');

// A wreck pointing away turns its nose toward the rope.
parkWreck(wreck, -9.5, 0, Math.PI);
tryAttachWreck(wreck, tug);
for (let i = 0; i < 120; i++) stepWreckTow(wreck, 1 / 60, moving);
check(Math.abs(Math.atan2(Math.sin(wreck.heading), Math.cos(wreck.heading))) < Math.PI / 2,
  'the wreck steers toward the rope');

// --- snapping --------------------------------------------------------------
parkWreck(wreck, -9.5, 0, 0);
tryAttachWreck(wreck, tug);
wreck.x = -40; // yanked far past the rope length
const pull = stepWreckTow(wreck, 1 / 60, tug);
check(pull === 0 && !wreck.hitched && wreck.broke, 'a stretched rope snaps');
wreck.broke = false;

// --- delivery --------------------------------------------------------------
const garage = { x: 100, y: 100 };
const parked = { x: 103, y: 101, speed: 0 };
check(wreckDelivered(parked, { speed: 0 }, garage), 'a slow wreck at the garage counts');
check(!wreckDelivered(parked, { speed: 0 }, { x: 300, y: 100 }), 'distance matters');
check(!wreckDelivered({ ...parked, speed: 5 }, { speed: 0 }, garage), 'a rolling wreck does not count');
check(!wreckDelivered(parked, { speed: 5 }, garage), 'a moving tug does not count');
check(!wreckDelivered(null, { speed: 0 }, garage), 'no wreck is not a delivery');

if (errors.length) {
  console.error('wreck-tow FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks: 21, maxSpeed: WRECK_TOW.maxSpeed }));
