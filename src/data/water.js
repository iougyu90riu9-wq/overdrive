// Water queries for the surface-effect layer. Pure math, no Phaser: the lake
// ellipse and the harbour basin are the only two water bodies in the world, and
// DriveScene uses these helpers to decide where to draw ripples, rain rings and
// a vehicle's wake. Kept separate from the physics surfaces because the lake is
// deliberately shallow mud to drive on while still reading as water.
import { LAKE } from './world.js';
import { WATER as HARBOUR } from './port.js';

const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const positive = (v) => Number.isFinite(v) && v > 0 ? v : 0;

export function lakeAt(x, y, pad = 0) {
  const dx = (x - LAKE.cx) / (LAKE.rx + pad);
  const dy = (y - LAKE.cy) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}

export function harbourAt(x, y, pad = 0) {
  return x > HARBOUR.minX - pad && x < HARBOUR.maxX + pad
    && y > HARBOUR.minY - pad && y < HARBOUR.maxY + pad;
}

// Deep harbour water wins over the shallow lake if the two ever overlap.
export function waterAt(x, y, pad = 0) {
  if (harbourAt(x, y, pad)) return 'harbour';
  if (lakeAt(x, y, pad)) return 'lake';
  return null;
}

// 0 outside, 1 in open harbour water. The lake shelves up towards its shore,
// which is where spray and wake strength taper off.
export function waterDepth(x, y) {
  const body = waterAt(x, y);
  if (body === 'harbour') return 1;
  if (body === 'lake') {
    const dx = (x - LAKE.cx) / LAKE.rx;
    const dy = (y - LAKE.cy) / LAKE.ry;
    return clamp(0.72 - 0.52 * Math.sqrt(dx * dx + dy * dy), 0.15, 0.72);
  }
  return 0;
}

// Seconds between wake rings behind a moving vehicle. Stationary or crawling
// vehicles make no wake; a fast one leaves a ring roughly every 0.1 s.
export function wakeInterval(speed) {
  const s = positive(speed);
  if (s < 1.2) return Infinity;
  return Math.max(0.08, 0.42 - s * 0.01);
}

// Spray particles per second at a given speed and water depth. The shallow
// lake still throws a little water, the harbour much more.
export function sprayRate(speed, depth = 1) {
  const s = positive(speed);
  if (s < 2.5) return 0;
  const d = clamp(Number.isFinite(depth) ? depth : 1, 0.15, 1);
  return Math.min(70, (s - 2.5) * 3.4 * d);
}
