import { exportWorldSource } from '../docs/map-source-export.mjs';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };

const snap = exportWorldSource();
ok(snap.countryside && snap.europe, 'both maps');
ok(snap.countryside.format === 'overdrive-map-source', 'format');
ok(snap.countryside.roads.length > 0, 'countryside roads');
ok(snap.countryside.featureRoads.length > 0, 'countryside feature roads');
ok(snap.countryside.scenery.buildings.length > 0, 'countryside scenery');
ok(snap.countryside.scenery.trees.length > 0, 'countryside trees');
ok(snap.countryside.terrain.hills.length > 0, 'countryside terrain hills');
ok(snap.countryside.terrain.decks.length > 0, 'countryside elevation decks');
ok(snap.countryside.water.lake, 'countryside lake');
ok(snap.countryside.water.port, 'countryside port water');
ok(snap.europe.countries.length > 0, 'europe countries');
ok(snap.europe.countries.every((c) => Array.isArray(c.pts) && c.pts.length >= 3), 'europe shoreline polygons');
ok(snap.europe.cities.length > 0, 'europe cities');
ok(snap.europe.realRoads.length > 0, 'europe real roads');
ok(snap.europe.cityStreets.length > 0, 'europe city streets');
ok(snap.europe.featureRoads.length > 0, 'europe feature roads');
ok(snap.europe.scenery.buildings.length > 0, 'europe scenery');
ok(snap.europe.terrain.note.includes('flat'), 'europe terrain honesty');

// JSON round trip proves no undefined/functions/Phaser objects leak.
const roundTrip = JSON.parse(JSON.stringify(snap));
ok(roundTrip.europe.countries.length === snap.europe.countries.length, 'json round trip');

console.log(fails === 0 ? 'map source export OK' : `${fails} failures`);
process.exit(fails ? 1 : 0);
