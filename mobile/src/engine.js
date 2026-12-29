/* One trip, from choosing the way until the door. No screen and no device here, so it can be tested alone.
   It is moved only by positions that arrive, never by a clock: Android stops the clocks of an app when the screen is off. */
import { distanceBetween } from '../../desk/trip-line.js';
import { atDoor, legAt, leftOf, minutesOf, progress, tiny } from '../../desk/trip-progress.js';
import { pave, roads } from '../../desk/trip-roads.js';

/** A ride with no news from the satellites for this long is under the ground. */
const LOST = 20_000;
const FAR = 300_000;

/** `words` and `T` answer in the language of the moment. `say`, `buzz` and `arrived` reach the device, and `changed` redraws.
    `say(line, true)` is a line that the next one must wait for. */
export function createTrip({ transit, words, T, say, buzz, arrived, changed, now = Date.now }) {
  const state = fresh();
  function fresh() {
    return {
      company: null,
      me: null,
      by: 'transit',
      options: null, // null until asked, [] when no station is near
      on: 0,
      leg: 0,
      car: null,
      carError: false,
      far: false,
      moving: false,
      there: false,
      signal: 0,
    };
  }
  let told = new Set(),
    memo = {},
    planned = 0,
    turn = 0; // answers that come back for an older turn are dropped

  const legs = () => state.options?.[state.on]?.legs,
    lost = () => state.moving && now() - state.signal > LOST;

  const open = company => {
    turn++;
    Object.assign(state, fresh(), { company, me: state.me, by: state.by });
    changed();
  };
  const leave = () => {
    turn++;
    Object.assign(state, { ...fresh(), company: state.company, by: state.by });
    changed();
  };

  /** Puts the walks of the chosen trip on real streets, one request after the other. */
  const layOut = async () => {
    const mine = turn,
      option = state.options?.[state.on];
    for (const l of option?.legs ?? []) {
      if (l.road) continue;
      const done = await pave(l);
      if (mine !== turn || option !== state.options?.[state.on]) return;
      if (done) changed();
    }
  };
  const byRoad = async () => {
    const mine = turn;
    planned = now();
    try {
      const r = await roads('car', state.me.at, state.company.at);
      if (mine !== turn || state.there) return;
      Object.assign(state, { car: r, carError: false });
    } catch {
      if (mine !== turn) return;
      state.carError = !state.car;
    }
    changed();
  };
  /** Every way from a place to the company. */
  const plan = async me => {
    turn++;
    Object.assign(state, { ...fresh(), company: state.company, by: state.by, me });
    if (distanceBetween(me.at, state.company.at) > FAR) {
      state.far = true;
      state.options = [];
      return changed();
    }
    state.options = transit()(me.at, state.company.at);
    changed();
    await Promise.all([layOut(), byRoad()]);
  };

  const guide = () => {
    if (!state.me || !state.company || state.far) return null;
    if (state.by === 'car') return state.car ? words().byCar(state.car, state.me.at) : null;
    return legs() ? words().byTransit(legs(), state.leg, state.me.at) : null;
  };
  const speak = () => {
    const line = words().aloud(guide(), `${state.by}${state.leg}`, state.by === 'car', told);
    if (!line) return;
    say(line.words);
    if (line.buzz) buzz();
  };
  const forget = leg => {
    for (const k of [...told]) if (k.startsWith(`transit${leg}`)) told.delete(k);
  };

  const start = () => {
    Object.assign(state, { moving: true, there: false, leg: 0, signal: now() });
    told = new Set();
    memo = {};
    speak();
    changed();
  };
  const stop = () => {
    state.moving = false;
    changed();
  };
  const arrive = () => {
    Object.assign(state, { moving: false, there: true });
    buzz();
    arrived();
    changed();
  };

  /** A new street route for a walk, from where the visitor stands. */
  const repave = async () => {
    const mine = turn,
      x = state.leg,
      l = legs()[x];
    planned = now();
    if (!(await pave(l, state.me.at)) || mine !== turn || legs()?.[x] !== l || state.leg !== x) return;
    forget(x);
    if (state.moving) speak();
    changed();
  };
  /** Starts a part of the trip. `byHand` is for the button, which works without a signal. */
  const goLeg = async (x, byHand) => {
    const all = legs(),
      was = all[state.leg],
      way = x < state.leg ? -1 : 1;
    while (x > 0 && x < all.length - 1 && tiny(all[x])) x += way;
    state.leg = Math.max(0, Math.min(all.length - 1, x));
    memo = {};
    forget(state.leg);
    const l = all[state.leg];
    if (!byHand && was.ride) say(T('انزل في {0}', was.to), true);
    if (!l.ride && !lost() && distanceBetween(state.me.at, l.path[0]) > 30) await repave();
  };
  const step = async by => {
    if (!legs()) return;
    const going = goLeg(state.leg + by, true);
    speak();
    changed();
    await going;
  };
  /** Far from the plan: a new one from here. */
  const replan = async () => {
    planned = now();
    turn++;
    Object.assign(state, { options: transit()(state.me.at, state.company.at), on: 0, leg: 0 });
    told = new Set();
    memo = {};
    if (!state.options.length) {
      state.moving = false;
      say(T('مفيش محطة مترو أو باص قريبة كفاية من المكانين'));
    }
    changed();
    await layOut();
  };

  /** A new position. The promise ends when everything it led to is finished. */
  const move = async me => {
    state.me = me;
    state.signal = now();
    if (!state.moving || !state.company) return changed();
    const { at, accuracy } = me,
      settled = now() - planned > 8000,
      sure = accuracy <= 100,
      close = distanceBetween(at, state.company.at) < Math.max(25, Math.min(45, accuracy));
    let more;
    if (state.by === 'car') {
      if (!state.car) return changed();
      const k = leftOf(state.car, at);
      if (close || (k.metresLeft < 22 && k.offset < 70)) return arrive();
      if (k.offset > Math.max(70, accuracy * 1.5) && settled) {
        told = new Set();
        more = byRoad();
      }
    } else {
      if (!legs()) return changed();
      if (atDoor(legs()[state.leg], at, accuracy, state.company.at, memo, now())) return arrive();
      const next = legAt(legs(), state.leg, at, accuracy, memo);
      if (next !== state.leg) more = goLeg(next);
      const p = progress(legs(), state.leg, at);
      if (!more && sure && settled) {
        if (p.leg.ride ? p.offset > 500 : distanceBetween(at, p.leg.path.at(-1)) > 3000) more = replan();
        else if (!p.leg.ride && p.leg.road && p.offset > Math.max(35, accuracy * 1.3)) more = repave();
      }
    }
    if (state.moving) speak();
    changed();
    await more;
  };

  const choose = by => {
    if (by === state.by) return;
    Object.assign(state, { by, moving: false });
    changed();
  };
  const option = async on => {
    Object.assign(state, { on, leg: 0 });
    changed();
    await layOut();
  };

  return {
    state,
    legs,
    lost,
    guide,
    open,
    leave,
    plan,
    start,
    stop,
    move,
    step,
    choose,
    option,
    /** The way the visitor is going, for the camera. */
    bearing: () => {
      if (!state.me) return 0;
      if (state.by === 'car') return state.car ? leftOf(state.car, state.me.at).bearing : 0;
      return legs() ? progress(legs(), state.leg, state.me.at).bearing : 0;
    },
    quiet: () => (lost() ? words().quiet(state.by === 'transit' && legs()?.[state.leg], true) : ''),
    onward: () => (state.by === 'transit' && legs() ? words().onward(legs()[state.leg]) : ''),
    fastest: () => (state.options?.length ? Math.min(...state.options.map(o => minutesOf(o.legs))) : null),
  };
}
