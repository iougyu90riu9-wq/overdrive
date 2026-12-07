import { sampleDayNight } from './dayNight.js';

// Weather: a small stateful model shared by the renderer, the physics and the
// audio bed. Pure math, no Phaser and no WebAudio, so the ramps, grip loss and
// hail cadence are validated headlessly (test/weather.mjs). DriveScene keeps
// one of these states per run and turns the sampled values into screen-space
// particles, a veil, a grip multiplier and an ambient audio bed.
//
// Modes cycle clear -> rain -> hail -> clear (K in the drive scene). Intensity
// eases towards the mode's target instead of stepping, so a shower builds and
// the grip change arrives over a couple of seconds rather than in one frame.

export const WEATHER_MODES = ['clear', 'rain', 'hail'];

// Seconds for intensity to cross most of its range when the mode changes.
export const WEATHER_RAMP = 2.4;
// Hail only rattles the car once the storm has actually arrived.
export const HAIL_IMPACT_MIN = 0.35;
// Bounds for the seeded gaps between hail impacts, in seconds.
export const HAIL_GAP_MIN = 0.09;
export const HAIL_GAP_SPAN = 0.16;

const TARGET = { clear: 0, rain: 0.85, hail: 1 };

const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

// A tiny LCG: repeatable impact timing for tests, no Math.random in the model.
function random(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

export function normalizeWeather(mode) {
  return WEATHER_MODES.includes(mode) ? mode : 'clear';
}

export function nextWeather(mode) {
  const i = WEATHER_MODES.indexOf(normalizeWeather(mode));
  return WEATHER_MODES[(i + 1) % WEATHER_MODES.length];
}

export function createWeather(mode = 'clear', seed = 0x1a2b3c4d) {
  const kind = normalizeWeather(mode);
  return {
    mode: kind,
    intensity: TARGET[kind],
    time: 0,
    seed: seed >>> 0,
    impactTimer: HAIL_GAP_MIN,
    impactStrength: 0,
  };
}

// Advance one frame. Returns the number of hail impacts that landed this step
// (normally zero or one); a long frame can still deliver several, so callers
// can drive camera punches and audio pings from the count.
export function stepWeather(state, dt) {
  const step = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
  state.time += step;
  const target = TARGET[state.mode] ?? 0;
  const maxStep = step / WEATHER_RAMP;
  if (state.intensity < target) {
    state.intensity = Math.min(target, state.intensity + maxStep);
  } else if (state.intensity > target) {
    state.intensity = Math.max(target, state.intensity - maxStep);
  }
  state.impactStrength = 0;
  let hits = 0;
  if (state.mode === 'hail' && state.intensity >= HAIL_IMPACT_MIN) {
    state.impactTimer -= step;
    while (state.impactTimer <= 0) {
      hits++;
      state.impactStrength = Math.max(state.impactStrength,
        (0.45 + 0.55 * random(state)) * state.intensity);
      state.impactTimer += HAIL_GAP_MIN + HAIL_GAP_SPAN * random(state);
    }
  }
  return hits;
}

export function isWet(state) {
  return !!state && state.mode !== 'clear' && state.intensity > 0.02;
}

// A coarse HUD label. An intensity of ~0.5 is where a drizzle becomes rain.
export function weatherLabel(state) {
  if (!state || state.mode === 'clear' || state.intensity <= 0.02) return 'CLEAR';
  const heavy = state.intensity > 0.55;
  return state.mode === 'hail'
    ? 'HAIL · ' + (heavy ? 'HEAVY' : 'LIGHT')
    : 'RAIN · ' + (heavy ? 'HEAVY' : 'LIGHT');
}

// Write the effective surface into `out` and return it. Wet tarmac loses much
// more grip than ground that was already loose; standing water adds a little
// drag even on the flat. The caller can pass a persistent scratch object, so
// the eight physics substeps per frame allocate nothing.
export function weatherSurface(surface, state, out) {
  const intensity = isWet(state) ? state.intensity : 0;
  const wetPaved = intensity > 0 && !surface.grass;
  const loss = state?.mode === 'hail' ? 0.36 : 0.3;
  const factor = wetPaved
    ? 1 - loss * intensity
    : 1 - loss * 0.4 * intensity;
  out.mu = Math.max(0.08, surface.mu * factor);
  out.extraDrag = surface.extraDrag + (wetPaved ? 0.09 * intensity : 0);
  out.grass = surface.grass;
  out.kind = surface.kind;
  out.wet = wetPaved;
  return out;
}

// Weather slows AI traffic a little: the arcs and corner caps are computed for
// a dry road, so the fleet leaves extra room in a downpour.
export function trafficCaution(state) {
  if (!isWet(state)) return 1;
  return 1 - 0.15 * state.intensity * (state.mode === 'hail' ? 1 : 0.8);
}

// A screen-fixed grey-blue veil that sits over the scene independent of the
// day/night grade, plus the HUD colour for the readout.
export function weatherTint(state) {
  if (!isWet(state)) return { color: 0x8fa3b8, veil: 0, text: '#9a8f7c' };
  const hail = state.mode === 'hail';
  return {
    color: hail ? 0x718394 : 0x8fa3b8,
    veil: (hail ? 0.2 : 0.13) * state.intensity,
    text: hail ? '#b9d9f2' : '#8fb7ff',
  };
}

// A storm puts a lid on the sunset: the day/night grade is pulled towards flat
// cloud grey in proportion to its warmth, so rain at dusk reads as overcast
// instead of orange. Blue night and neutral noon are left alone, and the
// clock/light demand come straight from the dry grade so headlights still
// behave the way the time of day says they should.
const CLOUD = 0x8a8f96;

export function overcastGrade(grade, state) {
  if (!isWet(state)) return grade;
  const red = (grade.color >> 16) & 255, blue = grade.color & 255;
  const warmth = clamp01((red - blue) / 100);
  const cover = Math.min(1, state.intensity * (state.mode === 'hail' ? 1.15 : 1));
  const mix = cover * warmth;
  const channel = (a, b) => Math.round(a + (b - a) * mix);
  return {
    ...grade,
    color: (channel(red, (CLOUD >> 16) & 255) << 16)
      | (channel((grade.color >> 8) & 255, (CLOUD >> 8) & 255) << 8)
      | channel(blue, CLOUD & 255),
    veil: grade.veil * (1 - cover * 0.4),
  };
}

// Drops are recycled in screen space. The counts are modest because every
// streak is a line in one Graphics pass, and HUD text must stay legible over it.
export function particleCount(state) {
  if (!isWet(state)) return 0;
  return Math.round((state.mode === 'hail' ? 90 : 170) * state.intensity);
}
