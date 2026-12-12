import type { Plan, PlanDay, ProblemStatus, TemplateState } from '../types'
import { addDays, diffDays } from './date'

export interface ProgressState {
  itemDone: Record<string, boolean>
  dayDone: Record<string, boolean>
  problemStatus?: Record<string, ProblemStatus>
  dayNotes?: Record<string, string>
  templates?: Record<string, TemplateState>
}

export const itemKey = (date: string, index: number) => `${date}#${index}`

export function isItemDone(state: ProgressState, date: string, index: number): boolean {
  return state.itemDone[itemKey(date, index)] === true
}

export interface DayProgress {
  required: number
  requiredDone: number
  optional: number
  optionalDone: number
  allRequiredDone: boolean
  requiredIndexes: number[]
}

export function dayProgress(day: PlanDay, state: ProgressState): DayProgress {
  let required = 0
  let requiredDone = 0
  let optional = 0
  let optionalDone = 0
  const requiredIndexes: number[] = []

  day.items.forEach((item, index) => {
    const done = isItemDone(state, day.date, index)
    if (item.optional) {
      optional += 1
      if (done) optionalDone += 1
      return
    }
    required += 1
    requiredIndexes.push(index)
    if (done) requiredDone += 1
  })

  return {
    required,
    requiredDone,
    optional,
    optionalDone,
    allRequiredDone: required > 0 && requiredDone === required,
    requiredIndexes,
  }
}

// 勾选过任意一天的条目就算 AC；题单页可以手动改成 跳过 / AC / 未做 覆盖它
export function checkedProblemIds(plan: Plan, state: ProgressState): Set<number | string> {
  const checked = new Set<number | string>()
  for (const day of plan.days) {
    day.items.forEach((item, index) => {
      if (item.problemId == null) return
      if (isItemDone(state, day.date, index)) checked.add(item.problemId)
    })
  }
  return checked
}

export function problemStatusOf(
  state: ProgressState,
  checked: Set<number | string>,
  id: number | string,
): ProblemStatus {
  const override = state.problemStatus?.[String(id)]
  if (override) return override
  return checked.has(id) ? 'ac' : 'todo'
}

export function doneProblemIds(plan: Plan, state: ProgressState): Set<number | string> {
  const checked = checkedProblemIds(plan, state)
  const done = new Set<number | string>()
  for (const problem of plan.problems) {
    if (problemStatusOf(state, checked, problem.id) === 'ac') done.add(problem.id)
  }
  return done
}

export interface PhaseStat {
  name: string
  total: number
  due: number
  done: number
}

export interface Summary {
  today: string
  totalDays: number
  dueDays: number
  doneDays: number
  behind: number
  streak: number
  problemTotal: number
  problemDone: number
  daysToExam: number
  phaseStats: PhaseStat[]
  recent: { date: string; done: boolean }[]
}

export function summarize(plan: Plan, state: ProgressState, today: string): Summary {
  // 今天还没过完，不算欠账；只有今天之前的日子才计入应完成与落后
  const due = plan.days.filter((d) => d.date < today)
  const doneDue = due.filter((d) => state.dayDone[d.date])
  const doneDays = plan.days.filter((d) => state.dayDone[d.date]).length

  let streak = 0
  let cursor = state.dayDone[today] ? today : addDays(today, -1)
  while (state.dayDone[cursor]) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  const canonical = plan.problems.filter((p) => p.list !== '补充')
  const done = doneProblemIds(plan, state)

  const phaseStats = plan.phases.map((phase) => {
    const inPhase = plan.days.filter((d) => d.date >= phase.start && d.date <= phase.end)
    return {
      name: phase.name,
      total: inPhase.length,
      due: inPhase.filter((d) => d.date < today).length,
      done: inPhase.filter((d) => state.dayDone[d.date]).length,
    }
  })

  return {
    today,
    totalDays: plan.days.length,
    dueDays: due.length,
    doneDays,
    behind: due.length - doneDue.length,
    streak,
    problemTotal: canonical.length,
    problemDone: canonical.filter((p) => done.has(p.id)).length,
    daysToExam: diffDays(today, plan.meta.examDate),
    phaseStats,
    recent: plan.days
      .filter((d) => d.date <= today)
      .slice(-14)
      .map((d) => ({ date: d.date, done: state.dayDone[d.date] === true })),
  }
}
