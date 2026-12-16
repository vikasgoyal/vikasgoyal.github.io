// A Letter in Hands: stage 1.
// Views: compose (camera or fan) and read (opening a letter). Later stages
// (bronze hall, two-handed gestures, glossary, printable leaf) add views here.

import { computeFeatures } from './js/features.js';
import { matchHand, Steadier } from './js/match.js';
import { drawInkHand, foldedFromFeatures } from './js/ink.js';
import { createHandReader, openCamera, closeCamera, hasCamera } from './js/reader.js';
import { createLeaf } from './js/leaf.js';
import { createFan, drawPoseOn } from './js/fan.js';
import { createReadView } from './js/readview.js';
import { decodeLetter, letterURL, verseOf, MAX_LINES, MIN_SLOTS } from './js/letter.js';
import { glyphSVG } from './js/glyphs.js';

const $ = (id) => document.getElementById(id);
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => motionQuery.matches;
const DEBUG = new URLSearchParams(location.search).has('debug');

const state = {
  data: null,
  byId: {},
  items: [],          // the letter being written: [{id, m}]
  mode: 'idle',       // idle | camera | fan
  picked: null,       // hasta shown large in fan mode
  reader: null,
  readerFailed: false,
  raf: 0,
};

/* ---------- small helpers ---------- */

function announce(text) {
  const el = $('announce');
  el.textContent = '';
  setTimeout(() => { el.textContent = text; }, 60);
}

function setNote(text) { $('note').textContent = text || ''; }

function sourceLine(h) {
  const el = $('source');
  if (!h) { el.textContent = ''; return; }
  const url = state.data.source.pageUrl.replace('{page}', h.page);
  el.innerHTML = `From the Abhinaya Darpana, <a href="${url}">translated 1917</a>, page ${h.page}.`;
}

function saveDraft() {
  try { sessionStorage.setItem('lih-draft', JSON.stringify(state.items)); } catch { /* private mode */ }
}

function loadDraft() {
  try {
    const raw = JSON.parse(sessionStorage.getItem('lih-draft') || '[]');
    return raw.filter((it) => state.byId[it.id] && Number.isInteger(it.m) && it.m >= 0 && it.m < state.byId[it.id].uses.length).slice(0, MAX_LINES);
  } catch { return []; }
}

/* ---------- the stage canvas ---------- */

const canvas = $('hand');
const ctx = canvas.getContext('2d');
const video = $('video');

function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}

/** A drawn hand standing in the stage (idle and fan modes). */
function drawStill(h, { room = 150, rise = false } = {}) {
  if (!canvas.clientWidth) return; // stage hidden (a letter is open)
  sizeCanvas();
  const W = canvas.width, H = canvas.height;
  const dpr = W / canvas.clientWidth;
  if (rise) {
    // the hand rises from the foot of the stage, forearm running off the edge
    const size = Math.min(W * 0.3, (H - 48 * dpr) / 2.45);
    drawPoseOn(canvas, h.pose, { size, cx: W * 0.52, cy: H - size * 0.4 });
    return;
  }
  const top = 64 * dpr, bottom = room * dpr;
  const size = Math.max(24 * dpr, Math.min(W * 0.26, (H - top - bottom) / 2.35));
  drawPoseOn(canvas, h.pose, { size, cx: W * 0.52, cy: top + size * 2.05, fadeArm: true });
}

function setHandName(h) {
  $('handName').innerHTML = h ? `${h.name}<em>${h.gloss}</em>` : '';
}

/* ---------- camera mode ---------- */

const steady = new Steadier(500);
let coachShown = '', coachPending = '', coachSince = 0;

/** Update the coaching line only once it has held still, so it doesn't chatter. */
function coach(text, now) {
  if (text !== coachPending) { coachPending = text; coachSince = now; }
  if (coachPending !== coachShown && now - coachSince > 450) {
    coachShown = coachPending;
    $('coach').textContent = coachShown;
  }
}

function coverMap(W, H) {
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
  const k = Math.max(W / vw, H / vh);
  const dw = vw * k, dh = vh * k;
  return { k, dw, dh, ox: (W - dw) / 2, oy: (H - dh) / 2 };
}

