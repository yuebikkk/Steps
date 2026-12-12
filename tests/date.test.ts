import { describe, expect, it } from 'vitest'
import { addDays, clampDate, diffDays, formatMonthDay, weekdayOf } from '../src/lib/date'

describe('date', () => {
  it('跨月跨年加减天数', () => {
    expect(addDays('2026-12-10', 1)).toBe('2026-12-11')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })

  it('计算天数差', () => {
    expect(diffDays('2026-12-10', '2027-04-10')).toBe(121)
    expect(diffDays('2027-04-10', '2026-12-10')).toBe(-121)
    expect(diffDays('2026-12-12', '2026-12-12')).toBe(0)
  })

  it('星期换算', () => {
    expect(weekdayOf('2026-12-10')).toBe('周四')
    expect(weekdayOf('2027-04-10')).toBe('周六')
  })

  it('月日与区间夹取', () => {
    expect(formatMonthDay('2026-12-10')).toBe('12月10日')
    expect(clampDate('2026-12-01', '2026-12-10', '2027-04-10')).toBe('2026-12-10')
    expect(clampDate('2027-05-01', '2026-12-10', '2027-04-10')).toBe('2027-04-10')
    expect(clampDate('2027-01-01', '2026-12-10', '2027-04-10')).toBe('2027-01-01')
  })
})
