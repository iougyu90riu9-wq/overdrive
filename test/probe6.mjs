import { buildWorld, zoneAt, VILLAGE, LAKE } from '../src/data/world.js';
const world = buildWorld();
console.log('exports check:', typeof VILLAGE, typeof LAKE);
for (const [x, y] of [[650, 200], [600, -200], [600, 500], [750, 250], [1050, -150], [1350, -150]]) {
  console.log(x, y, zoneAt(world, x, y));
}
