// The Winter Catalogue, stage 1: the post, the open catalogue, the scissors and the tin.
// Data lives in three reusable modules:
//   js/catalogues.js  the committed index (data/catalogues.json)
//   js/reader.js      IIIF manifests and image URLs from the Internet Archive
//   js/tin.js         seed packets and ribbon bookmarks in localStorage

import { loadIndex, houseName, detailsUrl, coverUrl } from './js/catalogues.js';
import { openBook, pageUrl, regionUrl, fitWidth, fractionToRegion, scannedBy } from './js/reader.js';
import { packets, addPacket, renamePacket, removePacket, getPacket, onTinChange, bookmark, setBookmark } from './js/tin.js';

const $ = (id) => document.getElementById(id);
const phoneQuery = matchMedia('(max-width: 699px)');
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const coarseQuery = matchMedia('(pointer: coarse)');
const isPhone = () => phoneQuery.matches;
const isCalm = () => calmQuery.matches;

const el = {
  root: document.documentElement,
  headline: $('headline'), lede: $('lede'),
  post: $('post'), bundle: $('bundle'), late: $('late'), retry: $('retry'),
  drawerOpen: $('drawerOpen'), dealAgain: $('dealAgain'),
  reading: $('reading'), bookHouse: $('bookHouse'), bookMeta: $('bookMeta'),
  stage: $('stage'), book: $('book'), slotL: $('slotL'), slotR: $('slotR'), cut: $('cut'),
  closed: $('closed'), closedCover: $('closedCover'), closedLink: $('closedLink'),
  prev: $('prev'), next: $('next'), pageCount: $('pageCount'),
  scissors: $('scissors'), scissorsHint: $('scissorsHint'), putBack: $('putBack'), credit: $('credit'),
  tin: $('tin'), tinLid: $('tinLid'), tinCount: $('tinCount'), packetList: $('packets'), tinEmpty: $('tinEmpty'),
  drawer: $('drawer'), decades: $('decades'), placeQuery: $('placeQuery'), placeList: $('placeList'),
  packetDialog: $('packetDialog'), packetImg: $('packetImg'), packetName: $('packetName'), packetFrom: $('packetFrom'),
  packetSave: $('packetSave'), packetOpenPage: $('packetOpenPage'), packetDiscard: $('packetDiscard'),
  libraries: $('libraries'),
};

const state = {
  index: null,
  bundle: [],          // the three catalogues on the table
  cat: null,           // the open catalogue's index entry
  book: null,          // its IIIF book (from reader.js)
  page: 0,             // left page of the spread, or the single page on a phone
  turning: null,       // the leaf currently turning
  zoom: 1, tx: 0, ty: 0,
  cutting: false,
  draft: null,         // a clipping waiting for its packet
  openPacket: null,    // a packet taken out of the tin
};

// ---------------------------------------------------------------------------
// The lamp: its pool of light follows whatever is open on the table.

let lampTarget = null;
let lampFrame = 0;
function moveLamp(target = lampTarget) {
  lampTarget = target;
  cancelAnimationFrame(lampFrame);
  lampFrame = requestAnimationFrame(() => {
    if (!lampTarget) return;
    const r = lampTarget.getBoundingClientRect();
    el.root.style.setProperty('--lx', `${Math.round(r.left + r.width / 2)}px`);
    el.root.style.setProperty('--ly', `${Math.round(r.top + r.height * 0.45)}px`);
    el.root.style.setProperty('--lr', `${Math.round(Math.max(r.width, r.height) * 0.56 + 110)}px`);
  });
}
addEventListener('scroll', () => moveLamp(), { passive: true });
addEventListener('resize', () => { moveLamp(); if (state.book) layoutBook(); });

// ---------------------------------------------------------------------------
// The post: a bundle of three catalogues, tied with string.

async function start() {
  el.late.hidden = true;
  el.bundle.hidden = false;
  el.bundle.innerHTML = '<p class="pencil">The post is on its way down the lane.</p>';
  moveLamp(el.post);
  try {
    state.index = await loadIndex();
  } catch (err) {
    console.warn('Index failed to load', err);
    el.bundle.innerHTML = '';
    el.bundle.hidden = true;
    el.late.hidden = false;
    el.drawerOpen.hidden = el.dealAgain.hidden = true;
    el.headline.textContent = 'The post is late.';
    el.lede.textContent = 'The table is set, but no catalogues have come yet.';
    return;
  }
  el.headline.textContent = 'The seed catalogues have come.';
  el.lede.textContent = 'Pick one, or open the drawer to choose by decade or by place.';
  el.drawerOpen.hidden = el.dealAgain.hidden = false;
  creditLibraries();
  buildDrawer();
  dealBundle();
}

