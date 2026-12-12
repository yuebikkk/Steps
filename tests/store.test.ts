import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BackupState } from '../src/lib/backup'
import { installStorage, normalizedSample } from './helpers'

function emptyState(): BackupState {
  return { itemDone: {}, dayDone: {}, problemStatus: {}, dayNotes: {}, templates: {}, wrongBook: [] }
}

// 重新加载 useProgress / usePlan 两个 store（persist 会从 localStorage 重新水合，默认无计划）
async function freshStore() {
  vi.resetModules()
  const progress = await import('../src/store/useProgress')
  const planMod = await import('../src/store/usePlan')
  return {
    useProgress: progress.useProgress,
    progressOf: progress.progressOf,
    EMPTY_PROGRESS: progress.EMPTY_PROGRESS,
    usePlansStore: planMod.usePlansStore,
    indexPlan: planMod.indexPlan,
  }
}

// v1.5 起默认不带任何计划，需要进度的测试先播种样例计划并拿到动态 id
async function seededStore() {
  const fresh = await freshStore()
  const planId = fresh.usePlansStore.getState().addPlan(normalizedSample())
  return { ...fresh, planId }
}

// 取某个计划当前落盘的进度
function savedPlan(storage: Map<string, string>, planId: string): BackupState | undefined {
  const saved = JSON.parse(storage.get('kuibu-progress-v1') ?? '{}')
  return saved.state?.byPlan?.[planId]
}

