/* Arabic is written where it is used; English is looked up in english.js by the same sentence. {0}, {1} are the values inside it. */
import { EN } from './english.js';

export const LANG = localStorage.getItem('wtw-pro-lang') === 'en' ? 'en' : 'ar';
export const RTL = LANG === 'ar';
export const has = key => key in EN;
export const T = (key, ...values) => {
  const line = RTL ? key : (EN[key] ?? key);
  return values.length ? line.replace(/\{(\d)\}/g, (_, n) => values[n]) : line;
};
/** Remembers the choice, then loads the page again: the map, the names and the direction all change with it. */
export const swap = () => {
  localStorage.setItem('wtw-pro-lang', RTL ? 'en' : 'ar');
  location.reload();
};
Object.assign(document.documentElement, { lang: LANG, dir: RTL ? 'rtl' : 'ltr' });
document.title = RTL ? 'WhereToWork: شركات الرياض' : 'WhereToWork: companies in Riyadh';
