// Headless checks for the capsule contact and mass split used by the traffic
// collision pass. Run: node test/contact.mjs
import { capsuleContact, impulseShares } from '../src/physics/contact.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL: ' + m); } };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const out = () => ({ depth: 0, nx: 0, ny: 0, x: 0, y: 0 });

// Head-on along x: player at the origin, traffic car to the right. The normal
// points from the traffic car back to the player, and the contact is the
// midpoint between the two facing surfaces.
const s = out();
ok(capsuleContact(0, 0, 0.8, 1.4, 0, 0.7, s), 'overlapping capsules are detected');
ok(near(s.depth, 0.1) && near(s.nx, -1) && near(s.ny, 0),
  'penetration and normal are correct: ' + s.depth + ' / ' + s.nx);
ok(near(s.x, 0.75) && near(s.y, 0), 'contact sits between the facing surfaces: ' + s.x);
ok(capsuleContact(0, 0, 0.8, 2, 0, 0.7, s) === false && near(s.depth, 0.1),
  'a separated pair does not overwrite the best contact');

// The deepest of the four circle pairs wins, so a glancing nose hit can be
// distinguished from a side rub.
const best = out();
capsuleContact(0, 0, 0.8, 1.6, 0, 0.7, best); // 0.1 m overlap
capsuleContact(0.9, 0, 0.8, 1.5, 0, 0.7, best); // 0.9 m overlap, nearer the nose
ok(near(best.depth, 0.9) && near(best.x, 1.25),
  'the deeper pair wins and moves the contact to the nose: ' + best.depth + ' / ' + best.x);

// A perpendicular offset gives the lever arm its torque.
const side = out();
capsuleContact(0, 0, 0.8, 0.7, 1.3, 0.7, side);
ok(side.depth > 0 && Math.abs(side.x) > 0.05 && Math.abs(side.y) > 0.05,
  'angled contact has a two-axis lever arm');

// Mass split: shares sum to one, and the heavier car takes less delta-v.
const sh = { player: 0, traffic: 0 };
impulseShares(600, 600, sh);
ok(near(sh.player, 0.5) && near(sh.traffic, 0.5), 'equal masses split an impulse evenly');
const heavy = { player: 0, traffic: 0 };
ok(impulseShares(1480, 600, heavy) === heavy, 'shares are written into the caller object');
ok(heavy.player < 0.5 && heavy.traffic > 0.5 && near(heavy.player + heavy.traffic, 1),
  'a heavy player car takes less of the impulse: ' + heavy.player.toFixed(3));
impulseShares(600, 1480, sh);
ok(sh.player > 0.5 && sh.traffic < 0.5,
  'a heavy traffic car shrugs off more of the hit: ' + sh.player.toFixed(3));

console.log(fails ? fails + ' FAILURES' : 'contact: all checks passed');
process.exit(fails ? 1 : 0);