function dealBundle(filter = {}) {
  const avoid = state.bundle.map((c) => c.id);
  state.bundle = state.index.deal(3, { ...filter, avoid });
  renderBundle();
}

function renderBundle() {
  el.bundle.innerHTML = '';
  for (const c of state.bundle) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cover';
    b.setAttribute('aria-label', `Open ${houseName(c)}, ${c.year}${c.place ? `, ${c.place}` : ''}`);
    const sheet = document.createElement('span');
    sheet.className = 'cover-sheet';
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.src = coverUrl(c.id);
    img.onerror = () => { sheet.classList.add('no-image'); sheet.textContent = houseName(c); };
    sheet.append(img);
    const label = document.createElement('span');
    label.className = 'cover-label';
    label.innerHTML = `<b></b><span></span> <i></i>`;
    label.querySelector('b').textContent = houseName(c);
    label.querySelector('span').textContent = String(c.year);
    label.querySelector('i').textContent = c.place ? c.place : '';
    b.append(sheet, label);
    b.addEventListener('click', () => openCatalogue(c));
    el.bundle.append(b);
  }
  el.bundle.append(stringSvg());
  if (!state.bundle.length) {
    el.bundle.innerHTML = '<p class="pencil">Nothing in the drawer for that. Try another decade or town.</p>';
  }
  if (!isCalm()) {
    el.bundle.classList.remove('arriving');
    void el.bundle.offsetWidth;
    el.bundle.classList.add('arriving');
  }
  moveLamp(el.post);
}

