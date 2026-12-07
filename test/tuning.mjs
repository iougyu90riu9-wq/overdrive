// Headless validation of the visual tuning registry (no Phaser needed).
// Guards the six Fiat overlays from Assets/tuning/, the Star flatbed and the
// Żuk A-13 tent, plus their slot model: parts in one slot are alternatives,
// different slots can be combined.
// Run: npm run tuning
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TUNING_PARTS, TUNING_SLOTS, PART_IDS,
  defaultTuning, tuningCode, parseTuning, activeParts, partById,
  tuningSlotsFor, sanitizeTuning,
} from '../src/data/tuning.js';
import { partPixel } from '../src/paint.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

check(PART_IDS.length === 8, 'expected six Fiat parts, the Star flatbed and the Żuk tent');
check(new Set(PART_IDS).size === PART_IDS.length, 'duplicate part id');

const slotIds = new Set(TUNING_SLOTS.map((s) => s.id));
check(slotIds.size === TUNING_SLOTS.length, 'duplicate slot id');
check(TUNING_SLOTS.length === 6, 'expected four Fiat slots plus the Star body and Żuk camp slots');

for (const id of PART_IDS) {
  const p = TUNING_PARTS[id];
  check(p.id === id, `${id}: mismatched id`);
  check(slotIds.has(p.slot), `${id}: unknown slot ${p.slot}`);
  check(typeof p.label === 'string' && p.label.length > 0, `${id}: no UI label`);
  check(typeof p.note === 'string' && p.note.length > 10, `${id}: no description`);
  check(/^(tune-|star-|zuk-)/.test(p.key), `${id}: asset key is not namespaced`);
  const dir = id === 'flatbed' ? 'Assets' : path.join('Assets', 'tuning');
  check(fs.existsSync(path.join(root, dir, p.file)),
    `${id}: source asset ${p.file} is missing`);
  check(TUNING_SLOTS.find((s) => s.id === p.slot).options.includes(id),
    `${id}: not listed in its slot`);
}

// Every option must resolve, and 'none' must be first in every slot.
for (const slot of TUNING_SLOTS) {
  check(slot.options[0] === 'none', `${slot.id}: stock option is not first`);
  for (const id of slot.options) {
    check(id === 'none' || partById(id)?.slot === slot.id,
      `${slot.id}: option ${id} points at the wrong part`);
  }
}

// Registry codes: 'stock' for a bare car, colon-separated ids otherwise.
const empty = defaultTuning();
check(Object.values(empty).every((v) => v === 'none'), 'default tuning has a part fitted');
check(tuningCode(empty) === 'stock', 'bare car did not encode as stock');
check(activeParts(empty).length === 0, 'bare car still has overlays');
check(parseTuning('stock').rear === 'none', 'stock code did not parse');
check(parseTuning(null).front === 'none', 'missing code did not parse');

const fitted = { ...empty, front: 'grille', glass: 'louver', rear: 'mini-wing' };
const code = tuningCode(fitted);
check(code === 'grille:louver:none:mini-wing:none:none', `unexpected tuning code ${code}`);
const parsed = parseTuning(code);
check(parsed.front === 'grille' && parsed.glass === 'louver' && parsed.rear === 'mini-wing',
  'tuning code did not round-trip');

// Draw order is front -> glass -> roof -> rear, even if the object was built
// in a different order. One part per slot maximum.
const stacked = activeParts({ front: 'grille', rear: 'back-spoiler', roof: 'roof-spoiler-ii', glass: 'none' });
check(stacked.length === 3, 'combining slots lost a part');
check(stacked.map((p) => p.id).join(',') === 'grille,roof-spoiler-ii,back-spoiler',
  'parts are not in draw order');
check(parseTuning('grille:bogus:none:mini-wing').glass === 'none',
  'an unknown part id was accepted');
check(parseTuning('grille:louver:back-spoiler:none').roof === 'none',
  'a part was accepted into the wrong slot');

// WING and ROOF are painted to match the body: white fill takes the RGB
// color, black outlines and dark finishes stay untouched.
check(TUNING_PARTS['mini-wing'].paint === true, 'WING is not paintable');
check(TUNING_PARTS['roof-spoiler'].paint === true, 'ROOF is not paintable');
const paintedWhite = partPixel(255, 255, 255, 0xc0392b);
check(Math.abs(paintedWhite[0] - 0xc0) < 1 && Math.abs(paintedWhite[1] - 0x39) < 1
  && Math.abs(paintedWhite[2] - 0x2b) < 1, 'white part fill did not take the paint hex');
check(partPixel(0, 0, 0, 0xc0392b).join(',') === '0,0,0', 'black outline was painted over');
check(partPixel(54, 54, 54, 0xc0392b).join(',') === '54,54,54',
  'dark (non-white) part finish was painted over');
const edge = partPixel(220, 220, 220, 0xc0392b);
check(edge[0] < 220 && edge[0] > 192, 'anti-aliased part edge should be partially painted');

// The preload scene must load each part under the key the registry expects.
const preload = fs.readFileSync(path.join(root, 'src', 'scenes', 'PreloadScene.js'), 'utf8');
for (const id of PART_IDS) {
  check(preload.includes(`'${TUNING_PARTS[id].key}'`), `${id}: not loaded by PreloadScene`);
}

// Parts are model-scoped: the Fiat gets its four bolt-on slots, the Star only
// the body slot, and saved selections are sanitized when switching families.
check(tuningSlotsFor({ id: '126-594' }).map((s) => s.id).join() === 'front,glass,roof,rear',
  'Maluch should see the four Fiat slots');
check(tuningSlotsFor({ id: 'star-25' }).map((s) => s.id).join() === 'bed',
  'Star should see only the body slot');
for (const id of ['zuk-a03', 'zuk-a13', 'zuk-a13m']) {
  check(tuningSlotsFor({ id }).map((s) => s.id).join() === 'camp',
    `${id} should see only the camp slot`);
}
check(tuningSlotsFor({ id: 'zuk-a05' }).length === 0,
  'the early Żuk has no bolt-on slots');
check(sanitizeTuning({ front: 'grille', bed: 'flatbed' }, { id: '126-594' }).bed === 'none',
  'a flatbed cannot follow the player into a Fiat');
check(sanitizeTuning({ camp: 'tent' }, { id: 'zuk-a05' }).camp === 'none',
  'the tent cannot follow the player into the A-05');
check(parseTuning('none:none:none:none:none:tent').camp === 'tent',
  'the tent did not survive a tuning code');

if (errors.length) {
  console.log(JSON.stringify({ ok: false, errors }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, parts: PART_IDS.length, slots: TUNING_SLOTS.length }));
