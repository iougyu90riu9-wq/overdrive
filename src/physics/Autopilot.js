// Pure-pursuit path follower with curvature-based speed targets.
// Used to validate the handling model headlessly in M2; becomes the
// AI driver base for rivals in M3.
import { nearestOnTrack, pointAtDistance, headingAt } from '../data/track.js';

export class Autopilot {
  constructor(track, skill = 0.8) {
    this.track = track;
    this.skill = skill;
    this.enabled = false;
  }

  drive(car) {
    const t = this.track;
    const near = nearestOnTrack(t, car.x, car.y);
    const d = t.cum[near.idx];
    const look = Math.max(9, Math.min(20, car.speed * 0.9));
    const target = pointAtDistance(t, d + look);
    const desired = Math.atan2(target.y - car.y, target.x - car.x);
    let diff = desired - car.heading;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, diff * 2.2));

    // curvature over the next ~14 m -> corner speed limit
    const h1 = headingAt(t, pointAtDistance(t, d + 8).idx);
    const h2 = headingAt(t, pointAtDistance(t, d + 22).idx);
    let dh = Math.abs(h2 - h1);
    if (dh > Math.PI) dh = 2 * Math.PI - dh;
    const curv = Math.max(0.004, dh / 14);
    const vTarget = Math.min(28, Math.sqrt((0.8 * 9.81) / curv) * this.skill);

    // Proportional pedals: binary full throttle / full brake saturates the
    // friction circle, which loses steering exactly where it is needed. It
    // also lights up a big turbo engine in the low gears, so ease off when
    // the driven wheels spin instead of digging a deeper hole.
    const err = vTarget - car.speed;
    let throttle = Math.max(0, Math.min(1, 0.25 + err * 0.35));
    let brake = Math.max(0, Math.min(0.8, -err * 0.25));
    if (car.wheelspin && car.speed > 2) throttle = Math.min(throttle, 0.3);

    // gearbox
    if (car.gear > 0 && car.rpm > car.v.redline * 0.85 && car.gear < car.gears.length) car.shift(1);
    if (car.gear > 1 && car.rpm < car.v.idleRpm * 1.6 && (car.gear > 2 || car.vf < 2)) car.shift(-1);
    if (car.gear === -1 && car.speed < 0.5) car.shift(1);

    return { throttle, brake, steer, handbrake: false };
  }
}
