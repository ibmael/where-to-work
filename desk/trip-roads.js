/* Routes along real streets, from OSRM servers: one for cars and one for people on foot. */
import { distanceBetween, toLine } from './trip-line.js';
import { tiny } from './trip-progress.js';

const SERVERS = {
  car: 'https://router.project-osrm.org/route/v1/driving/',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/',
};
/** Turns an answer into a line that starts and ends exactly at the two places, with every turn placed along it. */
export function readRoute(route, from, to) {
  const road = route.geometry.coordinates,
    points = [
      ...(distanceBetween(from, road[0]) > 3 ? [from] : []),
      ...road,
      ...(distanceBetween(road.at(-1), to) > 3 ? [to] : []),
    ],
    line = toLine(points),
    lead = points[0] === from ? line.distances[1] : 0,
    onRoad = toLine(road).length,
    scale = route.distance ? onRoad / route.distance : 1;
  let at = lead;
  const steps = route.legs[0].steps.map(s => {
    const step = { at, type: s.maneuver.type, modifier: s.maneuver.modifier ?? '', road: s.name ?? '' };
    at += s.distance * scale;
    return step;
  });
  if (steps.at(-1)?.type === 'arrive') steps.at(-1).at = line.length;
  // the ends that are off the road are walked at the same pace
  const seconds = route.duration * (onRoad ? line.length / onRoad : 1);
  return { line, steps, seconds };
}
export async function roads(kind, from, to) {
  const place = p => p.map(x => (+x).toFixed(6)).join(','),
    r = await fetch(`${SERVERS[kind]}${place(from)};${place(to)}?overview=full&geometries=geojson&steps=true`, {
      signal: AbortSignal.timeout(12000),
    });
  if (!r.ok) throw new Error('no route');
  return readRoute((await r.json()).routes[0], from, to);
}
const QUIET = ['depart', 'new name', 'notification'];
/** The turns still ahead of a place on the line, nearest first. Going straight on is not a turn. */
export const ahead = (steps, along) =>
  steps
    .filter(
      s =>
        s.at > along + 8 &&
        !QUIET.includes(s.type) &&
        !(s.modifier === 'straight' && ['continue', 'turn', 'fork', 'end of road'].includes(s.type)),
    )
    .map(s => ({ ...s, metres: s.at - along }));
/** The street the visitor is on now, when it has a name. */
export const streetAt = (steps, along) => steps.findLast(s => s.at <= along + 8)?.road ?? '';
/** On which side of the last street the place is: 'left', 'right', or '' when it is straight ahead. */
export function sideOf({ points }) {
  if (points.length < 3) return '';
  const [a, b, c] = points.slice(-3),
    k = Math.cos((b[1] * Math.PI) / 180),
    [x, y] = [(b[0] - a[0]) * k, b[1] - a[1]],
    [u, v] = [(c[0] - b[0]) * k, c[1] - b[1]],
    turn = (Math.atan2(x * v - y * u, x * u + y * v) * 180) / Math.PI;
  return Math.abs(turn) < 30 || Math.abs(turn) > 150 ? '' : turn > 0 ? 'left' : 'right';
}
/** Puts a walk on real streets. Without an answer it stays a straight line, and the panel says where it leads. */
export const pave = async (l, from) => {
  if (l.ride || tiny(l)) return false;
  const a = from ?? l.path[0],
    b = l.path.at(-1),
    r = await roads('foot', a, b).catch(() => null);
  // paths that the map does not know make detours that nobody would walk
  if (!r || (r.line.length > 1500 && r.line.length > distanceBetween(a, b) * 5)) return false;
  Object.assign(l, {
    path: r.line.points,
    line: r.line,
    road: { steps: r.steps },
    walk: r.line.length,
    minutes: r.seconds / 60,
  });
  return true;
};
