// Senja Speedway — the three AI rivals. Each one chases a point on the
// racing line a little ahead of itself, brakes for the bend it can see
// coming, and holds its own lane offset so the field spreads across the
// road. Rubber-banding keeps the race close: a rival far behind the
// player finds a little extra pace, one far ahead eases off — never
// enough to feel rigged, just enough that nobody runs away with it.
import { CAR } from './config.js';
import { curvatureAhead, pointAt } from './track.js';

const LANE_OFFSETS = [-34, 4, 34];
const BASE_SKILL = [0.97, 1.0, 0.94];

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Drive inputs for one AI car. `playerProgress` is the player's race
 * progress (same units as the car's), used only for rubber-banding.
 */
export function aiDrive(car, aiSlot, track, playerProgress, trackLength) {
  const lookAhead = 95 + Math.abs(car.speed) * 0.42;
  const lane = LANE_OFFSETS[aiSlot % LANE_OFFSETS.length];
  const target = pointAt(track, car.trackS + lookAhead);
  const aimX = target.x - target.ty * lane;
  const aimY = target.y + target.tx * lane;
  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  const diff = angleDiff(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const bend = curvatureAhead(track, car.trackS, 320);
  let targetSpeed = CAR.maxSpeed * BASE_SKILL[aiSlot % BASE_SKILL.length];
  if (bend > 0.55) targetSpeed *= 0.58;
  else if (bend > 0.3) targetSpeed *= 0.78;

  // Rubber-band: stay within a few seconds of the player either way.
  const gap = playerProgress - (car.lap - 1) * trackLength - car.trackS;
  if (gap > 500) targetSpeed *= 1.09;
  else if (gap > 260) targetSpeed *= 1.04;
  else if (gap < -500) targetSpeed *= 0.92;
  else if (gap < -260) targetSpeed *= 0.96;

  const throttle = car.speed < targetSpeed ? 1 : (car.speed > targetSpeed + 60 ? -0.7 : 0);
  return { steer, throttle };
}

/** Steer the player car along the racing line, no rubber-banding. */
export function autopilotPlayer(car, track) {
  const lookAhead = 95 + Math.abs(car.speed) * 0.42;
  const target = pointAt(track, car.trackS + lookAhead);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const bend = curvatureAhead(track, car.trackS, 320);
  let targetSpeed = CAR.maxSpeed * 0.99;
  if (bend > 0.55) targetSpeed *= 0.58;
  else if (bend > 0.3) targetSpeed *= 0.78;
  const throttle = car.speed < targetSpeed ? 1 : (car.speed > targetSpeed + 60 ? -0.7 : 0);
  return { steer, throttle };
}
