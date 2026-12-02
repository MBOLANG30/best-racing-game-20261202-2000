// Senja Speedway — car physics: one small arcade model shared by the
// player and the AI. Acceleration, braking and reverse; steering that
// bites harder at low speed; grass and sand that drag the car down;
// light bumper-to-bumper collisions. No car ever teleports: the track
// module keeps every car honest about where the road is.
import { CAR, TRACK } from './config.js';
import { nearestOnTrack } from './track.js';

export function createCar(index, x, y, angle) {
  return {
    index,
    x,
    y,
    angle,
    speed: 0,
    steer: 0,
    throttle: 0,
    offTrack: false,
    lap: 1,
    trackIndex: 0,
    trackS: 0,
    lateral: 0,
    lapTimes: [],
    lapStartTime: 0,
    totalTime: 0,
    finished: false,
    finishTime: 0,
    progress: 0,
    skidding: false,
    dust: 0,
  };
}

/**
 * Advance one car a fixed step. Returns skid/dust signals for the renderer.
 * `drive` is { steer: -1..1, throttle: -1..1 }.
 */
export function stepCar(car, drive, track, dt) {
  car.steer = drive.steer;
  car.throttle = drive.throttle;

  const onRoad = Math.abs(car.lateral) <= TRACK.halfWidth - 4;
  car.offTrack = !onRoad;

  const topSpeed = onRoad ? CAR.maxSpeed : CAR.offTrackMax;
  if (drive.throttle > 0) car.speed += CAR.accel * drive.throttle * dt;
  else if (drive.throttle < 0) {
    if (car.speed > 12) car.speed -= CAR.brake * dt;
    else car.speed += CAR.accel * 0.55 * drive.throttle * dt;
  }
  car.speed -= car.speed * (onRoad ? CAR.drag : CAR.offTrackDrag) * dt * 0.5;
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - CAR.brake * 1.6 * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  if (Math.abs(car.speed) < 4 && drive.throttle === 0) car.speed = 0;

  const speedFactor = Math.min(Math.abs(car.speed) / CAR.maxSpeed, 1);
  const steerAuthority = 1.15 - speedFactor * 0.55;
  car.angle += drive.steer * steerAuthority * CAR.steerRate * (car.speed / CAR.maxSpeed) * dt * 2.2;
  if (car.speed < 0) car.angle -= drive.steer * steerAuthority * CAR.steerRate * 0.5 * dt;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.trackS = near.s;
  car.lateral = near.lateral;

  const hardTurn = Math.abs(drive.steer) > 0.6 && Math.abs(car.speed) > 380;
  car.skidding = hardTurn && onRoad;
  car.dust = car.offTrack && Math.abs(car.speed) > 120 ? 1 : 0;
  return { skidding: car.skidding, dust: car.dust > 0 };
}

/** Push two overlapping cars apart and trade a little speed along the hit. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.radius * 1.7;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const along = (b.speed - a.speed) * 0.28;
  a.speed += along;
  b.speed -= along;
  return true;
}

/** Distance along the whole race so far, used for positions. */
export function raceProgress(car, trackLength) {
  return (car.lap - 1) * trackLength + car.trackS + (car.finished ? trackLength * 10 : 0);
}
