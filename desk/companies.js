/* The companies, and finding them by name, field or district in either language. */
import { LANG } from './lang.js';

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

const data = await (await fetch('snapshot.json')).json();
const cat = new Map(data.categories.map(c => [c.slug, c]));
const norm = s =>
  s
    .normalize('NFD')
    .replace(/[\p{Mn}ـ]/gu, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
export const all = data.companies.map(c => {
  const own = cat.get(c.category.slug),
    sector = own?.parentSlug ?? own?.slug;
  return {
    slug: c.slug,
    name: c.name[LANG] || c.name.en || c.name.ar,
    ar: c.name.ar || c.name.en,
    en: c.name.en || c.name.ar,
    about: [c.category.name[LANG], c.district.name[LANG]].filter(Boolean).join(LANG === 'ar' ? '، ' : ', '),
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
export const by = new Map(all.map(c => [c.slug, c]));
export const sectors = data.categories.filter(c => !c.parentSlug && c.companyCount);
export const match = (q, s) => {
  const w = norm(q).split(' ').filter(Boolean);
  return all.filter(c => (!s || c.sector === s) && w.every(x => c.text.includes(x)));
};
export const hasSite = c => /^https?:/.test(c.web ?? '');
export const domain = c => new URL(c.web).hostname.replace(/^www\./, '');
