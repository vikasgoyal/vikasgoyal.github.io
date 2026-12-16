// Opening a letter: a pair of ink hands performs each gesture slowly; the
// reader guesses among three of its meanings, then the true word is shown.

import { poseToPoints, placePoints, lerpPose, REST } from './poses.js';
import { drawInkHand } from './ink.js';
import { glyphSVG } from './glyphs.js';
import { choicesFor, verseOf } from './letter.js';

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function createReadView(root, { byId, reduced, announce, onAnswer }) {
  const $ = (id) => root.querySelector('#' + id);
  const canvas = $('pair');
  const ctx = canvas.getContext('2d');
  let items = [], idx = 0, raf = 0, pose = REST;

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
  }

  function drawPair(p) {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const s = Math.min(W * 0.2, H * 0.3);
    const { pts, folded } = poseToPoints(p);
    for (const [cx, mirror, tilt] of [[W * 0.3, true, 0.16], [W * 0.7, false, -0.16]]) {
      drawInkHand(ctx, placePoints(pts, { cx, cy: H - s * 0.45, size: s, mirror, tilt }), folded, {});
    }
  }

  function perform(target) {
    cancelAnimationFrame(raf);
    if (reduced()) { pose = target; drawPair(target); return; }
    const from = pose;
    const dur = 2600, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      // through a soft open hand on the way, so each gesture is seen forming
      const mid = k < 0.4 ? lerpPose(from, REST, ease(k / 0.4)) : lerpPose(REST, target, ease((k - 0.4) / 0.6));
      drawPair(mid);
      if (k < 1) raf = requestAnimationFrame(step);
      else pose = target;
    };
    raf = requestAnimationFrame(step);
  }

  function showGesture(i) {
    idx = i;
    const it = items[i], h = byId[it.id];
    $('guess').hidden = false;
    $('whole').hidden = true;
    $('readName').innerHTML = `${h.name}<em>${h.gloss}</em>`;
    $('readProgress').textContent = `${i + 1} of ${items.length}`;
    $('reveal').textContent = '';
    $('readNext').hidden = true;
    $('guessAsk').textContent = 'What does it say?';
    const list = $('choices');
    list.replaceChildren();
    for (const m of choicesFor(h, it.m, `${location.hash}|${i}`)) {
      const u = h.uses[m];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice';
      b.dataset.m = m;
      b.innerHTML = (u.glyph ? glyphSVG(u.glyph, 40) : '') + `<span>${u.text}</span>`;
      b.addEventListener('click', () => guess(m));
      const li = document.createElement('li');
      li.append(b);
      list.append(li);
    }
    announce(`Gesture ${i + 1} of ${items.length}: ${h.name}, ${h.gloss}. What does it say? Three choices.`);
    perform(h.pose);
  }

  function guess(m) {
    const it = items[idx], h = byId[it.id];
    const right = m === it.m;
    for (const b of root.querySelectorAll('.choice')) {
      b.disabled = true;
      const bm = Number(b.dataset.m);
      b.classList.toggle('true', bm === it.m);
      b.classList.toggle('dim', bm !== it.m);
    }
    const word = h.uses[it.m].text;
    $('reveal').textContent = right ? `Yes: ${word}.` : `It said: ${word}.`;
    const last = idx === items.length - 1;
    const next = $('readNext');
    next.textContent = last ? 'Read the whole letter' : 'Next gesture';
    next.hidden = false;
    next.focus({ preventScroll: true });
  }

  function showWhole() {
    cancelAnimationFrame(raf);
    $('guess').hidden = true;
    $('whole').hidden = false;
    $('readName').textContent = '';
    $('readProgress').textContent = '';
    drawPair(REST);
    const verse = verseOf(items, byId);
    $('wholeVerse').textContent = verse;
    const list = $('wholeList');
    list.replaceChildren(...items.map((it) => {
      const h = byId[it.id];
      const li = document.createElement('li');
      li.textContent = `${h.name} (${h.gloss}): ${h.uses[it.m].text}`;
      return li;
    }));
    announce(`The whole letter: ${verse}`);
    $('answer').focus({ preventScroll: true });
  }

  $('readNext').addEventListener('click', () => (idx < items.length - 1 ? showGesture(idx + 1) : showWhole()));
  $('answer').addEventListener('click', () => onAnswer());
  canvas.parentElement.addEventListener('click', () => { if (!$('guess').hidden) { pose = REST; perform(byId[items[idx].id].pose); } });
  window.addEventListener('resize', () => { if (!root.hidden) { size(); drawPair(pose); } });

  return {
    start(list) {
      items = list;
      root.hidden = false;
      size();
      pose = REST;
      const rl = $('readList');
      rl.replaceChildren(...items.map((it) => { const li = document.createElement('li'); li.textContent = byId[it.id].name; return li; }));
      $('readIntro').textContent = `Someone wrote to you in ${items.length} hand ${items.length === 1 ? 'gesture' : 'gestures'}. Watch each one, then guess what it says.`;
      showGesture(0);
    },
    stop() { cancelAnimationFrame(raf); root.hidden = true; },
  };
}
