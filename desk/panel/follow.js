/* Going with the visitor until the door: which part of the trip they are on, the next turn, the voice and the camera. */
import { esc } from '../dom.js';
import { LANG, T } from '../lang.js';
import { sound } from '../sound.js';
import { describeStep, stepIcon } from '../trip-directions.js';
import { distanceBetween } from '../trip-line.js';
import { legAt, lineOf, progress, tiny } from '../trip-progress.js';
import { ahead, sideOf, streetAt } from '../trip-roads.js';
import { voice } from '../voice.js';
import { ACCENT, ms } from './shared.js';
import { called, far, spoken, stopsWord } from './trip-words.js';

const ICON = {
  left: 'CornerUpLeft',
  right: 'CornerUpRight',
  back: 'Undo2',
  straight: 'ArrowUp',
  round: 'RotateCw',
  flag: 'Flag',
};
/** A ride with no news from the satellites for this long is under the ground. */
const LOST = 20_000;

export function follow(app) {
  const { drawWay, face, fx, map, pave, planTrip, remaining, setPlace, state, transit } = app;

  const trip = () => (state.rideBy === 'car' ? state.trip : state.hop),
    moving = () => !!trip()?.moving,
    legs = () => state.hop.options[state.hop.on].legs,
    lost = () => !!state.signal && (state.signal.gone || Date.now() - state.signal.at > LOST);

  const arriving = line => {
    const side = sideOf(line);
    return side === 'left' ? T('الشركة على شمالك') : side === 'right' ? T('الشركة على يمينك') : T('الوصول إلى الشركة');
  };
  /** The next turn on a street route, in the words the banner and the voice share. */
  const turning = (line, steps, along, last = arriving(line)) => {
    const [next, then] = ahead(steps, along),
      words = s => (s.type === 'arrive' ? last : describeStep(s, LANG));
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
  /** What to do now, for the banner. */
  const guide = () => {
    if (state.rideBy === 'car') {
      if (!state.trip?.line) return null;
      const k = remaining();
      return { ...turning(state.trip.line, state.trip.steps, k.along), left: k.metresLeft, minutes: k.seconds / 60 };
    }
    const p = progress(legs(), state.hop.leg, state.me.at),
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

  /** Each direction is said once from afar and once at the turn. */
  let told = new Set();
  const tell = (key, words, buzz) => {
    if (told.has(key)) return;
    told.add(key);
    voice.say(words);
    if (buzz) navigator.vibrate?.(200);
  };
  const speak = g => {
    if (!g) return;
    const here = `${state.rideBy}${state.hop?.leg}`,
      car = state.rideBy === 'car';
    if (g.ride) {
      if (g.key === 'board' || g.key === 'off' || g.stops === 2)
        tell(`${here}${g.key}`, `${g.big}. ${g.words}`, g.key === 'off');
      return;
    }
    if (g.metres === undefined) return tell(`${here}${g.key}`, g.words);
    if (g.metres <= (car ? 90 : 22)) tell(`${here}${g.key}now`, g.words, true);
    else if (!told.has(`${here}${g.key}now`) && (!car || g.metres < 700))
      tell(`${here}${g.key}`, T('بعد {0}، {1}', spoken(g.metres), g.words));
  };

  const draw = () => app.goPane();
  const camera = (bearing = 0) => {
    const x = trip();
    face(state.me.facing ?? bearing);
    if (x.held !== state.hand) return;
    const ride = state.rideBy === 'transit' && legs()[state.hop.leg].ride;
    map.easeTo({
      center: state.me.at,
      zoom: ride ? 15 : state.rideBy === 'car' ? 17 : 18,
      pitch: ride ? 30 : 58,
      bearing: ride ? 0 : bearing,
      duration: ms(900),
    });
  };
  /** The camera goes back to the visitor after they moved the map to look around. */
  const centre = () => {
    trip().held = state.hand;
    onMove();
  };

  const halt = () => {
    if (state.watch) navigator.geolocation.clearWatch(state.watch);
    clearInterval(state.beat);
    state.watch = state.beat = 0;
    state.signal = null;
    state.lock?.release().catch(() => {});
    state.lock = null;
    voice.stop();
    if (moving()) face();
    if (state.trip) state.trip.moving = false;
    if (state.hop) state.hop.moving = false;
  };

  const arrive = () => {
    halt();
    state.trip = { ...state.trip, arrived: true };
    sound.play('zaffa');
    navigator.vibrate?.([200, 100, 200]);
    voice.say(T('وصلت'));
    draw();
    // the last picture is the company itself, with the visitor beside it
    const c = state.company;
    map.easeTo({ center: c.at, zoom: 18, duration: ms(800) });
    setTimeout(() => {
      if (state.company !== c) return;
      const p = map.project(c.at);
      fx.burst(p.x, p.y, [ACCENT, '#fff', '#2f7bff'], 60);
    }, ms(850));
  };

  /** The street route for a walk, from where the visitor stands. Asked again when they leave it. */
  const repave = async x => {
    const hop = state.hop;
    state.planned = Date.now();
    if ((await pave(legs()[x], state.me.at)) && state.hop === hop && hop.leg === x) {
      for (const k of [...told]) if (k.startsWith(`transit${x}`)) told.delete(k);
      drawWay();
      if (hop.moving) onMove();
    }
  };
  /** Starts a part of the trip. `byHand` is for the button, which works without a signal. */
  const goLeg = (x, byHand) => {
    const all = legs(),
      way = x < state.hop.leg ? -1 : 1;
    while (x > 0 && x < all.length - 1 && tiny(all[x])) x += way;
    const was = all[state.hop.leg];
    state.hop.leg = Math.max(0, Math.min(all.length - 1, x));
    state.hop.memo = {};
    for (const k of [...told]) if (k.startsWith(`transit${state.hop.leg}`)) told.delete(k);
    const l = all[state.hop.leg];
    if (!byHand && was.ride) voice.say(T('انزل في {0}', was.to));
    if (!l.ride && !lost() && distanceBetween(state.me.at, l.path[0]) > 30) repave(state.hop.leg);
  };

  const replan = async () => {
    state.planned = Date.now();
    const options = transit(state.me.at, state.company.at);
    if (!options.length) {
      halt();
      state.hop.options = [];
      drawWay();
      return draw();
    }
    const hop = (state.hop = { ...state.hop, options, on: 0, leg: 0, memo: {} });
    told = new Set();
    drawWay();
    for (const l of options[0].legs) await pave(l);
    if (state.hop === hop) {
      drawWay();
      draw();
    }
  };

  const onMove = () => {
    if (!state.company || !state.me || !moving()) return;
    const { at, accuracy } = state.me,
      settled = Date.now() - state.planned > 8000,
      sure = accuracy <= 100,
      close = distanceBetween(at, state.company.at) < Math.max(25, Math.min(45, accuracy));
    if (state.rideBy === 'car') {
      const k = remaining();
      if (close || (k.metresLeft < 22 && k.offset < 70)) return arrive();
      if (k.offset > Math.max(70, accuracy * 1.5) && settled) planTrip();
      camera(k.bearing);
      const share = Math.min(0.9999, Math.max(0.0001, k.along / state.trip.line.length));
      for (const [id, col] of [
        ['way0', '#10140a'],
        ['way', ACCENT],
      ])
        map.setPaintProperty(id, 'line-gradient', ['step', ['line-progress'], 'rgba(255,255,255,.35)', share, col]);
    } else {
      if (close && sure) return arrive();
      const next = legAt(legs(), state.hop.leg, at, accuracy, (state.hop.memo ??= {}));
      if (next !== state.hop.leg) goLeg(next);
      const p = progress(legs(), state.hop.leg, at);
      if (sure && settled) {
        if (p.leg.ride ? p.offset > 500 : distanceBetween(at, p.leg.path.at(-1)) > 3000) replan();
        else if (!p.leg.ride && p.leg.road && p.offset > Math.max(35, accuracy * 1.3)) repave(state.hop.leg);
      }
      camera(p.leg.ride ? 0 : p.bearing);
    }
    speak(guide());
    draw();
  };

  const wake = () => {
    if (!moving() || document.hidden || state.lock) return;
    navigator.wakeLock
      ?.request('screen')
      .then(lock => {
        if (!moving()) return void lock.release().catch(() => {});
        state.lock = lock;
        lock.onrelease = () => state.lock === lock && (state.lock = null);
      })
      .catch(() => {});
  };
  // the browser lets the screen sleep again whenever the page is left
  document.addEventListener('visibilitychange', wake);

  const start = () => {
    halt();
    const x = trip();
    x.moving = true;
    x.held = state.hand;
    told = new Set();
    if (state.hop) {
      state.hop.leg = 0;
      state.hop.memo = {};
    }
    state.signal = { at: Date.now(), gone: false };
    wake();
    draw();
    onMove();
    state.watch = navigator.geolocation.watchPosition(
      ({ coords: g }) => {
        state.signal = { at: Date.now(), gone: false };
        const facing = g.speed > 0.7 && Number.isFinite(g.heading) ? g.heading : null;
        setPlace({ at: [g.longitude, g.latitude], accuracy: g.accuracy, live: true, facing }, true);
        onMove();
      },
      e => {
        if (!state.signal) return;
        if (e.code === 1) {
          halt();
          state.locating = T('المتصفح رافض يدينا مكانك. اسمح له من إعدادات الموقع، أو اختار نقطة على الخريطة');
        } else state.signal.gone = true;
        draw();
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
    );
    // the signal can go quiet without any error, so the panel looks at the clock too
    state.beat = setInterval(() => moving() && draw(), 5000);
  };

  /** What to say when the satellites are silent. */
  const quiet = () => {
    if (!lost()) return '';
    const l = state.rideBy === 'transit' && legs()[state.hop.leg];
    return l && l.ride
      ? T('مفيش إشارة GPS دلوقتي. عدّ {0}، وانزل في {1}، ودوس «نزلت».', stopsWord(l.count), l.to)
      : state.signal.gone
        ? T('إشارة الـGPS ضعيفة. كمّل على نفس الطريق، وهنلحقك أول ما ترجع.')
        : '';
  };
  /** The button that moves the trip on by hand, for under the ground. */
  const onward = () => {
    if (state.rideBy === 'car') return '';
    const l = legs()[state.hop.leg];
    return l.end ? '' : l.ride ? T('نزلت في {0}', esc(l.to)) : T('وصلت {0}', esc(T('محطة ') + l.to));
  };
  const step = by => {
    goLeg(state.hop.leg + by, true);
    onStep();
  };
  const onStep = () => {
    speak(guide());
    draw();
  };
  return { follow: { start, halt, centre, guide, quiet, onward, step, away: () => trip().held !== state.hand } };
}
