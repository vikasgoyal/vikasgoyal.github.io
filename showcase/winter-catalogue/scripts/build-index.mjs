#!/usr/bin/env node
// Builds data/catalogues.json from the Internet Archive advanced search API.
// Run once (and again whenever you want a fresher index):
//   node scripts/build-index.mjs
// The page itself only ever reads the committed data/catalogues.json.

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'data', 'catalogues.json');

const API = 'https://archive.org/advancedsearch.php';
const QUERY = 'subject:"Nursery stock" AND subject:"Catalogs" AND mediatype:texts';
// The brief's fields, plus creator (the seed house) and contributor (the scanning library).
const FIELDS = ['identifier', 'title', 'date', 'year', 'publisher', 'coverage', 'imagecount', 'creator', 'contributor'];
const ROWS = 5000;
const MIN_PAGES = 8;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const first = (v) => (Array.isArray(v) ? v[0] : v);
const clean = (s) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim());

// The search API stops paging at 10,000 results, so the query is split into
// year ranges small enough to page through. Items without a year are dropped anyway.
const MAX_DEEP = 10000;

async function fetchPage(q, page, rows = ROWS, attempt = 1) {
  const p = new URLSearchParams({ q, rows: String(rows), page: String(page), output: 'json' });
  for (const f of FIELDS) p.append('fl[]', f);
  p.append('sort[]', 'identifier asc');
  try {
    const res = await fetch(`${API}?${p}`, { headers: { 'User-Agent': 'winter-catalogue-index-builder/1.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).response;
  } catch (err) {
    if (attempt >= 4) throw err;
    console.warn(`  page ${page} failed (${err.message}), retrying`);
    await sleep(2000 * attempt);
    return fetchPage(q, page, rows, attempt + 1);
  }
}

// --- place ------------------------------------------------------------------

const US_STATES = {
  'Ala.': 'Alabama', 'Ariz.': 'Arizona', 'Ark.': 'Arkansas', 'Calif.': 'California', 'Cal.': 'California',
  'Colo.': 'Colorado', 'Conn.': 'Connecticut', 'Del.': 'Delaware', 'Fla.': 'Florida', 'Ga.': 'Georgia',
  'Ill.': 'Illinois', 'Ind.': 'Indiana', 'Kan.': 'Kansas', 'Kans.': 'Kansas', 'Ky.': 'Kentucky', 'La.': 'Louisiana',
  'Me.': 'Maine', 'Md.': 'Maryland', 'Mass.': 'Massachusetts', 'Mich.': 'Michigan', 'Minn.': 'Minnesota',
  'Miss.': 'Mississippi', 'Mo.': 'Missouri', 'Mont.': 'Montana', 'Neb.': 'Nebraska', 'Nebr.': 'Nebraska',
  'Nev.': 'Nevada', 'N.H.': 'New Hampshire', 'N.J.': 'New Jersey', 'N.M.': 'New Mexico', 'N. Mex.': 'New Mexico',
  'N.Y.': 'New York', 'N.C.': 'North Carolina', 'N.D.': 'North Dakota', 'N. Dak.': 'North Dakota',
  'Okla.': 'Oklahoma', 'Or.': 'Oregon', 'Ore.': 'Oregon', 'Pa.': 'Pennsylvania', 'Penn.': 'Pennsylvania',
  'R.I.': 'Rhode Island', 'S.C.': 'South Carolina', 'S.D.': 'South Dakota', 'S. Dak.': 'South Dakota',
  'Tenn.': 'Tennessee', 'Tex.': 'Texas', 'Vt.': 'Vermont', 'Va.': 'Virginia', 'Wash.': 'Washington',
  'W. Va.': 'West Virginia', 'Wis.': 'Wisconsin', 'Wisc.': 'Wisconsin', 'Wyo.': 'Wyoming', 'D.C.': 'District of Columbia',
};
const REGION_NAMES = new Set([
  ...Object.values(US_STATES), 'Ohio', 'Iowa', 'Idaho', 'Utah', 'Alaska', 'Hawaii',
  'Ontario', 'Quebec', 'Nova Scotia', 'New Brunswick', 'Manitoba', 'British Columbia', 'Canada',
  'England', 'Scotland', 'Ireland', 'Wales', 'Germany', 'France', 'Netherlands', 'Holland', 'Belgium', 'Japan',
  'Australia', 'New Zealand', 'Denmark', 'Sweden', 'Italy', 'Switzerland', 'Austria',
]);
const ABBR = Object.keys(US_STATES).map((a) => a.replace(/[.]/g, '\\.').replace(/ /g, '\\s?')).join('|');
// "Burlington, Vt." style
const CITY_STATE = new RegExp(`([A-Z][A-Za-z.'\\- ]{1,30}?),\\s*(${ABBR})(?![A-Za-z])`);
const CITY_REGION = new RegExp(`([A-Z][A-Za-z.'\\- ]{1,30}?),\\s*(${[...REGION_NAMES].join('|')})\\b`);

function placeFrom(...texts) {
  for (const raw of texts) {
    const t = clean(raw);
    if (!t) continue;
    let m = t.match(CITY_STATE);
    if (m) {
      const city = m[1].replace(/^.*[:;\[(]\s*/, '').trim();
      const st = Object.keys(US_STATES).find((k) => k.replace(/\s/g, '') === m[2].replace(/\s/g, ''));
      return `${city}, ${US_STATES[st] || m[2]}`;
    }
    m = t.match(CITY_REGION);
    if (m) return `${m[1].replace(/^.*[:;\[(]\s*/, '').trim()}, ${m[2]}`;
    for (const r of REGION_NAMES) if (new RegExp(`(^|[^A-Za-z])${r}([^A-Za-z]|$)`).test(t)) return r;
  }
  return '';
}

// --- seed house -------------------------------------------------------------

const COLLECTION_NAMES = /catalog collection|library|bibliothek|archive|university|department of agriculture/i;

function seedHouse(doc) {
  const creators = [].concat(doc.creator || []).map(clean).filter((c) => c && !COLLECTION_NAMES.test(c));
  if (creators.length) return tidyHouse(creators[0]);
  const pub = clean(first(doc.publisher));
  if (pub && !COLLECTION_NAMES.test(pub)) {
    // "Burlington, Vt. : Champlain View Gardens"
    const after = pub.split(/\s:\s/).pop().trim();
    if (after) return tidyHouse(after);
  }
  // German library items: "Ziegler, Johann Jacob: Hauptpreisverzeichnis 1937"
  const t = clean(first(doc.title));
  const m = t.match(/^([^:]{3,60}):/);
  if (m) return tidyHouse(m[1]);
  return '';
}

function tidyHouse(s) {
  return clean(s)
    .replace(/,\s*(author|publisher|issuing body|creator)\.?$/i, '')
    .replace(/,?\s*(b\.\s*|d\.\s*)?\d{4}\s*-\s*(\d{4})?$/, '') // "Pfitzer, Wilhelm 1821-1905"
    .replace(/\s*\((firm|nursery|nurseries|seed company|company)\)/gi, '')
    .replace(/[,.;:\s]+$/, '')
    .replace(/\b(Co|Inc|Ltd)$/, '$1.');
}

// "Novelty daffodils for 1951 fall planting / Grant E. Mitsch Daffodil Haven." -> drop the author statement.
function tidyTitle(t) {
  return clean(t)
    .replace(/\s+\/\s+[^/]*$/, '')
    .replace(/\s*\[catalog\]\.?/gi, '')
    .replace(/\s*:\s*$/, '')
    .replace(/[.;,]+$/, '');
}

// --- main -------------------------------------------------------------------

async function main() {
  console.log('Querying the Internet Archive…');
  const docs = [];
  const ranges = [[1700, 2030]];
  while (ranges.length) {
    const [a, b] = ranges.shift();
    const q = `(${QUERY}) AND year:[${a} TO ${b}]`;
    const head = await fetchPage(q, 1, 0);
    const n = head.numFound;
    if (!n) continue;
    if (n > MAX_DEEP && b > a) {
      const mid = Math.floor((a + b) / 2);
      ranges.unshift([a, mid], [mid + 1, b]);
      continue;
    }
    const pages = Math.min(Math.ceil(n / ROWS), MAX_DEEP / ROWS);
    for (let page = 1; page <= pages; page++) {
      await sleep(600);
      const r = await fetchPage(q, page);
      docs.push(...r.docs);
      if (!r.docs.length) break;
    }
    console.log(`  ${a}–${b}: ${n} items (${docs.length} so far)`);
  }

  const seen = new Set();
  const rows = [];
  // Repeated strings are stored once; rows point at them by number (0 = unknown).
  const libraries = new Map(), houses = new Map(), places = new Map();
  const ref = (table, v) => {
    if (!v || /^(private|internet archive)$/i.test(v)) return 0;
    if (!table.has(v)) table.set(v, table.size + 1);
    return table.get(v);
  };
  for (const d of docs) {
    const id = clean(d.identifier);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const year = parseInt(first(d.year) || String(first(d.date) || '').slice(0, 4), 10);
    const pagesN = parseInt(first(d.imagecount), 10);
    if (!year || year < 1700 || year > 2030) continue;
    if (!(pagesN >= MIN_PAGES)) continue;
    const title = tidyTitle(first(d.title));
    const publisher = clean(first(d.publisher));
    const library = clean(first(d.contributor));
    const place = placeFrom(title, publisher, [].concat(d.coverage || []).join('; '));
    rows.push([id, title, year, ref(houses, seedHouse(d)), ref(places, place), pagesN, ref(libraries, library)]);
  }
  rows.sort((a, b) => a[2] - b[2] || a[0].localeCompare(b[0]));

  // Compact on disk: a field list plus rows, and libraries stored once.
  const out = {
    source: 'Internet Archive advanced search',
    query: QUERY,
    built: new Date().toISOString().slice(0, 10),
    fields: ['identifier', 'title', 'year', 'house', 'place', 'pages', 'library'],
    houses: ['', ...houses.keys()],
    places: ['', ...places.keys()],
    libraries: ['', ...libraries.keys()],
    rows,
  };
  await mkdir(dirname(OUT), { recursive: true });
  const json = '{\n' + Object.entries(out).map(([k, v]) =>
    k === 'rows'
      ? `"rows":[\n${v.map((r) => JSON.stringify(r)).join(',\n')}\n]`
      : Array.isArray(v) && v.length > 50
      ? `${JSON.stringify(k)}:[\n${v.map((x) => JSON.stringify(x)).join(',\n')}\n]`
      : `${JSON.stringify(k)}:${JSON.stringify(v)}`
  ).join(',\n') + '\n}\n';
  await writeFile(OUT, json);
  const withPlace = rows.filter((r) => r[4]).length;
  console.log(`  ${houses.size} seed houses, ${places.size} places, ${libraries.size} libraries`);
  console.log(`Saved ${rows.length} catalogues (${withPlace} with a place) to ${OUT}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
