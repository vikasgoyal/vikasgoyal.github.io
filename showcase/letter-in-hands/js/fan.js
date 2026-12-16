// "Pick a hand": the eight hastas as drawn hands, laid out like a fan of cards.

import { poseToPoints, placePoints } from './poses.js';
import { drawInkHand } from './ink.js';

const W = 64, H = 150;

export function drawPoseOn(canvas, pose, { size, cx, cy, mirror = false, tilt = 0, highlight = null, alpha = 1, clear = true, fadeArm = false }) {
  const ctx = canvas.getContext('2d');
  if (clear) ctx.clearRect(0, 0, canvas.width, canvas.height);
  const { pts, folded } = poseToPoints(pose);
  const P = placePoints(pts, { cx, cy, size, mirror, tilt });
  drawInkHand(ctx, P, folded, { highlight, alpha });
  if (fadeArm) {
    // let the forearm fade into the ground instead of ending in a cut
    const y0 = cy + size * 0.2, y1 = cy + size * 0.8;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, canvas.width, canvas.height - y0);
    ctx.restore();
  }
}

export function createFan(root, hastas, { onPick }) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const hint = document.createElement('p');
  hint.className = 'fan-hint';
  hint.textContent = 'Tap a hand to read it';
  hint.setAttribute('aria-hidden', 'true');
  root.append(hint);

  const n = hastas.length;
  const span = 62; // degrees across the fan
  hastas.forEach((h, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fan-hand';
    b.setAttribute('aria-label', `${h.name}, ${h.gloss}. ${h.plain}`);
    const a = n > 1 ? -span / 2 + (span * i) / (n - 1) : 0;
    b.style.transform = `rotate(${a}deg)`;
    const c = document.createElement('canvas');
    c.width = W * dpr; c.height = H * dpr;
    b.append(c);
    drawPoseOn(c, h.pose, { size: 44 * dpr, cx: W * 0.6 * dpr, cy: (H - 26) * dpr });
    const name = () => { hint.textContent = `${h.name}, ${h.gloss}`; };
    b.addEventListener('pointerenter', name);
    b.addEventListener('focus', name);
    b.addEventListener('click', () => onPick(h));
    root.append(b);
  });
  root.addEventListener('pointerleave', () => { hint.textContent = 'Tap a hand to read it'; });
  return {
    hint(text) { hint.textContent = text; },
    show() { root.hidden = false; },
    hide() { root.hidden = true; },
    focusFirst() { const b = root.querySelector('button'); b && b.focus({ preventScroll: true }); },
  };
}
