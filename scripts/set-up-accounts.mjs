// Creates the account tables. Safe to run again. Needs DATABASE_URL: node --env-file=.env scripts/set-up-accounts.mjs
import { readFile } from 'node:fs/promises';
import { neon } from '../accounts/node_modules/@neondatabase/serverless/index.mjs';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');
const sql = neon(process.env.DATABASE_URL),
  schema = await readFile(new URL('../accounts/schema.sql', import.meta.url), 'utf8');
for (const statement of schema
  .replace(/^--.*$/gm, '')
  .split(';')
  .map(s => s.trim())
  .filter(Boolean))
  await sql.query(statement);
console.log('The account tables are ready.');
