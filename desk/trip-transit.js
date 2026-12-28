/** Which metro and bus to take. Stops and routes are official; there is no timetable, so minutes are estimates. */
import { distanceBetween } from './trip-line.js';
const WALK = 58,
  SPEED = { m: 580, r: 400, b: 300 },
  WAIT = { m: 4, r: 6, b: 10 }; // metres a minute (walking allows for corners), minutes at the stop
const kind = l => (l.k === 'm' ? 'm' : l.brt ? 'r' : 'b');

export function network({ stops: all, lines }, lang = 'ar') {
  const stops = all.map(([ar, lng, lat, en]) => [lang === 'en' && en ? en : ar, lng, lat]);
  const at = stops.map(s => [s[1], s[2]]),
    serves = stops.map(() => []),
    rail = new Set();
  lines.forEach((l, i) => {
    let run = 0;
    const along = [0];
    for (let k = 1; k < l.g.length; k++) along.push((run += distanceBetween(l.g[k - 1], l.g[k])));
    l.along = l.v.map(v => along[v]);
    l.s.forEach((s, k) => {
      serves[s].push([i, k]);
      if (l.k === 'm') rail.add(s);
    });
  });
  const around = (p, most) =>
    at.flatMap((q, s) => {
      if (Math.abs(q[1] - p[1]) > 0.03) return [];
      const d = distanceBetween(p, q);
      return d <= most(s) ? [[s, d]] : [];
    });
  const links = at.map((p, s) =>
    serves[s].length ? around(p, () => 400).filter(x => x[0] !== s && serves[x[0]].length) : [],
  );

  /** Fewest minutes with up to three rides. `only` keeps to the metro ('m') or the bus ('b'). */
  const search = (from, to, only) => {
    const reach = s => (rail.has(s) ? 2200 : 1100),
      ok = l => !only || l.k === only,
      end = new Map(around(to, reach)),
      n = stops.length;
    const back = [Array(n).fill(null)];
    let time = new Float64Array(n).fill(Infinity),
      marked = new Set(),
      win = null;
    const best = new Float64Array(n).fill(Infinity);
    for (const [s, d] of around(from, reach)) {
      time[s] = best[s] = d / WALK;
      back[0][s] = { walk: d };
      marked.add(s);
    }
    for (let round = 1; round <= 3; round++) {
      const next = new Float64Array(n).fill(Infinity),
        trace = Array(n).fill(null),
        touched = new Set(),
        use = new Set();
      for (const s of marked) for (const [l] of serves[s]) if (ok(lines[l])) use.add(l);
      for (const li of use) {
        const l = lines[li],
          k = kind(l);
        let on = -1,
          base = Infinity; // base: minutes at boarding, less the ride so far
        l.s.forEach((s, x) => {
          const ride = l.along[x] / SPEED[k];
          if (on >= 0 && base + ride < best[s] - 0.01) {
            best[s] = next[s] = base + ride;
            trace[s] = { line: li, on, off: x, round };
            touched.add(s);
          }
          if (marked.has(s) && time[s] + WAIT[k] - ride < base) {
            base = time[s] + WAIT[k] - ride;
            on = x;
          }
        });
      }
      for (const s of touched)
        if (end.has(s)) {
          const t = next[s] + end.get(s) / WALK;
          if (!win || t < win.t - 4 * (round - win.round)) win = { t, stop: s, round, last: end.get(s) };
        }
      const walked = [];
      for (const s of touched)
        for (const [q, d] of links[s]) {
          const t = next[s] + 1 + d / WALK;
          if (t < best[q] - 0.01) walked.push([q, t, s, d]);
        }
      const rode = trace.slice();
      for (const [q, t, s, d] of walked)
        if (t < best[q]) {
          best[q] = next[q] = t;
          trace[q] = { via: s, walk: d, ride: rode[s] };
          touched.add(q);
        }
      back.push({ trace, rode });
      time = next;
      marked = touched;
    }
    if (!win) return null;
    const legs = [];
    const s = win.stop;
    let r = win.round,
      hop = back[r].rode[s];
    while (r > 0) {
      const l = lines[hop.line],
        a = l.s[hop.on],
        b = l.s[hop.off];
      legs.unshift({
        ride: l,
        from: stops[a][0],
        to: stops[b][0],
        toward: stops[l.s.at(-1)][0],
        count: hop.off - hop.on,
        metres: l.along[hop.off] - l.along[hop.on],
        minutes: (l.along[hop.off] - l.along[hop.on]) / SPEED[kind(l)],
        wait: WAIT[kind(l)],
        path: l.g.slice(l.v[hop.on], l.v[hop.off] + 1),
        stopsAt: l.s.slice(hop.on, hop.off + 1).map(x => at[x]),
      });
      r--;
      if (r === 0) {
        legs.unshift({ walk: back[0][a].walk, to: stops[a][0], path: [from, at[a]] });
        break;
      }
      const t = back[r].trace[a];
      if (t.via !== undefined) {
        legs.unshift({ walk: t.walk, to: stops[a][0], change: true, path: [at[t.via], at[a]] });
        hop = t.ride;
      } else hop = back[r].rode[a] ?? t;
    }
    legs.push({ walk: win.last, end: true, path: [at[win.stop], to] });
    for (const l of legs) if (l.walk !== undefined) l.minutes = l.walk / WALK;
    return { legs, minutes: legs.reduce((t, l) => t + l.minutes + (l.wait ?? 0), 0) };
  };
  return (from, to) => {
    const key = o => o.legs.map(l => (l.ride ? l.ride.k + l.ride.n + l.from + l.to : '')).join(),
      seen = new Set(),
      direct = distanceBetween(from, to),
      out = [search(from, to), search(from, to, 'm'), search(from, to, 'b')].filter(
        o => o && !seen.has(key(o)) && seen.add(key(o)),
      );
    if (direct < 1600)
      out.push({
        legs: [{ walk: direct, end: true, path: [from, to], minutes: direct / WALK }],
        minutes: direct / WALK,
      });
    return out.sort((a, b) => a.minutes - b.minutes);
  };
}
