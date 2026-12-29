/* What the trip asks of the phone: its place, its voice, and the notification that keeps the trip alive with the screen off. */
import {
  enableLocationServices,
  ensureBackgroundSessionStarted,
  getPosition,
  hasLocationServicesEnabled,
  LocationAccuracy,
  LocationProfile,
  requestForegroundPermissions,
  requestNotificationPermissions,
  stopBackgroundSession,
  watchPosition,
} from 'expo-location/next';
import * as Speech from 'expo-speech';
import { Vibration } from 'react-native';

const OLD = 60_000;
const toFix = p => ({
  at: [p.coordinates.longitude, p.coordinates.latitude],
  accuracy: p.horizontalAccuracy ?? 100,
  live: true,
  facing: p.speed > 0.7 && Number.isFinite(p.heading) ? p.heading : null,
});
const fresh = p => Date.now() - p.timestamp < OLD;

/** Where the phone is now, or the reason why it does not say: 'refused', 'rough', 'off' or 'silent'. */
export async function whereAmI() {
  const { granted, accuracy } = await requestForegroundPermissions();
  if (!granted) return { why: 'refused' };
  if (accuracy !== LocationAccuracy.FULL) return { why: 'rough' };
  if (!hasLocationServicesEnabled() && !(await enableLocationServices().catch(() => false))) return { why: 'off' };
  try {
    const p = await getPosition({ profile: LocationProfile.OTHER_NAVIGATION, timeout: 20, maxCachedAge: 10 });
    return fresh(p) ? { fix: toFix(p) } : { why: 'silent' };
  } catch {
    return { why: 'silent' };
  }
}

let watch = null;
/** Follows the phone until `rest`, also with the screen off. Says what could not be started. */
export async function follow({ car, title, body, onMove }) {
  await rest();
  const notes = await requestNotificationPermissions().catch(() => ({ granted: false }));
  let background = true;
  try {
    await ensureBackgroundSessionStarted({ ...card(title, body), stopOnTaskRemoved: true });
  } catch {
    background = false;
  }
  watch = watchPosition({
    profile: car ? LocationProfile.AUTOMOTIVE_NAVIGATION : LocationProfile.OTHER_NAVIGATION,
    onPosition: p => fresh(p) && onMove(toFix(p)),
  });
  return { background, notes: notes.granted };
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
export async function rest() {
  watch?.dispose();
  watch = null;
  shown = '';
  await stopBackgroundSession().catch(() => {});
}

export const canSpeak = async lang => {
  const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
  return voices.some(v => v.language.toLowerCase().startsWith(lang));
};
/** The newest direction replaces one that is still being read. */
export function say(words, lang, onEnd) {
  Speech.stop();
  Speech.speak(words, { language: lang === 'ar' ? 'ar' : 'en-US', onDone: onEnd, onError: onEnd });
}
export const hush = () => Speech.stop();
export const buzz = () => Vibration.vibrate(250);
