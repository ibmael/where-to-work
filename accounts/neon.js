import { neon } from '@neondatabase/serverless';
import { handlers } from './handlers.js';
import { CLIENT } from './google.js'; // the public client ID, copied from desk/ by the same script
import { prover } from './google-proof.js';
import mailboxes from './mailboxes.js'; // written by scripts/make-public.mjs

let sql;
/** Connects on the first question, so that a missing address answers "down" rather than stopping the function. */
const query = (text, values) => {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');
  return (sql ??= neon(process.env.DATABASE_URL)).query(text, values);
};
export const live = handlers(query, mailboxes, prover(CLIENT));
