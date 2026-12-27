// Turns a finished build into a site that needs no API: adds a copy of the API's data and the hosting settings.
// The API must be running, because the data comes from it.
import { mkdir, writeFile } from 'node:fs/promises';

const api = (process.env.WTW_API_URL || 'http://localhost:5080').replace(/\/+$/, '') + '/api/v1';
const site = new URL('../dist/web/browser/', import.meta.url);
const AT_ONCE = 20;

async function get(path) {
  const response = await fetch(`${api}/${path}`);
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.json();
}

const [points, categories, districts] = await Promise.all(
  ['companies/map', 'categories', 'districts'].map(get),
);
// Fictional companies are for tests only and must never reach visitors.
const slugs = points.filter((point) => !point.isDemo).map((point) => point.slug);
if (slugs.length !== points.length) throw new Error('The database holds demo companies. Remove them first.');
if (!slugs.length) throw new Error('The API has no companies.');

const companies = [];
for (let i = 0; i < slugs.length; i += AT_ONCE)
  companies.push(
    ...(await Promise.all(
      slugs.slice(i, i + AT_ONCE).map((slug) => get(`companies/${encodeURIComponent(slug)}`)),
    )),
  );

const settings = {
  apiUrl: '',
  routingUrl: (process.env.WTW_ROUTING_URL || 'https://router.project-osrm.org').replace(/\/+$/, ''),
  mapboxToken: process.env.WTW_MAPBOX_TOKEN || '',
};
if (settings.mapboxToken && !settings.mapboxToken.startsWith('pk.'))
  throw new Error('WTW_MAPBOX_TOKEN must be a public token that starts with "pk.".');

const hosting = {
  rewrites: [{ source: '/map', destination: '/index.html' }],
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
      ],
    },
    {
      source: '/(chunk|main|styles)-(.*)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
};

await mkdir(new URL('data/', site), { recursive: true });
await Promise.all([
  writeFile(new URL('data/snapshot.json', site), JSON.stringify({ companies, categories, districts })),
  writeFile(new URL('env.js', site), `window.__wtw = ${JSON.stringify(settings)};\n`),
  writeFile(new URL('vercel.json', site), JSON.stringify(hosting, null, 2)),
]);
console.log(`The site is ready in web/dist/web/browser with ${companies.length} companies.`);
