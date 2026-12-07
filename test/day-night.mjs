// Headless validation of the day/night clock and ambient curve.
// Run: node test/day-night.mjs
import {
  DAY_SECONDS, START_HOUR, MAX_VEIL, wrapHour, phaseName, clockText,
  sampleDayNight, advanceHour,
} from '../src/data/dayNight.js';

const errors = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) errors.push(msg); };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

// Clock wrapping and labels.
check(wrapHour(0) === 0, 'midnight stays midnight');
check(wrapHour(25.5) === 1.5, 'hours wrap past a day');
check(wrapHour(-1) === 23, 'negative hours wrap backwards');
check(clockText(0) === '00:00', 'midnight formats');
check(clockText(9.5) === '09:30', 'half past nine formats');
check(clockText(23.999) === '23:59', 'minutes floor, never round up to 24:00');
check(clockText(-0.5) === '23:30', 'negative clock wraps');
check(phaseName(12) === 'DAY', 'noon is day');
check(phaseName(0) === 'NIGHT', 'midnight is night');
check(phaseName(6.5) === 'DAWN', 'early morning is dawn');
check(phaseName(19) === 'DUSK', 'evening is dusk');

// Noon is clear; midnight is at the darkest and wants headlights.
const noon = sampleDayNight(12);
check(noon.veil === 0, 'noon has no veil');
check(noon.lights === 0, 'noon needs no headlights');
check(noon.label === 'DAY', 'noon labels day');
const midnight = sampleDayNight(0);
check(midnight.veil === MAX_VEIL, 'midnight is at max veil');
check(midnight.lights === 1, 'midnight wants full headlights');
check(midnight.label === 'NIGHT', 'midnight labels night');

// The curve is periodic and continuous across the midnight seam.
const before = sampleDayNight(23.999), after = sampleDayNight(0.001);
check(Math.abs(before.veil - after.veil) < 0.002, 'veil is continuous across midnight');
check(Math.abs(before.lights - after.lights) < 0.01, 'lights are continuous across midnight');
for (let h = 0; h <= 24; h += 0.25) {
  const s = sampleDayNight(h);
  check(s.veil >= 0 && s.veil <= MAX_VEIL, 'veil in range at ' + h);
  check(s.lights >= 0 && s.lights <= 1, 'lights in range at ' + h);
  check(s.color >= 0 && s.color <= 0xffffff, 'colour is a 24-bit value at ' + h);
  const next = sampleDayNight(h + 0.01);
  check(Math.abs(next.veil - s.veil) < 0.01, 'no veil step at ' + h);
}

// Night is blue, dawn and dusk are warm, and the veil peaks at night.
const red = (c) => (c >> 16) & 255, blue = (c) => c & 255;
check(blue(midnight.color) > red(midnight.color), 'night tint leans blue');
check(red(sampleDayNight(6.75).color) > blue(sampleDayNight(6.75).color), 'dawn tint leans warm');
check(red(sampleDayNight(19).color) > blue(sampleDayNight(19).color), 'dusk tint leans warm');
check(sampleDayNight(21).veil > sampleDayNight(19).veil
  && sampleDayNight(19).veil > sampleDayNight(17).veil
  && sampleDayNight(17).veil > noon.veil, 'evening darkens steadily');

// Advancing: one day returns to the same hour, a step is proportional.
check(near(advanceHour(7, DAY_SECONDS), 7), 'one full day returns to the same hour');
check(near(advanceHour(23, DAY_SECONDS / 24), 0), 'one in-game hour wraps');
check(near(advanceHour(START_HOUR, DAY_SECONDS / 2), 21), 'half a day flips am/pm');
check(near(advanceHour(3, 0), 3), 'no step, no change');
check(advanceHour(3, 1, 0) === 3, 'a zero-length day cannot divide by zero');

if (errors.length) {
  console.error('day/night FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks }));
