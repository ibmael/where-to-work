/* What the trip asks of the phone: its place, its voice, and the notification that keeps the trip alive with the screen off. */
import {
  enableLocationServices,
  ensureBackgroundSessionStarted,
  getPosition,
  hasLocationServicesEnabled,
  LocationProfile,
  LocationProvider,
  setLocationProvider,
  stopBackgroundSession,
  watchPosition,
} from 'expo-location/next';
import * as Speech from 'expo-speech';
import { PermissionsAndroid, Platform, Vibration } from 'react-native';

const { ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION, POST_NOTIFICATIONS } = PermissionsAndroid.PERMISSIONS;

const OLD = 60_000;
const toFix = p => ({
  at: [p.coordinates.longitude, p.coordinates.latitude],
  accuracy: p.horizontalAccuracy ?? 100,
  live: true,
  when: p.timestamp,
  facing: p.speed > 0.7 && Number.isFinite(p.heading) ? p.heading : null,
});
const fresh = p => Date.now() - p.timestamp < OLD;

/** Steps for the phone's own log, without the place itself. */
const note = step => console.info(`[place] ${step}`);
const PATIENCE = 12_000;
/** The first new position, from whichever way of asking answers first. Null after a while: a request can stay without any answer. */
async function firstPosition() {
  let watching, clock;
  const profile = LocationProfile.OTHER_NAVIGATION;
  try {
    return await new Promise((ok, fail) => {
      clock = setTimeout(ok, PATIENCE, null);
      const take = p => p && fresh(p) && ok(p);
      getPosition({ profile, timeout: 10, maxCachedAge: 10 }).then(take, e => note(`asking failed: ${e.message}`));
      try {
        watching = watchPosition({ profile, onPosition: take, onError: e => note(`watching failed: ${e.message}`) });
      } catch (e) {
        fail(e);
      }
    });
  } finally {
    clearTimeout(clock);
    watching?.dispose();
  }
}

/** Where the phone is now, or the reason why it does not say: 'refused', 'rough', 'off' or 'silent'. */
export async function whereAmI() {
  try {
    note('permission');
    // asked through React Native: the request of expo-location never reached Android in the release build
    const answer = await PermissionsAndroid.requestMultiple([ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION]);
    note(`permission ${Object.values(answer)}`);
    if (answer[ACCESS_FINE_LOCATION] !== 'granted')
      return { why: answer[ACCESS_COARSE_LOCATION] === 'granted' ? 'rough' : 'refused' };
    if (!hasLocationServicesEnabled() && !(await enableLocationServices().catch(() => false))) return { why: 'off' };
    let p = await firstPosition();
    if (!p) {
      note('no answer, asking the phone without Google');
      setLocationProvider(LocationProvider.Android());
      p = await firstPosition();
      if (!p) setLocationProvider(LocationProvider.Fallback([LocationProvider.Gms(), LocationProvider.Android()]));
    }
    note(p ? 'found' : 'silent');
    return p ? { fix: toFix(p) } : { why: 'silent' };
  } catch (e) {
    note(e.message);
    return { why: 'silent' };
  }
}

let watch = null,
  asked = 0; // a trip that was stopped while it was starting must not start after all
/** Follows the phone until `rest`, also with the screen off. Says what could not be started. */
export async function follow({ car, title, body, onMove }) {
  const mine = ++asked;
  end();
  // before Android 13 there is no such question
  const notes =
    Platform.Version < 33 || (await PermissionsAndroid.request(POST_NOTIFICATIONS).catch(() => '')) === 'granted';
  if (mine !== asked) return null;
  let background = true;
  const session = () => ensureBackgroundSessionStarted({ ...card(title, body), stopOnTaskRemoved: true });
  try {
    // a session that was stopped a moment ago needs a little time before the next one
    await session().catch(() => new Promise(ok => setTimeout(ok, 700)).then(session));
  } catch (e) {
    note(`no background: ${e.message}`);
    background = false;
  }
  if (mine !== asked) return null;
  watch = watchPosition({
    profile: car ? LocationProfile.AUTOMOTIVE_NAVIGATION : LocationProfile.OTHER_NAVIGATION,
    onPosition: p => fresh(p) && onMove(toFix(p)),
  });
  return { background, notes };
}
let shown = '';
const card = (notificationTitle, notificationBody) => ({
  notificationTitle,
  notificationBody,
  notificationColor: 0x0f1214,
});
/** The next direction, on the lock screen. */
export function show(title, body) {
  if (!watch || shown === title + body) return;
  shown = title + body;
  ensureBackgroundSessionStarted({ ...card(title, body), stopOnTaskRemoved: true }).catch(() => {});
}
function end() {
  watch?.dispose();
  watch = null;
  shown = '';
}
export async function rest() {
  asked++;
  end();
  await stopBackgroundSession().catch(() => {});
}

export const canSpeak = async lang => {
  const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
  return voices.some(v => v.language.toLowerCase().startsWith(lang));
};
let kept = 0;
/** The newest direction replaces one that is still being read, unless that one was said with `keep`. */
export function say(words, lang, { keep, onEnd } = {}) {
  if (!kept) Speech.stop();
  if (keep) kept++;
  let over = false;
  const done = () => {
    if (over) return;
    over = true;
    if (keep) kept = Math.max(0, kept - 1);
    onEnd?.();
  };
  // a language alone: with a country, as in 'en-US', the native side falls back to the phone's own language
  Speech.speak(words, { language: lang, onDone: done, onError: done });
}
export const hush = () => {
  kept = 0;
  Speech.stop();
};
export const buzz = () => Vibration.vibrate(250);
