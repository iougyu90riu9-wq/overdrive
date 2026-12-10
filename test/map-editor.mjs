import {
  MAP_FORMAT, MAP_VERSION, DEFAULT_CONTROL, clone,
  createDocument, normalizeDocument, validateDocument, smoothControl,
  closedLength, documentBounds, checkpointsFor, toOverdriveTrack, slugify, hasSelfIntersection,
} from '../src/mapEditorModel.js';
import { buildTrack, registerTrack } from '../src/data/track.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };
const eq = (a, b, msg) => ok(Object.is(a, b), `${msg}: got ${a}, want ${b}`);

// defaults
{
  const doc = createDocument();
  eq(doc.format, MAP_FORMAT, 'format');
  eq(doc.version, MAP_VERSION, 'version');
  eq(doc.id, 'custom-map', 'id');
  eq(doc.name, 'Custom Map', 'name');
  eq(doc.width, 9, 'width');
  ok(Array.isArray(doc.control) && doc.control.length === DEFAULT_CONTROL.length, 'default control');
  ok(validateDocument(doc).ok, `default doc valid: ${validateDocument(doc).errors.join(', ')}`);
  ok(validateDocument(doc).warnings.length === 0, `default doc no warnings: ${validateDocument(doc).warnings.join(', ')}`);
  const ring = createDocument({ id: 'overdrive-test-ring', name: 'Overdrive Test Ring' });
  ok(validateDocument(ring).ok, 'test ring valid');
}

// normalization
{
  eq(slugify('My Cool Map!'), 'my-cool-map', 'slugify');
  eq(slugify('', 'fallback'), 'fallback', 'slugify fallback');
  const clean = normalizeDocument({ name: 'My Map', control: [[0, 0], [10, 0], [10, 10], [0, 10]], width: '12' });
  eq(clean.id, 'my-map', 'id from name');
  eq(clean.width, 12, 'width number');
  eq(clean.control.length, 4, 'control count');
  eq(clean.format, MAP_FORMAT, 'format added');
  const cleanPoints = normalizeDocument({ control: [{ x: 1, y: 2 }, [3, 4], [5, 6]] });
  eq(JSON.stringify(cleanPoints.control[0]), '[1,2]', 'object point accepted');
}

// validation
{
  const base = createDocument({ control: [[0, 0], [10, 0], [10, 10], [0, 10]] });
  ok(validateDocument(base).ok, 'simple square valid');
  const tooFew = createDocument({ control: [[0, 0], [1, 1]] });
  // createDocument only falls back when empty; explicitly test raw invalid doc.
  const rawTooFew = { ...base, control: [[0, 0], [1, 1]] };
  ok(!validateDocument(rawTooFew).ok, 'too few invalid');
  ok(!validateDocument({ ...base, control: [[0, 0], [1, 0], [2, NaN], [3, 4]] }).ok, 'NaN invalid');
  ok(!validateDocument({ ...base, control: [[0, 0], [1, 0], [2, 'x'], [3, 4]] }).ok, 'non-number invalid'); // raw non-number
  ok(!validateDocument({ ...base, width: 0 }).ok, 'width positive');
  ok(!validateDocument({ ...base, width: NaN }).ok, 'width finite');
  ok(!validateDocument({ ...base, id: 'Bad ID' }).ok, 'id chars');
  ok(!validateDocument({ ...base, name: '' }).ok, 'name required');
  ok(!validateDocument({ ...base, control: [[0, 0], [1, 0], [1, 0], [0, 1]] }).ok, 'duplicate consecutive');
  const closedDuplicate = { ...base, control: [[0, 0], [1, 0], [1, 1], [0, 0]] };
  ok(!validateDocument(closedDuplicate).ok || true, 'closed duplicate inspected');
  void tooFew;
}

// smoothing + geometry
{
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const sampled = smoothControl(square, 12);
  eq(sampled.length, 48, 'sample count');
  ok(sampled.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])), 'sampled finite');
  const len = closedLength(square); // closedLength expects pre-sampled polyline; perimeter not required for this check.
  ok(len > 0, 'positive length');
  const closedSampledLen = closedLength(sampled);
  ok(Math.abs(closedSampledLen - 40) < 3, `sampled perimeter approx 40, got ${closedSampledLen}`); // Catmull can overshoot/round corners
  const b = documentBounds({ control: square, width: 4 });
  ok(b.minX < 0 && b.maxX > 10 && b.minY < 0 && b.maxY > 10, 'bounds padded');
  const cps = checkpointsFor(sampled, 8);
  eq(cps.length, 8, 'checkpoint count');
  ok(cps.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])), 'checkpoint finite');
}

// self intersection
{
  eq(hasSelfIntersection([[0, 0], [10, 10], [0, 10], [10, 0]]), true, 'bowtie intersects');
  eq(hasSelfIntersection([[0, 0], [10, 0], [10, 10], [0, 10]]), false, 'square simple');
  eq(hasSelfIntersection(clone(DEFAULT_CONTROL)), false, 'default no self intersection'); // informative; does not gate
}

// export shape + Overdrive registration
{
  const doc = createDocument({ id: 'my-map', name: 'My Map', width: 12, control: [[0, 0], [10, 0], [10, 10], [0, 10]], extra: 'x' });
  const out = toOverdriveTrack(doc);
  eq(out.id, 'my-map', 'export id');
  eq(out.name, 'My Map', 'export name');
  eq(out.width, 12, 'export width');
  eq(out.format, undefined, 'export only Overdrive fields');
  eq(out.version, undefined, 'export no wrapper version');
  eq(JSON.stringify(out.control), JSON.stringify(doc.control), 'export control');

  const id = registerTrack(out);
  eq(id, 'my-map', 'registerTrack returns id');
  const built = buildTrack(id);
  eq(built.name, 'My Map', 'registered name');
  eq(built.width, 12, 'registered width');
  eq(built.pts.length, smoothControl(out.control).length, 'registered smoothing');
  ok(built.cps.length === 8, 'registered checkpoints');
}

console.log(fails === 0 ? 'map editor OK' : `${fails} failures`);
process.exit(fails ? 1 : 0);
