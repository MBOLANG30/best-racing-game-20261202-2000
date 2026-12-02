// Senja Speedway — the circuit: a closed Catmull-Rom spline through the
// fixed control points in config.js, sampled once into a centreline with
// tangents and cumulative lengths. Every other module asks this module
// where the road is: nearest point on the line, distance along the lap,
// the racing line ahead, and the checkpoint gates that stop shortcuts.
import { TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK.points;
  const n = pts.length;
  const count = TRACK.samples;
  // Dense Catmull-Rom pass first, then resample by arc length so the
  // samples are evenly spaced: uniform spacing keeps the nearest-sample
  // lookup stable, which the lap gates and the autopilot both rely on.
  // (Uniform-t sampling bunches samples on short segments and starves
  // long ones, and the index then jitters under a moving car.)
  const dense = [];
  const DENSE_PER_SEG = 240;
  for (let seg = 0; seg < n; seg += 1) {
    for (let k = 0; k < DENSE_PER_SEG; k += 1) {
      const p = catmullRom(pts[(seg - 1 + n) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], k / DENSE_PER_SEG);
      dense.push({ x: p[0], y: p[1] });
    }
  }
  const denseLen = [0];
  let totalLen = 0;
  for (let i = 1; i <= dense.length; i += 1) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    totalLen += Math.hypot(b.x - a.x, b.y - a.y);
    denseLen.push(totalLen);
  }
  const samples = [];
  let d = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (i / count) * totalLen;
    while (d < dense.length - 1 && denseLen[d + 1] < target) d += 1;
    const a = dense[d];
    const b = dense[(d + 1) % dense.length];
    const span = denseLen[d + 1] - denseLen[d] || 1;
    const t = Math.min(1, Math.max(0, (target - denseLen[d]) / span));
    samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  // Tangents and cumulative arc length along the loop.
  let length = 0;
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    a.tx = dx / (segLen || 1);
    a.ty = dy / (segLen || 1);
    a.angle = Math.atan2(a.ty, a.tx);
    a.s = length;
    length += segLen;
  }
  const checkpoints = [];
  for (let g = 0; g < 8; g += 1) {
    const idx = Math.floor((g / 8) * count);
    checkpoints.push({ x: samples[idx].x, y: samples[idx].y, s: samples[idx].s, index: idx });
  }
  return { samples, count, length, checkpoints };
}

/**
 * Nearest centreline sample to (x, y), searching a narrow window around
 * a hint index so a car never snaps across the loop (the chicane's two
 * legs run close together; a wide window lets the index jump legs and
 * the car then chases a point behind itself). If the car is genuinely
 * far from the hinted stretch — spun off the road — the window widens
 * once to recover. Returns the sample index, the distance along the lap
 * `s`, the signed lateral offset (positive = left of the driving
 * direction) and the straight-line distance.
 */
export function nearestOnTrack(track, x, y, hint) {
  const { samples, count, length } = track;
  let best = hint;
  let bestDist = Infinity;
  const scan = (window) => {
    for (let k = -window; k <= window; k += 1) {
      const i = (((hint + k) % count) + count) % count;
      const dx = x - samples[i].x;
      const dy = y - samples[i].y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  };
  scan(16);
  if (bestDist > 200 * 200) {
    bestDist = Infinity;
    scan(90);
  }
  const s0 = samples[best];
  const dx = x - s0.x;
  const dy = y - s0.y;
  const lateral = dx * -s0.ty + dy * s0.tx;
  return { index: best, s: s0.s, lateral, dist: Math.sqrt(bestDist) };
}

/** Centreline point (with tangent) at arc distance `s` along the lap. */
export function pointAt(track, s) {
  const { samples, count, length } = track;
  const wrapped = ((s % length) + length) % length;
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % count];
  const span = (b.s - a.s + length) % length || 1;
  const t = (wrapped - a.s + length) % length / span;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle,
    tx: a.tx,
    ty: a.ty,
  };
}

/** How sharply the road bends `ahead` metres past arc distance `s`. */
export function curvatureAhead(track, s, ahead) {
  const a = pointAt(track, s + ahead * 0.4);
  const b = pointAt(track, s + ahead);
  let d = b.angle - a.angle;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
}
