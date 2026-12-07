// Headless validation of the weather model: mode cycling, intensity ramps,
// hail cadence, surface grip and the HUD/render samples.
// Run: node test/weather.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  WEATHER_MODES, WEATHER_RAMP, HAIL_IMPACT_MIN, HAIL_GAP_MIN, HAIL_GAP_SPAN,
  normalizeWeather, nextWeather, createWeather, stepWeather, isWet,
  weatherLabel, weatherSurface, trafficCaution, weatherTint, overcastGrade, particleCount,
} from '../src/data/weather.js';
import { sampleDayNight } from '../src/data/dayNight.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) errors.push(msg); };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const ROAD = { mu: 0.8, extraDrag: 0, grass: false, kind: 'road' };
const TURF = { mu: 0.45, extraDrag: 0.5, grass: true, kind: 'grass' };
const scratch = { mu: 0, extraDrag: 0, grass: false, kind: '', wet: false };

// Modes and labels.
check(WEATHER_MODES.join(',') === 'clear,rain,hail', 'mode order is clear/rain/hail');
check(normalizeWeather('storm') === 'clear', 'unknown modes fall back to clear');
check(nextWeather('clear') === 'rain', 'clear cycles to rain');
check(nextWeather('rain') === 'hail', 'rain cycles to hail');
check(nextWeather('hail') === 'clear', 'hail cycles back to clear');
check(nextWeather(undefined) === 'rain', 'a missing mode cycles like clear');
const clear = createWeather('clear');
const rain = createWeather('rain');
const hail = createWeather('hail');
check(clear.intensity === 0, 'clear starts dry');
check(near(rain.intensity, 0.85), 'rain starts at its own target');
check(hail.intensity === 1, 'hail starts fully arrived');
check(isWet(clear) === false && isWet(rain) && isWet(hail), 'wet flag tracks the mode');
check(weatherLabel(clear) === 'CLEAR', 'clear labels clear');
check(weatherLabel({ mode: 'rain', intensity: 0.2 }) === 'RAIN · LIGHT', 'drizzle labels light');
check(weatherLabel({ mode: 'rain', intensity: 0.9 }) === 'RAIN · HEAVY', 'downpour labels heavy');
check(weatherLabel({ mode: 'hail', intensity: 0.9 }) === 'HAIL · HEAVY', 'hail labels heavy');

// Ramps: monotone, capped at the target, and gentle on a dry->wet change.
check(stepWeather(rain, 0) === 0 && near(rain.intensity, 0.85), 'a zero step changes nothing');
const building = createWeather('clear');
building.mode = 'rain'; // the driver presses K; intensity eases up from dry
let prev = building.intensity;
for (let i = 0; i < 30; i++) {
  stepWeather(building, 0.1);
  check(building.intensity >= prev, 'rain intensity rises monotonically');
  check(building.intensity <= 0.85, 'rain intensity never exceeds its target');
  prev = building.intensity;
}
check(near(building.intensity, 0.85), 'rain reaches its target in about one ramp');
const fading = createWeather('hail');
fading.mode = 'clear';
for (let i = 0; i < 30; i++) stepWeather(fading, 0.1);
check(fading.intensity === 0, 'clear fades all the way to dry');
// A big frame and many small ones land at the same place.
const coarse = createWeather('clear'), fine = createWeather('clear');
for (let i = 0; i < 24; i++) stepWeather(coarse, 0.1);
for (let i = 0; i < 240; i++) stepWeather(fine, 0.01);
check(near(coarse.intensity, fine.intensity, 1e-9), 'the ramp is frame-rate independent');
check(near(WEATHER_RAMP, 2.4), 'the ramp constant is the documented duration');
check(stepWeather(createWeather('clear'), Number.NaN) === 0, 'a bad dt cannot poison the state');

// Hail: only once the storm has arrived, repeatable from a seed, and paced.
check(stepWeather(createWeather('clear'), 0.1) === 0, 'clear has no impacts');
check(stepWeather(createWeather('rain'), 0.1) === 0, 'rain has no impacts');
const storm = createWeather('hail', 12345);
const twin = createWeather('hail', 12345);
let hits = 0, maxStrength = 0;
for (let i = 0; i < 600; i++) {
  hits += stepWeather(storm, 0.016);
  stepWeather(twin, 0.016);
  maxStrength = Math.max(maxStrength, storm.impactStrength);
}
check(hits > 20, 'a minute of hail produces plenty of impacts');
check(storm.seed === twin.seed, 'the seeded cadence is reproducible');
check(maxStrength > 0 && maxStrength <= 1, 'impact strength stays in range in a storm');
check(stepWeather(createWeather('hail'), 0.0001) === 0, 'no impacts before the ramp arrives');
const pacing = createWeather('hail');
let gaps = 0, lastHit = -1;
for (let i = 0; i < 2000; i++) {
  const t = i * 0.005;
  if (stepWeather(pacing, 0.005)) {
    if (t >= WEATHER_RAMP * HAIL_IMPACT_MIN && lastHit >= 0) {
      check(t - lastHit >= HAIL_GAP_MIN - 0.006
        && t - lastHit <= HAIL_GAP_MIN + HAIL_GAP_SPAN + 0.006, 'hail impacts are paced');
      gaps++;
    }
    lastHit = t;
  }
}
check(gaps > 10, 'the pacing sample actually saw repeated impacts');

