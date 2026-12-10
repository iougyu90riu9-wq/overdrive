import { MODELS, DIMENSIONS, resolveColor, resolveTrim } from '../data/cars.js';
import { buildVariant } from '../data/mods.js';
import { parseTuning, tuningCode, activeParts, bodyIsCovered } from '../data/tuning.js';
import { paintedKey, paintPartKey, humieKey, trafficLightKey } from '../paint.js';
import { HUMIE_PRESETS, resolveHumieColor, nextHumieColor, humieColorName } from '../data/humie.js';
import { buildWorld as buildWorldGrid, CHUNK, ROAD_SEGMENTS, ROUNDABOUTS, JUNCTIONS, ROAD_COLORS, LAKE, WORLD, VILLAGE, ROAD_WIDTH, collidersNear, surfaceAt, zoneAt, roadGap, nearestRoadPose, buildTrack, startLineOffset, PPM, PLACES, placeNear, placeById, poseAt, setActiveMap, segmentsInBox } from '../world.js';
import { isEuropeMap } from '../data/activeMap.js';
import { COUNTRIES, CITIES, MAP_INFO, REAL_ROADS } from '../data/europe.js';
import { CarPhysics } from '../physics/CarPhysics.js';
import { TrackedPhysics } from '../physics/TrackedPhysics.js';
import { HalfTrackPhysics } from '../physics/HalfTrackPhysics.js';
import { Autopilot } from '../physics/Autopilot.js';
import { TrafficSystem, makePath } from '../physics/Traffic.js';
import { capsuleContact, impulseShares } from '../physics/contact.js';
import { Walker, WALK, carGap, carContact } from '../physics/Walker.js';
import { EngineSound } from '../audio/EngineSound.js';
import { TireSound } from '../audio/TireSound.js';
import { TrackSound } from '../audio/TrackSound.js';
import { TrafficSound } from '../audio/TrafficSound.js';
import { CrashSound } from '../audio/CrashSound.js';
import { NitroSound } from '../audio/NitroSound.js';
import { distanceGain } from '../audio/distance.js';
import { edgeMarkers, formatDistance, clipSegment as clipWorldSegment } from '../ui/minimap.js';
import { devConsole } from '../DevConsole.js';
import { countsAsLap, nearestOnTrack } from '../data/track.js';
import {
  eventById, rateResult, awardEvent, awardJob, saveProfile as saveCareerProfile,
  activeBarn, findBarn, barnProject, deliverBarnPart, pendingRecovery, recoverBarnCar,
  isUnrestoredBarnFind,
} from '../data/career.js';
import { barnNear, barnById, BARN_SEARCH_RADIUS, PATINA_COLOR_ID, PATINA_HEX } from '../data/barns.js';
import {
  WRECK_TOW, createWreck, parkWreck, tryAttachWreck, detachWreck, stepWreckTow,
  wreckDelivered,
} from '../physics/TowWreck.js';
import {
  TRAILER_TOW, createTrailer, parkTrailer, hookTrailer, unhookTrailer,
  loadTrailer, unloadTrailer, stepTrailer,
} from '../physics/TowTrailer.js';
import {
  UTILITY_TRAILER, trailerHitchLength, trailerScale, trailerCargoAhead,
} from '../data/trailers.js';
import {
  jobById, jobPayout, jobRoute, jobLocationById, rollShift,
  comfortTick, comfortImpact, farePayout, shiftPayout,
} from '../data/jobs.js';
import { routeById, advanceWaypoint, distanceTo, routeLength } from '../data/routes.js';
import { fitCrate, conditionAfter, crateById } from '../data/cargo.js';
import { roofFor } from '../data/roofs.js';
import {
  groundAt, groundAndCeiling, elevatedSurface, gradeAlong, inZone,
  DECKS, HILLS, DECK_TIERS, carDrawDepth,
} from '../data/elevation.js';
import {
  ZONE as AIRFIELD_ZONE, RUNWAY, STRIP, APRON, PROPS as AIRFIELD_PROPS,
  PLANES as AIRFIELD_PLANES, TOW_STANDS, RUNWAY_LENGTH, RUNWAY_HEADING,
  nearHitch,
} from '../data/airfield.js';
import {
  TOW, createTowState, tryAttach, detach, stepTow, resetPlane, towStandResult,
} from '../physics/TowPlane.js';
import {
  ZONE as PORT_ZONE, WATER as PORT_WATER, SHIP, HULL, DECK as SHIP_DECK,
  HATCHES, hatchAt, CRANES, BULK, PARKING,
} from '../data/port.js';
import {
  waterAt, waterDepth, wakeInterval, sprayRate,
} from '../data/water.js';
import {
  DAY_SECONDS, START_HOUR, sampleDayNight, advanceHour, clockText,
} from '../data/dayNight.js';
import {
  createWeather, normalizeWeather, nextWeather, stepWeather, weatherLabel,
  weatherSurface, weatherTint, overcastGrade, trafficCaution, particleCount,
} from '../data/weather.js';
import { WeatherSound } from '../audio/WeatherSound.js';
import {
  clearRadius, visibilityFan, BEAM_REACH, POOL_REACH,
} from '../data/lightShadows.js';

const MONO = '"Courier New", monospace';
const hexColor = (n) => '#' + n.toString(16).padStart(6, '0');
// Each headlight toes out a little, so the two cones read as two lamps.
const BEAM_TOE = 0.05; // rad
const PAPER = '#e8e0cf';
const DIM = '#9a8f7c';
const ACCENT = '#f1c40f';
const GREEN = '#8fbf6f';

const ASPHALT = { mu: 0.8, extraDrag: 0, grass: false };
const GRASS = { mu: 0.45, extraDrag: 0.5, grass: true };

// Collision footprint and response: a circle for penetration, with the
// sideways component of a hit deciding how much the car twists.
const CAR_R = 1.15;
const RESTITUTION = 0.35;
// Player yaw per unit of impact torque at the contact point. A glancing blow
// twists the car; a square-on one transfers speed without spinning it.
const CONTACT_YAW = 0.06;
const MAX_FX = 64;
// Water effects are pooled like the impact specks: a long drift through the
// harbour cannot grow the scene graph.
const MAX_RAIN_RINGS = 28;
const MAX_WAKES = 48;
const MAX_SPRAY = 96;

// Top-down height is faked by lifting the car sprite on screen and leaving a
// shadow on the surface below. 0.7 px of lift per px of height keeps a 5 m
// overpass readable without pushing the car off its own shadow.
const ELEV_LIFT = 0.7;

// Stationary close-up: twice the 1.5 resting zoom, blended out by ~14 km/h
// so the normal speed-sensitive camera takes over as soon as the car moves.
const STILL_ZOOM = 3.0;
const STILL_SPEED = 4; // m/s

// On-foot camera and sprite size. The humie canvases are 640x480; mapping the
// whole canvas to ~2 m makes the drawn figure about human-sized next to the
// cars (PPM px per metre) while keeping it clearly readable at walking zoom.
const WALK_ZOOM = 3.4;
const HUMIE_SCALE = (2.0 * PPM) / 640;
const WALK_HINT = 'WASD walk · SHIFT sprint · C/V recolor · H near car · R return · M map · ESC menu';

// Minimap panel size in screen pixels (before HUD zoom compensation).
const MINI_W = 190, MINI_H = 150, MINI_PAD = 8;

// Trees were drawn as a dozen arc-based circles each. Baked into chunk
// graphics that meant ~500 circles per orchard chunk and a large frame cost;
// one textured quad per tree keeps the same artwork but batches cheaply.
const TREE_TEX = 96, TREE_R = 24;

// Stable noise for road grain. Texture is keyed to world position rather than
// to a chunk, so a seam between two chunks never changes the speckle pattern.
function hash01(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(color, f) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (c((color >> 16) & 255) << 16) | (c((color >> 8) & 255) << 8) | c(color & 255);
}

function mixColor(color, other, t) {
  const c = (a, b) => Math.round(a * (1 - t) + b * t);
  return (c((color >> 16) & 255, (other >> 16) & 255) << 16)
    | (c((color >> 8) & 255, (other >> 8) & 255) << 8)
    | c(color & 255, other & 255);
}

