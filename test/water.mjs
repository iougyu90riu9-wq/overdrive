// Headless validation of the water-surface queries used by DriveScene's wake,
// spray and rain-ring effects. Pure math: no Phaser, no browser.
// Run: node test/water.mjs   (or npm run water)
import { LAKE } from '../src/data/world.js';
import { WATER as HARBOUR } from '../src/data/port.js';
import {
  lakeAt, harbourAt, waterAt, waterDepth, wakeInterval, sprayRate,
} from '../src/data/water.js';

let checks = 0;
function ok(cond, label) {
  checks++;
  if (!cond) { console.error('FAIL ' + label); process.exitCode = 1; }
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// ---------- body membership ----------
ok(waterAt(LAKE.cx, LAKE.cy) === 'lake', 'lake centre is lake water');
ok(waterAt((HARBOUR.minX + HARBOUR.maxX) / 2, (HARBOUR.minY + HARBOUR.maxY) / 2) === 'harbour',
  'basin centre is harbour water');
ok(waterAt(0, 0) === null, 'the test ring is dry');
ok(lakeAt(LAKE.cx + LAKE.rx * 0.99, LAKE.cy), 'lake is water just inside the shore');
ok(!lakeAt(LAKE.cx + LAKE.rx * 1.01, LAKE.cy), 'lake is dry just outside the shore');
ok(!lakeAt(0, 0), 'distant ground is not the lake');
ok(harbourAt(HARBOUR.minX + 0.01, HARBOUR.minY + 0.01), 'basin includes its near corner');
ok(!harbourAt(HARBOUR.minX - 0.01, HARBOUR.minY), 'basin excludes the quay');
ok(waterAt(HARBOUR.minX - 2, 0, 4) === 'harbour', 'pad reaches into the basin');
ok(lakeAt(LAKE.cx + LAKE.rx + 5, LAKE.cy, 10), 'pad reaches onto the lake shore');
ok(waterAt(HARBOUR.minX - 10, 0) === null, 'unpadded quay stays dry');

// ---------- depth ----------
ok(near(waterDepth((HARBOUR.minX + HARBOUR.maxX) / 2, 0), 1), 'harbour is full depth');
ok(near(waterDepth(LAKE.cx, LAKE.cy), 0.72), 'lake centre is deepest');
const shelf = waterDepth(LAKE.cx + LAKE.rx * 0.9, LAKE.cy);
ok(shelf > 0.15 && shelf < waterDepth(LAKE.cx, LAKE.cy), 'lake shelves towards the shore');
ok(waterDepth(0, 0) === 0, 'dry ground has zero depth');
ok(waterDepth(LAKE.cx + LAKE.rx * 1.2, LAKE.cy) === 0, 'beyond the shore has zero depth');

// ---------- wake cadence ----------
ok(wakeInterval(0) === Infinity, 'a parked car leaves no wake');
ok(wakeInterval(1) === Infinity, 'a crawl leaves no wake');
ok(Number.isFinite(wakeInterval(2)), 'a moving car starts leaving a wake');
const fast = wakeInterval(18), slow = wakeInterval(4);
ok(fast < slow, 'a faster car leaves rings more often');
ok(wakeInterval(100) >= 0.08, 'wake cadence has a floor');
ok(wakeInterval(-3) === Infinity, 'negative speed is treated as parked');

// ---------- spray ----------
ok(sprayRate(0) === 0, 'a parked car throws no spray');
ok(sprayRate(2) === 0, 'a slow car throws no spray');
ok(sprayRate(10, 1) > 0, 'a moving car throws spray');
ok(sprayRate(10, 1) > sprayRate(5, 1), 'spray rises with speed');
ok(sprayRate(10, 0.4) < sprayRate(10, 1), 'shallow water throws less spray');
ok(near(sprayRate(10, 0.5), (10 - 2.5) * 3.4 * 0.5), 'spray scales linearly with depth');
ok(sprayRate(100, 1) === 70, 'spray is capped for the pooled renderer');
ok(sprayRate(-10, 1) === 0, 'negative speed throws no spray');

console.log(`water: ${checks} checks`);
