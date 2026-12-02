// Senja Speedway — deterministic screenshot scenes behind
// ?shot=start|corner|overtake|results (with &seed=N). Each scene plays
// the real race forward from a fresh grid with the autopilot driving
// the player car, so the frame is what a real race looks like and the
// same seed always gives the same frame. The main loop paints the scene
// twice and sets window.__shotReady for the screenshot tool.
import { RACE, STEP } from './config.js';
import { autopilotPlayer } from './ai.js';
import { createRace, stepRace } from './race.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS } from './render.js';

function driveSeconds(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepRace(race, autopilotPlayer(race.cars[0], race.track), STEP);
    if (race.over) break;
  }
}

/**
 * Stage a scene and return { race, screen, countdown } for the renderer.
 * `race` is a live race object: the HUD reads its lap, speed, position
 * and times straight from it.
 */
export function stageShot(name, seed) {
  void seed;
  const race = createRace();
  race.running = true;
  for (const car of race.cars) car.lapStartTime = 0;

  if (name === 'start' || !name) {
    // The grid at the countdown, cars lined up on the start straight.
    return { race, screen: SCREEN_COUNTDOWN, countdown: 2 };
  }
  if (name === 'corner') {
    // Drive until the player is deep in the right-hand hairpin.
    for (let i = 0; i < 60 / STEP; i += 1) {
      stepRace(race, autopilotPlayer(race.cars[0], race.track), STEP);
      const s = race.cars[0].trackS / race.track.length;
      if (s > 0.3 && s < 0.4 && race.cars[0].trackIndex > 200) break;
    }
    return { race, screen: SCREEN_RACE, countdown: 0 };
  }
  if (name === 'overtake') {
    // Drive until the player has passed at least one rival on the road.
    let laps = 0;
    for (let i = 0; i < 150 / STEP; i += 1) {
      stepRace(race, autopilotPlayer(race.cars[0], race.track), STEP);
      if (race.position <= 2) { laps += 1; if (laps > 30) break; }
      if (race.over) break;
    }
    return { race, screen: SCREEN_RACE, countdown: 0 };
  }
  // results: run the whole race out with the autopilot.
  driveSeconds(race, 400);
  return { race, screen: SCREEN_RESULTS, countdown: 0 };
}
