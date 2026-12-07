import { buildWorld, surfaceAt, zoneAt, onRoad, nearestRoadPose } from '../src/data/world.js';
import { buildTrack } from '../src/data/track.js';

const world = buildWorld();
console.log('buildWorld done', Object.keys(world));
console.log('track bounds', world.track.bounds);
console.log('center probe', surfaceAt(world, 600, 300), zoneAt(world, 600, 300));
console.log('onRoad(600,300,3)', onRoad(600, 300, 3));
const t = buildTrack();
const pose = nearestRoadPose(world, t.start.x, t.start.y, t.start.heading);
console.log('pose', pose, 'onRoad?', pose && onRoad(pose.x, pose.y, 5));
console.log('trees on road:', world.trees.filter((tr) => onRoad(tr.x, tr.y, 6)).length);
console.log('first trees', world.trees.slice(0, 3));
