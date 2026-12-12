import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

export const REMINDER_ID = 1

export interface ReminderSettings {
  enabled: boolean
  hour: number
  minute: number
}

export function remindersSupported(): boolean {
  return Capacitor.isNativePlatform()
}

export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export async function applyReminder(
  settings: ReminderSettings,
): Promise<{ ok: boolean; message: string }> {
  if (!Capacitor.isNativePlatform()) {
    return { ok: false, message: '每日提醒只在手机 App 内生效' }
  }
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
    if (!settings.enabled) return { ok: true, message: '已关闭每日提醒' }

    let permission = await LocalNotifications.checkPermissions()
    if (permission.display !== 'granted') {
      permission = await LocalNotifications.requestPermissions()
    }
    if (permission.display !== 'granted') {
      return { ok: false, message: '通知权限未开启，请到系统设置里允许跬步通知' }
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: REMINDER_ID,
          title: '跬步 · 今日打卡',
          body: '今天的任务做完了吗？打开跬步打个卡',
          smallIcon: 'ic_stat_kuibu',
          autoCancel: true,
          // 默认走精确闹钟，Android 12+ 未授权时会跳系统设置页且 Promise 不返回。
          // 每日提醒不需要秒级精度，直接用非精确闹钟。
          isExactNotification: false,
          schedule: {
            on: { hour: settings.hour, minute: settings.minute },
            repeats: true,
          },
        },
      ],
    })
    return { ok: true, message: `每天 ${formatTime(settings.hour, settings.minute)} 提醒打卡` }
  } catch (error) {
    return { ok: false, message: `设置提醒失败：${String(error)}` }
  }
}
