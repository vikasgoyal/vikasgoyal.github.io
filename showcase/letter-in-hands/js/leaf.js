// The palm leaf strip: name incised, meanings as brush pictures, tap to choose.

import { glyphSVG } from './glyphs.js';

export function createLeaf(root, { onChoose, onClose }) {
  const $ = (id) => root.querySelector('#' + id);
  const nameEl = $('leafName'), glossEl = $('leafGloss'), list = $('meanings');
  const more = $('more'), moreSummary = $('moreSummary'), moreList = $('moreList');
  let current = null;

  function button(h, i, withGlyph) {
    const u = h.uses[i];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = withGlyph ? 'meaning' : '';
    b.innerHTML = withGlyph ? glyphSVG(u.glyph, 44) + `<span>${u.text}</span>` : u.text;
    b.setAttribute('aria-label', `${u.text}: add to your letter`);
    b.addEventListener('click', () => onChoose(h, i));
    const li = document.createElement('li');
    li.append(b);
    return li;
  }

  function show(h) {
    current = h;
    nameEl.textContent = h.name;
    glossEl.textContent = h.alias ? `${h.gloss}, also ${h.alias}` : h.gloss;
    list.replaceChildren();
    moreList.replaceChildren();
    const pictured = [], plain = [];
    h.uses.forEach((u, i) => (u.glyph ? pictured : plain).push(i));
    pictured.forEach((i) => list.append(button(h, i, true)));
    plain.forEach((i) => moreList.append(button(h, i, false)));
    more.hidden = plain.length === 0;
    more.open = false;
    moreSummary.textContent = `${plain.length} more ${plain.length === 1 ? 'use' : 'uses'} in the text`;
    list.scrollLeft = 0;
    root.hidden = false;
    root.classList.add('away');
    // next frame: slide in (CSS turns the transition off for reduced motion)
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('away')));
  }

  function hide() {
    current = null;
    root.hidden = true;
  }

  $('leafClose').addEventListener('click', () => { hide(); onClose && onClose(); });

  return {
    show,
    hide,
    get current() { return current; },
    focusFirst() { const b = list.querySelector('button') || moreList.querySelector('button'); b && b.focus({ preventScroll: true }); },
  };
}
