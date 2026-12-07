// Headless validation of the pushback/tow model: hook range, trailing,
// turning, breakaway, stand scoring and reset. Run: node test/tow.mjs
import { TOW_STANDS, planeById, hitchOf, standScore } from '../src/data/airfield.js';
import {
  TOW, createTowState, resetPlane, tryAttach, detach, stepTow, towStandResult,
} from '../src/physics/TowPlane.js';

let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) {
    console.error('FAIL ' + label);
    process.exitCode = 1;
  }
}
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;
const dt = 1 / 120;

const def = planeById('cessna-172');
const hitch = hitchOf(def);
const tugAt = (d = 2.5) => ({
  x: hitch.x + Math.cos(def.heading) * d,
  y: hitch.y + Math.sin(def.heading) * d,
  heading: def.heading, vx: 0, vy: 0,
});

// ---------- attach ----------
let tow = createTowState();
ok(Object.keys(tow.planes).length === 2, 'both aircraft have tow states');
ok(tow.stands.length === TOW_STANDS.length, 'stands are carried with the tow state');
ok(tryAttach(tow, hitch.x, hitch.y, 0)?.id === 'cessna-172', 'a slow car hooks the nose gear');
ok(tow.activeId === 'cessna-172', 'the linked plane is remembered');
ok(tow.planes['cessna-172'].speed === 0, 'hooking does not move the plane');

tow = createTowState();
ok(tryAttach(tow, hitch.x, hitch.y, TOW.attachSpeed + 1) === null,
  'you cannot hook up at speed');
ok(tryAttach(tow, hitch.x + 30, hitch.y, 0) === null, 'you cannot hook up from far away');

// ---------- straight tow ----------
tow = createTowState();
const tug = tugAt();
ok(tryAttach(tow, tug.x, tug.y, 0) !== null, 'straight-tow setup hooks up');
const start = { ...tow.planes['cessna-172'] };
const speed = 5;
for (let i = 0; i < 600; i++) {
  tug.vx = Math.cos(def.heading) * speed;
  tug.vy = Math.sin(def.heading) * speed;
  tug.x += tug.vx * dt;
  tug.y += tug.vy * dt;
  stepTow(tow, dt, tug);
}
const moved = Math.hypot(tow.planes['cessna-172'].x - start.x, tow.planes['cessna-172'].y - start.y);
ok(moved > 15, 'the plane rolls after the tug (' + moved.toFixed(1) + ' m)');
ok(tow.planes['cessna-172'].speed > 2 && tow.planes['cessna-172'].speed <= TOW.maxSpeed,
  'the plane settles to a sane rolling speed');
const h2 = hitchOf(tow.planes['cessna-172']);
const rear = { x: tug.x - Math.cos(tug.heading) * TOW.tugOffset, y: tug.y - Math.sin(tug.heading) * TOW.tugOffset };
const gap = Math.hypot(rear.x - h2.x, rear.y - h2.y) - TOW.rope;
ok(Math.abs(gap) < 6, 'the rope stays near its rest length (' + gap.toFixed(2) + ' m)');
ok(!tow.broke, 'steady pulling does not snap the rope');

// ---------- trailing turn ----------
tow = createTowState();
const turnTug = tugAt();
tryAttach(tow, turnTug.x, turnTug.y, 0);
const initialHeading = tow.planes['cessna-172'].heading;
for (let i = 0; i < 300; i++) {
  turnTug.heading = def.heading + i * dt * 0.45;
  turnTug.vx = Math.cos(turnTug.heading) * 4;
  turnTug.vy = Math.sin(turnTug.heading) * 4;
  turnTug.x += turnTug.vx * dt;
  turnTug.y += turnTug.vy * dt;
  stepTow(tow, dt, turnTug);
}
const planeHeading = tow.planes['cessna-172'].heading;
ok(planeHeading > initialHeading, 'the plane follows a turn');
ok(Math.abs(angleDiff(planeHeading, turnTug.heading)) > 0.02,
  'the plane trails the tug heading rather than snapping to it');

// ---------- breakaway, release and reset ----------
tow = createTowState();
const yankTug = tugAt();
tryAttach(tow, yankTug.x, yankTug.y, 0);
yankTug.x += 40;
stepTow(tow, dt, yankTug);
ok(tow.broke && tow.activeId === null, 'a hard yank snaps the rope');
ok(detach(tow) === false, 'releasing an already free rope is harmless');
tow = createTowState();
tryAttach(tow, hitch.x, hitch.y, 0);
ok(detach(tow) && tow.activeId === null, 'E releases an attached plane');
ok(resetPlane(tow, 'cessna-172'), 'reset restores the parked plane');
ok(near(tow.planes['cessna-172'].x, def.x) && near(tow.planes['cessna-172'].y, def.y),
  'reset puts the plane back at its original pose');

// ---------- stand scoring ----------
const stand = TOW_STANDS[0];
ok(standScore({ ...stand }, stand).score === 100, 'an exact park scores 100');
tow = createTowState();
Object.assign(tow.planes['cessna-172'], { x: stand.x, y: stand.y, heading: stand.heading, speed: 0 });
const result = towStandResult(tow);
ok(result?.r.ok && result.r.score === 100, 'towStandResult finds a parked plane on a stand');
ok(result?.stand.id === stand.id, 'the nearest stand is reported');

function angleDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
console.log(`tow: ${checks} checks passed`);
