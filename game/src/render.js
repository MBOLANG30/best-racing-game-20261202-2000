// Senja Speedway — everything the eye sees, drawn procedurally on one
// canvas: the sunset beach around the circuit, the asphalt with its
// kerbs and centre dashes, the checkered start/finish line, skid marks,
// dust, and four cars told apart by colour, stripe and number. The
// camera follows the player; the HUD is drawn on top by hud.js.
import { TRACK, VIEW, WORLD } from './config.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

const CAMERA_SCALE = 0.72;

// Fixed decoration, placed once so every run looks the same.
const PALMS = [
  [520, 620], [760, 940], [1180, 620], [1560, 700], [1980, 640],
  [2280, 1250], [180, 620], [900, 1500 - 180], [2050, 1500 - 220],
  [420, 200], [1500, 1500 - 160], [2450, 420], [120, 1300],
];
const UMBRELLAS = [
  [2250, 1350, '#ff7a59'], [2380, 1400, '#2f9dff'], [2120, 1420, '#ffcf3d'],
  [240, 1400, '#3ddc84'], [360, 1440, '#ff7a59'],
];
const TYRE_STACKS = [
  [2220, 980], [2260, 700], [420, 620], [460, 380], [1330, 220], [1150, 520],
];

function traceCentrePath(ctx, track) {
  ctx.beginPath();
  const s = track.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

function drawGround(ctx, cam) {
  // Warm evening grass, darker toward the edges of the world.
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  g.addColorStop(0, '#8aa653');
  g.addColorStop(0.55, '#74914a');
  g.addColorStop(1, '#5d7f3c');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 40, cam.y - 40, cam.w + 80, cam.h + 80);
  // Mown stripes across the infield, subtle and cheap.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = 0; x < WORLD.width; x += 260) {
    ctx.fillRect(x, 0, 130, WORLD.height);
  }
  // Sand fringe along the bottom edge and a strip of sea at the top.
  ctx.fillStyle = '#e8c98a';
  ctx.fillRect(0, WORLD.height - 110, WORLD.width, 110);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, WORLD.height - 110, WORLD.width, 6);
  const sea = ctx.createLinearGradient(0, 0, 0, 130);
  sea.addColorStop(0, '#2f6fb4');
  sea.addColorStop(1, '#5aa3d6');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD.width, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 60; x < WORLD.width; x += 240) {
    ctx.fillRect(x, 42, 120, 3);
    ctx.fillRect(x + 90, 86, 90, 3);
  }
  // Sun glow in the top-left sky, the "senja" of Senja Speedway.
  const glow = ctx.createRadialGradient(180, 60, 10, 180, 60, 420);
  glow.addColorStop(0, 'rgba(255,176,92,0.85)');
  glow.addColorStop(1, 'rgba(255,176,92,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 640, 420);
}

