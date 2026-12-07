// Diagnostics for the racing game — shows all exports used in tests.
import * as world from '../src/data/world.js';
console.log('world keys', Object.keys(world));
console.log('buildWorld ok', typeof world.buildWorld);
console.log('surfaceAt(150,150)', world.surfaceAt(world.buildWorld(), 150, 150));
console.log('zoneAt(150,150)', world.zoneAt(world.buildWorld(), 150, 150));
console.log('onRoad(0,0,9)', world.onRoad(0, 0, 9));
console.log('track start', world.buildTrack().start);
