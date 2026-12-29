/* The companies in the language of the page. */
import { find, readCompanies } from './company-list.js';
import { LANG } from './lang.js';

export { domain, hasSite, linkedIn, LOOK } from './company-list.js';
export const { all, sectors } = readCompanies(await (await fetch('snapshot.json')).json(), LANG);
export const by = new Map(all.map(c => [c.slug, c]));
export const match = (q, s) => find(all, q, s);
