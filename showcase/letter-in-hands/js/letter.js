// The letter: a short line of gestures, each with one chosen meaning.
// URL hash holds only hasta ids and meaning indexes:  #l=pataka.1-suci.4

export const MAX_LINES = 8;
export const MIN_SLOTS = 4;

export function encodeLetter(items) {
  return 'l=' + items.map((it) => `${it.id}.${it.m}`).join('-');
}

/**
 * @returns {null} when the hash holds no letter,
 *          {error: true} when it is broken or tampered,
 *          {items} otherwise
 */
export function decodeLetter(hash, byId) {
  const h = (hash || '').replace(/^#/, '');
  if (!h) return null;
  const m = /^l=(.*)$/.exec(h);
  if (!m) return null;
  let body = m[1];
  try { body = decodeURIComponent(body); } catch { return { error: true }; }
  if (!/^[a-z]{2,16}\.\d{1,3}(-[a-z]{2,16}\.\d{1,3}){0,7}$/.test(body)) return { error: true };
  const items = [];
  for (const part of body.split('-')) {
    const [id, idx] = part.split('.');
    const h = byId[id];
    const mi = Number(idx);
    if (!h || !Number.isInteger(mi) || mi < 0 || mi >= h.uses.length) return { error: true };
    items.push({ id, m: mi });
  }
  return { items };
}

export function letterURL(items) {
  return location.origin + location.pathname + '#' + encodeLetter(items);
}

/** The verse: meanings read together, as one line. */
export function verseOf(items, byId) {
  if (!items.length) return '';
  const words = items.map((it) => byId[it.id].uses[it.m].text);
  const first = words[0].charAt(0).toUpperCase() + words[0].slice(1);
  return [first, ...words.slice(1)].join(', ') + '.';
}

/** Small seeded random, so a letter always offers the same choices. */
export function seeded(seed) {
  let s = 0;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Three meanings from the hasta's own list: the true one and two others. */
export function choicesFor(hasta, trueIdx, seedStr) {
  const rnd = seeded(seedStr);
  const others = hasta.uses.map((_, i) => i).filter((i) => i !== trueIdx);
  // Prefer meanings that have a picture, then fill from the rest.
  const pictured = others.filter((i) => hasta.uses[i].glyph);
  const plain = others.filter((i) => !hasta.uses[i].glyph);
  const pick = [];
  const take = (arr) => { while (arr.length && pick.length < 2) pick.push(arr.splice(Math.floor(rnd() * arr.length), 1)[0]); };
  take(pictured); take(plain);
  const all = [trueIdx, ...pick];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
}