// Garden twine round the bundle, with a bow.
function stringSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'string');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <path d="M-2 38 C 30 35, 70 41, 102 37" stroke="#a88552" stroke-width="2.4" fill="none" vector-effect="non-scaling-stroke"/>
    <path d="M-2 38 C 30 35, 70 41, 102 37" stroke="#e0c58f" stroke-width="1" stroke-dasharray="2 3" fill="none" vector-effect="non-scaling-stroke"/>
    <path d="M51 -2 C 49 30, 53 60, 50 102" stroke="#a88552" stroke-width="2.4" fill="none" vector-effect="non-scaling-stroke"/>
    <path d="M51 -2 C 49 30, 53 60, 50 102" stroke="#e0c58f" stroke-width="1" stroke-dasharray="2 3" fill="none" vector-effect="non-scaling-stroke"/>`;
  const bow = document.createElementNS(ns, 'svg');
  return wrapBow(svg, bow);
}
function wrapBow(svg, bow) {
  // the bow is drawn in its own unstretched box over the crossing
  const wrap = document.createElement('span');
  wrap.className = 'string-wrap';
  bow.setAttribute('class', 'bow');
  bow.setAttribute('viewBox', '0 0 60 40');
  bow.setAttribute('aria-hidden', 'true');
  bow.innerHTML = `
    <path d="M30 20 C 18 4, 4 8, 8 18 C 11 26, 22 24, 30 20 Z" fill="none" stroke="#a88552" stroke-width="2.6"/>
    <path d="M30 20 C 42 4, 56 8, 52 18 C 49 26, 38 24, 30 20 Z" fill="none" stroke="#a88552" stroke-width="2.6"/>
    <path d="M29 21 C 24 30, 20 34, 14 38 M31 21 C 36 30, 41 33, 47 38" fill="none" stroke="#a88552" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="30" cy="20" r="3.4" fill="#8e6d3e"/>`;
  wrap.append(svg, bow);
  return wrap;
}

el.dealAgain.addEventListener('click', () => dealBundle());
el.retry.addEventListener('click', start);

// ---------------------------------------------------------------------------
// The drawer: choose by decade or by place.

function buildDrawer() {
  el.decades.innerHTML = '';
  for (const { decade, count } of state.index.decades) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'decade';
    b.innerHTML = `<b>${decade}s</b>${count.toLocaleString('en')} catalogues`;
    b.addEventListener('click', () => chooseFromDrawer({ decade }));
    el.decades.append(b);
  }
  renderPlaces('');
}

function renderPlaces(q) {
  el.placeList.innerHTML = '';
  const found = state.index.findPlaces(q, 24);
  if (!found.length) {
    el.placeList.innerHTML = '<li class="pencil">No catalogues from there. Try a state or a larger town.</li>';
    return;
  }
  for (const { place, count } of found) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span></span><span></span>';
    b.firstChild.textContent = place;
    b.lastChild.textContent = `${count.toLocaleString('en')}`;
    b.setAttribute('aria-label', `${place}, ${count} catalogues`);
    b.addEventListener('click', () => chooseFromDrawer({ place }));
    li.append(b);
    el.placeList.append(li);
  }
}

let placeTimer = 0;
el.placeQuery.addEventListener('input', () => {
  clearTimeout(placeTimer);
  placeTimer = setTimeout(() => renderPlaces(el.placeQuery.value), 120);
});

function chooseFromDrawer(filter) {
  el.drawer.close();
  closeCatalogue();
  dealBundle(filter);
  el.lede.textContent = filter.decade
    ? `Three from the ${filter.decade}s. Pick one, or open the drawer again.`
    : `Three from ${filter.place}. Pick one, or open the drawer again.`;
}

el.drawerOpen.addEventListener('click', () => {
  el.drawer.showModal();
  el.drawer.querySelector('.decade')?.focus();
});

// ---------------------------------------------------------------------------
// Reading: one catalogue open on the table.

async function openCatalogue(c, atPage = null) {
  state.cat = c;
  state.book = null;
  setCutting(false);
  resetZoom();
  document.body.classList.add('reading-mode');
  el.post.hidden = true;
  el.reading.hidden = false;
  el.closed.hidden = true;
  el.reading.classList.remove('is-closed');
  el.book.hidden = false;
  el.bookHouse.textContent = houseName(c);
  const title = c.house ? c.title.replace(/\s+:\s*/g, ': ') : '';
  el.bookMeta.textContent = [title, title.includes(String(c.year)) ? '' : String(c.year), c.place].filter(Boolean).join(', ');
  el.pageCount.textContent = 'Opening the catalogue…';
  el.slotL.innerHTML = el.slotR.innerHTML = '';
  setCredit(c, c.library);
  scrollTo({ top: 0, behavior: isCalm() ? 'auto' : 'smooth' });
  moveLamp(el.reading);

  try {
    state.book = await openBook(c.id);
  } catch (err) {
    if (state.cat !== c) return;
    console.warn('Manifest failed', err);
    showClosed(c);
    return;
  }
  if (state.cat !== c) return; // another catalogue was opened meanwhile
  const n = state.book.pages.length;
  const mark = atPage ?? bookmark(c.id) ?? 0;
  state.page = normalise(Math.max(0, Math.min(n - 1, mark)));
  setCredit(c, c.library || scannedBy(state.book));
  layoutBook();
  renderSpread();
  if (!twoTap()) el.book.focus({ preventScroll: true });
}

function showClosed(c) {
  el.book.hidden = true;
  el.closed.hidden = false;
  el.reading.classList.add('is-closed');
  el.closedCover.src = coverUrl(c.id);
  el.closedCover.alt = `Cover of ${houseName(c)}, ${c.year}`;
  el.closedLink.href = detailsUrl(c.id);
  el.pageCount.textContent = '';
  el.prev.disabled = el.next.disabled = el.scissors.disabled = true;
  el.root.style.setProperty('--stage-h', 'auto');
  moveLamp(el.reading);
}

function setCredit(c, library) {
  el.credit.innerHTML = '';
  const parts = [`${houseName(c)}, ${c.year}.`];
  if (library) parts.push(`Scanned by ${library}.`);
  el.credit.append(parts.join(' ') + ' ');
  const a = document.createElement('a');
  a.href = detailsUrl(c.id);
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = 'See it on the Internet Archive';
  el.credit.append(a);
}

function closeCatalogue() {
  if (!state.cat) return;
  if (state.book) setBookmark(state.cat.id, state.page);
  finishTurn();
  setCutting(false);
  state.cat = state.book = null;
  document.body.classList.remove('reading-mode');
  el.reading.hidden = true;
  el.post.hidden = false;
  moveLamp(el.post);
}

el.putBack.addEventListener('click', () => {
  closeCatalogue();
  el.bundle.querySelector('.cover')?.focus();
});

// On a spread the left page is odd (page 0, the cover, sits alone on the right).
const spreadMode = () => !isPhone();
function normalise(i) {
  if (!spreadMode()) return i;
  return i === 0 ? 0 : (i % 2 === 1 ? i : i - 1);
}
function visiblePages(i = state.page) {
  const n = state.book.pages.length;
  if (!spreadMode()) return { left: null, right: i };
  if (i === 0) return { left: null, right: 0 };
  return { left: i, right: i + 1 < n ? i + 1 : null };
}
function nextIndex(dir) {
  const n = state.book.pages.length;
  let i;
  if (!spreadMode()) i = state.page + dir;
  else if (dir > 0) i = state.page === 0 ? 1 : state.page + 2;
  else i = state.page <= 1 ? (state.page === 1 ? 0 : -1) : state.page - 2;
  return i >= 0 && i < n ? i : null;
}

// Size the pages to the stage, keeping the scan's proportions.
function layoutBook() {
  if (!state.book) return;
  const pages = state.book.pages;
  const sample = pages[Math.min(1, pages.length - 1)];
  const aspect = sample.width / sample.height;
  const phone = isPhone();
  const stageW = el.stage.clientWidth || el.reading.clientWidth;
  const maxH = phone ? Math.max(300, innerHeight * 0.66) : Math.max(380, Math.min(innerHeight - 290, 980));
  let ph, pw;
  if (phone) {
    pw = Math.min(stageW - 8, maxH * aspect);
    ph = pw / aspect;
  } else {
    pw = Math.min((stageW - 16 - 24) / 2, maxH * aspect);
    ph = pw / aspect;
  }
  el.book.classList.toggle('single', phone);
  el.book.style.setProperty('--pw', `${Math.floor(pw)}px`);
  el.book.style.setProperty('--ph', `${Math.floor(ph)}px`);
  el.root.style.setProperty('--stage-h', `${Math.ceil(ph + 64)}px`);
  state.pw = Math.floor(pw);
  const was = state.page;
  state.page = normalise(state.page);
  if (was !== state.page) renderSpread();
  resetZoom();
  moveLamp(el.reading);
}
phoneQuery.addEventListener('change', () => { if (state.book) { layoutBook(); renderSpread(); } });

// A page: the scan on a sheet of paper drawn in SVG, its outer corners lifting slightly.
function makePage(i, side) {
  const page = state.book.pages[i];
  const div = document.createElement('div');
  div.className = 'page';
  div.dataset.index = String(i);
  const outer = side === 'left' ? 'left' : 'right';
  div.innerHTML = paperSvg(outer);
  const img = new Image();
  img.className = 'loading';
  img.decoding = 'async';
  img.draggable = false;
  img.alt = `Page ${i + 1} of ${state.book.pages.length}, ${houseName(state.cat)} ${state.cat.year}`;
  img.dataset.w = String(fitWidth(state.pw || 400, page.width));
  img.src = pageUrl(page, +img.dataset.w);
  img.onload = () => img.classList.remove('loading');
  img.onerror = () => {
    img.remove();
    const p = document.createElement('p');
    p.className = 'page-fail pencil';
    p.textContent = 'This page would not come out of the scan today.';
    div.append(p);
  };
  div.append(img);
  return div;
}

function paperSvg(outer) {
  // viewBox units are percent of the page; the outer corners curl up by a hair.
  const d = outer === 'right'
    ? 'M0 0 L97.6 0 Q99.4 .2 100 1.6 L100 98.4 Q99.4 99.8 97.6 100 L0 100 Z'
    : 'M2.4 0 L100 0 L100 100 L2.4 100 Q.6 99.8 0 98.4 L0 1.6 Q.6 .2 2.4 0 Z';
  const curl = outer === 'right'
    ? 'M97.6 0 Q99.4 .2 100 1.6 L98.6 1.4 Z M97.6 100 Q99.4 99.8 100 98.4 L98.6 98.6 Z'
    : 'M2.4 0 Q.6 .2 0 1.6 L1.4 1.4 Z M2.4 100 Q.6 99.8 0 98.4 L1.4 98.6 Z';
  return `<svg class="paper" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}" fill="#f1e7cd" stroke="#b9a37a" stroke-width="1" vector-effect="non-scaling-stroke"/>
    <path d="${curl}" fill="#fbf5e4" stroke="#c9b48c" stroke-width=".8" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

