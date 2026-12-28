/* Finds the company on the map that a tracker row is about: by its mailbox, then its domain, then its name. */
const FREE = new Set([
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'yahoo.com',
  'live.com',
  'icloud.com',
  'linkedin.com',
]);
export const host = e => (e ?? '').split('@')[1]?.toLowerCase() ?? '',
  free = h => FREE.has(h);
const words = t =>
  (t ?? '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(w => w && !/^(co|company|ltd|llc|group|the|saudi|arabia|ksa|est|limited|شركة|مجموعة|مؤسسة)$/.test(w))
    .join(' ');

/** Each company is { slug, ar, en, emails, domain }. */
export const placer = companies => {
  const byMail = new Map(),
    byName = new Map();
  for (const c of companies) {
    for (const email of c.emails) {
      byMail.set(email.toLowerCase(), c.slug);
      if (!free(host(email))) byMail.set(host(email), c.slug);
    }
    if (c.domain) byMail.set(c.domain.replace(/^www\./, '').toLowerCase(), c.slug);
    for (const n of [c.ar, c.en]) if (words(n).length > 2) byName.set(words(n), c.slug);
  }
  return r =>
    byMail.get((r.email ?? '').toLowerCase()) ??
    (free(host(r.email)) ? undefined : byMail.get(host(r.email))) ??
    byName.get(words(r.company));
};
