/* The words of a trip: distances, stops and lines. */
import { LANG, T } from '../lang.js';
import { formatDistance, formatDuration } from '../trip-directions.js';

export const mins = t => formatDuration(t * 60, LANG),
  far = d => formatDistance(d, LANG);
/** A distance as it is said, not as it is written. */
export const spoken = d =>
  d < 1000 ? T('{0} متر', Math.max(10, Math.round(d / 10) * 10)) : T('{0} كيلو', (d / 1000).toFixed(1));
export const stopsWord = n =>
  n === 1 ? T('محطة واحدة') : n === 2 ? T('محطتين') : n < 11 ? T('{0} محطات', n) : T('{0} محطة', n);
export const called = l =>
  l.ride.k === 'm' ? T('المترو {0} (خط {1})', T(l.ride.name), l.ride.n) : T('باص {0}', l.ride.n);
/** The clock when so many minutes have passed. */
export const clock = minutes =>
  new Date(Date.now() + minutes * 60000).toLocaleTimeString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
