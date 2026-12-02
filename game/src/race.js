// Senja Speedway — the race itself: the starting grid, the clock, the
// checkpoint gates that make a lap count, positions, and the finish.
// A lap only counts when the car passes all eight gates in order and
// then crosses the start/finish line, so cutting across the infield
// gains nothing.
import { CAR, RACE } from './config.js';
import { buildTrack, pointAt } from './track.js';
import { aiDrive } from './ai.js';
import { collideCars, createCar, raceProgress, stepCar } from './physics.js';

const GATE_RADIUS = 135;

export function createRace() {
  const track = buildTrack();
  const cars = [];
  // 2x2 grid behind the line, player last so there is always someone to
  // chase: slot order RANI, BIMO, SARI, YOU.
  const gridOrder = [1, 2, 3, 0];
  for (let slot = 0; slot < RACE.cars; slot += 1) {
    const carIndex = gridOrder[slot];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const behind = 55 + row * 62;
    const side = col === 0 ? -36 : 36;
    const at = pointAt(track, track.length - behind);
    const x = at.x - at.tx * 0 + -at.ty * side;
    const y = at.y + at.tx * side;
    const car = createCar(carIndex, x, y, at.angle);
    car.trackS = track.length - behind;
    car.trackIndex = Math.floor(((track.length - behind) / track.length) * track.count);
    car.lateral = side;
    // Unwrapped sample index: 0 is the start/finish line, negative
    // behind it, growing past `count` each lap. The lap gates read it.
    car.u = car.trackIndex - track.count;
    car.gateCount = 0;
    car.gateInside = false;
    car.lineAt = track.count;
    cars.push(car);
  }
  // cars[0] is the player (index 0); reorder so index matches slot.
  cars.sort((a, b) => a.index - b.index);
  return {
    track,
    cars,
    raceTime: 0,
    running: false,
    over: false,
    position: 4,
    bestLap: null,
    bestTotal: null,
  };
}

export function resetRace(race) {
  const fresh = createRace();
  race.cars = fresh.cars;
  race.raceTime = 0;
  race.running = false;
  race.over = false;
  race.position = 4;
  race.bestLap = fresh.bestLap;
}

function advanceGatesAndLaps(race, car, prevIndex) {
  const track = race.track;
  // Unwrapped index: how far along the loop the car has really driven.
  // The delta is wrapped into (-count/2, count/2] so one step never
  // jumps the car across the loop.
  let delta = car.trackIndex - prevIndex;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.u += delta;
  // Gates are physical circles on the road, taken in order, and each one
  // only counts on entry: sitting inside a gate's circle must not tick
  // it over and over. Cutting across the infield misses the circles, so
  // a shortcut lap never counts.
  if (car.gateCount < RACE.checkpoints - 1) {
    const gate = track.checkpoints[car.gateCount + 1];
    const dx = car.x - gate.x;
    const dy = car.y - gate.y;
    const inside = dx * dx + dy * dy < GATE_RADIUS * GATE_RADIUS;
    if (inside && !car.gateInside) {
      car.gateCount += 1;
      // All gates collected: the lap ends at the next line crossing,
      // never wherever the last gate happens to sit.
      if (car.gateCount >= RACE.checkpoints - 1 && car.lineAt <= car.u) {
        car.lineAt = (Math.floor(car.u / track.count) + 1) * track.count;
      }
    }
    car.gateInside = inside;
  }
  // The lap completes at the next line crossing after all seven gates.
  if (car.gateCount >= RACE.checkpoints - 1 && car.u >= car.lineAt) {
    car.gateCount = 0;
    car.gateInside = false;
    car.lineAt += track.count;
    const lapMs = Math.round((race.raceTime - car.lapStartTime) * 1000);
    car.lapTimes.push(lapMs);
    car.lapStartTime = race.raceTime;
    if (car.index === 0 && (race.bestLap === null || lapMs < race.bestLap)) race.bestLap = lapMs;
    car.lap += 1;
    if (car.lap > RACE.laps && !car.finished) {
      car.finished = true;
      car.finishTime = race.raceTime * 1000;
    }
  }
}

/**
 * Advance the whole race one fixed step. `playerDrive` is the player's
 * { steer, throttle }; the AI drives itself. Returns skid and dust
 * events for the renderer to draw.
 */
export function stepRace(race, playerDrive, dt) {
  const skids = [];
  const dust = [];
  const player = race.cars[0];
  const playerProgress = raceProgress(player, race.track.length);
  const prevIndices = race.cars.map((c) => c.trackIndex);
  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    // A finished rival keeps driving (slow parade lap) instead of
    // freezing on the road where the player still has to pass.
    const drive = car.finished
      ? aiDrive(car, i - 1, race.track, playerProgress, race.track.length)
      : i === 0
        ? playerDrive
        : aiDrive(car, i - 1, race.track, playerProgress, race.track.length);
    const before = { x: car.x, y: car.y };
    const fx = stepCar(car, drive, race.track, dt);
    if (fx.skidding) {
      const bx = before.x - Math.cos(car.angle) * 16;
      const by = before.y - Math.sin(car.angle) * 16;
      skids.push([bx - 8, by - 8, car.x - 8, car.y - 8]);
      skids.push([bx + 8, by + 8, car.x + 8, car.y + 8]);
      // A sliding car smokes from its rear wheels, so the drift reads
      // even before the skid marks are noticed.
      dust.push([bx, by]);
    }
    if (fx.dust) dust.push([car.x, car.y]);
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    if (!car.finished) advanceGatesAndLaps(race, car, prevIndices[i]);
    car.progress = raceProgress(car, race.track.length);
  }
  const order = [...race.cars].sort((a, b) => b.progress - a.progress);
  race.position = order.indexOf(player) + 1;
  race.raceTime += dt;
  if (player.finished) race.over = true;
  return { skids, dust };
}
