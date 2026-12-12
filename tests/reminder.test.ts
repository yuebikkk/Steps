import { describe, expect, it } from 'vitest'
import { applyReminder, formatTime, remindersSupported } from '../src/lib/reminder'

describe('每日提醒', () => {
  it('时间补零', () => {
    expect(formatTime(9, 5)).toBe('09:05')
    expect(formatTime(20, 0)).toBe('20:00')
  })

  it('浏览器预览里不发通知，只提示仅 App 生效', async () => {
    expect(remindersSupported()).toBe(false)
    const result = await applyReminder({ enabled: true, hour: 20, minute: 0 })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('只在手机 App 内生效')
  })
})
