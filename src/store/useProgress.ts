import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Plan, PlanDay, ProblemStatus, WrongEntry } from '../types'
import { itemKey } from '../lib/progress'
import { REVIEW_OFFSETS } from '../lib/review'
import { todayIso } from '../lib/date'
import type { BackupState } from '../lib/backup'
import type { ReminderSettings } from '../lib/reminder'
import { allPlanEntries } from './usePlan'

export type Celebration = 'mascot' | 'trophy' | 'fireworks'

export const EMPTY_PROGRESS: BackupState = {
  itemDone: {},
  dayDone: {},
  problemStatus: {},
  dayNotes: {},
  templates: {},
  wrongBook: [],
}

// 进度按「计划」分开存：每个计划一份独立的打卡/勾选/错题数据
export function progressOf(
  byPlan: Record<string, BackupState>,
  planId: string,
): BackupState {
  return byPlan[planId] ?? EMPTY_PROGRESS
}

// 同一道题可能出现在多天（二刷），改状态时要一起处理。按计划对象身份缓存索引
const mapsCache = new Map<
  Plan,
  { dayByDate: Map<string, PlanDay>; itemKeysByProblem: Map<string, string[]> }
>()

function planMaps(plan: Plan) {
  let cached = mapsCache.get(plan)
  if (!cached) {
    const dayByDate = new Map(plan.days.map((day) => [day.date, day]))
    const itemKeysByProblem = new Map<string, string[]>()
    for (const day of plan.days) {
      day.items.forEach((item, index) => {
        if (item.problemId == null) return
        const key = String(item.problemId)
        const list = itemKeysByProblem.get(key) ?? []
        list.push(itemKey(day.date, index))
        itemKeysByProblem.set(key, list)
      })
    }
    cached = { dayByDate, itemKeysByProblem }
    mapsCache.set(plan, cached)
  }
  return cached
}

function planOf(planId: string): Plan | null {
  return allPlanEntries().find((entry) => entry.id === planId)?.plan ?? null
}

interface ProgressStore {
  byPlan: Record<string, BackupState>
  lastBackupAt: string
  theme: 'dark' | 'light'
  celebration: Celebration
  reminder: ReminderSettings
  onboardingDone: boolean
  setOnboardingDone: () => void
  toggleItem: (planId: string, date: string, index: number) => void
  checkIn: (planId: string, date: string, requiredIndexes: number[]) => void
  undoCheckIn: (planId: string, date: string) => void
  setProblemStatus: (planId: string, id: number | string, status: ProblemStatus) => void
  setDayNote: (planId: string, date: string, text: string) => void
  markTemplateLearned: (planId: string, id: number, date: string) => void
  toggleTemplateReview: (planId: string, id: number, round: number) => void
  resetTemplate: (planId: string, id: number) => void
  addWrong: (planId: string, code: string) => void
  updateWrong: (planId: string, id: string, patch: Partial<Pick<WrongEntry, 'code' | 'point' | 'stuck'>>) => void
  toggleWrongResolved: (planId: string, id: string) => void
  removeWrong: (planId: string, id: string) => void
  replaceByPlan: (byPlan: Record<string, BackupState>) => void
  removePlanProgress: (planId: string) => void
  markBackedUp: (at: string) => void
  setTheme: (theme: 'dark' | 'light') => void
  setCelebration: (celebration: Celebration) => void
  setReminder: (patch: Partial<ReminderSettings>) => void
}

