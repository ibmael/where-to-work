/* What the phone keeps between visits. Nothing here leaves it. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'wtw-settings';
const settings = { lang: 'ar', ride: 'transit', voice: true };

export const loadSettings = async () => {
  try {
    Object.assign(settings, JSON.parse(await AsyncStorage.getItem(KEY)));
  } catch {
    // broken or missing: the app opens as if it were the first time
  }
  return settings;
};
export const keep = change => {
  Object.assign(settings, change);
  AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
};
export { settings };
