// Capsule footprint contact, shared by the traffic collision pass. Each car is
// two circles strung along its heading; the deepest overlap of the four circle
// pairs is the contact. `out` is reused by callers so the hot loop allocates
// nothing. The midpoint of the two facing surfaces gives the yaw impulse a
// real lever arm instead of pretending every hit is square-on.
export function capsuleContact(ax, ay, ar, bx, by, br, out) {
  const dx = bx - ax, dy = by - ay;
  const dist = Math.hypot(dx, dy) || 1e-6;
  const depth = ar + br - dist;
  if (depth <= 0 || depth <= out.depth) return false;
  const nx = -dx / dist, ny = -dy / dist; // from B (traffic) to A (player)
  out.depth = depth; out.nx = nx; out.ny = ny;
  out.x = (ax - nx * ar + bx + nx * br) * 0.5;
  out.y = (ay - ny * ar + by + ny * br) * 0.5;
  return true;
}

// Rigid-body impulse split without allocating: each car's delta-v is the
// total impulse times the other car's share of the combined mass.
export function impulseShares(massP, massT, out) {
  const total = massP + massT;
  out.player = massT / total;
  out.traffic = massP / total;
  return out;
}
