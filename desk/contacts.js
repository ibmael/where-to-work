/* Published company mailboxes, the owner's letter, and the owner's own mailbox behind the local API. Visitors get the careers pages only. */
import { OWNER } from './owner.js';

export const letter = OWNER ? (await import('./letter.js').catch(() => import('./letter.example.js'))).letter : null;
export const contacts = await fetch(OWNER ? 'contacts.json' : 'careers.json')
    .then(r => r.json())
    .catch(() => ({})),
  API = OWNER ? 'http://localhost:5080/api/v1/applications' : '';
export const pages = await fetch('linkedin.json')
  .then(r => r.json())
  .catch(() => ({}));
/** Which companies published an email. Visitors are told only that there is one; unknown means the page says nothing about it. */
export const mailed = OWNER
  ? null
  : await fetch('mailed.json')
      .then(r => r.json())
      .then(l => new Set(l))
      .catch(() => null);
export const mailOf = c => (OWNER ? mails(c).length > 0 : mailed?.has(c.slug));
export const mails = c => [
  ...(contacts[c.slug]?.hr ?? []).map(m => ({ ...m, hr: true })),
  ...(contacts[c.slug]?.general ?? []),
];
export const sender =
  OWNER &&
  (await fetch(API + '/sender')
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null));
export const sent = {
  all: JSON.parse(localStorage.getItem('wtw-sent') ?? '{}'),
  add(slug, to) {
    this.all[slug] = { to, at: new Date().toISOString() };
    localStorage.setItem('wtw-sent', JSON.stringify(this.all));
  },
};
