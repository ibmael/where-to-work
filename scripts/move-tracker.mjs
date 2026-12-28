// Copies your own tracker into your account on the public site. Start your desk first, then:
// node --env-file=.env scripts/move-tracker.mjs you@example.com
import { readFile } from 'node:fs/promises';
import { neon } from '../accounts/node_modules/@neondatabase/serverless/index.mjs';
import { move } from '../accounts/move.js';
import { placer } from '../desk/place.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !process.env.DATABASE_URL) throw new Error('Give the email of the account, and set DATABASE_URL.');
const read = async (name, fallback) =>
  JSON.parse(await readFile(new URL(`../desk/${name}`, import.meta.url), 'utf8').catch(() => fallback));
const { companies } = await read('snapshot.json'),
  contacts = await read('contacts.json', '{}');
const place = placer(
  companies.map(c => ({
    slug: c.slug,
    ar: c.name.ar,
    en: c.name.en,
    emails: [...(contacts[c.slug]?.hr ?? []), ...(contacts[c.slug]?.general ?? [])].map(e => e.email),
    domain: /^https?:/.test(c.websiteUrl ?? '') ? new URL(c.websiteUrl).hostname : '',
  })),
);
// The local API answers your own desk only, so this asks as your desk.
const answer = await fetch('http://localhost:5080/api/v1/job-search', { headers: { Origin: 'http://localhost:4330' } });
if (answer.status !== 200) throw new Error('Your desk is not running, or no tracker is linked.');
const sql = neon(process.env.DATABASE_URL),
  result = await move((text, values) => sql.query(text, values), email, (await answer.json()).applications, place);
console.log(
  `Moved ${result.moved}, of which ${result.onMap} are on the map. Left ${result.left} that were never sent.`,
);
