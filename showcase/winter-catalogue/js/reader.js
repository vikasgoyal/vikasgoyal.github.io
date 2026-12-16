// The IIIF page reader: fetches a catalogue's IIIF manifest from the Internet Archive
// and builds image URLs at the size the screen needs. Knows nothing about the page's DOM.
// Reused by later stages (seed swap links, the order form, next winter's catalogue).

const MANIFEST = (id) => `https://iiif.archive.org/iiif/${encodeURIComponent(id)}/manifest.json`;
const manifests = new Map();

/**
 * @typedef {{index:number, canvas:string, label:string, width:number, height:number, service:string}} Page
 * @typedef {{id:string, label:string, pages:Page[], metadata:Record<string,string[]>}} Book
 */

/** Fetch and parse a manifest. Handles IIIF Presentation 3 (what archive.org serves) and 2. */
export async function openBook(id, { signal } = {}) {
  if (manifests.has(id)) return manifests.get(id);
  const res = await fetch(MANIFEST(id), { signal });
  if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
  const m = await res.json();
  const book = {
    id,
    label: text(m.label),
    pages: (m.items ? v3Pages(m) : v2Pages(m)).filter((p) => p.service && p.width && p.height),
    metadata: Object.fromEntries((m.metadata || []).map((e) => [text(e.label), values(e.value)])),
  };
  if (!book.pages.length) throw new Error('Manifest has no pages');
  manifests.set(id, book);
  return book;
}

function v3Pages(m) {
  return m.items.map((canvas, index) => {
    const body = canvas.items?.[0]?.items?.[0]?.body;
    const svc = [].concat(body?.service || [])[0];
    return {
      index,
      canvas: canvas.id,
      label: text(canvas.label) || String(index + 1),
      width: canvas.width,
      height: canvas.height,
      service: svc ? (svc.id || svc['@id']) : '',
    };
  });
}

function v2Pages(m) {
  const canvases = m.sequences?.[0]?.canvases || [];
  return canvases.map((canvas, index) => {
    const res = canvas.images?.[0]?.resource;
    return {
      index,
      canvas: canvas['@id'],
      label: text(canvas.label) || String(index + 1),
      width: canvas.width,
      height: canvas.height,
      service: res?.service?.['@id'] || '',
    };
  });
}

function text(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(text).join(' ');
  const first = Object.values(v)[0];
  return Array.isArray(first) ? first.join(' ') : String(first ?? '');
}
const values = (v) => (typeof v === 'string' ? [v] : Object.values(v || {}).flat());

// Round requested widths so the browser and archive.org caches get reused.
const STEP = 200;
export function fitWidth(cssWidth, max) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = Math.ceil((cssWidth * dpr) / STEP) * STEP;
  return Math.max(STEP, Math.min(w, max || w));
}

/** A whole page at a given pixel width (IIIF Image API size "w,"). */
export function pageUrl(page, width) {
  return `${page.service}/full/${Math.min(width, page.width)},/0/default.jpg`;
}

/** A clipped region [x,y,w,h] in full-size page pixels, at a given width. */
export function regionUrl(service, region, width) {
  const [x, y, w, h] = region.map((n) => Math.round(n));
  const size = Math.max(1, Math.min(Math.round(width), w));
  return `${service}/${x},${y},${w},${h}/${size},/0/default.jpg`;
}

/** Convert a selection in 0–1 page fractions into page pixels, clamped to the page. */
export function fractionToRegion(page, fx, fy, fw, fh) {
  const x = Math.max(0, Math.min(1, fx)), y = Math.max(0, Math.min(1, fy));
  const w = Math.max(0, Math.min(1 - x, fw)), h = Math.max(0, Math.min(1 - y, fh));
  return [x * page.width, y * page.height, w * page.width, h * page.height].map(Math.round);
}

/** The name of the library or collection that scanned the book, when the manifest says. */
export function scannedBy(book) {
  const md = book?.metadata || {};
  return (md.contributor || md.sponsor || [])[0] || '';
}
