// Headless validation of the measured roof boxes (no browser needed).
// Run: node test/roofs.mjs
import { MODELS } from '../src/data/cars.js';
import { ROOFS, roofFor, roofCenter } from '../src/data/roofs.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => {
  checks++;
  if (!ok) errors.push(msg);
};

const drivable = MODELS.filter((v) => !v.locked && v.physics);
check(drivable.length > 0, 'no drivable machines to measure');
for (const v of drivable) {
  const r = roofFor(v);
  check(!!r, 'roof measured: ' + v.id);
  if (!r) continue;
  check(r.w > 0 && r.h > 0, 'positive roof area: ' + v.id);
  check(r.cx - r.w / 2 >= 0 && r.cx + r.w / 2 <= 640, 'roof fits horizontally: ' + v.id);
  check(r.cy - r.h / 2 >= 0 && r.cy + r.h / 2 <= 480, 'roof fits vertically: ' + v.id);
  const c = roofCenter(v);
  check(c.x === r.cx && c.y === r.cy, 'center helper matches the box: ' + v.id);
}
check(Object.keys(ROOFS).length === drivable.length, 'no stale or duplicate roof entries');
check(roofFor(null) === null && roofCenter(null) === null, 'missing model is safe');

// Shared bodies really do share a measurement.
for (const family of [
  ['126-594', '126p-652', '126-bis'],
  ['polonez-1500', 'polonez-1300', 'polonez-2000', 'polonez-1500x'],
  ['fiat-500-nuova', 'abarth-695-ss'],
  ['mini-cooper', 'mini-cooper-998', 'mini-cooper-s-970', 'mini-cooper-s-1071', 'mini-cooper-s-1275'],
  ['cappuccino', 'cappuccino-ea21r-mt', 'cappuccino-ea21r-at'],
  ['golf-1100', 'golf-1500', 'golf-gti-1600'],
  ['land-cruiser-j40', 'land-cruiser-bj40'], // same short-wheelbase hardtop sprite
  // Five Beetle bodies carry nine variants; each body's variants share a roof.
  ['beetle-1100', 'beetle-1600i'],
  ['beetle-1200', 'beetle-1300'],
  ['beetle-1302', 'beetle-1302-s', 'beetle-1303', 'beetle-1600'],
  ['beetle-1303-cabrio', 'beetle-1500-cabrio'],
]) {
  const [first, ...rest] = family.map((id) => ROOFS[id]);
  check(!!first, 'family has a roof: ' + family[0]);
  check(rest.every((r) => r && r.cx === first.cx && r.cy === first.cy), 'family shares a roof: ' + family[0]);
}

if (errors.length) {
  console.error('roofs FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, roofs: Object.keys(ROOFS).length, models: drivable.length, checks }));
