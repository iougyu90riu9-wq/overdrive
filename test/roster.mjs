// Headless validation of the country -> brand -> model -> variant tree.
// Run: npm run roster
import {
  COUNTRIES, BRANDS, ROSTER, MODELS,
  selectionTree, findModelPath, variantsFor,
} from '../src/data/cars.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const countryIds = new Set(COUNTRIES.map((c) => c.id));
const brandIds = new Set(BRANDS.map((b) => b.id));
check(countryIds.size === COUNTRIES.length, 'duplicate country id');
check(brandIds.size === BRANDS.length, 'duplicate brand id');
check(ROSTER.length === new Set(ROSTER.map((m) => m.id)).size, 'duplicate roster id');

for (const brand of BRANDS) {
  check(countryIds.has(brand.country), `${brand.id}: unknown country ${brand.country}`);
}
for (const model of ROSTER) {
  check(countryIds.has(model.country), `${model.id}: unknown country ${model.country}`);
  check(brandIds.has(model.brand), `${model.id}: unknown brand ${model.brand}`);
  check(BRANDS.find((b) => b.id === model.brand)?.country === model.country,
    `${model.id}: brand belongs to a different country`);
}

const tree = selectionTree();
check(tree.length === COUNTRIES.length, 'tree lost a country');
for (const country of tree) {
  check(country.children.length > 0, `${country.id}: no brands`);
  check(country.unlocked === country.children.some((b) => b.unlocked),
    `${country.id}: unlock flag is not derived from brands`);
  for (const brand of country.children) {
    check(brand.children.length > 0, `${brand.id}: no models`);
    check(brand.unlocked === brand.children.some((m) => m.unlocked),
      `${brand.id}: unlock flag is not derived from models`);
  }
}
check(tree.flatMap((c) => c.children).flatMap((b) => b.children).length === ROSTER.length,
  'tree lost a roster entry');

// Every drivable variant must be reachable from exactly one tree path.
MODELS.forEach((variant, i) => {
  const path = findModelPath(i);
  check(!!path, `model ${i} (${variant.id}) has no tree path`);
  if (path) {
    check(variantsFor(path.model).includes(variant), `model ${i}: path points at the wrong model`);
    check(path.country.unlocked && path.brand.unlocked && path.model.unlocked,
      `model ${i}: drivable variant sits under a locked node`);
  }
});

// Locked nodes are teasers: they must not expose a drivable variant.
for (const country of tree) {
  for (const brand of country.children) {
    for (const model of brand.children) {
      if (model.unlocked) continue;
      check(variantsFor(model).every((v) => !MODELS.includes(v) || v.locked),
        `${model.id}: locked model exposes a drivable variant`);
    }
  }
}

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  countries: COUNTRIES.length,
  brands: BRANDS.length,
  models: ROSTER.length,
  variants: MODELS.length,
}));