function fill(slot, i, side) {
  slot.innerHTML = '';
  slot.classList.toggle('empty', i == null);
  if (i != null) slot.append(makePage(i, side));
}

function renderSpread() {
  if (!state.book) return;
  finishTurn();
  const { left, right } = visiblePages();
  if (spreadMode()) fill(el.slotL, left, 'left');
  fill(el.slotR, right, 'right');
  if (isCalm()) [el.slotL, el.slotR].forEach((s) => s.firstChild?.classList.add('fade-in'));
  afterTurn();
}

function afterTurn() {
  const n = state.book.pages.length;
  const { left, right } = visiblePages();
  const shown = [left, right].filter((x) => x != null).map((x) => x + 1);
  el.pageCount.textContent = shown.length > 1 ? `Pages ${shown[0]} and ${shown[1]} of ${n}` : `Page ${shown[0]} of ${n}`;
  el.prev.disabled = nextIndex(-1) == null;
  el.next.disabled = nextIndex(1) == null;
  el.scissors.disabled = false;
  setBookmark(state.cat.id, state.page);
  // fetch the next pages quietly so the turn has something to show
  const ahead = nextIndex(1);
  if (ahead != null) {
    const v = visiblePages(ahead);
    for (const i of [v.left, v.right]) if (i != null) new Image().src = pageUrl(state.book.pages[i], fitWidth(state.pw, state.book.pages[i].width));
  }
}