// Surfaces: clear is untouched, wet tarmac loses more than loose ground.
check(weatherSurface(ROAD, clear, scratch) === scratch, 'the scratch object is reused');
check(near(scratch.mu, ROAD.mu) && near(scratch.extraDrag, 0) && scratch.kind === 'road',
  'clear leaves tarmac unchanged');
weatherSurface(TURF, clear, scratch);
check(near(scratch.mu, TURF.mu) && scratch.grass && near(scratch.extraDrag, 0.5),
  'clear leaves grass unchanged');
weatherSurface(ROAD, rain, scratch);
const rainRoadMu = scratch.mu;
check(rainRoadMu < ROAD.mu && rainRoadMu > 0.5, 'rain cuts tarmac grip but keeps it drivable');
check(scratch.extraDrag > 0 && scratch.wet, 'wet tarmac gains standing-water drag');
weatherSurface(ROAD, hail, scratch);
check(scratch.mu < rainRoadMu, 'hail is slicker than rain on tarmac');
weatherSurface(TURF, rain, scratch);
check(scratch.mu < TURF.mu && !scratch.wet, 'rain softens grass without a wet-road flag');
const slope = (TURF.mu - scratch.mu) / TURF.mu;
check(slope < (ROAD.mu - rainRoadMu) / ROAD.mu, 'loose ground loses less grip than tarmac');
weatherSurface({ mu: 0.1, extraDrag: 0, grass: false, kind: 'water' }, hail, scratch);
check(scratch.mu >= 0.08, 'grip has a floor even on already-slick surfaces');

// Samples for traffic, the veil and the particle pool.
check(trafficCaution(clear) === 1, 'dry traffic is unchanged');
check(trafficCaution(rain) < 1 && trafficCaution(hail) < trafficCaution(rain),
  'the fleet slows more in hail than in rain');
check(near(weatherTint(clear).veil, 0), 'no weather veil when clear');
check(weatherTint(rain).veil > 0 && weatherTint(hail).veil > weatherTint(rain).veil,
  'hail darkens the scene more than rain');
check(particleCount(clear) === 0, 'no particles when clear');
check(particleCount(rain) > 0 && particleCount(rain) > particleCount(hail),
  'rain draws more streaks than hail stones');
check(particleCount(hail) <= 90, 'the particle budget is bounded');

// A storm clouds over a warm sunset instead of turning the sky red.
const red = (c) => (c >> 16) & 255, blue = (c) => c & 255;
const dusk = sampleDayNight(19), mid = sampleDayNight(0);
const duskRainGrade = overcastGrade(dusk, rain);
check(overcastGrade(dusk, clear) === dusk, 'clear weather leaves the sunset grade alone');
check(red(duskRainGrade.color) - blue(duskRainGrade.color)
  < red(dusk.color) - blue(dusk.color), 'rain drains the red out of a dusk sky');
check(Math.abs(red(duskRainGrade.color) - blue(duskRainGrade.color)) <= 16,
  'a rainy dusk reads as neutral cloud grey');
check(duskRainGrade.veil < dusk.veil, 'cloud cover thins the warm sunset veil');
check(duskRainGrade.label === dusk.label && duskRainGrade.lights === dusk.lights,
  'the clock label and headlight demand still follow the clock');
const duskHailGrade = overcastGrade(dusk, { mode: 'hail', intensity: rain.intensity });
check(red(duskHailGrade.color) < red(duskRainGrade.color), 'hail clouds over a sunset even more');
check(overcastGrade(mid, rain).color === mid.color, 'night rain stays blue rather than grey');
check(overcastGrade(sampleDayNight(12), rain).color === sampleDayNight(12).color,
  'neutral noon is untouched');

// Scene wiring: the model must actually drive the car, HUD, audio and menu,
// not just sit in a module. Source checks are the project's pattern for files
// whose Phaser globals cannot be imported in Node.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const drive = read('src/scenes/DriveScene.js');
const count = (text, needle) => text.split(needle).length - 1;
check(drive.includes("from '../data/weather.js'"), 'DriveScene imports the weather model');
check(drive.includes("from '../audio/WeatherSound.js'"), 'DriveScene imports the weather bed');
check(drive.includes('keydown-K'), 'K is not bound to the weather cycle');
check(count(drive, 'this.updateWeather(dt)') >= 2, 'weather must update in both drive and walk');
check(count(drive, 'weatherSurface(') >= 2, 'weather grip is not applied to surfaces');
check(drive.includes('setWeather(mode)') && drive.includes('od.weather'),
  'the console hook or the registry hand-off is missing');
check(count(drive, 'this.weatherSound.update(') >= 1, 'the weather bed is not updated');
check(drive.includes('weatherText'), 'the HUD has no weather readout');
check(drive.includes('overcastGrade('), 'the day/night veil is not clouded over by weather');
const traffic = read('src/physics/Traffic.js');
check(traffic.includes('this.speedScale') && traffic.includes('target *= this.speedScale'),
  'traffic does not ease off in bad weather');
const pause = read('src/ui/pauseActions.js');
check(pause.includes("id: 'weather'"), 'the pause overlay has no weather row');

if (errors.length) {
  console.error('weather FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks }));
