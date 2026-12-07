import { buildWorld, surfaceAt, zoneAt, ROADS, WORLD, onRoad } from '../src/data/world.js';
const world = buildWorld();
const cx = (WORLD.minX + WORLD.maxX) / 2, cy = (WORLD.minY + WORLD.maxY) / 2;
console.log('center', cx, cy, 'surface', surfaceAt(world, cx, cy), 'zone', zoneAt(world, cx, cy));
console.log('onRoad(708,300):', onRoad(708, 300));
const track = world.track;
console.log('ring bounds', track.bounds, 'start', track.start);
