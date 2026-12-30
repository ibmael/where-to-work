import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { beforeEach, test } from 'node:test';
import { find, readCompanies } from '../../desk/company-list.js';
import { distanceBetween } from '../../desk/trip-line.js';
import { network } from '../../desk/trip-transit.js';
import { createTrip } from '../src/engine.js';
import { inLanguage } from '../src/lang.js';

const json = async name => JSON.parse(await readFile(new URL(`../../desk/${name}.json`, import.meta.url), 'utf8')),
  companies = await json('snapshot'),
  stops = await json('transit');
const HOME = [46.7107, 24.6474],
  emdha = readCompanies(companies, 'en').all.find(c => c.slug === 'emdha');
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A street server with one corner in every route. */
let asked;
const streets = url => {
  asked.push(String(url));
  const [a, b] = String(url)
      .match(/([\d.]+,[\d.]+);([\d.]+,[\d.]+)/)
      .slice(1)
      .map(p => p.split(',').map(Number)),
    corner = [b[0], a[1]],
    [d, e] = [distanceBetween(a, corner), distanceBetween(corner, b)];
  const step = (type, modifier, name, distance) => ({ maneuver: { type, modifier }, name, distance });
  const steps = [
    step('depart', '', 'First Street', d),
    step('turn', 'right', 'Second Street', e),
    step('arrive', '', '', 0),
  ];
  return Response.json({
    routes: [
      { geometry: { coordinates: [a, corner, b] }, distance: d + e, duration: (d + e) / 1.2, legs: [{ steps }] },
    ],
  });
};

let trip, said, buzzed, clock, reached;
const at = (place, accuracy = 8) => trip.move({ at: place, accuracy, live: true, facing: null });
beforeEach(async () => {
  asked = [];
  said = [];
  buzzed = reached = 0;
  clock = 1e6;
  globalThis.fetch = async url => streets(url);
  const { T, words } = inLanguage('en'),
    route = network(structuredClone(stops), 'en');
  trip = createTrip({
    transit: () => route,
    words: () => words,
    T,
    say: (line, keep) => said.push(keep ? `${line} [keep]` : line),
    buzz: () => buzzed++,
    arrived: () => reached++,
    changed: () => {},
    now: () => clock,
  });
  trip.open(emdha);
  await trip.plan({ at: HOME, accuracy: 8, live: true });
  await trip.option(trip.state.options.findIndex(o => o.legs[1]?.ride?.k === 'm'));
});

test('leads the whole way: walk, metro, walk, door', async () => {
  trip.start();
  assert.match(said[0], /Turn right onto Second Street/);
  const [walk, ride, last] = trip.legs();
  await at(walk.path.at(-1));
  assert.equal(trip.state.leg, 1);
  assert.match(trip.guide().big, /Take the Blue metro/);
  await at(ride.stopsAt.at(-2));
  assert.equal(trip.guide().key, 'off');
  assert.ok(buzzed > 0);
  await at(last.path[0]);
  assert.equal(trip.state.leg, 2);
  assert.ok(
    said.some(s => /^Get off at .*\[keep\]$/.test(s)),
    'the next direction must not cut it',
  );
  await at(emdha.at);
  assert.deepEqual([trip.state.there, trip.state.moving, reached], [true, false, 1]);
});

test('the metro passes the door before its station, and the trip goes on', async () => {
  trip.start();
  const [walk, ride, last] = trip.legs();
  await at(walk.path.at(-1));
  let nearest = Infinity;
  for (const [k, p] of ride.path.slice(1).entries())
    for (let t = 0.02; t <= 1; t += 0.02) {
      const place = mix(ride.path[k], p, t);
      nearest = Math.min(nearest, distanceBetween(place, emdha.at));
      clock += 2000;
      await at(place, 20);
    }
  assert.ok(nearest < 25, `the line passes ${nearest} m from the door`);
  assert.equal(reached, 0);
  assert.equal(trip.state.leg, 2);
  await at(last.path.at(-1));
  assert.equal(reached, 1);
});

test('someone who stays at the door has arrived, even without the ride', async () => {
  trip.start();
  await trip.step(1);
  await at(emdha.at);
  assert.equal(reached, 0);
  clock += 95_000;
  await at(emdha.at);
  assert.equal(reached, 1);
});

test('says each direction once, however many positions arrive', async () => {
  trip.start();
  const corner = trip.legs()[0].path[1];
  for (const t of [0.1, 0.2, 0.3]) await at(mix(HOME, corner, t));
  assert.equal(said.length, 1);
  await at(mix(HOME, corner, 0.99));
  assert.equal(said.length, 2);
});

