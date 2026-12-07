// Headless validation of the 1971 Polski Fiat 125p Coupé entry.
// Guards the sprite wiring, spec figures, palette/roof/price plumbing and the
// simulated 170 km/h claim. No browser needed.
// Run: node test/pf-125p-coupe.mjs
import { readFileSync } from 'node:fs';
import {
  MODELS, ROSTER, findModelPath, PAINT_COLORS, PALETTES, paletteFor,
} from '../src/data/cars.js';
import { CAR_PRICES } from '../src/data/career.js';
import { ROOFS, roofFor } from '../src/data/roofs.js';
import { EngineSound } from '../src/audio/EngineSound.js';
import { CarPhysics } from '../src/physics/CarPhysics.js';
import { Autopilot } from '../src/physics/Autopilot.js';
import { buildTrack, nearestOnTrack } from '../src/data/track.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) errors.push(msg); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const ID = 'fso-125p-coupe';
const car = MODELS.find((v) => v.id === ID);
check(!!car, 'the 125p Coupé is drivable');
check(MODELS.filter((v) => v.id === ID).length === 1, 'one registry entry, not a duplicate');
check(MODELS.indexOf(car) === MODELS.length - 2, 'appended before the locked teaser (saved indices stay valid)');

if (car) {
  check(car.name === 'Polski Fiat 125p Coupé' && car.years === '1971', 'identity');
  check(car.cc === 1481 && car.hp === 90 && car.topSpeed === 170 && car.mass === 990,
    'published 1.5 / 90 KM / 990 kg / 170 km/h figures');
  check(car.layout.startsWith('FR') && !car.physics.drive, 'front engine, rear drive like the 125p');
  check(car.physics.finalDrive === 4.10 &&
    near(car.physics.wheelbase, 2.505, 0.001) &&
    near(car.physics.wheelRadius, 0.295, 0.001), '10:4 axle, 2,505 mm wheelbase, 185/70 tyres');
  check(car.gearbox === '4-speed manual' && car.physics.gears.length === 4, 'four-speed box');
  check(car.sprite === ID && car.spriteWidthPx === 615 && car.spriteScale === 0.53, 'sprite wiring and measured ink width');

  // Roster/palette/roof/price plumbing.
  const path = findModelPath(MODELS.indexOf(car));
  check(path?.model?.id === ID && path.brand.id === 'fso' && path.country.id === 'poland',
    'reachable under Poland → FSO');
  check(ROSTER.filter((m) => m.id === ID).length === 1, 'one roster entry');
  check(paletteFor(car).id === 'pf125p' && car.defaultColor === 'pf-braz' &&
    paletteFor(car).colors.some((c) => c.id === 'pf-braz'), 'factory brown default is paintable');
  check(PALETTES.pf125p.colors.length === 6 && !!PAINT_COLORS['pf-braz'], 'dedicated period palette');
  check(Number.isInteger(CAR_PRICES[ID]) && CAR_PRICES[ID] > 0, 'dealership price');
  const roof = roofFor(car);
  check(!!roof && roof.cx === 380 && roof.cy === 235 && roof.w === 170 && roof.h === 160,
    'roof box measured from the line art');
  check(ROOFS[ID] === roof, 'roof registry entry matches');

  // Sprite must actually be loaded by the preloader.
  const preload = readFileSync(new URL('../src/scenes/PreloadScene.js', import.meta.url), 'utf8');
  check(preload.includes(`this.load.image('${ID}', 'Polski Fiat 125 Coupe.png')`),
    'preloader loads Polski Fiat 125 Coupe.png');

  // Two-carb OHV four: even firing, carburetted, direct-drive 125p starter.
  const sound = new EngineSound();
  sound.configure(car);
  check(sound.cylinders === 4 && sound.pulsesPerRev === 2 && !sound.twoStroke &&
    !sound.turbo && !sound.diesel && sound.carbureted, 'firing model and carburettor');
  check(car.sound.starter.drive === 'direct', 'direct-drive FSO starter');

  // Straight line: the trimmed drag area must deliver the published 170 km/h.
  const asphalt = { mu: 0.8, extraDrag: 0, grass: false };
  const straight = new CarPhysics(car);
  straight.reset({ x: 0, y: 0, heading: 0 });
  let t = 0, top = 0;
  const dt = 1 / 120;
  while (t < 60) {
    if (straight.rpm > car.redline * 0.9 && straight.gear < straight.gears.length) straight.shift(1);
    straight.step(dt, { throttle: 1, brake: 0, steer: 0, handbrake: false }, asphalt);
    top = Math.max(top, straight.speed);
    t += dt;
  }
  check(near(top * 3.6, car.topSpeed, 2), `straight-line top speed ${(top * 3.6).toFixed(1)} km/h`);

  // And it must still be a clean handler on the test ring.
  const track = buildTrack();
  const lapper = new CarPhysics(car);
  lapper.reset(track.start);
  const autopilot = new Autopilot(track, car.aiSkill ?? 0.8);
  let nextCp = 1, laps = 0, off = 0, grinds = 0;
  const before = lapper.grinds ?? 0;
  for (let i = 0; i < 90 / dt; i++) {
    const nearCp = nearestOnTrack(track, lapper.x, lapper.y);
    const surface = nearCp.dist > track.width / 2
      ? { mu: 0.45, extraDrag: 0.5, grass: true } : asphalt;
    if (surface.grass) off++;
    lapper.step(dt, autopilot.drive(lapper), surface);
    const cp = track.cps[nextCp];
    if (Math.hypot(cp.x - lapper.x, cp.y - lapper.y) < track.width) {
      if (nextCp === 0) laps++;
      nextCp = (nextCp + 1) % track.cps.length;
    }
  }
  grinds = (lapper.grinds ?? 0) - before;
  check(laps >= 1, `autopilot completes at least one lap (${laps})`);
  check(off === 0, `autopilot stays on the asphalt (${off} off-track frames)`);
  check(grinds === 0, `no gear grinds on the lap (${grinds})`);
}

if (errors.length) {
  console.error('pf-125p-coupe FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, id: ID, checks, topSpeed: car.topSpeed }));
