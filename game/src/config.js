// Senja Speedway — shared constants for the whole game.
// One place for every number the other modules agree on: the world size,
// the race format, the car physics and the look of the sunset circuit.
export const WORLD = { width: 2600, height: 1500 };

export const VIEW = { width: 1280, height: 480 };

export const RACE = {
  laps: 3,
  cars: 4,
  checkpoints: 8,
  countdownSeconds: 3,
};

export const TRACK = {
  halfWidth: 78,
  // Hand-designed circuit control points (world units), in driving order.
  // Bottom straight, right sweeper + hairpin, top straight, chicane,
  // left hairpin, back down to the start/finish line.
  points: [
    [350, 1180],
    [950, 1230],
    [1550, 1200],
    [2050, 1120],
    [2320, 880],
    [2380, 560],
    [2150, 330],
    [1700, 260],
    [1380, 300],
    [1240, 430],
    [1020, 330],
    [620, 300],
    [330, 480],
    [280, 820],
    [300, 1050],
  ],
  samples: 720,
};

export const CAR = {
  length: 46,
  width: 22,
  radius: 21,
  accel: 470,
  brake: 980,
  reverseMax: 190,
  maxSpeed: 520,
  offTrackMax: 215,
  steerRate: 2.7,
  grip: 3.4,
  drag: 0.35,
  offTrackDrag: 1.5,
};

export const PLAYER_COLORS = ['#ff5a3c', '#2f9dff', '#ffcf3d', '#3ddc84'];
export const PLAYER_NAMES = ['YOU', 'RANI', 'BIMO', 'SARI'];

export const STEP = 1 / 60;
export const BEST_LAP_KEY = 'senja-speedway-best-lap-ms';
export const BEST_TOTAL_KEY = 'senja-speedway-best-total-ms';
export const MUTE_KEY = 'senja-speedway-muted';
