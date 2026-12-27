// Copies the page into site/ without anything personal: no letter, no mailboxes, no sound clips.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';

const from = new URL('../desk/', import.meta.url), to = new URL('../site/', import.meta.url);
const PRIVATE = new Set(['letter.js', 'letter.example.js', 'contacts.json', 'sounds', 'serve.py']);

const careers = JSON.parse(await readFile(new URL('careers.json', from), 'utf8'));
if (JSON.stringify(careers).includes('mailto:')) throw new Error('careers.json holds an email address.');

await rm(to, { recursive: true, force: true });
await mkdir(to);
for (const name of await readdir(from)) if (!PRIVATE.has(name)) await cp(new URL(name, from), new URL(name, to), { recursive: true });

const headers = [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'DENY'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'geolocation=(self), camera=(), microphone=()'],
].map(([key, value]) => ({ key, value }));
const redirects = [{ source: '/map', destination: '/', permanent: false }];
await writeFile(new URL('vercel.json', to), JSON.stringify({ redirects, headers: [{ source: '/(.*)', headers }] }, null, 2));
console.log('The public site is ready in site/.');
