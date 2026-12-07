// Listener distance attenuation for the synthesized vehicle sounds.
//
// The player's own car is the only sound source in the world, so while
// driving the listener sits at distance 0 and nothing changes. On foot the
// ear moves away from the parked car: full volume nearby, a smooth
// inverse-square-style roll-off after a few metres, silence well away.

export const DISTANCE_AUDIO = {
  near: 3,     // m — inside this radius the source is at full volume
  falloff: 7,  // m — scale of the roll-off
  max: 70,     // m — beyond this the source is muted
};

export function distanceGain(distance) {
  const d = Math.max(0, distance);
  if (d <= DISTANCE_AUDIO.near) return 1;
  if (d >= DISTANCE_AUDIO.max) return 0;
  const scaled = (d - DISTANCE_AUDIO.near) / DISTANCE_AUDIO.falloff;
  return 1 / (1 + scaled * scaled);
}
