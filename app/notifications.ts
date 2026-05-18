import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ---------------------------------------------------------------------------
// Configure how notifications appear when the app is in the foreground
// ---------------------------------------------------------------------------
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ---------------------------------------------------------------------------
// Request permission (call once on app start)
// ---------------------------------------------------------------------------
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('healio', {
      name: 'Healio Check-ins',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

// ---------------------------------------------------------------------------
// Schedule a local notification
// Returns the notification identifier so it can be cancelled later.
// ---------------------------------------------------------------------------
export async function scheduleCheckIn(
  title: string,
  body: string,
  delayHours: number,
): Promise<string> {
  const seconds = Math.round(delayHours * 3600);
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
      data: { type: 'healio_checkin' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(seconds, 60), // minimum 1 minute
      repeats: false,
    },
  });
  return id;
}

// ---------------------------------------------------------------------------
// Cancel all scheduled Healio notifications
// Called when the user opens the app and sends a message — the check-in
// is no longer needed because they're already here.
// ---------------------------------------------------------------------------
export async function cancelAllCheckIns(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const healioIds = scheduled
    .filter(n => n.content.data?.type === 'healio_checkin')
    .map(n => n.identifier);

  await Promise.all(healioIds.map(id => Notifications.cancelScheduledNotificationAsync(id)));
}
