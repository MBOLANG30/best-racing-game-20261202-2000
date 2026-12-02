// Senja Speedway — boot and the one loop. The game moves between five
// screens: menu, countdown, race, paused, results. The race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one) and
// the renderer paints what is there. ?shot=start|corner|overtake|results
// stages a deterministic scene instead of running the loop.
//
// Exposes window.__senja = { game } for the play-test tool: the screen,
// lap, speed, position and times are all readable live.
import { BEST_LAP_KEY, BEST_TOTAL_KEY, CAR, PLAYER_COLORS, PLAYER_NAMES, RACE, STEP } from './config.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRace, resetRace, stepRace } from './race.js';
import { autopilotPlayer } from './ai.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_MENU, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS } from './render.js';
import { drawCountdown, drawHud, drawMenu, drawPaused, drawResults } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const startButton = document.getElementById('start-btn');

function readBest(key) {
  try {
    const value = Number.parseInt(window.localStorage.getItem(key) ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function saveBest(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): bests last this visit only.
  }
}

function runShot(name) {
  // Screenshot scenes never show the DOM Start button: the canvas draws
  // its own screens, and the button would sit on top of the road.
  if (startButton) startButton.style.display = 'none';
  const staged = stageShot(name, seed);
  const race = staged.race;
  race.colors = PLAYER_COLORS;
  race.names = PLAYER_NAMES;
  race.bestLap = race.bestLap ?? readBest(BEST_LAP_KEY);
  race.bestTotal = race.bestTotal ?? readBest(BEST_TOTAL_KEY);
  race.muted = false;
  const renderer = createRenderer(canvas);
  const ctx = canvas.getContext('2d');
  let painted = 0;
  function paint() {
    renderer.draw(race);
    if (staged.screen === SCREEN_RACE || staged.screen === SCREEN_RESULTS) drawHud(ctx, race);
    if (staged.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, staged.countdown);
    if (staged.screen === SCREEN_RESULTS) drawResults(ctx, race);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  window.__senja = { game: race, screen: staged.screen };
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  const audio = createAudio();
  const renderer = createRenderer(canvas);
  const ctx = canvas.getContext('2d');
  const race = createRace();
  race.colors = PLAYER_COLORS;
  race.names = PLAYER_NAMES;
  race.bestLap = readBest(BEST_LAP_KEY);
  race.bestTotal = readBest(BEST_TOTAL_KEY);
  race.muted = audio.muted;

  let screen = SCREEN_MENU;
  let countdownLeft = RACE.countdownSeconds;
  let lastCountShown = RACE.countdownSeconds + 1;
  let accumulator = 0;
  let last = performance.now();
  let demoTime = 0;

  window.__senja = { game: race, screen };

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetRace(race);
    race.bestLap = readBest(BEST_LAP_KEY);
    race.bestTotal = readBest(BEST_TOTAL_KEY);
    for (const car of race.cars) car.lapStartTime = 0;
    countdownLeft = RACE.countdownSeconds;
    lastCountShown = RACE.countdownSeconds + 1;
    race.running = false;
    screen = SCREEN_COUNTDOWN;
    window.__senja.screen = screen;
    audio.unlock();
    announce('Get ready. Three, two, one, go!');
  }

  function finishRace() {
    screen = SCREEN_RESULTS;
    window.__senja.screen = screen;
    const player = race.cars[0];
    const totalMs = Math.round(player.finishTime);
    if (race.bestTotal === null || totalMs < race.bestTotal) {
      race.bestTotal = totalMs;
      saveBest(BEST_TOTAL_KEY, totalMs);
    }
    if (race.bestLap !== null) saveBest(BEST_LAP_KEY, race.bestLap);
    audio.finish();
    audio.engine(0, CAR.maxSpeed, false);
    announce(`Race over. You finished ${race.position} of 4 in ${totalMs} milliseconds. Press Enter to race again.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      race.muted = audio.toggleMute();
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_MENU || screen === SCREEN_RESULTS) startRace();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_RACE;
        window.__senja.screen = screen;
        announce('Racing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_RACE) {
        screen = SCREEN_PAUSED;
        window.__senja.screen = screen;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_RACE;
        window.__senja.screen = screen;
        announce('Racing.');
      }
    }
    if (actions & ACTION_RESTART && screen === SCREEN_RESULTS) startRace();
  }

  function step() {
    if (screen === SCREEN_MENU) {
      // Attract mode: the autopilot laps the circuit behind the menu.
      // When the demo race ends, re-grid it so the menu never shows a
      // frozen field.
      if (race.over) {
        resetRace(race);
        demoTime = 0;
      }
      demoTime += STEP;
      const fx = stepRace(race, autopilotPlayer(race.cars[0], race.track), STEP);
      for (const [x1, y1, x2, y2] of fx.skids) renderer.addSkid(x1, y1, x2, y2);
      return;
    }
    if (screen === SCREEN_COUNTDOWN) {
      countdownLeft -= STEP;
      const shown = Math.ceil(countdownLeft);
      if (shown !== lastCountShown && shown > 0) {
        lastCountShown = shown;
        audio.countdownTick(false);
      }
      if (countdownLeft <= 0) {
        screen = SCREEN_RACE;
        window.__senja.screen = screen;
        race.running = true;
        audio.countdownTick(true);
        announce('Go!');
      }
      return;
    }
    if (screen !== SCREEN_RACE) return;
    const drive = input.drive();
    const fx = stepRace(race, drive, STEP);
    for (const [x1, y1, x2, y2] of fx.skids) renderer.addSkid(x1, y1, x2, y2);
    for (const [x, y] of fx.dust) renderer.addDust(x, y);
    audio.engine(race.cars[0].speed, CAR.maxSpeed, true, race.cars[0].offTrack);
    if (race.over) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_MENU || screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE) {
      while (accumulator >= STEP && (screen === SCREEN_MENU || screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.engine(0, CAR.maxSpeed, false);
    }
    // The DOM Start button is only useful on the menu and results
    // screens; hide it while racing so it never covers the road.
    if (startButton) {
      startButton.style.display = (screen === SCREEN_MENU || screen === SCREEN_RESULTS) ? '' : 'none';
    }
    renderer.draw(race);
    if (screen === SCREEN_RACE || screen === SCREEN_PAUSED || screen === SCREEN_RESULTS) drawHud(ctx, race);
    if (screen === SCREEN_MENU) drawMenu(ctx, race);
    if (screen === SCREEN_COUNTDOWN) drawCountdown(ctx, Math.max(0, Math.ceil(countdownLeft)));
    if (screen === SCREEN_PAUSED) drawPaused(ctx);
    if (screen === SCREEN_RESULTS) drawResults(ctx, race);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACE) {
      screen = SCREEN_PAUSED;
      window.__senja.screen = screen;
      announce('Paused.');
    }
  });

  if (startButton) {
    startButton.addEventListener('click', () => {
      audio.unlock();
      if (screen === SCREEN_MENU || screen === SCREEN_RESULTS) startRace();
    });
  }

  announce('Senja Speedway. Press Enter or click Start Race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
