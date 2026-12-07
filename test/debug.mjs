import { buildWorld, onRoad, surfaceAt, zoneAt, ROADS, WORLD } from '../src/data/world.js';
const world = buildWorld();
console.log('world bounds', WORLD);
console.log('onRoad(-445,-250):', onRoad(-445, -250));
for (const r of ROADS) console.log(r.axis, r.at, r.from, r.to);
console.log('onRoad(-300, -250):', onRoad(-300, -250));
console.log('surfaceAt(708,300):', surfaceAt(world, 708, 300));
console.log('surfaceAt(-300,0):', surfaceAt(world, -300, 0));
