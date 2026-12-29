/* How far someone is through a trip by metro and bus. No map and no page here, so it can be tested alone. */
import { distanceBetween, locateOn, toLine } from './trip-line.js';

const NEAR = { m: 150, b: 90 };
export const lineOf = leg => (leg.line?.points === leg.path ? leg.line : (leg.line = toLine(leg.path)));
/** A walk so short that it is only a change of platform. */
export const tiny = leg => leg.walk < 25 && !leg.end;
export const minutesOf = legs => legs.reduce((t, l) => t + l.minutes + (l.wait ?? 0), 0);
/** Looks at a new position and says which leg they are on. `memo` remembers how far along the next ride they were first seen.
    It only moves forward, because the metro runs under the same streets that people walk on. */
export function legAt(legs, now, at, accuracy, memo = {}) {
  let x = now;
  // under the ground a phone guesses, and a guess must not end a leg
  if (accuracy > 150) return x;
  while (x < legs.length - 1) {
    const leg = legs[x],
      end = distanceBetween(at, leg.path.at(-1));
    let over;
    if (leg.ride) {
      const start = distanceBetween(at, leg.path[0]);
      // near the stop, or up in the street close to it after the signal was lost
      over =
        (end < NEAR[leg.ride.k] && end < start) || (end < 700 && end < start && locateOn(lineOf(leg), at).offset > 150);
    } else {
      over = tiny(leg) || end < Math.max(35, Math.min(60, accuracy));
      const ride = legs[x + 1];
      if (!over && ride.ride) {
        const p = locateOn(lineOf(ride), at),
          left = distanceBetween(at, ride.path[0]);
        if (p.offset < 60 && left > 250) {
          memo.low = Math.min(memo.low ?? p.along, p.along);
          over = p.along - memo.low > 200;
        } else delete memo.low;
        over ||= left > 500 && distanceBetween(at, ride.path.at(-1)) < 250;
      }
    }
    if (!over) break;
    delete memo.low;
    x++;
  }
  return x;
}
const STOPPED = 90_000;
/** Whether they are at the company. The metro passes some doors before its station, so on a ride only a long stay counts:
    someone who got off early, or never got on. `memo` remembers since when. */
export function atDoor(leg, at, accuracy, door, memo, time) {
  if (accuracy > 100) return false;
  if (distanceBetween(at, door) >= Math.max(25, Math.min(45, accuracy))) {
    delete memo.door;
    return false;
  }
  memo.door ??= time;
  return !leg.ride || time - memo.door > STOPPED;
}
/** What is left of the leg and of the whole trip. */
export function progress(legs, x, at) {
  const leg = legs[x],
    line = lineOf(leg),
    on = locateOn(line, at),
    share = line.length ? Math.min(1, on.along / line.length) : 1,
    later = minutesOf(legs.slice(x + 1));
  return {
    leg,
    ...on,
    left: Math.max(0, line.length - on.along) + (leg.ride ? 0 : on.offset),
    minutes: leg.minutes * (1 - share) + later,
    stops: leg.ride ? leg.stopsAt.filter(p => locateOn(line, p).along > on.along + 60).length : 0,
    boarded: !!leg.ride && on.along > 150 && on.offset < 150,
  };
}
/** What is left of a way by car. */
export function leftOf(trip, at) {
  const on = locateOn(trip.line, at),
    metresLeft = Math.max(0, trip.line.length - on.along);
  return { ...on, metresLeft, seconds: trip.line.length ? (trip.seconds * metresLeft) / trip.line.length : 0 };
}
