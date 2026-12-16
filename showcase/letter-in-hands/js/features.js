// Landmarks (21 points from MediaPipe Hand Landmarker) -> simple, named features.
// Pure functions: no DOM, no MediaPipe. Works on world landmarks (metres) or
// image landmarks; only ratios and angles are used, so units do not matter.

export const FINGERS = ['index', 'middle', 'ring', 'little'];
export const JOINTS = {
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  little: [17, 18, 19, 20],
};

const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const len = (u) => Math.hypot(u[0], u[1], u[2]);
const dist = (a, b) => len(sub(a, b));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const scale = (u, k) => [u[0] * k, u[1] * k, u[2] * k];
const norm = (u) => scale(u, 1 / (len(u) || 1));
const vsub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

function angle(u, v) {
  const c = dot(u, v) / ((len(u) * len(v)) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

// Sum of bend at the three joints of a finger, in degrees.
function curlOf(L, f) {
  const [m, p, d, t] = JOINTS[f];
  const w = L[0];
  return (
    angle(sub(L[m], w), sub(L[p], L[m])) +
    angle(sub(L[p], L[m]), sub(L[d], L[p])) +
    angle(sub(L[d], L[p]), sub(L[t], L[d]))
  );
}

/**
 * @param {Array<{x,y,z}>} L 21 landmarks
 * @param {object} T tuning constants from hastas.json
 * @returns features: ext per finger (0 curled .. 1 straight), thumb out/across, spread
 */
export function computeFeatures(L, T) {
  const s = dist(L[0], L[9]) || 1; // palm length
  const ext = {};
  for (const f of FINGERS) {
    const [m, , , t] = JOINTS[f];
    const byAngle = clamp01((T.curlCurled - curlOf(L, f)) / (T.curlCurled - T.curlStraight));
    const reach = dist(L[t], L[0]) / (dist(L[m], L[0]) || 1);
    const byReach = clamp01((reach - T.reachCurled) / (T.reachStraight - T.reachCurled));
    ext[f] = (byAngle + byReach) / 2;
  }

  // Thumb: how far the tip has travelled from the base of the first finger,
  // how straight it is, and whether it has crossed in front of the palm.
  const reachOut = clamp01((dist(L[4], L[5]) / s - T.thumbReachIn) / (T.thumbReachOut - T.thumbReachIn));
  const bend = angle(sub(L[2], L[1]), sub(L[3], L[2])) + angle(sub(L[3], L[2]), sub(L[4], L[3]));
  const straight = clamp01((95 - bend) / 60);
  const thumbOut = 0.65 * reachOut + 0.35 * straight;

  // Palm frame: y from wrist to middle knuckle, x from little knuckle toward index knuckle.
  const yh = norm(sub(L[9], L[0]));
  const across = sub(L[5], L[17]);
  const xh = norm(vsub(across, scale(yh, dot(across, yh))));
  const nh = norm(cross(xh, yh));
  const tip = sub(L[4], L[5]);
  const px = dot(tip, xh) / (len(across) || 1);
  const thumbAcross = clamp01((-px - T.thumbAcrossStart) / (T.thumbAcrossFull - T.thumbAcrossStart));
  // Raised: a straight thumb whose tip stands above the first knuckle (Śikhara).
  const ty = dot(tip, yh) / s;
  const thumbRaised = straight * clamp01((ty - 0.05) / 0.25);

  // Spread: angle between first and little finger, measured on the palm plane.
  const flat = (u) => vsub(u, scale(nh, dot(u, nh)));
  const spread = angle(flat(sub(L[8], L[5])), flat(sub(L[20], L[17])));

  const ringAlone = ext.ring < 0.35 && ext.index > 0.65 && ext.middle > 0.65 && ext.little > 0.65;

  return { ext, thumbOut, thumbAcross, thumbRaised, spread, ringAlone };
}
