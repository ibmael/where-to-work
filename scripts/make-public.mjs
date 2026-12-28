// Puts the page in site/public/ without anything personal (no letter, no mailboxes, no sound clips), and the accounts API beside it.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';

const from = new URL('../desk/', import.meta.url), site = new URL('../site/', import.meta.url), to = new URL('public/', site), accounts = new URL('../accounts/', import.meta.url);
const PRIVATE = new Set(['letter.js', 'letter.example.js', 'contacts.json', 'sounds', 'serve.py']);

const careers = JSON.parse(await readFile(new URL('careers.json', from), 'utf8'));
if (JSON.stringify(careers).includes('mailto:')) throw new Error('careers.json holds an email address.');

await rm(site, { recursive: true, force: true });
await mkdir(to, { recursive: true });
for (const name of await readdir(from)) if (!PRIVATE.has(name)) await cp(new URL(name, from), new URL(name, to), { recursive: true });
for (const name of ['handlers.js', 'neon.js', 'passwords.js', 'google-proof.js']) await cp(new URL(name, accounts), new URL(`lib/${name}`, site));
await cp(new URL('google.js', from), new URL('lib/google.js', site));
// The addresses stay on the server: HR's own when the company published one, or else its general one.
const contacts = JSON.parse(await readFile(new URL('contacts.json', from), 'utf8').catch(() => '{}'));
const mailboxes = Object.fromEntries(Object.entries(contacts).map(([slug, c]) => [slug, (c.hr?.[0] ?? c.general?.[0])?.email]).filter(([, email]) => email));
await writeFile(new URL('lib/mailboxes.js', site), `export default ${JSON.stringify(mailboxes)};\n`);
await writeFile(new URL('mailed.json', to), JSON.stringify(Object.keys(mailboxes)));
await cp(new URL('api/', accounts), new URL('api/', site), { recursive: true });
const { type, dependencies } = JSON.parse(await readFile(new URL('package.json', accounts), 'utf8'));
await writeFile(new URL('package.json', site), JSON.stringify({ name: 'where-to-work-site', private: true, type, dependencies }, null, 2));

const headers = [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'DENY'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'geolocation=(self), camera=(), microphone=()'],
].map(([key, value]) => ({ key, value }));
const redirects = [{ source: '/map', destination: '/', permanent: false }];
// The accounts run in Frankfurt, beside their database.
await writeFile(new URL('vercel.json', site), JSON.stringify({ regions: ['fra1'], redirects, headers: [{ source: '/(.*)', headers }] }, null, 2));
console.log(`The public site is ready in site/, with ${Object.keys(mailboxes).length} company addresses kept on the server.`);
