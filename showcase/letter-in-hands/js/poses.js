// A small forward-kinematic hand: pose parameters -> 21 points in the same
// order as MediaPipe landmarks. Used for the fan, the letter playback and the
// idle drawing. Units: palm length = 1, x right, y up, z toward the viewer.

const DEG = Math.PI / 180;

const BASE = {
  index: { mcp: [-0.29, 0.93], seg: [0.42, 0.25, 0.2], tilt: -4 },
  middle: { mcp: [-0.08, 1.0], seg: [0.47, 0.29, 0.21], tilt: 0 },
  ring: { mcp: [0.13, 0.95], seg: [0.43, 0.27, 0.2], tilt: 4 },
  little: { mcp: [0.31, 0.82], seg: [0.33, 0.2, 0.18], tilt: 9 },
};
const SPREAD_K = { index: -1.5, middle: -0.5, ring: 0.5, little: 1.5 };
const FLEX = [88, 102, 70]; // degrees at MCP, PIP, DIP for a full curl

// Thumb: angles of the three segments from vertical (negative = toward the
// thumb side), and how far each segment leans toward the viewer.
const THUMB = {
  beside: { a: [-34, -10, 26], z: [0.2, 0.3, 0.4], k: 1 },
  out: { a: [-58, -70, -74], z: [0.05, 0.05, 0.05], k: 1 },
  up: { a: [-36, -16, -8], z: [0.3, 0.35, 0.35], k: 1.25 },
  across: { a: [-28, 42, 82], z: [0.45, 0.55, 0.5], k: 1 },
  rest: { a: [-40, -28, -14], z: [0.2, 0.25, 0.25], k: 1 },
};
const THUMB_CMC = [-0.2, 0.24];
const THUMB_SEG = [0.33, 0.28, 0.25];

export const REST = { curl: [0.22, 0.28, 0.34, 0.42], thumb: 'rest', spread: 4 };

/** Normalise a pose so thumb is described by numbers (lets us interpolate). */
export function resolvePose(p) {
  const t = typeof p.thumb === 'string' ? THUMB[p.thumb] || THUMB.rest : p.thumb;
  return { curl: p.curl.slice(), thumb: { a: t.a.slice(), z: t.z.slice(), k: t.k ?? 1 }, spread: p.spread || 0 };
}

export function lerpPose(a, b, k) {
  const A = resolvePose(a), B = resolvePose(b);
  const m = (x, y) => x + (y - x) * k;
  return {
    curl: A.curl.map((v, i) => m(v, B.curl[i])),
    thumb: { a: A.thumb.a.map((v, i) => m(v, B.thumb.a[i])), z: A.thumb.z.map((v, i) => m(v, B.thumb.z[i])), k: m(A.thumb.k, B.thumb.k) },
    spread: m(A.spread, B.spread),
  };
}

/** @returns {{pts: Array<{x,y,z}>, folded: object}} 21 points + which digits lie folded over the palm */
export function poseToPoints(pose) {
  const P = resolvePose(pose);
  const pts = new Array(21);
  pts[0] = { x: 0, y: 0, z: 0 };
  const folded = {};

  ['index', 'middle', 'ring', 'little'].forEach((f, i) => {
    const b = BASE[f];
    const c = P.curl[i];
    const dir = (b.tilt + SPREAD_K[f] * P.spread) * DEG;
    const dx = Math.sin(dir), dy = Math.cos(dir);
    let x = b.mcp[0], y = b.mcp[1], z = 0, th = 0;
    const j = 5 + i * 4;
    pts[j] = { x, y, z };
    for (let s = 0; s < 3; s++) {
      th += c * FLEX[s] * DEG;
      const L = b.seg[s];
      x += dx * Math.cos(th) * L;
      y += dy * Math.cos(th) * L;
      z += Math.sin(th) * L;
      pts[j + s + 1] = { x, y, z };
    }
    folded[f] = c > 0.5;
  });

  let x = THUMB_CMC[0], y = THUMB_CMC[1], z = 0.05;
  pts[1] = { x, y, z };
  for (let s = 0; s < 3; s++) {
    const a = P.thumb.a[s] * DEG;
    const L = THUMB_SEG[s] * P.thumb.k;
    const lean = P.thumb.z[s];
    x += Math.sin(a) * L * (1 - lean * 0.3);
    y += Math.cos(a) * L * (1 - lean * 0.3);
    z += lean * L;
    pts[2 + s] = { x, y, z };
  }
  // The thumb is drawn on top when it lies across the palm or the folded fingers.
  folded.thumb = P.thumb.z[2] > 0.3 || pts[4].x > -0.1;
  return { pts, folded };
}

/**
 * Place pose points on a canvas.
 * @param box {cx, cy, size} size = palm length in px; cy is the wrist.
 * @param mirror draw as the other hand
 */
export function placePoints(pts, { cx, cy, size, mirror = false, tilt = 0 }) {
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  return pts.map((p) => {
    const x0 = mirror ? -p.x : p.x;
    const xr = x0 * ct - p.y * st, yr = x0 * st + p.y * ct;
    return { x: cx + xr * size, y: cy - yr * size, z: p.z * size };
  });
}
