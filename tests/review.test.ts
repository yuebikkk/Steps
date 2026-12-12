import { describe, expect, it } from 'vitest'
import type { Plan, PlanTemplate, TemplateState } from '../src/types'
import { REVIEW_OFFSETS, nextRound, reviewBuckets, reviewDueDate } from '../src/lib/review'

function makePlan(templates: Partial<PlanTemplate>[]): Plan {
  return {
    templates: templates.map((t, i) => ({
      id: t.id ?? i + 1,
      name: t.name ?? `模板${i + 1}`,
      firstLearn: t.firstLearn ?? '2026-12-10',
      requirement: t.requirement ?? '默写',
    })),
  } as unknown as Plan
}

const learned = (learnedDate: string, reviews: boolean[]): TemplateState => ({ learnedDate, reviews })

describe('模板复习队列', () => {
  it('四轮间隔是 +2 / +7 / +14 / +28 天', () => {
    expect(REVIEW_OFFSETS).toEqual([2, 7, 14, 28])
    expect(reviewDueDate('2026-12-10', 0)).toBe('2026-12-12')
    expect(reviewDueDate('2026-12-10', 3)).toBe('2027-01-07')
    expect(reviewDueDate('2026-12-30', 0)).toBe('2027-01-01')
  })

  it('下一轮取第一个没打勾的轮次', () => {
    expect(nextRound(undefined)).toBeNull()
    expect(nextRound(learned('2026-12-10', [false, false, false, false]))).toBe(0)
    expect(nextRound(learned('2026-12-10', [true, false, false, false]))).toBe(1)
    expect(nextRound(learned('2026-12-10', [true, true, true, false]))).toBe(3)
    expect(nextRound(learned('2026-12-10', [true, true, true, true]))).toBeNull()
  })

  it('到期日按实际学会那天算，不是计划首学日', () => {
    const plan = makePlan([{ id: 1, firstLearn: '2026-12-10' }])
    const states = { '1': learned('2026-12-12', [false, false, false, false]) }
    const buckets = reviewBuckets(plan, states, '2026-12-13')
    expect(buckets.upcoming).toHaveLength(1)
    expect(buckets.upcoming[0].dueDate).toBe('2026-12-14')
    expect(buckets.due).toHaveLength(0)
  })

  it('到期当天进今日队列，过了当天算逾期', () => {
    const plan = makePlan([{ id: 1 }])
    const states = { '1': learned('2026-12-10', [true, false, false, false]) }
    const onDue = reviewBuckets(plan, states, '2026-12-17')
    expect(onDue.due).toHaveLength(1)
    expect(onDue.due[0].round).toBe(1)
    expect(onDue.due[0].overdue).toBe(false)

    const late = reviewBuckets(plan, states, '2026-12-20')
    expect(late.due[0].overdue).toBe(true)
  })

  it('未学会、已掌握分别归档', () => {
    const plan = makePlan([{ id: 1 }, { id: 2 }, { id: 3 }])
    const states = {
      '2': learned('2026-12-10', [true, true, true, true]),
      '3': learned('2026-12-10', [false, false, false, false]),
    }
    const buckets = reviewBuckets(plan, states, '2026-12-12')
    expect(buckets.unlearned.map((t) => t.templateId)).toEqual([1])
    expect(buckets.mastered.map((t) => t.templateId)).toEqual([2])
    expect(buckets.due.map((t) => t.templateId)).toEqual([3])
  })
})
