/* The trip joined to a phone that is made of plain functions, to test what happens between the taps and the answers. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';

const FAKES = {
  'expo-location/next': `
    const p = globalThis.phone;
    export const LocationAccuracy = { FULL: 'full' }, LocationProfile = {};
    export const requestForegroundPermissions = async () => ({ granted: true, accuracy: 'full' });
    export const requestNotificationPermissions = () => p.notes();
    export const hasLocationServicesEnabled = () => true, enableLocationServices = async () => true;
    export const LocationProvider = { Gms: () => 'gms', Android: () => 'android', Fallback: l => l.join() };
    export const setLocationProvider = x => { p.provider = x; };
    export const getPosition = () => p.position();
    export const ensureBackgroundSessionStarted = async c => { p.card = c; };
    export const stopBackgroundSession = async () => { p.card = null; };
    export const watchPosition = o => { p.watches.add(o); return { dispose: () => p.watches.delete(o) }; };`,
  'expo-speech': `
    const p = globalThis.phone;
    export const getAvailableVoicesAsync = () => p.voices();
    export const stop = () => p.spoken.push('STOP');
    export const speak = (words, o) => { p.spoken.push(words); p.last = o; };`,
  'react-native': 'export const Vibration = { vibrate() {} };',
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

beforeEach(async () => {
  phone.provider = 'gms,android';
  app.stop();
  app.leave();
  app.close();
  await rest();
  Object.assign(phone, {
    spoken: [],
    position: async () => here(),
    notes: async () => ({ granted: true }),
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
  phone.notes = async () => ({ granted: true });
  await app.start();
  answer.ok({ granted: true });
  await first;
  assert.equal(phone.watches.size, 1, 'the second trip only');
  app.stop();
  assert.equal(phone.watches.size, 0);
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
