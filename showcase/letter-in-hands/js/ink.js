// Draw a hand as a calm ink line drawing from 21 points (canvas px).
// One outline around palm and open fingers, folded digits drawn over the palm
// with their own outline, and a few faint creases. No dots, no sticks.

export const INK = '#1b1410';
export const LEAF = '#ead6a4';
export const RED = '#9a2617';

const DIGITS = {
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  little: [17, 18, 19, 20],
};
const WIDTH = { thumb: 0.2, index: 0.165, middle: 0.175, ring: 0.163, little: 0.138 };
const TAPER = [1, 0.93, 0.84];

const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

function palmShape(P, L) {
  const u = { x: (P[9].x - P[0].x) / (d2(P[0], P[9]) || 1), y: (P[9].y - P[0].y) / (d2(P[0], P[9]) || 1) };
  let v = { x: -u.y, y: u.x };
  if ((P[1].x - P[0].x) * v.x + (P[1].y - P[0].y) * v.y < 0) v = { x: -v.x, y: -v.y };
  const w = 0.2 * L;
  const wa = { x: P[0].x + v.x * w, y: P[0].y + v.y * w };
  const wb = { x: P[0].x - v.x * w * 0.9, y: P[0].y - v.y * w * 0.9 };
  const poly = [wa, P[1], lerp(P[2], P[5], 0.45), P[5], P[9], P[13], P[17], lerp(P[17], wb, 0.55), wb];
  const armEnd = { x: P[0].x - u.x * 0.75 * L, y: P[0].y - u.y * 0.75 * L };
  return { poly, u, armEnd };
}

function tracePoly(ctx, poly) {
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
  ctx.closePath();
}

function strokeDigit(ctx, P, name, L, extra) {
  const j = DIGITS[name];
  const w = WIDTH[name] * L;
  for (let s = 0; s < 3; s++) {
    const a = P[j[s]], b = P[j[s + 1]];
    ctx.lineWidth = w * TAPER[s] + extra;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function silhouette(ctx, P, L, shape, digits, extra, arm) {
  tracePoly(ctx, shape.poly);
  ctx.lineWidth = 0.1 * L + extra;
  ctx.stroke();
  ctx.fill();
  if (arm) {
    ctx.lineCap = 'butt';
    ctx.lineWidth = 0.4 * L + extra;
    ctx.beginPath();
    ctx.moveTo(P[0].x, P[0].y);
    ctx.lineTo(shape.armEnd.x, shape.armEnd.y);
    ctx.stroke();
    ctx.lineCap = 'round';
  }
  for (const d of digits) strokeDigit(ctx, P, d, L, extra);
}

function crease(ctx, a, b, half, alpha) {
  const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
  const px = (-dy / n) * half, py = (dx / n) * half;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(a.x - px, a.y - py);
  ctx.quadraticCurveTo(a.x + dx * 0.04 / n, a.y + dy * 0.04 / n, a.x + px, a.y + py);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * @param P 21 points {x,y,z} in canvas px (z: larger = nearer the viewer)
 * @param folded {thumb,index,middle,ring,little: bool} digits drawn over the palm
 * @param o {ink, fill, highlight, hiFill, arm, alpha}
 */
export function drawInkHand(ctx, P, folded = {}, o = {}) {
  const L = d2(P[0], P[9]);
  if (!(L > 4)) return;
  const ink = o.ink || INK;
  const fill = o.fill || LEAF;
  const lw = Math.max(1.1, Math.min(3.2, L * 0.016));
  const shape = palmShape(P, L);
  const open = Object.keys(DIGITS).filter((d) => !folded[d]);
  const over = Object.keys(DIGITS)
    .filter((d) => folded[d])
    .sort((a, b) => P[DIGITS[a][3]].z - P[DIGITS[b][3]].z);

  ctx.save();
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // A faint wider pass under the line, like ink bleeding a little into the leaf.
  ctx.save();
  ctx.globalAlpha *= 0.22;
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  silhouette(ctx, P, L, shape, open, lw * 3.4, o.arm !== false);
  ctx.restore();

  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  silhouette(ctx, P, L, shape, open, lw * 2, o.arm !== false);
  ctx.strokeStyle = fill; ctx.fillStyle = fill;
  silhouette(ctx, P, L, shape, open, 0, o.arm !== false);

  // Palm crease, only when the palm is open to view.
  if (!folded.thumb && !folded.index) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw * 0.7;
    ctx.globalAlpha = (o.alpha ?? 1) * 0.35;
    const a = lerp(P[5], P[2], 0.3), c = lerp(P[0], P[9], 0.55), b = lerp(P[0], P[1], 0.75);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
    ctx.stroke();
    ctx.globalAlpha = o.alpha ?? 1;
  }

  for (const d of over) {
    ctx.strokeStyle = ink;
    strokeDigit(ctx, P, d, L, lw * 2);
    ctx.strokeStyle = fill;
    strokeDigit(ctx, P, d, L, 0);
  }

  // Knuckle creases on open fingers.
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw * 0.6;
  for (const d of open) {
    if (d === 'thumb') continue;
    const j = DIGITS[d];
    const w = WIDTH[d] * L * 0.32;
    crease(ctx, P[j[1]], P[j[2]], w, (o.alpha ?? 1) * 0.42);
    crease(ctx, P[j[2]], P[j[3]], w * 0.85, (o.alpha ?? 1) * 0.3);
  }

  if (o.highlight && DIGITS[o.highlight]) {
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.strokeStyle = o.hiInk || RED;
    strokeDigit(ctx, P, o.highlight, L, lw * 2.6);
    ctx.strokeStyle = o.hiFill || '#f0c9a6';
    strokeDigit(ctx, P, o.highlight, L, 0);
  }
  ctx.restore();
}

/** Which digits lie folded, from live features. */
export function foldedFromFeatures(f) {
  return {
    index: f.ext.index < 0.45,
    middle: f.ext.middle < 0.45,
    ring: f.ext.ring < 0.45,
    little: f.ext.little < 0.45,
    thumb: f.thumbAcross > 0.5,
  };
}
