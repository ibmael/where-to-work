/* Shaping the companies and finding them by name, field or district in either language. No page here, so the phone app shares it. */

/** The colour and the icon of each field. */
export const LOOK = {
  technology: ['#2355c9', 'Cpu'],
  'real-estate': ['#0b6b4c', 'Building2'],
  construction: ['#c2570c', 'HardHat'],
  finance: ['#6d3bb3', 'Landmark'],
  business: ['#0d7490', 'Briefcase'],
  industry: ['#80680f', 'Factory'],
  consumer: ['#b3245c', 'ShoppingBag'],
};

const norm = s =>
  s
    .normalize('NFD')
    .replace(/[\p{Mn}ـ]/gu, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
/** The companies and their fields, in one language. */
export function readCompanies(data, lang) {
  const cat = new Map(data.categories.map(c => [c.slug, c]));
  const all = data.companies.map(c => {
    const own = cat.get(c.category.slug),
      sector = own?.parentSlug ?? own?.slug;
    return {
      slug: c.slug,
      name: c.name[lang] || c.name.en || c.name.ar,
      ar: c.name.ar || c.name.en,
      en: c.name.en || c.name.ar,
      about: [c.category.name[lang], c.district.name[lang]].filter(Boolean).join(lang === 'ar' ? '، ' : ', '),
      at: [c.longitude, c.latitude],
      web: c.websiteUrl,
      sector,
      look: LOOK[sector] ?? LOOK.business,
      text: norm(
        [
          c.name.ar,
          c.name.en,
          c.category.name.ar,
          c.category.name.en,
          cat.get(sector)?.name.ar,
          c.district.name.ar,
          c.district.name.en,
        ].join(' '),
      ),
    };
  });
  return { all, sectors: data.categories.filter(c => !c.parentSlug && c.companyCount) };
}
/** The companies that hold every word, inside one field when there is one. A name that starts with the words comes first. */
export const find = (all, q, sector) => {
  const w = norm(q).split(' ').filter(Boolean),
    list = all.filter(c => (!sector || c.sector === sector) && w.every(x => c.text.includes(x)));
  if (!w.length) return list;
  const later = c => [c.ar, c.en].every(n => !norm(n).startsWith(w.join(' ')));
  return list.sort((a, b) => later(a) - later(b));
};
export const hasSite = c => /^https?:/.test(c.web ?? '');
export const domain = c =>
  c.web
    .replace(/^https?:\/\/(www\.)?/i, '')
    .split(/[/?#]/)[0]
    .toLowerCase();
/** The company's own page when its site links to one, or else LinkedIn's search for its name. */
export const linkedIn = (c, page) =>
  page
    ? `https://www.linkedin.com/${page.split('/').map(encodeURIComponent).join('/')}`
    : `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(c.en)}`;
