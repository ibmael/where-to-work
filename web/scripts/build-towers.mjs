// Rebuilds public/towers.json. Run by hand: node scripts/build-towers.mjs
//
// Footprints, heights and names come from OpenStreetMap (© OpenStreetMap contributors, ODbL). OSM stores
// most towers as straight blocks. Three known shapes are added here:
//   Al Majdoul Tower    turns 2.5° per floor, 135° in total
//   Al Faisaliah Tower  narrows to a point (the curve and the globe's height are approximate)
//   Kingdom Centre      arched opening under a sky bridge (the curve is approximate)
//
// Output, in metres around `origin` (x east, y north):
//   solids: { style, seed, z: [heights], rings: [flat x,y lists] }
//   One ring is a straight block from z[0] to z[1]. More rings are one floor plan per height.
import { writeFileSync } from 'node:fs';

const ORIGIN = [46.68, 24.72];
const M_PER_LAT = 111_320;
const M_PER_LNG = M_PER_LAT * Math.cos((ORIGIN[1] * Math.PI) / 180);
const BOX = '(24.55,46.50,24.95,46.90)';
const LEVEL_M = 3.6;
/** Lower buildings stay flat, so the aerial photo shows their real roof. */
const LOWEST_M = 28;
const GLASS_FROM_M = 55;

const FAISALIAH = 1445986915;
const MAJDOUL = 1305968730;
const KINGDOM = [264745922, 264745924, 264745925];
const NAMED = [
  FAISALIAH,
  MAJDOUL,
  KINGDOM[0],
  1318596527,
  636647624,
  1355137725,
  1355137723,
  327896580,
  1318599960,
  1380326961,
  1380326960,
];

const query = `[out:json][timeout:60];(
  way["building"]["height"]${BOX};
  way["building"]["building:levels"~"^([4-9]|[1-9][0-9]+)$"]${BOX};
  way["building:part"]${BOX};
  relation["building"]["height"]${BOX};
);out geom;`;
const elements = await download();

async function download() {
  for (const host of ['overpass-api.de', 'overpass.private.coffee', 'overpass.kumi.systems']) {
    try {
      const response = await fetch(`https://${host}/api/interpreter`, {
        method: 'POST',
        headers: { 'User-Agent': 'map-build-script' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(50_000),
      });
      if (response.ok) return (await response.json()).elements;
      console.warn(`${host} answered ${response.status}`);
    } catch (error) {
      console.warn(`${host}: ${error.message}`);
    }
  }
  throw new Error('No Overpass server answered. Try again later.');
}

const toMetres = ({ lon, lat }) => [(lon - ORIGIN[0]) * M_PER_LNG, (lat - ORIGIN[1]) * M_PER_LAT];
const area = (ring) =>
  ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + (x * ny - nx * y) / 2;
  }, 0);