// Turning: a leaf lifts from the spine and lays over to the other side.
function turn(dir) {
  if (!state.book) return;
  const target = nextIndex(dir);
  if (target == null) return;
  finishTurn();
  resetZoom();
  clearCut();
  const before = visiblePages();
  state.page = target;
  const after = visiblePages();

  if (isCalm()) { renderSpread(); return; }

  const leaf = document.createElement('div');
  const front = document.createElement('div');
  const back = document.createElement('div');
  front.className = 'face front';
  back.className = 'face back';
  leaf.append(front, back);

  if (!spreadMode()) {
    if (dir > 0) {
      // the old page lifts away, revealing the next one beneath
      leaf.className = 'leaf forward';
      front.append(el.slotR.firstChild || document.createElement('div'));
      back.remove();
      fill(el.slotR, after.right, 'right');
    } else {
      leaf.className = 'leaf back';
      front.append(makePage(after.right, 'right'));
      back.remove();
    }
  } else if (dir > 0) {
    leaf.className = 'leaf forward';
    if (el.slotR.firstChild) front.append(el.slotR.firstChild);
    if (after.left != null) back.append(makePage(after.left, 'left'));
    fill(el.slotR, after.right, 'right');
  } else {
    leaf.className = 'leaf back';
    if (el.slotL.firstChild) front.append(el.slotL.firstChild);
    if (after.right != null) back.append(makePage(after.right, 'right'));
    fill(el.slotL, after.left, 'left');
  }
  el.book.append(leaf);
  state.turning = { leaf, dir, after, before };
  leaf.addEventListener('animationend', (e) => { if (e.target === leaf) finishTurn(); });
  afterTurn();
}

function finishTurn() {
  const t = state.turning;
  if (!t) return;
  state.turning = null;
  const { leaf, dir, after } = t;
  if (spreadMode()) {
    if (dir > 0) fill(el.slotL, after.left, 'left');
    else fill(el.slotR, after.right, 'right');
    // reuse already-loaded images where we can
  } else if (dir < 0) {
    fill(el.slotR, after.right, 'right');
  }
  leaf.remove();
}

el.prev.addEventListener('click', () => turn(-1));
el.next.addEventListener('click', () => turn(1));

