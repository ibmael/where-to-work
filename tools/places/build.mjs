// Rebuilds the list of real companies that the API imports.
//   npm install && npm run build
//
// Companies: Overture Maps places (overturemaps.org), licensed CDLA-Permissive-2.0, Apache-2.0 and CC0.
// Districts: OpenStreetMap boundaries (© OpenStreetMap contributors, ODbL).
//
// Nobody has checked these places by hand. The site labels them as unconfirmed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DuckDBInstance } from '@duckdb/node-api';

const RELEASE = '2026-12-16.0';
const BOX = { west: 46.5, east: 46.9, south: 24.55, north: 24.95 };
const CACHE = process.argv[2] ?? 'places.duckdb';
const OUTPUT = new URL(
  '../../api/src/WhereToWork.Infrastructure/Persistence/Seed/riyadh-places.json',
  import.meta.url,
);
const MIN_CONFIDENCE = 0.7;
/**
 * Software companies that the rules below miss: Overture files Microsoft under party planning, for example.
 * Each one was matched to its place by the address or phone on its own site, or by a second source (December 2026).
 * `at` replaces the point where Overture's own is in another district than the published address.
 * `source` is the company's own page, for one that Overture does not have. `area` names a district without a boundary.
 */
const PICKED = JSON.parse(readFileSync(new URL('software.json', import.meta.url), 'utf8'));

/** Our categories, and the Overture categories that go into each. Anything else is left out. */
const CATEGORIES = {
  software: [
    'information_technology_company',
    'software_development',
    'web_designer',
    'computer_hardware_company',
    'b2b_science_and_technology_service',
    'automation_service',
    'it_service_and_computer_repair',
  ],
  telecom: [
    'internet_service_provider',
    'telecommunications_company',
    'telecommunications_service',
  ],
  brokerage: ['real_estate_service', 'real_estate_agent', 'commercial_real_estate'],
  'property-development': ['home_developer', 'real_estate_investment'],
  'property-management': ['property_management'],
  contracting: [
    'building_or_construction_service',
    'contractor',
    'masonry_concrete',
    'hvac_service',
    'elevator_service',
    'fire_protection_service',
  ],
  engineering: ['engineering_service', 'architectural_designer', 'architect'],
  interiors: ['interior_design'],
  materials: [
    'metal_fabricator',
    'metal_supplier',
    'glass_and_mirror_sales_service',
    'countertop_installation',
  ],
  banking: ['bank', 'bank_or_credit_union'],
  investment: ['financial_service', 'financial_advising', 'investing'],
  insurance: ['insurance_agency'],
  accounting: ['accountant'],
  consulting: ['business_consulting', 'b2b_business_management_service'],
  marketing: [
    'advertising_agency',
    'marketing_agency',
    'b2b_advertising_and_marketing_service',
    'internet_marketing_service',
    'social_media_agency',
    'media_agency',
    'media_news_company',
    'graphic_designer',
    'broadcasting_media_production',
  ],
  recruitment: ['employment_agency', 'b2b_human_resource_service'],
  legal: ['attorney_or_law_firm', 'legal_service'],
  logistics: ['freight_and_cargo_service'],
  'corporate-offices': ['corporate_or_business_office'],
  manufacturing: [
    'industrial_company',
    'industrial_equipment_manufacturer',
    'manufacturer',
    'commercial_industrial',
    'plastic_manufacturer',
    'chemical_plant',
  ],
  pharma: ['pharmaceutical_company'],
  energy: ['energy_company', 'b2b_energy_and_utility_service'],
  travel: ['travel_company'],
};
const categoryOf = new Map(
  Object.entries(CATEGORIES).flatMap(([ours, theirs]) => theirs.map((t) => [t, ours])),
);

const REAL_ESTATE =
  /عقار|أملاك|املاك|real\s?estate|realt|propert|homes?\b|land\b|إسكان|اسكان|housing/i;
