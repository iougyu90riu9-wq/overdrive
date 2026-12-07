// Overdrive world facade: the open-world layer. data/world.js builds the map;
// this file exposes the clean interface used by DriveScene and tests.
import * as data from './data/world.js';
import { buildTrack, startLineOffset } from './data/track.js';

export const {
  CHUNK, WORLD, GRID_EAST, ROAD_WIDTH, PPM, ROADS, FEATURE_ROADS, ROAD_SEGMENTS,
  ROUNDABOUTS, JUNCTIONS, ROAD_COLORS, LAKE, VILLAGE, VERGE, POLE_RADIUS,
  TREE_COLLIDER, POLE_COLLIDER,
  buildWorld, makeWorld, onRoad, roadGap, collidersNear, surfaceAt, zoneAt,
  nearestRoadPose, nearRoundabout, chunkKey, chunkContent,
} = data;

export { buildTrack, startLineOffset };
export {
  ZONE as ELEVATION_ZONE, DECKS as ELEVATION_DECKS,
  groundAt, elevatedSurface, gradeAlong, inZone as inElevationZone,
} from './data/elevation.js';
export { PLACES, placeById, placeNear, poseAt, spawnPoseFor } from './data/places.js';

export const GRID = buildWorld().grid;
export const WORLD_BOUNDS = buildWorld().bounds;
