// Creates an account on the public site, or gives an existing one a new password. You type the password here; it is not shown or kept.
// node --env-file=.env scripts/create-account.mjs you@example.com
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { neon } from '../accounts/node_modules/@neondatabase/serverless/index.mjs';
import { hashPassword } from '../accounts/passwords.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email ?? '')) throw new Error('Give the email that is on the CV.');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');
const screen = createInterface({
  input: process.stdin,
  output: new Writable({ write: (_, __, next) => next() }),
  terminal: true,
});
const ask = async line => {
  process.stdout.write(line);
  const answer = await screen.question('');
  process.stdout.write('\n');
  return answer;
};
const password = await ask(`New password for ${email} (6 characters or more): `),
  again = await ask('The same password again: ');
screen.close();
if (password.length < 6 || password !== again)
  throw new Error('The two passwords must match and have 6 characters or more. Nothing was changed.');
const sql = neon(process.env.DATABASE_URL);
await sql.query(
  `with u as (insert into users (email, password) values ($1, $2) on conflict (email) do update set password = excluded.password returning id)
  delete from sessions where user_id in (select id from u)`,
  [email, await hashPassword(password)],
);
console.log(`The account ${email} is ready.`);