test('asks for a new street route when the visitor leaves it', async () => {
  trip.start();
  const before = asked.length;
  clock += 9000;
  await at([HOME[0] - 0.002, HOME[1] - 0.002]);
  assert.equal(asked.length, before + 1);
  assert.match(asked.at(-1), /routed-foot/);
  clock += 1000;
  await at([HOME[0] - 0.004, HOME[1] - 0.004]);
  assert.equal(asked.length, before + 1, 'not more than once in eight seconds');
});

test('goes on by hand under the ground, and says that the signal is lost', async () => {
  trip.start();
  await trip.step(1);
  assert.equal(trip.quiet(), '');
  clock += 25_000;
  assert.match(trip.quiet(), /No GPS signal/);
  assert.match(trip.onward(), /^I got off at/);
  await trip.step(1);
  assert.equal(trip.state.leg, 2);
  await trip.step(-1);
  assert.equal(trip.state.leg, 1);
});

test('a rough guess under the ground does not end a leg or the trip', async () => {
  trip.start();
  await at(emdha.at, 900);
  assert.deepEqual([trip.state.leg, trip.state.there], [0, false]);
});

test('follows a car to the door, and plans again after a wrong turn', async () => {
  trip.choose('car');
  trip.start();
  assert.equal(trip.guide().words, 'Turn right onto Second Street');
  const before = asked.length;
  clock += 9000;
  await at([HOME[0] - 0.01, HOME[1] - 0.01]);
  assert.match(asked.at(-1), /driving/);
  assert.equal(asked.length, before + 1);
  await at(emdha.at);
  assert.equal(trip.state.there, true);
});

test('keeps going without the street servers', async () => {
  globalThis.fetch = async () => Promise.reject(new Error('offline'));
  await trip.plan({ at: HOME, accuracy: 8, live: true });
  assert.equal(trip.state.carError, true);
  trip.start();
  assert.match(trip.guide().words, /^Walk to/);
});

test('drops an answer that comes back for another company', async () => {
  let answer;
  globalThis.fetch = url => new Promise(ok => (answer = () => ok(streets(url))));
  const slow = trip.plan({ at: HOME, accuracy: 8, live: true });
  const other = { ...emdha, slug: 'other' };
  trip.open(other);
  answer();
  await Promise.race([slow, new Promise(ok => setTimeout(ok, 50))]);
  assert.equal(trip.state.company, other);
  assert.equal(trip.state.car, null);
});

test('says so when a new plan finds no station', async () => {
  let routes = 0;
  const { T, words } = inLanguage('en'),
    route = network(structuredClone(stops), 'en');
  trip = createTrip({
    transit: () => (a, b) => (routes++ ? [] : route(a, b)),
    words: () => words,
    T,
    say: line => said.push(line),
    buzz() {},
    arrived() {},
    changed() {},
    now: () => clock,
  });
  trip.open(emdha);
  await trip.plan({ at: HOME, accuracy: 8, live: true });
  trip.start();
  clock += 9000;
  await at([HOME[0] - 0.09, HOME[1] - 0.09]);
  assert.equal(trip.state.moving, false);
  assert.match(said.at(-1), /No metro or bus/i);
});

test('says so when the visitor is far from Riyadh', async () => {
  await trip.plan({ at: [31.23, 30.04], accuracy: 8, live: true });
  assert.deepEqual([trip.state.far, trip.guide()], [true, null]);
});

test('finds companies in both languages', () => {
  const { all, sectors } = readCompanies(companies, 'ar');
  assert.equal(all.length, 1001);
  assert.ok(sectors.length > 3);
  assert.deepEqual(
    find(all, 'EMDHA').map(c => c.slug),
    ['emdha'],
  );
  assert.ok(find(all, 'العليا').length > 50);
  // the same letters are inside the name of a district
  assert.equal(find(all, 'زد')[0].slug, 'zid');
});

test('marks an Arabic sentence that starts with an English word, and no other', () => {
  const { T } = inLanguage('ar');
  assert.equal(T('PDF لحد 3 ميجا. ده اللي هتقدّم بيه.')[0], '\u200F');
  assert.equal(T('الـCV وتقديماتك'), 'الـCV وتقديماتك');
  assert.equal(inLanguage('en').T('PDF لحد 3 ميجا. ده اللي هتقدّم بيه.')[0], 'P');
});

test('every sentence of the app has English', async () => {
  const { T } = inLanguage('en'),
    src = new URL('../src/', import.meta.url),
    missing = [];
  for (const file of [...(await readdir(src)).map(f => new URL(f, src)), new URL('../App.js', import.meta.url)])
    for (const [, key] of (await readFile(file, 'utf8')).matchAll(/\bT\(\s*'((?:[^'\\]|\\.)*)'/g))
      if (T(key) === key) missing.push(key);
  assert.deepEqual(missing, []);
});
