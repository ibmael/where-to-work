import { neon } from '@neondatabase/serverless';
import { codes } from './codes.js';
import { handlers } from './handlers.js';
import { CLIENT } from './google.js'; // the public client ID, copied from desk/ by the same script
import { prover } from './google-proof.js';
import mailboxes, { dead } from './mailboxes.js'; // written by scripts/make-public.mjs

/** Connects on the first question, so that a missing address answers "down" rather than stopping the function. */
const connect = name => {
  let sql;
  return async (text, values) => {
    if (!process.env[name]) throw new Error(`${name} is not set.`);
    return (sql ??= neon(process.env[name].trim())).query(text, values);
  };
};
const query = connect('DATABASE_URL');
/** New addresses are asked for a code once CHECK_EMAILS holds the address of the site, which the sign-in service must know too.
    The service is in a project of its own: CODES_AUTH_URL is its address, and CODES_DATABASE_URL removes what it kept of a visitor. */
const { CHECK_EMAILS: site, CODES_AUTH_URL: base } = process.env;
export const live = handlers(query, mailboxes, prover(CLIENT), {
  dead,
  codes: site && base ? codes({ base, site, query: connect('CODES_DATABASE_URL') }) : null,
});
