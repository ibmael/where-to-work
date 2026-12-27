// Turns environment variables into public/env.js, which the app reads at startup.
import { writeFileSync } from 'node:fs';

const apiUrl = (process.env.WTW_API_URL || 'http://localhost:5080').replace(/\/+$/, '');
const routingUrl = (process.env.WTW_ROUTING_URL || 'https://router.project-osrm.org').replace(/\/+$/, '');
const mapboxToken = process.env.WTW_MAPBOX_TOKEN || '';

// This file is sent to every visitor, so a secret token must never get into it.
if (mapboxToken && !mapboxToken.startsWith('pk.')) {
  console.error('WTW_MAPBOX_TOKEN must be a public token that starts with "pk.".');
  process.exit(1);
}

const file = new URL('../public/env.js', import.meta.url);
writeFileSync(file, `window.__wtw = ${JSON.stringify({ apiUrl, routingUrl, mapboxToken })};\n`);