const middle = (ring) => {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};
const inside = ([x, y], ring) =>
  ring.reduce((odd, [ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
  }, false);
/** Without the repeated last point, and always counter-clockwise. */
const clean = (geometry) => {
  const ring = geometry.map(toMetres);
  if (Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 0.05) ring.pop();
  return area(ring) < 0 ? ring.reverse() : ring;
};
const metres = (value) => Number.parseFloat(value) || 0;

const buildings = elements
  .map((e) => {
    const geometry = e.geometry ?? e.members?.find((m) => m.role === 'outer' && m.geometry)?.geometry;
    if (!geometry || geometry.length < 4) return null;
    const { tags } = e;
    return {
      id: e.id,
      tags,
      isPart: 'building:part' in tags && !('building' in tags),
      ring: clean(geometry),
      top: metres(tags.height) || metres(tags['building:levels']) * LEVEL_M,
      base: metres(tags.min_height) || metres(tags['building:min_level']) * LEVEL_M,
    };
  })
  .filter((b) => b && b.ring.length > 2);
const byId = new Map(buildings.map((b) => [b.id, b]));
const parts = buildings.filter((b) => b.isPart);
/** An outline drawn again in detail as parts would hide them. */
const hasParts = (b) =>
  !b.isPart &&
  parts.filter((p) => p.top > 0 && inside(middle(p.ring), b.ring)).reduce((sum, p) => sum + area(p.ring), 0) >
    area(b.ring) * 0.4;

const solids = [];
const flat = (ring) => ring.flat().map((v) => +v.toFixed(1));
const add = (style, seed, z, rings) =>
  solids.push({ style, seed, z: z.map((v) => +v.toFixed(1)), rings: rings.map(flat) });

const reshaped = new Set([FAISALIAH, MAJDOUL, ...KINGDOM]);
const kingdomRing = byId.get(KINGDOM[0]).ring;
for (const b of buildings) {
  if (reshaped.has(b.id) || b.top < LOWEST_M || b.top - b.base < 1 || hasParts(b)) continue;
  if (inside(middle(b.ring), kingdomRing)) continue;
  add(b.top >= GLASS_FROM_M ? 'glass' : 'stone', b.id % 997, [b.base, b.top], [b.ring]);
}

const around = (ring, change) => {
  const [cx, cy] = middle(ring);
  return ring.map(([x, y]) => {
    const [dx, dy] = change(x - cx, y - cy);
    return [cx + dx, cy + dy];
  });
};
{
  const { ring, top } = byId.get(MAJDOUL);
  const floors = 54;
  const steps = Array.from({ length: floors + 1 }, (_, i) => i);
  add(
    'blue',
    1,
    steps.map((i) => (i * top) / floors),
    steps.map((i) => {
      const a = (i * 2.5 * Math.PI) / 180;
      return around(ring, (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
    }),
  );
}
{
  const { ring, top } = byId.get(FAISALIAH);
  const steps = Array.from({ length: 41 }, (_, i) => i / 40);
  add(
    'silver',
    2,
    steps.map((t) => t * top),
    steps.map((t) => around(ring, (x, y) => [x * (1 - 0.97 * t ** 1.5), y * (1 - 0.97 * t ** 1.5)])),
  );
  const [cx, cy] = middle(ring);
  const turns = Array.from({ length: 17 }, (_, i) => -Math.PI / 2 + (i * Math.PI) / 16);
  add(
    'gold',
    3,
    turns.map((a) => 200 + 12 * Math.sin(a)),
    turns.map((a) => {
      const r = Math.max(0.1, 12 * Math.cos(a));
      return Array.from({ length: 32 }, (_, k) => [
        cx + r * Math.cos((k * Math.PI) / 16),
        cy + r * Math.sin((k * Math.PI) / 16),
      ]);
    }),
  );
}
{
  const arch = byId.get(KINGDOM[0]).top;
  const { top } = byId.get(KINGDOM[1]);
  const [cx, cy] = middle(kingdomRing);
  const local = kingdomRing.map(([x, y]) => [x - cx, y - cy]);
  const longest = local
    .flatMap((a) => local.map((b) => [b[0] - a[0], b[1] - a[1]]))
    .reduce((best, d) => (Math.hypot(...d) > Math.hypot(...best) ? d : best));
  const axis = longest.map((v) => v / Math.hypot(...longest));
  const along = ([x, y]) => x * axis[0] + y * axis[1];
  const across = ([x, y]) => y * axis[0] - x * axis[1];
  const slice = (style, ring, from, to) => {
    if (ring.length > 2) add(style, 4, [from, to], [ring.map(([x, y]) => [x + cx, y + cy])]);
  };
  slice('blue', local, 0, arch);
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const open = 28 * Math.sqrt((i + 0.5) / steps);
    const [from, to] = [arch + ((top - arch) * i) / steps, arch + ((top - arch) * (i + 1)) / steps];
    for (const side of [1, -1])
      slice(
        'blue',
        clip(local, (p) => side * along(p) - open),
        from,
        to,
      );
  }
  const strip = clip(local, (p) => 5 - across(p));
  slice(
    'silver',
    clip(strip, (p) => 5 + across(p)),
    top - 7,
    top - 2,
  );
}

/** Keeps the part of a polygon where value(point) >= 0. */
function clip(points, value) {
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const [va, vb] = [value(a), value(b)];
    const kept = va >= 0 ? [a] : [];
    if (va >= 0 !== vb >= 0) {
      const t = va / (va - vb);
      kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return kept;
  });
}

const names = NAMED.map((id) => {
  const { tags, ring } = byId.get(id);
  const [x, y] = middle(ring);
  return {
    en: tags['name:en'] ?? tags.name,
    ar: tags['name:ar'] ?? tags.name,
    at: [+(ORIGIN[0] + x / M_PER_LNG).toFixed(6), +(ORIGIN[1] + y / M_PER_LAT).toFixed(6)],
  };
});
writeFileSync(
  new URL('../public/towers.json', import.meta.url),
  JSON.stringify({ origin: ORIGIN, names, solids }),
);
console.log(`${solids.length} solids, ${solids.filter((s) => s.style === 'glass').length} glass towers`);
