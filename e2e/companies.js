/* The companies that the browser tests use. */
import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL(`../desk/${name}`, import.meta.url), 'utf8'));
export const { companies } = read('snapshot.json');
export const careers = read('careers.json');

/** One company that publishes an email in these tests, and one that does not. */
export const WITH = companies[0],
  WITHOUT = companies[1],
  /** Another one with the same address as the first, and one whose address returns letters. */
  SHARES = companies[2],
  RETURNS = companies[3],
  HR = 'jobs@company.test';