function drawTrack(ctx, track) {
  // Asphalt: one wide dark stroke, then a lighter inner stroke.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentrePath(ctx, track);
  ctx.strokeStyle = '#2e323d';
  ctx.lineWidth = TRACK.halfWidth * 2 + 14;
  ctx.stroke();
  traceCentrePath(ctx, track);
  ctx.strokeStyle = '#414654';
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  // Edge lines.
  traceCentrePath(ctx, track);
  ctx.strokeStyle = '#f5f0e1';
  ctx.lineWidth = 5;
  ctx.setLineDash([]);
  ctx.stroke();
  // Centre dashes, drawn as short segments along the samples.
  ctx.strokeStyle = 'rgba(245,240,225,0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  traceCentrePath(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
  // White chevrons on the road before the two tightest corners, so a
  // driver sees the braking point coming.
  ctx.fillStyle = 'rgba(245,240,225,0.9)';
  for (const frac of [0.27, 0.62]) {
    const base = Math.floor(frac * track.count);
    for (let k = 0; k < 3; k += 1) {
      const s = track.samples[(base + k * 6) % track.count];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.beginPath();
      ctx.moveTo(16, -26);
      ctx.lineTo(30, 0);
      ctx.lineTo(16, 26);
      ctx.lineTo(6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  // Red/white kerbs on the two hairpins: short ticks across the edge.
  ctx.lineWidth = 12;
  for (const [from, to] of [[0.30, 0.38], [0.86, 0.94]]) {
    const a = Math.floor(from * track.count);
    const b = Math.floor(to * track.count);
    for (let i = a; i < b; i += 2) {
      const s = track.samples[i];
      const nx = -s.ty;
      const ny = s.tx;
      ctx.strokeStyle = i % 4 < 2 ? '#e0483e' : '#f5f0e1';
      ctx.beginPath();
      ctx.moveTo(s.x + nx * (TRACK.halfWidth - 2), s.y + ny * (TRACK.halfWidth - 2));
      ctx.lineTo(s.x + nx * (TRACK.halfWidth + 10), s.y + ny * (TRACK.halfWidth + 10));
      ctx.stroke();
    }
  }
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const nx = -s.ty;
  const ny = s.tx;
  const rows = 2;
  const cols = 8;
  const cellW = (TRACK.halfWidth * 2) / cols;
  const cellH = 11;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const along = (r - rows / 2) * cellH;
      const across = -TRACK.halfWidth + c * cellW;
      const cx = s.x + s.tx * along + nx * across;
      const cy = s.y + s.ty * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.fillRect(-cellH / 2, -cellW / 2, cellH, cellW);
      ctx.restore();
    }
  }
}

function drawDecor(ctx) {
  for (const [x, y] of PALMS) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(x - 3, y - 4, 6, 26);
    ctx.fillStyle = '#3f7d33';
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 16, y - 6 + Math.sin(a) * 10, 18, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a3b2e';
    ctx.beginPath();
    ctx.arc(x + 8, y + 2, 4, 0, Math.PI * 2);
    ctx.arc(x - 9, y + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, color] of UMBRELLAS) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 20, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 18);
    ctx.stroke();
  }
  for (const [x, y] of TYRE_STACKS) {
    ctx.fillStyle = '#1d1f24';
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3d46';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCar(ctx, car, color, name, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-23, -11, 46, 22, 7);
  ctx.fill();
  // Nose + rear wing.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(17, -11, 6, 22);
  ctx.fillRect(-25, -13, 5, 26);
  // Each car carries its own silhouette, not just its colour: the
  // player has the centre stripe, RANI twin stripes, BIMO a chevron
  // hood with a roof rack, SARI a wide spoiler and a front splitter.
  // At a glance, in a pack, the shape says who is who.
  const variant = car.index % 4;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (variant === 0) {
    ctx.fillRect(-20, -3, 40, 6);
  } else if (variant === 1) {
    ctx.fillRect(-20, -8, 40, 3);
    ctx.fillRect(-20, 5, 40, 3);
  } else if (variant === 2) {
    ctx.beginPath();
    ctx.moveTo(18, -7);
    ctx.lineTo(8, 0);
    ctx.lineTo(18, 7);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-12, -11, 3, 22);
    ctx.fillRect(-6, -11, 3, 22);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-26, -15, 6, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(20, -11, 3, 22);
  }
  // Cockpit + windshield.
  ctx.fillStyle = '#18202e';
  ctx.beginPath();
  ctx.roundRect(-4, -8, 14, 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.8)';
  ctx.beginPath();
  ctx.roundRect(8, -8, 5, 16, 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101216';
  ctx.fillRect(-16, -14, 9, 5);
  ctx.fillRect(-16, 9, 9, 5);
  ctx.fillRect(9, -14, 9, 5);
  ctx.fillRect(9, 9, 9, 5);
  ctx.restore();
  // Number plate above the car, always upright for readability.
  ctx.save();
  ctx.translate(car.x, car.y - 24);
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  ctx.beginPath();
  ctx.roundRect(-16, -9, 32, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 0, 1);
  ctx.restore();
  if (isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.roundRect(-27, -15, 54, 30, 9);
    ctx.stroke();
    ctx.restore();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const skids = [];
  const dust = [];

  function addSkid(x1, y1, x2, y2) {
    skids.push({ x1, y1, x2, y2, life: 1 });
    if (skids.length > 420) skids.splice(0, skids.length - 420);
  }

  function addDust(x, y) {
    dust.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 1, size: 5 + Math.random() * 7 });
    if (dust.length > 160) dust.splice(0, dust.length - 160);
  }

  function cameraFor(target) {
    const w = VIEW.width / CAMERA_SCALE;
    const h = VIEW.height / CAMERA_SCALE;
    let x = target.x - w / 2;
    let y = target.y - h / 2;
    x = Math.max(-60, Math.min(WORLD.width - w + 60, x));
    y = Math.max(-60, Math.min(WORLD.height - h + 60, y));
    return { x, y, w, h, scale: CAMERA_SCALE };
  }

  function draw(game) {
    const cam = cameraFor(game.cars[0]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);
    drawGround(ctx, cam);
    drawDecor(ctx);
    drawTrack(ctx, game.track);
    drawStartLine(ctx, game.track);
    // Skid marks fade slowly.
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const s of skids) {
      ctx.strokeStyle = `rgba(20,20,24,${0.5 * s.life})`;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      s.life -= 0.0016;
    }
    for (let i = skids.length - 1; i >= 0; i -= 1) if (skids[i].life <= 0) skids.splice(i, 1);
    // Dust puffs.
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const p = dust[i];
      p.x += p.vx * (1 / 60);
      p.y += p.vy * (1 / 60);
      p.life -= 0.03;
      if (p.life <= 0) { dust.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(232,201,138,${0.55 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    // Cars, rivals first so the player draws on top.
    for (let i = game.cars.length - 1; i >= 1; i -= 1) {
      drawCar(ctx, game.cars[i], game.colors[i], game.names[i], false);
    }
    drawCar(ctx, game.cars[0], game.colors[0], game.names[0], true);
    ctx.restore();
    return cam;
  }

  return { draw, addSkid, addDust, cameraFor };
}
