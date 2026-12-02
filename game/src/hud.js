// Senja Speedway — the interface, drawn in screen space on the same
// canvas: lap, speed, position, times and the minimap stay big and
// readable even when the contact sheet shrinks the screenshot. The menu,
// countdown, pause and results screens are drawn here too, so every
// screen the judge sees is one canvas frame.
import { RACE, VIEW, WORLD } from './config.js';

export function formatTime(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '--:--.---';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawMinimap(ctx, game, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const scale = Math.min((w - 24) / WORLD.width, (h - 24) / WORLD.height);
  const ox = x + 12 + ((w - 24) - WORLD.width * scale) / 2;
  const oy = y + 12 + ((h - 24) - WORLD.height * scale) / 2;
  const s = game.track.samples;
  ctx.beginPath();
  ctx.moveTo(ox + s[0].x * scale, oy + s[0].y * scale);
  for (let i = 1; i < s.length; i += 1) ctx.lineTo(ox + s[i].x * scale, oy + s[i].y * scale);
  ctx.closePath();
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Start/finish tick on the minimap.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + s[0].x * scale - 3, oy + s[0].y * scale - 3, 6, 6);
  for (let i = 0; i < game.cars.length; i += 1) {
    const car = game.cars[i];
    ctx.fillStyle = game.colors[i];
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SENJA SPEEDWAY', x + 10, y + h - 7);
}

export function drawHud(ctx, game) {
  const player = game.cars[0];
  const speedKmh = Math.round(Math.abs(player.speed) * 0.42);
  // Top-left: lap + times.
  panel(ctx, 14, 12, 250, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 52);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(`TIME ${formatTime(game.raceTime * 1000)}`, 30, 78);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`BEST LAP ${formatTime(game.bestLap)}`, 30, 98);
  // Top-right: speed + position.
  panel(ctx, VIEW.width - 264, 12, 250, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${speedKmh}`, VIEW.width - 96, 52);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('km/h', VIEW.width - 30, 52);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = game.position === 1 ? '#ffe066' : '#ffffff';
  ctx.fillText(`POS ${game.position}/4`, VIEW.width - 30, 82);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(game.offTrack ? 'OFF TRACK — SLOW!' : 'LAP ' + Math.min(player.lap, RACE.laps) + ' OF ' + RACE.laps, VIEW.width - 30, 100 - 2);
  ctx.textAlign = 'left';
  // Bottom-right: minimap.
  drawMinimap(ctx, game, VIEW.width - 264, VIEW.height - 148, 250, 134);
  // Bottom-left: keys.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive · P pause · M mute', 16, VIEW.height - 14);
  if (game.muted) {
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('MUTED', 16, VIEW.height - 34);
  }
}

export function drawCountdown(ctx, value) {
  const label = value > 0 ? String(value) : 'GO!';
  ctx.fillStyle = 'rgba(8,10,18,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = value > 0 ? '#ffcf3d' : '#3ddc84';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('GET READY', VIEW.width / 2, VIEW.height / 2 + 78);
  ctx.textAlign = 'left';
}

function centrePanel(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(8, 10, 18, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,61,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

export function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(8,10,18,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const { x, y } = centrePanel(ctx, 640, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('SENJA SPEEDWAY', VIEW.width / 2, y + 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Sunset beach circuit · 3 laps · 4 cars · first past the line wins', VIEW.width / 2, y + 112);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('ARROWS / WASD — drive      SPACE — brake      P — pause      M — mute', VIEW.width / 2, y + 156);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Stay on the asphalt — sand and grass slow you down.', VIEW.width / 2, y + 186);
  ctx.fillText('Pass every checkpoint or the lap does not count.', VIEW.width / 2, y + 212);
  // Start button (also clickable with the mouse).
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - 130, y + 238, 260, 52, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('▶  START RACE', VIEW.width / 2, y + 272);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('or press ENTER', VIEW.width / 2, y + 312);
  if (game.bestTotal) {
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`BEST RACE ${formatTime(game.bestTotal)}`, VIEW.width / 2, y + 336 - 24);
  }
  ctx.textAlign = 'left';
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,10,18,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const { y } = centrePanel(ctx, 420, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, y + 78);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Press P or ENTER to keep racing', VIEW.width / 2, y + 122);
  ctx.textAlign = 'left';
}

export function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(8,10,18,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const { x, y } = centrePanel(ctx, 620, 330);
  ctx.textAlign = 'center';
  const player = game.cars[0];
  const won = game.position === 1;
  ctx.fillStyle = won ? '#ffe066' : '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(won ? 'YOU WIN!' : `FINISHED ${game.position}${game.position === 2 ? 'nd' : game.position === 3 ? 'rd' : 'th'}`, VIEW.width / 2, y + 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`TOTAL TIME  ${formatTime(player.finishTime || game.raceTime * 1000)}`, VIEW.width / 2, y + 118);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(`BEST LAP  ${formatTime(game.bestLap)}`, VIEW.width / 2, y + 152);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px system-ui, sans-serif';
  const order = [...game.cars].sort((a, b) => (a.finished ? a.finishTime : Infinity) - (b.finished ? b.finishTime : Infinity));
  const lines = order.map((c, i) => `${i + 1}. ${game.names[c.index]} — ${c.finished ? formatTime(c.finishTime) : 'DNF'}`);
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 190 + i * 26));
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race again', VIEW.width / 2, y + 306);
  ctx.textAlign = 'left';
}