addEventListener('keydown', (e) => {
  if (!state.book || el.reading.hidden) return;
  if (e.target.closest?.('input, textarea, dialog')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
  else if (e.key === '+' || e.key === '=') { zoomAt(state.zoom * 1.4); }
  else if (e.key === '-' || e.key === '_') { zoomAt(state.zoom / 1.4); }
  else if (e.key === '0') { resetZoom(); }
  else if (e.key === 'Escape' && state.cutting) { setCutting(false); }
});

// ---------------------------------------------------------------------------
// Zoom (wheel, pinch, keys), panning, swipes and the scissors, all on the stage.

function applyZoom() {
  el.book.style.setProperty('--zoom', state.zoom.toFixed(3));
  el.book.style.setProperty('--tx', `${state.tx.toFixed(1)}px`);
  el.book.style.setProperty('--ty', `${state.ty.toFixed(1)}px`);
  el.book.classList.toggle('zoomed', state.zoom > 1.01);
}

function resetZoom() {
  state.zoom = 1; state.tx = 0; state.ty = 0;
  applyZoom();
}

// Zoom to z keeping the point under (cx, cy) still. Defaults to the stage centre.
function zoomAt(z, cx, cy) {
  if (!state.book || el.book.hidden) return;
  const sr = el.stage.getBoundingClientRect();
  if (cx == null) { cx = sr.left + sr.width / 2; cy = sr.top + sr.height / 2; }
  z = Math.max(1, Math.min(5, z));
  if (z <= 1.02) { resetZoom(); return; }
  const px = cx - sr.left, py = cy - sr.top;
  const bx = el.book.offsetLeft, by = el.book.offsetTop;
  const lx = (px - bx - state.tx) / state.zoom;
  const ly = (py - by - state.ty) / state.zoom;
  state.zoom = z;
  state.tx = px - bx - lx * z;
  state.ty = py - by - ly * z;
  applyZoom();
  sharpen();
}

// Ask IIIF for a larger image once the page is zoomed past what was loaded.
let sharpenTimer = 0;
function sharpen() {
  clearTimeout(sharpenTimer);
  sharpenTimer = setTimeout(() => {
    for (const img of el.book.querySelectorAll('.page-slot .page img')) {
      const page = state.book.pages[+img.closest('.page').dataset.index];
      const want = fitWidth(state.pw * state.zoom, Math.min(page.width, 3000));
      if (want > +img.dataset.w) {
        const hi = new Image();
        hi.src = pageUrl(page, want);
        hi.onload = () => { img.src = hi.src; img.dataset.w = String(want); };
      }
    }
  }, 250);
}

el.stage.addEventListener('wheel', (e) => {
  if (!state.book || el.book.hidden) return;
  e.preventDefault();
  const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  zoomAt(state.zoom * Math.exp(-step * 0.0016), e.clientX, e.clientY);
}, { passive: false });

el.book.addEventListener('dblclick', (e) => {
  if (state.cutting) return;
  if (state.zoom > 1.01) resetZoom(); else zoomAt(2.2, e.clientX, e.clientY);
});

const pointers = new Map();
let gesture = null;
let pinch = null;

el.stage.addEventListener('pointerdown', (e) => {
  if (!state.book || el.book.hidden || e.button > 0) return;
  if (!el.book.contains(e.target)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  el.stage.setPointerCapture(e.pointerId);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: state.zoom };
    gesture = null;
    clearCut();
    return;
  }
  gesture = {
    x0: e.clientX, y0: e.clientY, tx0: state.tx, ty0: state.ty, moved: false,
    page: e.target.closest('.page-slot .page'),
  };
  if (state.cutting && !twoTap() && gesture.page) startDragCut(gesture);
});

