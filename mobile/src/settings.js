/* What the phone keeps between visits. Nothing here leaves it. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'wtw-settings';
/** `saved` holds the bookmarked companies, `mailed` the ones that publish an email, `waits` the bookmarks that the account does not know yet, and `pending` a letter that was
    opened in the mail app and that the visitor has not said was sent. */
const settings = {
  lang: 'ar',
  ride: 'transit',
  voice: true,
  seen: false,
  saved: [],
  mailed: [],
  pending: null,
  waits: {},
};

export const loadSettings = async () => {
  try {
    const kept = JSON.parse(await AsyncStorage.getItem(KEY));
    Object.assign(settings, kept);
    // before there was one list for the phone and the site, the bookmarks were only here
    if (kept && !kept.waits) settings.waits = Object.fromEntries(settings.saved.map(s => [s, true]));
  } catch {
    // broken or missing: the app opens as if it were the first time
  }
  return settings;
};
export const keep = change => {
  Object.assign(settings, change);
  AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
};
/** The applications as they were read last, so that they open without the network. They leave with their owner. */
const LAST = 'wtw-last';
export const keepLast = last =>
  (last ? AsyncStorage.setItem(LAST, JSON.stringify(last)) : AsyncStorage.removeItem(LAST)).catch(() => {});
export const readLast = async () => {
  try {
    return JSON.parse(await AsyncStorage.getItem(LAST));
  } catch {
    return null;
  }
};
export { settings };
