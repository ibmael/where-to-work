/* The trip joined to a phone that is made of plain functions, to test what happens between the taps and the answers. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';

const FAKES = {
  'expo-location/next': `
    const p = globalThis.phone;
    export const LocationProfile = {};
    export const LocationProvider = { Gms: () => 'gms', Android: () => 'android', Fallback: l => l.join() };
    const setLocationProvider = x => { p.provider = x; };
    const hasLocationServicesEnabled = () => true, enableLocationServices = async () => true;
    const getPosition = () => p.position();
    const ensureBackgroundSessionStarted = async c => { if (p.busy-- > 0) throw new Error('stopping'); p.card = c; };
    const stopBackgroundSession = async () => { p.card = null; };
    const watchPosition = o => { p.watches.add(o); return { dispose: () => p.watches.delete(o) }; };
    export const Location = { setLocationProvider, hasLocationServicesEnabled, enableLocationServices, getPosition, ensureBackgroundSessionStarted, stopBackgroundSession, watchPosition };`,
  'expo-speech': `
    const p = globalThis.phone;
    export const getAvailableVoicesAsync = () => p.voices();
    export const stop = () => p.spoken.push('STOP');
    export const speak = (words, o) => { p.spoken.push(words); p.last = o; };`,
  'react-native': `
    const p = globalThis.phone;
    export const Vibration = { vibrate() {} }, Platform = { Version: 35 };
    export const PermissionsAndroid = {
      PERMISSIONS: { ACCESS_COARSE_LOCATION: 'coarse', ACCESS_FINE_LOCATION: 'fine', POST_NOTIFICATIONS: 'notes' },
      requestMultiple: () => p.allow(),
      request: () => p.notes(),
    };`,
  '@react-native-async-storage/async-storage': 'export default { getItem: async () => null, setItem: async () => {} };',
};
registerHooks({
  resolve: (name, context, next) =>
    FAKES[name]
      ? { url: `fake:${name}`, shortCircuit: true }
      : next(/^\.\/\w+$/.test(name) ? `${name}.js` : name, context),
  load: (url, context, next) =>
    url.startsWith('fake:')
      ? { format: 'module', source: FAKES[url.slice(5)], shortCircuit: true }
      : url.endsWith('.json') && !url.includes('node_modules')
        ? { format: 'module', source: `export default ${readFileSync(new URL(url), 'utf8')}`, shortCircuit: true }
        : next(url, context),
});

const HOME = [46.7107, 24.6474],
  here = (at = HOME, timestamp = Date.now()) => ({
    coordinates: { longitude: at[0], latitude: at[1] },
    horizontalAccuracy: 8,
    speed: 0,
    timestamp,
  });
const later = () => {
  let ok;
  return Object.assign(new Promise(r => (ok = r)), { ok: v => ok(v) });
};
const rest = () => new Promise(ok => setTimeout(ok, 20));
const phone = (globalThis.phone = { watches: new Set(), spoken: [] });
globalThis.fetch = async () => Promise.reject(new Error('offline'));
const app = await import('../src/trip.js'),
  { say, hush } = await import('../src/device.js'),
  { state } = app.trip;

/** Names that a file of the app imports, and names that the real library offers. */
const names = text => text.split(',').flatMap(n => n.trim().split(/ as /).at(-1) || []);
test('the real libraries have every name that the app asks for', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8'),
    device = read('../src/device.js'),
    offered = code => [...code.matchAll(/export \{([^}]*)\}/g)].flatMap(m => names(m[1])),
    real = '../node_modules/expo-location/build/next/';
  const [, top] = device.match(/import \{([^}]*)\} from 'expo-location\/next'/),
    [, inside] = device.match(/const \{([^}]*)\} = Location;/);
  for (const n of names(top)) assert.ok(n === 'Location' || offered(read(`${real}index.js`)).includes(n), n);
  for (const n of names(inside)) assert.ok(offered(read(`${real}Location.js`)).includes(n), n);
  const speech = read('../node_modules/expo-speech/build/Speech.js');
  for (const [, n] of device.matchAll(/Speech\.(\w+)\(/g))
    assert.match(speech, new RegExp(`export .*function ${n}\\b`));
});

beforeEach(async () => {
  phone.provider = 'gms,android';
  app.stop();
  app.leave();
  app.close();
  await rest();
  Object.assign(phone, {
    spoken: [],
    position: async () => here(),
    busy: 0,
    allow: async () => ({ fine: 'granted', coarse: 'granted' }),
    notes: async () => 'granted',
    voices: async () => [{ language: 'ar' }],
  });
});
const ready = async () => {
  app.open('emdha');
  await app.fromHere();
};