export const useProgress = create<ProgressStore>()(
  persist(
    (set) => ({
      byPlan: {},
      lastBackupAt: '',
      theme: 'dark',
      celebration: 'mascot',
      reminder: { enabled: false, hour: 20, minute: 0 },
      onboardingDone: false,
      setOnboardingDone: () => set({ onboardingDone: true }),
      toggleItem: (planId, date, index) =>
        set((state) => {
          const plan = planOf(planId)
          if (!plan) return {}
          const prev = progressOf(state.byPlan, planId)
          const key = itemKey(date, index)
          const itemDone = { ...prev.itemDone }
          if (itemDone[key]) delete itemDone[key]
          else itemDone[key] = true
          const problemStatus = { ...prev.problemStatus }
          const problemId = planMaps(plan).dayByDate.get(date)?.items[index]?.problemId
          if (problemId != null) delete problemStatus[String(problemId)]
          return { byPlan: { ...state.byPlan, [planId]: { ...prev, itemDone, problemStatus } } }
        }),
      checkIn: (planId, date, requiredIndexes) =>
        set((state) => {
          const plan = planOf(planId)
          if (!plan) return {}
          const prev = progressOf(state.byPlan, planId)
          const itemDone = { ...prev.itemDone }
          const problemStatus = { ...prev.problemStatus }
          const items = planMaps(plan).dayByDate.get(date)?.items ?? []
          for (const index of requiredIndexes) {
            itemDone[itemKey(date, index)] = true
            const problemId = items[index]?.problemId
            if (problemId != null) delete problemStatus[String(problemId)]
          }
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: { ...prev, itemDone, problemStatus, dayDone: { ...prev.dayDone, [date]: true } },
            },
          }
        }),
      undoCheckIn: (planId, date) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          const dayDone = { ...prev.dayDone }
          delete dayDone[date]
          return { byPlan: { ...state.byPlan, [planId]: { ...prev, dayDone } } }
        }),
      setProblemStatus: (planId, id, status) =>
        set((state) => {
          const plan = planOf(planId)
          if (!plan) return {}
          const prev = progressOf(state.byPlan, planId)
          const key = String(id)
          const problemStatus = { ...prev.problemStatus }
          const itemDone = { ...prev.itemDone }
          if (status === 'todo') {
            delete problemStatus[key]
            for (const item of planMaps(plan).itemKeysByProblem.get(key) ?? []) delete itemDone[item]
          } else {
            problemStatus[key] = status
          }
          return { byPlan: { ...state.byPlan, [planId]: { ...prev, problemStatus, itemDone } } }
        }),
      setDayNote: (planId, date, text) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          const dayNotes = { ...prev.dayNotes }
          if (text.trim()) dayNotes[date] = text
          else delete dayNotes[date]
          return { byPlan: { ...state.byPlan, [planId]: { ...prev, dayNotes } } }
        }),
      markTemplateLearned: (planId, id, date) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          const key = String(id)
          const previous = prev.templates[key]
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: {
                ...prev,
                templates: {
                  ...prev.templates,
                  [key]: {
                    learnedDate: date,
                    reviews: previous?.reviews ?? REVIEW_OFFSETS.map(() => false),
                  },
                },
              },
            },
          }
        }),
      toggleTemplateReview: (planId, id, round) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          const key = String(id)
          const previous = prev.templates[key]
          if (!previous?.learnedDate) return {}
          const reviews = [...previous.reviews]
          reviews[round] = !reviews[round]
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: { ...prev, templates: { ...prev.templates, [key]: { ...previous, reviews } } },
            },
          }
        }),
      resetTemplate: (planId, id) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          const templates = { ...prev.templates }
          delete templates[String(id)]
          return { byPlan: { ...state.byPlan, [planId]: { ...prev, templates } } }
        }),
      addWrong: (planId, code) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: {
                ...prev,
                wrongBook: [
                  {
                    id: crypto.randomUUID(),
                    code,
                    point: '',
                    stuck: '',
                    createdAt: todayIso(),
                    resolved: false,
                  },
                  ...prev.wrongBook,
                ],
              },
            },
          }
        }),
      updateWrong: (planId, id, patch) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: {
                ...prev,
                wrongBook: prev.wrongBook.map((entry) =>
                  entry.id === id ? { ...entry, ...patch } : entry,
                ),
              },
            },
          }
        }),
      toggleWrongResolved: (planId, id) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: {
                ...prev,
                wrongBook: prev.wrongBook.map((entry) =>
                  entry.id === id ? { ...entry, resolved: !entry.resolved } : entry,
                ),
              },
            },
          }
        }),
      removeWrong: (planId, id) =>
        set((state) => {
          const prev = progressOf(state.byPlan, planId)
          return {
            byPlan: {
              ...state.byPlan,
              [planId]: { ...prev, wrongBook: prev.wrongBook.filter((entry) => entry.id !== id) },
            },
          }
        }),
      replaceByPlan: (byPlan) => set({ byPlan }),
      removePlanProgress: (planId) =>
        set((state) => {
          if (!(planId in state.byPlan)) return {}
          const byPlan = { ...state.byPlan }
          delete byPlan[planId]
          return { byPlan }
        }),
      markBackedUp: (at) => set({ lastBackupAt: at }),
      setTheme: (theme) => set({ theme }),
      setCelebration: (celebration) => set({ celebration }),
      setReminder: (patch) => set((state) => ({ reminder: { ...state.reminder, ...patch } })),
    }),
    {
      name: 'kuibu-progress-v1',
      version: 4,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Record<string, unknown>
        if (version >= 4) return state as unknown as ProgressStore
        // 旧版本是「单计划全局进度」，多计划模型下日期/条目对不上，按约定清空重来；
        // 主题、动画、提醒这些偏好保留
        return {
          byPlan: {},
          lastBackupAt: typeof state.lastBackupAt === 'string' ? state.lastBackupAt : '',
          theme: state.theme === 'light' ? 'light' : 'dark',
          celebration:
            state.celebration === 'trophy' || state.celebration === 'fireworks'
              ? state.celebration
              : 'mascot',
          reminder:
            typeof state.reminder === 'object' && state.reminder !== null
              ? (state.reminder as ReminderSettings)
              : { enabled: false, hour: 20, minute: 0 },
          onboardingDone: state.onboardingDone === true,
        } as unknown as ProgressStore
      },
    },
  ),
)
