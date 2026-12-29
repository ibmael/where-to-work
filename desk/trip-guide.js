/* What to tell someone on the way: the next turn, the train to take, and the words of distances and stops.
   No page here, so the site and the phone app say the same thing. */
import { describeStep, formatDistance, formatDuration, stepIcon } from './trip-directions.js';
import { leftOf, lineOf, progress } from './trip-progress.js';
import { ahead, sideOf, streetAt } from './trip-roads.js';

export const ICON = {
  left: 'CornerUpLeft',
  right: 'CornerUpRight',
  back: 'Undo2',
  straight: 'ArrowUp',
  round: 'RotateCw',
  flag: 'Flag',
};

/** `T` turns an Arabic sentence into the language `lang`. */
export function guideIn(T, lang) {
  const mins = t => formatDuration(t * 60, lang),
    far = d => formatDistance(d, lang);
  /** A distance as it is said, not as it is written. */
  const spoken = d =>
    d < 1000 ? T('{0} متر', Math.max(10, Math.round(d / 10) * 10)) : T('{0} كيلو', (d / 1000).toFixed(1));
  const stopsWord = n =>
    n === 1 ? T('محطة واحدة') : n === 2 ? T('محطتين') : n < 11 ? T('{0} محطات', n) : T('{0} محطة', n);
  const called = l => (l.ride.k === 'm' ? T('المترو {0} (خط {1})', T(l.ride.name), l.ride.n) : T('باص {0}', l.ride.n));
  /** The clock when so many minutes have passed. */
  const clock = minutes =>
    new Date(Date.now() + minutes * 60000).toLocaleTimeString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

  const arriving = line => {
    const side = sideOf(line);
    return side === 'left' ? T('الشركة على شمالك') : side === 'right' ? T('الشركة على يمينك') : T('الوصول إلى الشركة');
  };
  /** The next turn on a street route, in the words the banner and the voice share. */
  const turning = (line, steps, along, last = arriving(line)) => {
    const [next, then] = ahead(steps, along),
      words = s => (s.type === 'arrive' ? last : describeStep(s, lang));
    return (
      next && {
        icon: ICON[stepIcon(next)],
        metres: next.metres,
        big: far(next.metres),
        words: words(next),
        then: then && then.metres - next.metres < 60 ? words(then) : '',
        street: streetAt(steps, along),
        key: Math.round(next.at),
      }
    );
  };
  /** What to do now in a car. */
  const byCar = (trip, at) => {
    const k = leftOf(trip, at);
    return { ...turning(trip.line, trip.steps, k.along), left: k.metresLeft, minutes: k.seconds / 60 };
  };
  /** What to do now on leg `x` of a trip by metro, bus and foot. */
  const byTransit = (legs, x, at) => {
    const p = progress(legs, x, at),
      l = p.leg;
    if (l.ride) {
      const icon = l.ride.k === 'm' ? 'TrainFront' : 'Bus',
        base = { icon, minutes: p.minutes, stops: p.stops, ride: true };
      if (!p.boarded)
        return {
          ...base,
          key: 'board',
          big: T('اركب {0}', called(l)),
          words: `${T('اتجاه {0}', l.toward)}، ${T('{0}، وتنزل في {1}', stopsWord(l.count), l.to)}`,
        };
      return {
        ...base,
        key: p.stops > 1 ? `stops${p.stops}` : 'off',
        big: p.stops > 1 ? T('فاضل {0}', stopsWord(p.stops)) : T('انزل المحطة الجاية'),
        words: T('{0}، وتنزل في {1}', called(l), l.to),
      };
    }
    const goal = l.end ? T('الشركة') : T('محطة ') + l.to,
      base = { left: p.left, minutes: p.minutes },
      step = l.road && turning(lineOf(l), l.road.steps, p.along, l.end ? undefined : T('وصلت {0}', goal));
    return step
      ? { ...step, ...base, goal }
      : { ...base, icon: 'Footprints', big: far(p.left), words: T('امشي لحد {0}', goal), key: 'walk' };
  };

  /** What to say aloud now: each direction once from afar and once at the turn. `told` remembers what was said. */
  const aloud = (g, here, car, told) => {
    const once = (key, words, buzz = false) => {
      if (told.has(key)) return null;
      told.add(key);
      return { words, buzz };
    };
    if (!g) return null;
    if (g.ride)
      return g.key === 'board' || g.key === 'off' || g.stops === 2
        ? once(`${here}${g.key}`, `${g.big}. ${g.words}`, g.key === 'off')
        : null;
    if (g.metres === undefined) return g.words ? once(`${here}${g.key}`, g.words) : null;
    if (g.metres <= (car ? 90 : 22)) return once(`${here}${g.key}now`, g.words, true);
    if (told.has(`${here}${g.key}now`) || (car && g.metres >= 700)) return null;
    return once(`${here}${g.key}`, T('بعد {0}، {1}', spoken(g.metres), g.words));
  };
  /** What to say when the satellites are silent. `gone` is when the device itself says so. */
  const quiet = (leg, gone) =>
    leg?.ride
      ? T('مفيش إشارة GPS دلوقتي. عدّ {0}، وانزل في {1}، ودوس «نزلت».', stopsWord(leg.count), leg.to)
      : gone
        ? T('إشارة الـGPS ضعيفة. كمّل على نفس الطريق، وهنلحقك أول ما ترجع.')
        : '';
  /** The button that moves the trip on by hand, for under the ground. */
  const onward = leg => (leg.end ? '' : leg.ride ? T('نزلت في {0}', leg.to) : T('وصلت {0}', T('محطة ') + leg.to));

  return { mins, far, spoken, stopsWord, called, clock, byCar, byTransit, aloud, quiet, onward };
}
