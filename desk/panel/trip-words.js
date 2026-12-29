/* The words of a trip, in the language of the page. */
import { LANG, T } from '../lang.js';
import { guideIn } from '../trip-guide.js';

export const words = guideIn(T, LANG);
export const { mins, far, stopsWord, called, clock } = words;
