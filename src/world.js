// Overdrive world facade: the open-world layer. Two selectable maps implement
// the same interface — the Polish countryside (data/world.js) and a compressed
// Europe (data/europe.js). Scenes import from here, so switching the active map
// updates their live bindings; nothing has to be re-imported or re-instantiated.
import * as countryside from './data/world.js';
import * as europe from './data/europe.js';
import * as places from './data/places.js';
import { buildTrack, startLineOffset } from './data/track.js';
import { activeMapId, setActiveMapId, loadActiveMap } from './data/activeMap.js';

export { buildTrack, startLineOffset };
export { setActiveMapId, activeMapId, loadActiveMap };
export { isEuropeMap } from './data/activeMap.js';

export const MAPS = {
  countryside: { id: 'countryside', name: 'POLISH COUNTRYSIDE', data: countryside },
  europe: { id: 'europe', name: 'EUROPE', data: europe },
};

// Live bindings. ES module named imports read these values at use time, so a
// map switch before a scene creates its world is enough for every consumer.
export let CHUNK, WORLD, GRID_EAST, ROAD_WIDTH, PPM, ROADS, FEATURE_ROADS,
  ROAD_SEGMENTS, ROUNDABOUTS, JUNCTIONS, ROAD_COLORS, LAKE, VILLAGE, VERGE,
  POLE_RADIUS, TREE_COLLIDER, POLE_COLLIDER;
export let buildWorld, makeWorld, onRoad, roadGap, collidersNear, surfaceAt,
  zoneAt, nearestRoadPose, nearRoundabout, chunkKey, chunkContent;
export let segmentsNear, segmentsInBox;
export let PLACES, placeById, placeNear, poseAt, spawnPoseFor;
export let GRID, WORLD_BOUNDS;

let activeId = loadActiveMap();
let active = activeId === 'europe' ? europe : countryside;

function applyMap() {
  active = MAPS[activeId]?.data ?? countryside;
  CHUNK = active.CHUNK;
  WORLD = active.WORLD;
  GRID_EAST = active.GRID_EAST;
  ROAD_WIDTH = active.ROAD_WIDTH;
  PPM = active.PPM;
  ROADS = active.ROADS;
  FEATURE_ROADS = active.FEATURE_ROADS;
  ROAD_SEGMENTS = active.ROAD_SEGMENTS;
  ROUNDABOUTS = active.ROUNDABOUTS;
  JUNCTIONS = active.JUNCTIONS;
  ROAD_COLORS = active.ROAD_COLORS;
  LAKE = active.LAKE;
  VILLAGE = active.VILLAGE;
  VERGE = active.VERGE;
  POLE_RADIUS = active.POLE_RADIUS;
  TREE_COLLIDER = active.TREE_COLLIDER;
  POLE_COLLIDER = active.POLE_COLLIDER;
  buildWorld = active.buildWorld;
  makeWorld = active.makeWorld;
  onRoad = active.onRoad;
  roadGap = active.roadGap;
  collidersNear = active.collidersNear;
  surfaceAt = active.surfaceAt;
  zoneAt = active.zoneAt;
  nearestRoadPose = active.nearestRoadPose;
  nearRoundabout = active.nearRoundabout;
  chunkKey = active.chunkKey;
  chunkContent = active.chunkContent;
  // Countryside has a small road list and no spatial index; Europe needs one.
  segmentsInBox = active.segmentsInBox ?? ((minX, minY, maxX, maxY) => ROAD_SEGMENTS.filter(
    (s) => s.maxX >= minX && s.minX <= maxX && s.maxY >= minY && s.minY <= maxY));
  segmentsNear = active.segmentsNear ?? ((x, y, pad = 0) => segmentsInBox(x - pad, y - pad, x + pad, y + pad));
  // The countryside keeps its desks in data/places.js; Europe carries its own
  // set in the map module. Both expose the same small helper API.
  const placeSource = activeId === 'europe' ? europe : places;
  PLACES = placeSource.PLACES;
  placeById = placeSource.placeById;
  placeNear = placeSource.placeNear;
  poseAt = placeSource.poseAt;
  spawnPoseFor = placeSource.spawnPoseFor;
  GRID = buildWorld().grid;
  WORLD_BOUNDS = buildWorld().bounds;
}
applyMap();

export function setActiveMap(id = 'countryside') {
  activeId = setActiveMapId(id);
  applyMap();
  return activeId;
}

export function activeMap() {
  return MAPS[activeId] ?? MAPS.countryside;
}

export {
  ZONE as ELEVATION_ZONE, DECKS as ELEVATION_DECKS,
  groundAt, elevatedSurface, gradeAlong, inZone as inElevationZone,
} from './data/elevation.js';
