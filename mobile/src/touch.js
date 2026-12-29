/* Small answers under the finger. A phone that cannot do them stays quiet. */
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';

const feel = kind => () => void performAndroidHapticsAsync(kind).catch(() => {});
export const tick = feel(AndroidHaptics.Clock_Tick),
  done = feel(AndroidHaptics.Confirm),
  refuse = feel(AndroidHaptics.Reject);
