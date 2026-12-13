import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Plan, PlanDay, PlanProblem } from '../types'

export interface PlanEntry {
  id: string
  enabled: boolean
  plan: Plan
}

interface PlansStore {
  plans: PlanEntry[]
  setEnabled: (id: string, enabled: boolean) => void
  addPlan: (plan: Plan) => string
  // 备份恢复：按原 id 合并写入，已存在的 id 保持不变，返回新增条数
  restorePlans: (entries: PlanEntry[]) => number
  removePlan: (id: string) => void
}

const newId = () =>
  `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

// 默认不带任何计划：用户导入自己的计划后才开始打卡
export const usePlansStore = create<PlansStore>()(
  persist(
    (set, get) => ({
      plans: [],
      setEnabled: (id, enabled) =>
        set((state) => ({
          plans: state.plans.map((entry) =>
            entry.id === id ? { ...entry, enabled } : entry,
          ),
        })),
      addPlan: (plan) => {
        const id = newId()
        set((state) => ({ plans: [...state.plans, { id, enabled: true, plan }] }))
        return id
      },
      restorePlans: (entries) => {
        const existing = new Set(get().plans.map((entry) => entry.id))
        const toAdd = entries.filter((entry) => !existing.has(entry.id))
        if (toAdd.length > 0) set((state) => ({ plans: [...state.plans, ...toAdd] }))
        return toAdd.length
      },
      removePlan: (id) =>
        set((state) => ({ plans: state.plans.filter((entry) => entry.id !== id) })),
    }),
    {
      name: 'kuibu-plans-v1',
      version: 2,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as { plans?: PlanEntry[] }
        // 1.4 及更早内置了一个样例计划（id 'builtin'），现在默认不带样例，升级时移除它
        if (version < 2 && Array.isArray(state.plans)) {
          return {
            ...state,
            plans: state.plans.filter((entry) => entry.id !== 'builtin'),
          } as unknown as PlansStore
        }
        return state as unknown as PlansStore
      },
    },
  ),
)

// store 的 action 里不能调 hook，用这个同步取全部计划
export function allPlanEntries(): PlanEntry[] {
  return usePlansStore.getState().plans
}

export interface PlanIndex {
  id: string
  enabled: boolean
  plan: Plan
  dayByDate: Map<string, PlanDay>
  problemById: Map<number | string, PlanProblem>
  months: string[]
  lists: string[]
}

export function indexPlan(entry: PlanEntry): PlanIndex {
  const lists: string[] = []
  for (const problem of entry.plan.problems) {
    if (!lists.includes(problem.list)) lists.push(problem.list)
  }
  return {
    id: entry.id,
    enabled: entry.enabled,
    plan: entry.plan,
    dayByDate: new Map(entry.plan.days.map((day) => [day.date, day])),
    problemById: new Map(entry.plan.problems.map((problem) => [problem.id, problem])),
    months: [...new Set(entry.plan.days.map((day) => day.date.slice(0, 7)))].sort(),
    lists,
  }
}

export interface PlansView {
  all: PlanIndex[]
  enabled: PlanIndex[]
  byId: Map<string, PlanIndex>
}

export function usePlans(): PlansView {
  const plans = usePlansStore((s) => s.plans)
  return useMemo(() => {
    const all = plans.map(indexPlan)
    return {
      all,
      enabled: all.filter((index) => index.enabled),
      byId: new Map(all.map((index) => [index.id, index])),
    }
  }, [plans])
}