function cameraFrame(now) {
  if (state.mode !== 'camera') return;
  state.raf = requestAnimationFrame(cameraFrame);
  sizeCanvas();
  const W = canvas.width, H = canvas.height;
  if (video.readyState < 2) return;
  const m = coverMap(W, H);

  // dimmed, mirrored camera image
  ctx.save();
  ctx.translate(W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, m.ox, m.oy, m.dw, m.dh);
  ctx.restore();
  // drain the colour, warm it toward turmeric, and dim it so the ink hand leads
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#9a6322';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(40, 18, 4, 0.4)';
  ctx.fillRect(0, 0, W, H);

  if (!state.reader) {
    if (!state.readerFailed) coach('Waking the hand reader…', now);
    return;
  }
  const res = state.reader.read(video, now);
  if (res === undefined) { if (state.lastDraw) state.lastDraw(); return; }
  state.lastDraw = null;
  if (!res) {
    steady.push(null, now);
    coach('Hold one hand up to the camera, palm facing it.', now);
    if (!state.leaf.current) setHandName(null);
    return;
  }

  const f = computeFeatures(res.world, state.data.tuning);
  const named = state.leaf.current ? state.leaf.current.id : null;
  const r = matchHand(state.data.hastas, f, state.data.tuning, named || steady.id);
  const P = res.image.map((p) => ({ x: W - (m.ox + p.x * m.dw), y: m.oy + p.y * m.dh, z: -p.z * m.dw }));
  const highlight = r.near && r.near.part !== 'spread' ? r.near.part : null;
  const draw = () => drawInkHand(ctx, P, foldedFromFeatures(f), { highlight, fill: 'rgba(234, 214, 164, 0.9)' });
  draw();
  state.lastDraw = draw;

  const fresh = steady.push(r.exact ? r.exact.id : null, now);
  if (fresh) nameHasta(state.byId[fresh]);
  if (r.exact) coach(state.leaf.current ? '' : `Hold it… ${r.exact.name}`, now);
  else if (r.near) coach(`Almost ${r.near.hasta.name}: ${r.near.hint}.`, now);
  else coach('Try a flat hand with the fingers together.', now);

  if (DEBUG) {
    const e = f.ext;
    $('note').textContent = `i${e.index.toFixed(2)} m${e.middle.toFixed(2)} r${e.ring.toFixed(2)} l${e.little.toFixed(2)} out${f.thumbOut.toFixed(2)} acr${f.thumbAcross.toFixed(2)} up${f.thumbRaised.toFixed(2)} spr${f.spread.toFixed(0)}`;
  }
}

async function startCamera() {
  setNote('');
  if (!hasCamera()) return cameraUnavailable();
  $('start').hidden = true;
  state.mode = 'camera';
  setHandName(null);
  $('coach').textContent = coachShown = 'Opening the camera…';
  try {
    await openCamera(video);
  } catch {
    return cameraUnavailable();
  }
  if (state.mode !== 'camera') { closeCamera(video); return; }
  updateSwitch();
  cancelAnimationFrame(state.raf);
  state.raf = requestAnimationFrame(cameraFrame);
  if (!state.reader && !state.readerFailed) {
    try {
      state.reader = await createHandReader({ numHands: 1 });
    } catch (err) {
      console.warn('Hand reader failed to load', err);
      state.readerFailed = true;
      stopCamera();
      setNote('The hand reader didn’t load, so pick your hands from the fan instead.');
      showFan();
    }
  }
}

function cameraUnavailable() {
  stopCamera();
  setNote('The camera isn’t available here, so pick your hands from the fan instead.');
  showFan();
}

function stopCamera() {
  cancelAnimationFrame(state.raf);
  closeCamera(video);
  steady.reset();
  coachShown = coachPending = '';
  $('coach').textContent = '';
}

/* ---------- fan mode ("Pick a hand") ---------- */

function showFan() {
  if (state.mode === 'camera') stopCamera();
  state.mode = 'fan';
  $('start').hidden = true;
  state.fan.show();
  drawFanStage();
  updateSwitch();
}

function drawFanStage() {
  if (state.mode !== 'fan') return;
  const h = state.picked;
  setHandName(null);
  if (h) drawStill(h, { room: 190 });
  else { sizeCanvas(); ctx.clearRect(0, 0, canvas.width, canvas.height); }
}

function updateSwitch() {
  const b = $('switchMode');
  if (state.mode === 'camera') { b.hidden = false; b.textContent = 'Pick a hand from the fan instead'; }
  else if (state.mode === 'fan' && hasCamera() && !state.readerFailed) { b.hidden = false; b.textContent = 'Use the camera instead'; }
  else b.hidden = true;
}

$('switchMode').addEventListener('click', () => {
  state.leaf.hide();
  if (state.mode === 'camera') { showFan(); state.fan.focusFirst(); }
  else { state.fan.hide(); startCamera(); }
});

/* ---------- naming a hasta, choosing a meaning ---------- */

function nameHasta(h) {
  if (state.items.length >= MAX_LINES) {
    $('coach').textContent = coachShown = `${h.name}. Your letter is full: send it, or tap a line to take it out.`;
    return;
  }
  if (state.mode === 'camera') setHandName(h);
  sourceLine(h);
  state.leaf.show(h);
  const n = h.uses.length;
  announce(`${h.name}, ${h.gloss}. The text gives ${n} ${n === 1 ? 'use' : 'uses'}. Choose one for your letter from the leaf.`);
}

function chooseMeaning(h, m) {
  if (state.items.length >= MAX_LINES) return;
  state.items.push({ id: h.id, m });
  saveDraft();
  state.leaf.hide();
  renderLetter();
  const n = state.items.length;
  announce(`Added ${h.uses[m].text}. ${n} of ${MAX_LINES} lines.`);
  if (state.mode === 'fan') state.fan.focusFirst();
}

/* ---------- the letter strip ---------- */

