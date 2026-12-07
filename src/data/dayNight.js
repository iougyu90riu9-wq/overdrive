// Day/night cycle: a 24-hour clock, keyframed ambient grades and the light
// level that switches headlights on. Pure math, no Phaser, so the whole curve
// is validated headlessly (test/day-night.mjs). DriveScene turns the sampled
// grade into a veil colour and pools of light.
//
// Hours are the unit everywhere: 0 = midnight, 12 = noon, 24 wraps to 0.

// Real seconds for one full in-game day. Eight minutes means a free-roam lap
// crosses a noticeable slice of the day, and dusk arrives within a few minutes.
export const DAY_SECONDS = 480;
// A run starts mid-morning, when the countryside is at its most readable.
export const START_HOUR = 9;
// The darkest the ambient veil gets. Kept below 1 so the road, kerbs and
// surroundings stay readable at midnight even with the headlights off.
export const MAX_VEIL = 0.62;

// Keyframes around the clock. `veil` is the opacity of a flat colour laid over
// the world: warm at dawn and dusk, deep blue at night, fully clear at noon.
// The first and last frame are identical so the curve is seamless at midnight.
const KEYFRAMES = [
  { hour: 0, color: 0x0a1430, veil: 0.62 },
  { hour: 4.25, color: 0x0a1430, veil: 0.62 },
  { hour: 5.5, color: 0x241f4a, veil: 0.54 },
  { hour: 6.75, color: 0x9a4a52, veil: 0.3 },
  { hour: 8, color: 0xffb070, veil: 0.12 },
  { hour: 9.5, color: 0xfff4e0, veil: 0.02 },
  { hour: 12, color: 0xffffff, veil: 0 },
  { hour: 16, color: 0xffffff, veil: 0 },
  { hour: 17.5, color: 0xffd0a0, veil: 0.06 },
  { hour: 19, color: 0xd06a3c, veil: 0.22 },
  { hour: 20.25, color: 0x5a2a58, veil: 0.42 },
  { hour: 21.5, color: 0x0a1430, veil: 0.62 },
  { hour: 24, color: 0x0a1430, veil: 0.62 },
];

export function wrapHour(hour) {
  const h = hour % 24;
  return h < 0 ? h + 24 : h;
}

const mix = (a, b, t) => Math.round(a + (b - a) * t);
const smooth = (t) => t * t * (3 - 2 * t);

// Name of the period the clock is in. Kept coarse on purpose: it is a HUD
// label, not something the lighting curve reads.
export function phaseName(hour) {
  const h = wrapHour(hour);
  if (h < 5 || h >= 21.5) return 'NIGHT';
  if (h < 8) return 'DAWN';
  if (h < 17) return 'DAY';
  return 'DUSK';
}

// 'HH:MM' with the minute floored, so 09:59.9 still reads 09:59.
export function clockText(hour) {
  const h = wrapHour(hour);
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

// Sample the ambient grade at a clock hour. Returns the veil colour as a
// 24-bit number, its opacity, a 0..1 headlight demand and the phase label.
// Interpolation is smoothstepped between keyframes, so dawn and dusk ease in
// and out instead of stepping at each key.
export function sampleDayNight(hour) {
  const h = wrapHour(hour);
  let i = 0;
  while (i < KEYFRAMES.length - 2 && KEYFRAMES[i + 1].hour <= h) i++;
  const a = KEYFRAMES[i], b = KEYFRAMES[i + 1];
  const span = b.hour - a.hour;
  const t = smooth(span > 0 ? (h - a.hour) / span : 0);
  const color = (mix((a.color >> 16) & 255, (b.color >> 16) & 255, t) << 16)
    | (mix((a.color >> 8) & 255, (b.color >> 8) & 255, t) << 8)
    | mix(a.color & 255, b.color & 255, t);
  const veil = a.veil + (b.veil - a.veil) * t;
  // Headlights come on as the veil thickens, and are fully lit by dusk.
  const lights = Math.max(0, Math.min(1, (veil - 0.03) / 0.3));
  return { hour: h, color, veil, lights, label: phaseName(h) };
}

// Advance the clock by a real-time step. The day length is a parameter so a
// test (or a debug hook) can run a whole cycle without waiting.
export function advanceHour(hour, dt, daySeconds = DAY_SECONDS) {
  if (!(daySeconds > 0)) return wrapHour(hour);
  return wrapHour(hour + (dt / daySeconds) * 24);
}
