import { describe, expect, it } from 'vitest'
import type { Plan, PlanDay, PlanProblem } from '../src/types'
import { dayProgress, doneProblemIds, itemKey, summarize, type ProgressState } from '../src/lib/progress'

const problem = (id: number | string, list: string): PlanProblem => ({
  id,
  seq: typeof id === 'number' ? id : null,
  list,
  code: `P${id}`,
  title: `题 ${id}`,
  difficulty: 3,
  plannedDates: [],
  optional: false,
  note: '',
  url: '',
  altUrl: '',
})

const day = (date: string, items: PlanDay['items']): PlanDay => ({
  date,
  weekday: '',
  phase: 'P1',
  topic: '',
  goal: '',
  templateReview: '',
  templateIds: [],
  note: '',
  items,
})

const plan: Plan = {
  meta: {
    title: '',
    intro: '',
    startDate: '2026-12-10',
    endDate: '2026-12-13',
    examDate: '2026-12-13',
    examWindow: '',
    generatedFrom: '',
  },
  phases: [{ name: 'P1 基础', start: '2026-12-10', end: '2026-12-11', days: 2, content: '', acceptance: '' }],
  days: [
    day('2026-12-10', [{ kind: 'problem', problemId: 1, code: 'P1', title: '题 1', raw: '' }]),
    day('2026-12-11', [
      { kind: 'problem', problemId: 2, code: 'P2', title: '题 2', raw: '' },
      { kind: 'problem', problemId: 3, code: 'P3', title: '题 3', raw: '', optional: true },
    ]),
    day('2026-12-12', [{ kind: 'task', problemId: null, title: '复盘', raw: '' }]),
    day('2026-12-13', [{ kind: 'problem', problemId: 'x-P9999', code: 'P9999', title: '补充', raw: '' }]),
  ],
  problems: [problem(1, '省一'), problem(2, '省一'), problem(3, '省一'), problem('x-P9999', '补充')],
  templates: [],
  strategy: [],
}

const state = (itemDone: Record<string, boolean>, dayDone: Record<string, boolean>): ProgressState => ({
  itemDone,
  dayDone,
})

describe('dayProgress', () => {
  it('区分必做与选做', () => {
    const p = dayProgress(plan.days[1], state({}, {}))
    expect(p.required).toBe(1)
    expect(p.optional).toBe(1)
    expect(p.requiredIndexes).toEqual([0])
    expect(p.allRequiredDone).toBe(false)
  })

  it('必做勾完即视为可打卡', () => {
    const p = dayProgress(plan.days[1], state({ [itemKey('2026-12-11', 0)]: true }, {}))
    expect(p.requiredDone).toBe(1)
    expect(p.allRequiredDone).toBe(true)
    expect(p.optionalDone).toBe(0)
  })

  it('纯任务日也算必做', () => {
    const p = dayProgress(plan.days[2], state({ [itemKey('2026-12-12', 0)]: true }, {}))
    expect(p.required).toBe(1)
    expect(p.allRequiredDone).toBe(true)
  })
})

describe('doneProblemIds', () => {
  it('按条目完成情况推导题目完成', () => {
    const done = doneProblemIds(plan, state({ [itemKey('2026-12-10', 0)]: true }, {}))
    expect([...done]).toEqual([1])
  })
})

describe('summarize', () => {
  it('统计应完成、落后与连续天数', () => {
    const s = summarize(
      plan,
      state({ [itemKey('2026-12-10', 0)]: true }, { '2026-12-10': true, '2026-12-11': true }),
      '2026-12-12',
    )
    expect(s.totalDays).toBe(4)
    expect(s.dueDays).toBe(2)
    expect(s.doneDays).toBe(2)
    expect(s.behind).toBe(0)
    expect(s.streak).toBe(2)
    expect(s.problemTotal).toBe(3)
    expect(s.problemDone).toBe(1)
    expect(s.daysToExam).toBe(1)
  })

  it('当天没完成不算欠账，但最近热力图仍包含今天', () => {
    const s = summarize(plan, state({}, { '2026-12-10': true, '2026-12-11': true }), '2026-12-12')
    expect(s.behind).toBe(0)
    expect(s.dueDays).toBe(2)
    expect(s.recent.map((d) => d.date)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
    expect(s.recent[2].done).toBe(false)
  })

  it('只有今天之前的空缺才算落后', () => {
    const s = summarize(plan, state({}, { '2026-12-10': true }), '2026-12-12')
    expect(s.dueDays).toBe(2)
    expect(s.behind).toBe(1)
    expect(s.phaseStats[0].due).toBe(2)
    expect(s.phaseStats[0].done).toBe(1)
  })

  it('今天没打卡时从昨天往前算连续天数', () => {
    const s = summarize(plan, state({}, { '2026-12-10': true }), '2026-12-11')
    expect(s.streak).toBe(1)
  })

  it('阶段统计只覆盖阶段区间', () => {
    const s = summarize(plan, state({}, { '2026-12-10': true }), '2026-12-12')
    expect(s.phaseStats).toHaveLength(1)
    expect(s.phaseStats[0].total).toBe(2)
    expect(s.phaseStats[0].due).toBe(2)
    expect(s.phaseStats[0].done).toBe(1)
  })

  it('计划开始前不产生落后', () => {
    const s = summarize(plan, state({}, {}), '2026-12-01')
    expect(s.dueDays).toBe(0)
    expect(s.behind).toBe(0)
    expect(s.recent).toHaveLength(0)
  })
})
