import { describe, expect, it } from 'vitest'
import { backupSummary, parseBackup, serializeBackup, type BackupState } from '../src/lib/backup'

const state: BackupState = {
  itemDone: { '2027-02-02#1': true },
  dayDone: { '2027-02-02': true },
  problemStatus: { 'py-01': 'ac', 'pd-02': 'skip' },
  dayNotes: { '2027-02-02': '类型转换还有点晕' },
  templates: { '1': { learnedDate: '2027-02-03', reviews: [true, false, false, false] } },
  wrongBook: [
    {
      id: 'w1',
      code: '练习 1',
      point: '循环边界',
      stuck: '摄氏度算反了',
      createdAt: '2027-02-03',
      resolved: false,
    },
  ],
}

const emptyState: BackupState = {
  itemDone: {},
  dayDone: {},
  problemStatus: {},
  dayNotes: {},
  templates: {},
  wrongBook: [],
}

describe('备份导出导入（按计划分开存）', () => {
  it('导出再导入能原样还原 byPlan', () => {
    const byPlan = { builtin: state, 'p-abc_1': emptyState }
    const text = serializeBackup(byPlan, '2027-02-05T10:00:00.000Z')
    const result = parseBackup(text)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.byPlan).toEqual(byPlan)
    expect(result.exportedAt).toBe('2027-02-05T10:00:00.000Z')
    // 顶层结构：app / version 3 / byPlan
    const raw = JSON.parse(text)
    expect(raw.app).toBe('kuibu')
    expect(raw.version).toBe(3)
    expect(raw.byPlan.builtin.dayDone['2027-02-02']).toBe(true)
  })

  it('拒绝坏文件', () => {
    expect(parseBackup('不是 JSON')).toEqual({ ok: false, error: '文件不是有效的 JSON' })
    expect(parseBackup('[]')).toEqual({ ok: false, error: '备份格式不对' })
    expect(
      parseBackup(JSON.stringify({ app: 'other', version: 3, byPlan: { builtin: state } })),
    ).toEqual({ ok: false, error: '这不是跬步导出的备份' })
    expect(parseBackup(JSON.stringify({ app: 'kuibu', version: 99, byPlan: {} }))).toEqual({
      ok: false,
      error: '备份版本 99 不支持',
    })
    expect(parseBackup(JSON.stringify({ app: 'kuibu', version: 3 }))).toEqual({
      ok: false,
      error: '备份里没有进度数据',
    })
  })

  it('旧的单计划备份（顶层 state、没有 byPlan）不再被接受', () => {
    const result = parseBackup(
      JSON.stringify({
        app: 'kuibu',
        version: 2,
        exportedAt: '2026-12-12T10:00:00.000Z',
        state: { dayDone: { '2026-12-10': true } },
      }),
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toBe('备份里没有进度数据')
  })

  it('过滤非法计划 id 与非法键值，复习轮次补齐四轮', () => {
    const dirty = {
      app: 'kuibu',
      version: 3,
      byPlan: {
        builtin: {
          itemDone: { '2027-02-02#1': true, '乱键': true, '2027-02-02#2': 'yes' },
          dayDone: { '2027-02-02': true, '2027-13-99': true },
          problemStatus: { 'py-01': 'ac', 'py-02': '乱写' },
          dayNotes: { '2027-02-02': 'ok', '2027-02-03': 42 },
          templates: {
            '1': { learnedDate: '2027-02-03', reviews: [true] },
            '2': { learnedDate: '不是日期', reviews: [] },
            'x': { learnedDate: '2027-02-03', reviews: [] },
          },
          wrongBook: [
            { id: 'w1', code: '练习 1', point: '', stuck: '', createdAt: '', resolved: false },
            { id: 5 },
          ],
        },
        '坏 计划!': emptyState,
        '': emptyState,
      },
    }
    const result = parseBackup(JSON.stringify(dirty))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // 非法计划 id 被整个丢掉
    expect(Object.keys(result.byPlan)).toEqual(['builtin'])
    const parsed = result.byPlan.builtin
    expect(parsed.itemDone).toEqual({ '2027-02-02#1': true })
    expect(parsed.dayDone).toEqual({ '2027-02-02': true })
    expect(parsed.problemStatus).toEqual({ 'py-01': 'ac' })
    expect(parsed.dayNotes).toEqual({ '2027-02-02': 'ok' })
    expect(parsed.templates['1'].reviews).toEqual([true, false, false, false])
    expect(Object.keys(parsed.templates)).toEqual(['1'])
    expect(parsed.wrongBook).toHaveLength(1)
    expect(Object.getPrototypeOf(parsed.dayDone)).toBe(Object.prototype)
  })

  it('兼容只有打卡数据的低版本备份（带 byPlan）', () => {
    const result = parseBackup(
      JSON.stringify({
        app: 'kuibu',
        version: 1,
        byPlan: { builtin: { dayDone: { '2027-02-02': true } } },
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.byPlan.builtin.dayDone).toEqual({ '2027-02-02': true })
    expect(result.byPlan.builtin.wrongBook).toEqual([])
    expect(result.byPlan.builtin.templates).toEqual({})
    expect(result.exportedAt).toBe('')
  })

  it('摘要能读出计划数与关键数量', () => {
    expect(backupSummary({ builtin: state })).toBe(
      '1 个计划 · 打卡 1 天 · 勾选 1 项 · 模板 1 个 · 错题 1 条',
    )
    expect(
      backupSummary({
        builtin: state,
        'p-extra': { ...emptyState, dayDone: { '2027-03-01': true }, itemDone: { '2027-03-01#0': true } },
      }),
    ).toBe('2 个计划 · 打卡 2 天 · 勾选 2 项 · 模板 1 个 · 错题 1 条')
  })
})
