import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { installStorage, normalizedSample } from './helpers'

let storage: Map<string, string>

beforeAll(() => {
  storage = installStorage()
})

// v1.5 起 store 默认为空：每个测试前清存档、重置模块，再播种样例计划
beforeEach(() => {
  storage.clear()
  vi.resetModules()
})

// 播种样例计划（14 天 Python 数据分析入门），返回动态计划 id。
// 注意：renderToStaticMarkup 走 useSyncExternalStore 的 getServerSnapshot，
// 而 zustand persist 把它固定成「创建时的初始状态」（v1.5 起是空计划），
// 之后 addPlan 并不会更新那份快照。这里把播种后的 plans 同步回初始状态对象，
// 静态渲染才能读到样例计划（等价于客户端渲染看到的 store）。
async function seedSamplePlan(): Promise<string> {
  const { usePlansStore } = await import('../src/store/usePlan')
  const id = usePlansStore.getState().addPlan(normalizedSample())
  usePlansStore.getInitialState().plans = usePlansStore.getState().plans
  return id
}

// 把时钟钉进样例计划区间（2027-02-01 ~ 2027-02-14）
function pinDate(iso: string) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
}

describe('页面渲染', () => {
  it('今日页渲染出任务与打卡按钮', async () => {
    // 钉到样例计划区间内的一天，今日页才有打卡按钮；examWindow 为空所以显示「距目标」
    pinDate('2027-02-05T12:00:00')
    try {
      await seedSamplePlan()
      const { Today } = await import('../src/pages/Today')
      const html = renderToStaticMarkup(<Today />)
      expect(html).toContain('完成打卡')
      expect(html).toContain('距目标')
      expect(html).not.toContain('距考试')
      expect(html).toContain('14 天 Python 数据分析入门')
      expect(html).toContain('函数与模块')
      expect(html).toContain('第一周 · 语法与工具')
      expect(html).toContain('练习：重构前三天的脚本，抽出公共函数')
      expect(html).toContain('今日复盘')
    } finally {
      vi.useRealTimers()
    }
  })

  it('今日页在计划区间外显示未开始、没有打卡按钮', async () => {
    pinDate('2026-12-12T12:00:00')
    try {
      await seedSamplePlan()
      const { Today } = await import('../src/pages/Today')
      const html = renderToStaticMarkup(<Today />)
      expect(html).toContain('未开始 · 2027-02-01 起')
      expect(html).not.toContain('完成打卡')
    } finally {
      vi.useRealTimers()
    }
  })

  it('进度页渲染出统计与阶段进度', async () => {
    pinDate('2027-02-05T12:00:00')
    try {
      await seedSamplePlan()
      const { Progress } = await import('../src/pages/Progress')
      const html = renderToStaticMarkup(<Progress onOpenDay={() => {}} />)
      expect(html).toContain('阶段进度')
      expect(html).toContain('已打卡')
      expect(html).toContain('落后')
      expect(html).toContain('第一周 · 语法与工具')
      expect(html).toContain('第二周 · pandas 实战')
      expect(html).toContain('错题本')
      expect(html).toContain('计划详情')
      expect(html).toContain('设置')
      expect(html).toContain('目标日 2027-02-14')
      expect(html).toContain('欠账清单')
    } finally {
      vi.useRealTimers()
    }
  })

  it('计划页渲染出月历与可折叠的阶段跳转分组', async () => {
    pinDate('2027-02-05T12:00:00')
    try {
      await seedSamplePlan()
      const { Calendar } = await import('../src/pages/Calendar')
      const html = renderToStaticMarkup(<Calendar />)
      expect(html).toContain('计划月历')
      expect(html).toContain('已打卡')
      expect(html).toContain('欠账')
      expect(html).toContain('按阶段跳转')
      // 每个计划一个可折叠分组，默认展开：标题 + 阶段数 + 各阶段跳转按钮
      expect(html).toContain('aria-expanded="true"')
      expect(html).toContain('14 天 Python 数据分析入门')
      expect(html).toContain('2 个阶段')
      expect(html).toContain('第一周 · 语法与工具')
      expect(html).toContain('第二周 · pandas 实战')
      expect(html).toContain('02-01 ~ 02-07 · 7 天')
      expect(html).toContain('本月已打卡 0/14 天')
      expect(html).toContain('完成打卡')
    } finally {
      vi.useRealTimers()
    }
  })

  it('题单页渲染出筛选与题目状态按钮', async () => {
    pinDate('2027-02-05T12:00:00')
    try {
      await seedSamplePlan()
      const { Problems } = await import('../src/pages/Problems')
      const html = renderToStaticMarkup(<Problems />)
      expect(html).toContain('搜索题号或标题')
      expect(html).toContain('语法')
      expect(html).toContain('pandas')
      expect(html).toContain('只看选做')
      expect(html).toContain('练习 1')
      expect(html).toContain('温度换算器')
      expect(html).toContain('跳过')
      expect(html).toContain('AC 0/13')
      expect(html).toContain('共 13 题')
    } finally {
      vi.useRealTimers()
    }
  })

  it('模板页渲染出复习队列与标记学会', async () => {
    pinDate('2027-02-05T12:00:00')
    try {
      await seedSamplePlan()
      const { Templates } = await import('../src/pages/Templates')
      const html = renderToStaticMarkup(<Templates />)
      expect(html).toContain('今日待复习')
      expect(html).toContain('待学会 4')
      expect(html).toContain('标记学会')
      expect(html).toContain('列表推导式')
      expect(html).toContain('字典计数套路')
      expect(html).toContain('groupby + agg 组合')
      expect(html).toContain('matplotlib 三件套')
    } finally {
      vi.useRealTimers()
    }
  })
})
