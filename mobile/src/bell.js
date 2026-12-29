/* The notices of the app on this phone. They are planned on the phone itself, so no server knows about them. */
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import { noticesFor } from './notices';

const CHANNEL = 'work';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
const channel = T =>
  Notifications.setNotificationChannelAsync(CHANNEL, {
    name: T('المقابلات والمتابعة'),
    importance: Notifications.AndroidImportance.HIGH,
  });

let turn = Promise.resolve(),
  newest = 0;
/** Forgets the old plan and makes a new one. Only the newest of several calls is carried out. */
export function planNotices(applications, T, lang) {
  const mine = ++newest;
  turn = turn
    .then(async () => {
      if (mine !== newest) return;
      await channel(T);
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const { at, title, body, look } of noticesFor(applications, T, lang)) {
        if (mine !== newest) return;
        await Notifications.scheduleNotificationAsync({
          content: { title, body, data: look, color: '#d6f74c' },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
    })
    .catch(e => console.warn(`[bell] ${e.message}`));
  return turn;
}

export const rings = async () => (await Notifications.getPermissionsAsync().catch(() => null))?.granted ?? false;
/** Asks once, when there is something to remind about. Android itself stops asking after two refusals. */
export async function askToRing(T) {
  await channel(T).catch(() => {});
  return (await Notifications.requestPermissionsAsync().catch(() => null))?.granted ?? false;
}
/** From the visitor's own page: asks, or opens the phone's settings when it may not ask any more. */
export async function letRing(T) {
  if (await rings()) return void Linking.openSettings().catch(() => {});
  const { canAskAgain } = await Notifications.getPermissionsAsync().catch(() => ({ canAskAgain: false }));
  if (canAskAgain) await askToRing(T);
  else Linking.openSettings().catch(() => {});
}

let seen = '';
/** The place of a notice that was just pressed, or null. Each press is given once. */
export function usePressed() {
  const answer = Notifications.useLastNotificationResponse(),
    { identifier, content } = answer?.notification.request ?? {};
  return {
    look: identifier && identifier !== seen && content.data?.tab ? content.data : null,
    taken: () => {
      seen = identifier;
      Notifications.clearLastNotificationResponse();
    },
  };
}