el.stage.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt(pinch.zoom * (d / pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    return;
  }
  if (!gesture) return;
  const dx = e.clientX - gesture.x0, dy = e.clientY - gesture.y0;
  if (Math.hypot(dx, dy) > 6) gesture.moved = true;
  if (gesture.cut) { drawDragCut(gesture, e.clientX, e.clientY); return; }
  if (state.zoom > 1.01 && gesture.moved) {
    el.book.classList.add('panning');
    state.tx = gesture.tx0 + dx;
    state.ty = gesture.ty0 + dy;
    applyZoom();
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  el.book.classList.remove('panning');
  if (pinch) { if (pointers.size === 0) pinch = null; gesture = null; return; }
  const g = gesture;
  gesture = null;
  if (!g || e.type === 'pointercancel') { if (g?.cut) clearCut(); return; }
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0;

  if (state.cutting) {
    if (g.cut) finishDragCut(g, e.clientX, e.clientY);
    else if (twoTap() && !g.moved && g.page) tapCorner(g.page, e.clientX, e.clientY);
    return;
  }
  if (state.zoom > 1.01) return; // that was a pan
  if (g.moved && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { turn(dx < 0 ? 1 : -1); return; }
  if (!g.moved) {
    const r = el.book.getBoundingClientRect();
    turn(e.clientX < r.left + r.width / 2 ? -1 : 1);
  }
}
el.stage.addEventListener('pointerup', endPointer);
el.stage.addEventListener('pointercancel', endPointer);

// ---- scissors -------------------------------------------------------------

const twoTap = () => isPhone() || coarseQuery.matches;
let firstCorner = null;

function setCutting(on) {
  state.cutting = on;
  el.scissors.setAttribute('aria-pressed', String(on));
  el.book.classList.toggle('cutting', on);
  clearCut();
  el.scissorsHint.hidden = !on;
  if (on) {
    el.scissorsHint.textContent = twoTap()
      ? 'Tap one corner of the variety, then the opposite corner.'
      : 'Drag a box around the variety you want to keep.';
  }
}
el.scissors.addEventListener('click', () => setCutting(!state.cutting));

function clearCut() {
  firstCorner = null;
  el.cut.hidden = true;
  el.cut.classList.remove('corner');
}

// Book-local coordinates (the cut line lives inside the zoomed book).
function toBook(cx, cy) {
  const r = el.book.getBoundingClientRect();
  return { x: (cx - r.left) / state.zoom, y: (cy - r.top) / state.zoom };
}

function drawCut(a, b) {
  const p = toBook(a.x, a.y), q = toBook(b.x, b.y);
  Object.assign(el.cut.style, {
    left: `${Math.min(p.x, q.x)}px`, top: `${Math.min(p.y, q.y)}px`,
    width: `${Math.abs(q.x - p.x)}px`, height: `${Math.abs(q.y - p.y)}px`,
  });
  el.cut.hidden = false;
}

// Where the scan itself sits inside its page box (object-fit: contain), on screen.
function scanRect(pageEl) {
  const r = pageEl.getBoundingClientRect();
  const page = state.book.pages[+pageEl.dataset.index];
  const pa = page.width / page.height;
  if (pa > r.width / r.height) {
    const h = r.width / pa;
    return { left: r.left, top: r.top + (r.height - h) / 2, width: r.width, height: h, right: r.right, bottom: r.top + (r.height + h) / 2 };
  }
  const w = r.height * pa;
  return { left: r.left + (r.width - w) / 2, top: r.top, width: w, height: r.height, right: r.left + (r.width + w) / 2, bottom: r.bottom };
}

// Keep the selection on the page it started on.
function clampToPage(pageEl, cx, cy) {
  const r = scanRect(pageEl);
  return { x: Math.max(r.left, Math.min(r.right, cx)), y: Math.max(r.top, Math.min(r.bottom, cy)) };
}

function startDragCut(g) {
  g.cut = { a: clampToPage(g.page, g.x0, g.y0) };
  el.cut.classList.remove('corner');
}
function drawDragCut(g, cx, cy) {
  drawCut(g.cut.a, clampToPage(g.page, cx, cy));
}
function finishDragCut(g, cx, cy) {
  const b = clampToPage(g.page, cx, cy);
  cutBetween(g.page, g.cut.a, b);
}

function tapCorner(pageEl, cx, cy) {
  const pt = clampToPage(pageEl, cx, cy);
  if (!firstCorner || firstCorner.page !== pageEl) {
    firstCorner = { page: pageEl, pt };
    const p = toBook(pt.x, pt.y);
    el.cut.classList.add('corner');
    Object.assign(el.cut.style, { left: `${p.x}px`, top: `${p.y}px` });
    el.cut.hidden = false;
    el.scissorsHint.textContent = 'Now tap the opposite corner.';
    return;
  }
  const a = firstCorner.pt;
  firstCorner = null;
  el.cut.classList.remove('corner');
  drawCut(a, pt);
  cutBetween(pageEl, a, pt);
}

function cutBetween(pageEl, a, b) {
  const r = scanRect(pageEl);
  const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  if (w < 14 || h < 14) {
    clearCut();
    el.scissorsHint.textContent = 'That snip was too small. Try a larger box.';
    return;
  }
  const i = +pageEl.dataset.index;
  const page = state.book.pages[i];
  const region = fractionToRegion(page,
    (Math.min(a.x, b.x) - r.left) / r.width, (Math.min(a.y, b.y) - r.top) / r.height,
    w / r.width, h / r.height);
  state.draft = {
    identifier: state.cat.id, canvas: page.canvas, page: i, service: page.service, region,
    house: houseName(state.cat), year: state.cat.year,
  };
  showPacket(state.draft, true);
}

// ---------------------------------------------------------------------------
// Seed packets and the tin.

function showPacket(p, isNew) {
  state.openPacket = isNew ? null : p;
  el.packetImg.src = regionUrl(p.service, p.region, 640);
  el.packetImg.alt = p.name ? `Clipping of ${p.name}` : 'The clipping';
  el.packetName.value = p.name || '';
  el.packetFrom.textContent = `Clipped from ${p.house}, ${p.year}, page ${p.page + 1}`;
  el.packetSave.textContent = isNew ? 'Put it in the tin' : 'Keep it in the tin';
  el.packetOpenPage.hidden = isNew;
  el.packetDiscard.textContent = isNew ? 'Throw the clipping away' : 'Throw the packet away';
  const packetEl = el.packetDialog.querySelector('.packet');
  packetEl.style.clipPath = deckle(isNew ? Math.floor(Math.random() * 1e6) : p.seed, 12, 1.5);
  el.packetDialog.returnValue = '';
  el.packetDialog.showModal();
  el.packetName.focus();
}

el.packetName.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); el.packetDialog.close('save'); }
});

