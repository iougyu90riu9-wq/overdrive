// Headless validation of the paint registry (no Phaser needed).
// Guards the data-driven garage: a typo'd color id or a missing default would
// otherwise only show up as a blank swatch at runtime.
// Run: npm run colors
import {
  MODELS, PAINT_COLORS, PALETTES, COLORS, PAINT_TRIMS, TRIM_IDS,
  paletteFor, defaultColorFor, colorById, resolveColor, resolveTrim,
} from '../src/data/cars.js';
import { rustPixel, RUST_STRENGTH } from '../src/paint.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

for (const [paletteId, raw] of Object.entries(PALETTES)) {
  check(Array.isArray(raw.colors) && raw.colors.length > 0, `${paletteId}: no colors`);
  const seen = new Set();
  for (const id of raw.colors) {
    check(!!PAINT_COLORS[id], `${paletteId}: unknown color id ${id}`);
    check(!seen.has(id), `${paletteId}: duplicate color id ${id}`);
    seen.add(id);
    const c = PAINT_COLORS[id];
    check(c && c.id === id, `${paletteId}: color ${id} has mismatched id`);
    check(c && Number.isInteger(c.hex) && c.hex >= 0 && c.hex <= 0xffffff,
      `${paletteId}: color ${id} has invalid hex`);
  }
  check(!!PAINT_COLORS[raw.default], `${paletteId}: unknown default ${raw.default}`);
  check(raw.colors.includes(raw.default), `${paletteId}: default ${raw.default} not in palette`);
  check(paletteFor({ paint: paletteId }).default.id === raw.default,
    `${paletteId}: paletteFor() did not resolve the default`);
}

for (const m of MODELS) {
  const p = paletteFor(m);
  check(p.colors.length > 0, `${m.id}: resolved palette is empty`);
  check(p.colors.some((c) => c.id === p.default.id), `${m.id}: default not paintable`);
  if (m.defaultColor) {
    check(p.colors.some((c) => c.id === m.defaultColor),
      `${m.id}: defaultColor ${m.defaultColor} not in palette ${p.id}`);
  }
  check(resolveColor('does-not-exist', m).id === defaultColorFor(m).id,
    `${m.id}: unknown id did not fall back to the factory default`);
}

check(TRIM_IDS.includes('none'), 'default trim is missing');
for (const id of TRIM_IDS) {
  const trim = PAINT_TRIMS[id];
  check(!!trim, `trim ${id}: no data`);
  check(trim?.id === id, `trim ${id}: mismatched id`);
  check(typeof trim?.name === 'string' && trim.name.length > 0, `trim ${id}: no name`);
  check(typeof trim?.short === 'string' && trim.short.length > 0, `trim ${id}: no UI label`);
}
check(resolveTrim('stripe') === 'stripe', 'stable trim id lookup failed');
check(resolveTrim('does-not-exist') === 'none', 'unknown trim did not fall back to none');
check(resolveTrim(1) === 'none', 'legacy numeric trim did not fall back to none');

check(COLORS.length === PALETTES.maluch.colors.length, 'legacy COLORS array is stale');
check(resolveColor(0).id === 'rosso', 'legacy index 0 should be Rosso');
check(colorById('cap-sonic')?.hex === 0x2f6fa8, 'stable id lookup failed');

// Rust overlay: only body pixels take it, strength is fixed, alpha gates it.
const clean = rustPixel(10, 20, 30, [200, 100, 50, 0]);
check(clean[0] === 10 && clean[1] === 20 && clean[2] === 30, 'transparent rust leaves paint alone');
const rusted = rustPixel(10, 20, 30, [200, 100, 50, 255], 1);
check(Math.abs(rusted[0] - (10 + (200 - 10) * RUST_STRENGTH)) < 1e-9, 'rust blends at the fixed strength');
check(rusted[1] > 20 && rusted[2] > 30, 'rust pulls the pixel toward its own tone');
const edge = rustPixel(10, 20, 30, [200, 100, 50, 255], 0);
check(edge[0] === 10 && edge[1] === 20 && edge[2] === 30, 'the body mask gates the rust');
check(RUST_STRENGTH > 0 && RUST_STRENGTH < 1, 'rust is a blend, not a repaint');

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  colors: Object.keys(PAINT_COLORS).length,
  palettes: Object.keys(PALETTES).length,
  trims: TRIM_IDS.length,
  models: MODELS.length,
}));
