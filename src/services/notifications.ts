import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppLanguage } from '../types/content';
import { t } from '../i18n/labels';

const DAILY_REMINDER_ID = 101;
const CHANNEL_ID = 'wortweg_daily';

export async function syncDailyReminder(
  enabled: boolean,
  timeHHmm: string,
  lang: AppLanguage
): Promise<{ scheduled: boolean; message: string }> {
  if (!Capacitor.isNativePlatform()) {
    return {
      scheduled: enabled,
      message: enabled
        ? t(
            lang,
            `সেটিংস সংরক্ষিত (${timeHHmm})। দৈনিক নোটিফিকেশন অ্যান্ড্রয়েড APK-তে সক্রিয় হবে।`,
            `Preference saved (${timeHHmm}). Daily notifications run natively in the Android APK.`
          )
        : t(lang, 'দৈনিক রিমাইন্ডার বন্ধ করা হয়েছে।', 'Daily reminder turned off.'),
    };
  }

  try {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
    } catch {
      // Ignore if no notification was scheduled
    }

    if (!enabled) {
      return {
        scheduled: false,
        message: t(lang, 'দৈনিক রিমাইন্ডার বন্ধ করা হয়েছে।', 'Daily reminder turned off.'),
      };
    }

    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return {
        scheduled: false,
        message: t(
          lang,
          'ফোনের নোটিফিকেশন অনুমতি দেওয়া হয়নি। অ্যান্ড্রয়েড সেটিংস থেকে চালু করুন।',
          'Notification permission was not granted. Enable it in Android settings.'
        ),
      };
    }

    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Wortweg Daily Study',
      description: 'Daily 15-minute German study reminder',
      importance: 3,
    });

    const [hourStr, minStr] = timeHHmm.split(':');
    const parsedHour = Number.parseInt(hourStr ?? '', 10);
    const parsedMinute = Number.parseInt(minStr ?? '', 10);
    const hour = Math.min(23, Math.max(0, Number.isNaN(parsedHour) ? 20 : parsedHour));
    const minute = Math.min(59, Math.max(0, Number.isNaN(parsedMinute) ? 0 : parsedMinute));

    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          channelId: CHANNEL_ID,
          title: 'Wortweg: Zeit für Deutsch! 🇩🇪',
          body: t(
            lang,
            'আজকের ১৫ মিনিটের জার্মান পাঠ ও শব্দ রিভিশন শুরু করুন!',
            'Time for your 15-minute German lesson & flashcard review!'
          ),
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
        },
      ],
    });

    return {
      scheduled: true,
      message: t(
        lang,
        `প্রতিদিন ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}-এ রিমাইন্ডার সেট হয়েছে।`,
        `Daily reminder scheduled for ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}.`
      ),
    };
  } catch (err) {
    return {
      scheduled: false,
      message: err instanceof Error ? err.message : 'Notification scheduling failed',
    };
  }
}
