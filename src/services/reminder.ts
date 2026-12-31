import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL = 'pengingat';

/** Menjadwalkan notifikasi lokal harian. False bila izin notifikasi ditolak. */
export async function scheduleReminder(hour: number, minute: number): Promise<boolean> {
  // Android 13+ baru menampilkan dialog izin setelah ada kanal notifikasi.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Pengingat harian',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;

  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    // Identitas tetap: penjadwalan berikutnya menggantikan, bukan menambah notifikasi.
    identifier: 'pengingat-harian',
    content: {
      title: 'Sudah catat pengeluaran hari ini?',
      body: 'Buka Spending Board, cukup beberapa detik.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      channelId: CHANNEL,
      hour,
      minute,
    },
  });
  return true;
}

export async function cancelReminder(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