function renderLetter() {
  const items = state.items;
  const verse = $('verse');
  if (items.length) { verse.textContent = verseOf(items, state.byId); verse.classList.remove('empty'); }
  else { verse.textContent = 'Your verse gathers here, one gesture at a time.'; verse.classList.add('empty'); }

  const slots = $('slots');
  const count = Math.min(MAX_LINES, Math.max(MIN_SLOTS, items.length + 1));
  slots.replaceChildren();
  for (let i = 0; i < count; i++) {
    const li = document.createElement('li');
    li.className = 'slot';
    const it = items[i];
    if (it) {
      const h = state.byId[it.id], u = h.uses[it.m];
      li.classList.add('filled');
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = (u.glyph ? glyphSVG(u.glyph, 28) : '') + `<span class="slot-word">${h.name}</span>`;
      b.setAttribute('aria-label', `Line ${i + 1}: ${h.name}, ${u.text}. Tap to take it out.`);
      b.addEventListener('click', () => {
        state.items.splice(i, 1);
        saveDraft();
        renderLetter();
        announce(`Took out ${u.text}.`);
        const next = $('slots').querySelector('button');
        (next || $('verse')).focus?.({ preventScroll: true });
      });
      li.append(b);
    } else {
      li.setAttribute('aria-label', `Line ${i + 1}, empty`);
    }
    slots.append(li);
  }
  $('send').disabled = items.length === 0;
  $('clear').hidden = items.length === 0;
  $('sent').replaceChildren();
}

async function send() {
  const url = letterURL(state.items);
  const sent = $('sent');
  sent.replaceChildren();
  if (navigator.share) {
    try {
      await navigator.share({ title: 'A letter in hands', text: 'I wrote you a letter in hand gestures.', url });
      sent.textContent = 'Sent.';
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    sent.textContent = 'The link is copied. Paste it to a friend.';
  } catch {
    sent.textContent = 'Copy this link and send it to a friend:';
    const input = document.createElement('input');
    input.readOnly = true;
    input.value = url;
    input.setAttribute('aria-label', 'Letter link');
    sent.append(input);
    input.focus();
    input.select();
  }
}

$('send').addEventListener('click', send);
$('clear').addEventListener('click', () => {
  state.items = [];
  saveDraft();
  renderLetter();
  announce('Your letter is empty again.');
});

/* ---------- views and routing ---------- */

let readView = null;

function enterCompose() {
  readView && readView.stop();
  document.body.classList.remove('reading');
  $('compose').hidden = false;
  $('letter').hidden = false;
  if (state.mode === 'idle') drawIdle();
  if (state.mode === 'fan') drawFanStage();
}

function drawIdle() {
  if (state.mode !== 'idle') return;
  drawStill(state.byId.pataka, { rise: true });
}

function enterRead(items) {
  if (state.mode === 'camera') stopCamera();
  state.mode = 'idle';
  state.leaf.hide();
  state.fan.hide();
  $('start').hidden = false;
  document.body.classList.add('reading');
  $('compose').hidden = true;
  $('letter').hidden = true;
  readView.start(items);
  window.scrollTo(0, 0);
}

function route() {
  const res = decodeLetter(location.hash, state.byId);
  if (res && res.items) { enterRead(res.items); return; }
  enterCompose();
  if (res && res.error) {
    history.replaceState(null, '', location.pathname + location.search);
    state.items = [];
    saveDraft();
    renderLetter();
    setNote('This letter lost some of its words on the way, so it can’t be read. Here is an empty one to start your own.');
  }
}

function answerInHands() {
  history.pushState(null, '', location.pathname + location.search);
  state.items = [];
  saveDraft();
  renderLetter();
  enterCompose();
  setNote('Write your answer: hold up a hand to the camera, or pick one from the fan.');
  window.scrollTo(0, 0);
  $('useCamera').focus({ preventScroll: true });
}

/* ---------- start ---------- */

async function init() {
  try {
    const res = await fetch('data/hastas.json');
    state.data = await res.json();
  } catch {
    setNote('The list of hands didn’t load. Please reload the page.');
    return;
  }
  for (const h of state.data.hastas) state.byId[h.id] = h;

  state.leaf = createLeaf($('leaf'), {
    onChoose: chooseMeaning,
    onClose: () => { if (state.mode === 'fan') state.fan.focusFirst(); },
  });
  state.fan = createFan($('fan'), state.data.hastas, {
    onPick: (h) => {
      state.picked = h;
      drawFanStage();
      nameHasta(h);
      state.leaf.focusFirst();
    },
  });
  readView = createReadView($('read'), { byId: state.byId, reduced, announce, onAnswer: answerInHands });

  $('useCamera').addEventListener('click', startCamera);
  $('pickHand').addEventListener('click', () => { showFan(); state.fan.focusFirst(); });
  if (!hasCamera()) $('useCamera').hidden = true;

  $('aboutOpen').addEventListener('click', () => $('about').showModal());
  $('about').addEventListener('click', (e) => { if (e.target === $('about')) $('about').close(); });

  window.addEventListener('resize', () => { drawIdle(); drawFanStage(); });
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);

  state.items = loadDraft();
  renderLetter();
  route();
}

init();
