/* What every part of the panel shares: the record of applications, the saved companies and the metro. */
import { all } from '../companies.js';
import { contacts, mails, sent } from '../contacts.js';
import { LANG } from '../lang.js';
import { tracker } from '../dashboard/tracker.js';
import { network } from '../trip-transit.js';
import { store } from './shared.js';

export async function context() {
  const saved = new Set(store('wtw-pro-saved') ?? []),
    withMail = all.filter(c => mails(c).length),
    withJobs = all.filter(c => /^https?:/.test(contacts[c.slug]?.careers ?? ''));

  const track = await tracker();
  /** The last contact with a company: from the tracker, or from this browser when it is not linked. */
  const past = c => {
    const t = track.was(c.slug);
    return t ? { to: t.email, at: t.sentOn, status: t.status } : track.linked ? undefined : sent.all[c.slug];
  };

  const transit = network(await (await fetch('transit.json')).json(), LANG);

  const picked = new Set();
  return { saved, withMail, withJobs, track, past, transit, picked };
}