el.packetDialog.addEventListener('close', () => {
  const action = el.packetDialog.returnValue;
  const name = el.packetName.value;
  const open = state.openPacket;
  if (state.draft) {
    if (action === 'save') {
      const p = addPacket({ ...state.draft, name });
      justDropped = p.id;
      renderTin();
      if (isPhone()) peekTin();
    }
    state.draft = null;
    clearCut();
    if (state.cutting) el.scissorsHint.textContent = twoTap()
      ? 'Tap one corner of the next variety, then the opposite corner.'
      : 'Drag a box around the next variety.';
  } else if (open) {
    if (action === 'save') renamePacket(open.id, name);
    else if (action === 'discard') removePacket(open.id);
    else if (action === 'page') openPacketPage(open);
    state.openPacket = null;
  }
});

async function openPacketPage(p) {
  const c = state.index?.get(p.identifier) || {
    id: p.identifier, title: p.house, year: p.year, house: p.house, place: '', pages: 0, library: '',
  };
  setTinOpen(false);
  if (state.cat?.id === c.id && state.book) {
    state.page = normalise(p.page);
    renderSpread();
  } else {
    if (state.cat) closeCatalogue();
    await openCatalogue(c, p.page);
  }
}

// A torn top edge, the same for a packet every time (seeded).
function deckle(seed, depth = 9, step = 3.2) {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pts = [];
  for (let x = 0; x <= 100; x += step * (0.6 + rnd() * 0.8)) pts.push(`${x.toFixed(2)}% ${(rnd() * depth * 0.55 + (rnd() < 0.2 ? depth * 0.45 : 0)).toFixed(1)}px`);
  pts.push(`100% ${(rnd() * depth * 0.5).toFixed(1)}px`, '100% 100%', '0 100%');
  return `polygon(${pts.join(', ')})`;
}

let justDropped = null;
function renderTin(list = packets()) {
  el.packetList.innerHTML = '';
  el.tinCount.textContent = list.length ? `(${list.length})` : '';
  el.tinEmpty.hidden = list.length > 0;
  for (const p of list) {
    const li = document.createElement('li');
    if (p.id === justDropped && !isCalm()) li.className = 'dropped';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'packet';
    b.style.clipPath = deckle(p.seed);
    b.setAttribute('aria-label', `Seed packet${p.name ? `: ${p.name}` : ', not yet named'}, from ${p.house}, ${p.year}`);
    const win = document.createElement('span');
    win.className = 'packet-window';
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.src = regionUrl(p.service, p.region, 260);
    win.append(img);
    const name = document.createElement('span');
    name.className = 'packet-name' + (p.name ? '' : ' unnamed');
    name.textContent = p.name || 'unnamed';
    b.append(win, name);
    b.addEventListener('click', () => showPacket(p, false));
    li.append(b);
    el.packetList.append(li);
  }
  justDropped = null;
}
onTinChange(renderTin);

// On a phone the tin is a drawer at the bottom of the screen.
function setTinOpen(open) {
  el.tin.classList.toggle('open', open);
  el.tinLid.setAttribute('aria-expanded', String(open));
}
el.tinLid.addEventListener('click', () => { if (isPhone()) setTinOpen(!el.tin.classList.contains('open')); });
function peekTin() {
  setTinOpen(true);
  setTimeout(() => { if (!el.tin.matches(':focus-within')) setTinOpen(false); }, 1800);
}

// ---------------------------------------------------------------------------
// Credits: the libraries that scanned the catalogues.

function creditLibraries() {
  const libs = state.index.libraries;
  const named = libs.slice(0, 6).map((l) => l.name);
  const rest = libs.length - named.length;
  el.libraries.textContent = named.join(', ').replace(/, ([^,]*)$/, rest > 0 ? ', $1' : ' and $1')
    + (rest > 0 ? ` and ${rest} other libraries and collections` : '');
}

renderTin();
start();