/** Some offices only say what they do in their name. */
const NAME_HINTS = [
  ['legal', /محام|قانون|\blaw|legal/i],
  ['accounting', /محاسب|\bCPA\b|chartered account|audit/i],
  ['insurance', /تأمين|insurance|tawuniya/i],
  ['brokerage', REAL_ESTATE],
  ['contracting', /مقاول|contracting|construction/i],
  ['engineering', /هندس|engineering|architect/i],
  ['software', /technolog|software|digital|تقني|للبرمج|\btech\b|information systems|\bDXC\b/i],
  ['investment', /\bcapital\b|invest|استثمار|المالية/i],
  ['consulting', /consult|استشار/i],
  ['manufacturing', /industr|factory|مصنع|صناع/i],
];
const NOT_A_COMPANY =
  /للبيع|للايجار|للإيجار|for sale|for rent|\btest\b|\bstore\b|\bshop\b|restaurant|cafe|coffee|bakery|مطعم|مقهى|محل |بقالة|صالون|playstation|compound|كمباوند|warehouse|مستودع|مواقف|parking|\bbuilding \d|^building|^villa|^tower|معلم |حداد |سباك|كهربائي|فني |مبنى|saudi arabia$|السعودية، ?$|\bATM\b|صراف|قسم|الاحوال|الأحوال|وزارة|ministry|embassy|سفارة|الأسري|مركز تعزيز|school|مدرسة|hospital|مستشفى|university|جامعة|branch|فرع/i;

const db = await (await DuckDBInstance.create(CACHE)).connect();
const rows = async (sql) => (await db.runAndReadAll(sql)).getRowObjectsJson();
if (!(await rows(`SELECT 1 FROM duckdb_tables() WHERE table_name = 'p'`)).length)
  await downloadPlaces();

/** The places are split by area into large files. Only the rows inside the box are fetched. */
async function downloadPlaces() {
  const catalog = `https://stac.overturemaps.org/${RELEASE}/places/place/`;
  const { links } = await (await fetch(`${catalog}collection.json`)).json();
  const items = await Promise.all(
    links
      .filter((l) => l.rel === 'item')
      .map(async (l) => (await fetch(new URL(l.href, catalog))).json()),
  );
  const covers = ({ bbox: [west, south, east, north] }) =>
    west < BOX.east && east > BOX.west && south < BOX.north && north > BOX.south;
  const files = items.filter(covers).map((item) => Object.values(item.assets)[0].href);
  await db.run('INSTALL httpfs; LOAD httpfs; SET preserve_insertion_order = false;');
  await db.run(`CREATE TABLE p AS SELECT * EXCLUDE (geometry)
    FROM read_parquet([${files.map((f) => `'${f}'`)}])
    WHERE bbox.xmin BETWEEN ${BOX.west} AND ${BOX.east} AND bbox.ymin BETWEEN ${BOX.south} AND ${BOX.north}`);
}

const fetchPlaces = (where) =>
  rows(`
  SELECT id, names."primary" AS name, names.common['en'] AS en, names.common['ar'] AS ar, confidence,
         websites, phones, addresses[1].freeform AS address, taxonomy."primary" AS kind,
         round((bbox.xmin + bbox.xmax) / 2, 6) AS lng, round((bbox.ymin + bbox.ymax) / 2, 6) AS lat
  FROM p
  WHERE ${where}
  ORDER BY confidence DESC, id`);
const places = await fetchPlaces(
  `confidence >= ${MIN_CONFIDENCE} AND coalesce(operating_status, 'open') = 'open'`,
);
const picked = new Map(PICKED.map((p) => [p.id, p]));
const pickedPlaces = [
  ...(await fetchPlaces(`id IN (${PICKED.map((p) => `'${p.id}'`)})`)),
  ...PICKED.filter((p) => p.source),
];

