// Headless validation of the minimap's off-screen pointer geometry.
// Run: node test/minimap.mjs
import {
  edgePoint, edgeMarkers, formatDistance, fitView, clipSegment,
} from '../src/ui/minimap.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// The panel is MINI_W x MINI_H plus MINI_PAD on every side.
const box = { x: 0, y: 0, w: 206, h: 166 };
const inset = 12;
const cx = 103, cy = 83;

check(edgePoint(cx, cy, box, inset) === null, 'a point inside the inset rect needs no edge marker');
check(edgePoint(103, 12, box, inset) === null, 'the inset boundary counts as inside');

const right = edgePoint(300, cy, box, inset);
check(right && near(right.x, 194) && near(right.y, cy) && near(right.angle, 0), 'right edge points east');
const left = edgePoint(-100, cy, box, inset);
check(left && near(left.x, 12) && near(left.y, cy) && near(Math.abs(left.angle), Math.PI), 'left edge points west');
const top = edgePoint(cx, -100, box, inset);
check(top && near(top.x, cx) && near(top.y, 12) && near(top.angle, -Math.PI / 2), 'top edge points north');
const bottom = edgePoint(cx, 300, box, inset);
check(bottom && near(bottom.x, cx) && near(bottom.y, 154) && near(bottom.angle, Math.PI / 2), 'bottom edge points south');

// A diagonal target must meet one edge, not pile up in the corner.
const diag = edgePoint(300, 300, box, inset);
check(diag && near(diag.y, 154) && diag.x > cx && diag.x < 194, 'diagonal target lands on one edge');
const corner = edgePoint(300, 400, box, inset);
check(corner && near(corner.y, 154) && corner.x < 194, 'far diagonal never sits in the corner');

for (const p of [right, left, top, bottom, diag, corner]) {
  check(p.x >= 12 - 1e-9 && p.x <= 194 + 1e-9, 'edge x respects the inset');
  check(p.y >= 12 - 1e-9 && p.y <= 154 + 1e-9, 'edge y respects the inset');
  check(Number.isFinite(p.angle), 'edge angle is finite');
}
// A degenerate box falls back to a clamp instead of dividing by zero.
const degenerate = edgePoint(300, 83, { x: 0, y: 0, w: 20, h: 20 }, 12);
check(Number.isFinite(degenerate.x) && Number.isFinite(degenerate.y)
  && Number.isFinite(degenerate.angle), 'degenerate box stays finite');
check(edgePoint(300, 83, box, 0).x === 206, 'zero inset uses the panel border');

const target = (id, tx, ty, priority = 1, d = 100) => ({ id, tx, ty, priority, d });
const placed = edgeMarkers([
  target('far', 400, cy, 1, 900),
  target('near', 300, cy, 1, 100),
  target('inside', cx, cy, 0, 5),
  target('cp', cx, -100, 0, 200),
], box);
check(placed.length === 3, 'inside target skipped, crowded edge keeps every off-screen target');
check(placed[0].target.id === 'cp', 'checkpoint wins the priority sort');
check(placed[1].target.id === 'near', 'near shop wins over the far one');
check(placed[2].target.id === 'far' && placed[2].y !== 83, 'far shop slides along the edge');
check(Math.hypot(placed[1].x - placed[2].x, placed[1].y - placed[2].y) >= 18, 'slid markers keep their gap');

const split = edgeMarkers([target('near', 300, cy), target('above', 300, -100)], box);
check(split.length === 2, 'markers far apart on an edge both survive');

check(formatDistance(240) === '240m', 'short distance in metres');
check(formatDistance(999) === '999m', 'metres just under a kilometre');
check(formatDistance(1000) === '1.0km', 'kilometres at the threshold');
check(formatDistance(2400) === '2.4km', 'long distance in kilometres');

const area = { x: 10, y: 20, w: 200, h: 100 };
const bounds = { minX: -500, minY: -500, maxX: 500, maxY: 500 };
const fit = fitView(bounds, area);
check(near(fit.s, 0.1) && near(fit.ox, 110) && near(fit.oy, 70), 'fit scales and centres the world');
check(fit.view.minX <= -500 && fit.view.maxX >= 500
  && fit.view.minY <= -500 && fit.view.maxY >= 500, 'fit view covers the bounds');
const clipped = clipSegment(-10, 5, 20, 5, { minX: 0, maxX: 10, minY: 0, maxY: 10 });
check(clipped && near(clipped[0], 0) && near(clipped[2], 10), 'segment clipped to the view');
check(clipSegment(20, 20, 30, 30, { minX: 0, maxX: 10, minY: 0, maxY: 10 }) === null,
  'off-view segment is clipped away');

if (errors.length) {
  console.error('minimap FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, checks: 43 }));
