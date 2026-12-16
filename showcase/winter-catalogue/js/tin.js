// The packet tin: seed packets clipped from catalogue pages, kept in localStorage.
// A packet is enough to redraw its clipping from IIIF without the manifest, and to
// travel as a link later (seed swap): identifier, canvas, region and name.
// Also keeps the ribbon bookmark per catalogue. No DOM here.

const TIN_KEY = 'winter-catalogue.tin.v1';
const MARK_KEY = 'winter-catalogue.bookmarks.v1';

/**
 * @typedef {{
 *   id:string, identifier:string, canvas:string, page:number, service:string,
 *   region:[number,number,number,number], name:string, house:string, year:number,
 *   seed:number, created:string
 * }} Packet
 */

const listeners = new Set();

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

/** @returns {Packet[]} newest first */
export function packets() {
  const list = read(TIN_KEY, []);
  return Array.isArray(list) ? list : [];
}

function save(list) {
  write(TIN_KEY, list);
  listeners.forEach((fn) => fn(list));
}

/** Add a packet; returns it. */
export function addPacket({ identifier, canvas, page, service, region, name = '', house = '', year = 0 }) {
  /** @type {Packet} */
  const p = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    identifier, canvas, page, service, region, name: name.trim(), house, year,
    seed: Math.floor(Math.random() * 1e6), // keeps each packet's torn edge the same every visit
    created: new Date().toISOString(),
  };
  save([p, ...packets()]);
  return p;
}

export function renamePacket(id, name) {
  save(packets().map((p) => (p.id === id ? { ...p, name: name.trim() } : p)));
}

export function removePacket(id) {
  save(packets().filter((p) => p.id !== id));
}

export const getPacket = (id) => packets().find((p) => p.id === id);

/** Call fn(list) whenever the tin changes (also across tabs). Returns an unsubscribe. */
export function onTinChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
window.addEventListener('storage', (e) => {
  if (e.key === TIN_KEY) listeners.forEach((fn) => fn(packets()));
});

// --- ribbon bookmarks: last page read, per catalogue --------------------------

export function bookmark(identifier) {
  const n = read(MARK_KEY, {})[identifier];
  return Number.isInteger(n) ? n : null;
}
export function setBookmark(identifier, page) {
  const marks = read(MARK_KEY, {});
  marks[identifier] = page;
  write(MARK_KEY, marks);
}
