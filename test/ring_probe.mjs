import { buildTrack, PPM } from '../src/data/track.js';
const t = buildTrack();
console.log('start', t.start, 'length', Math.round(t.length));
console.log('bounds', JSON.stringify(t.bounds));
console.log('cps', t.cps.map((c) => [Math.round(c.x), Math.round(c.y)]));
console.log('PPM', PPM);
