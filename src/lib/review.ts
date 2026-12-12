import type { Plan, TemplateState } from '../types'
import { addDays } from './date'

// 学会之后按 +2 / +7 / +14 / +28 天复习，日期以实际学会那天为准
export const REVIEW_OFFSETS = [2, 7, 14, 28]

export interface ReviewItem {
  templateId: number
  name: string
  requirement: string
  round: number
  dueDate: string
  overdue: boolean
}

export interface UnlearnedItem {
  templateId: number
  name: string
  requirement: string
  firstLearn: string
}

export interface MasteredItem {
  templateId: number
  name: string
  learnedDate: string
}

export interface ReviewBuckets {
  due: ReviewItem[]
  upcoming: ReviewItem[]
  unlearned: UnlearnedItem[]
  mastered: MasteredItem[]
}

export function nextRound(state: TemplateState | undefined): number | null {
  if (!state?.learnedDate) return null
  for (let i = 0; i < REVIEW_OFFSETS.length; i += 1) {
    if (!state.reviews[i]) return i
  }
  return null
}

export function reviewDueDate(learnedDate: string, round: number): string {
  return addDays(learnedDate, REVIEW_OFFSETS[round])
}

export function reviewBuckets(
  plan: Plan,
  states: Record<string, TemplateState>,
  today: string,
): ReviewBuckets {
  const due: ReviewItem[] = []
  const upcoming: ReviewItem[] = []
  const unlearned: UnlearnedItem[] = []
  const mastered: MasteredItem[] = []

  for (const template of plan.templates) {
    const state = states[String(template.id)]
    const round = nextRound(state)
    if (round === null) {
      if (state?.learnedDate) {
        mastered.push({ templateId: template.id, name: template.name, learnedDate: state.learnedDate })
      } else {
        unlearned.push({
          templateId: template.id,
          name: template.name,
          requirement: template.requirement,
          firstLearn: template.firstLearn,
        })
      }
      continue
    }
    const dueDate = reviewDueDate(state!.learnedDate, round)
    const item: ReviewItem = {
      templateId: template.id,
      name: template.name,
      requirement: template.requirement,
      round,
      dueDate,
      overdue: dueDate < today,
    }
    if (dueDate <= today) due.push(item)
    else upcoming.push(item)
  }

  const byDue = (a: ReviewItem, b: ReviewItem) =>
    a.dueDate.localeCompare(b.dueDate) || a.templateId - b.templateId
  due.sort(byDue)
  upcoming.sort(byDue)
  unlearned.sort((a, b) => a.templateId - b.templateId)
  mastered.sort((a, b) => a.templateId - b.templateId)

  return { due, upcoming, unlearned, mastered }
}