const districts = await loadDistricts();
const taken = new Set();
const slugs = new Set();
const companies = [];
for (const place of places) {
  if (picked.has(place.id)) continue;
  const name = tidy(place.name);
  let category = categoryOf.get(place.kind);
  // The source files many unrelated offices under real estate, so the name has to agree.
  if (category === 'brokerage' && !REAL_ESTATE.test(name))
    category = place.websites?.length ? 'corporate-offices' : null;
  if (category === 'corporate-offices')
    category = NAME_HINTS.find(([, hint]) => hint.test(name))?.[0] ?? category;
  if (!category || !isCompanyName(name)) continue;
  // A bank's other places are branches and cash machines, not offices to apply to.
  if (category === 'banking' && !/head|h\.?q|headquarter|main|الرئيس|الإدارة|الادارة/i.test(name))
    continue;
  const website = place.websites?.map(cleanWebsite).find(Boolean);
  // Office lines only. A mobile number alone is often one person, not a company.
  const phone = place.phones?.map(cleanPhone).find(Boolean);
  if ((!website && !phone) || /\.(gov|edu)\.sa/.test(website ?? '')) continue;

  const key = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '');
  const site = website && new URL(website).hostname.replace(/^www\./, '');
  if (taken.has(key) || (site && taken.has(site))) continue;
  const district = districts.find((d) =>
    d.rings.some((ring) => inside([+place.lng, +place.lat], ring)),
  );
  if (!district) continue;
  taken.add(key);
  if (site) taken.add(site);

  add(place, { ...bothNames(name, place), category, district, website, phone });
}
for (const place of pickedPlaces) {
  const { en, ar = en, website, address, area, source, at = [+place.lng, +place.lat] } = picked.get(place.id);
  if (area && !districts.some((d) => d.slug === area.slug)) districts.push({ ...area, rings: [] });
  const district = districts.find((d) =>
    area ? d.slug === area.slug : d.rings.some((ring) => inside(at, ring)),
  );
  if (!district) throw new Error(`${en} is outside every district.`);
  const phone = place.phones?.map(cleanPhone).find(Boolean);
  add({ ...place, lng: at[0], lat: at[1], address: address ?? place.address }, { en, ar, category: 'software', district, website, phone, source });
}

const used = new Set(companies.map((c) => c.district));
const lines = (items) => items.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
writeFileSync(
  OUTPUT,
  `{
  "release": "${RELEASE}",
  "districts": [\n${lines(districts.filter((d) => used.has(d.slug)).map(({ slug, en, ar }) => ({ slug, en, ar })))}\n  ],
  "companies": [\n${lines(companies)}\n  ]
}\n`,
);
const counts = Object.groupBy(companies, (c) => c.category);
console.log(`${companies.length} companies in ${used.size} districts`);
console.log(
  Object.entries(counts)
    .map(([k, v]) => `${k} ${v.length}`)
    .join(', '),
);

