// Pure document + geometry helpers for the standalone visual map editor.

export const MAP_FORMAT = 'overdrive-track';
export const MAP_VERSION = 1;
export const MIN_CONTROL_POINTS = 3;

// The Overdrive Test Ring, kept in sync with src/data/track.js's ring def.
export const DEFAULT_CONTROL = [
  [150, 150], [210, 150], [235, 160], [245, 185], [240, 215], [220, 235],
  [195, 245], [175, 240], [165, 220], [170, 200], [155, 190], [140, 195],
  [125, 180], [130, 160],
];

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createDocument(overrides = {}) {
  return normalizeDocument({
    format: MAP_FORMAT,
    version: MAP_VERSION,
    id: 'custom-map',
    name: 'Custom Map',
    width: 9,
    control: clone(DEFAULT_CONTROL),
    ...overrides,
  });
}

export function slugify(value, fallback = 'custom-map') {
  const slug = String(value ?? '').trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || fallback;
}

export function normalizeDocument(input) {
  const src = input && typeof input === 'object' ? input : {};
  const rawControl = Array.isArray(src.control) ? src.control : clone(DEFAULT_CONTROL);
  const finite = (value) => { const n = Number(value); return Number.isFinite(n) ? n : NaN; };
  const control = rawControl.map((p) => {
    if (Array.isArray(p)) return [finite(p[0]), finite(p[1])];
    if (p && typeof p === 'object') return [finite(p.x ?? p[0]), finite(p.y ?? p[1])];
    return [NaN, NaN];
  });
  return {
    format: MAP_FORMAT,
    version: MAP_VERSION,
    id: slugify(src.id ?? src.name, 'custom-map'),
    name: String(src.name ?? 'Custom Map').trim() || 'Custom Map',
    width: src.width === undefined ? 9 : finite(src.width),
    control: control.length ? control : clone(DEFAULT_CONTROL),
    drawRing: src.drawRing === undefined ? true : src.drawRing !== false,
  };
}

export function validateDocument(doc) {
  const errors = [];
  const warnings = [];
  if (!doc || typeof doc !== 'object') return { ok: false, errors: ['Document is not an object'], warnings };
  if (doc.format && doc.format !== MAP_FORMAT) errors.push(`format must be ${MAP_FORMAT}`);
  if (doc.version && doc.version !== MAP_VERSION) errors.push(`version must be ${MAP_VERSION}`);
  if (!doc.id || !/^[a-z0-9-]+$/.test(doc.id)) errors.push('id must contain only lowercase letters, digits and hyphens');
  if (!doc.name || !String(doc.name).trim()) errors.push('name is required');
  if (!Number.isFinite(doc.width) || doc.width <= 0) errors.push('width must be a positive number');
  if (!Array.isArray(doc.control)) {
    errors.push('control must be an array of [x, y] points');
  } else {
    if (doc.control.length < MIN_CONTROL_POINTS) errors.push(`need at least ${MIN_CONTROL_POINTS} control points`);
    doc.control.forEach((p, i) => {
      if (!Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
        errors.push(`control[${i}] must be [x, y] with finite numbers`);
      }
    });
    // Duplicate consecutive points create zero-length smoothed segments.
    for (let i = 0; i < doc.control.length; i++) {
      const a = doc.control[i], b = doc.control[(i + 1) % doc.control.length];
      if (Array.isArray(a) && Array.isArray(b)
        && Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(b[0]) && Number.isFinite(b[1])
        && Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) {
        errors.push(`control[${i}] and control[${(i + 1) % doc.control.length}] are duplicate points`);
      }
    }
    if (hasSelfIntersection(doc.control)) warnings.push('centerline crosses itself; some renderers or physics prefer a simple closed loop');
    if (closedLength(doc.control) < 1) errors.push('track length must be positive');
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

export function smoothControl(control, steps = 24) {
  if (!Array.isArray(control) || control.length === 0) return [];
  const n = control.length;
  const pts = [];
  const safe = control.map((p) => [Number(p?.[0]) || 0, Number(p?.[1]) || 0]);
  for (let i = 0; i < n; i++) {
    const p0 = safe[(i - 1 + n) % n], p1 = safe[i];
    const p2 = safe[(i + 1) % n], p3 = safe[(i + 2) % n];
    for (let s = 0; s < steps; s++) pts.push(catmull(p0, p1, p2, p3, s / steps));
  }
  return pts;
}

export function closedLength(pts) {
  if (!Array.isArray(pts) || pts.length < 2) return 0;
  let length = 0;
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    if (!a || !b) continue;
    length += Math.hypot(Number(b[0]) - Number(a[0]), Number(b[1]) - Number(a[1])) || 0;
  }
  return length;
}

export function documentBounds(doc, includeSampled = true) {
  const pts = includeSampled ? smoothControl(doc?.control ?? []) : (doc?.control ?? []);
  if (!pts.length) return { minX: -50, minY: -50, maxX: 50, maxY: 50 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const pad = Math.max(12, Number(doc?.width ?? 9) * 2);
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export function checkpointsFor(pts, count = 8) {
  const sampled = pts.length > 1 ? pts : [];
  if (!sampled.length) return [];
  // Checkpoints in Overdrive are spaced by arc length. Approximate here for a
  // visual editor preview; track.js recomputes exact checkpoints for real use.
  const lengths = [0];
  let length = 0;
  for (let i = 1; i <= sampled.length; i++) {
    const a = sampled[i - 1], b = sampled[i % sampled.length];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    lengths.push(length);
  }
  const total = lengths[lengths.length - 1] || 1;
  const out = [];
  for (let k = 0; k < count; k++) {
    const d = (k * total) / count;
    let i = 0;
    while (i < lengths.length - 2 && lengths[i + 1] < d) i++;
    const t = (d - lengths[i]) / (lengths[i + 1] - lengths[i] || 1);
    const a = sampled[i], b = sampled[(i + 1) % sampled.length];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

export function toOverdriveTrack(doc) {
  const clean = normalizeDocument(doc);
  return {
    id: clean.id,
    name: clean.name,
    width: clean.width,
    drawRing: clean.drawRing,
    control: clone(clean.control),
  };
}

// ---------- self-intersection check ----------

function orientation(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a, b, p) {
  return Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0])
    && Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1]);
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orientation(a, b, c), o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a), o4 = orientation(c, d, b);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  const eps = 1e-9;
  if (Math.abs(o1) < eps && onSegment(a, b, c)) return true;
  if (Math.abs(o2) < eps && onSegment(a, b, d)) return true;
  if (Math.abs(o3) < eps && onSegment(c, d, a)) return true;
  if (Math.abs(o4) < eps && onSegment(c, d, b)) return true;
  return false;
}

export function hasSelfIntersection(points) {
  if (!Array.isArray(points) || points.length < 4) return false;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    if (!a || !b) continue;
    for (let j = i + 1; j < n; j++) {
      if (j === i || j === (i + 1) % n || i === (j + 1) % n) continue;
      if (i === 0 && j === n - 1) continue;
      const c = points[j], d = points[(j + 1) % n];
      if (!c || !d) continue;
      if (segmentsIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}
