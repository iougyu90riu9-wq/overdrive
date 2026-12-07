// Pure geometry for the in-game minimap's off-screen pointers. No Phaser here:
// the clamp/declutter math is shared with DriveScene and tested headlessly in
// test/minimap.mjs.

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Project a world point into the panel's local pixel space. DriveScene uses
// the same view/scale/offset for both its static map and its marker layer.
export function project(x, y, view, s, ox, oy) {
  return { x: ox + (x - view.minX) * s, y: oy + (y - view.minY) * s };
}

// Clamp a projected point onto the panel border along the ray from its centre,
// returning the edge position and the outward angle for the arrow. Points that
// already sit inside the inset rect get no edge marker (their normal dot does
// the job). Using a ray rather than clamping x and y separately keeps diagonal
// targets on one edge instead of piling them up in a corner.
export function edgePoint(px, py, box, inset = 0) {
  const minX = box.x + inset, maxX = box.x + box.w - inset;
  const minY = box.y + inset, maxY = box.y + box.h - inset;
  if (px >= minX && px <= maxX && py >= minY && py <= maxY) return null;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const hx = (maxX - minX) / 2, hy = (maxY - minY) / 2;
  if (hx <= 0 || hy <= 0) {
    const x = clamp(px, minX, maxX), y = clamp(py, minY, maxY);
    return { x, y, angle: Math.atan2(py - cy, px - cx) };
  }
  const dx = px - cx, dy = py - cy;
  let k = Infinity;
  if (dx !== 0) k = Math.min(k, hx / Math.abs(dx));
  if (dy !== 0) k = Math.min(k, hy / Math.abs(dy));
  const x = cx + dx * k, y = cy + dy * k;
  return { x, y, angle: Math.atan2(dy, dx) };
}

// Priority/distance order is decided here so callers cannot accidentally let
// a far shop take the slot a checkpoint needs. Markers that land on the same
// spot slide along the border until they find room, so all three shops stay
// visible instead of one silently disappearing.
export function edgeMarkers(targets, box, { inset = 12, minGap = 18 } = {}) {
  const placed = [];
  const minX = box.x + inset, maxX = box.x + box.w - inset;
  const minY = box.y + inset, maxY = box.y + box.h - inset;
  const free = (p) => !placed.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < minGap);
  const sorted = [...targets].sort((a, b) =>
    (a.priority ?? 0) - (b.priority ?? 0) || (a.d ?? 0) - (b.d ?? 0));
  for (const target of sorted) {
    const e = edgePoint(target.tx, target.ty, box, inset);
    if (!e) continue;
    if (free(e)) { placed.push({ ...e, target }); continue; }
    const verticalEdge = Math.abs(e.x - minX) < 1e-6 || Math.abs(e.x - maxX) < 1e-6;
    let spot = null;
    for (const step of [1, -1, 2, -2, 3, -3]) {
      const candidate = verticalEdge
        ? { ...e, y: clamp(e.y + step * minGap, minY, maxY) }
        : { ...e, x: clamp(e.x + step * minGap, minX, maxX) };
      if (free(candidate)) { spot = candidate; break; }
    }
    if (spot) placed.push({ ...spot, target });
  }
  return placed;
}

export function formatDistance(metres) {
  return metres >= 1000 ? (metres / 1000).toFixed(1) + 'km' : Math.round(metres) + 'm';
}

// Liang–Barsky clip of a world-space segment to a visible rect. Shared by the
// HUD minimap and the full-screen atlas so both draw exactly the same roads.
export function clipSegment(x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  const edges = [[-dx, x1 - r.minX], [dx, r.maxX - x1], [-dy, y1 - r.minY], [dy, r.maxY - y1]];
  for (const [p, q] of edges) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}

// Fit a world bounds rect into a screen-space area, keeping the aspect ratio.
// The returned view is the world rect covered by the area, so callers can clip
// their static geometry to it. `margin` is in world metres.
export function fitView(bounds, area, margin = 0) {
  const w = (bounds.maxX - bounds.minX) + margin * 2;
  const h = (bounds.maxY - bounds.minY) + margin * 2;
  const s = Math.min(area.w / w, area.h / h);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const ox = area.x + area.w / 2 - cx * s;
  const oy = area.y + area.h / 2 - cy * s;
  return {
    s, ox, oy,
    view: {
      minX: cx - area.w / (2 * s), maxX: cx + area.w / (2 * s),
      minY: cy - area.h / (2 * s), maxY: cy + area.h / (2 * s),
    },
  };
}