function add(place, { en, ar, category, district, website, phone, source }) {
  let slug = `${latin(en)}`.slice(0, 60).replace(/-+$/, '');
  if (slug.length < 3 || slugs.has(slug)) slug = `${slug || 'company'}-${place.id.slice(0, 8)}`;
  slugs.add(slug);
  companies.push({
    id: place.id,
    slug,
    en,
    ar,
    category,
    district: district.slug,
    lat: +place.lat,
    lng: +place.lng,
    address: tidy(place.address ?? '').slice(0, 300) || null,
    website: website ?? null,
    phone: phone ?? null,
    ...(source && { source }),
  });
}
function tidy(text) {
  return text
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^([\s.,،|:_*-]+|l )/, '')
    .trim();
}
function isCompanyName(name) {
  return (
    name.length >= 3 &&
    name.length <= 90 &&
    !/[#@؟?!]|https?:|\p{Extended_Pictographic}|\d{6,}/u.test(name) &&
    !NOT_A_COMPANY.test(name)
  );
}
/** Many names hold both languages. Each language gets its own part when the split is clear. */
function bothNames(name, { en, ar }) {
  const parts = name
    .split(/\s*[|()]\s*|\s+[\-–—/]\s+|\s+l\s+(?=\p{Script=Arabic})/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
  const arabic = (s) => /\p{Script=Arabic}/u.test(s);
  const roman = (s) => /\p{Script=Latin}/u.test(s);
  const arPart = parts.find((s) => arabic(s) && !roman(s));
  const enPart = parts.find((s) => roman(s) && !arabic(s));
  const split = parts.length === 2 && arPart && enPart;
  // "Marn مرن لتقنية المعلومات": one language, then the other.
  const joined =
    !split &&
    (
      name.match(/^(?<en>[^\p{Script=Arabic}]{3,}?)[\s,،]+(?<ar>[^\p{Script=Latin}]{3,})$/u) ??
      name.match(/^(?<ar>[^\p{Script=Latin}]{3,}?)[\s,،]+(?<en>[^\p{Script=Arabic}]{3,})$/u)
    )?.groups;
  if (joined && arabic(joined.ar) && roman(joined.en))
    return { en: tidy(en ?? joined.en).slice(0, 200), ar: tidy(ar ?? joined.ar).slice(0, 200) };
  return {
    en: tidy(en ?? (split ? enPart : name)).slice(0, 200),
    ar: tidy(ar ?? (split ? arPart : name)).slice(0, 200),
  };
}
function latin(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
function cleanWebsite(value) {
  try {
    const url = new URL(/^https?:/i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return null;
    if (
      /(facebook|instagram|twitter|(^|\.)x|snapchat|tiktok|youtube|linkedin|google|goo|wa|whatsapp|linktr|bit|t|maps\.app)\.(com|gl|me|ee|ly|co|be)$/i.test(
        url.hostname,
      )
    )
      return null;
    url.search = '';
    url.hash = '';
    return url.href.length <= 200 ? url.href : null;
  } catch {
    return null;
  }
}
function cleanPhone(value) {
  const digits = value.replace(/[^\d+]/g, '');
  return /^\+966(1[1-7]\d{7}|9200\d{5}|800\d{7})$/.test(digits) ? digits : null;
}

async function loadDistricts() {
  const query = `[out:json][timeout:60];relation["boundary"="administrative"]["admin_level"="10"]
    (${BOX.south},${BOX.west},${BOX.north},${BOX.east});out geom;`;
  const hosts = ['overpass-api.de', 'overpass.private.coffee', 'overpass.kumi.systems'];
  let elements;
  for (const host of hosts) {
    const response = await fetch(`https://${host}/api/interpreter`, {
      method: 'POST',
      headers: { 'User-Agent': 'map-build-script' },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(50_000),
    }).catch(() => null);
    if (response?.ok) {
      elements = (await response.json()).elements;
      break;
    }
  }
  if (!elements) throw new Error('No Overpass server answered. Try again later.');
  const found = new Map();
  for (const { id, tags, members } of elements) {
    const ar = tidy(tags['name:ar'] ?? tags.name ?? '').replace(/^حي /, '');
    const en = tidy(tags['name:en'] ?? '').replace(
      /\s+(d[a-z]*str[a-z]*|neighborhood|dist\.?)$/i,
      '',
    );
    if (!en || !ar) continue;
    let slug = latin(en);
    if (found.has(slug)) slug += `-${id}`;
    found.set(slug, {
      slug,
      en,
      ar,
      rings: joinRings(members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry)),
    });
  }
  return [...found.values()];
}
/** A boundary comes as separate lines. Follows them end to end into closed rings. */
function joinRings(ways) {
  const left = ways.map((w) => w.geometry.map((g) => [g.lon, g.lat]));
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const rings = [];
  while (left.length) {
    const ring = left.pop();
    for (;;) {
      if (same(ring[0], ring.at(-1))) break;
      const i = left.findIndex((w) => same(w[0], ring.at(-1)) || same(w.at(-1), ring.at(-1)));
      if (i < 0) break;
      const [next] = left.splice(i, 1);
      ring.push(...(same(next[0], ring.at(-1)) ? next : next.reverse()).slice(1));
    }
    rings.push(ring);
  }
  return rings;
}
function inside([x, y], ring) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}