function chunkRandom(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stretches of a straight feature (a crop row) that clear every road surface.
// Sample the road network instead of intersecting every road segment: a row
// grazing a long road made of short segments used to be shredded into dozens
// of one-metre slivers, each a separate stroke command baked into the chunk.
function clearLineRuns(ax, ay, ux, uy, len, pad = 1) {
  const STEP = 2; // metres; narrower roads than this do not exist in the map
  const openAt = (t) => roadGap(ax + ux * t, ay + uy * t, pad) > 0;
  const boundary = (inside, outside) => {
    for (let i = 0; i < 3; i++) { // snap to within a quarter metre of the edge
      const mid = (inside + outside) / 2;
      if (openAt(mid)) inside = mid; else outside = mid;
    }
    return (inside + outside) / 2;
  };
  const runs = [];
  let t = 0;
  while (t < len) {
    if (!openAt(t)) { t += STEP; continue; }
    const start = t;
    let end = len;
    while (t < len) {
      const next = Math.min(t + STEP, len);
      if (!openAt(next)) { end = boundary(t, next); t = next; break; }
      t = next;
    }
    if (end - start >= 0.75) runs.push([start, end]);
    while (t < len && !openAt(t)) t += STEP;
  }
  return runs;
}

export class DriveScene extends Phaser.Scene {
  constructor() { super('Drive'); }

  init(data) {
    // Map choice is part of the save session. Switching before create() keeps
    // every facade binding (bounds, roads, places, surfaces) in sync.
    setActiveMap(this.registry.get('od.map') ?? 'countryside');
    this.variantIndex = data.variantIndex ?? 1;
    // A customs build uses a merged 126p variant (different engine, mass and
    // gearing) but still drives exactly like any other roster machine.
    this.swapId = data.swapId ?? null;
    this.tuning = parseTuning(data.tuning ?? this.registry.get('od.tuning'));
    this.modsCode = data.modsCode ?? this.registry.get('od.mods') ?? '';
    // One build pipeline for the whole game: swap → performance parts → aero.
    this.variant = buildVariant(MODELS[this.variantIndex], this.swapId, this.modsCode,
      tuningCode(this.tuning));
    // A barn find runs rough: the same car with a shrunken torque curve and
    // misfires (see update). It is still the real model, not a special case.
    this.roughEngine = !!data.recovery;
    if (this.roughEngine) {
      this.variant = {
        ...this.variant,
        torque: Math.max(5, this.variant.torque * 0.45),
        hp: Math.max(5, Math.round(this.variant.hp * 0.45)),
      };
    }
    // colorId is a stable paint id; colorHex is the configurator's 24-bit RGB.
    this.colorId = data.colorId ?? data.colorIndex ?? null;
    this.colorHex = Number.isInteger(data.colorHex) ? data.colorHex : null;
    this.trimId = resolveTrim(data.trim ?? this.registry.get('od.trim'));
    // Start on foot straight from the build studio's EXPLORE ON FOOT button,
    // or hop out of a parked car at any time with H.
    // A shop visit returns to the exact spot outside, on the same side of the car.
    this.returnPose = data.returnPose ?? null;
    // A career shop asks to be spawned at its own doorstep; leaving a shop
    // supplies returnPose instead, which always wins.
    this.spawnPose = data.spawnPose ?? null;
    this.onFoot = !!data.onFoot || !!this.returnPose?.onFoot;
    // A career event is a lap-based challenge with a medal and a payout; the
    // same drive without an event id is ordinary free roam.
    this.eventId = data.event ?? null;
    this.event = this.eventId ? eventById(this.eventId) : null;
    // Custom/free-roam track selection. Career events use their own `track`.
    this.trackId = data.trackId ?? data.track ?? null;
    this.eventLaps = 0;
    this.eventBest = null;
    this.eventDone = false;
    this.eventRestartPending = false;
    this.delivery = null;
    if (this.event?.type === 'delivery') {
      this.route = routeById(this.event.route);
      this.crate = fitCrate(roofFor(this.variant));
      this.delivery = { index: 0, condition: 1, time: 0, lost: false };
    }
    // A sprint is also point-to-point, but carries no crate: only elapsed time.
    this.sprint = null;
    if (this.event?.type === 'sprint') {
      this.route = routeById(this.event.route);
      this.sprint = { index: 0, time: 0 };
    }
    // A job is paid work, not an event. A hire job reuses the point-to-point
    // crate runner, so it gets the same delivery state and damage hooks; the
    // finish path branches to jobPayout/awardJob instead of medals/results.
    this.jobId = data.job ?? null;
    this.job = this.jobId ? jobById(this.jobId) : null;
    this.jobLocation = data.location ?? 'jobs';
    if (this.job?.type === 'hire') {
      // A job has one finish waypoint, built from the drop drawn for this
      // board entry, and starts at the desk where it was accepted.
      this.route = jobRoute(this.job, data.finish, this.jobLocation);
      // The manifest comes from the board offer, not from whichever crate
      // happens to fit this car's roof: the cargo is part of what you're paid.
      this.crate = crateById(data.crate) ?? fitCrate(roofFor(this.variant));
      this.delivery = { index: 0, condition: 1, time: 0, lost: false };
    }
    // A taxi shift is a chain: fetch the roof sign from the garage, then work
    // the fares drawn for this desk. No crate, no route, no medal.
    this.taxi = null;
    if (this.job?.type === 'taxi') {
      const shift = Array.isArray(data.shift) && data.shift.length > 1
        ? data.shift : rollShift(this.job, jobLocationById(this.jobLocation));
      this.taxi = {
        shift, leg: 0, phase: 'toSign', hold: 0,
        comfort: 1, time: 0, legTime: 0, legDistance: 0,
        results: [], passenger: null, signOn: false,
      };
      this._taxiPrevSpeed = 0;
      this._taxiPrevHeading = 0;
    }
    // A barn-restoration parts run reuses the delivery crate runner: the
    // project supplies the route, crate and which part is being fetched.
    this.project = data.project ?? null;
    if (this.project) {
      this.route = routeById(this.project.route);
      this.crate = crateById(this.project.crate) ?? fitCrate(roofFor(this.variant));
      this.delivery = { index: 0, condition: 1, time: 0, lost: false };
    }
    // A recovery drive: the found car is the player car, running rough, with
    // the home garage as the single waypoint. No crate and no medal.
    this.recovery = data.recovery ?? null;
    if (this.recovery) {
      this.colorId = PATINA_COLOR_ID;
      this.colorHex = PATINA_HEX;
      this.trimId = 'none';
      const barn = barnById(this.recovery.barnId);
      const garage = placeById('garage');
      // Start just outside the barn door, nose out, like the wreck itself.
      const cx = barn.x + barn.w / 2, cy = barn.y + barn.h / 2;
      const dx = barn.door.x - cx, dy = barn.door.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      this.route = {
        id: 'recovery', name: 'RECOVERY · ' + barn.name,
        from: {
          x: barn.door.x + (dx / len) * 4, y: barn.door.y + (dy / len) * 4,
          label: barn.name,
        },
        to: { ...garage.door, label: 'HOME GARAGE' },
        waypoints: [[garage.door.x, garage.door.y]],
      };
      this.sprint = { index: 0, time: 0 };
    }
    // Torso/legs colors travel with the build; the registry keeps them for
    // the next run if the scene was entered without explicit data.
    this.walkerColors = {
      torso: resolveHumieColor(data.walkerColors?.torso ?? this.registry.get('od.walkerTorso'), 'torso'),
      legs: resolveHumieColor(data.walkerColors?.legs ?? this.registry.get('od.walkerLegs'), 'legs'),
    };
  }

  create() {
    this.world = buildWorldGrid();
    this.track = buildTrack(this.event?.track ?? this.trackId ?? 'ring');
    this.euMap = isEuropeMap();
    // The world clock carries between drives through the registry; a fresh
    // save starts mid-morning. Headlights follow the ambient light unless the
    // driver overrides them with L.
    this.hour = this.registry.get('od.hour') ?? START_HOUR;
    this.daySeconds = DAY_SECONDS;
    this.dayCycle = true;
    this.headlightsMode = 'auto';
    // Weather carries between drives like the clock; K cycles clear/rain/hail.
    // One scratch surface is reused by the eight physics substeps each frame.
    this.weather = createWeather(this.registry.get('od.weather'));
    this._weatherSurface = { mu: 0, extraDrag: 0, grass: false, kind: '', wet: false };
    // The active barn marker: the wreck waiting to be recovered outranks the
    // next rumor, and a recovery drive has no barn marker at all.
    const careerProfile = this.registry.get('od.mode') === 'career'
      ? this.registry.get('od.profile') : null;
    this.pendingWreck = !this.euMap && careerProfile && !this.recovery
      ? pendingRecovery(careerProfile) : null;
    this.barnSearch = this.pendingWreck ? barnById(this.pendingWreck.barnId)
      : !this.euMap && careerProfile ? activeBarn(careerProfile) : null;
    // Three drivetrain models: wheeled cars, fully tracked vehicles with
    // clutch-and-brake steering, and half-tracks with steered front wheels
    // plus driven rear belts. All expose the same physics interface.
    const drivetrain = this.variant.physics?.type;
    this.tracked = drivetrain === 'tracked';
    this.halftrack = drivetrain === 'halftrack';
    this.car = this.tracked ? new TrackedPhysics(this.variant)
      : this.halftrack ? new HalfTrackPhysics(this.variant)
        : new CarPhysics(this.variant);
    this.bodyR = this.tracked ? 1.4 : this.halftrack ? 1.8 : CAR_R;
    const startPose = this.taxi
      ? { ...jobLocationById(this.jobLocation).door, heading: 0 }
      : this.delivery
      ? { x: this.route.from.x, y: this.route.from.y, heading: 0 }
      : this.sprint
        ? {
          x: this.route.from.x, y: this.route.from.y,
          heading: Math.atan2(this.route.waypoints[0][1] - this.route.from.y,
            this.route.waypoints[0][0] - this.route.from.x),
        }
        : this.event ? this.track.start
        : this.returnPose ?? this.spawnPose
          ?? (this.euMap ? MAP_INFO.spawn : nearestRoadPose(this.world, 0, 0, 0))
          ?? { x: 0, y: 0, heading: 0 };
    this.car.reset(startPose);
    this.settleOnGround();
    // Body footprint for pedestrian collision. Model widths live in the spec
    // sheet's "L x W x H" string; length is a numeric field on the variant.
    const dims = /^([\d.]+)\s*x\s*([\d.]+)(?:\s*x\s*([\d.]+))?/.exec(this.variant.size ?? '');
    this.carFootprint = {
      length: this.variant.length ?? (dims ? Number(dims[1]) : DIMENSIONS.length),
      width: dims ? Number(dims[2]) : DIMENSIONS.width,
    };
    this.vehicleHeight = dims?.[3] ? Number(dims[3]) : 1.5;
    this.ceilingCooldown = 0;
    this.hatchContact = null;
    this.lastHatchBump = 0;
    // The walker lives beside the parked car until the player hops out. Both
    // share the same world, camera and colliders; only the control model and
    // the sprite change when the mode toggles.
    this.walker = new Walker(
      startPose.x + Math.sin(startPose.heading) * 1.5,
      startPose.y - Math.cos(startPose.heading) * 1.5,
      startPose.heading
    );
    if (this.returnPose?.onFoot) {
      this.walker.reset(this.returnPose.x, this.returnPose.y, this.returnPose.heading);
    }
    this.autopilot = new Autopilot(this.track, this.variant.aiSkill ?? 0.8);
    this.engine = new EngineSound();
    this.engine.configure(this.variant);
    // A half-track needs both beds: front-tire roar and rear link clatter.
    this.contactSounds = this.tracked ? [new TrackSound()]
      : this.halftrack ? [new TireSound(), new TrackSound()]
        : [new TireSound()];
    for (const sound of this.contactSounds) sound.configure(this.variant);
    // One graph for all traffic, not one EngineSound per car; one more shared
    // graph for all collision sounds, from a light nudge to a full crash.
    this.trafficSound = new TrafficSound();
    this.crashSound = new CrashSound();
    this.nitroSound = new NitroSound();
    this.nitroSound.configure(this.variant);
    this.weatherSound = new WeatherSound();
    this.tires = this.contactSounds[0];
    // Remember each bed's design level; distance scaling multiplies it rather
    // than replacing it, so the mix keeps its intended balance at full volume.
    this.soundBase = {
      engine: this.engine.volume,
      contacts: this.contactSounds.map((s) => s.volume),
      crash: this.crashSound.volume,
      traffic: this.trafficSound.volume,
      nitro: this.nitroSound.volume,
      weather: this.weatherSound.volume,
    };
    this.soundGain = 1;
    this.masterVolume = Number.isFinite(this.registry.get('od.volume'))
      ? Phaser.Math.Clamp(this.registry.get('od.volume'), 0, 1) : 1;
    this.audioMuted = false;
    this.applySoundVolume(); // a saved master level must reach the beds at once
    this.pauseStarted = 0;
    this.crankStart = 0;
    this.manualCranking = false;
    this.floodNoted = false;
    this.exhaustPuffs = [];
    this.exhaustTimer = 0;
    // Water-surface state is rebuilt here so a second drive starts clean.
    this.rainRings = Array.from({ length: MAX_RAIN_RINGS }, () => ({
      x: 0, y: 0, age: 1, ttl: 1, max: 1,
    }));
    this.wakes = [];
    this.spray = [];
    this.rainTimer = 0;
    this.wakeTimer = 0;
    this.sprayTimer = 0;
    this._waterBody = null;
    // The engine is off until the driver holds Y long enough to crank it.


    this.telemetry = { laps: 0, best: null, last: null, maxSpeed: 0, distance: 0, grinds: 0 };
    this.lapActive = false;
    this.lapStart = 0;
    this.lapInvalid = false;
    this.nextCp = 1;
    // Lap counter and circuit map unlock on the first start-line crossing.
    this.hasStarted = false;
    this.startSide = null;
    this.minimapMode = 'local'; // local -> track once racing, 'world' on click
    this.minimapPrev = 'local';
    this.camX = this.car.x * 12;
    this.camY = this.car.y * 12;
    this.zoom = STILL_ZOOM;
    // One-time terrain/chunk bake envelope. Derive it from the live world so
    // the northern airfield district is baked too — a second hardcoded copy
    // silently left new ground unrendered when the world grew.
    const M = 150;
    this.cameraBounds = {
      minX: WORLD.minX - M, minY: WORLD.minY - M,
      maxX: WORLD.maxX + M, maxY: WORLD.maxY + M,
    };

    this.drawWorld();
    if (this.euMap) {
      this.landG = this.add.graphics().setDepth(0.05);
      this.updateLand();
    }
    if (!this.euMap) this.drawElevationTerrain();
    this.roadG = this.add.graphics().setDepth(0.5);
    this.drawRoads();
    // The airfield, harbour, ship and lake props belong to the countryside
    // map. Europe has its own land, cities and road network.
    if (!this.euMap) {
      this.drawAirfieldDetail();
      this.drawPortDetail();
      this.buildWaterLayer();
      this.drawPlanes();
    } else {
      this.planeSprites = new Map(); // the tow system still expects an empty fleet
    }
    this.tow = createTowState();
    // Fixed depth tier per deck, ordered by height. A lower road must never
    // hide a car driving on it, yet a higher bridge must still cover that car:
    // putting the whole deck on one tier avoids the round caps of a taller
    // neighbour segment overlapping the car at a joint.
    this.deckG = this.euMap ? [] : DECKS.map((deck) => ({
      deck, g: this.add.graphics().setDepth(DECK_TIERS.get(deck.id)),
    }));
    this.drawDecks();
    this.ambientG = this.add.graphics().setDepth(6);
    this.smokeSources = this.world.grid.buildings.filter((b) => b.chimney).slice(0, 6)
      .map((b) => ({ x: b.x + b.w - 2.3, y: b.y + 2.7 }));
    this.birdAnchors = this.euMap ? [] : [{ x: -160, y: 600 }, { x: 450, y: 750 }, { x: 1400, y: 600 }];
    this.skidG = this.add.graphics().setDepth(2); // flat ground marks
    this.skidBuckets = new Map(); // elevated marks, one graphics per height/deck tier
    this.exhaustG = this.add.graphics().setDepth(4); // behind the car sprite
    this.fxG = this.add.graphics().setDepth(5); // impact dust/glass/sparks
    this.skidMarks = [];
    // Pooled so the collision path never allocates or grows with hit count.
    this.impactFx = Array.from({ length: MAX_FX }, () => ({
      x: 0, y: 0, vx: 0, vy: 0, life: 0, ttl: 1, color: 0, size: 2,
    }));
    this._contact = { depth: 0, nx: 0, ny: 0, x: 0, y: 0 };
    this._shares = { player: 0.5, traffic: 0.5 };
    this._prevCarX = this.car.x;
    this._prevCarY = this.car.y;
    this._prevHeading = this.car.heading;
    this._trafficScrape = 0;
    this.impactZoom = 0;
    this.impactNudgeX = 0;
    this.impactNudgeY = 0;
    this.hitStop = 0;
    this._trafficContact = false;
    this._trafficGrade = -1;
    // Scene shutdown destroys the graphics objects, not this cache. Rebuild it
    // on every run, otherwise a second free-roam shows the road with no detail.
    this.chunks = new Map();
    this.buildTreeTextures();
    this.ensureChunks();
    // Three shop signs, drawn above the baked buildings in world space.
    for (const p of PLACES) {
      const outsideY = p.door.y > p.y + p.h / 2 ? p.door.y + 4 : p.door.y - 4;
      this.add.text(p.door.x * PPM, outsideY * PPM, p.sign, {
        fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#0b0e13',
        backgroundColor: '#' + p.marker.toString(16).padStart(6, '0'),
        padding: { x: 4, y: 2 },
      }).setOrigin(0.5).setDepth(4);
    }
    // A single amber ? marks the barn the current rumor points at; empty barns
    // stay plain scenery.
    this.barnSign = null;
    this.drawBarnSign();
    // As-found cars (and the recovery drive itself) wear the rust overlay on
    // top of their patina until the garage restores them.
    this.barnRust = !!this.recovery || (this.registry.get('od.mode') === 'career'
      && isUnrestoredBarnFind(this.registry.get('od.profile'), MODELS[this.variantIndex]?.id));
    this.drawCarSprite();
    // Rough-runner misfire state; unused unless this is a recovery drive.
    this.misfireTimer = 1.2;
    this.misfireHold = 0;
    // A found car waiting at its barn: a patina-painted wreck you can walk up
    // to, sit in, or hook behind your car.
    this.wreck = null;
    this.wreckSprite = null;
    this.wreckTries = 0;
    if (this.pendingWreck) this.spawnWreck(this.pendingWreck);
    // A utility trailer waits at the garage in free roam, or beside the start
    // of a crate run so a roof load can be moved onto its bed. P hooks it.
    this.trailer = null;
    this.trailerSprite = null;
    this.trailerSpawn = null;
    this.cargoOnTrailer = false;
    this.spawnTrailer();
    if (!this.textures.exists('elev-shadow')) {
      const tex = this.textures.createCanvas('elev-shadow', 64, 64);
      const ctx = tex.getContext();
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      grad.addColorStop(0, 'rgba(0,0,0,0.5)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      tex.refresh();
    }
    this.carShadow = this.add.image(this.sprite.x, this.sprite.y, 'elev-shadow')
      .setDepth(2.1).setVisible(false);
    if (this.delivery) {
      const roof = roofFor(this.variant);
      this.roofOffset = roof ? { x: roof.cx - 320, y: roof.cy - 240 } : { x: 0, y: 0 };
      this.cargoSprite = this.add.image(this.sprite.x, this.sprite.y, this.crate.key)
        .setOrigin(this.crate.cx / 640, this.crate.cy / 480)
        .setScale(this.sprite.scaleX)
        .setRotation(this.sprite.rotation)
        .setDepth(5.2);
      // The flatbed's tarp covers the load. Keep the delivery state and damage
      // rules intact, but don't draw the crate on top of the covered bed.
      if (bodyIsCovered(this.tuning)) this.cargoSprite.setVisible(false);
    }
    if (this.taxi) {
      const roof = roofFor(this.variant);
      this.taxiRoofOffset = roof ? { x: roof.cx - 320, y: roof.cy - 240 } : { x: 0, y: 0 };
      this.taxiSign = this.add.image(this.sprite.x, this.sprite.y, 'taxi-sign')
        .setOrigin(273 / 640, 236 / 480)
        .setScale(this.sprite.scaleX)
        .setRotation(this.sprite.rotation)
        .setDepth(5.3)
        .setVisible(false);
    }
    this.drawTrafficSprites();
    this.drawHumieSprites();
    this.buildNightLayer();
    this.buildWeatherLayer();
    this.buildHud();
    // Averaged over half a second so the readout is legible at speed.
    this.fpsElapsed = 0;
    this.fpsFrames = 0;
    this.positionHud();
    this.updateDayNight(0);
    this.updateWeather(0);
    this.bindInput();
    this.refreshWalkHud();
    this.message(this.onFoot
      ? 'ON FOOT · WASD TO WALK · GET BACK IN NEAR THE CAR'
      : 'HOLD Y TO START THE ENGINE. ROAD OWED TO NOBODY. T: TRAFFIC');
    if (this.event || this.job || this.project) {
      this.lapText.setVisible(true);
      this.updateEventHud();
      if (this.taxi) this.message('TAXI · COLLECT THE ROOF SIGN AT THE HOME GARAGE');
      else if (this.job) this.message(this.job.name.toUpperCase() + ' · ' + this.crate.label);
      else this.message(this.delivery
        ? this.route.name.toUpperCase() + ' · ' + this.crate.label
        : this.event.name.toUpperCase() + ' · ' + this.event.laps + ' CLEAN LAPS');
    }
    if (this.recovery) {
      this.lapText.setVisible(true);
      this.updateEventHud();
      this.message('RECOVERY · IT RUNS ROUGH · LIMP IT TO THE HOME GARAGE');
    }
    this.events.once('shutdown', () => {
      this.registry.set('od.hour', this.hour);
      this.registry.set('od.weather', this.weather.mode);
      this.engine.stop();
      for (const sound of this.contactSounds) sound.stop();
      this.trafficSound.stop();
      this.crashSound.stop();
      this.weatherSound.stop();
    });
  }

  // ---------- world ----------

  // Europe's country polygons are static but expensive to batch. Redraw only
  // the few that overlap the car's neighbourhood, and only after the car has
  // moved far enough for the picture to change.
  updateLand() {
    if (!this.euMap || !this.landG) return;
    const S = PPM, cam = this.cameras.main;
    const cx = (cam.worldView ? cam.worldView.centerX : this.car.x * S) / S;
    const cy = (cam.worldView ? cam.worldView.centerY : this.car.y * S) / S;
    if (this.lastLandView && Math.hypot(cx - this.lastLandView.x, cy - this.lastLandView.y) < 400) return;
    this.lastLandView = { x: cx, y: cy };
    const halfW = cam.width / (2 * cam.zoom) / S + 300;
    const halfH = cam.height / (2 * cam.zoom) / S + 300;
    const view = { minX: cx - halfW, maxX: cx + halfW, minY: cy - halfH, maxY: cy + halfH };
    const g = this.landG;
    g.clear();
    for (const c of COUNTRIES) {
      const b = c.bounds;
      if (b.maxX < view.minX || b.minX > view.maxX || b.maxY < view.minY || b.minY > view.maxY) continue;
      g.fillStyle(c.color, 0.92);
      g.fillPoints(c.pts.map(([x, y]) => ({ x: x * S, y: y * S })), true);
      g.lineStyle(1.5, 0x2b3524, 0.45);
      g.strokePoints(c.pts.map(([x, y]) => ({ x: x * S, y: y * S })), true);
    }
    for (const c of CITIES) {
      if (c.x < view.minX || c.x > view.maxX || c.y < view.minY || c.y > view.maxY) continue;
      g.fillStyle(c.tier === 0 ? 0xf0e0b0 : 0xd8cba4, 0.95);
      // Cities are marks only: no synthetic in-town roads or landmass patches.
      g.fillCircle(c.x * S, c.y * S, c.tier === 0 ? 6 : 4);
    }
  }

  drawWorld() {
    const g = this.add.graphics().setDepth(0);
    const b = this.cameraBounds;
    const S = PPM;
    if (this.euMap) {
      // Sea base. The country polygons and city dots are drawn by updateLand(),
      // which redraws only the neighbourhood of the car instead of re-batching
      // thousands of points every frame.
      g.fillStyle(0x122734, 1);
      g.fillRect(b.minX * S, b.minY * S, (b.maxX - b.minX) * S, (b.maxY - b.minY) * S);
      for (const c of CITIES) {
        if (c.tier !== 0) continue;
        this.add.text(c.x * S + 10, c.y * S - 6, c.name, {
          fontFamily: 'Arial, sans-serif', fontSize: '9px', color: '#e8e2cd',
        }).setDepth(0.2).setAlpha(0.85);
      }
    } else {
      g.fillStyle(0x232b1d, 1);
      g.fillRect(b.minX * S, b.minY * S, (b.maxX - b.minX) * S, (b.maxY - b.minY) * S);
    }
    for (const f of this.world.grid.fields) {
      g.fillStyle(f.tone, 1);
      g.fillRect(f.x * S, f.y * S, f.w * S, f.h * S);
    }
    if (LAKE) {
      const lx = LAKE.cx * S, ly = LAKE.cy * S;
      g.fillStyle(0x6d6747, 1); // sandy bank
      g.fillEllipse(lx, ly, (LAKE.rx + 7) * 2 * S, (LAKE.ry + 7) * 2 * S);
      g.fillStyle(0x3d6b74, 1); // shallows
      g.fillEllipse(lx, ly, (LAKE.rx + 3) * 2 * S, (LAKE.ry + 3) * 2 * S);
      g.fillStyle(0x2b4a5d, 1);
      g.fillEllipse(lx, ly, LAKE.rx * 2 * S, LAKE.ry * 2 * S);
    }
    // Road surfaces are drawn in drawRoads(), which culls to the camera: a
    // world-wide stroke for every segment would send tens of thousands of
    // commands to the renderer on every frame.

    // Test ring: gravel border, asphalt and a darker worn racing line. The
    // permanent world ring is always drawn; an active event circuit may be a
    // different overlay track (port, airfield, streets) drawn on top.
    const drawCircuit = (track, { asphalt = true } = {}) => {
      const pts = track.pts;
      const ringStroke = (width, color, alpha = 1) => {
        g.lineStyle(width * S, color, alpha);
        g.beginPath();
        g.moveTo(pts[0][0] * S, pts[0][1] * S);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * S, pts[i][1] * S);
        g.closePath(); g.strokePath();
      };
      if (asphalt) {
        ringStroke(track.width + 1.8, 0x39352d);
        ringStroke(track.width, 0x4c4c4a);
        ringStroke(track.width - 3.4, 0x424240, 0.35);
      } else {
        ringStroke(track.width, 0xf2efe2, 0.12);
        ringStroke(0.5, 0xf2efe2, 0.45);
      }
      // Checkered start/finish stripe, laid across the racing direction.
      const s = track.start, half = track.width * S / 2;
      const ux = Math.sin(s.heading), uy = -Math.cos(s.heading);
      const vx = Math.cos(s.heading), vy = Math.sin(s.heading);
      const cells = 8, cell = half * 2 / cells, stripe = 1.4 * S;
      for (let i = 0; i < cells; i++) {
        const t0 = -half + i * cell, t1 = t0 + cell;
        g.fillStyle(i % 2 ? 0xe8e0cf : 0x24231f, asphalt ? 1 : 0.9);
        g.fillPoints([
          { x: s.x * S + ux * t0 - vx * stripe / 2, y: s.y * S + uy * t0 - vy * stripe / 2 },
          { x: s.x * S + ux * t1 - vx * stripe / 2, y: s.y * S + uy * t1 - vy * stripe / 2 },
          { x: s.x * S + ux * t1 + vx * stripe / 2, y: s.y * S + uy * t1 + vy * stripe / 2 },
          { x: s.x * S + ux * t0 + vx * stripe / 2, y: s.y * S + uy * t0 + vy * stripe / 2 },
        ], true);
      }
    };
    drawCircuit(this.world.track, { asphalt: true });
    if (this.track.id !== this.world.track.id) {
      drawCircuit(this.track, { asphalt: !!this.track.drawRing });
    }

    // Static bases of the two landmarks; their moving parts live in drawAmbient().
    for (const l of this.world.grid.landmarks) {
      if (l.type === 'windmill') {
        g.fillStyle(0x8a806f, 1);
        g.fillCircle(l.x * S, l.y * S, 4 * S);
        g.fillStyle(0x5c554a, 1);
        g.fillCircle(l.x * S, l.y * S, 2.6 * S);
      } else if (l.type === 'church') {
        g.fillStyle(0x221d18, 0.35);
        g.fillRect((l.x - 8 + 1) * S, (l.y - 6 + 1) * S, 16 * S, 12 * S);
        g.fillStyle(0xc9b795, 1);
        g.fillRect((l.x - 8) * S, (l.y - 6) * S, 16 * S, 12 * S);
        g.fillStyle(0x54443c, 1);
        g.fillRect((l.x - 8) * S, (l.y - 6) * S, 16 * S, 4 * S);
        g.fillStyle(0xbfa48a, 1);
        g.fillRect((l.x - 2) * S, (l.y - 11) * S, 4 * S, 6 * S);
        g.fillStyle(0x54443c, 1);
        g.fillRect((l.x - 2.5) * S, (l.y - 11.5) * S, 5 * S, 2 * S);
      } else if (l.type === 'yard') {
        // Flat concrete hardstand under the industrial sheds. Roads draw over it.
        g.fillStyle(0x4d514b, 1);
        g.fillRect((l.x - l.w / 2) * S, (l.y - l.h / 2) * S, l.w * S, l.h * S);
        g.lineStyle(1.2 * S, 0x3b3f3a, 0.8);
        g.strokeRect((l.x - l.w / 2) * S, (l.y - l.h / 2) * S, l.w * S, l.h * S);
      } else if (l.type === 'hall') {
        g.fillStyle(0x221d18, 0.3);
        g.fillRect((l.x - l.w / 2 + 1) * S, (l.y - l.h / 2 + 1) * S, l.w * S, l.h * S);
        g.fillStyle(0xc3ad8d, 1);
        g.fillRect((l.x - l.w / 2) * S, (l.y - l.h / 2) * S, l.w * S, l.h * S);
        g.fillStyle(0x6b4a3a, 1);
        g.fillRect((l.x - l.w / 2) * S, (l.y - l.h / 2) * S, l.w * S, 3 * S);
      } else if (l.type === 'eiffel') {
        // Eiffel Tower, top-down: four iron-lattice legs drawing inward,
        // concentric rings and a central platform, with a summit pick.
        const x = l.x * S, y = l.y * S, iron = 0x8d7f5c;
        const square = (half) => g.strokeRect(x - half * S, y - half * S, half * 2 * S, half * 2 * S);
        g.lineStyle(0.28 * S, iron, 0.95);
        square(5.5); square(3.6); square(2.2);
        // Lattice diagonals on each face.
        g.lineStyle(0.14 * S, iron, 0.8);
        const h = 5.5 * S;
        g.lineBetween(x - h, y - h, x + h, y + h);
        g.lineBetween(x + h, y - h, x - h, y + h);
        const hi = 3.6 * S;
        g.lineBetween(x - hi, y - hi, x + hi, y + hi);
        g.lineBetween(x + hi, y - hi, x - hi, y + hi);
        g.fillStyle(iron, 1);
        g.fillRect(x - 1.4 * S, y - 1.4 * S, 2.8 * S, 2.8 * S);
        g.fillStyle(0x2f2a20, 1);
        g.fillCircle(x, y, 0.6 * S);
      } else if (l.type === 'arch') {
        // Arc de Triomphe: rectangular frame, inner opening, attic inset.
        const x = l.x * S, y = l.y * S;
        const w = 9 * S, h = 6.5 * S;
        g.fillStyle(0x1c1a14, 0.35); g.fillRect(x - w / 2 + S, y - h / 2 + S, w, h);
        g.fillStyle(0xd8cba8, 1); g.fillRect(x - w / 2, y - h / 2, w, h);
        // Inner passageway, darker + recessed.
        const iw = 3.2 * S, ih = 4.2 * S;
        g.fillStyle(0x5a4f3c, 1); g.fillRect(x - iw / 2, y - ih / 2, iw, ih);
        g.lineStyle(0.22 * S, 0x6b4a3a, 1); g.strokeRect(x - iw / 2, y - ih / 2, iw, ih);
        // Roof inset + sculptural panels.
        g.lineStyle(0.18 * S, 0x8a7048, 0.9); g.strokeRect(x - w / 2 + S, y - h / 2 + S, w - 2 * S, h - 2 * S);
        g.lineStyle(0.18 * S, 0xb39a70, 1); g.strokeRect(x - w / 2, y - h / 2, w, h);
      } else if (l.type === 'cathedral') {
        // Notre-Dame: long nave, twin towers, transept, rose window, portal.
        const x = l.x * S, y = l.y * S;
        const w = 8 * S, h = 12 * S;
        g.fillStyle(0x1c1a14, 0.35); g.fillRect(x - w / 2 + S, y - h / 2 + S, w, h);
        g.fillStyle(0xc9b795, 1); g.fillRect(x - w / 2, y - h / 2, w, h);
        g.fillStyle(0x54443c, 1); g.fillRect(x - w / 2 + S, y - h / 2 + S, w - 2 * S, h - 2 * S);
        // Twin west towers.
        const tw = 2 * S, th = 3 * S;
        g.fillStyle(0xbfa48a, 1);
        g.fillRect(x - w / 2, y - h / 2, tw, th);
        g.fillRect(x + w / 2 - tw, y - h / 2, tw, th);
        // Spire caps.
        g.fillStyle(0x54443c, 1);
        g.fillCircle(x - w / 2 + tw / 2, y - h / 2 + th / 2, 0.5 * S);
        g.fillCircle(x + w / 2 - tw / 2, y - h / 2 + th / 2, 0.5 * S);
        // Transept + rose window + portal.
        g.fillStyle(0xbfa48a, 1); g.fillRect(x - w, y - S, 2 * w, 2 * S);
        g.fillStyle(0x3a3226, 1); g.fillCircle(x, y + h * 0.05, 1.5 * S);
        g.fillStyle(0x8a6a4b, 1); g.fillCircle(x, y + h * 0.05, 0.6 * S);
        g.fillStyle(0x3a3226, 1); g.fillRect(x - 0.8 * S, y + h / 2 - 1.6 * S, 1.6 * S, 1.6 * S);
      } else if (l.type === 'dome') {
        // Sacré-Cœur: square base, white dome, small apses and a cross.
        const x = l.x * S, y = l.y * S;
        const half = 4 * S;
        g.fillStyle(0x1c1a14, 0.3); g.fillRect(x - half + S, y - half + S, half * 2, half * 2);
        g.fillStyle(0xefeadf, 1); g.fillRect(x - half, y - half, half * 2, half * 2);
        g.fillStyle(0xf7f4ec, 1); g.fillCircle(x, y, half * 0.72);
        g.lineStyle(0.18 * S, 0xb9b3a4, 1); g.strokeCircle(x, y, half * 0.72);
        g.fillStyle(0xdcd7ca, 1); g.fillRect(x - half, y - S / 2, S * 1.2, S); // apse
        g.fillRect(x + half - S * 1.2, y - S / 2, S * 1.2, S);
        g.fillStyle(0x54443c, 1); g.fillRect(x - 0.25 * S, y - half * 1.25, 0.5 * S, S);
        g.fillRect(x - S * 0.45, y - half * 1.1, S * 0.9, 0.25 * S);
      } else if (l.type === 'museum') {
        // Louvre: long palace, inner courtyard, wings, central pyramid hint.
        const x = l.x * S, y = l.y * S;
        const w = 15 * S, h = 10 * S;
        g.fillStyle(0x1c1a14, 0.3); g.fillRect(x - w / 2 + S, y - h / 2 + S, w, h);
        g.fillStyle(0xd8c9a6, 1); g.fillRect(x - w / 2, y - h / 2, w, h);
        g.fillStyle(0xbfa48a, 1); g.fillRect(x - w / 2 + S, y - h / 2 + S, w - 2 * S, h - 2 * S);
        // Central courtyard.
        const cw = 6 * S, ch = 4 * S;
        g.fillStyle(0x5a6834, 1); g.fillRect(x - cw / 2, y - ch / 2, cw, ch);
        // Glass pyramid hint in the courtyard.
        const p = 1.4 * S;
        g.lineStyle(0.18 * S, 0x9cc3c9, 0.95);
        g.strokeTriangle(x, y - p, x - p, y + p * 0.6, x + p, y + p * 0.6);
        // Pavilion lines.
        g.lineStyle(0.14 * S, 0x8a7048, 0.8);
        for (let i = -w / 2 + 3 * S; i < w / 2 - 2 * S; i += 3 * S) {
          g.lineBetween(x + i, y - h / 2 + S, x + i, y - ch / 2);
          g.lineBetween(x + i, y + ch / 2, x + i, y + h / 2 - S);
        }
      } else if (l.type === 'waterTower') {
        g.fillStyle(0x221d18, 0.3);
        g.fillCircle((l.x + 1) * S, (l.y + 1) * S, 7 * S);
        g.lineStyle(1.4 * S, 0x5f5a4c, 1);
        g.lineBetween((l.x - 4) * S, l.y * S, (l.x - 2) * S, (l.y + 6) * S);
        g.lineBetween((l.x + 4) * S, l.y * S, (l.x + 2) * S, (l.y + 6) * S);
        g.fillStyle(0x9a9276, 1);
        g.fillCircle(l.x * S, l.y * S, 6 * S);
        g.fillStyle(0x6f6a5a, 1);
        g.fillCircle(l.x * S, l.y * S, 3 * S);
      }
      if (l.name) {
        this.add.text(l.x * S + 8, l.y * S - 8, l.name, {
          fontFamily: 'Arial, sans-serif', fontSize: '9px', color: '#f2ecd8',
        }).setDepth(0.3).setAlpha(0.85).setStroke('#0b0f13', 3);
      }
    }
    this.terrainG = g;
  }

  // Named Muchowiec details and apron stand markings. A handful of small
  // graphics objects, so they are drawn once rather than baked per chunk.
  drawAirfieldDetail() {
    const S = PPM;
    const g = this.add.graphics().setDepth(1.05);

    // Runway-fixed helpers: distance along 05L→23R and offset across it.
    const ax = RUNWAY.a[0], ay = RUNWAY.a[1];
    const ux = (RUNWAY.b[0] - ax) / RUNWAY_LENGTH, uy = (RUNWAY.b[1] - ay) / RUNWAY_LENGTH;
    const nx = -uy, ny = ux;
    const rp = (d, off = 0) => ({
      x: (ax + ux * d + nx * off) * S,
      y: (ay + uy * d + ny * off) * S,
    });
    const rrect = (d0, d1, o0, o1, color, alpha) => {
      g.fillStyle(color, alpha);
      g.fillPoints([
        rp(d0, o0), rp(d1, o0), rp(d1, o1), rp(d0, o1),
      ], true);
    };
    const white = 0xf2efe2;

    // Painted "KATOWICE" and the white cross at the 23R threshold.
    const label = rp(48, -9);
    this.add.text(label.x, label.y, 'KATOWICE', {
      fontFamily: MONO, fontSize: '26px', fontStyle: 'bold', color: '#f2efe2',
    }).setOrigin(0.5).setRotation(-0.9).setAlpha(0.9).setDepth(1.06);
    const crossD = RUNWAY_LENGTH - 48;
    rrect(crossD - 7, crossD + 7, -3, 3, white, 0.9);
    rrect(crossD - 3, crossD + 3, -7, 7, white, 0.9);

    // Directional arrows down the concrete and the turnaround at the far end.
    for (const d of [230, 500, 770]) {
      const tip = rp(d + 22), tail = rp(d - 22);
      g.lineStyle(1.1 * S, white, 0.75);
      g.lineBetween(tail.x, tail.y, tip.x, tip.y);
      g.fillStyle(white, 0.85);
      g.fillPoints([tip, rp(d + 8, 4), rp(d + 8, -4)], true);
    }
    const loop = [[-130, -9], [-85, -9], [-52, -7], [-36, 0], [-52, 7], [-85, 9], [-130, 9]]
      .map(([d, off]) => rp(RUNWAY_LENGTH + d, off));
    g.lineStyle(0.8 * S, white, 0.55);
    for (let i = 0; i < loop.length - 1; i++) {
      g.lineBetween(loop[i].x, loop[i].y, loop[i + 1].x, loop[i + 1].y);
    }

    // Yellow hold bar where the taxiway meets the runway.
    const barD = RUNWAY_LENGTH - 28;
    for (let k = -3; k < 3; k++) {
      rrect(barD - 1, barD + 1, k * 2, k * 2 + 2,
        k % 2 ? 0xd8b43c : 0x33352f, 0.95);
    }

    // Apron resurfacing patches: the real hardstand is a mix of concrete slabs.
    for (const [x, y, w, h, tone] of [
      [112, -1092, 26, 16, 0x646a63], [196, -1062, 30, 14, 0x6b6f69],
      [234, -1110, 20, 12, 0x606760],
    ]) {
      g.fillStyle(tone, 0.5);
      g.fillRect(x * S, y * S, w * S, h * S);
    }

    for (const p of AIRFIELD_PROPS) {
      if (p.type === 'helipad') {
        const x = p.x * S, y = p.y * S, r = p.r * S;
        g.fillStyle(0x4a4d47, 1); g.fillCircle(x, y, r);
        g.lineStyle(0.9 * S, 0xe8e0cf, 0.9); g.strokeCircle(x, y, r - 1.2 * S);
        const a = 2.2 * S, t = 0.55 * S;
        g.fillStyle(0xf2efe2, 0.95);
        g.fillRect(x - a, y - a, t, a * 2);
        g.fillRect(x + a - t, y - a, t, a * 2);
        g.fillRect(x - a, y - t / 2, a * 2, t);
      } else if (p.type === 'locker') {
        const x = p.x * S, y = p.y * S;
        g.fillStyle(0x1c1a14, 0.35); g.fillRect(x + 0.8 * S, y + 0.8 * S, p.w * S, p.h * S);
        g.fillStyle(0xe8e0cf, 1); g.fillRect(x, y, p.w * S, p.h * S);
        g.fillStyle(0xc0392b, 1); g.fillRect(x, y, p.w * S, p.h * S / 3);
        g.lineStyle(0.3 * S, 0x5b5a54, 0.8); g.strokeRect(x, y, p.w * S, p.h * S);
      } else if (p.type === 'windsock') {
        const x = p.x * S, y = p.y * S;
        g.fillStyle(0x2b2a24, 0.5); g.fillCircle(x + 0.6 * S, y + 0.6 * S, 2 * S);
        g.fillStyle(0xd8d2bd, 1); g.fillCircle(x, y, 1.4 * S);
        g.lineStyle(0.5 * S, 0xd8d2bd, 0.9);
        g.lineBetween(x, y, x + 7 * S, y);
        g.fillStyle(0xc46a3a, 0.9);
        g.fillPoints([
          { x: x + 7 * S, y: y }, { x: x + 10 * S, y: y - 1.6 * S },
          { x: x + 10 * S, y: y + 1.6 * S },
        ], true);
      } else if (p.type === 'bowser') {
        const x = p.x * S, y = p.y * S;
        g.fillStyle(0x1c1a14, 0.4); g.fillRect((p.x + 0.8) * S, (p.y + 0.8) * S, p.w * S, p.h * S);
        g.fillStyle(0x3c5140, 1); g.fillRect(x, y, p.w * S, p.h * S);
        g.fillStyle(0x9aa39a, 1); g.fillRect(x + 0.6 * S, y + 1.2 * S, (p.w - 1.2) * S, (p.h - 3) * S);
        g.fillStyle(0x242620, 1);
        g.fillRect(x - 0.5 * S, y + 1 * S, 0.9 * S, 2 * S);
        g.fillRect(x + p.w * S - 0.4 * S, y + 1 * S, 0.9 * S, 2 * S);
      } else if (p.type === 'small-shed') {
        const x = p.x * S, y = p.y * S;
        g.fillStyle(0x1c1a14, 0.35); g.fillRect((p.x + 0.9) * S, (p.y + 0.9) * S, p.w * S, p.h * S);
        g.fillStyle(0xb2a99a, 1); g.fillRect(x, y, p.w * S, p.h * S);
        g.fillStyle(p.roof ?? 0x6d5a86, 1); g.fillRect(x, y, p.w * S, p.h * S * 0.62);
        g.lineStyle(0.3 * S, 0x39362f, 0.7); g.strokeRect(x, y, p.w * S, p.h * S);
      } else if (p.type === 'fence') {
        const x0 = (p.x - p.w / 2) * S, y0 = (p.y - p.h / 2) * S;
        const x1 = (p.x + p.w / 2) * S, y1 = (p.y + p.h / 2) * S;
        g.lineStyle(0.35 * S, 0x8b8d82, 0.85);
        for (let x = x0; x < x1; x += 6 * S) {
          g.lineBetween(x, y0, x, y1);
        }
        g.lineBetween(x0, y0, x1, y0);
        g.lineBetween(x0, y1, x1, y1);
        // A small play frame inside the fenced plot.
        g.lineStyle(0.8 * S, 0x6e5844, 0.9);
        g.lineBetween(p.x * S, y0 + 4 * S, p.x * S, y1 - 4 * S);
        g.lineBetween(x0 + 4 * S, p.y * S, x1 - 4 * S, p.y * S);
        g.fillStyle(0xc96a4a, 0.8); g.fillCircle(p.x * S, p.y * S, 3.2 * S);
      }
    }
    // Marked pushback stands: a dashed circle with a nose-direction tick.
    g.lineStyle(0.45 * S, 0xf0ede2, 0.7);
    for (const stand of TOW_STANDS) {
      const x = stand.x * S, y = stand.y * S, r = 7 * S;
      for (let i = 0; i < 16; i += 2) {
        const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2;
        g.beginPath();
        g.arc(x, y, r, a0, a1, false);
        g.strokePath();
      }
      g.lineBetween(x, y, x + Math.cos(stand.heading) * r, y + Math.sin(stand.heading) * r);
    }
  }

  // Static port furniture. Water sits below the road layer; bays, stockpiles
  // and the carrier's hull sit just above it. The drivable deck and gangway
  // are drawn by drawDecks() with the elevation system's height lift.
  drawPortDetail() {
    const S = PPM;
    // A jointed concrete yard replaces the meadow under the whole district.
    // It sits above the world ground but below water, roads and all furniture.
    const floor = this.add.graphics().setDepth(0.05);
    floor.fillStyle(0x6f7069, 1);
    floor.fillRect(PORT_ZONE.minX * S, PORT_ZONE.minY * S,
      (PORT_ZONE.maxX - PORT_ZONE.minX) * S, (PORT_ZONE.maxY - PORT_ZONE.minY) * S);
    floor.lineStyle(0.35 * S, 0x5c605b, 0.55);
    for (let x = PORT_ZONE.minX + 40; x < PORT_ZONE.maxX; x += 40) {
      floor.lineBetween(x * S, PORT_ZONE.minY * S, x * S, PORT_ZONE.maxY * S);
    }
    for (let y = PORT_ZONE.minY + 40; y < PORT_ZONE.maxY; y += 40) {
      floor.lineBetween(PORT_ZONE.minX * S, y * S, PORT_ZONE.maxX * S, y * S);
    }
    floor.lineStyle(0.8 * S, 0x9a9d94, 0.85);
    floor.strokeRect(PORT_ZONE.minX * S, PORT_ZONE.minY * S,
      (PORT_ZONE.maxX - PORT_ZONE.minX) * S, (PORT_ZONE.maxY - PORT_ZONE.minY) * S);
    const water = this.add.graphics().setDepth(0.1);
    water.fillStyle(0x173443, 1);
    water.fillRect(PORT_WATER.minX * S, PORT_WATER.minY * S,
      (PORT_WATER.maxX - PORT_WATER.minX) * S, (PORT_WATER.maxY - PORT_WATER.minY) * S);
    water.lineStyle(0.45 * S, 0x3c6d80, 0.3);
    for (let y = PORT_WATER.minY + 20; y < PORT_WATER.maxY; y += 26) {
      for (let x = PORT_WATER.minX + 12; x < PORT_WATER.maxX - 20; x += 38) {
        water.lineBetween(x * S, y * S, (x + 20) * S, y * S);
      }
    }
    water.lineStyle(0.7 * S, 0xbfbdb3, 0.9);
    water.lineBetween(PORT_WATER.minX * S, PORT_WATER.minY * S,
      PORT_WATER.minX * S, PORT_WATER.maxY * S);

    const g = this.add.graphics().setDepth(0.9);
    // Parking bays and their labels are ground markings, not colliders.
    for (const lot of PARKING.lots) {
      g.fillStyle(0x514f49, 0.9);
      g.fillRect(lot.x * S, lot.y * S, lot.w * S, lot.h * S);
      g.lineStyle(0.3 * S, 0xc8c3b4, 0.8);
      g.strokeRect(lot.x * S, lot.y * S, lot.w * S, lot.h * S);
      g.fillStyle(0x68665f, 0.95);
      for (const by of lot.rows) {
        for (let x = lot.x + 6; x + lot.bayW <= lot.x + lot.w - 4; x += lot.bayW + 2) {
          g.fillRect(x * S, by * S, lot.bayW * S, lot.bayH * S);
          g.lineStyle(0.2 * S, 0xc8c3b4, 0.85);
          g.strokeRect(x * S, by * S, lot.bayW * S, lot.bayH * S);
        }
      }
      g.fillStyle(0xd8e2e6, 0.85);
      this.add.text(lot.x * S, (lot.y + lot.h - 8) * S, lot.label, {
        fontFamily: MONO, fontSize: Math.round(2.6 * S) + 'px', color: '#d8e2e6',
      }).setDepth(1.2).setAlpha(0.85);
    }
    // Coal & ore stockpiles are top-down circles, as in the asset concept.
    for (const pile of BULK.piles) {
      const r = Math.min(pile.w, pile.h) / 2;
      g.fillStyle(pile.color, 0.95);
      g.fillCircle((pile.x + pile.w / 2) * S, (pile.y + pile.h / 2) * S, r * S);
      g.lineStyle(0.25 * S, 0x141a1b, 0.8);
      g.strokeCircle((pile.x + pile.w / 2) * S, (pile.y + pile.h / 2) * S, r * S);
    }
    // Elevated conveyor gallery with support legs, hopper, weighbridge, loader.
    g.lineStyle(1.6 * S, 0x262b2e, 0.9);
    for (let i = 0; i < BULK.conveyor.length - 1; i++) {
      const [x1, y1] = BULK.conveyor[i], [x2, y2] = BULK.conveyor[i + 1];
      g.lineBetween(x1 * S, y1 * S, x2 * S, y2 * S);
    }
    g.lineStyle(0.45 * S, 0x9a8a63, 0.9);
    for (let i = 0; i < BULK.conveyor.length - 1; i++) {
      const [x1, y1] = BULK.conveyor[i], [x2, y2] = BULK.conveyor[i + 1];
      g.lineBetween(x1 * S, y1 * S, x2 * S, y2 * S);
    }
    g.fillStyle(0x9a8a63, 0.8);
    for (const [x, y] of [[1890, 405], [1970, 405], [2050, 405], [2110, 405],
      [2175, 250], [2175, 50], [2175, -150], [2175, -330]]) {
      g.fillCircle(x * S, y * S, 0.8 * S);
    }
    const hp = BULK.hopper;
    g.fillStyle(0x7c7160, 0.95);
    g.fillRect(hp.x * S, hp.y * S, hp.w * S, hp.h * S);
    g.lineStyle(0.3 * S, 0xd8cda2, 0.9);
    g.strokeRect(hp.x * S, hp.y * S, hp.w * S, hp.h * S);
    const wb = BULK.weighbridge;
    g.fillStyle(0x5c605b, 0.95);
    g.fillRect(wb.x * S, wb.y * S, wb.w * S, wb.h * S);
    g.lineStyle(0.25 * S, 0xe0c27a, 0.9);
    g.strokeRect(wb.x * S, wb.y * S, wb.w * S, wb.h * S);
    const ld = BULK.loader;
    g.fillStyle(0xc9a23f, 0.95);
    g.fillRect((ld.x - 12) * S, (ld.y - 8) * S, 24 * S, 16 * S);
    g.lineStyle(0.25 * S, 0x5d5148, 0.9);
    g.strokeRect((ld.x - 12) * S, (ld.y - 8) * S, 24 * S, 16 * S);

    // Yellow chevrons on the quay lead the eye into the gangway mouth.
    g.lineStyle(0.45 * S, 0xe0c27a, 0.85);
    for (let x = 2080; x < 2136; x += 14) {
      g.lineBetween(x * S, -306 * S, (x + 6) * S, -300 * S);
      g.lineBetween((x + 6) * S, -300 * S, x * S, -294 * S);
    }
    // The moored carrier: the same hull outline the drivable deck is built
    // from, painted at water level underneath the lifted cargo deck.
    const hull = HULL.pts.map(([x, y]) => ({ x: x * S, y: y * S }));
    g.fillStyle(0x8a5a4a, 1);
    g.fillPoints(hull, true);
    g.lineStyle(0.35 * S, 0x111820, 0.9);
    g.strokePoints(hull, true);

    // Portal cranes with booms reaching over the water and long ground shadows.
    const c = this.add.graphics().setDepth(1.1);
    for (const crane of CRANES) {
      const x = crane.x * S, y = crane.y * S;
      c.lineStyle(2.2 * S, 0x0a1620, 0.28);
      c.lineBetween((crane.x + 12) * S, (crane.y + 10) * S,
        (crane.x + 46) * S, (crane.y + 40) * S);
      c.fillStyle(crane.color, 1);
      c.fillRect(x - 13 * S, y - 12 * S, 26 * S, 24 * S);
      c.lineStyle(0.4 * S, 0x5d5d57, 0.9);
      c.strokeRect(x - 13 * S, y - 12 * S, 26 * S, 24 * S);
      c.lineStyle(1.1 * S, crane.color, 1);
      c.lineBetween(x, y, (crane.x + 32) * S, y);
      c.fillStyle(0xd0b45e, 1);
      c.fillRect((crane.x + 22) * S, y - 6 * S, 10 * S, 12 * S);
    }
  }

  // ---------- water ----------

  // A separate low layer for moving surface detail. The static lake and basin
  // fills are baked in drawWorld()/drawPortDetail(); this layer adds the motion
  // that makes them read as water: shore swells, wind glints, rain rings, a
  // vehicle wake and spray. It sits below the road layer, so a causeway or quay
  // still paints over the water, and below the car, so a wake never hides it.
  buildWaterLayer() {
    this.waterG = this.add.graphics().setDepth(0.18);
    this.waterFxG = this.add.graphics().setDepth(4.8);
  }

  viewBounds(pad = 8) {
    // The camera scroll is in screen pixels; the water queries and the effect
    // pools are in world metres. Convert once here so every culling test below
    // speaks the same units.
    const cam = this.cameras.main;
    const halfW = cam.width / (2 * cam.zoom * PPM) + pad;
    const halfH = cam.height / (2 * cam.zoom * PPM) + pad;
    const cx = (cam.scrollX + cam.width / 2) / PPM;
    const cy = (cam.scrollY + cam.height / 2) / PPM;
    return { minX: cx - halfW, minY: cy - halfH, maxX: cx + halfW, maxY: cy + halfH };
  }

  // Advance and draw the whole water layer for one frame. `actor` is the player
  // car or the walker; it is optional so the surface still animates when no one
  // is moving (and so a future menu can call this with null).
  updateWater(dt, time, actor = null) {
    const g = this.waterG;
    if (!g) return;
    g.clear();
    this.waterFxG.clear();
    const view = this.viewBounds();
    const lakeVisible = view.maxX > LAKE.cx - LAKE.rx && view.minX < LAKE.cx + LAKE.rx
      && view.maxY > LAKE.cy - LAKE.ry && view.minY < LAKE.cy + LAKE.ry;
    const harbourVisible = view.maxX > PORT_WATER.minX && view.minX < PORT_WATER.maxX
      && view.maxY > PORT_WATER.minY && view.minY < PORT_WATER.maxY;
    const t = time * 0.001;
    if (lakeVisible) this.drawLakeWater(g, t);
    if (harbourVisible) this.drawHarbourWater(g, t);
    if (actor) this.emitWaterFx(dt, actor);
    this.stepRainRings(dt, view, lakeVisible, harbourVisible);
    this.stepWakes(dt, view);
    this.stepSpray(dt, view);
  }

  drawLakeWater(g, t) {
    const S = PPM, lx = LAKE.cx * S, ly = LAKE.cy * S;
    // Slow swells roll out from the middle and fade at the shore.
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.07 + k / 3) % 1;
      const scale = 0.22 + ph * 0.72;
      g.lineStyle(1.2, 0xadd0d6, 0.16 * (1 - ph));
      g.strokeEllipse(lx, ly, LAKE.rx * 2 * scale * S, LAKE.ry * 2 * scale * S);
    }
    // Wind glints, hashed so they stay put instead of boiling frame to frame.
    for (let i = 0; i < 26; i++) {
      const a = hash01(i, 11) * Math.PI * 2;
      const r = Math.sqrt(hash01(i, 12)) * 0.84;
      const x = (LAKE.cx + Math.cos(a) * LAKE.rx * r) * S;
      const y = (LAKE.cy + Math.sin(a) * LAKE.ry * r) * S;
      const ph = t * (0.35 + hash01(i, 13) * 0.35) + hash01(i, 14) * Math.PI * 2;
      const alpha = Math.max(0, Math.sin(ph)) * (0.13 + hash01(i, 15) * 0.2);
      if (alpha < 0.03) continue;
      const len = (1.0 + hash01(i, 16) * 2.2) * S;
      const drift = Math.sin(t * 0.25 + hash01(i, 17) * Math.PI * 2) * 1.4 * S;
      g.lineStyle(0.9, 0xd8edf2, alpha);
      g.lineBetween(x - len / 2 + drift, y, x + len / 2 + drift, y);
    }
    // A wet shoreline: one clean ring and a broken one just inside it.
    g.lineStyle(0.9, 0xd7e7e4, 0.24);
    g.strokeEllipse(lx, ly, LAKE.rx * 2 * S, LAKE.ry * 2 * S);
    g.lineStyle(0.7, 0xd7e7e4, 0.14);
    g.strokeEllipse(lx, ly, (LAKE.rx * 2 - 3) * S, (LAKE.ry * 2 - 3) * S);
  }

  drawHarbourWater(g, t) {
    const S = PPM;
    const x0 = PORT_WATER.minX, x1 = PORT_WATER.maxX;
    const y0 = PORT_WATER.minY, y1 = PORT_WATER.maxY;
    // Long, slow swell bands across the basin.
    for (let i = 0; i < 7; i++) {
      const y = y0 + 70 + i * 140 + Math.sin(t * 0.18 + i) * 9;
      if (y < y0 || y > y1) continue;
      const off = Math.sin(t * 0.22 + i * 1.7) * 20;
      g.lineStyle(1.0, 0x5e93a3, 0.13);
      g.lineBetween((x0 + 8 + off) * S, y * S, (x1 - 8 + off) * S, y * S);
    }
    // Short sun glints on the same lattice as the baked dashes, but only part
    // of them light at once and each drifts a metre or two.
    for (let y = y0 + 20; y < y1; y += 26) {
      for (let x = x0 + 12; x < x1 - 20; x += 38) {
        const h = hash01(x, y);
        if (h > 0.42) continue;
        const ph = t * (0.35 + h) + h * Math.PI * 2;
        const alpha = Math.max(0, Math.sin(ph)) * (0.14 + h * 0.24);
        if (alpha < 0.04) continue;
        const len = (8 + h * 16) * S;
        const drift = Math.sin(t * 0.3 + h * Math.PI * 2) * 2.4 * S;
        g.lineStyle(0.9, 0x9ed3dd, alpha);
        g.lineBetween(x * S + drift, y * S, x * S + len + drift, y * S);
      }
    }
  }

  emitWaterFx(dt, actor) {
    const body = actor.body;
    const speed = Math.abs(actor.speed ?? 0);
    const depth = body ? waterDepth(actor.x, actor.y) : 0;
    if (body) {
      const interval = wakeInterval(speed);
      if (Number.isFinite(interval)) {
        this.wakeTimer += dt;
        while (this.wakeTimer >= interval) {
          this.wakeTimer -= interval;
          const cos = Math.cos(actor.heading), sin = Math.sin(actor.heading);
          const back = actor.back ?? 0.5;
          const side = (Math.random() - 0.5) * (actor.width ?? 1) * 0.6;
          this.wakes.push({
            x: actor.x - cos * back - sin * side,
            y: actor.y - sin * back + cos * side,
            age: 0,
            ttl: 0.85 + Math.random() * 0.5,
            r0: 0.25,
            r1: (1.3 + speed * 0.09) * (0.55 + depth * 0.7),
            width: 1.0 + depth,
            alpha: 0.28 + depth * 0.26,
          });
        }
        if (this.wakes.length > MAX_WAKES) this.wakes.splice(0, this.wakes.length - MAX_WAKES);
      } else {
        this.wakeTimer = 0;
      }
    } else {
      this.wakeTimer = 0;
    }

    const rate = body ? sprayRate(speed, depth) : 0;
    if (rate > 0) {
      this.sprayTimer += dt * rate;
      while (this.sprayTimer >= 1) {
        this.sprayTimer -= 1;
        this.spawnSpray(actor, depth);
      }
    } else {
      this.sprayTimer = 0;
    }

    // Entering the water throws one bigger ring and a burst of droplets. The
    // first frame of a run counts too, so spawning beside the lake reads.
    if (body && this._waterBody !== body) {
      const strength = Math.min(1, speed / 14);
      this.wakes.push({
        x: actor.x, y: actor.y, age: 0, ttl: 1.1,
        r0: 0.45, r1: 3.2 + strength * 3.4, width: 1.6,
        alpha: 0.34 + depth * 0.16,
      });
      const burst = 7 + Math.round(strength * 15);
      for (let i = 0; i < burst; i++) this.spawnSpray(actor, depth, true);
    }
    this._waterBody = body;
  }

  spawnSpray(actor, depth, burst = false) {
    if (this.spray.length >= MAX_SPRAY) return;
    const cos = Math.cos(actor.heading), sin = Math.sin(actor.heading);
    const halfW = (actor.width ?? 1) * 0.45;
    const side = Math.random() < 0.5 ? -1 : 1;
    const fore = burst ? 0 : (actor.length ?? 1) * 0.32;
    const jitter = (Math.random() - 0.5) * 0.5;
    const x = actor.x + cos * fore - sin * (side * halfW + jitter);
    const y = actor.y + sin * fore + cos * (side * halfW + jitter);
    let vx, vy;
    if (burst) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.8 + Math.random() * 4.2;
      vx = Math.cos(a) * sp;
      vy = Math.sin(a) * sp;
    } else {
      const outward = 1.1 + Math.random() * 2.1;
      const back = 0.8 + Math.random() * 2.2;
      vx = -sin * outward * side - cos * back;
      vy = cos * outward * side - sin * back;
    }
    this.spray.push({
      x, y, vx, vy,
      age: 0,
      life: 0.24 + Math.random() * 0.36,
      size: (0.045 + Math.random() * 0.095) * (0.75 + depth),
      color: Math.random() < 0.28 ? 0x9ed3dd : 0xe4f5fa,
    });
  }

  randomWaterPoint(body, view) {
    if (body === 'lake') {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * 0.9;
        const x = LAKE.cx + Math.cos(a) * LAKE.rx * r;
        const y = LAKE.cy + Math.sin(a) * LAKE.ry * r;
        if (x >= view.minX && x <= view.maxX && y >= view.minY && y <= view.maxY) {
          return { x, y };
        }
      }
      return null;
    }
    const minX = Math.max(PORT_WATER.minX, view.minX);
    const maxX = Math.min(PORT_WATER.maxX, view.maxX);
    const minY = Math.max(PORT_WATER.minY, view.minY);
    const maxY = Math.min(PORT_WATER.maxY, view.maxY);
    if (minX >= maxX || minY >= maxY) return null;
    const x = minX + Math.random() * (maxX - minX);
    const y = minY + Math.random() * (maxY - minY);
    // Rings under the moored hull are never visible; spend the slot elsewhere.
    if (x > SHIP.x - SHIP.beam / 2 - 1 && x < SHIP.x + SHIP.beam / 2 + 1
      && y > SHIP.y - SHIP.length / 2 && y < SHIP.y + SHIP.length / 2) return null;
    return { x, y };
  }

  stepRainRings(dt, view, lakeVisible, harbourVisible) {
    const g = this.waterG;
    const wet = this.weather && this.weather.mode !== 'clear' ? this.weather.intensity : 0;
    if (wet > 0.03 && (lakeVisible || harbourVisible)) {
      const hail = this.weather.mode === 'hail';
      const rate = (hail ? 22 : 15) * wet;
      this.rainTimer += dt * rate;
      let guard = 0;
      while (this.rainTimer >= 1 && guard++ < 8) {
        this.rainTimer -= 1;
        const ring = this.rainRings.find((r) => r.age >= r.ttl);
        if (!ring) break;
        const body = lakeVisible && (!harbourVisible || Math.random() < 0.34) ? 'lake' : 'harbour';
        const p = this.randomWaterPoint(body, view);
        if (!p) continue;
        ring.x = p.x; ring.y = p.y;
        ring.age = 0;
        ring.ttl = (hail ? 0.38 : 0.52) + Math.random() * 0.28;
        ring.max = (hail ? 0.8 : 1.0) + Math.random() * (hail ? 1.0 : 1.6);
      }
    } else {
      this.rainTimer = 0;
    }
    for (const ring of this.rainRings) {
      if (ring.age >= ring.ttl) continue;
      ring.age += dt;
      if (ring.age >= ring.ttl) continue;
      const f = ring.age / ring.ttl;
      g.lineStyle(0.8, 0xcfe8ee, (1 - f) * 0.45);
      g.strokeCircle(ring.x * PPM, ring.y * PPM, (0.2 + ring.max * f) * PPM);
    }
  }

  stepWakes(dt, view) {
    const g = this.waterG;
    for (let i = this.wakes.length - 1; i >= 0; i--) {
      const w = this.wakes[i];
      w.age += dt;
      if (w.age >= w.ttl) { this.wakes.splice(i, 1); continue; }
      if (w.x < view.minX || w.x > view.maxX || w.y < view.minY || w.y > view.maxY) continue;
      const f = w.age / w.ttl;
      g.lineStyle(w.width, 0xd8edf2, (1 - f) * w.alpha);
      g.strokeCircle(w.x * PPM, w.y * PPM, (w.r0 + (w.r1 - w.r0) * f) * PPM);
      if (f < 0.4) {
        g.fillStyle(0xd8edf2, (0.4 - f) * 0.5);
        g.fillCircle(w.x * PPM, w.y * PPM, Math.max(1, (0.3 - f * 0.5) * PPM));
      }
    }
  }

  stepSpray(dt, view) {
    const g = this.waterFxG;
    const drag = Math.exp(-4 * dt);
    for (let i = this.spray.length - 1; i >= 0; i--) {
      const p = this.spray[i];
      p.age += dt;
      if (p.age >= p.life) { this.spray.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag; p.vy *= drag;
      if (p.x < view.minX || p.x > view.maxX || p.y < view.minY || p.y > view.maxY) continue;
      const f = p.age / p.life;
      g.fillStyle(p.color, (1 - f) * 0.7);
      g.fillCircle(p.x * PPM, p.y * PPM, Math.max(0.6, p.size * PPM * (1 - f * 0.3)));
    }
  }

  // Parked aircraft use the supplied top-down line art. Nose points left in
  // the source PNG, so the same heading + PI convention as the cars applies.
  drawPlanes() {
    this.planeSprites = new Map();
    for (const plane of AIRFIELD_PLANES) {
      const img = this.add.image(plane.x * PPM, plane.y * PPM, plane.sprite)
        .setRotation(plane.heading + Math.PI)
        .setScale((plane.length * PPM) / plane.spriteWidthPx)
        .setDepth(3.2);
      this.planeSprites.set(plane.id, img);
    }
    // A third airframe parked on the grass beside the glider shed — scenery
    // only, so it stays out of the tow registry.
    const display = AIRFIELD_PROPS.find((p) => p.type === 'display-plane');
    if (display) {
      this.add.image(display.x * PPM, display.y * PPM, display.sprite)
        .setRotation(RUNWAY_HEADING + Math.PI)
        .setScale((8.3 * PPM) / 360)
        .setDepth(3.1);
    }
  }

  // Road surfaces are the only world-wide layer that changes with the camera.
  // Culling to the viewport keeps this at a few strokes per frame instead of
  // thousands. Two passes (all shoulders, then all surfaces) make angled
  // crossings join cleanly; round caps fill the joints of each polyline.
  drawRoads() {
    const cam = this.cameras.main;
    const S = PPM;
    const halfW = cam.width / (2 * cam.zoom) + 60;
    const halfH = cam.height / (2 * cam.zoom) + 60;
    const left = cam.scrollX + cam.width / 2 - halfW;
    const top = cam.scrollY + cam.height / 2 - halfH;
    const right = left + halfW * 2, bottom = top + halfH * 2;
    const vis = segmentsInBox(left / S - 10, top / S - 10, right / S + 10, bottom / S + 10).filter((s) =>
      Math.max(s.x1, s.x2) * S + s.width * S / 2 > left && Math.min(s.x1, s.x2) * S - s.width * S / 2 < right
      && Math.max(s.y1, s.y2) * S + s.width * S / 2 > top && Math.min(s.y1, s.y2) * S - s.width * S / 2 < bottom);
    const g = this.roadG;
    g.clear();
    const stroke = (s, extra, color) => {
      const w = (s.width + extra) * S;
      g.lineStyle(w, color, 1);
      g.lineBetween(s.x1 * S, s.y1 * S, s.x2 * S, s.y2 * S);
      g.fillStyle(color, 1);
      g.fillCircle(s.x1 * S, s.y1 * S, w / 2);
      g.fillCircle(s.x2 * S, s.y2 * S, w / 2);
    };
    // The compressed continent needs much thinner verges than the 1:1
    // countryside: wide shoulders on crossing city streets read as a mess.
    const shoulder = this.euMap ? 0.7 : 2.6;
    for (const s of vis) stroke(s, shoulder, (ROAD_COLORS[s.kind] || ROAD_COLORS.road).shoulder);
    for (const s of vis) stroke(s, 0, (ROAD_COLORS[s.kind] || ROAD_COLORS.road).surface);
    // The circle sits over the grid arms it replaces, so its edge is clean.
    for (const rb of ROUNDABOUTS) {
      const x = rb.cx * S, y = rb.cy * S;
      if (x + rb.r * S < left || x - rb.r * S > right || y + rb.r * S < top || y - rb.r * S > bottom) continue;
      g.lineStyle((rb.width + 2.6) * S, 0x776d54, 1);
      g.strokeCircle(x, y, rb.r * S);
      g.lineStyle(rb.width * S, 0x9f9370, 1);
      g.strokeCircle(x, y, rb.r * S);
    }
  }

  // Per-chunk road grain, baked in so only visible chunks carry the cost.
  // Markings and grain stop at every crossing — grid or angled — and the
  // crossing itself is textured once in drawJunctionDetail(), so no two roads
  // ever paint over each other.
  drawRoadDetail(g, x0, y0, x1, y1) {
    const view = { minX: x0, minY: y0, maxX: x1, maxY: y1 };
    for (const s of segmentsInBox(x0 - 12, y0 - 12, x1 + 12, y1 + 12)) {
      if (s.x1 < x0 - s.width && s.x2 < x0 - s.width || s.x1 > x1 + s.width && s.x2 > x1 + s.width
        || s.y1 < y0 - s.width && s.y2 < y0 - s.width || s.y1 > y1 + s.width && s.y2 > y1 + s.width) continue;
      const c = this.clipSegment(s.x1, s.y1, s.x2, s.y2, view);
      if (!c) continue;
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      const t0World = ((c[0] - s.x1) * dx + (c[1] - s.y1) * dy) / (s.len || 1);
      this.drawSegmentDetail(g, s, c[0], c[1], c[2], c[3], t0World);
    }

    const detailTracks = [this.world.track];
    if (this.track.id !== this.world.track.id && this.track.drawRing) detailTracks.push(this.track);
    for (const track of detailTracks) {
      const pts = track.pts;
      const n = pts.length, width = track.width, pad = width / 2 + 2;
      for (let i = 0; i < n; i++) {
        const a = pts[i], c = pts[(i + 1) % n];
        if (Math.min(a[0], c[0]) - pad > x1 || Math.max(a[0], c[0]) + pad < x0
          || Math.min(a[1], c[1]) - pad > y1 || Math.max(a[1], c[1]) + pad < y0) continue;
        const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len, edge = width / 2 - 0.5;
        g.lineStyle(2 * PPM, 0x333330, 0.18); // darker driving line
        g.lineBetween(a[0] * PPM, a[1] * PPM, c[0] * PPM, c[1] * PPM);
        g.lineStyle(0.45 * PPM, 0xd6d3c6, 0.6); // white edge lines
        for (const side of [-1, 1]) g.lineBetween(
          (a[0] + nx * edge * side) * PPM, (a[1] + ny * edge * side) * PPM,
          (c[0] + nx * edge * side) * PPM, (c[1] + ny * edge * side) * PPM);
        const blocks = Math.max(1, Math.round(len / 1.6)), ko = edge + 0.8;
        for (let k = 0; k < blocks; k++) {
          const t0 = k / blocks, t1 = (k + 1) / blocks;
          g.lineStyle(0.9 * PPM, (i * 3 + k) % 2 ? 0xb34b3f : 0xd9d6c8, 0.85);
          for (const side of [-1, 1]) g.lineBetween(
            (a[0] + dx * t0 + nx * ko * side) * PPM, (a[1] + dy * t0 + ny * ko * side) * PPM,
            (a[0] + dx * t1 + nx * ko * side) * PPM, (a[1] + dy * t1 + ny * ko * side) * PPM);
        }
        for (let k = 0; k < 2; k++) { // asphalt flecks, keyed to the segment index
          const key = i * 17 + k * 7;
          const t = hash01(key, 1), off = (hash01(key, 2) - 0.5) * (width - 1.4);
          g.fillStyle(hash01(key, 3) < 0.5 ? 0x323230 : 0x636360, 0.28);
          g.fillRect((a[0] + dx * t + nx * off) * PPM, (a[1] + dy * t + ny * off) * PPM, 2, 2);
        }
      }
    }
  }

  // Clear stretches of a road segment: everything inside a junction's reach
  // is cut out, so ruts, dashes and speckles die before the crossing.
  clearRuns(ax, ay, ux, uy, len, width) {
    const cuts = [];
    const cutFor = (cx, cy, radius) => {
      const t = (cx - ax) * ux + (cy - ay) * uy;
      const perp = Math.abs((cx - ax) * -uy + (cy - ay) * ux);
      const reach = radius + 0.5;
      if (t < -reach || t > len + reach || perp > reach) return;
      const half = Math.sqrt(Math.max(0, reach * reach - perp * perp)) + 0.4;
      cuts.push([Math.max(0, t - half), Math.min(len, t + half)]);
    };
    for (const j of JUNCTIONS) cutFor(j.x, j.y, j.radius + width / 2);
    for (const rb of ROUNDABOUTS) cutFor(rb.cx, rb.cy, rb.r + rb.width / 2 + width / 2);
    cuts.sort((p, q) => p[0] - q[0]);
    const runs = [];
    let start = 0;
    for (const [c0, c1] of cuts) {
      if (c1 <= start) continue;
      if (c0 >= len) break;
      if (c0 > start) runs.push([start, c0]);
      start = Math.max(start, c1);
    }
    if (start < len) runs.push([start, len]);
    return runs;
  }

  // Draw one clipped segment. Style is keyed to the road kind: a highway gets
  // an asphalt centerline, a dirt track gets deep ruts and no markings, and a
  // shortcut/ramp reads like a minor road.
  drawSegmentDetail(g, s, ax, ay, bx, by, t0World) {
    const S = PPM;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (len < 0.2) return;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const pt = (t, d) => [(ax + ux * t + nx * d) * S, (ay + uy * t + ny * d) * S];
    const line = (d, w, color, alpha, a, b) => {
      const [x1, y1] = pt(a, d), [x2, y2] = pt(b, d);
      g.lineStyle(w * S, color, alpha);
      g.lineBetween(x1, y1, x2, y2);
    };

    // Runway 05L/23R: threshold bars, centreline dashes, aiming-point blocks
    // and side stripes. Mark positions come from absolute distance along the
    // runway, then convert to the clipped segment's local t so chunk borders
    // never cut a marking in half or duplicate one.
    if (s.id === 'runway') {
      const L = RUNWAY_LENGTH;
      const loc = (d) => d - t0World;
      const rect = (d0, d1, off0, off1, color, alpha) => {
        g.fillStyle(color, alpha);
        g.fillPoints([pt(loc(d0), off0), pt(loc(d1), off0),
          pt(loc(d1), off1), pt(loc(d0), off1)], true);
      };
      const dash = (d0, d1, off, w, color, alpha) => {
        if (d1 <= t0World || d0 >= t0World + len) return;
        const a = Math.max(loc(d0), 0), b = Math.min(loc(d1), len);
        if (b > a) line(off, w, color, alpha, a, b);
      };
      const white = 0xf2efe2;
      for (const base of [8, L - 22]) {
        for (let i = -2; i <= 2; i++) rect(base, base + 14, i * 5 - 1.1, i * 5 + 1.1, white, 0.9);
      }
      for (let d = 60; d < L - 60; d += 30) dash(d, Math.min(d + 15, L - 60), 0, 0.7, white, 0.85);
      for (const base of [95, L - 125]) {
        rect(base, base + 22, -7, -2, white, 0.9);
        rect(base, base + 22, 2, 7, white, 0.9);
      }
      dash(0, L, -s.width / 2 + 0.8, 0.6, white, 0.65);
      dash(0, L, s.width / 2 - 0.8, 0.6, white, 0.65);
      // World-keyed flecks: the same spot gets the same grain in every chunk.
      const step = 8;
      const seed = (Math.round(s.x1 * 10) ^ (Math.round(s.y1 * 10) * 131)) | 0;
      for (let d = Math.ceil(t0World / step) * step; d < t0World + len; d += step) {
        const key = Math.round(d * 10);
        const off = (hash01(key, seed) - 0.5) * (s.width - 1);
        const [px, py] = pt(loc(d) + hash01(key, seed + 1) * step * 0.8, off);
        g.fillStyle(hash01(key, seed + 2) < 0.5 ? 0x2f302e : 0x82857c, 0.3);
        g.fillRect(px, py, 2, 2);
      }
      return;
    }

    const seed = (Math.round(s.x1 * 10) ^ (Math.round(s.y1 * 10) * 131) ^ (s.kind.length * 17)) | 0;
    const highway = s.kind === 'highway' || s.kind === 'motorway', dirt = s.kind === 'dirt';
    const marked = s.kind === 'grid' ? s.width >= ROAD_WIDTH : (s.kind === 'shortcut' || s.kind === 'ramp');
    const edge = s.width / 2 - 0.45;
    const edgeColor = highway ? 0xcfc9ac : dirt ? 0x6d5535 : 0xc7bb95;
    for (const [a, b] of this.clearRuns(ax, ay, ux, uy, len, s.width)) {
      line(-edge, 0.5, edgeColor, dirt ? 0.3 : 0.45, a, b);
      line(edge, 0.5, edgeColor, dirt ? 0.3 : 0.45, a, b);
      if (highway) {
        const lane = s.width * 0.42;
        line(-lane, 0.55, 0x333231, 0.16, a, b);
        line(lane, 0.55, 0x333231, 0.16, a, b);
      } else if (dirt) {
        line(-1.9, 1.1, 0x5e472d, 0.42, a, b);
        line(1.9, 1.1, 0x5e472d, 0.42, a, b);
      } else if (marked) {
        line(-1.9, 0.7, 0x847a5b, 0.35, a, b);
        line(1.9, 0.7, 0x847a5b, 0.35, a, b);
        line(0, 1.6, 0xaea47f, 0.2, a, b);
      }
      if (highway || marked) {
        const period = highway ? 18 : 9, dash = highway ? 9 : 3;
        g.lineStyle((highway ? 0.5 : 0.35) * S, highway ? 0xded4a4 : 0xd8cb9a, highway ? 0.6 : 0.5);
        const first = Math.ceil((t0World + a) / period) * period;
        for (let d = first; d < t0World + b; d += period) {
          const lo = Math.max(a, d - t0World), hi = Math.min(b, d + dash - t0World);
          if (hi <= lo) continue;
          const [x1, y1] = pt(lo, 0), [x2, y2] = pt(hi, 0);
          g.lineBetween(x1, y1, x2, y2);
        }
      }
      // Sample on a fixed world grid: the same spot gets the same grain no
      // matter which chunk draws it, so there is no visible texture seam.
      const step = 6;
      const firstSpeck = Math.ceil((t0World + a) / step) * step;
      for (let d = firstSpeck; d < t0World + b; d += step) {
        const key = Math.round(d * 10);
        const off = (hash01(key, seed) - 0.5) * (s.width - 1);
        const [px, py] = pt(d - t0World + hash01(key, seed + 1) * step * 0.8, off);
        if (dirt) g.fillStyle(hash01(key, seed + 2) < 0.5 ? 0x5f4a30 : 0xb49a6d, 0.35);
        else if (highway) g.fillStyle(hash01(key, seed + 2) < 0.5 ? 0x292927 : 0x7a7871, 0.3);
        else g.fillStyle(hash01(key, seed + 2) < 0.5 ? 0x7c7155 : 0xbeb289, 0.3);
        g.fillRect(px, py, 2, 2);
        if (!dirt && hash01(key, seed + 3) < 0.02) {
          g.fillStyle(highway ? 0x2d2c29 : 0x6f664b, 0.2);
          g.fillEllipse(px, py, 3.4 * S, 1.1 * S);
        }
      }
    }
  }

  // From above a pole reads as its crossarm and insulators, not as a shaft.
  // The arm runs across the line, and a few poles carry a transformer box.
  drawPole(g, p) {
    const S = PPM, x = p.x * S, y = p.y * S;
    const alongX = p.axis === 'v'; // wires run north-south, arm runs east-west
    g.fillStyle(0x1c2b16, 0.4);
    g.fillEllipse(x + 0.5 * S, y + 0.6 * S, 2.2 * S, 1.5 * S);

    g.fillStyle(0x554c3f, 1); // pole top
    g.fillCircle(x, y, 0.85 * S);
    g.fillStyle(0x3a3329, 1);
    g.fillCircle(x, y, 0.45 * S);

    const half = 1.15 * S;
    g.lineStyle(0.36 * S, 0x7a5836, 1); // wooden crossarm
    if (alongX) g.lineBetween(x - half, y, x + half, y);
    else g.lineBetween(x, y - half, x, y + half);

    for (const d of [-0.95, 0, 0.95]) { // ceramic insulators
      const ix = (x + (alongX ? d * S : 0));
      const iy = (y + (alongX ? 0 : d * S));
      g.fillStyle(0x8c5c3a, 1);
      g.fillCircle(ix, iy, 0.2 * S);
      g.fillStyle(0x2c2924, 1);
      g.fillCircle(ix, iy, 0.09 * S);
    }

    if (hash01(Math.round(p.x * 10), Math.round(p.y * 10)) < 0.18) {
      const bx = x + (alongX ? 0.2 * S : 1.2 * S);
      const by = y + (alongX ? 1.2 * S : 0.2 * S);
      g.fillStyle(0x1c2b16, 0.35);
      g.fillRect(bx - 0.6 * S + 2, by - 0.8 * S + 2, 1.4 * S, 1.8 * S);
      g.fillStyle(0x9aa0a0, 1); // weathered transformer cabinet
      g.fillRect(bx - 0.6 * S, by - 0.8 * S, 1.4 * S, 1.8 * S);
      g.lineStyle(1.2, 0x5a5f5f, 1);
      g.strokeRect(bx - 0.6 * S, by - 0.8 * S, 1.4 * S, 1.8 * S);
    }
  }

  // Top-down trees: the canopy hides the trunk, so all the shape comes from
  // the crown — a cast shadow, a shaded underside, sunlit foliage and either
  // a needle star (conifer) or a lumpy broadleaf outline.
  drawTree(g, t, opts = {}) {
    const S = opts.S ?? PPM, x = t.x * S, y = t.y * S, r = t.r * S;
    const tone = t.tone ?? 0x3d5730;
    const seed = opts.seed ?? ((Math.round(t.x * 10) ^ (Math.round(t.y * 10) * 131)) | 0);

    // Shadow falls outside the canopy, so it is the only part of the trunk area
    // you can actually see from above.
    g.fillStyle(0x14200f, 0.4);
    g.fillEllipse(x + r * 0.45, y + r * 0.55, r * 2.3, r * 1.8);

    if (opts.conifer ?? (hash01(seed, 1) < 0.28)) { // conifer: radial needle star
      const rot = hash01(seed, 2) * Math.PI;
      const points = [];
      for (let i = 0; i < 20; i++) {
        const a = rot + i * Math.PI / 10;
        const rr = (i % 2 ? 0.74 : 1) * r;
        points.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
      }
      g.fillStyle(shade(tone, 0.72), 1);
      g.fillPoints(points, true);
      g.fillStyle(tone, 1);
      g.fillCircle(x, y, r * 0.72);
      g.fillStyle(mixColor(tone, 0xa8bd7a, 0.3), 0.9);
      g.fillCircle(x - r * 0.18, y - r * 0.2, r * 0.5);
    } else { // broadleaf: layered, irregular crown
      g.fillStyle(shade(tone, 0.7), 1);
      g.fillCircle(x + r * 0.2, y + r * 0.22, r * 0.98);
      g.fillStyle(tone, 1);
      g.fillCircle(x, y, r * 0.92);
      g.fillStyle(mixColor(tone, 0xc2d18c, 0.32), 0.9); // sunlit side
      g.fillCircle(x - r * 0.24, y - r * 0.26, r * 0.58);
      for (let k = 0; k < 5; k++) { // foliage clumps
        const a = hash01(seed, 3 + k) * Math.PI * 2;
        const d = hash01(seed, 9 + k) * r * 0.72;
        const cr = r * (0.18 + hash01(seed, 15 + k) * 0.16);
        g.fillStyle(k % 2 ? shade(tone, 0.78) : mixColor(tone, 0xb9cb86, 0.25), 0.75);
        g.fillCircle(x + Math.cos(a) * d - r * 0.1, y + Math.sin(a) * d - r * 0.1, cr);
      }
    }

    if (opts.fruit ?? !t.tone) { // orchard rows carry fruit (copses and wild trees don't)
      for (let k = 0; k < 4; k++) {
        const a = hash01(seed, 21 + k) * Math.PI * 2;
        const d = hash01(seed, 25 + k) * r * 0.68;
        g.fillStyle(k % 2 ? 0xb44737 : 0xd6c264, 0.95);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.11);
      }
    }
  }

  // Junctions have no lane markings, but they still need surface grain. Draw
  // it from the chunk that owns the crossing so each junction — square or
  // angled — is textured exactly once, over the gap left by the road detail.
  drawJunctionDetail(g, cx, cy) {
    for (const j of JUNCTIONS) {
      if (Math.floor(j.x / CHUNK) !== cx || Math.floor(j.y / CHUNK) !== cy) continue;
      if (ROUNDABOUTS.some((rb) => Math.hypot(j.x - rb.cx, j.y - rb.cy)
        < rb.r + rb.width / 2 + 2)) continue;
      const rnd = chunkRandom((Math.round(j.x * 10) * 73856093) ^ (Math.round(j.y * 10) * 19349663));
      for (let k = 0; k < 3; k++) { // soft dust patches
        g.fillStyle(k % 2 ? 0x817758 : 0xb0a480, 0.3);
        g.fillEllipse((j.x + (rnd() - 0.5) * j.radius * 1.5) * PPM,
          (j.y + (rnd() - 0.5) * j.radius * 1.5) * PPM,
          (1.5 + rnd() * 2.5) * PPM, (0.6 + rnd()) * PPM);
      }
      const count = Math.round(j.radius * j.radius * 0.55);
      for (let k = 0; k < count; k++) {
        g.fillStyle(rnd() < 0.5 ? 0x655c42 : 0xd6c9a0, 0.55);
        const size = 3 + (rnd() < 0.3 ? 1 : 0);
        g.fillRect((j.x + (rnd() - 0.5) * j.radius * 1.6) * PPM,
          (j.y + (rnd() - 0.5) * j.radius * 1.6) * PPM, size, size);
      }
    }
  }

  // The circle's island is drawn after the grain, so it hides the grid arms
  // that run underneath it; the ring gets its own broken centerline.
  drawRoundaboutDetail(g, cx, cy) {
    for (const rb of ROUNDABOUTS) {
      if (Math.floor(rb.cx / CHUNK) !== cx || Math.floor(rb.cy / CHUNK) !== cy) continue;
      const S = PPM;
      g.lineStyle(0.4 * S, 0xd8cb9a, 0.45);
      for (let i = 0; i < 24; i += 2) {
        g.beginPath();
        g.arc(rb.cx * S, rb.cy * S, rb.r * S, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2);
        g.strokePath();
      }
      g.fillStyle(0x3a522b, 1);
      g.fillCircle(rb.cx * S, rb.cy * S, rb.island * S);
      g.fillStyle(0x496838, 1);
      g.fillCircle((rb.cx - 1.5) * S, (rb.cy - 1.5) * S, rb.island * S * 0.72);
      g.lineStyle(0.5 * S, 0xbcb18d, 0.7); // raised curb
      g.strokeCircle(rb.cx * S, rb.cy * S, rb.island * S);
      const rnd = chunkRandom(0x51a7);
      for (let k = 0; k < 3; k++) {
        const a = rnd() * Math.PI * 2, d = rnd() * rb.island * 0.45;
        this.drawTree(g, {
          x: rb.cx + Math.cos(a) * d, y: rb.cy + Math.sin(a) * d,
          r: 0.9 + rnd() * 0.4, tone: 0x46633a,
        });
      }
      for (let k = 0; k < 5; k++) {
        const a = rnd() * Math.PI * 2, d = rnd() * rb.island * 0.7;
        g.fillStyle(k % 2 ? 0x3d5a2f : 0x557840, 1);
        g.fillCircle(rb.cx * S + Math.cos(a) * d, rb.cy * S + Math.sin(a) * d, (0.35 + rnd() * 0.3) * S);
      }
    }
  }

  // Resolve the car against solid scenery after each physics substep. Circle
  // penetration is cheap and stable; impacts are applied at the corner of an
  // oriented box, so glancing hits deflect and corner hits add spin.
  collide() {
    const car = this.car;
    const hits = collidersNear(this.world, car.x, car.y, this.bodyR + 1);
    // Parked planes are solid. The one on the rope is excluded so the car is
    // not fighting a collider at the very point it hooks up.
    if (this.tow) {
      for (const p of Object.values(this.tow.planes)) {
        if (p.id === this.tow.activeId) continue;
        if (Math.hypot(p.x - car.x, p.y - car.y) > TOW.radius + this.bodyR + 1) continue;
        hits.push({ type: 'circle', x: p.x, y: p.y, r: TOW.radius });
      }
    }
    let force = 0;
    for (const hit of hits) {
      let nx, ny, depth;
      if (hit.type === 'circle') {
        const dx = car.x - hit.x, dy = car.y - hit.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        depth = this.bodyR + hit.r - dist;
        if (depth <= 0) continue;
        nx = dx / dist; ny = dy / dist; // points away from the obstacle
      } else {
        const px = Math.max(hit.x, Math.min(car.x, hit.x + hit.w));
        const py = Math.max(hit.y, Math.min(car.y, hit.y + hit.h));
        const dx = car.x - px, dy = car.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.0001) {
          depth = this.bodyR - dist;
          if (depth <= 0) continue;
          nx = dx / dist; ny = dy / dist;
        } else { // center inside the box: leave through the nearest face
          const dl = car.x - hit.x, dr = hit.x + hit.w - car.x;
          const dt = car.y - hit.y, db = hit.y + hit.h - car.y;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) { nx = -1; ny = 0; }
          else if (m === dr) { nx = 1; ny = 0; }
          else if (m === dt) { nx = 0; ny = -1; }
          else { nx = 0; ny = 1; }
          depth = this.bodyR + m;
        }
      }

      car.x += nx * depth; car.y += ny * depth;
      const vn = car.vx * nx + car.vy * ny;
      if (vn >= 0) continue; // already separating

      const J = -(1 + RESTITUTION) * vn; // normal impulse per unit mass
      car.vx += J * nx; car.vy += J * ny;
      const vn2 = car.vx * nx + car.vy * ny;
      const tx = car.vx - vn2 * nx, ty = car.vy - vn2 * ny;
      car.vx = vn2 * nx + tx * 0.78; // scrub speed along the surface
      car.vy = vn2 * ny + ty * 0.78;

      // A blow on one side of the car twists it; a square-on hit has none.
      const side = -nx * Math.sin(car.heading) + ny * Math.cos(car.heading);
      const spin = side * Math.min(0.9, -vn / 10);
      car.yaw = Math.max(-3, Math.min(3, car.yaw + spin));
      force = Math.max(force, -vn);
    }
    if (force > 0.8 && this.time.now - (this.lastImpact || 0) > 450) {
      this.lastImpact = this.time.now;
      for (const sound of this.contactSounds) sound.bump(Math.min(2, force / 5));
      this.message(force > 7 ? 'IMPACT!' : 'BUMP');
      this.noteDeliveryImpact(force > 7 ? 2 : 0);
      this.cameras.main.shake(120, Math.min(0.006, force * 0.0004));
    }
  }

  // Raised hatch lids are passable, not walls: clipping one thuds, hops the
  // car briefly and rattles the roof load. The 9 m side lanes stay clean, so a
  // careful driver can keep the cargo intact. Fires once per cover entry.
  hatchBump(ground) {
    const hatch = ground.deckId === 'ship-deck'
      ? hatchAt(this.car.x, this.car.y, this.bodyR) : null;
    if (!hatch) { this.hatchContact = null; return; }
    if (this.hatchContact === hatch || this.time.now - (this.lastHatchBump || 0) < 450) return;
    this.hatchContact = hatch;
    this.lastHatchBump = this.time.now;
    if (this.car.speed < 2) return;
    this.car.vx *= 0.88; this.car.vy *= 0.88; this.car.speed *= 0.88;
    this.car.elev.z = ground.z + 0.16; // VerticalDynamics settles the small hop
    for (const sound of this.contactSounds) sound.bump(1.1);
    this.message('HATCH COVER');
    this.cameras.main.shake(90, 0.0035);
    this.noteDeliveryImpact(2);
  }

  treeTextureKey(t) {
    const tone = t.tone ?? 0x3d5730;
    const seed = (Math.round(t.x * 10) ^ (Math.round(t.y * 10) * 131)) | 0;
    const conifer = t.kind === 'conifer' ? 1 : t.kind === 'broad' ? 0
      : hash01(seed, 1) < 0.28 ? 1 : 0;
    const fruit = t.tone ? 0 : 1;
    return `tree:${tone}:${conifer}:${fruit}:${Math.abs(seed) % 4}`;
  }

  // A handful of shared tree sprites covers the whole map; exact per-tree
  // seed variation is replaced by four variants per tone/shape/fruit.
  buildTreeTextures() {
    const tones = [...new Set(this.world.grid.trees.map((t) => t.tone ?? 0x3d5730)), 0x46633a];
    for (const tone of tones) {
      for (const conifer of [0, 1]) {
        for (const fruit of [0, 1]) {
          for (let v = 0; v < 4; v++) {
            const key = `tree:${tone}:${conifer}:${fruit}:${v}`;
            if (this.textures.exists(key)) continue;
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            this.drawTree(g, { x: TREE_TEX / 2, y: TREE_TEX / 2, r: TREE_R, tone }, {
              S: 1, seed: 17 + v * 101, conifer: !!conifer, fruit: !!fruit,
            });
            g.generateTexture(key, TREE_TEX, TREE_TEX);
            g.destroy();
          }
        }
      }
    }
  }

  // Static detail is baked into per-chunk graphics, generated around the car
  // and discarded when far away. A 100 km world has ~100k chunks, so baking
  // the whole map at create() is no longer possible.
  ensureChunks() {
    if (!this.chunks) this.chunks = new Map();
    const S = PPM, cam = this.cameras.main;
    const halfW = cam.width / (2 * cam.zoom) + CHUNK * S * 1.5;
    const halfH = cam.height / (2 * cam.zoom) + CHUNK * S * 1.5;
    const centerX = cam.worldView ? cam.worldView.centerX : this.car.x * S;
    const centerY = cam.worldView ? cam.worldView.centerY : this.car.y * S;
    const cx0 = Math.floor((centerX - halfW) / (CHUNK * S));
    const cx1 = Math.floor((centerX + halfW) / (CHUNK * S));
    const cy0 = Math.floor((centerY - halfH) / (CHUNK * S));
    const cy1 = Math.floor((centerY + halfH) / (CHUNK * S));
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const key = cx + ',' + cy;
        if (!this.chunks.has(key)) this.buildChunk(cx, cy);
      }
    }
    // Keep a generous ring around the car so reversing does not re-bake, but
    // bound the cache so a long cross-continent drive does not grow forever.
    if (this.chunks.size > 160) {
      for (const [key, c] of this.chunks) {
        if (c.cx < cx0 - 2 || c.cx > cx1 + 2 || c.cy < cy0 - 2 || c.cy > cy1 + 2) {
          c.g.destroy();
          c.detail.destroy();
          for (const t of c.trees) t.destroy();
          this.chunks.delete(key);
        }
      }
    }
  }

  buildChunk(cx, cy) {
    const S = PPM;
    const key = cx + ',' + cy;
    const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = x0 + CHUNK, y1 = y0 + CHUNK;
        const near = (x, y, pad = 0) => x + pad > x0 && x - pad < x1 && y + pad > y0 && y - pad < y1;
        const nearSeg = (ax, ay, bx2, by2) =>
          Math.min(ax, bx2) < x1 && Math.max(ax, bx2) > x0
          && Math.min(ay, by2) < y1 && Math.max(ay, by2) > y0;

        const detail = this.add.graphics().setDepth(1);
        this.drawRoadDetail(detail, x0, y0, x1, y1);
        this.drawJunctionDetail(detail, cx, cy);
        this.drawRoundaboutDetail(detail, cx, cy);
        for (const f of this.world.grid.fields) {
          if (!near(f.x + f.w / 2, f.y + f.h / 2, Math.max(f.w, f.h) / 2)) continue;
          detail.lineStyle(1.4, f.crop, 0.32);
          if (f.rows === 'h') {
            const a = Math.max(f.x, x0), c = Math.min(f.x + f.w, x1);
            for (let y = f.y + f.gap; y < f.y + f.h; y += f.gap) {
              if (y < y0 || y > y1) continue;
              for (const [t0, t1] of clearLineRuns(a, y, 1, 0, c - a)) {
                detail.lineBetween((a + t0) * S, y * S, (a + t1) * S, y * S);
              }
            }
          } else {
            const a = Math.max(f.y, y0), c = Math.min(f.y + f.h, y1);
            for (let x = f.x + f.gap; x < f.x + f.w; x += f.gap) {
              if (x < x0 || x > x1) continue;
              for (const [t0, t1] of clearLineRuns(x, a, 0, 1, c - a)) {
                detail.lineBetween(x * S, (a + t0) * S, x * S, (a + t1) * S);
              }
            }
          }
        }
        detail.lineStyle(3.4, 0x2a4423, 0.95); // hedgerow base
        for (const h of this.world.grid.hedges) {
          if (nearSeg(h.x1, h.y1, h.x2, h.y2)) detail.lineBetween(h.x1 * S, h.y1 * S, h.x2 * S, h.y2 * S);
        }
        detail.lineStyle(1.2, 0x54743b, 0.75); // sunlit top
        for (const h of this.world.grid.hedges) {
          if (nearSeg(h.x1, h.y1, h.x2, h.y2)) detail.lineBetween(h.x1 * S, h.y1 * S, h.x2 * S, h.y2 * S);
        }
        const trees = [];
        for (const t of this.world.grid.trees) {
          const r = t.r ?? 1;
          if (!near(t.x, t.y, r)) continue;
          trees.push(this.add.image(t.x * S, t.y * S, this.treeTextureKey(t))
            .setDepth(1).setScale(r * S / TREE_R));
        }
        for (const h of this.world.grid.haybales) {
          if (!near(h.x, h.y, h.r)) continue;
          detail.fillStyle(0xc2a55e, 1);
          detail.fillRect((h.x - h.r) * S, (h.y - h.r * 0.7) * S, h.r * 2 * S, h.r * 1.4 * S);
          detail.lineStyle(1, 0x8a7440, 0.9);
          detail.lineBetween((h.x - h.r) * S, h.y * S, (h.x + h.r) * S, h.y * S);
        }
        detail.fillStyle(0x4a6b3a, 0.95);
        for (const r of this.world.grid.reeds) {
          if (near(r.x, r.y, r.r)) detail.fillCircle(r.x * S, r.y * S, r.r * S);
        }
        detail.lineStyle(1.1, 0x24241f, 0.75); // paired sagging conductors
        for (const w of this.world.grid.wires) {
          if (!nearSeg(w.x1, w.y1, w.x2, w.y2)) continue;
          const alongX = Math.abs(w.x2 - w.x1) >= Math.abs(w.y2 - w.y1);
          const ox = alongX ? 0 : 0.95, oy = alongX ? 0.95 : 0;
          for (const side of [-1, 1]) {
            const x1 = (w.x1 + ox * side) * S, y1 = (w.y1 + oy * side) * S;
            const x2 = (w.x2 + ox * side) * S, y2 = (w.y2 + oy * side) * S;
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + 1.2 * S;
            detail.lineBetween(x1, y1, mx, my);
            detail.lineBetween(mx, my, x2, y2);
          }
        }
        for (const p of this.world.grid.poles) {
          if (!near(p.x, p.y, 2)) continue;
          this.drawPole(detail, p);
        }

        const g = this.add.graphics().setDepth(3);
        for (const bdg of this.world.grid.buildings) {
          if (bdg.x > x1 || bdg.x + bdg.w < x0 || bdg.y > y1 || bdg.y + bdg.h < y0) continue;
          if (bdg.kind === 'quay-barrier') {
            // A thin safety rail: no roof inset, just a concrete post line.
            g.fillStyle(0x1c1a14, 0.35);
            g.fillRect((bdg.x + 0.6) * S, (bdg.y + 0.6) * S, bdg.w * S, bdg.h * S);
            g.fillStyle(bdg.color, 1);
            g.fillRect(bdg.x * S, bdg.y * S, bdg.w * S, bdg.h * S);
            g.lineStyle(0.2 * S, 0x4a4a44, 0.9);
            g.strokeRect(bdg.x * S, bdg.y * S, bdg.w * S, bdg.h * S);
            continue;
          }
          g.fillStyle(0x1c1a14, 0.35); // cast shadow
          g.fillRect((bdg.x + 0.9) * S, (bdg.y + 0.9) * S, bdg.w * S, bdg.h * S);
          g.fillStyle(bdg.color, 1); // walls
          g.fillRect(bdg.x * S, bdg.y * S, bdg.w * S, bdg.h * S);
          if (bdg.kind === 'container-stack') {
            // A stack block is a tarmac rectangle laid with colored boxes, not
            // a shed with a roof: keep the swatch color and add corrugation.
            g.lineStyle(0.18 * S, 0x0d1519, 0.35);
            for (let x = bdg.x + 3; x < bdg.x + bdg.w - 2; x += 6) {
              g.lineBetween(x * S, (bdg.y + 1.5) * S, x * S, (bdg.y + bdg.h - 1.5) * S);
            }
            g.lineStyle(0.22 * S, 0x0d1519, 0.5);
            g.lineBetween(bdg.x * S, (bdg.y + bdg.h / 2) * S,
              (bdg.x + bdg.w) * S, (bdg.y + bdg.h / 2) * S);
          } else {
            g.fillStyle(bdg.roof ?? 0x6b4a3a, 1); // roof inset inside the eaves
            g.fillRect((bdg.x + 1) * S, (bdg.y + 1) * S, (bdg.w - 2) * S, (bdg.h - 2) * S);
            if (bdg.barnId) this.drawBarnMarks(g, bdg);
          }
          // The five Muchowiec glider sheds carry their period checkered roofs.
          if (bdg.check) {
            const cols = 7, rows = 4;
            const cw = (bdg.w - 2) * S / cols, ch = (bdg.h - 2) * S / rows;
            const light = bdg.check === 'grey' || bdg.check === 'white' ? 0xf0ecdf : 0xe4d7bb;
            for (let i = 0; i < cols; i++) {
              for (let j = 0; j < rows; j++) {
                g.fillStyle((i + j) % 2 ? light : bdg.roof, 1);
                g.fillRect((bdg.x + 1) * S + i * cw, (bdg.y + 1) * S + j * ch, cw, ch);
              }
            }
          }
          if (bdg.chimney) {
            g.fillStyle(0x4a3f35, 1);
            g.fillRect((bdg.x + bdg.w - 3) * S, (bdg.y + 2) * S, 1.4 * S, 1.4 * S);
          }
        }
    this.chunks.set(key, { g, detail, trees, cx, cy });
  }

  setChunkVisible() {
    this.ensureChunks();
    this.updateLand();
    const cam = this.cameras.main;
    // scrollX/Y are world pixels at the center of the view; zoom shrinks the
    // visible window around that center. Using scrollX directly as the left
    // edge shifted the cull window away at the 3x idle zoom, hiding the chunk
    // the car sits in until the camera zoomed back out.
    const halfW = cam.width / (2 * cam.zoom), halfH = cam.height / (2 * cam.zoom);
    const left = cam.scrollX + cam.width / 2 - halfW;
    const top = cam.scrollY + cam.height / 2 - halfH;
    const right = left + halfW * 2, bottom = top + halfH * 2;
    for (const c of this.chunks.values()) {
      const visible = c.cx * CHUNK * PPM < right && (c.cx + 1) * CHUNK * PPM > left
        && c.cy * CHUNK * PPM < bottom && (c.cy + 1) * CHUNK * PPM > top;
      c.g.visible = visible;
      c.detail.visible = visible;
      for (const t of c.trees) t.visible = visible;
    }
  }

  // Ground queries use the car's collision footprint, not just its centre, so
  // a body touching a deck edge is already registered on that deck.
  carGround(z = this.car.elev.z) {
    return groundAt(this.car.x, this.car.y, z, this.bodyR ?? 1.15);
  }

  // Spawns and resets land on top of whatever surface is at the pose — a deck
  // if the car is placed on the bridge, otherwise the terrain.
  settleOnGround() {
    this.car.elev.reset(this.carGround(Infinity).z);
  }

  // Rubber stays on the surface it was laid down on: marks are bucketed by
  // deck/height so an elevated trail draws above its deck and a ground trail
  // stays behind a bridge passing overhead.
  skidBucket(z, deckId) {
    const key = (deckId || 'ground') + ':' + (Math.round(z * 2) / 2);
    if (!this.skidBuckets.has(key)) {
      const depth = deckId ? DECK_TIERS.get(deckId) + 0.005
        : z > 0.05 ? 5 + z * 0.02 + 0.005 : 2;
      this.skidBuckets.set(key, this.add.graphics().setDepth(depth));
    }
    return this.skidBuckets.get(key);
  }

  clearSkids() {
    this.skidG.clear();
    for (const g of this.skidBuckets.values()) g.clear();
  }

  // Soft concentric shading gives the hills a readable shape from above. It is
  // baked once above the grass background and below the road layer.
  drawElevationTerrain() {
    const g = this.add.graphics().setDepth(0.25);
    for (const h of HILLS) {
      for (let i = 5; i >= 1; i--) {
        const f = i / 5;
        g.fillStyle(0x354024, 0.022 * (6 - i));
        g.fillEllipse(h.cx * PPM, h.cy * PPM, 2 * h.rx * PPM * f, 2 * h.ry * PPM * f);
      }
    }
  }

  // Elevated decks are static; draw them once. The shadow/pillars sit on the
  // ground plane, the road surface is lifted by ELEV_LIFT, and round caps join
  // the polyline segments the same way the flat roads do.
  drawDecks() {
    const S = PPM;
    for (const { deck, g } of this.deckG) {
      g.clear();
      const lift = (p) => [p[0] * S, p[1] * S - p[2] * S * ELEV_LIFT];
      const stroke = (map, width, color, alpha = 1) => {
        g.lineStyle(width * S, color, alpha);
        g.fillStyle(color, alpha);
        for (let i = 0; i < deck.pts.length - 1; i++) {
          const a = map(deck.pts[i]), b = map(deck.pts[i + 1]);
          g.lineBetween(a[0], a[1], b[0], b[1]);
        }
        // Only interior joints get round caps. An endpoint cap would overhang
        // the deck and hide a car approaching from outside its footprint.
        for (let i = 1; i < deck.pts.length - 1; i++) {
          const q = map(deck.pts[i]);
          g.fillCircle(q[0], q[1], width * S / 2);
        }
      };
      // Tapered decks carry a width on each station (the 4th point value), so
      // the painted surface follows the same outline as the physics footprint.
      const fillTapered = (map, extra, color, alpha = 1) => {
        g.fillStyle(color, alpha);
        for (let i = 0; i < deck.pts.length - 1; i++) {
          const a = deck.pts[i], b = deck.pts[i + 1];
          const wa = (a[3] ?? deck.width) + extra;
          const wb = (b[3] ?? deck.width) + extra;
          const dx = b[0] - a[0], dy = b[1] - a[1];
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len * S, ny = dx / len * S;
          const [ax, ay] = map(a), [bx, by] = map(b);
          g.fillPoints([
            { x: ax + nx * wa / 2, y: ay + ny * wa / 2 },
            { x: bx + nx * wb / 2, y: by + ny * wb / 2 },
            { x: bx - nx * wb / 2, y: by - ny * wb / 2 },
            { x: ax - nx * wa / 2, y: ay - ny * wa / 2 },
          ], true);
          if (i > 0) g.fillCircle(ax, ay, wa * S / 2);
        }
      };
      // Soft shadow of the deck on the ground below it.
      if (deck.id === 'ship-deck') {
        fillTapered((p) => [p[0] * S, p[1] * S], 2, 0x1a1712, 0.18);
      } else {
        stroke((p) => [p[0] * S, p[1] * S], deck.width + 2, 0x1a1712, 0.18);
      }
      // Pillars: only where the deck is high enough to need them.
      g.lineStyle(3, 0x5a5148, 0.9);
      for (const p of deck.pts) {
        if (p[2] < 1) continue;
        const top = lift(p);
        g.lineBetween(p[0] * S, p[1] * S, top[0], top[1]);
      }
      if (deck.id === 'ship-deck') {
        // Pale cargo deck over the whole hull, with narrow hatches leaving
        // drivable lanes at the sides (see docs/port-assets.svg).
        fillTapered(lift, 1.4, 0x8a5a4a);
        fillTapered(lift, 0, 0xd3d0c3);
        const at = (x, y) => [x * S, y * S - SHIP_DECK.z * S * ELEV_LIFT];
        g.fillStyle(0x3b4144, 1);
        for (const h of HATCHES) {
          const [hx, hyPx] = at(h.x, h.y);
          g.fillRect(hx, hyPx, h.w * S, h.h * S);
        }
        const [px, py] = at(SHIP_DECK.x, -295);
        g.fillStyle(0x6f9a66, 1);
        g.fillCircle(px, py, 7 * S);
        g.lineStyle(0.3 * S, 0xeef3e6, 0.9);
        g.strokeCircle(px, py, 5.2 * S);
      } else {
        stroke(lift, deck.width + 1.4, 0x4f493e); // dark edge / deck thickness
        stroke(lift, deck.width, 0x9f9370); // asphalt surface
        stroke(lift, 0.3, 0xd6d3c6, 0.55); // faint centerline
      }
    }
  }

  drawCarSprite() {
    const m = this.variant;
    const length = m.length ?? DIMENSIONS.length;
    const bodyPx = m.spriteWidthPx ?? 596;
    const hex = this.colorHex ?? resolveColor(this.colorId, m).hex;
    this.baseSpriteScale = (length * 12) / bodyPx;
    this.sprite = this.add.image(
      this.car.x * 12,
      this.car.y * 12,
      paintedKey(this, m.sprite || 'maluch', hex, this.trimId, this.barnRust)
    )
      .setScale(this.baseSpriteScale)
      // The driving loop normally applies this every frame. When the mode
      // starts on foot that loop never runs, so set the start pose here too —
      // otherwise the parked car keeps the sprite's unrotated (left-facing)
      // artwork regardless of the road heading.
      .setRotation(this.car.heading + Math.PI)
      .setDepth(5);
    // Cosmetic bolts-ons: same 640x480 canvas as the sprite, drawn just above
    // the painted body and following it exactly. They do not alter physics.
    this.partSprites = activeParts(this.tuning).map((part, i) => {
      const key = part.paint
        ? paintPartKey(this, part.key, hex, part.id)
        : part.key;
      return this.add.image(this.sprite.x, this.sprite.y, key)
        .setScale(this.sprite.scaleX)
        .setRotation(this.sprite.rotation)
        .setDepth(5.1 + i * 0.01);
    });
  }

  // One place for the parked car's sprite pose, shared by the driving and
  // on-foot loops (the latter never touches physics, so this must still run).
  syncCarSprite() {
    const z = this.car.elev.z;
    const lift = z * PPM * ELEV_LIFT;
    const scale = this.baseSpriteScale * (1 + z * 0.012);
    // On a deck: just above that deck's whole tier, so its own surface — and
    // the round caps at its joints — cannot hide the car. Taller decks keep
    // higher tiers and still draw over a car passing beneath them.
    const depth = carDrawDepth(this.carGround(z + 0.5), z);
    this.sprite.setPosition(this.car.x * PPM, this.car.y * PPM - lift);
    this.sprite.setRotation(this.car.heading + Math.PI);
    this.sprite.setScale(scale).setDepth(depth);
    for (let i = 0; i < this.partSprites.length; i++) {
      const img = this.partSprites[i];
      img.setPosition(this.sprite.x, this.sprite.y);
      img.setRotation(this.sprite.rotation);
      img.setScale(scale).setDepth(depth + 0.01 + i * 0.01);
    }
    if (this.cargoSprite && !this.cargoOnTrailer) {
      // Roof offset is measured in the 640x480 sprite canvas; rotate and scale
      // it exactly like the body art so the crate stays glued to the roof.
      const s = scale, a = this.sprite.rotation;
      const dx = this.roofOffset.x * s, dy = this.roofOffset.y * s;
      const cos = Math.cos(a), sin = Math.sin(a);
      this.cargoSprite.setPosition(
        this.sprite.x + cos * dx - sin * dy,
        this.sprite.y + sin * dx + cos * dy
      ).setRotation(a).setScale(s).setDepth(depth + 0.2);
    }
    if (this.taxiSign?.visible) {
      const s = scale, a = this.sprite.rotation;
      const dx = this.taxiRoofOffset.x * s, dy = this.taxiRoofOffset.y * s;
      const cos = Math.cos(a), sin = Math.sin(a);
      this.taxiSign.setPosition(
        this.sprite.x + cos * dx - sin * dy,
        this.sprite.y + sin * dx + cos * dy
      ).setRotation(a).setScale(s).setDepth(depth + 0.3);
    }
    // Shadow stays on the surface below the car; it fades and grows with the
    // gap, so a jump visibly separates the car from the ground.
    const gap = Math.max(0, z - this.carGround().z);
    this.carShadow.setPosition(this.car.x * PPM, this.car.y * PPM)
      .setAlpha(Math.max(0, 0.4 - gap * 0.06))
      .setScale(1 + gap * 0.08)
      .setVisible(z > 0.05 || gap > 0.05);
  }

  // ---------- AI traffic ----------

  // One baked light set per traffic model/color, created at scene start and
  // memoized on the model itself. Swapping a texture key costs nothing;
  // drawing shapes or making textures per frame is what would actually hurt
  // FPS. Models are per-car now (random paint), so the cache key includes the
  // color and the hot path reads a field instead of building a string.
  trafficKeyFor(model, state = 'off') {
    let keys = model.lightKeys;
    if (!keys) {
      if (!this.trafficLightTextures) this.trafficLightTextures = new Map();
      const cacheKey = model.sprite + ':' + model.color;
      keys = this.trafficLightTextures.get(cacheKey);
      if (!keys) {
        keys = {};
        this.trafficLightTextures.set(cacheKey, keys);
      }
      model.lightKeys = keys;
    }
    // Bake a state the first time it is actually needed: a parked fleet costs
    // one texture per car, not four.
    if (!keys[state]) {
      keys[state] = trafficLightKey(this, model.sprite, model.color, state);
    }
    return keys[state];
  }

  // A randomized fleet (ten to fourteen cars by default), one cached Phaser
  // image each. No per-frame graphics, no physics substeps, no per-car texture
  // generation: the paint and light variants are baked once per model/color at
  // scene start and the sprites are simply posed each frame.
  drawTrafficSprites() {
    // Europe has no synthetic in-city roads. Traffic instead circulates real
    // closed loops found in the actual road network (motorway rings, trunk
    // loops); no invented circles through grass.
    let paths;
    if (this.euMap) {
      const kindRank = { motorway: 0, trunk: 1, road: 2 };
      const loops = REAL_ROADS
        .filter((r) => r.pts.length >= 8)
        .map((r) => {
          const a = r.pts[0], b = r.pts[r.pts.length - 1];
          return { r, gap: Math.hypot(a[0] - b[0], a[1] - b[1]) };
        })
        .filter((x) => x.gap < 60)
        .sort((a, b) => (kindRank[a.r.kind] ?? 3) - (kindRank[b.r.kind] ?? 3)
          || b.r.pts.length - a.r.pts.length)
        .slice(0, 12);
      paths = loops.map(({ r, gap }, i) => {
        const pts = gap < 1 ? r.pts.slice(0, -1) : r.pts;
        return makePath(pts, {
          id: `road-${i}-${r.id}`, lane: 1, cruise: 14, maxSpeed: 18, latAccel: 5,
        });
      });
    }
    this.traffic = new TrafficSystem(this.euMap
      ? { paths, count: Math.min(8, paths.length) } : {});
    this.traffic.reset(this.car);
    // Reused by the per-frame proximity and on-screen budget queries.
    this._collisionBuf = [];
    this._visibleIdx = [];
    this.trafficSprites = this.traffic.cars.map((car) => {
      const m = car.model;
      return this.add.image(car.x * PPM, car.y * PPM, this.trafficKeyFor(m))
        .setScale((m.length * PPM) / m.spriteWidthPx)
        .setRotation(car.heading + Math.PI)
        .setDepth(4.9) // just behind the player's car, above skids/exhaust
        .setVisible(false);
    });
  }

  // Advance the simulation and pose only what the camera can actually see.
  // Culling uses the same center-based window as setChunkVisible (scrollX is
  // the view center, not its left edge) with a small margin against popping.
  updateTraffic(dt, observer) {
    if (!this.traffic) return;
    if (!this.traffic.enabled) {
      for (const s of this.trafficSprites) if (s.visible) s.setVisible(false);
      return;
    }
    // The paths are baked for dry roads; in a storm the fleet eases off.
    this.traffic.speedScale = trafficCaution(this.weather);
    this.traffic.update(dt, observer);
    const cam = this.cameras.main;
    // Camera window in metres, centre-based like setChunkVisible. The visible
    // set is capped so a crowded frame cannot turn into a draw-call problem.
    const cx = (cam.scrollX + cam.width / 2) / PPM;
    const cy = (cam.scrollY + cam.height / 2) / PPM;
    const halfW = (cam.width / (2 * cam.zoom) + 10) / PPM;
    const halfH = (cam.height / (2 * cam.zoom) + 10) / PPM;
    const shown = this.traffic.visibleCars(
      cx, cy, halfW, halfH, this.traffic.visibleBudget, this._visibleIdx);
    for (const s of this.trafficSprites) if (s.visible) s.setVisible(false);
    for (const i of shown) {
      const c = this.traffic.cars[i], s = this.trafficSprites[i];
      const x = c.x * PPM, y = c.y * PPM;
      if (!s.visible) s.setVisible(true);
      // Baked variants: brake tails, or a ~3 Hz amber indicator for a baked
      // corner signal. Only visible cars swap textures, and only on change.
      let state = 'off';
      if (c.braking) state = 'brake';
      else if (c.signal && Math.floor(this.time.now / 170) % 2 === 0) {
        state = c.signal === 1 ? 'left' : 'right';
      }
      const key = this.trafficKeyFor(c.model, state);
      if (s.texture.key !== key) s.setTexture(key);
      s.setPosition(x, y);
      s.setRotation(c.heading + Math.PI);
      // A shunted car leaves its own rubber down while it slides.
      if (c.mode === 'free' && c.speed > 2) {
        const bx = c.x - Math.cos(c.heading) * 1.1;
        const by = c.y - Math.sin(c.heading) * 1.1;
        const tw = (c.model.width ?? 1.4) * 0.32;
        for (const side of [-1, 1]) {
          this.skidMarks.push([
            (bx - Math.sin(c.heading) * tw * side) * PPM,
            (by + Math.cos(c.heading) * tw * side) * PPM,
            0, null, // traffic stays on the flat grid
          ]);
        }
        if (this.skidMarks.length > 400) {
          this.skidMarks.splice(0, this.skidMarks.length - 400);
        }
      }
    }
  }

  // Sweep the whole frame's relative motion, not just the end pose. Three
  // samples (start / middle / end) catch a fast car passing clean through a
  // traffic car between two rendered frames; headings interpolate as well.
  sweptCapsuleContact(car, c) {
    const foot = this.carFootprint;
    const pR = Phaser.Math.Clamp(foot.width * 0.5 + 0.12, 0.65, 1.05);
    const pH = Phaser.Math.Clamp((foot.length - foot.width) * 0.5, 0, 1.6);
    const w = c.model.width ?? c.model.length * 0.42;
    const tR = Phaser.Math.Clamp(w * 0.5 + 0.1, 0.55, 0.95);
    const tH = Phaser.Math.Clamp((c.model.length - w) * 0.5, 0, 1.6);
    const out = this._contact;
    out.depth = 0;
    const p0x = this._prevCarX, p0y = this._prevCarY;
    const c0x = c.px ?? c.x, c0y = c.py ?? c.y;
    const dhP = Phaser.Math.Angle.Wrap(car.heading - this._prevHeading);
    const dhT = Phaser.Math.Angle.Wrap(c.heading - (c.ph ?? c.heading));
    for (let k = 0; k < 3; k++) {
      const u = k * 0.5;
      const px = p0x + (car.x - p0x) * u, py = p0y + (car.y - p0y) * u;
      const tx = c0x + (c.x - c0x) * u, ty = c0y + (c.y - c0y) * u;
      const ph = this._prevHeading + dhP * u;
      const th = (c.ph ?? c.heading) + dhT * u;
      const ch = Math.cos(ph), sh = Math.sin(ph);
      const thc = Math.cos(th), ts = Math.sin(th);
      capsuleContact(px + ch * pH, py + sh * pH, pR, tx + thc * tH, ty + ts * tH, tR, out);
      capsuleContact(px + ch * pH, py + sh * pH, pR, tx - thc * tH, ty - ts * tH, tR, out);
      capsuleContact(px - ch * pH, py - sh * pH, pR, tx + thc * tH, ty + ts * tH, tR, out);
      capsuleContact(px - ch * pH, py - sh * pH, pR, tx - thc * tH, ty - ts * tH, tR, out);
    }
  }

  // One cheap capsule-vs-capsule resolution per frame, not per physics
  // substep, over the cars in nearby spatial cells. Mass decides how much of
  // the impulse each car takes, so clipping a Maluch and a Polonez feel
  // different without running a second physics model.
  collideTraffic() {
    if (!this.traffic?.enabled) return;
    const car = this.car;
    const foot = this.carFootprint;
    const pR = Phaser.Math.Clamp(foot.width * 0.5 + 0.12, 0.65, 1.05);
    const pH = Phaser.Math.Clamp((foot.length - foot.width) * 0.5, 0, 1.6);
    const massP = this.variant.mass ?? 600;
    let force = 0, scrape = 0, hitNx = 0, hitNy = 0, hitX = car.x, hitY = car.y;
    // Only cars in nearby grid cells are considered; no full-pool scan.
    const near = this.traffic.carsNear(car.x, car.y, pR + pH + 3, this._collisionBuf);
    for (const c of near) {
      const hit = this._contact;
      this.sweptCapsuleContact(car, c);
      if (hit.depth <= 0) continue;
      const nx = hit.nx, ny = hit.ny;
      // Lever arms use the contact before penetration is pushed out.
      const pLeverX = hit.x - car.x, pLeverY = hit.y - car.y;
      const tLeverX = hit.x - c.x, tLeverY = hit.y - c.y;
      car.x += nx * hit.depth; car.y += ny * hit.depth;

      const rvx = car.vx - c.vx, rvy = car.vy - c.vy;
      const rvn = rvx * nx + rvy * ny;
      const tangent = Math.hypot(rvx - rvn * nx, rvy - rvn * ny);
      // Even a benign touch sliding alongside should grind, not repeat a thud.
      if (tangent > 0.8) scrape = Math.max(scrape, tangent);
      if (rvn >= 0) continue;
      const closing = -rvn;
      const shares = impulseShares(massP, c.model.mass ?? 700, this._shares);
      const J = -(1 + RESTITUTION) * rvn;
      const JP = J * shares.player;
      car.vx += JP * nx; car.vy += JP * ny;
      const vn2 = car.vx * nx + car.vy * ny;
      car.vx = vn2 * nx + (car.vx - vn2 * nx) * 0.8;
      car.vy = vn2 * ny + (car.vy - vn2 * ny) * 0.8;
      // Torque about the real contact point: off-centre hits twist the car,
      // square-on ones don't.
      const spin = (pLeverX * JP * ny - pLeverY * JP * nx) * CONTACT_YAW;
      car.yaw = Phaser.Math.Clamp(car.yaw + spin, -1.2, 1.2);
      // A soft touch just costs the traffic car speed; a real hit promotes it
      // into a cheap free slide so you can push traffic into a drift.
      this.traffic.impact(c, nx, ny, closing, J * shares.traffic,
        { rx: tLeverX, ry: tLeverY, share: shares.traffic });
      if (closing > force) {
        force = closing; hitNx = nx; hitNy = ny; hitX = hit.x; hitY = hit.y;
      }
    }
    this._trafficScrape = scrape;
    this._prevCarX = car.x; this._prevCarY = car.y;
    this._prevHeading = car.heading;
    if (force <= 0) return;

    // Graded feedback: a nudge is quiet, a side-swipe grinds, a proper hit
    // crunches and a crash adds glass, horn and a short camera punch.
    const amp = Phaser.Math.Clamp(force / 11, 0.08, 1);
    const grade = force < 1.5 ? 0 : force < 4 ? 1 : force < 8 ? 2 : 3;
    if (force > 0.2) this.crashSound.hit(amp, { horn: grade === 3 });
    // One message per severity: a long side-swipe used to re-toast every
    // 500 ms, and a scrape that turns into a crash stayed labelled "SCRAPE".
    const inContact = force > 0.3 || scrape > 1;
    const seen = this._trafficGrade ?? -1;
    if (inContact && grade > seen && (!this._trafficContact
      || this.time.now - (this.lastTrafficImpact || 0) > 200)) {
      this.lastTrafficImpact = this.time.now;
      this.message(['NUDGE', 'SCRAPE', 'IMPACT!', 'CRASH!'][grade]);
      this.noteDeliveryImpact(grade);
      if (force > 1.2) {
        this.cameras.main.shake(70 + grade * 22,
          Math.min(0.004, force * 0.0003));
      }
    }
    this._trafficGrade = inContact ? Math.max(seen, grade) : -1;
    this._trafficContact = inContact;
    if (grade >= 2) {
      this.impactZoom = Math.max(this.impactZoom, Math.min(0.07, force * 0.006));
      this.impactNudgeX = -hitNx * Math.min(12, force * 1.5);
      this.impactNudgeY = -hitNy * Math.min(12, force * 1.5);
      this.hitStop = Math.max(this.hitStop, grade === 3 ? 0.06 : 0.035);
    }
    this.emitImpactFx(hitX, hitY, hitNx, hitNy, grade);
  }

  // A shunted car used to slide straight through houses, trees and poles —
  // its free/merge integration knew only its path. Resolve loose cars against
  // the same world colliders the player uses, scraping along them rather than
  // bouncing, so a car pushed into a hedge stays there until it merges away.
  collideTrafficScenery() {
    if (!this.traffic?.enabled) return;
    for (const c of this.traffic.cars) {
      if (c.mode !== 'free' && c.mode !== 'merge') continue;
      const hits = collidersNear(this.world, c.x, c.y, 2.2);
      for (const hit of hits) {
        let nx, ny, depth;
        if (hit.type === 'circle') {
          const dx = c.x - hit.x, dy = c.y - hit.y;
          const dist = Math.hypot(dx, dy) || 1e-4;
          depth = 0.8 + hit.r - dist;
          if (depth <= 0) continue;
          nx = dx / dist; ny = dy / dist;
        } else {
          const px = Math.max(hit.x, Math.min(c.x, hit.x + hit.w));
          const py = Math.max(hit.y, Math.min(c.y, hit.y + hit.h));
          const dx = c.x - px, dy = c.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist > 1e-4) {
            depth = 0.8 - dist;
            if (depth <= 0) continue;
            nx = dx / dist; ny = dy / dist;
          } else {
            const dl = c.x - hit.x, dr = hit.x + hit.w - c.x;
            const dt = c.y - hit.y, db = hit.y + hit.h - c.y;
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) { nx = -1; ny = 0; }
            else if (m === dr) { nx = 1; ny = 0; }
            else if (m === dt) { nx = 0; ny = -1; }
            else { nx = 0; ny = 1; }
            depth = 0.8 + m;
          }
        }
        c.x += nx * depth; c.y += ny * depth;
        const vn = c.vx * nx + c.vy * ny;
        if (vn < 0) { c.vx -= vn * nx; c.vy -= vn * ny; }
        if (c.mode === 'free') {
          c.yawRate += (-nx * Math.sin(c.heading) + ny * Math.cos(c.heading)) * 0.05;
        }
      }
    }
  }

  // On foot the car stays put, but live traffic does not: without this pass a
  // car drives straight through the walker standing in the lane.
  collideWalkerTraffic() {
    if (!this.traffic?.enabled) return;
    const w = this.walker, r = 1.05;
    const near = this.traffic.carsNear(w.x, w.y, r + 1, this._collisionBuf);
    for (const c of near) {
      const dx = w.x - c.x, dy = w.y - c.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r || d2 < 1e-8) continue;
      const dist = Math.sqrt(d2), nx = dx / dist, ny = dy / dist;
      w.x += nx * (r - dist); w.y += ny * (r - dist);
      const vn = (w.vx - c.vx) * nx + (w.vy - c.vy) * ny;
      if (vn < 0) { w.vx -= vn * nx; w.vy -= vn * ny; }
      c.startle = 0.5; c.braking = true; // the driver brakes for the pedestrian
    }
  }

  // Pooled dust / glass / spark specks at the contact point. No array grows
  // with the number of collisions, and nothing is drawn once a speck is dead.
  emitImpactFx(x, y, nx, ny, grade) {
    const want = [4, 7, 11, 16][grade];
    const base = Math.atan2(ny, nx);
    let spawned = 0;
    for (const p of this.impactFx) {
      if (p.life > 0) continue;
      const a = base + (Math.random() - 0.5) * 2.4;
      const sp = 1.5 + Math.random() * (2 + grade * 1.6);
      p.x = x * PPM; p.y = y * PPM;
      p.vx = Math.cos(a) * sp * PPM; p.vy = Math.sin(a) * sp * PPM;
      p.ttl = 0.25 + Math.random() * 0.4;
      p.life = p.ttl;
      p.color = grade >= 2 && Math.random() < 0.3 ? 0xffe2a0
        : grade >= 2 && Math.random() < 0.5 ? 0xcfe3e8 : 0x9a8b6d;
      p.size = grade >= 2 ? 1.6 + Math.random() * 1.6 : 1.2 + Math.random();
      if (++spawned >= want) break;
    }
  }

  drawImpactFx(dt) {
    this.fxG.clear();
    const drag = Math.exp(-3 * dt);
    for (const p of this.impactFx) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= drag; p.vy *= drag;
      this.fxG.fillStyle(p.color, Math.min(1, p.life / p.ttl));
      this.fxG.fillCircle(p.x, p.y, p.size);
    }
  }

  setTraffic(on = true, count) {
    if (!this.traffic) return false;
    if (count !== undefined && Math.round(count) !== this.traffic.count) {
      this.traffic.setCount(count);
      for (const s of this.trafficSprites) s.destroy();
      this.trafficSprites = this.traffic.cars.map((car) => {
        const m = car.model;
        return this.add.image(car.x * PPM, car.y * PPM, this.trafficKeyFor(m))
          .setScale((m.length * PPM) / m.spriteWidthPx)
          .setRotation(car.heading + Math.PI)
          .setDepth(4.9)
          .setVisible(false);
      });
      this.traffic.reset(this.car);
    }
    this.traffic.setEnabled(on);
    if (on) {
      // Traffic was frozen while off; don't sweep across the gap on re-enable.
      this._prevCarX = this.car.x; this._prevCarY = this.car.y;
      this._prevHeading = this.car.heading;
      this._trafficContact = false; this._trafficGrade = -1;
      const car = this.car, foot = this.carFootprint;
      const pR = Phaser.Math.Clamp(foot.width * 0.5 + 0.12, 0.65, 1.05);
      const pH = Phaser.Math.Clamp((foot.length - foot.width) * 0.5, 0, 1.6);
      const ch = Math.cos(car.heading), sh = Math.sin(car.heading);
      for (const c of this.traffic.cars) {
        if (c.mode !== 'path') {
          c.mode = 'path'; c.yawRate = 0; c.freeTimer = 0; c.mergeTimer = 0;
          c.lane = c.homeLane; c.laneTarget = c.homeLane;
          c.startle = 0; c.braking = false;
        }
        const w = c.model.width ?? c.model.length * 0.42;
        const tR = Phaser.Math.Clamp(w * 0.5 + 0.1, 0.55, 0.95);
        const tH = Phaser.Math.Clamp((c.model.length - w) * 0.5, 0, 1.6);
        const th = Math.cos(c.heading), ts = Math.sin(c.heading);
        this._contact.depth = 0;
        capsuleContact(car.x + ch * pH, car.y + sh * pH, pR, c.x + th * tH, c.y + ts * tH, tR, this._contact);
        capsuleContact(car.x + ch * pH, car.y + sh * pH, pR, c.x - th * tH, c.y - ts * tH, tR, this._contact);
        capsuleContact(car.x - ch * pH, car.y - sh * pH, pR, c.x + th * tH, c.y + ts * tH, tR, this._contact);
        capsuleContact(car.x - ch * pH, car.y - sh * pH, pR, c.x - th * tH, c.y - ts * tH, tR, this._contact);
        if (this._contact.depth > 0) {
          // A frozen car may be sitting inside the parked player. Roll it
          // forward on its path instead of resolving a huge overlap next frame.
          c.d = (c.d + 5 + this._contact.depth) % c.path.length;
          c.speed = Math.max(4, c.speed);
          const pose = c.path.poseAt(c.d, c.lane);
          c.x = pose.x; c.y = pose.y; c.heading = pose.heading;
          c.vx = c.speed * Math.cos(c.heading);
          c.vy = c.speed * Math.sin(c.heading);
          c.gap = Infinity; c.cooldown = 1;
        }
        c.px = c.x; c.py = c.y; c.ph = c.heading;
      }
      this.traffic.rebuildCells();
    }
    if (!on) for (const s of this.trafficSprites) s.setVisible(false);
    this.message(on ? 'TRAFFIC ON' : 'TRAFFIC OFF');
    return this.traffic.enabled;
  }

  // ---------- on foot ----------

  // The body and both leg frames share the same 640x480 canvas, so they layer
  // exactly: legs sit just behind the torso, hiding the overlapping hip ends.
  drawHumieSprites() {
    const x = this.walker.x * PPM, y = this.walker.y * PPM;
    this.humieLegs = this.add.image(x, y, 'humie-left')
      .setScale(HUMIE_SCALE).setDepth(5.9);
    this.humieBody = this.add.image(x, y, 'humie-still')
      .setScale(HUMIE_SCALE).setDepth(6);
    for (const s of [this.humieLegs, this.humieBody]) s.setVisible(this.onFoot);
    this.applyWalkerColors();
  }

  // Canvases are repainted only when a color changes, not every frame.
  applyWalkerColors() {
    const torso = this.walkerColors.torso, legs = this.walkerColors.legs;
    this.walkerTextureKeys = {
      torso: humieKey(this, 'humie-still', torso, 'torso'),
      left: humieKey(this, 'humie-left', legs, 'legs'),
      right: humieKey(this, 'humie-right', legs, 'legs'),
    };
    this.humieBody?.setTexture(this.walkerTextureKeys.torso);
  }

  cycleWalkerColor(part) {
    const next = nextHumieColor(this.walkerColors[part]);
    this.walkerColors[part] = next;
    this.registry.set('od.walker' + (part === 'torso' ? 'Torso' : 'Legs'), 'custom:' + next.toString(16).padStart(6, '0'));
    this.applyWalkerColors();
    this.message(part.toUpperCase() + ' · ' + humieColorName(next));
  }

  updateHumieSprites() {
    const w = this.walker, x = w.x * PPM;
    const y = w.y * PPM + w.bob * 1.5;
    // The figure is drawn facing +y in the canvas; heading is measured from +x.
    const rot = w.heading - Math.PI / 2 + w.bob * 0.03;
    this.humieBody.setPosition(x, y).setRotation(rot);
    this.humieLegs.setPosition(x, y).setRotation(rot)
      .setTexture(w.legFrame === 0 ? this.walkerTextureKeys.left : this.walkerTextureKeys.right)
      .setVisible(w.walking);
  }

  // Hop out beside the car. Getting back in is only allowed from right next
  // to it, and never moves the car — you return to where it was left.
  toggleWalk() {
    if (!this.onFoot) {
      if (this.tow?.activeId) {
        detach(this.tow);
        this.message('TOW RELEASED BEFORE GETTING OUT');
      }
      const h = this.car.heading;
      this.walker.reset(
        this.car.x + Math.sin(h) * 1.5,
        this.car.y - Math.cos(h) * 1.5,
        h
      );
      this.car.vx = 0; this.car.vy = 0;
      this.autopilot.enabled = false;
      this.manualCranking = false;
      this.onFoot = true;
      this.humieBody.setVisible(true);
      this.message('ON FOOT · WASD TO WALK · GET BACK IN NEAR THE CAR');
    } else {
      if (carGap(this.walker, this.car, this.carFootprint) > WALK.enterGap) {
        this.message('WALK CLOSER TO THE CAR TO GET IN');
        return;
      }
      // No teleport: the car stays parked exactly where it is.
      this.onFoot = false;
      this.humieBody.setVisible(false);
      this.humieLegs.setVisible(false);
      this.message('BACK IN THE CAR · H TO HOP OUT');
    }
    this.refreshWalkHud();
  }

  refreshWalkHud() {
    this.hintText.setText(this.onFoot ? WALK_HINT : this.driveHint);
  }

  walkInput() {
    // Developer console owns the keyboard while it is open.
    if (devConsole.isOpen) return { x: 0, y: 0, sprint: false };
    const k = this.keys;
    return {
      x: ((k.D.isDown || k.RIGHT.isDown) ? 1 : 0) - ((k.A.isDown || k.LEFT.isDown) ? 1 : 0),
      y: ((k.S.isDown || k.DOWN.isDown) ? 1 : 0) - ((k.W.isDown || k.UP.isDown) ? 1 : 0),
      sprint: k.SHIFT?.isDown ?? false,
    };
  }

  // Same circle-vs-scenery test as the car, but just enough to slide along a
  // wall: a pedestrian doesn't bounce or pick up yaw from a glancing hit.
  collideWalker() {
    const w = this.walker, R = WALK.radius;
    for (const hit of collidersNear(this.world, w.x, w.y, R + 1)) {
      let nx, ny, depth;
      if (hit.type === 'circle') {
        const dx = w.x - hit.x, dy = w.y - hit.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        depth = R + hit.r - dist;
        if (depth <= 0) continue;
        nx = dx / dist; ny = dy / dist;
      } else {
        const px = Math.max(hit.x, Math.min(w.x, hit.x + hit.w));
        const py = Math.max(hit.y, Math.min(w.y, hit.y + hit.h));
        const dx = w.x - px, dy = w.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.0001) {
          depth = R - dist;
          if (depth <= 0) continue;
          nx = dx / dist; ny = dy / dist;
        } else { // centre inside the box: leave through the nearest face
          const dl = w.x - hit.x, dr = hit.x + hit.w - w.x;
          const dt = w.y - hit.y, db = hit.y + hit.h - w.y;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) { nx = -1; ny = 0; }
          else if (m === dr) { nx = 1; ny = 0; }
          else if (m === dt) { nx = 0; ny = -1; }
          else { nx = 0; ny = 1; }
          depth = R + m;
        }
      }
      w.x += nx * depth; w.y += ny * depth;
      const vn = w.vx * nx + w.vy * ny;
      if (vn < 0) { w.vx -= vn * nx; w.vy -= vn * ny; } // slide, don't bounce
    }
  }

  // The vehicle's synthesized beds sit at the car. Attenuate them by the
  // listener's distance so a parked engine fades away as the walker explores.
  // setVolume() ramps the master gain smoothly, so small frame-to-frame
  // changes don't need to be scheduled.
  setSoundDistance(x, y) {
    const gain = distanceGain(Math.hypot(x - this.car.x, y - this.car.y));
    if (Math.abs(gain - this.soundGain) < 0.002) return;
    this.soundGain = gain;
    this.applySoundVolume();
  }

  // Distance gain, the pause mute and the master-volume setting all feed the
  // same mix, so one place owns every bed's final level.
  applySoundVolume() {
    const level = this.audioMuted ? 0 : this.masterVolume;
    this.engine.setVolume(this.soundBase.engine * this.soundGain * level);
    for (let i = 0; i < this.contactSounds.length; i++) {
      this.contactSounds[i].setVolume(this.soundBase.contacts[i] * this.soundGain * level);
    }
    this.crashSound.setVolume(this.soundBase.crash * this.soundGain * level);
    this.trafficSound.setVolume(this.soundBase.traffic * level);
    this.nitroSound.setVolume(this.soundBase.nitro * this.soundGain * level);
    // Weather is sky noise, so it follows the master volume but not distance.
    this.weatherSound.setVolume(this.soundBase.weather * level);
  }

  setMasterVolume(v) {
    this.masterVolume = Phaser.Math.Clamp(v, 0, 1);
    this.registry.set('od.volume', this.masterVolume);
    this.applySoundVolume();
  }

  setAudioMuted(muted) {
    this.audioMuted = !!muted;
    this.applySoundVolume();
  }

  // ESC no longer dumps the player into the menu. Pause the scene first (which
  // stops update, tweens and scene timers), mute the running audio beds, then
  // launch the overlay in its own fixed-size camera space.
  openPause() {
    if (this.scene.isPaused() || this.scene.isActive('Pause')) return;
    this.pauseStarted = performance.now();
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Pause', {
      source: 'Drive',
      traffic: !!this.traffic?.enabled,
      weather: this.weather?.mode ?? 'clear',
      fps: !!this.fpsText?.visible,
      career: this.registry.get('od.mode') === 'career',
      inEvent: !!(this.event || this.job) && !this.eventDone,
      volume: this.masterVolume,
      car: this.variant?.name ?? '',
      mode: this.registry.get('od.mode') === 'career' ? 'career' : 'sandbox',
    });
  }

  // The lap timer uses the global frame clock, which keeps ticking while the
  // scene is paused; shift it by the real pause length. The scene clock (used
  // by cranking and impact cooldowns) freezes with the scene and needs no fix.
  onPauseResume() {
    if (this.pauseStarted) {
      const paused = Math.max(0, performance.now() - this.pauseStarted);
      if (paused > 0 && Number.isFinite(this.lapStart)) this.lapStart += paused;
      this.pauseStarted = 0;
    }
    this.setAudioMuted(false);
  }

  restartRun() {
    if (this.onFoot) {
      this.onFoot = false;
      this.humieBody.setVisible(false);
      this.humieLegs.setVisible(false);
      this.refreshWalkHud();
    }
    this.reset();
    this.car.refillNitro?.();
    this.message('RUN RESTARTED');
  }

  // --- taxi ---------------------------------------------------------------

  // The thing the player is navigating to right now: the garage for the sign,
  // the waiting passenger, or the passenger's destination.
  taxiTarget() {
    const t = this.taxi;
    if (!t) return null;
    const leg = t.shift[t.leg];
    if (!leg) return null;
    if (t.phase === 'toSign') return leg.kind === 'sign' ? leg.to : null;
    if (t.phase === 'toPickup') return leg.from;
    if (t.phase === 'toDrop') return leg.to;
    return null;
  }

  clearTaxiPassenger() {
    const p = this.taxi?.passenger;
    if (!p) return;
    p.body.destroy();
    p.legs.destroy();
    this.taxi.passenger = null;
  }

  // Fares are the existing humie sprite, recoloured so each one reads as a
  // different passenger. They stand at the pickup, vanish aboard the car, then
  // walk away at the drop.
  spawnTaxiPassenger(point) {
    this.clearTaxiPassenger();
    const torso = HUMIE_PRESETS[(this.taxi.leg + 1) % HUMIE_PRESETS.length].hex;
    const trousers = HUMIE_PRESETS[(this.taxi.leg + 3) % HUMIE_PRESETS.length].hex;
    const walker = new Walker(point.x + 1.4, point.y + 1.4, Math.PI / 2);
    const torsoKey = humieKey(this, 'humie-still', torso, 'torso');
    const leftKey = humieKey(this, 'humie-left', trousers, 'legs');
    const rightKey = humieKey(this, 'humie-right', trousers, 'legs');
    const body = this.add.image(walker.x * PPM, walker.y * PPM, torsoKey)
      .setScale(HUMIE_SCALE).setDepth(6);
    const legs = this.add.image(walker.x * PPM, walker.y * PPM, leftKey)
      .setScale(HUMIE_SCALE).setDepth(5.9).setVisible(false);
    this.taxi.passenger = { walker, body, legs, torsoKey, leftKey, rightKey, state: 'waiting', timer: 0 };
  }

  updateTaxiPassenger(dt) {
    const p = this.taxi?.passenger;
    if (!p || p.state === 'aboard') return;
    if (p.state === 'leaving') {
      const dx = p.walker.x - this.car.x, dy = p.walker.y - this.car.y;
      const d = Math.hypot(dx, dy) || 1;
      p.walker.step(dt, { x: dx / d, y: dy / d });
      p.timer -= dt;
      if (p.timer <= 0) { this.clearTaxiPassenger(); return; }
    }
    const x = p.walker.x * PPM;
    const y = p.walker.y * PPM + p.walker.bob * 1.5;
    const rot = p.walker.heading - Math.PI / 2 + p.walker.bob * 0.03;
    p.body.setPosition(x, y).setRotation(rot);
    p.legs.setPosition(x, y).setRotation(rot)
      .setTexture(p.walker.legFrame === 0 ? p.leftKey : p.rightKey)
      .setVisible(p.walker.walking);
  }

  updateTaxi(dt, surface, accel, lateral) {
    const t = this.taxi;
    if (!t || this.eventDone) return;
    t.time += dt;
    const target = this.taxiTarget();
    if (!target) return;
    if (t.phase === 'toDrop') {
      t.comfort = comfortTick(t.comfort, {
        accel, lateral, offroad: !!surface?.grass, speed: this.car.speed,
      }, dt);
    }
    t.legTime += dt;
    t.legDistance += Math.max(0, this.car.speed) * dt;
    const near = Math.hypot(this.car.x - target.x, this.car.y - target.y) <= 14;
    const slow = Math.abs(this.car.speed) < 1.5;
    const holdFor = t.phase === 'toPickup' ? 1.2 : 1.0;
    t.hold = near && slow ? t.hold + dt : 0;
    if (t.hold >= holdFor) {
      t.hold = 0;
      this.advanceTaxi();
    }
  }

  advanceTaxi() {
    const t = this.taxi;
    if (t.phase === 'toSign') {
      t.signOn = true;
      this.taxiSign.setVisible(true);
      t.leg = 1;
      t.phase = 'toPickup';
      t.legTime = 0; t.legDistance = 0; t.comfort = 1;
      this.spawnTaxiPassenger(t.shift[t.leg].from);
      this.message('ROOF SIGN FITTED · FIRST FARE WAITING');
      return;
    }
    if (t.phase === 'toPickup') {
      const p = t.passenger;
      if (p) { p.state = 'aboard'; p.body.setVisible(false); p.legs.setVisible(false); }
      t.phase = 'toDrop';
      t.legTime = 0; t.legDistance = 0; t.comfort = 1;
      this.message('PASSENGER ABOARD · ' + t.shift[t.leg].to.label);
      return;
    }
    if (t.phase === 'toDrop') {
      const leg = t.shift[t.leg];
      const paid = farePayout(leg, {
        distance: t.legDistance, time: t.legTime, comfort: t.comfort,
        tipRate: this.job.tipRate,
      });
      t.results.push({ ...paid, distance: t.legDistance, time: t.legTime,
        comfort: t.comfort, from: leg.from.label, to: leg.to.label });
      if (t.passenger) {
        const p = t.passenger;
        p.walker.reset(this.car.x + 2.2, this.car.y + 2.2, 0);
        p.body.setVisible(true);
        p.state = 'leaving';
        p.timer = 3;
      }
      this.message('FARE PAID · €' + paid.total
        + (t.comfort < 0.6 ? ' · ROUGH RIDE' : ''));
      if (t.leg >= t.shift.length - 1) return this.finishTaxi();
      t.leg++;
      t.phase = 'toPickup';
      t.legTime = 0; t.legDistance = 0; t.comfort = 1;
      this.spawnTaxiPassenger(t.shift[t.leg].from);
    }
  }

  finishTaxi() {
    if (this.eventDone || !this.taxi) return;
    this.eventDone = true;
    const t = this.taxi;
    const paid = shiftPayout(t.shift, t.results, this.job);
    const career = this.registry.get('od.mode') === 'career';
    let payout = 0;
    if (career) {
      const award = awardJob(this.registry.get('od.profile'), this.job, {
        payout: paid.total, location: this.jobLocation, type: 'taxi',
      });
      if (award.ok) {
        this.registry.set('od.profile', award.profile);
        saveCareerProfile(award.profile);
        payout = award.payout;
      }
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive', type: 'job', jobType: 'taxi', jobName: this.job.name,
      fares: t.results, fee: paid.fee, tip: paid.tip,
      payout, career, credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  updateEventHud() {
    if ((!this.event && !this.job && !this.project && !this.recovery) || this.eventDone) return;
    if (this.recovery) {
      const total = this.route.waypoints.length;
      this.lapText.setText('RECOVERY · ' + (this.variant.name ?? 'BARN FIND').toUpperCase()
        + ' · WP ' + Math.min(this.sprint.index + 1, total) + '/' + total
        + ' · ' + this.sprint.time.toFixed(1) + 's');
      this.eventText.setText('RUNNING ROUGH · LIMP IT TO THE HOME GARAGE');
      return;
    }
    if (this.taxi) {
      const t = this.taxi;
      const target = this.taxiTarget();
      const dist = target ? Math.round(Math.hypot(this.car.x - target.x, this.car.y - target.y)) : 0;
      const label = t.phase === 'toSign' ? 'GET SIGN'
        : t.phase === 'toPickup' ? 'PICK UP' : t.phase === 'toDrop' ? 'DROP OFF' : 'DONE';
      const earned = t.results.reduce((sum, r) => sum + r.total, 0);
      this.lapText.setText('TAXI · FARE ' + Math.max(1, t.leg) + '/' + (t.shift.length - 1)
        + ' · ' + label + ' ' + dist + ' m · ' + t.time.toFixed(1) + 's');
      this.eventText.setText('SERVICE ' + Math.round(t.comfort * 100) + '% · EARNED €'
        + earned.toLocaleString()
        + (t.hold > 0 ? ' · HOLD STILL ' + (t.hold).toFixed(1) + 's' : ''));
      return;
    }
    if (this.delivery) {
      const d = this.delivery;
      const total = this.route.waypoints.length;
      const wp = this.route.waypoints[d.index];
      const dist = wp ? Math.round(distanceTo(this.route, d.index, this.car.x, this.car.y)) : 0;
      this.lapText.setText((this.job ? 'WORK · ' : this.project ? 'PARTS · ' : '') + this.route.name
        + ' · WP ' + Math.min(d.index + 1, total)
        + '/' + total
        + ' · ' + dist + ' m · ' + d.time.toFixed(1) + 's');
      if (this.job) {
        const fee = jobPayout(this.job, {
          condition: d.condition, distance: routeLength(this.route), time: d.time,
          crate: this.crate.id,
        });
        this.eventText.setText(this.crate.label + ' · CARGO ' + Math.round(d.condition * 100)
          + '% · FEE €' + fee.toLocaleString());
      } else if (this.project) {
        const project = barnProject(this.registry.get('od.profile'), this.project.variantId);
        this.eventText.setText(this.crate.label + ' · CARGO ' + Math.round(d.condition * 100)
          + '%' + (project ? ' · PART ' + Math.min(project.delivered + 1, project.total)
            + '/' + project.total : ''));
      } else {
        this.eventText.setText(this.crate.label + ' · CARGO ' + Math.round(d.condition * 100) + '%'
          + ' · PAR ' + this.event.parTime + 's');
      }
      return;
    }
    if (this.sprint) {
      const total = this.route.waypoints.length;
      const t = this.event.targets ?? {};
      this.lapText.setText(this.event.name.toUpperCase() + ' · WP ' + Math.min(this.sprint.index + 1, total)
        + '/' + total + ' · ' + this.sprint.time.toFixed(2) + 's');
      this.eventText.setText('GOLD ' + (t.gold ?? '--') + 's · SILVER ' + (t.silver ?? '--')
        + 's · BRONZE ' + (t.bronze ?? '--') + 's');
      return;
    }
    if (!this.event) return; // a job without a route (e.g. taxi) has its own HUD later
    const t = this.event.targets ?? {};
    const lap = Math.min(this.eventLaps + 1, this.event.laps);
    this.lapText.setText(this.event.name.toUpperCase() + ' · LAP ' + lap + '/' + this.event.laps
      + ' · BEST ' + (this.eventBest === null ? '--' : this.eventBest.toFixed(2) + 's'));
    this.eventText.setText('GOLD ' + (t.gold ?? '--') + 's · SILVER ' + (t.silver ?? '--')
      + 's · BRONZE ' + (t.bronze ?? '--') + 's');
  }

  // Finishing is a clean stop: freeze the drive, settle the payout once, and
  // put a results overlay on top. Leaving via the pause menu pays nothing.
  finishEvent() {
    if (this.eventDone || !this.event) return;
    this.eventDone = true;
    const medal = rateResult(this.event, { bestLap: this.eventBest });
    const career = this.registry.get('od.mode') === 'career';
    let payout = 0, firstClear = false;
    if (career) {
      const result = awardEvent(this.registry.get('od.profile'), this.event, { bestLap: this.eventBest });
      if (result.ok) {
        this.registry.set('od.profile', result.profile);
        saveCareerProfile(result.profile);
        payout = result.payout;
        firstClear = result.firstClear;
      }
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive',
      eventName: this.event.name,
      medal, bestLap: this.eventBest,
      gold: this.event.targets?.gold,
      payout, firstClear, career,
      credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  // Bumps and scrapes already know their severity; the cargo just converts
  // that into lost condition, scaled by how fragile the chosen crate is.
  noteDeliveryImpact(level) {
    if (this.taxi) {
      if (!this.eventDone && this.taxi.phase === 'toDrop') {
        this.taxi.comfort = comfortImpact(this.taxi.comfort, level);
      }
      return;
    }
    if (!this.delivery || this.eventDone) return;
    // A crate on the trailer bed rides softer: the trailer takes the first
    // hit, so the load loses half the condition it would on the roof.
    const fragility = this.crate.fragility * (this.cargoOnTrailer ? 0.5 : 1);
    this.delivery.condition = conditionAfter(
      this.delivery.condition, level, fragility
    );
    if (this.delivery.condition <= 0) {
      this.message('CARGO LOST');
      this.finishDelivery();
    }
  }

  finishDelivery() {
    if (this.eventDone || !this.delivery) return;
    if (this.project) return this.finishProject();
    if (this.job) return this.finishJob();
    this.eventDone = true;
    const d = this.delivery;
    d.lost = d.condition <= 0;
    const result = { condition: d.condition, time: d.time };
    const medal = rateResult(this.event, result);
    const career = this.registry.get('od.mode') === 'career';
    let payout = 0, firstClear = false;
    if (career) {
      const award = awardEvent(this.registry.get('od.profile'), this.event, result);
      if (award.ok) {
        this.registry.set('od.profile', award.profile);
        saveCareerProfile(award.profile);
        payout = award.payout;
        firstClear = award.firstClear;
      }
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive', type: 'delivery', eventName: this.event.name,
      medal, condition: d.condition, time: d.time, parTime: this.event.parTime,
      crate: this.crate.label, lost: d.lost, payout, firstClear, career,
      credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  // A job is paid, not graded: no medal, no par time, no first-clear bonus.
  // Cargo condition and distance travel through jobPayout/awardJob, and the
  // wallet is saved once here just like every other career run.
  finishJob() {
    if (this.eventDone || !this.job || !this.delivery) return;
    this.eventDone = true;
    const d = this.delivery;
    d.lost = d.condition <= 0;
    const distance = routeLength(this.route);
    const fee = jobPayout(this.job, {
      condition: d.condition, distance, time: d.time, crate: this.crate.id,
    });
    const career = this.registry.get('od.mode') === 'career';
    let payout = 0;
    if (career) {
      const award = awardJob(this.registry.get('od.profile'), this.job, {
        payout: fee, location: this.jobLocation,
      });
      if (award.ok) {
        this.registry.set('od.profile', award.profile);
        saveCareerProfile(award.profile);
        payout = award.payout;
      }
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive', type: 'job', jobType: this.job.type,
      jobName: this.job.name, condition: d.condition, distance, time: d.time,
      destination: this.route.to.label, crate: this.crate.label,
      lost: d.lost, payout, career,
      credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  // A parts run banks one restoration crate. A trashed load banks nothing but
  // still ends the run; the project row keeps its old count.
  finishProject() {
    if (this.eventDone || !this.project) return;
    this.eventDone = true;
    const d = this.delivery;
    d.lost = d.condition <= 0;
    const profile = this.registry.get('od.profile');
    const before = barnProject(profile, this.project.variantId);
    let after = null;
    if (!d.lost) {
      const r = deliverBarnPart(profile, this.project.variantId);
      if (r.ok) {
        this.registry.set('od.profile', r.profile);
        saveCareerProfile(r.profile);
        after = r;
      }
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive', type: 'parts',
      eventName: before?.barn?.name ?? 'BARN RESTORATION',
      carName: MODELS.find((v) => v.id === this.project.variantId)?.name ?? this.project.variantId,
      delivered: after?.delivered ?? before?.delivered ?? 0,
      total: before?.total ?? 0,
      crate: this.crate.label, lost: d.lost,
      payout: 0, career: this.registry.get('od.mode') === 'career',
      credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  // The payment is already banked when Results opens, so the player can just
  // carry on from the drop instead of being sent back to the job board. The
  // car, its position and everything else in the world stay exactly as they are.
  continueFreeRoam() {
    this.job = null;
    this.jobId = null;
    this.jobLocation = null;
    this.project = null;
    this.delivery = null;
    this.sprint = null;
    this.route = null;
    this.crate = null;
    this.eventDone = false;
    this.eventRestartPending = false;
    this.lapText.setVisible(false);
    this.eventText.setText('');
    if (this.cargoSprite) {
      this.cargoSprite.destroy();
      this.cargoSprite = null;
    }
    if (this.taxi) {
      this.clearTaxiPassenger();
      if (this.taxiSign) this.taxiSign.setVisible(false);
      this.taxi = null;
    }
    this.message('FREE DRIVE');
  }

  // Same clean-stop path as a delivery, but the cargo is a stopwatch instead.
  finishSprint() {
    if (this.eventDone || !this.sprint) return;
    if (this.recovery) return this.finishRecovery();
    this.eventDone = true;
    const result = { time: this.sprint.time };
    const medal = rateResult(this.event, result);
    const career = this.registry.get('od.mode') === 'career';
    let payout = 0, firstClear = false;
    if (career) {
      const award = awardEvent(this.registry.get('od.profile'), this.event, result);
      if (award.ok) {
        this.registry.set('od.profile', award.profile);
        saveCareerProfile(award.profile);
        payout = award.payout;
        firstClear = award.firstClear;
      }
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive', type: 'sprint', eventName: this.event.name,
      medal, time: result.time, target: this.event.targets?.gold,
      payout, firstClear, career,
      credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  // The rough engine made it home: recovery is banked and the restoration
  // project opens, exactly like a towed wreck arriving.
  finishRecovery() {
    if (this.eventDone || !this.recovery) return;
    this.eventDone = true;
    const r = recoverBarnCar(this.registry.get('od.profile'), this.recovery.barnId);
    if (r.ok) {
      this.registry.set('od.profile', r.profile);
      saveCareerProfile(r.profile);
    }
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Results', {
      source: 'Drive', type: 'recovery', eventName: 'BARN RECOVERY',
      carName: this.variant.name,
      barnName: barnById(this.recovery.barnId)?.name ?? 'BARN',
      condition: r.condition ?? 'rough', payout: 0,
      career: this.registry.get('od.mode') === 'career',
      credits: this.registry.get('od.profile')?.credits ?? 0,
    });
  }

  // Applied on the next update frame, after the scene resumes, so lapStart
  // picks up the live frame clock rather than the frozen pause clock.
  restartEvent() {
    if (this.onFoot) {
      this.onFoot = false;
      this.humieBody.setVisible(false);
      this.humieLegs.setVisible(false);
      this.refreshWalkHud();
    }
    this.eventLaps = 0;
    this.eventBest = null;
    this.eventDone = false;
    this.lapActive = false;
    this.lapInvalid = false;
    this.nextCp = 1;
    if (this.delivery) this.delivery = { index: 0, condition: 1, time: 0, lost: false };
    this.resetTrailerForRun();
    if (this.sprint) this.sprint = { index: 0, time: 0 };
    if (this.taxi) {
      const shift = this.taxi.shift;
      this.clearTaxiPassenger();
      if (this.taxiSign) this.taxiSign.setVisible(false);
      this.taxi = {
        shift, leg: 0, phase: 'toSign', hold: 0, comfort: 1,
        time: 0, legTime: 0, legDistance: 0, results: [], passenger: null, signOn: false,
      };
    }
    this.car.refillNitro?.();
    this.eventRestartPending = true;
    this.message(this.job ? 'JOB RESTARTED' : this.project ? 'PARTS RUN RESTARTED' : 'EVENT RESTARTED');
  }

  // --- pushback towing ------------------------------------------------------

  // One utility trailer per drive: by the garage in free roam, beside the
  // start of a crate run. It is a world object you hook, not a menu toggle.
  spawnTrailer() {
    const def = UTILITY_TRAILER;
    const base = this.delivery && this.route
      ? { x: this.route.from.x, y: this.route.from.y, heading: this.car.heading }
      : { ...placeById('garage').door, heading: 0 };
    const spot = this.clearTrailerSpot(base, this.delivery ? 9 : 10);
    this.trailerSpawn = spot;
    this.trailer = createTrailer({
      id: def.id, x: spot.x, y: spot.y, heading: spot.heading,
      hitchLength: trailerHitchLength(def),
    });
    this.trailerSprite = this.add.image(spot.x * PPM, spot.y * PPM, def.sprite)
      .setOrigin(def.axlePx / 640, def.centreYPx / 480)
      .setScale(trailerScale(def))
      .setRotation(spot.heading + Math.PI)
      .setDepth(4.9);
    this.syncTrailerSprite();
  }

  // Park a few metres off a pose, stepping around buildings, trees and poles
  // instead of dropping the trailer inside one.
  clearTrailerSpot(base, back = 9) {
    const h = base.heading ?? 0;
    const bx = base.x - Math.cos(h) * back, by = base.y - Math.sin(h) * back;
    const offsets = [
      [0, 0], [6, 0], [-6, 0], [0, 6], [0, -6],
      [6, 6], [-6, 6], [6, -6], [-6, -6], [12, 0], [-12, 0], [0, 12], [0, -12],
    ];
    for (const [dx, dy] of offsets) {
      const x = bx + dx, y = by + dy;
      if (surfaceAt(this.world, x, y).kind === 'water') continue;
      if (!collidersNear(this.world, x, y, 3).length) return { x, y, heading: h };
    }
    return { x: bx, y: by, heading: h };
  }

  syncTrailerSprite() {
    const t = this.trailer, img = this.trailerSprite;
    if (!t || !img) return;
    img.setPosition(t.x * PPM, t.y * PPM).setRotation(t.heading + Math.PI);
    if (this.cargoSprite && this.cargoOnTrailer) {
      // The load rides the bed: same canvas convention as the roof, but
      // measured forward of the axle instead of the car's roof centre.
      const ahead = trailerCargoAhead();
      this.cargoSprite.setPosition(
        (t.x + Math.cos(t.heading) * ahead) * PPM,
        (t.y + Math.sin(t.heading) * ahead) * PPM
      ).setRotation(t.heading + Math.PI)
        .setScale(img.scaleX)
        .setDepth(img.depth + 0.05);
    }
  }

  // A retry starts clean: unhook, unload and park the trailer again.
  resetTrailerForRun() {
    if (!this.trailer) return;
    this.releaseTrailer(true);
    if (this.trailerSpawn) {
      parkTrailer(this.trailer, this.trailerSpawn.x, this.trailerSpawn.y,
        this.trailerSpawn.heading);
    }
    this.syncTrailerSprite();
  }

  // P hooks up at a nose gear and releases again; Z puts the plane back. P is
  // separate from E so standing on a hitch never shifts a gear.
  tryTowAction() {
    if (this.onFoot) return false;
    // The trailer is a rigid hitch rather than a rope, so it has first claim
    // on P whenever it is already hooked.
    if (this.trailer?.hitched) {
      this.releaseTrailer();
      return true;
    }
    if (this.wreck?.hitched) {
      detachWreck(this.wreck);
      this.message('WRECK RELEASED · P TO HOOK IT AGAIN');
      return true;
    }
    if (this.wreck && !this.tow.activeId && tryAttachWreck(this.wreck, this.car)) {
      this.message('WRECK HOOKED · TOW IT SLOWLY TO THE HOME GARAGE · P TO RELEASE');
      return true;
    }
    if (this.tow.activeId) {
      const plane = this.tow.planes[this.tow.activeId];
      detach(this.tow);
      this.message(plane.speed < 0.4 ? 'TOW RELEASED · PARK THE PLANE ON A STAND'
        : 'TOW RELEASED · PLANE STILL ROLLING');
      return true;
    }
    const plane = tryAttach(this.tow, this.car.x, this.car.y, this.car.speed);
    if (plane) {
      this.message('TOW ROPE HOOKED · ' + plane.name + ' · P TO RELEASE · Z TO RESET');
      return true;
    }
    if (this.trailer && hookTrailer(this.trailer, this.car)) {
      const loaded = this.delivery && this.cargoSprite
        && loadTrailer(this.trailer, this.crate.id);
      if (loaded) {
        this.cargoOnTrailer = true;
        this.message('TRAILER HOOKED · CARGO MOVED OFF THE ROOF · P TO UNHOOK');
      } else {
        this.message('TRAILER HOOKED · P TO UNHOOK · Z TO PARK IT');
      }
      return true;
    }
    return false;
  }

  // Let go of the trailer; a load on its bed goes back on the car's roof.
  releaseTrailer(quiet = false) {
    if (!this.trailer?.hitched) return false;
    unhookTrailer(this.trailer);
    if (this.cargoOnTrailer) {
      unloadTrailer(this.trailer);
      this.cargoOnTrailer = false;
    }
    if (!quiet) {
      this.message('TRAILER UNHOOKED'
        + (this.delivery && this.cargoSprite ? ' · CARGO BACK ON THE ROOF' : ''));
    }
    return true;
  }

  resetTow() {
    if (this.trailer && (this.trailer.hitched
      || Math.hypot(this.car.x - this.trailer.x, this.car.y - this.trailer.y) <= TRAILER_TOW.reach)) {
      this.resetTrailerForRun();
      this.message('TRAILER RETURNED TO ITS PARKING SPOT');
      return;
    }
    if (this.wreck && (this.wreck.hitched
      || Math.hypot(this.car.x - this.wreck.x, this.car.y - this.wreck.y) <= WRECK_TOW.reach)) {
      const barn = barnById(this.wreck.barnId);
      if (barn) {
        const pose = this.wreckPose(barn);
        parkWreck(this.wreck, pose.x, pose.y, pose.heading);
        this.syncWreckSprite();
        this.message('WRECK RETURNED TO THE BARN');
        return;
      }
    }
    const id = this.tow.activeId ?? nearHitch(this.car.x, this.car.y, TOW.reach * 3)?.id;
    if (!id) return;
    if (resetPlane(this.tow, id)) {
      this.syncTowSprites();
      this.message('PLANE RESET TO ITS PARKED POSITION');
    }
  }

  // One update per frame is enough: the tow link is soft and the car's own
  // physics already runs in fixed substeps. Tension bleeds a little speed off
  // the tug so pulling a heavy aircraft feels different from driving alone.
  updateTow(dt) {
    // The trailer is an articulated body: its drawbar drags more the further
    // it folds, so a jackknife actually costs speed.
    if (this.trailer?.hitched) {
      const scrub = stepTrailer(this.trailer, dt, this.car);
      const drag = Math.min(0.05, (0.6 + scrub) * dt * 0.012);
      this.car.vx *= 1 - drag;
      this.car.vy *= 1 - drag;
    }
    this.syncTrailerSprite();
    // A hooked wreck is a second tow body with its own, faster rope model.
    if (this.wreck?.hitched) {
      const pull = stepWreckTow(this.wreck, dt, this.car);
      if (pull > 0) {
        const drag = Math.min(0.08, pull * dt * 0.03);
        this.car.vx *= 1 - drag;
        this.car.vy *= 1 - drag;
      }
      if (this.wreck.broke) {
        this.wreck.broke = false;
        this.message('TOW ROPE SNAPPED');
      }
      this.syncWreckSprite();
      const garage = placeById('garage');
      if (garage && wreckDelivered(this.wreck, this.car, garage.door)) this.deliverWreck();
    } else {
      this.syncWreckSprite();
    }
    const pull = stepTow(this.tow, dt, this.car);
    if (pull > 0 && this.tow.activeId) {
      const drag = Math.min(0.08, pull * dt * 0.03);
      this.car.vx *= 1 - drag;
      this.car.vy *= 1 - drag;
    }
    if (this.tow.broke) {
      this.tow.broke = false;
      this.message('TOW ROPE SNAPPED');
    }
    this.syncTowSprites();
    // A scored stand only pays out once per successful park.
    if (!this.tow.activeId) {
      const best = towStandResult(this.tow);
      if (best?.r.ok && best.r.score > 0 && best.plane.speed < 0.4
        && this.tow.scoredId !== best.plane.id) {
        this.tow.scoredId = best.plane.id;
        this.message('PLANE PARKED · ' + best.r.score + '% · ' + best.stand.id.toUpperCase());
      }
    }
  }

  syncTowSprites() {
    for (const [id, img] of this.planeSprites) {
      const p = this.tow.planes[id];
      if (!p) continue;
      img.setPosition(p.x * PPM, p.y * PPM).setRotation(p.heading + Math.PI);
    }
  }

  // Approach prompt. E shifts gears normally; at a shop door it opens the
  // studio instead, but only when parked or on foot — never at speed.
  updatePlacePrompt(x, y) {
    this.nearPlace = placeNear(x, y);
    this.nearBarn = barnNear(x, y);
    this.nearWreck = !!this.wreck
      && Math.hypot(x - this.wreck.x, y - this.wreck.y) <= WRECK_TOW.reach;
    const onRun = !!((this.event || this.job || this.project || this.recovery) && !this.eventDone);
    if (this.nearPlace && onRun) {
      // A job or event still owns the drive: no popping into the garage,
      // customs, dealership or a work desk halfway through a run.
      this.placeText.setText('FINISH THE RUN TO ENTER ' + this.nearPlace.name);
    } else if (this.nearPlace) {
      this.placeText.setText(this.onFoot || this.car.speed < 2
        ? 'E · ENTER ' + this.nearPlace.name
        : 'STOP TO ENTER ' + this.nearPlace.name);
    } else if (this.nearWreck && !onRun) {
      if (this.wreck.hitched) {
        const g = placeById('garage');
        this.placeText.setText('P · RELEASE · GARAGE '
          + Math.round(Math.hypot(x - g.door.x, y - g.door.y)) + ' m');
      } else if (this.onFoot) {
        this.placeText.setText(this.wreck.condition === 'seized'
          ? 'E · TRY THE STARTER' : 'E · GET IN AND DRIVE IT HOME');
      } else {
        this.placeText.setText(this.car.speed < WRECK_TOW.attachSpeed
          ? 'P · HOOK THE WRECK' : 'STOP TO HOOK THE WRECK');
      }
    } else if (this.nearBarn && !onRun && this.registry.get('od.mode') === 'career') {
      const barn = this.nearBarn;
      const active = this.barnSearch?.id === barn.id;
      const found = !active && !!this.registry.get('od.profile')?.barns?.finds?.[barn.id];
      if (active) {
        this.placeText.setText(this.onFoot
          ? 'E · SEARCH THE BARN'
          : 'PARK AND SEARCH ON FOOT · H');
      } else if (found && this.onFoot && this.pendingWreck?.barnId !== barn.id) {
        this.placeText.setText('THE BARN IS EMPTY');
      } else {
        this.placeText.setText('');
      }
    } else {
      this.placeText.setText('');
    }
    if (!this.onFoot && !this.nearWreck) {
      const nearTrailer = this.trailer
        && Math.hypot(x - this.trailer.x, y - this.trailer.y) <= TRAILER_TOW.reach;
      if (this.trailer?.hitched) {
        this.placeText.setText('P · UNHOOK TRAILER'
          + (this.cargoOnTrailer ? ' · CARGO ONBOARD' : ''));
      } else if (this.tow?.activeId) {
        this.placeText.setText('P · RELEASE TOW · Z · RESET PLANE');
      } else if (nearHitch(x, y, TOW.reach)) {
        this.placeText.setText('P · HOOK TOW ROPE');
      } else if (nearTrailer && !this.nearPlace && !this.nearBarn) {
        this.placeText.setText(this.car.speed < TRAILER_TOW.attachSpeed
          ? 'P · HOOK THE TRAILER' : 'STOP TO HOOK THE TRAILER');
      }
    }
  }

  // The sign follows the rumor: one ? over the active barn, none once found.
  drawBarnSign() {
    this.barnSign?.destroy();
    this.barnSign = null;
    const barn = this.barnSearch;
    if (!barn) return;
    this.barnSign = this.add.text(barn.door.x * PPM, barn.door.y * PPM, '?', {
      fontFamily: MONO, fontSize: '13px', fontStyle: 'bold', color: '#0b0e13',
      backgroundColor: '#ffb020', padding: { x: 5, y: 1 },
    }).setOrigin(0.5).setDepth(4);
  }

  // From above a barn reads by its ridge line and the dark double door on the
  // side that actually has the entrance, not by a generic house roof.
  drawBarnMarks(g, bdg) {
    const S = PPM;
    g.lineStyle(0.3 * S, 0x241c16, 0.55);
    if (bdg.w >= bdg.h) {
      const my = (bdg.y + bdg.h / 2) * S;
      g.lineBetween((bdg.x + 1.5) * S, my, (bdg.x + bdg.w - 1.5) * S, my);
    } else {
      const mx = (bdg.x + bdg.w / 2) * S;
      g.lineBetween(mx, (bdg.y + 1.5) * S, mx, (bdg.y + bdg.h - 1.5) * S);
    }
    const barn = barnById(bdg.barnId);
    if (!barn) return;
    const d = barn.door, dw = Math.min(bdg.w, bdg.h) * 0.5, edge = 1.4;
    g.fillStyle(0x241c16, 0.8);
    if (d.y > bdg.y + bdg.h) {
      g.fillRect((d.x - dw / 2) * S, (bdg.y + bdg.h - edge) * S, dw * S, edge * S);
    } else if (d.y < bdg.y) {
      g.fillRect((d.x - dw / 2) * S, bdg.y * S, dw * S, edge * S);
    } else if (d.x > bdg.x + bdg.w) {
      g.fillRect((bdg.x + bdg.w - edge) * S, (d.y - dw / 2) * S, edge * S, dw * S);
    } else {
      g.fillRect(bdg.x * S, (d.y - dw / 2) * S, edge * S, dw * S);
    }
  }

  // Where the wreck sits: just outside the barn door, facing away from it.
  wreckPose(barn) {
    const cx = barn.x + barn.w / 2, cy = barn.y + barn.h / 2;
    const dx = barn.door.x - cx, dy = barn.door.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: barn.door.x + (dx / len) * 4,
      y: barn.door.y + (dy / len) * 4,
      heading: Math.atan2(dy, dx),
    };
  }

  spawnWreck(pending) {
    const model = MODELS.find((v) => v.id === pending.car);
    const barn = pending.barn;
    if (!model || !barn) return;
    const pose = this.wreckPose(barn);
    const scale = ((model.length ?? DIMENSIONS.length) * 12) / (model.spriteWidthPx ?? 596);
    this.wreckSprite = this.add.image(pose.x * PPM, pose.y * PPM,
      paintedKey(this, model.sprite || 'maluch', PATINA_HEX, 'none', true))
      .setScale(scale).setRotation(pose.heading + Math.PI).setDepth(5);
    this.wreck = createWreck({
      id: barn.id, x: pose.x, y: pose.y, heading: pose.heading,
      nose: (model.length ?? 4) / 2, condition: pending.condition,
    });
    this.wreck.carId = pending.car;
    this.wreck.barnId = barn.id;
  }

  syncWreckSprite() {
    if (!this.wreck || !this.wreckSprite) return;
    this.wreckSprite.setPosition(this.wreck.x * PPM, this.wreck.y * PPM)
      .setRotation(this.wreck.heading + Math.PI);
  }

  // Walking up to the wreck: sit in it and try the starter, hand it over to a
  // recovery drive, or (in a car) hook it up behind you.
  tryWreck() {
    if (!this.wreck || !this.nearWreck) return false;
    if (this.wreck.hitched) {
      detachWreck(this.wreck);
      this.message('WRECK RELEASED · P TO HOOK IT AGAIN');
      return true;
    }
    if (!this.onFoot) {
      this.message('PARK, SLOW DOWN AND HOOK IT WITH P');
      return true;
    }
    if (this.wreck.condition === 'seized') {
      const lines = [
        'YOU GET IN. IT TURNS OVER… NOTHING.',
        'A COUGH, A SHUDDER, THEN SILENCE.',
        'SEIZED. GET OUT AND HOOK IT TO YOUR CAR · P',
      ];
      this.message(lines[Math.min(this.wreckTries, lines.length - 1)]);
      this.wreckTries++;
      return true;
    }
    const model = MODELS.find((v) => v.id === this.wreck.carId);
    const index = MODELS.indexOf(model);
    if (index < 0) return true;
    // It runs, badly: restart the drive in the found car with the garage as
    // the one waypoint. The tug is abstracted away until the car is home.
    this.scene.restart({
      variantIndex: index,
      colorId: PATINA_COLOR_ID,
      colorHex: PATINA_HEX,
      trim: 'none',
      swapId: null,
      tuning: 'stock',
      modsCode: '',
      recovery: { barnId: this.wreck.barnId, variantId: this.wreck.carId },
    });
    return true;
  }

  // The towed wreck reached the garage: it is officially recovered, the car
  // joins the garage and its parts project opens.
  deliverWreck() {
    const r = recoverBarnCar(this.registry.get('od.profile'), this.wreck.barnId);
    detachWreck(this.wreck);
    this.wreckSprite?.destroy();
    this.wreck = null;
    this.wreckSprite = null;
    this.pendingWreck = null;
    if (r.ok) {
      this.registry.set('od.profile', r.profile);
      saveCareerProfile(r.profile);
      this.barnSearch = activeBarn(r.profile);
      this.drawBarnSign();
      this.message('WRECK DELIVERED · PROJECT OPENED IN THE GARAGE');
    }
  }


  // Opening a barn is a career-only world interaction, on foot at the door.
  tryBarn() {
    const barn = this.nearBarn;
    const profile = this.registry.get('od.profile');
    if (!barn || !profile || this.registry.get('od.mode') !== 'career') return false;
    if ((this.event || this.job || this.project || this.recovery) && !this.eventDone) return false;
    // Already opened: the car (if any) is outside now, not in the barn.
    if (profile.barns?.finds?.[barn.id]) {
      if (!this.onFoot) return false;
      this.message(this.pendingWreck?.barnId === barn.id
        ? 'THE CAR IS OUTSIDE · TOW IT OR TAKE IT HOME'
        : 'THE BARN IS EMPTY');
      return true;
    }
    if (this.barnSearch?.id !== barn.id) {
      return false;
    }
    if (!this.onFoot) {
      this.message('PARK AND SEARCH ON FOOT · H');
      return true;
    }
    const r = findBarn(profile, barn.id, Math.random);
    if (!r.ok) return false;
    this.registry.set('od.profile', r.profile);
    saveCareerProfile(r.profile);
    const pending = pendingRecovery(r.profile);
    this.pendingWreck = pending;
    this.barnSearch = pending ? barnById(pending.barnId) : activeBarn(r.profile);
    this.drawBarnSign();
    if (r.car) {
      const name = MODELS.find((v) => v.id === r.car)?.name ?? r.car;
      this.message('FOUND · ' + name.toUpperCase() + ' · IT IS OUTSIDE · TAKE IT HOME');
      if (pending && !this.wreck) this.spawnWreck(pending);
    } else {
      this.message('NOTHING LEFT IN THE BARN · SOLD FOR €' + r.credits);
    }
    return true;
  }

  tryEnterPlace() {
    if (this.tryWreck()) return true;
    if (this.tryBarn()) return true;
    const p = this.nearPlace;
    if (p && (this.event || this.job || this.project || this.recovery) && !this.eventDone) {
      this.message('FINISH THE RUN FIRST');
      return false; // E stays a gear shift, it just doesn't open a business
    }
    if (!p) return false;
    if (!this.onFoot && this.car.speed >= 2) {
      this.message('SLOW DOWN TO ENTER');
      return true; // consume the shift press, no gear change at a doorway
    }
    const returnPose = poseAt(this.onFoot
      ? { ...this.walker, onFoot: true }
      : { ...this.car, onFoot: false });
    // Career has a dedicated front end per business; sandbox keeps the single
    // build studio with a context tab.
    const career = this.registry.get('od.mode') === 'career';
    this.scene.start(career ? 'Shop' : 'Configurator',
      career ? { shop: p.id, returnPose } : { place: p.id, returnPose });
    return true;
  }

  // Walking reuses the world, HUD and camera machinery; only the mover, the
  // zoom and the live readouts change.
  updateWalk(time, dt, delta) {
    const w = this.walker;
    w.step(dt, this.walkInput());
    this.collideWalker();
    carContact(w, this.car, this.carFootprint); // the parked car is solid too
    this.setSoundDistance(w.x, w.y); // footsteps carry the ear away from the car
    this.updatePlacePrompt(w.x, w.y);
    const nearCar = carGap(w, this.car, this.carFootprint) <= WALK.enterGap;
    const surface = weatherSurface(
      surfaceAt(this.world, w.x, w.y), this.weather, this._weatherSurface);
    this.drawRoads();
    this.setChunkVisible();
    this.drawAmbient(time);
    this.updateTraffic(dt, w); // the world keeps moving while you're on foot
    this.collideWalkerTraffic();
    this.collideTrafficScenery();
    this.trafficSound.update(dt, this.traffic?.enabled ? this.traffic.cars : [], w);
    for (const sound of this.contactSounds) sound.update(dt, {
      speed: 0, slipF: 0, slipR: 0, steer: 0, steerBrake: 0, pivot: false,
      wheelspin: false, handbrake: false, surface,
    });
    this.telemetry.distance += w.speed * dt;
    this.clearSkids();
    this.drawImpactFx(dt);
    this.drawExhaust(dt);
    this.updateWater(dt, time, {
      x: w.x, y: w.y, speed: w.speed, heading: w.heading,
      body: waterAt(w.x, w.y), width: 0.6, length: 0.6, back: 0,
    });
    this.updateHumieSprites();
    this.updateTow(dt);
    this.syncCarSprite(); // the parked car keeps its heading even on foot

    // cameraBounds is in world metres; the walker pose is too.
    this.cameraBounds.minX = Math.min(this.cameraBounds.minX, w.x);
    this.cameraBounds.maxX = Math.max(this.cameraBounds.maxX, w.x);
    this.cameraBounds.minY = Math.min(this.cameraBounds.minY, w.y);
    this.cameraBounds.maxY = Math.max(this.cameraBounds.maxY, w.y);

    this.speedText.setText(String(Math.round(w.speed * 3.6)));
    this.gearText.setText('FOOT');
    this.rangeText.setText('');
    this.rpmFill.width = 0;
    this.surfaceText.setText(({
      road: 'ROAD', highway: 'HIGHWAY', dirt: 'DIRT ROAD',
      ring: 'RING', grass: 'GRASS', mud: 'MUD',
      runway: 'RUNWAY', apron: 'APRON', quay: 'QUAY', concrete: 'PORT YARD', water: 'WATER',
    }[surface.kind] || '') + (surface.wet ? ' · WET' : ''));
    const effort = w.sprinting ? 'SPRINTING' : w.walking ? 'WALKING' : 'ON FOOT';
    this.engineText.setText(nearCar ? effort + ' · H TO DRIVE' : effort + ' · FIND THE CAR');
    this.engineText.setColor(nearCar ? GREEN : w.sprinting ? '#c0392b' : ACCENT);
    this.modsText.setText('');
    this.zoneText.setText(zoneAt(this.world, w.x, w.y));
    this.odometer.setText(Math.round(this.telemetry.distance).toLocaleString() + ' m');
    if (delta > 0 && delta < 1000) {
      this.fpsElapsed += delta;
      this.fpsFrames++;
      if (this.fpsElapsed >= 500) {
        this.fpsText.setText(Math.round(this.fpsFrames * 1000 / this.fpsElapsed) + ' FPS');
        this.fpsElapsed = 0;
        this.fpsFrames = 0;
      }
    }
    this.drawMinimap();
    const cam = this.cameras.main;
    cam.setZoom(WALK_ZOOM);
    cam.setScroll(w.x * PPM - cam.width / 2, w.y * PPM - cam.height / 2);
    this.positionHud();
    this.engine.update(dt);
    this.nitroSound.update(dt, false, 0);
    this.updateDayNight(dt);
    this.updateWeather(dt);
  }

  // ---------- day / night ----------

  // Two soft light stamps, generated once: a round pool and a forward cone.
  // Everything at night is these two textures tinted and scaled, so the cycle
  // costs a handful of image transforms per frame instead of new geometry.
  buildNightTextures() {
    if (!this.textures.exists('night-pool')) {
      const tex = this.textures.createCanvas('night-pool', 128, 128);
      const ctx = tex.getContext();
      const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.4)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      tex.refresh();
    }
    if (!this.textures.exists('night-beam')) {
      const W = 256, H = 128;
      const tex = this.textures.createCanvas('night-beam', W, H);
      const ctx = tex.getContext();
      // Analytic soft cone, written once: a feathered angular edge (no hard
      // triangle sides), a near-field hotspot and a long fading tail. The
      // image is only ever scaled and tinted afterwards, so this one-time
      // pixel loop costs nothing per frame.
      const img = ctx.createImageData(W, H);
      const d = img.data;
      const smooth = (a, b, x) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      for (let y = 0; y < H; y++) {
        const v = Math.abs((y + 0.5 - H / 2) / (H / 2)); // 0 axis .. 1 rim
        for (let x = 0; x < W; x++) {
          const u = (x + 0.5) / W; // 0 lamp .. 1 far end
          const slope = v / Math.max(u, 0.04); // cone spread at this pixel
          const ang = 1 - smooth(0.35, 1, slope); // feathered edge
          const core = 0.85 * Math.exp(-3.2 * u); // bright at the nose
          const tail = 0.45 * Math.pow(1 - u, 1.1); // soft spill
          const a = Math.min(1, (core + tail) * ang * (1 - smooth(0.9, 1, u)));
          const i = (y * W + x) * 4;
          d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
          d[i + 3] = Math.round(a * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
      tex.refresh();
    }
  }

  buildNightLayer() {
    this.buildNightTextures();
    const ADD = Phaser.BlendModes.ADD;
    // Screen-fixed veil, scaled against the camera zoom exactly like the HUD,
    // so it always covers the viewport at the 3x idle zoom and at speed.
    this.nightVeil = this.add.rectangle(640, 360, 1280, 720, 0x0a1430, 0)
      .setOrigin(0.5).setScrollFactor(0).setDepth(10);
    const stamp = (key, tint) => this.add.image(0, 0, key)
      .setBlendMode(ADD).setTint(tint).setDepth(11).setVisible(false);
    this.headBeams = [stamp('night-beam', 0xfff1c4).setOrigin(0, 0.5),
      stamp('night-beam', 0xfff1c4).setOrigin(0, 0.5)];
    // The beams are clipped by a per-frame visibility polygon: a stencil mask
    // shaped like the part of the cone that is not behind a solid thing, so a
    // wall corner splits the light instead of stopping all of it. Both stamps
    // share one mask: additive blending does not care about their order, and
    // a single stencil geometry cannot fight itself the way two masks do.
    this.beamMaskShape = this.make.graphics({ add: false });
    const beamMask = this.beamMaskShape.createGeometryMask();
    for (const beam of this.headBeams) beam.setMask(beamMask);
    this.headPool = stamp('night-pool', 0xfff1c4);
    this.tailGlow = stamp('night-pool', 0xff3b2f);
    // One beam + one pool per traffic sprite; grown lazily as the fleet does.
    this.trafficLights = [];
    this.ensureTrafficLights();
  }

  ensureTrafficLights() {
    if (!this.trafficSprites) return;
    const ADD = Phaser.BlendModes.ADD;
    while (this.trafficLights.length < this.trafficSprites.length) {
      this.trafficLights.push({
        beam: this.add.image(0, 0, 'night-beam').setOrigin(0, 0.5)
          .setBlendMode(ADD).setTint(0xffe9b8).setDepth(11).setVisible(false),
        pool: this.add.image(0, 0, 'night-pool')
          .setBlendMode(ADD).setTint(0xffe9b8).setDepth(11).setVisible(false),
      });
    }
  }

  // Advance the clock (if it is running) and pose the veil, the headlights and
  // the HUD readout. Called from both the driving and on-foot loops.
  updateDayNight(dt) {
    if (!this.nightVeil) return;
    if (this.dayCycle) this.hour = advanceHour(this.hour, dt, this.daySeconds);
    // A rainy dusk is clouded over: flatten the warm sunset grade before the
    // veil is drawn. Clear weather (and its headlight demand) is untouched.
    const grade = overcastGrade(sampleDayNight(this.hour), this.weather);
    const cam = this.cameras.main;
    this.nightVeil.setScale(1 / cam.zoom).setFillStyle(grade.color, grade.veil);
    const mode = this.headlightsMode;
    const lights = mode === 'off' ? 0 : mode === 'on' ? 1 : grade.lights;
    const lit = lights > 0.02;

    // Player car: two beams (toed out slightly, so they read as two lamps)
    // and a pool at the nose, a red pool at the tail.
    const h = this.car.heading, cos = Math.cos(h), sin = Math.sin(h);
    const len = (this.carFootprint?.length ?? 4) * PPM;
    const wid = (this.carFootprint?.width ?? 1.6) * PPM;
    const nose = len * 0.5;
    const lift = this.car.elev.z * PPM * ELEV_LIFT;
    const bx = this.car.x * PPM, by = this.car.y * PPM - lift;
    const side = wid * 0.26;
    for (let i = 0; i < 2; i++) {
      const off = i ? side : -side;
      this.headBeams[i]
        .setPosition(bx + cos * nose - sin * off, by + sin * nose + cos * off)
        .setRotation(h + (i ? BEAM_TOE : -BEAM_TOE))
        .setVisible(lit);
    }
    this.headPool
      .setPosition(bx + cos * nose, by + sin * nose)
      .setScale(4.5 * PPM / 128)
      .setAlpha(lights * 0.34)
      .setVisible(lit);
    this.tailGlow
      .setPosition(bx - cos * nose, by - sin * nose)
      .setScale(2.6 * PPM / 128)
      .setAlpha(lights * 0.22)
      .setVisible(lit);

    // Traffic: only the cars actually drawn this frame get a light, so the
    // cost follows the on-screen budget rather than the fleet size.
    this.ensureTrafficLights();
    for (let i = 0; i < this.trafficLights.length; i++) {
      const pair = this.trafficLights[i];
      const sprite = this.trafficSprites?.[i];
      const c = this.traffic?.cars?.[i];
      if (!lit || !sprite?.visible || !c) {
        pair.beam.setVisible(false);
        pair.pool.setVisible(false);
        continue;
      }
      const ch = c.heading, cc = Math.cos(ch), cs = Math.sin(ch);
      const noseX = c.x * PPM + cc * (c.model.length ?? 3.6) * PPM * 0.5;
      const noseY = c.y * PPM + cs * (c.model.length ?? 3.6) * PPM * 0.5;
      pair.beam.setPosition(noseX, noseY).setRotation(ch)
        .setScale(6 * PPM / 256, 3.4 * PPM / 128)
        .setAlpha(lights * 0.3).setVisible(true);
      pair.pool.setPosition(noseX, noseY).setScale(2.6 * PPM / 128)
        .setAlpha(lights * 0.22).setVisible(true);
    }

    this.updateLightOcclusion(lit, lights);

    const label = clockText(this.hour) + ' · ' + grade.label;
    if (this.clockText && this.clockText.text !== label) {
      this.clockText.setText(label);
      this.clockText.setColor(grade.label === 'NIGHT' ? '#8fb7ff'
        : grade.label === 'DAY' ? PAPER : '#f0a860');
    }
  }

  // The same colliders the car physically hits are the light blockers: solid
  // scenery from the world query, plus traffic cars and parked tow planes as
  // circles. Only things near the lamp are gathered; the ray casts decide
  // what actually sits in the beam.
  lightObstacles(light, reach) {
    const out = collidersNear(this.world, light.x, light.y, reach + 3);
    if (this.traffic?.enabled) {
      for (const c of this.traffic.cars) {
        const r = (c.model?.length ?? 3.6) / 2;
        if (Math.hypot(c.x - light.x, c.y - light.y) > reach + r) continue;
        out.push({ type: 'circle', x: c.x, y: c.y, r });
      }
    }
    if (this.tow) {
      for (const p of Object.values(this.tow.planes)) {
        if (p.id === this.tow.activeId) continue;
        if (Math.hypot(p.x - light.x, p.y - light.y) > reach + TOW.radius) continue;
        out.push({ type: 'circle', x: p.x, y: p.y, r: TOW.radius });
      }
    }
    return out;
  }

  // Shape the beam's visibility mask: the fan of rays that are not behind a
  // blocker, plus the pool at the nose. The beam texture itself stays whole and
  // soft - the stencil decides which part of it is drawn - so one wall corner
  // shadows a wedge of the cone while the rest of the light still carries past
  // it. Cheap: a few dozen short ray casts per frame against the nearby
  // colliders, no new geometry, no per-frame texture work.
  updateLightOcclusion(lit, lights = 1) {
    if (!this.headBeams || !this.beamMaskShape) return;
    if (!lit || !this.car) {
      this.beamMaskShape.clear();
      return;
    }
    const h = this.car.heading, cos = Math.cos(h), sin = Math.sin(h);
    const nose = (this.carFootprint?.length ?? 4) * 0.5;
    const light = { x: this.car.x + cos * nose, y: this.car.y + sin * nose, heading: h };
    const near = this.lightObstacles(light, BEAM_REACH + 1);
    // Wide enough for both toed-out cones; the nose pool hides the small
    // lateral offset of the lamps right at the car.
    const half = Math.atan2(3, 9) + BEAM_TOE;
    this.drawBeamMask(this.beamMaskShape, light, visibilityFan(light, near, half));
    for (const beam of this.headBeams) {
      beam.setScale(9 * PPM / 256, 6 * PPM / 128).setAlpha(lights * 0.4);
    }
    const clear = clearRadius(light, near, POOL_REACH);
    const radius = Math.max(0.5, Math.min(POOL_REACH, clear - 0.12));
    this.headPool.setScale(2 * radius * PPM / 128);
  }

  drawBeamMask(shape, light, pts) {
    shape.clear();
    shape.fillStyle(0xffffff, 1);
    shape.beginPath();
    shape.moveTo(light.x * PPM, light.y * PPM);
    for (const p of pts) shape.lineTo(p.x * PPM, p.y * PPM);
    shape.closePath();
    shape.fillPath();
  }

  // Debug / console hooks, also handy from the browser console:
  //   game.scene.getScene('Drive').setHour(21)
  setHour(hour) {
    this.hour = ((Number(hour) % 24) + 24) % 24;
    this.updateDayNight(0);
    return this.hour;
  }

  setDayCycle(on = true) {
    this.dayCycle = !!on;
    return this.dayCycle;
  }

  cycleHeadlights() {
    this.headlightsMode = this.headlightsMode === 'auto' ? 'on'
      : this.headlightsMode === 'on' ? 'off' : 'auto';
    this.message('HEADLIGHTS ' + this.headlightsMode.toUpperCase());
    this.updateDayNight(0);
    return this.headlightsMode;
  }

  // ---------- weather ----------

  // A screen-fixed overcast veil and one Graphics pass for every streak or
  // stone. Drops live in screen pixels (not world metres), so a shower keeps
  // the same density and speed at the 3x idle zoom and at the 1.25x race zoom.
  buildWeatherLayer() {
    this.weatherVeil = this.add.rectangle(640, 360, 1280, 720, 0x8fa3b8, 0)
      .setOrigin(0.5).setScrollFactor(0).setDepth(10.2);
    this.weatherG = this.add.graphics().setScrollFactor(0).setDepth(12);
    // Fixed pool: a heavier shower never grows the scene graph. Stones reuse
    // the same slots with a rounder, slower fall.
    this.weatherDrops = Array.from({ length: 170 }, () => ({
      x: Math.random() * 1280, y: Math.random() * 720,
      rate: 0.75 + Math.random() * 0.5, wobble: Math.random() * Math.PI * 2,
    }));
  }

  drawWeatherParticles(dt, time) {
    const g = this.weatherG;
    g.clear();
    const count = particleCount(this.weather);
    if (!count) return;
    const hail = this.weather.mode === 'hail';
    const a = Math.min(1, this.weather.intensity * 0.85);
    if (hail) {
      g.fillStyle(0xe8f4ff, a * 0.9);
      for (let i = 0; i < count; i++) {
        const d = this.weatherDrops[i];
        d.y += (430 + 180 * d.rate) * dt;
        d.x += (-90 + Math.sin(time * 0.003 + d.wobble) * 25) * dt;
        if (d.y > 730 || d.x < -10) { d.y = -10; d.x = Math.random() * 1300; }
        g.fillCircle(d.x, d.y, 1.4 + d.rate);
      }
    } else {
      g.lineStyle(1.4, 0xcfe4f5, a * 0.75);
      for (let i = 0; i < count; i++) {
        const d = this.weatherDrops[i];
        d.y += (820 + 260 * d.rate) * dt;
        d.x -= (150 + 90 * d.rate) * dt;
        if (d.y > 730 || d.x < -30) { d.y = -20; d.x = Math.random() * 1320; }
        g.beginPath();
        g.moveTo(d.x, d.y);
        g.lineTo(d.x - 9, d.y + 20 + 16 * d.rate);
        g.strokePath();
      }
    }
  }

  // Advance the model once per rendered frame, then pose the veil, particles,
  // HUD label and audio bed. Hail impacts add a small camera punch; the sound
  // gets the same impact count so the ticks match the visible storm.
  updateWeather(dt, time = this.time.now) {
    if (!this.weather) return;
    const hits = stepWeather(this.weather, dt);
    const tint = weatherTint(this.weather);
    const cam = this.cameras.main;
    const inv = 1 / cam.zoom;
    this.weatherVeil.setScale(inv).setFillStyle(tint.color, tint.veil);
    // Scroll-fixed graphics still zoom about the camera centre, so counter it
    // the same way positionHud() does for text before drawing screen pixels.
    this.weatherG.setScale(inv)
      .setPosition(cam.width * 0.5 * (1 - inv), cam.height * 0.5 * (1 - inv));
    this.drawWeatherParticles(dt, time);
    const label = weatherLabel(this.weather);
    if (this.weatherText && this.weatherText.text !== label) {
      this.weatherText.setText(label);
      this.weatherText.setColor(tint.text);
    }
    if (hits > 0) {
      this.cameras.main.shake(45, Math.min(0.0035, 0.0012 * this.weather.impactStrength));
    }
    this.weatherSound.update(dt, this.weather, hits);
  }

  // Debug / console hooks:
  //   game.scene.getScene('Drive').setWeather('rain')
  setWeather(mode) {
    this.weather.mode = normalizeWeather(mode);
    this.message('WEATHER · ' + weatherLabel(this.weather));
    this.updateWeather(0);
    return this.weather.mode;
  }

  cycleWeather() {
    this.weather.mode = nextWeather(this.weather.mode);
    return this.setWeather(this.weather.mode);
  }

  // Small moving details that make the countryside feel inhabited: birds,
  // chimney smoke and the windmill's turning sails. The lake's own ripples and
  // glints live in the water layer, below the car and the road paint.
  drawAmbient(time) {
    const g = this.ambientG, S = PPM, t = time * 0.001;
    g.clear();

    g.lineStyle(1.6, 0x33352e, 0.75);
    for (let f = 0; f < this.birdAnchors.length; f++) {
      const a = this.birdAnchors[f];
      const cx = a.x + Math.cos(t * (0.16 + f * 0.03) + f) * 32;
      const cy = a.y + Math.sin(t * (0.13 + f * 0.02) + f) * 24;
      const flap = Math.sin(t * 6 + f) * 0.5 + 0.5;
      for (let i = 0; i < 3; i++) {
        const bx = (cx + i * 2.2 - 2.2) * S;
        const by = (cy + Math.sin(t * 2 + i) * 1.2) * S;
        const w = (0.9 + flap * 0.5) * S;
        g.lineBetween(bx - w, by - w * 0.5, bx, by);
        g.lineBetween(bx, by, bx + w, by - w * 0.5);
      }
    }

    for (let i = 0; i < this.smokeSources.length; i++) {
      const s = this.smokeSources[i];
      for (let j = 0; j < 3; j++) {
        const ph = (t * 0.22 + j / 3 + i * 0.13) % 1;
        const x = (s.x + Math.sin(t * 0.8 + j + i) * ph * 2.2) * S;
        const y = (s.y - ph * 9) * S;
        g.fillStyle(0xe0dbcf, 0.28 * (1 - ph));
        g.fillCircle(x, y, (0.7 + ph * 2.2) * S);
      }
    }

    const wm = this.world.grid.landmarks.find((l) => l.type === 'windmill');
    if (wm) {
      const cx = wm.x * S, cy = wm.y * S, R = 9 * S, ang = t * 0.5;
      g.fillStyle(0xd8cdb4, 0.95);
      for (let k = 0; k < 4; k++) {
        const a = ang + (k * Math.PI) / 2;
        const perp = a + Math.PI / 2;
        const hw = 1.4 * S;
        g.fillTriangle(
          cx + Math.cos(perp) * hw, cy + Math.sin(perp) * hw,
          cx - Math.cos(perp) * hw, cy - Math.sin(perp) * hw,
          cx + Math.cos(a) * R, cy + Math.sin(a) * R
        );
      }
      g.fillStyle(0x4a4238, 1);
      g.fillCircle(cx, cy, 1.4 * S);
    }
  }

  // ---------- HUD ----------

  buildHud() {
    this.hudObjects = [];
    const hud = (o) => {
      o.baseX = o.x;
      o.baseY = o.y;
      this.hudObjects.push(o);
      return o.setScrollFactor(0).setDepth(20);
    };
    this.speedText = hud(this.add.text(36, 640, '0', { fontFamily: MONO, fontSize: '44px', fontStyle: 'bold', color: PAPER }));
    this.gearText = hud(this.add.text(150, 646, '1', { fontFamily: MONO, fontSize: '34px', fontStyle: 'bold', color: ACCENT }));
    // Only cars with a two-speed transfer case show the selected range; a
    // tracked vehicle uses the same slot to show which side is being clutched.
    this.rangeText = hud(this.add.text(150, 672, '', { fontFamily: MONO, fontSize: '12px', color: ACCENT }))
      .setVisible(!!this.variant?.physics?.transferCases || this.tracked);
    this.rpmFill = hud(this.add.rectangle(210, 662, 200, 10, 0xf1c40f).setOrigin(0, 0.5));
    this.surfaceText = hud(this.add.text(210, 686, '', { fontFamily: MONO, fontSize: '12px', color: GREEN }));
    this.engineText = hud(this.add.text(210, 706, '', { fontFamily: MONO, fontSize: '12px', color: ACCENT }));
    // Tire/brake telemetry only appears when a functional part is fitted.
    this.modsText = hud(this.add.text(210, 726, '', { fontFamily: MONO, fontSize: '12px', color: ACCENT }));
    this.zoneText = hud(this.add.text(36, 118, 'OPEN COUNTRYSIDE', { fontFamily: MONO, fontSize: '14px', color: DIM }));
    this.odometer = hud(this.add.text(36, 140, '0 m', { fontFamily: MONO, fontSize: '18px', fontStyle: 'bold', color: PAPER }));
    // Transient notices live with the other HUD readouts, not over the road.
    this.msgText = hud(this.add.text(36, 162, '', { fontFamily: MONO, fontSize: '14px', color: ACCENT }));
    this.placeText = hud(this.add.text(36, 186, '', { fontFamily: MONO, fontSize: '13px', color: '#5ad1ff' }));
    this.eventText = hud(this.add.text(36, 210, '', { fontFamily: MONO, fontSize: '12px', color: PAPER }));
    const rangeHint = this.tracked ? ' · clutch steering'
      : this.halftrack ? ' · G reducer'
        : this.variant?.physics?.transferCases ? ' · G range' : '';
    const shiftHint = this.variant?.automatic ? ' · S to R, Q to D at rest' : ' · E/Q shift';
    this.driveHint = 'WASD' + shiftHint + rangeHint + ' · SPACE handbrake'
      + (this.variant.physics?.nitro ? ' · N nitro' : '')
      + ' · L lights · K weather · H on foot · M map';
    this.hintText = hud(this.add.text(1244, 690, this.driveHint, { fontFamily: MONO, fontSize: '12px', color: DIM }).setOrigin(1, 0.5));
    this.lapText = hud(this.add.text(1244, 36, 'LAP 0 · -- · --', { fontFamily: MONO, fontSize: '14px', color: PAPER }).setOrigin(1, 0)).setVisible(false);
    this.minimapG = hud(this.add.graphics().setPosition(1040, 60));
    this.markerG = hud(this.add.graphics().setPosition(1040, 60));
    this.mapKey = null;
    this.minimapLabel = hud(this.add.text(1040, 236, '', { fontFamily: MONO, fontSize: '10px', color: DIM }));
    // Off-screen pointers are positioned from the marker graphics' zoom-
    // compensated transform in positionHud(), so they stay out of hudObjects.
    const edgeLabel = () => this.add.text(0, 0, '', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: PAPER,
    }).setScrollFactor(0).setDepth(21).setStroke('#0b0e13', 3).setVisible(false);
    this.edgeLabels = PLACES.map(edgeLabel);
    this.edgeObjectiveLabel = edgeLabel();
    this.edgeLabelSlots = [];
    this.fpsText = hud(this.add.text(36, 36, '', { fontFamily: MONO, fontSize: '14px', color: DIM }));
    // World clock: time, phase and (at night) a cool tint so it reads at a glance.
    this.clockText = hud(this.add.text(36, 62, '', { fontFamily: MONO, fontSize: '16px', fontStyle: 'bold', color: PAPER }));
    this.weatherText = hud(this.add.text(36, 84, '', { fontFamily: MONO, fontSize: '12px', color: DIM }));
  }

  // Liang–Barsky clip of a world-space segment to the visible map window.
  // The implementation is shared with the full-screen atlas.
  clipSegment(x1, y1, x2, y2, r) {
    return clipWorldSegment(x1, y1, x2, y2, r);
  }

  // M and the minimap click both open the full-screen atlas now. The tiny
  // panel keeps its contextual local/track view underneath.
  toggleMinimap() {
    this.openMap();
  }

  // The active goal is whatever the player is navigating to right now: an
  // event waypoint first, then the next lap checkpoint, then the start line.
  mapObjective() {
    if (this.taxi) {
      const target = this.taxiTarget();
      if (target) return { x: target.x, y: target.y, label: 'TAXI FARE', color: 0x8ad6ff };
    }
    // A barn rumor is the free-roam goal; an event or job takes over the map.
    if (this.barnSearch && !this.event && !this.job && !this.project && !this.recovery) {
      const b = this.barnSearch;
      return {
        x: b.door.x, y: b.door.y, color: 0xffb020,
        label: this.pendingWreck ? 'RECOVER THE WRECK' : 'BARN SEARCH',
      };
    }
    if ((this.delivery || this.sprint) && this.route) {
      const idx = this.delivery ? this.delivery.index : this.sprint.index;
      const wp = this.route.waypoints[idx];
      if (wp) return { x: wp[0], y: wp[1], label: 'ACTIVE WAYPOINT', color: 0xffb020 };
    } else if (this.hasStarted && this.track.cps[this.nextCp]) {
      const cp = this.track.cps[this.nextCp];
      return { x: cp.x, y: cp.y, label: 'NEXT CHECKPOINT', color: 0xf1c40f };
    }
    const st = this.track.start;
    return { x: st.x, y: st.y, label: 'START / FINISH', color: 0xe8e0cf };
  }

  // Pause the drive and mute its audio exactly like the pause menu: the world
  // stays put under the survey and the lap timer is corrected on return.
  openMap() {
    if (this.scene.isPaused() || this.scene.isActive('Map') || this.scene.isActive('Pause')) return;
    const p = this.onFoot ? this.walker : this.car;
    this.pauseStarted = performance.now();
    this.setAudioMuted(true);
    this.scene.pause();
    this.scene.launch('Map', {
      source: 'Drive',
      player: { x: p.x, y: p.y, heading: p.heading, onFoot: this.onFoot },
      objective: this.mapObjective(),
      search: this.barnSearch && !this.event && !this.job && !this.project && !this.recovery
        ? {
          x: this.barnSearch.door.x, y: this.barnSearch.door.y,
          radius: BARN_SEARCH_RADIUS,
          name: (this.pendingWreck ? 'RECOVERY · ' : '') + this.barnSearch.name,
          zone: this.barnSearch.zone,
        }
        : null,
      traffic: this.traffic?.enabled ? this.traffic.cars.map((c) => ({ x: c.x, y: c.y })) : [],
      car: this.variant?.name ?? '',
      zone: zoneAt(this.world, p.x, p.y),
    });
  }

  onStartLine() {
    if (this.hasStarted) return;
    this.hasStarted = true;
    this.lapText.setVisible(true);
    this.minimapPrev = 'track';
    if (this.minimapMode !== 'world') this.minimapMode = 'track';
    this.drawMinimap();
    this.message('LAP TIMING STARTED');
  }

  checkStartLine() {
    const { along, across } = startLineOffset(this.track, this.car.x, this.car.y);
    const side = Math.sign(along);
    if (this.startSide !== null && side !== 0 && side !== this.startSide
      && Math.abs(across) <= this.track.width / 2 + 1) this.onStartLine();
    if (side !== 0) this.startSide = side;
  }

  // The car marker moves every frame; the map beneath it only needs rebuilding
  // when the window shifts a few metres or the view/checkpoint changes.
  drawMinimap() {
    const mode = this.minimapMode, pad = MINI_PAD;
    // The marker follows whoever is being controlled — walker on foot, car
    // behind the wheel. The map underneath is identical in both modes.
    const p = this.onFoot ? this.walker : this.car;
    let view;
    if (mode === 'local') {
      const span = 72, halfY = span * MINI_H / MINI_W;
      view = { minX: p.x - span, maxX: p.x + span, minY: p.y - halfY, maxY: p.y + halfY };
    } else {
      view = mode === 'world' ? WORLD : this.track.bounds;
    }
    const key = [mode, Math.round(view.minX / 4), Math.round(view.minY / 4), this.nextCp].join(':');
    if (key !== this.mapKey) {
      this.mapKey = key;
      this.mapView = view;
      this.drawMinimapMap(view, mode, pad);
    }

    const v = this.mapView;
    const s = Math.min(MINI_W / (v.maxX - v.minX), MINI_H / (v.maxY - v.minY));
    const ox = pad + (MINI_W - (v.maxX - v.minX) * s) / 2;
    const oy = pad + (MINI_H - (v.maxY - v.minY) * s) / 2;
    const m = this.markerG;
    m.clear();
    if (p.x >= v.minX && p.x <= v.maxX && p.y >= v.minY && p.y <= v.maxY) {
      const cx = ox + (p.x - v.minX) * s, cy = oy + (p.y - v.minY) * s;
      m.fillStyle(this.onFoot ? 0xf1c40f : 0xc0392b, 1);
      m.fillCircle(cx, cy, 3);
      m.lineStyle(1.5, this.onFoot ? 0xf1c40f : 0xc0392b, 1);
      m.lineBetween(cx, cy, cx + Math.cos(p.heading) * 10, cy + Math.sin(p.heading) * 10);
    }
    // Traffic dots cost one fillCircle per car on the marker layer (a dozenish).
    if (this.traffic?.enabled) {
      m.fillStyle(0xd8d0bb, 0.8);
      for (const c of this.traffic.cars) {
        if (c.x < v.minX || c.x > v.maxX || c.y < v.minY || c.y > v.maxY) continue;
        m.fillCircle(ox + (c.x - v.minX) * s, oy + (c.y - v.minY) * s, 2);
      }
    }
    // The three businesses stay visible whenever the village is on the map.
    for (const p of PLACES) {
      if (p.door.x < v.minX || p.door.x > v.maxX || p.door.y < v.minY || p.door.y > v.maxY) continue;
      const cx = ox + (p.door.x - v.minX) * s, cy = oy + (p.door.y - v.minY) * s;
      m.fillStyle(p.marker, 1);
      m.fillRect(cx - 3, cy - 3, 6, 6);
    }
    // The active barn rumor gets a single amber dot; its search circle lives
    // on the full atlas, where the whole 70 m radius fits.
    if (this.barnSearch && !this.event && !this.job && !this.project && !this.recovery) {
      const b = this.barnSearch;
      if (b.door.x >= v.minX && b.door.x <= v.maxX && b.door.y >= v.minY && b.door.y <= v.maxY) {
        const cx = ox + (b.door.x - v.minX) * s, cy = oy + (b.door.y - v.minY) * s;
        m.fillStyle(0xffb020, 1);
        m.fillCircle(cx, cy, 5);
        m.fillStyle(0x0b0e13, 1);
        m.fillCircle(cx, cy, 2);
      }
    }
    // Taxi: the current fare target, in the same blue as the atlas objective.
    if (this.taxi) {
      const target = this.taxiTarget();
      if (target && target.x >= v.minX && target.x <= v.maxX
        && target.y >= v.minY && target.y <= v.maxY) {
        m.fillStyle(0x8ad6ff, 1);
        m.fillCircle(ox + (target.x - v.minX) * s, oy + (target.y - v.minY) * s, 5);
      }
    }
    // Point-to-point guidance: the active waypoint is bright, the rest grey.
    if ((this.delivery || this.sprint) && this.route) {
      const activeIndex = this.delivery ? this.delivery.index : this.sprint.index;
      this.route.waypoints.forEach(([wx, wy], i) => {
        if (wx < v.minX || wx > v.maxX || wy < v.minY || wy > v.maxY) return;
        const active = i === activeIndex;
        m.fillStyle(active ? 0xffb020 : 0x8492a6, active ? 1 : 0.6);
        m.fillCircle(ox + (wx - v.minX) * s, oy + (wy - v.minY) * s, active ? 5 : 3);
      });
    }
    // Off-screen objectives and businesses get a chevron pinned to the panel
    // edge, pointing the way. Checkpoints outrank shops; a crowded edge drops
    // the lower-priority/farther marker. In world mode everything is on-screen.
    this.edgeLabelSlots = [];
    for (const label of [...this.edgeLabels, this.edgeObjectiveLabel]) label.setVisible(false);
    if (mode !== 'world') {
      const actor = this.onFoot ? this.walker : this.car;
      const targets = [];
      const add = (x, y, icon, color, labelObj, priority) => {
        targets.push({
          x, y, icon, color, labelObj, priority,
          tx: ox + (x - v.minX) * s, ty: oy + (y - v.minY) * s,
          d: Math.hypot(x - actor.x, y - actor.y),
        });
      };
      if (this.taxi) {
        const target = this.taxiTarget();
        if (target) add(target.x, target.y, 'TAXI', 0x8ad6ff, this.edgeObjectiveLabel, 0);
      } else if ((this.delivery || this.sprint) && this.route) {
        const idx = this.delivery ? this.delivery.index : this.sprint.index;
        const wp = this.route.waypoints[idx];
        if (wp) add(wp[0], wp[1], 'WP', 0xffb020, this.edgeObjectiveLabel, 0);
      } else if (this.barnSearch && !this.event && !this.job) {
        const b = this.barnSearch;
        add(b.door.x, b.door.y, this.pendingWreck ? 'WRECK' : 'BARN', 0xffb020, this.edgeObjectiveLabel, 0);
      } else if (this.hasStarted && this.track.cps[this.nextCp]) {
        const cp = this.track.cps[this.nextCp];
        add(cp.x, cp.y, 'CP', 0xf1c40f, this.edgeObjectiveLabel, 0);
      }
      PLACES.forEach((place, i) => {
        add(place.door.x, place.door.y, place.icon, place.marker, this.edgeLabels[i], 1);
      });
      const box = { x: 0, y: 0, w: MINI_W + pad * 2, h: MINI_H + pad * 2 };
      for (const e of edgeMarkers(targets, box)) {
        const t = e.target, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
        const label = t.labelObj;
        label.setText(t.icon + ' ' + formatDistance(t.d)).setColor(hexColor(t.color)).setVisible(true);
        if (Math.abs(cos) > Math.abs(sin)) {
          label.setOrigin(cos > 0 ? 1 : 0, 0.5);
          label.lx = e.x - cos * 10; label.ly = e.y;
        } else {
          label.setOrigin(0.5, sin > 0 ? 1 : 0);
          label.lx = e.x; label.ly = e.y - sin * 10;
        }
        this.edgeLabelSlots.push({ label, lx: label.lx, ly: label.ly });
        const r = 6;
        m.fillStyle(0x0b0e13, 0.9);
        m.fillCircle(e.x, e.y, r + 2);
        m.fillStyle(t.color, 1);
        m.fillTriangle(
          e.x + cos * r, e.y + sin * r,
          e.x - cos * r * 0.5 - sin * r * 0.7, e.y - sin * r * 0.5 + cos * r * 0.7,
          e.x - cos * r * 0.5 + sin * r * 0.7, e.y - sin * r * 0.5 - cos * r * 0.7
        );
      }
    }
    this.minimapLabel.setText(
      mode === 'track' ? 'TRACK · CLICK FOR ATLAS' : 'SURROUNDINGS · CLICK FOR ATLAS');
  }

  drawMinimapMap(view, mode, pad) {
    const g = this.minimapG;
    g.clear();
    g.fillStyle(0x1a1712, 0.88);
    g.fillRoundedRect(0, 0, MINI_W + pad * 2, MINI_H + pad * 2, 4);
    const s = Math.min(MINI_W / (view.maxX - view.minX), MINI_H / (view.maxY - view.minY));
    const ox = pad + (MINI_W - (view.maxX - view.minX) * s) / 2;
    const oy = pad + (MINI_H - (view.maxY - view.minY) * s) / 2;
    const px = (x) => ox + (x - view.minX) * s;
    const py = (y) => oy + (y - view.minY) * s;
    const line = (x1, y1, x2, y2) => {
      const c = this.clipSegment(x1, y1, x2, y2, view);
      if (c) g.lineBetween(px(c[0]), py(c[1]), px(c[2]), py(c[3]));
    };
    const overlaps = (b) => b.maxX >= view.minX && b.minX <= view.maxX && b.maxY >= view.minY && b.minY <= view.maxY;
    const inside = (b) => b.minX >= view.minX && b.maxX <= view.maxX && b.minY >= view.minY && b.maxY <= view.maxY;

    // Highways read brightest and thickest, dirt tracks thinner and warmer.
    const miniStyle = {
      grid: [mode === 'local' ? 2 : 2.5, 0x9f9370],
      // The airfield access road is a polyline feature with kind 'road', not
      // a grid arm — without this entry it is invisible on the map.
      road: [mode === 'local' ? 2 : 2.5, 0x9f9370],
      city: [mode === 'local' ? 1.8 : 2.2, 0x9f9370],
      shortcut: [mode === 'local' ? 2 : 2.5, 0x9f9370],
      ramp: [mode === 'local' ? 1.8 : 2, 0xb0a37c],
      highway: [mode === 'local' ? 3.4 : 3.8, 0xa8a89e],
      motorway: [mode === 'local' ? 3.4 : 3.8, 0xa8a89e],
      trunk: [mode === 'local' ? 2.6 : 3, 0xa89a78],
      dirt: [mode === 'local' ? 1.6 : 1.8, 0xa07c4f],
      runway: [mode === 'local' ? 3.4 : 4, 0xc9cdc4],
      apron: [mode === 'local' ? 3 : 3.6, 0x9aa39a],
    };
    // Group the visible segments once. Scanning the whole 50k-segment network
    // once per road kind made the minimap the hottest thing in the frame.
    const visible = segmentsInBox(view.minX, view.minY, view.maxX, view.maxY);
    const step = visible.length > 5000 ? Math.ceil(visible.length / 5000) : 1;
    const byKind = new Map();
    for (let i = 0; i < visible.length; i += step) {
      const seg = visible[i];
      let bucket = byKind.get(seg.kind);
      if (!bucket) byKind.set(seg.kind, bucket = []);
      bucket.push(seg);
    }
    for (const [kind, [w, color]] of Object.entries(miniStyle)) {
      const bucket = byKind.get(kind);
      if (!bucket) continue;
      g.lineStyle(w, color, 0.85);
      for (const seg of bucket) line(seg.x1, seg.y1, seg.x2, seg.y2);
    }
    for (const rb of ROUNDABOUTS) {
      // An off-view circle still strokes a stray ring at its projected spot,
      // which lands outside the panel entirely in local mode. Cull it like the
      // village and lake tints instead of letting it leak onto the screen.
      const pad = rb.width / 2;
      if (!inside({ minX: rb.cx - rb.r - pad, maxX: rb.cx + rb.r + pad,
        minY: rb.cy - rb.r - pad, maxY: rb.cy + rb.r + pad })) continue;
      const R = rb.r * s;
      if (R < 1) continue;
      g.lineStyle(mode === 'local' ? 2 : 2.5, 0x9f9370, 0.9);
      g.strokeCircle(px(rb.cx), py(rb.cy), R);
    }
    if (inside(VILLAGE)) {
      g.fillStyle(0x6d5c45, 0.7);
      g.fillRect(px(VILLAGE.minX), py(VILLAGE.minY),
        (VILLAGE.maxX - VILLAGE.minX) * s, (VILLAGE.maxY - VILLAGE.minY) * s);
    }
    const lake = { minX: LAKE.cx - LAKE.rx, maxX: LAKE.cx + LAKE.rx, minY: LAKE.cy - LAKE.ry, maxY: LAKE.cy + LAKE.ry };
    if (inside(lake)) {
      g.fillStyle(0x2c4a5a, 0.9);
      g.fillEllipse(px(LAKE.cx), py(LAKE.cy), LAKE.rx * 2 * s, LAKE.ry * 2 * s);
    }

    // Test ring and its start/finish stripe.
    if (overlaps(this.track.bounds)) {
      const pts = this.track.pts;
      g.lineStyle(mode === 'local' ? 2.5 : 2, 0x5d5d5b, 1);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        line(a[0], a[1], b[0], b[1]);
      }
      const st = this.track.start, half = this.track.width / 2;
      g.lineStyle(2, 0xe8e0cf, 1);
      line(st.x - Math.sin(st.heading) * half, st.y + Math.cos(st.heading) * half,
        st.x + Math.sin(st.heading) * half, st.y - Math.cos(st.heading) * half);
    }
    if (this.hasStarted && mode === 'track') {
      const cp = this.track.cps[this.nextCp];
      if (cp) { g.fillStyle(0xf1c40f, 1); g.fillCircle(px(cp.x), py(cp.y), 4); }
    }
  }

  // scrollFactor(0) pins objects to the camera, but zoom still scales them
  // around the viewport centre — counter both so the HUD stays in place.
  positionHud() {
    const cam = this.cameras.main;
    const z = cam.zoom;
    for (const o of this.hudObjects) {
      o.setScale(1 / z);
      o.x = cam.width / 2 + (o.baseX - cam.width / 2) / z;
      o.y = cam.height / 2 + (o.baseY - cam.height / 2) / z;
    }
    // Edge labels follow the marker graphics rather than the fixed HUD grid.
    // Draw stores panel-local coordinates; applying the same transform here
    // keeps them aligned through the camera zoom that changes after drawing.
    const g = this.minimapG;
    for (const s of this.edgeLabelSlots ?? []) {
      s.label.x = g.x + s.lx * g.scaleX;
      s.label.y = g.y + s.ly * g.scaleY;
      s.label.setScale(g.scaleX);
    }
  }

  message(txt) {
    this.msgText.setText(txt).setAlpha(1);
    this.tweens.add({ targets: this.msgText, alpha: 0, delay: 2000, duration: 700 });
  }

  updateEngineHud(held) {
    const e = this.engine;
    let text = '', color = ACCENT;
    if (this.car.hybrid) {
      const h = this.car.hybrid;
      const soc = Math.round(h.soc * 100) + '%';
      if (h.batteryElectric) {
        text = (h.regenLoad > 0.05 ? 'REGEN · BATTERY ' : 'MOTOR · BATTERY ') + soc;
        if (h.soc <= h.cfg.socMin + 0.01) { text = 'BATTERY DEPLETED · ' + soc; color = '#c0392b'; }
      } else {
        text = h.engineOn
          ? (h.charging ? 'ENGINE ON · CHARGING ' : 'ENGINE ON · ') + soc
          : (this.manualCranking ? 'CRANKING — HOLD Y' : 'EV MODE') + ' · ' + soc;
        color = h.regenLoad > 0.05 ? GREEN : h.engineOn ? ACCENT : '#2f9e8f';
      }
      this.engineText.setText(text).setColor(color);
      return;
    }
    if (e.flooded) {
      text = 'FLOODED — HOLD W WHILE CRANKING'; color = '#c0392b';
    } else if (this.manualCranking) {
      const left = Math.max(0, e.crankNeed - held);
      text = 'CRANKING ' + Math.round(e.crankRpm) + ' rpm · ' + left.toFixed(1) + 's TO CATCH';
    } else if (!e.running) {
      text = 'ENGINE OFF — HOLD Y TO CRANK';
    } else if (e.choke > 0.05) {
      text = 'COLD START · CHOKE ' + Math.round(e.choke * 100) + '% · C TO PUSH IN';
    } else if (e.glow > 0.05) {
      text = 'GLOW PLUGS · ' + Math.round(e.glow * 100) + '%';
    } else if (e.temp < 0.98) {
      text = 'WARMING UP · ' + Math.round(e.temp * 100) + '%';
    }
    this.engineText.setText(text).setColor(color);
  }

  // Rich mixture makes visible exhaust: white smoke while cranking and on a
  // cold fast idle, soot when flooded, fading as the engine warms up.
  drawExhaust(dt) {
    const e = this.engine;
    const g = this.exhaustG;
    g.clear();
    const rich = e.smokeRichness();
    const active = this.manualCranking || e.running;
    const rate = !active ? 0 : e.flooded ? 20 : this.manualCranking ? 15
      : 4 * (0.4 + rich);
    this.exhaustTimer += dt * rate;
    const back = (this.car.b ?? this.car.halfContact ?? 0.6) + 0.35;
    while (this.exhaustTimer >= 1) {
      this.exhaustTimer -= 1;
      const cos = Math.cos(this.car.heading), sin = Math.sin(this.car.heading);
      const drift = 0.3 + Math.random() * 0.5;
      this.exhaustPuffs.push({
        x: this.car.x - cos * back + (Math.random() - 0.5) * 0.3,
        y: this.car.y - sin * back + (Math.random() - 0.5) * 0.3,
        vx: -cos * drift + (Math.random() - 0.5) * 0.5,
        vy: -sin * drift + (Math.random() - 0.5) * 0.5,
        age: 0, life: 0.9 + Math.random() * 0.7,
        size: 0.12 + Math.random() * 0.12 + rich * 0.1,
        dark: rich > 0.6,
      });
    }
    if (this.exhaustPuffs.length > 120) this.exhaustPuffs.splice(0, this.exhaustPuffs.length - 120);
    const S = PPM;
    for (let i = this.exhaustPuffs.length - 1; i >= 0; i--) {
      const p = this.exhaustPuffs[i];
      p.age += dt;
      if (p.age >= p.life) { this.exhaustPuffs.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.age / p.life;
      g.fillStyle(p.dark ? 0x1a1714 : 0xd8d2c6, (1 - f) * (p.dark ? 0.5 : 0.34));
      g.fillCircle(p.x * S, p.y * S, (p.size + f * 0.45) * S);
    }
  }

  bindInput() {
    // The pause overlay owns its own scene. A paused Drive must ignore driving
    // keys entirely, or a tap behind the menu still shifts or cranks the car.
    const onKey = (event, fn) => this.input.keyboard.on(event, (...args) => {
      if (this.scene.isPaused() || this.scene.isActive('Pause') || this.scene.isActive('Map')) return;
      fn(...args);
    });
    const interactive = () => !this.scene.isPaused() && !this.scene.isActive('Pause')
      && !this.scene.isActive('Map');
    // Hit-test the minimap in screen space: Phaser's object hit test does not
    // follow a scrollFactor(0) graphic whose scale is compensated for zoom.
    this.input.on('pointerdown', (pointer) => {
      if (!interactive()) return;
      const g = this.minimapG;
      const w = (MINI_W + MINI_PAD * 2) * g.scaleX;
      const h = (MINI_H + MINI_PAD * 2) * g.scaleY;
      if (pointer.x >= g.x && pointer.x <= g.x + w && pointer.y >= g.y && pointer.y <= g.y + h) {
        this.toggleMinimap();
      }
    });
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,Q,G,P,SPACE,R,Z,ESC,Y,C,H,N,SHIFT');
    onKey('keydown-E', () => {
      if (this.tryEnterPlace()) return;
      if (!this.onFoot) this.shiftGear(1);
    });
    onKey('keydown-P', () => this.tryTowAction());
    onKey('keydown-Z', () => this.resetTow());
    onKey('keydown-Q', () => { if (!this.onFoot) this.shiftGear(-1); });
    // Transfer case: high for the road, low for crawling. A ratio change
    // snaps the driveline, so it gets the same little gear-change audio dip.
    onKey('keydown-G', () => {
      if (this.onFoot) return;
      const range = this.car.toggleRange();
      if (range === null || range === undefined) return;
      this.engine.shift();
      this.message('TRANSFER CASE ' + (range === 0 ? 'HIGH 1:1'
        : 'LOW ' + this.car.rangeRatio().toFixed(3) + ':1'));
    });
    onKey('keydown-S', () => { if (!this.onFoot) this.engageReverseAtRest(); });
    onKey('keydown-DOWN', () => { if (!this.onFoot) this.engageReverseAtRest(); });
    // H is the convenient toggle: hop out beside the car, hop back in where
    // you're standing. R on foot is a shortcut back to the car.
    onKey('keydown-H', () => this.toggleWalk());
    onKey('keydown-R', () => { if (this.onFoot) this.toggleWalk(); else this.reset(); });
    onKey('keydown-M', () => this.toggleMinimap());
    onKey('keydown-T', () => this.setTraffic(!this.traffic?.enabled));
    onKey('keydown-L', () => this.cycleHeadlights());
    onKey('keydown-K', () => this.cycleWeather());
    onKey('keydown-F', () => this.fpsText.setVisible(!this.fpsText.visible));
    // ESC opens the overlay; closing it belongs to PauseScene, so a held key
    // must not immediately reopen the menu on the same press.
    this.input.keyboard.on('keydown-ESC', (e) => {
      if (e?.repeat || !interactive()) return;
      this.openPause();
    });
    // Hold Y to turn the starter; no drive torque until the engine catches.
    onKey('keydown-Y', () => {
      if (this.onFoot) return; // the car is parked; no cranking from the pavement
      if (this.engine.electricOnly) return; // nothing to crank on a battery-electric car
      if (this.engine.running || this.manualCranking) return;
      if (!this.engine.beginCrank()) return;
      this.manualCranking = true;
      this.crankStart = this.time.now;
      this.message('CRANKING — HOLD Y...');
    });
    onKey('keyup-Y', () => {
      if (!this.manualCranking) return;
      const held = (this.time.now - this.crankStart) / 1000;
      this.manualCranking = false;
      const result = this.engine.endCrank(this.engine.canCatch(held));
      this.message(result === 'caught' ? 'ENGINE RUNNING — HAVE FUN'
        : result === 'flooded' ? 'FLOODED — HOLD W WHILE CRANKING'
          : 'TOO SHORT — HOLD Y LONGER');
    });
    // Push the choke knob in to lean off a cold fast idle.
    onKey('keydown-C', () => {
      if (this.onFoot) return this.cycleWalkerColor('torso');
      if (!this.engine.running || this.engine.choke <= 0.01) return;
      this.engine.pushChoke(0.5);
      this.message('CHOKE ' + Math.round(this.engine.choke * 100) + '%');
    });
    // V is only bound on foot; in the car it would have no meaning.
    onKey('keydown-V', () => { if (this.onFoot) this.cycleWalkerColor('legs'); });
  }

  setAutopilot(on = true) {
    this.autopilot.enabled = !!on;
    return this.autopilot.enabled;
  }

  shiftGear(dir) {
    const from = this.car.gear;
    const result = this.car.shift(dir);
    if (result === 'grind') {
      this.engine.grind();
      const reverse = (from === 1 && dir < 0);
      this.message(reverse ? 'CRUNCH — reverse is unsynchronized'
        : 'CRUNCH — 1st is unsynchronized');
    } else if (result === 'ok') {
      this.engine.shift();
    } else if (result === 'none' && dir < 0 && this.car.noReverse
      && this.car.gear === 1 && this.car.speed < 1) {
      this.message('NO REVERSE GEAR'); // say why nothing happened
    }
    return result;
  }

  // Brake pedal selects reverse when the car is already at a standstill.
  // A car with no reverse gear just stays in first; nothing to engage.
  engageReverseAtRest() {
    if (!this.car.noReverse && this.car.gear === 1 && this.car.speed < 1) this.shiftGear(-1);
  }

  readInput() {
    // Developer console owns the keyboard while it is open.
    if (devConsole.isOpen) return { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
    const k = this.keys;
    return {
      throttle: (k.W.isDown || k.UP.isDown) ? 1 : 0,
      brake: (k.S.isDown || k.DOWN.isDown) ? 1 : 0,
      steer: ((k.D.isDown || k.RIGHT.isDown) ? 1 : 0) - ((k.A.isDown || k.LEFT.isDown) ? 1 : 0),
      handbrake: k.SPACE.isDown,
      nitro: k.N.isDown,
    };
  }

  // Developer-console teleport: drop the car at an exact pose (not snapped to
  // the road) and make sure swept checks don't treat the jump as a hit.
  teleport(x, y, heading = this.car.heading) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(heading)) {
      throw new Error('teleport needs finite x, y and heading');
    }
    this.car.reset({ x, y, heading });
    this.settleOnGround();
    this._prevCarX = this.car.x; // a teleport must not register as a swept hit
    this._prevCarY = this.car.y;
    this._prevHeading = this.car.heading;
    this._trafficContact = false;
    this._trafficGrade = -1;
    this.lapActive = false;
    this.nextCp = 1;
    this.startSide = null; // teleport: don't treat the jump as a line crossing
    return { x: this.car.x, y: this.car.y, heading: this.car.heading };
  }

  reset() {
    const pose = nearestRoadPose(this.world, this.car.x, this.car.y, this.car.heading) ?? { x: this.car.x, y: this.car.y, heading: this.car.heading };
    this.car.reset(pose);
    this.settleOnGround();
    this._prevCarX = this.car.x; // a teleport must not register as a swept hit
    this._prevCarY = this.car.y;
    this._prevHeading = this.car.heading;
    this.lapActive = false;
    this.nextCp = 1;
    this.startSide = null; // teleport: don't treat the jump as a line crossing
  }

  update(time, delta) {
    if (this.scene.isPaused()) return;
    if (this.eventRestartPending) {
      this.eventRestartPending = false;
      this.car.reset(this.taxi
        ? { ...jobLocationById(this.jobLocation).door, heading: 0 }
        : this.delivery
        ? { x: this.route.from.x, y: this.route.from.y, heading: 0 }
        : this.sprint
          ? {
            x: this.route.from.x, y: this.route.from.y,
            heading: Math.atan2(this.route.waypoints[0][1] - this.route.from.y,
              this.route.waypoints[0][0] - this.route.from.x),
          }
          : this.track.start);
      this.settleOnGround();
      this._prevCarX = this.car.x;
      this._prevCarY = this.car.y;
      this._prevHeading = this.car.heading;
      this.lapStart = time;
      this.telemetry.laps = 0;
      this.telemetry.last = null;
      this.telemetry.best = null;
    }
    const raw = Math.min(0.05, delta / 1000);
    // A hard hit dips simulation time for a couple of frames, without touching
    // wall-clock timers (messages, signal blink, particles use raw time).
    const dt = this.hitStop > 0 ? raw * 0.25 : raw;
    if (this.hitStop > 0) this.hitStop = Math.max(0, this.hitStop - raw);
    const fxDecay = Math.exp(-9 * raw);
    this.impactZoom *= fxDecay;
    this.impactNudgeX *= fxDecay;
    this.impactNudgeY *= fxDecay;
    this._trafficScrape = 0;
    // On foot the car stays parked; a dedicated loop drives the humie through
    // the same world, camera and HUD without touching any drivetrain state.
    if (this.onFoot) {
      this.crashSound.update(raw, 0);
      return this.updateWalk(time, dt, delta);
    }
    this.setSoundDistance(this.car.x, this.car.y); // back in the saddle: full volume
    this.updatePlacePrompt(this.car.x, this.car.y);
    const crankHeld = this.manualCranking ? (this.time.now - this.crankStart) / 1000 : 0;
    if (this.manualCranking && this.engine.flooded && !this.floodNoted) {
      this.floodNoted = true;
      this.message('FLOODED — HOLD W TO CLEAR');
    }
    if (!this.manualCranking) this.floodNoted = false;
    // The engine catches while the key is still held down.
    if (this.manualCranking && this.engine.canCatch(crankHeld)) {
      this.manualCranking = false;
      this.engine.endCrank(true);
      this.message('ENGINE RUNNING — HAVE FUN');
    }
    let input = this.autopilot.enabled ? this.autopilot.drive(this.car) : this.readInput();
    // A dead engine makes no torque, but the throttle still clears a flood
    // while the starter is turning — hold W with Y to clear a wet engine.
    // Hybrids are the exception: a shut-off engine is normal EV operation and
    // the motor still drives the wheels.
    if (!this.variant.hybrid && !this.engine.running) {
      if (this.manualCranking) this.engine.setCrankThrottle(input.throttle > 0.1);
      input = { ...input, throttle: 0 };
    }
    // A rough runner drops cylinders: short misfire windows cut the throttle
    // and shake the car, on top of the already shrunken torque curve.
    if (this.roughEngine && this.engine.running && !this.eventDone) {
      this.misfireTimer -= dt;
      if (this.misfireTimer <= 0) {
        this.misfireTimer = 1.0 + Math.random() * 1.8;
        this.misfireHold = 0.2 + Math.random() * 0.3;
        this.cameras.main.shake(40, 0.0015);
      }
      if (this.misfireHold > 0) {
        this.misfireHold -= dt;
        input = { ...input, throttle: input.throttle * 0.05 };
      }
    }

    const baseSurface = surfaceAt(this.world, this.car.x, this.car.y);
    let surface = baseSurface;
    this.drawRoads();
    this.setChunkVisible();
    this.drawAmbient(time);
    this.updateTraffic(dt, this.car);
    this.collideTrafficScenery();
    this.trafficSound.update(dt, this.traffic?.enabled ? this.traffic.cars : [], this.car);
    const sub = dt / 8;
    for (let i = 0; i < 8; i++) {
      // Resolve the surface per substep. A deck above the wheels but inside
      // the car's height is a ceiling to hit, not a surface to climb onto.
      const { ground, ceiling } = groundAndCeiling(
        this.car.x, this.car.y, this.car.elev.z, this.vehicleHeight, this.bodyR);
      surface = elevatedSurface(baseSurface, ground);
      surface = weatherSurface(surface, this.weather, this._weatherSurface);
      this.car.step(sub, input, surface, ground);
      if (ceiling) {
        const clearance = ceiling.z - this.vehicleHeight;
        if (this.car.elev.z > clearance) {
          this.car.elev.z = Math.max(ground.z, clearance);
          this.car.elev.vz = Math.min(0, this.car.elev.vz);
        }
        if (this.ceilingCooldown <= 0 && this.car.speed > 3) {
          this.ceilingCooldown = 0.6;
          this.car.vx *= 0.55; this.car.vy *= 0.55;
          this.car.speed *= 0.55;
          this.cameras.main.shake(90, 0.004);
          this.noteDeliveryImpact(2);
        }
      }
      this.ceilingCooldown = Math.max(0, this.ceilingCooldown - sub);
      this.collide();
      this.hatchBump(ground);
    }
    // Landing is a one-shot per frame: a hard touchdown punches the camera and
    // rattles any roof cargo, tying the ramp jumps into the delivery system.
    if (this.car.elev.justLanded) {
      const impact = this.car.elev.landing;
      if (impact > 1.5) {
        this.cameras.main.shake(Math.min(180, 60 + impact * 12), Math.min(0.008, impact * 0.001));
        if (impact > 4) this.noteDeliveryImpact(impact > 8 ? 3 : 2);
      }
    }
    this.collideTraffic(); // one cheap pass per frame, not one per substep
    this.crashSound.update(raw, this._trafficScrape);
    // Contact noise follows the same slip and surface the physics used. Wheels
    // report slip angles; tracks report per-track force utilisation and the
    // state of their steering clutches.
    const contactState = {
      speed: this.car.speed,
      slipF: this.car.slipF,
      slipR: this.car.slipR,
      slipL: this.car.trackSlipL,
      steer: this.car.steer,
      steerBrake: this.car.steerBrake,
      pivot: this.car.pivot,
      wheelspin: this.car.wheelspin,
      handbrake: !!input.handbrake,
      surface,
    };
    for (const sound of this.contactSounds) sound.update(dt, contactState);
    this.telemetry.distance += Math.max(0, this.car.speed) * dt;
    this.telemetry.maxSpeed = Math.max(this.telemetry.maxSpeed, this.car.speed);
    if (this.taxi && !this.eventDone) {
      const accel = (this.car.speed - (this._taxiPrevSpeed ?? this.car.speed)) / (dt || 1);
      const dh = Math.atan2(
        Math.sin(this.car.heading - (this._taxiPrevHeading ?? this.car.heading)),
        Math.cos(this.car.heading - (this._taxiPrevHeading ?? this.car.heading))
      );
      const lateral = Math.abs(dh) / (dt || 1) * this.car.speed;
      this._taxiPrevSpeed = this.car.speed;
      this._taxiPrevHeading = this.car.heading;
      this.updateTaxi(dt, surface, accel, lateral);
      this.updateTaxiPassenger(dt);
    }
    if (this.delivery && !this.eventDone) {
      this.delivery.time += dt;
      const next = advanceWaypoint(this.route, this.delivery.index, this.car.x, this.car.y);
      if (next !== this.delivery.index) {
        this.delivery.index = next;
        if (next >= this.route.waypoints.length) this.finishDelivery();
        else this.message('WAYPOINT ' + next + ' / ' + this.route.waypoints.length);
      }
    }
    if (this.sprint && !this.eventDone) {
      this.sprint.time += dt;
      const next = advanceWaypoint(this.route, this.sprint.index, this.car.x, this.car.y);
      if (next !== this.sprint.index) {
        this.sprint.index = next;
        if (next >= this.route.waypoints.length) this.finishSprint();
      }
    }
    const onTrack = surface.kind === 'ring'
      || (this.event?.track && this.event.track !== 'ring'
        && nearestOnTrack(this.track, this.car.x, this.car.y).dist < this.track.width / 2);
    if (onTrack) this.lapActive = true;
    // A career lap always counts once the checkpoints are complete: drifting
    // onto the runoff already costs time through lower grip. Free roam keeps
    // strict invalid-lap handling for the personal best.
    if (!onTrack && this.lapActive && !this.event) this.lapInvalid = true;

    const cp = this.track.cps[this.nextCp];
    if (cp && Math.hypot(this.car.x - cp.x, this.car.y - cp.y) < this.track.width) {
      if (this.nextCp === 0) {
        if (!this.delivery && countsAsLap(
          { active: this.lapActive, invalid: this.lapInvalid },
          this.event
        )) {
          this.telemetry.laps++;
          this.telemetry.last = (time - this.lapStart) / 1000;
          if (this.telemetry.best === null || this.telemetry.last < this.telemetry.best) {
            this.telemetry.best = this.telemetry.last;
          }
          this.message('LAP ' + this.telemetry.last.toFixed(2) + 's');
          if (this.event && !this.eventDone) {
            this.eventLaps++;
            if (this.eventBest === null || this.telemetry.last < this.eventBest) {
              this.eventBest = this.telemetry.last;
            }
            if (this.eventLaps >= (this.event.laps ?? 3)) this.finishEvent();
          }
        } else if (this.lapActive && !this.event) {
          this.message('LAP INVALID — OFF TRACK');
        }
        this.lapStart = time;
        this.lapInvalid = false;
        this.nextCp = 1;
      } else {
        this.nextCp = (this.nextCp + 1) % this.track.cps.length;
      }
    }
    this.checkStartLine();

    if (this.car.skid) {
      const wheels = input.handbrake ? this.car.rearWheelPositions() : this.car.drivenWheelPositions();
      for (const [wx, wy] of wheels) {
        const g = groundAt(wx, wy, this.car.elev.z, this.bodyR);
        this.skidMarks.push([wx * PPM, wy * PPM, g.z, g.deckId]);
      }
      if (this.skidMarks.length > 400) this.skidMarks.splice(0, this.skidMarks.length - 400);
    }
    this.clearSkids();
    for (const [x, y, z, deckId] of this.skidMarks) {
      const g = (deckId || z > 0.05) ? this.skidBucket(z, deckId) : this.skidG;
      g.fillStyle(0x141210, 0.5);
      g.fillRect(x - 3, y - z * PPM * ELEV_LIFT - 3, 6, 6);
    }
    this.drawImpactFx(dt);
    this.drawExhaust(dt);
    // Water interaction reads the resolved surface, so driving across the
    // carrier's deck never throws a wake even though the world query underneath
    // is still the harbour basin.
    const waterBody = surface.kind === 'road' || this.car.elev.airborne
      ? null : waterAt(this.car.x, this.car.y);
    this.updateWater(dt, time, {
      x: this.car.x, y: this.car.y, speed: this.car.speed, heading: this.car.heading,
      body: waterBody, width: this.carFootprint.width, length: this.carFootprint.length,
      back: (this.car.b ?? this.car.halfContact ?? 0.6) + 0.4,
    });

    this.updateTow(dt);
    this.syncCarSprite();
    this.cameraBounds.minX = Math.min(this.cameraBounds.minX, this.car.x);
    this.cameraBounds.maxX = Math.max(this.cameraBounds.maxX, this.car.x);
    this.cameraBounds.minY = Math.min(this.cameraBounds.minY, this.car.y);
    this.cameraBounds.maxY = Math.max(this.cameraBounds.maxY, this.car.y);

    this.speedText.setText(String(Math.round(this.car.speed * 3.6)));
    this.gearText.setText((this.car.hybrid || this.car.automatic)
      ? (this.car.gear === -1 ? 'R' : 'D')
      : (this.car.gear === -1 ? 'R' : String(this.car.gear)));
    if (this.tracked) {
      const s = this.car.steer;
      this.rangeText.setText(Math.abs(s) < 0.08 ? 'TRACKS · STRAIGHT'
        : (s > 0 ? 'RIGHT CLUTCH' : 'LEFT CLUTCH')
          + (this.car.pivot ? ' · PIVOT' : this.car.steerBrake > 1 ? ' · BRAKE' : ''));
    } else if (this.car.transferCases) {
      const label = this.halftrack ? 'REDUCER' : 'TRANSFER';
      this.rangeText.setText(this.car.transferCase === 0
        ? label + ' HIGH'
        : label + ' LOW ' + this.car.rangeRatio().toFixed(3) + ':1');
    }
    // While cranking, show the starter's speed rather than the car's static rpm.
    const shownRpm = this.manualCranking ? this.engine.crankRpm
      : this.engine.running ? this.car.rpm : 0;
    this.rpmFill.width = 200 * Phaser.Math.Clamp(shownRpm / this.variant.redline, 0, 1);
    this.surfaceText.setText(({
      road: 'ROAD', highway: 'HIGHWAY', dirt: 'DIRT ROAD',
      ring: 'RING', grass: 'GRASS', mud: 'MUD',
      runway: 'RUNWAY', apron: 'APRON', quay: 'QUAY', concrete: 'PORT YARD', water: 'WATER',
    }[surface.kind] || '') + (inZone(this.car.x, this.car.y) && this.car.elev.airborne ? ' · AIRBORNE' : '')
      + (surface.wet ? ' · WET' : ''));
    this.updateEngineHud(crankHeld);
    const tire = this.car.tire;
    const wheels = this.car.wheels;
    const boost = this.car.boost;
    const nitro = this.car.nitro;
    if (tire || wheels || this.car.brakeFade || boost || nitro) {
      const bits = [];
      if (wheels) {
        // Only occupied corners count; a single-wheel axle keeps canonical
        // slots, but its absent corner has no tire to average or check.
        const idx = this.car.slots ?? [0, 1, 2, 3];
        const temps = wheels.map((w) => (w.tempF + w.tempR) / 2);
        const wear = wheels.map((w) => Math.min(w.wearF, w.wearR));
        const cold = idx.some((i) => wheels[i]?.cold);
        const locked = (this.car.wheelLock ?? []).filter((l, i) => l && idx.includes(i)).length;
        bits.push('TIRES ' + Math.round(idx.reduce((a, i) => a + temps[i], 0) / idx.length) + '°C '
          + Math.round(Math.min(...idx.map((i) => wear[i])) * 100) + '%' + (cold ? ' · COLD' : '')
          + (locked ? ' · LOCK ' + locked : ''));
      } else if (tire) {
        const temp = Math.round((tire.tempF + tire.tempR) / 2);
        const wear = Math.round(Math.min(tire.wearF, tire.wearR) * 100);
        bits.push('TIRES ' + temp + '°C ' + wear + '%' + (tire.cold ? ' · COLD' : ''));
      }
      if (this.car.brakeFade) bits.push('BRAKES ' + Math.round((1 - this.car.brakeTemp) * 100) + '%');
      if (boost) {
        bits.push('BOOST ' + ((boost.gain - 1) * this.car.spool).toFixed(2) + ' bar');
      }
      if (nitro) {
        const left = Math.round(this.car.nitroCharge / nitro.capacity * 100);
        bits.push(left > 0 ? 'N2O ' + left + '%' + (this.car.nitroActive ? ' · FIRING' : '')
          : 'N2O EMPTY');
      }
      this.modsText.setText(bits.join('  ·  '));
      this.modsText.setColor(tire?.cold || wheels?.some((w) => w.cold)
        || this.car.brakeTemp > 0.7 || (nitro && this.car.nitroCharge === 0)
        ? '#c0392b' : ACCENT);
    } else {
      this.modsText.setText('');
    }
    let elevLabel = '';
    if (inZone(this.car.x, this.car.y)) {
      const grade = gradeAlong(this.carGround(), this.car.heading);
      elevLabel = ' · ' + this.car.elev.z.toFixed(1) + ' m '
        + (grade >= 0 ? '+' : '') + Math.round(grade * 100) + '%';
    }
    this.zoneText.setText(zoneAt(this.world, this.car.x, this.car.y) + elevLabel);
    this.odometer.setText(Math.round(this.telemetry.distance).toLocaleString() + ' m');
    // Average over half a second for a readable number; ignore long stalls
    // such as a backgrounded tab so they don't poison the measurement.
    if (delta > 0 && delta < 1000) {
      this.fpsElapsed += delta;
      this.fpsFrames++;
      if (this.fpsElapsed >= 500) {
        this.fpsText.setText(Math.round(this.fpsFrames * 1000 / this.fpsElapsed) + ' FPS');
        this.fpsElapsed = 0;
        this.fpsFrames = 0;
      }
    }
    const fmt = (v) => v === null ? '--' : v.toFixed(2) + 's';
    if ((this.event || this.job) && !this.eventDone) this.updateEventHud();
    else {
      this.lapText.setText('LAP ' + this.telemetry.laps + ' · LAST ' + fmt(this.telemetry.last)
        + ' · BEST ' + fmt(this.telemetry.best));
    }
    // The minimap redraws thousands of road strokes; 16 Hz is visually
    // indistinguishable at driving speed and frees most of a frame.
    this._miniAccum = (this._miniAccum ?? 0) + delta;
    if (this._miniAccum >= 60) {
      this.drawMinimap();
      this._miniAccum = 0;
    }

    const cam = this.cameras.main;
    const fast = Phaser.Math.Clamp(this.car.speed / 30, 0, 1);
    const still = 1 - Phaser.Math.Clamp(this.car.speed / STILL_SPEED, 0, 1);
    const closeUp = still * still * (3 - 2 * still); // smoothstep
    // Impact juice: a brief punch-in and a nudge away from the contact, on top
    // of the shake. Both decay to nothing within a few tenths of a second.
    this.zoom = (1.5 - 0.25 * fast) * (1 + closeUp) * (1 + this.impactZoom);
    cam.setZoom(this.zoom);
    cam.setScroll(
      this.car.x * PPM - cam.width / 2 + this.impactNudgeX,
      this.car.y * PPM - cam.height / 2 + this.impactNudgeY);
    this.positionHud();

    if (this.car.hybrid) {
      const h = this.car.hybrid;
      this.engine.setEngineRunning(h.engineOn, this.car.rpm);
      this.engine.setMotor(h.motorRpm, h.motorLoad, h.regenLoad);
      if (h.engineOn) this.engine.setDriveRpm(this.car.rpm, this.car.engineLoad(input));
    } else if (this.engine.running) {
      this.engine.setDriveRpm(this.car.rpm, this.car.engineLoad(input));
    }
    this.engine.update(dt);
    this.nitroSound.update(dt, !!this.car.nitroActive, this.car.rpm);
    this.updateDayNight(dt);
    this.updateWeather(dt);
  }
}