describe('多计划打卡存储', () => {
  let storage: Map<string, string>

  beforeEach(() => {
    storage = installStorage()
  })

  it('首次启动进度为空，也不带任何计划', async () => {
    const { useProgress, progressOf, EMPTY_PROGRESS, usePlansStore } = await freshStore()
    expect(useProgress.getState().byPlan).toEqual({})
    expect(useProgress.getState().onboardingDone).toBe(false)
    expect(progressOf(useProgress.getState().byPlan, 'anything')).toBe(EMPTY_PROGRESS)
    expect(usePlansStore.getState().plans).toEqual([])
  })

  it('indexPlan 能按日期与题目 id 建索引', async () => {
    const { usePlansStore, indexPlan, planId } = await seededStore()
    const entry = usePlansStore.getState().plans[0]
    expect(entry.id).toBe(planId)
    expect(entry.id).toMatch(/^p-/)
    const index = indexPlan(entry)
    expect(index.enabled).toBe(true)
    expect(index.plan.meta.title).toBe('14 天 Python 数据分析入门')
    expect(index.months).toEqual(['2027-02'])
    expect(index.lists).toEqual(['语法', 'pandas'])
    expect(index.dayByDate.size).toBe(14)
    expect(index.dayByDate.get('2027-02-02')?.topic).toBe('变量、类型与运算')
    expect(index.problemById.get('py-01')?.code).toBe('练习 1')
  })

  it('计划可增删、可切换显示，任何计划都能删除', async () => {
    const { usePlansStore } = await freshStore()
    const sample = normalizedSample()

    const id1 = usePlansStore.getState().addPlan(sample)
    const id2 = usePlansStore.getState().addPlan(sample)
    expect(id1).toMatch(/^p-/)
    expect(id2).not.toBe(id1)
    expect(usePlansStore.getState().plans).toHaveLength(2)

    usePlansStore.getState().setEnabled(id1, false)
    expect(usePlansStore.getState().plans.find((e) => e.id === id1)?.enabled).toBe(false)
    expect(usePlansStore.getState().plans.find((e) => e.id === id2)?.enabled).toBe(true)

    // 没有内置保护，任何计划都能删
    usePlansStore.getState().removePlan(id1)
    expect(usePlansStore.getState().plans.map((e) => e.id)).toEqual([id2])
    usePlansStore.getState().removePlan(id2)
    expect(usePlansStore.getState().plans).toEqual([])
  })

  it('打卡后写入本地存储，重启（重新加载模块）后仍在', async () => {
    const first = await seededStore()
    const { planId } = first
    first.useProgress.getState().checkIn(planId, '2027-02-02', [0, 1, 2])
    const prog = first.progressOf(first.useProgress.getState().byPlan, planId)
    expect(prog.dayDone['2027-02-02']).toBe(true)
    expect(prog.itemDone['2027-02-02#1']).toBe(true)

    const saved = savedPlan(storage, planId)
    expect(saved?.dayDone['2027-02-02']).toBe(true)
    expect(saved?.itemDone['2027-02-02#2']).toBe(true)

    const second = await freshStore()
    // 计划存档也水合回来了，同一个 id 下进度还在
    expect(second.usePlansStore.getState().plans.map((e) => e.id)).toEqual([planId])
    const reloaded = second.progressOf(second.useProgress.getState().byPlan, planId)
    expect(reloaded.dayDone['2027-02-02']).toBe(true)
    expect(reloaded.itemDone['2027-02-02#0']).toBe(true)
  })

  it('撤销打卡只清当天打卡标记，保留条目勾选', async () => {
    const { useProgress, progressOf, planId } = await seededStore()
    useProgress.getState().checkIn(planId, '2027-02-03', [0])
    useProgress.getState().undoCheckIn(planId, '2027-02-03')
    let prog = progressOf(useProgress.getState().byPlan, planId)
    expect(prog.dayDone['2027-02-03']).toBeUndefined()
    expect(prog.itemDone['2027-02-03#0']).toBe(true)

    const second = await freshStore()
    prog = second.progressOf(second.useProgress.getState().byPlan, planId)
    expect(prog.dayDone['2027-02-03']).toBeUndefined()
    expect(prog.itemDone['2027-02-03#0']).toBe(true)
  })

  it('条目勾选可来回切换并落盘', async () => {
    const { useProgress, progressOf, planId } = await seededStore()
    useProgress.getState().toggleItem(planId, '2027-02-01', 2)
    expect(progressOf(useProgress.getState().byPlan, planId).itemDone['2027-02-01#2']).toBe(true)
    expect(savedPlan(storage, planId)?.itemDone['2027-02-01#2']).toBe(true)

    const second = await freshStore()
    expect(second.progressOf(second.useProgress.getState().byPlan, planId).itemDone['2027-02-01#2']).toBe(true)

    second.useProgress.getState().toggleItem(planId, '2027-02-01', 2)
    expect(second.progressOf(second.useProgress.getState().byPlan, planId).itemDone['2027-02-01#2']).toBeUndefined()
  })

  it('题单手动标 AC / 跳过，改回未做会清掉相关天的勾选', async () => {
    const { useProgress, progressOf, planId } = await seededStore()
    useProgress.getState().setProblemStatus(planId, 'py-01', 'skip')
    expect(progressOf(useProgress.getState().byPlan, planId).problemStatus['py-01']).toBe('skip')

    useProgress.getState().setProblemStatus(planId, 'py-01', 'ac')
    expect(progressOf(useProgress.getState().byPlan, planId).problemStatus['py-01']).toBe('ac')

    // py-01 挂在 2027-02-02 第 2 条（index 1），改回未做时勾选一起清掉
    useProgress.getState().toggleItem(planId, '2027-02-02', 1)
    expect(progressOf(useProgress.getState().byPlan, planId).itemDone['2027-02-02#1']).toBe(true)
    useProgress.getState().setProblemStatus(planId, 'py-01', 'todo')
    const prog = progressOf(useProgress.getState().byPlan, planId)
    expect(prog.problemStatus['py-01']).toBeUndefined()
    expect(prog.itemDone['2027-02-02#1']).toBeUndefined()
  })

  it('模板标记学会后四轮打勾可落盘，重置后清空', async () => {
    const { useProgress, progressOf, planId } = await seededStore()
    useProgress.getState().markTemplateLearned(planId, 1, '2027-02-03')
    useProgress.getState().toggleTemplateReview(planId, 1, 0)
    expect(progressOf(useProgress.getState().byPlan, planId).templates['1']).toEqual({
      learnedDate: '2027-02-03',
      reviews: [true, false, false, false],
    })

    // 没学过的模板打勾无效
    useProgress.getState().toggleTemplateReview(planId, 2, 0)
    expect(progressOf(useProgress.getState().byPlan, planId).templates['2']).toBeUndefined()

    const second = await freshStore()
    expect(second.progressOf(second.useProgress.getState().byPlan, planId).templates['1'].reviews[0]).toBe(true)
    second.useProgress.getState().resetTemplate(planId, 1)
    expect(second.progressOf(second.useProgress.getState().byPlan, planId).templates['1']).toBeUndefined()
  })

  it('错题本可增改、标记解决、删除', async () => {
    const { useProgress, progressOf, planId } = await seededStore()
    useProgress.getState().addWrong(planId, '练习 1')
    const entry = progressOf(useProgress.getState().byPlan, planId).wrongBook[0]
    expect(entry.code).toBe('练习 1')
    expect(entry.resolved).toBe(false)
    expect(entry.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    useProgress.getState().updateWrong(planId, entry.id, { point: '类型转换', stuck: '浮点比较写错' })
    useProgress.getState().toggleWrongResolved(planId, entry.id)
    const updated = progressOf(useProgress.getState().byPlan, planId).wrongBook[0]
    expect(updated.point).toBe('类型转换')
    expect(updated.stuck).toBe('浮点比较写错')
    expect(updated.resolved).toBe(true)

    const second = await freshStore()
    expect(second.progressOf(second.useProgress.getState().byPlan, planId).wrongBook[0].stuck).toBe('浮点比较写错')
    second.useProgress.getState().removeWrong(planId, entry.id)
    expect(second.progressOf(second.useProgress.getState().byPlan, planId).wrongBook).toHaveLength(0)
  })

  it('每日复盘备注写入后可清空', async () => {
    const { useProgress, progressOf, planId } = await seededStore()
    useProgress.getState().setDayNote(planId, '2027-02-06', 'encoding 参数还不太熟')
    expect(progressOf(useProgress.getState().byPlan, planId).dayNotes['2027-02-06']).toBe('encoding 参数还不太熟')
    useProgress.getState().setDayNote(planId, '2027-02-06', '   ')
    expect(progressOf(useProgress.getState().byPlan, planId).dayNotes['2027-02-06']).toBeUndefined()
  })

  it('不存在的计划 id 上打卡 / 勾选是空操作', async () => {
    const { useProgress } = await freshStore()
    useProgress.getState().checkIn('ghost', '2027-02-02', [0])
    useProgress.getState().toggleItem('ghost', '2027-02-02', 0)
    useProgress.getState().setProblemStatus('ghost', 'py-01', 'ac')
    expect(useProgress.getState().byPlan).toEqual({})
  })

  it('整体替换 byPlan、按计划删除进度', async () => {
    const { useProgress, planId } = await seededStore()
    const fixture: Record<string, BackupState> = {
      [planId]: { ...emptyState(), dayDone: { '2027-02-02': true } },
      'p-extra': { ...emptyState(), dayDone: { '2027-03-01': true } },
    }
    useProgress.getState().replaceByPlan(fixture)
    expect(useProgress.getState().byPlan).toEqual(fixture)
    expect(savedPlan(storage, 'p-extra')?.dayDone['2027-03-01']).toBe(true)

    useProgress.getState().removePlanProgress('p-extra')
    expect(useProgress.getState().byPlan['p-extra']).toBeUndefined()
    expect(useProgress.getState().byPlan[planId].dayDone['2027-02-02']).toBe(true)

    // 删不存在的计划不报错
    useProgress.getState().removePlanProgress('nope')
    expect(useProgress.getState().byPlan[planId]).toBeTruthy()
  })

  it('主题、动画、提醒与备份时间落盘', async () => {
    const first = await freshStore()
    first.useProgress.getState().setTheme('light')
    first.useProgress.getState().setCelebration('fireworks')
    first.useProgress.getState().setReminder({ enabled: true, hour: 21, minute: 30 })
    first.useProgress.getState().markBackedUp('2027-02-05T10:00:00.000Z')
    first.useProgress.getState().setOnboardingDone()

    const second = await freshStore()
    const state = second.useProgress.getState()
    expect(state.theme).toBe('light')
    expect(state.celebration).toBe('fireworks')
    expect(state.reminder).toEqual({ enabled: true, hour: 21, minute: 30 })
    expect(state.lastBackupAt).toBe('2027-02-05T10:00:00.000Z')
    expect(state.onboardingDone).toBe(true)
    const saved = JSON.parse(storage.get('kuibu-progress-v1') ?? '{}')
    expect(saved.version).toBe(4)
  })

  it('旧版本单计划存档升级后进度清空重来，但保留偏好设置', async () => {
    storage.set(
      'kuibu-progress-v1',
      JSON.stringify({
        state: {
          itemDone: { '2026-12-12#0': true },
          dayDone: { '2026-12-12': true },
          theme: 'light',
          celebration: 'trophy',
          reminder: { enabled: true, hour: 8, minute: 15 },
          lastBackupAt: '2026-12-12T10:00:00.000Z',
          onboardingDone: true,
        },
        version: 1,
      }),
    )
    const { useProgress } = await freshStore()
    const state = useProgress.getState()
    expect(state.byPlan).toEqual({})
    expect(state.theme).toBe('light')
    expect(state.celebration).toBe('trophy')
    expect(state.reminder).toEqual({ enabled: true, hour: 8, minute: 15 })
    expect(state.lastBackupAt).toBe('2026-12-12T10:00:00.000Z')
    expect(state.onboardingDone).toBe(true)
  })

  it('旧版内置样例计划（id builtin）在计划存档 v2 迁移时被移除', async () => {
    const sample = normalizedSample()
    storage.set(
      'kuibu-plans-v1',
      JSON.stringify({
        state: {
          plans: [
            { id: 'builtin', enabled: true, plan: sample },
            { id: 'p-x', enabled: true, plan: sample },
          ],
        },
        version: 1,
      }),
    )
    const { usePlansStore } = await freshStore()
    const plans = usePlansStore.getState().plans
    expect(plans.map((entry) => entry.id)).toEqual(['p-x'])
    expect(plans[0].plan.meta.title).toBe('14 天 Python 数据分析入门')
  })
})
