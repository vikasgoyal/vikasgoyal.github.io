// The catalogue index: loads data/catalogues.json (built by scripts/build-index.mjs)
// and answers questions about it. No network calls beyond that one file.
// Reused by later stages (order form, next winter's catalogue).

const INDEX_URL = new URL('../data/catalogues.json', import.meta.url);

/** @typedef {{id:string,title:string,year:number,house:string,place:string,pages:number,library:string}} Catalogue */

export const FIRST_DECADE = 1850;
export const LAST_DECADE = 1940;

let cache = null;

/** Load and expand the index once. Rejects if the file cannot be fetched. */
export async function loadIndex() {
  if (cache) return cache;
  const res = await fetch(INDEX_URL);
  if (!res.ok) throw new Error(`Index HTTP ${res.status}`);
  const raw = await res.json();
  const all = raw.rows.map(([id, title, year, h, p, pages, l]) => ({
    id, title, year,
    house: raw.houses[h] || '',
    place: raw.places[p] || '',
    pages,
    library: raw.libraries[l] || '',
  }));
  cache = makeIndex(all, raw.built);
  return cache;
}

function makeIndex(all, built) {
  const byId = new Map(all.map((c) => [c.id, c]));
  // The table only deals catalogues from the decades the drawer offers.
  const inRange = all.filter((c) => c.year >= FIRST_DECADE && c.year < LAST_DECADE + 10);

  const decades = [];
  for (let d = FIRST_DECADE; d <= LAST_DECADE; d += 10) {
    const n = inRange.filter((c) => c.year >= d && c.year < d + 10).length;
    if (n) decades.push({ decade: d, count: n });
  }

  const placeCounts = new Map();
  for (const c of inRange) if (c.place) placeCounts.set(c.place, (placeCounts.get(c.place) || 0) + 1);
  const places = [...placeCounts].map(([place, count]) => ({ place, count }))
    .sort((a, b) => b.count - a.count || a.place.localeCompare(b.place));

  const libCounts = new Map();
  for (const c of all) if (c.library) libCounts.set(c.library, (libCounts.get(c.library) || 0) + 1);
  const libraries = [...libCounts].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));

  return {
    built,
    size: all.length,
    get: (id) => byId.get(id),
    decades,
    places,
    libraries,
    /** Up to n random catalogues matching an optional filter, never repeating `avoid` ids. */
    deal(n = 3, { decade, place, avoid = [] } = {}) {
      let pool = inRange;
      if (decade) pool = pool.filter((c) => c.year >= decade && c.year < decade + 10);
      if (place) pool = pool.filter((c) => c.place === place);
      const skip = new Set(avoid);
      const fresh = pool.filter((c) => !skip.has(c.id));
      if (fresh.length >= n) pool = fresh;
      return sample(pool, n);
    },
    /** Places whose name contains the query, most catalogues first. */
    findPlaces(q, limit = 24) {
      const s = q.trim().toLowerCase();
      if (!s) return places.slice(0, limit);
      const starts = [], contains = [];
      for (const p of places) {
        const name = p.place.toLowerCase();
        if (name.startsWith(s)) starts.push(p);
        else if (name.includes(s)) contains.push(p);
        if (starts.length >= limit) break;
      }
      return [...starts, ...contains].slice(0, limit);
    },
  };
}

function sample(arr, n) {
  const picked = new Set();
  const out = [];
  while (out.length < Math.min(n, arr.length)) {
    const i = Math.floor(Math.random() * arr.length);
    if (picked.has(i)) continue;
    picked.add(i);
    out.push(arr[i]);
  }
  return out;
}

/** The seed house's name as a reader would say it, falling back to the title. */
export function houseName(c) {
  return c.house || c.title;
}

export const detailsUrl = (id) => `https://archive.org/details/${encodeURIComponent(id)}`;
export const coverUrl = (id) => `https://archive.org/services/img/${encodeURIComponent(id)}`;