test('follows the phone, and leaves nothing behind after a stop', async () => {
  await ready();
  await app.start();
  assert.deepEqual([state.moving, phone.watches.size, !!phone.card], [true, 1, true]);
  app.stop();
  await rest();
  assert.deepEqual([state.moving, phone.watches.size, phone.card], [false, 0, null]);
});

test('two quick taps on the start follow the phone once', async () => {
  await ready();
  await Promise.all([app.start(), app.start()]);
  assert.equal(phone.watches.size, 1);
});

test('a trip stopped at the permission question does not start after it', async () => {
  await ready();
  const answer = later();
  phone.notes = () => answer;
  const first = app.start();
  await rest();
  app.stop();
  phone.notes = async () => 'granted';
  await app.start();
  answer.ok('granted');
  await first;
  assert.equal(phone.watches.size, 1, 'the second trip only');
  app.stop();
  assert.equal(phone.watches.size, 0);
});

test('says why there is no place, and lets the visitor try again', async () => {
  app.open('emdha');
  for (const [allow, why] of [
    [async () => ({ fine: 'denied', coarse: 'denied' }), 'refused'],
    [async () => ({ fine: 'denied', coarse: 'granted' }), 'rough'],
    [() => Promise.reject(new Error('broken')), 'silent'],
  ]) {
    phone.allow = allow;
    await app.fromHere();
    assert.deepEqual([app.ui.why, app.ui.finding], [why, false]);
  }
});

test('starts again right after a stop, while the phone is still closing the last trip', async () => {
  await ready();
  phone.busy = 1;
  await app.start();
  assert.deepEqual([app.ui.warning, !!phone.card, phone.watches.size], ['', true, 1]);
});

test('going back while the voices are read starts nothing', async () => {
  await ready();
  const voices = later();
  phone.voices = () => voices;
  const going = app.start();
  app.close();
  voices.ok([]);
  await going;
  assert.deepEqual([state.moving, phone.watches.size], [false, 0]);
});

test('the place goes to the company that is open when it arrives', async () => {
  const place = later();
  phone.position = () => place;
  app.open('emdha');
  const search = app.fromHere();
  app.close();
  app.open('6722-coworking-space');
  place.ok(here());
  await search;
  assert.ok(state.company && state.options, 'the way is drawn without another tap');
});

test('a point chosen on the map is not replaced by a late place', async () => {
  const place = later();
  phone.position = () => place;
  app.open('emdha');
  const search = app.fromHere();
  await app.fromPoint([46.68, 24.7]);
  place.ok(here());
  await search;
  assert.deepEqual([state.me.live, app.ui.finding], [false, false]);
});

test('an old place is asked for again with the next company', async () => {
  await ready();
  state.me.when = Date.now() - 600_000;
  phone.position = async () => here([46.68, 24.7]);
  app.open('emdha');
  await rest();
  assert.deepEqual(state.me.at, [46.68, 24.7]);
});

test('a position request that is never answered does not hold the app', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const turn = async () => {
    for (let k = 0; k < 20; k++) await Promise.resolve();
  };
  phone.position = () => new Promise(() => {});
  app.open('emdha');
  let search = app.fromHere();
  await turn();
  t.mock.timers.tick(12_000);
  await turn();
  assert.equal(phone.provider, 'android');
  for (const w of phone.watches) w.onPosition(here());
  await search;
  assert.deepEqual([app.ui.finding, state.me.live, phone.watches.size], [false, true, 0]);
  app.leave();
  search = app.fromHere();
  await turn();
  t.mock.timers.tick(12_000);
  await turn();
  t.mock.timers.tick(12_000);
  await search;
  assert.deepEqual([app.ui.why, phone.provider, phone.watches.size], ['silent', 'gms,android', 0]);
});

test('the next direction waits for a line that must be heard', () => {
  hush();
  phone.spoken = [];
  say('get off', 'en', { keep: true });
  const { onDone, language } = phone.last;
  say('turn right', 'en');
  assert.deepEqual(phone.spoken, ['STOP', 'get off', 'turn right']);
  onDone();
  say('turn left', 'en');
  assert.deepEqual(phone.spoken.slice(-2), ['STOP', 'turn left']);
  assert.equal(language, 'en', 'the native side refuses a language with a country');
});
