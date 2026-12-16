// Match features against the rule for each hasta, and find the one thing to
// change when a hand is close. Pure functions.

import { FINGERS } from './features.js';

const FINGER_WORD = { index: 'first finger', middle: 'middle finger', ring: 'ring finger', little: 'little finger' };

function fingerErr(target, e) {
  switch (target) {
    case 'ext': return Math.max(0, 0.62 - e);
    case 'open': return Math.max(0, 0.4 - e);
    case 'curl': return Math.max(0, e - 0.38);
    case 'bent': return Math.max(0, e - 0.62);
    default: return 0;
  }
}

function thumbErr(target, f) {
  switch (target) {
    case 'out': return Math.max(0, 0.58 - f.thumbOut);
    case 'in': return Math.max(0, f.thumbOut - 0.5);
    case 'across': return Math.max(0, 0.5 - f.thumbAcross) + Math.max(0, f.thumbOut - 0.5) + Math.max(0, f.thumbRaised - 0.5);
    case 'raised': return Math.max(0, 0.55 - Math.max(f.thumbRaised, f.thumbOut));
    default: return 0;
  }
}

function spreadErr(target, f, T) {
  if (target === 'closed') return Math.max(0, (f.spread - T.spreadClosed) / 40);
  if (target === 'wide') return Math.max(0, (T.spreadWide - f.spread) / 40);
  return 0;
}

function hintFor(hasta, part, target) {
  if (hasta.hints && hasta.hints[part]) return hasta.hints[part];
  if (part === 'thumb') {
    if (target === 'out') return 'stretch the thumb out';
    if (target === 'across') return 'fold the thumb over the fingers';
    if (target === 'raised') return 'raise the thumb straight up';
    return 'bring the thumb in against the fingers';
  }
  if (part === 'spread') return target === 'wide' ? 'spread the fingers apart' : 'close the fingers together';
  const w = FINGER_WORD[part];
  if (target === 'ext' || target === 'open') return `straighten the ${w}`;
  if (target === 'bent') return `bend the ${w} a little`;
  return `bend the ${w}`;
}

/** Errors for one hasta: [{part, target, err}] */
export function errorsFor(hasta, f, T) {
  const r = hasta.rule;
  const out = [];
  for (const k of FINGERS) out.push({ part: k, target: r[k], err: fingerErr(r[k], f.ext[k]) });
  out.push({ part: 'thumb', target: r.thumb, err: thumbErr(r.thumb, f) });
  if (r.spread) out.push({ part: 'spread', target: r.spread, err: spreadErr(r.spread, f, T) });
  return out;
}

/**
 * @param current id of the hasta currently named (gets a little slack, so the name does not flicker)
 * @returns {{exact: object|null, near: {hasta, part, hint}|null}}
 */
export function matchHand(hastas, f, T, current = null) {
  let best = null;
  for (const h of hastas) {
    const errs = errorsFor(h, f, T);
    const tol = h.id === current ? 0.1 : 0.02;
    const off = errs.filter((e) => e.err > tol);
    const total = errs.reduce((a, e) => a + e.err, 0);
    const cand = { hasta: h, errs, off, total };
    if (!best || off.length < best.off.length || (off.length === best.off.length && total < best.total)) best = cand;
  }
  if (!best) return { exact: null, near: null };
  if (best.off.length === 0) return { exact: best.hasta, near: null };
  if (best.off.length === 1 && best.off[0].err < 0.55) {
    const o = best.off[0];
    return { exact: null, near: { hasta: best.hasta, part: o.part, hint: hintFor(best.hasta, o.part, o.target) } };
  }
  return { exact: null, near: null };
}

/** Holds a candidate for holdMs before naming it. */
export class Steadier {
  constructor(holdMs = 500) { this.holdMs = holdMs; this.id = null; this.since = 0; this.named = null; }
  push(id, now) {
    if (id !== this.id) { this.id = id; this.since = now; }
    if (id && now - this.since >= this.holdMs && this.named !== id) { this.named = id; return id; }
    if (!id && now - this.since >= this.holdMs) this.named = null;
    return null;
  }
  reset() { this.id = null; this.named = null; }
}
