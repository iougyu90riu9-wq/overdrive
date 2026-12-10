import { COUNTRIES, CITIES, REAL_ROADS, CITY_STREETS, FEATURE_ROADS, ROAD_SEGMENTS, buildWorld, surfaceAt, collidersNear } from '../src/data/europe.js';
import { snapshotEuropeSource, applyEuropeSource, EUROPE_SOURCE_FORMAT } from '../src/data/europeSource.js';

let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL: '+m);}};

const original=snapshotEuropeSource();
ok(original.countries.length===COUNTRIES.length,'countries snapshot');
ok(original.cities.length===CITIES.length,'cities snapshot');
ok(original.realRoads.length===REAL_ROADS.length,'roads snapshot');
ok(original.cityStreets.length===CITY_STREETS.length,'city streets snapshot');
ok(original.scenery.buildings.length>0,'scenery snapshot');

const patched=JSON.parse(JSON.stringify(original));
patched.format=EUROPE_SOURCE_FORMAT;patched.version=1;patched.map='europe';
// shoreline edit + bounds recalculation happens in apply
patched.countries[0].pts[0][0]-=123;
// city edit
patched.cities[0].name='EDITED CITY';patched.cities[0].x+=500;patched.cities[0].y-=300;patched.cities[0].tier=0;
for(const s of patched.cityStreets){if(s.city===original.cities[0].name){s.city='EDITED CITY';for(const p of s.pts){p[0]+=500;p[1]-=300;}}}
// road add
patched.realRoads.push({id:'editor-test-road',kind:'road',surface:'road',width:8,pts:[[0,0],[100,0],[100,100]]});
// scenery replacement keeps `PLACES`, removes generated originals, adds ours.
patched.scenery.buildings=patched.scenery.buildings.filter(b=>b.placeId);patched.scenery.buildings.push({x:1000,y:1000,w:30,h:30,color:0xa89a80,roof:0x6b4a3a});
patched.scenery.trees=[{x:2000,y:2000,r:1,kind:'broad'}];patched.scenery.fields=[{x:3000,y:3000,w:50,h:50,tone:0x66723c,crop:0x8c963e,rows:'h',gap:6}];

const result=applyEuropeSource(patched);
ok(result.countries&&result.cities&&result.roads&&result.scenery,'changed flags');
ok(COUNTRIES[0].pts[0][0]===patched.countries[0].pts[0][0],'shoreline applied');
let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const p of COUNTRIES[0].pts){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}
ok(COUNTRIES[0].bounds.minX===minX&&COUNTRIES[0].bounds.maxX===maxX&&COUNTRIES[0].bounds.minY===minY&&COUNTRIES[0].bounds.maxY===maxY,'bounds rebuilt');
ok(CITIES[0].name==='EDITED CITY','city name');ok(CITIES[0].x===original.cities[0].x+500,'city x');ok(CITIES[0].tier===0,'city tier');
ok(REAL_ROADS.some(r=>r.id==='editor-test-road'),'real road applied');
ok(FEATURE_ROADS.some(r=>r.id==='editor-test-road'),'feature road rebuilt');
ok(ROAD_SEGMENTS.some(s=>s.id==='editor-test-road'),'segments rebuilt');
ok(ROAD_SEGMENTS.length===result.counts.roadSegments,'counts');

const world=buildWorld();
const roadSurface=surfaceAt(world,50,0);ok(roadSurface.kind==='road','custom road surface query'); // any matching road or existing pavement
const sceneryHits=collidersNear(world,1005,1005,10);ok(sceneryHits.some(h=>h.x===1000&&h.y===1000),'scenery collision rebuilt');
const generated=world.grid.buildings;ok(generated.some(b=>b.placeId),'walk-in places preserved');ok(generated.some(b=>b.x===1000&&b.y===1000),'scenery cached');
ok(world.grid.trees.some(t=>t.x===2000&&t.y===2000),'trees cached');ok(world.grid.fields.some(f=>f.x===3000&&f.y===3000),'fields cached');

let rejected=false;try{applyEuropeSource({countries:[{name:'bad',pts:[[0,0],[1,1]]}]});}catch{rejected=true;}ok(rejected,'invalid shoreline rejected');

console.log(fails===0?'europe editor OK':`${fails} failures`);process.exit(fails?1:0);
