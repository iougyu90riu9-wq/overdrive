// Headless validation of the headlight occlusion rays (pure geometry).
// Run: node test/light-shadows.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  castRay, nearestBlock, clearRadius, BEAM_LENGTH, BEAM_REACH, POOL_REACH,
} from '../src/data/lightShadows.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) errors.push(msg); };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const light = { x: 0, y: 0, heading: 0 }; // facing +x
const tree = { type: 'circle', x: 5, y: 0, r: 1 };
const house = { type: 'box', x: 4, y: -2, w: 2, h: 4 };

// Rays against each shape, and the degenerate cases.
check(near(castRay(light, [tree], 0), 4), 'a ray through a tree stops at its near side');
check(near(castRay(light, [house], 0), 4), 'a ray into a house stops at its wall');
check(castRay(light, [tree], Math.PI) === BEAM_REACH, 'a ray away from the tree hits nothing');
check(near(castRay(light, [tree], Math.asin(1 / 5)), Math.sqrt(24), 1e-6),
  'a grazing ray lands on the tangent point');
check(castRay(light, [], 0, 3) === 3, 'an empty ray is capped by the reach');
check(castRay({ x: 5, y: 0 }, [tree], 0) === 0, 'a lamp inside a tree is swallowed');
check(castRay({ x: 5, y: 0 }, [house], 0) === 0, 'a lamp inside a house is swallowed');
check(castRay(light, [{ type: 'box', x: -2, y: -2, w: 1, h: 4 }], 0) === BEAM_REACH,
  'a box behind the lamp does not block');
check(castRay(light, [{ type: 'circle', x: 5, y: 0, r: 0 }], 0) === BEAM_REACH,
  'a zero-radius circle does not block');

// The beam cut follows the heading, not the axes.
check(near(nearestBlock({ x: 0, y: 0, heading: Math.PI / 2 }, [{ type: 'box', x: -2, y: 4, w: 4, h: 2 }]), 4),
  'the beam cut follows the heading');
check(nearestBlock({ x: 0, y: 0, heading: Math.PI }, [tree]) === BEAM_REACH,
  'an obstacle behind the lamp is ignored');
check(near(nearestBlock(light, [tree]), 4), 'the beam cut is the nearest hit on the axis');
check(nearestBlock(light, [tree], 3) === 3, 'a short reach caps the cut');

// The pool radius is the shortest clear distance in any direction.
check(near(clearRadius(light, []), POOL_REACH), 'an open pool keeps its radius');
check(near(clearRadius(light, [{ type: 'circle', x: 1, y: 0, r: 0.3 }]), 0.7),
  'a wall ahead shrinks the pool');
check(near(clearRadius(light, [{ type: 'circle', x: 0, y: -1, r: 0.3 }]), 0.7),
  'a wall beside the pool shrinks it too');
check(near(clearRadius(light, [{ type: 'circle', x: 5, y: 0, r: 0.3 }]), POOL_REACH),
  'a wall beyond the pool leaves it alone');
check(clearRadius(light, [{ type: 'box', x: -1, y: -1, w: 2, h: 2 }]) === 0,
  'a lamp inside a box has no clear radius');
const closish = clearRadius(light, [{ type: 'circle', x: 0.9, y: 0.9, r: 0.2 }], POOL_REACH, 8);
check(closish > 0 && closish < POOL_REACH, 'an off-axis obstacle still bounds the pool');

// A sweep of headings and obstacles never returns NaN or a negative cut.
for (let h = -Math.PI; h <= Math.PI; h += 0.3) {
  const l = { x: 3, y: -2, heading: h };
  const obstacles = [
    { type: 'circle', x: 6, y: 1, r: 1.2 },
    { type: 'box', x: 1, y: -6, w: 3, h: 2 },
    { type: 'circle', x: 3.5, y: -1, r: 0.2 },
  ];
  const cut = nearestBlock(l, obstacles);
  check(Number.isFinite(cut) && cut >= 0 && cut <= BEAM_REACH,
    'the cut is a sane distance at heading ' + h.toFixed(2));
  const clear = clearRadius(l, obstacles);
  check(Number.isFinite(clear) && clear >= 0 && clear <= POOL_REACH,
    'the pool radius is sane at heading ' + h.toFixed(2));
}

// Scene wiring: the geometry must shorten the actual beam and pool stamps.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const drive = fs.readFileSync(path.join(root, 'src', 'scenes', 'DriveScene.js'), 'utf8');
check(drive.includes("from '../data/lightShadows.js'"), 'DriveScene does not import the shadow model');
check(drive.includes('nearestBlock(') && drive.includes('clearRadius('),
  'the beam cut or the pool radius is never computed');
check(drive.includes('.setCrop('), 'the beam stamp is not cropped at the blocker');
check(drive.includes('updateLightOcclusion('), 'occlusion is not refreshed with the lights');
check(!drive.includes('BlendModes.MULTIPLY') && !drive.includes('createGeometryMask('),
  'the removed multiply/mask layers are still referenced');
check(BEAM_LENGTH < BEAM_REACH, 'rays look slightly past the visible beam');

if (errors.length) {
  console.error('headlight shadows FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks }));
