import { buildWorld, onRoad } from '../src/data/world.js';
const world = buildWorld();
const B = world.buildings;
const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
let pairs = 0, roadHits = 0;
const samples = [];
for (let i = 0; i < B.length; i++) {
  for (let j = i + 1; j < B.length; j++) {
    const a = inter(B[i], B[j]);
    if (a > 2) { pairs++; if (samples.length < 12) samples.push({ a: [Math.round(B[i].x), Math.round(B[i].y), Math.round(B[i].w), Math.round(B[i].h)], b: [Math.round(B[j].x), Math.round(B[j].y), Math.round(B[j].w), Math.round(B[j].h)], area: Math.round(a) }); }
  }
}
for (const b of B) {
  for (let x = b.x; x <= b.x + b.w; x += 2) {
    for (let y = b.y; y <= b.y + b.h; y += 2) if (onRoad(x, y, 1)) roadHits++;
  }
}
console.log({ buildings: B.length, overlappingPairs: pairs, roadHits });
console.log(samples);
