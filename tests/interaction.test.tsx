// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Plan } from '../src/types'
import { normalizedSample, planFrom } from './helpers'

type ProgressMod = typeof import('../src/store/useProgress')

let container: HTMLDivElement | null = null
let root: { unmount: () => void } | null = null
let act: (cb: () => Promise<void>) => Promise<void>

// 把时钟钉进样例计划区间（2027-02-01 ~ 2027-02-14），否则今日页显示「未开始」没有打卡按钮
const TODAY = '2027-02-05'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-02-05T12:00:00'))
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  // jsdom 未实现 scrollIntoView，教程高亮测量时会用到，补一个空实现
  Element.prototype.scrollIntoView = () => {}
})

afterEach(async () => {
  if (root) {
    const current = root
    await act(async () => current.unmount())
    root = null
  }
  container?.remove()
  container = null
  vi.useRealTimers()
})

interface MountOptions {
  // v1.5 新增首跑教程：默认先标记 onboardingDone，避免弹窗盖住页面
  dismissTutorial?: boolean
  // 默认播种规范化后的样例计划；传 null 表示空启动
  plan?: Plan | null
  // 在挂载 App 前对刚播种的 store 做额外操作（此时 planId 已知）
  beforeMount?: (ctx: { useProgress: ProgressMod['useProgress']; planId: string | null }) => void
}

// 重置模块 → 播种 store（教程已完成 + 样例计划）→ 挂载 App，返回动态计划 id
async function mountApp(options: MountOptions = {}) {
  const { dismissTutorial = true, plan = normalizedSample(), beforeMount } = options
  vi.resetModules()
  const React = await import('react')
  const { createRoot } = await import('react-dom/client')
  const progressMod = await import('../src/store/useProgress')
  const planMod = await import('../src/store/usePlan')
  if (dismissTutorial) progressMod.useProgress.getState().setOnboardingDone()
  let planId: string | null = null
  if (plan) planId = planMod.usePlansStore.getState().addPlan(plan)
  beforeMount?.({ useProgress: progressMod.useProgress, planId })
  const { default: App } = await import('../src/App')
  act = React.act as unknown as typeof act
  container = document.createElement('div')
  document.body.appendChild(container)
  const instance = createRoot(container)
  root = instance
  await act(async () => {
    instance.render(React.createElement(App))
  })
  return {
    scope: container,
    planId,
    useProgress: progressMod.useProgress,
    usePlansStore: planMod.usePlansStore,
  }
}

function buttons(scope: HTMLElement) {
  return [...scope.querySelectorAll('button')]
}

function byText(scope: HTMLElement, text: string) {
  const found = buttons(scope).find((b) => b.textContent?.trim() === text)
  if (!found) throw new Error(`找不到按钮：${text}`)
  return found
}

function byLabel(scope: HTMLElement, label: string) {
  const found = scope.querySelector(`[aria-label="${label}"]`)
  if (!found) throw new Error(`找不到元素：${label}`)
  return found as HTMLElement
}

function byLabelPrefix(scope: HTMLElement, prefix: string) {
  const found = scope.querySelector(`[aria-label^="${prefix}"]`)
  if (!found) throw new Error(`找不到元素：${prefix}`)
  return found as HTMLElement
}

async function click(element: Element) {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function pickFile(label: string, text: string, name: string) {
  if (!container) throw new Error('App 还没挂载')
  const input = container.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement
  const file = new File([text], name, { type: 'application/json' })
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

function saved() {
  return JSON.parse(localStorage.getItem('kuibu-progress-v1') ?? '{}')
}

// 进度按计划 id 分开落盘，id 是 addPlan 返回的动态 id
function savedPlan(planId: string) {
  return saved().state.byPlan[planId]
}

describe('界面交互', () => {
  it('今日页点完成打卡后落盘，并可撤销', async () => {
    const { scope, planId } = await mountApp()
    const id = planId!
    expect(scope.textContent).toContain('14 天 Python 数据分析入门')

    await click(byText(scope, '完成打卡'))
    expect(byText(scope, '撤销打卡')).toBeTruthy()
    expect(savedPlan(id).dayDone[TODAY]).toBe(true)
    // 必做条目被一起勾上（2027-02-05 有 2 条必做）
    expect(savedPlan(id).itemDone[`${TODAY}#0`]).toBe(true)
    expect(savedPlan(id).itemDone[`${TODAY}#1`]).toBe(true)

    await click(byText(scope, '撤销打卡'))
    expect(byText(scope, '完成打卡')).toBeTruthy()
    expect(savedPlan(id).dayDone[TODAY]).toBeUndefined()
    expect(savedPlan(id).itemDone[`${TODAY}#0`]).toBe(true)
  })

  it('计划月历里选中过去的日子可以补卡、撤销', async () => {
    const { scope, planId } = await mountApp()
    const id = planId!
    await click(byText(scope, '计划'))
    expect(scope.textContent).toContain('计划月历')
    expect(scope.textContent).toContain('本月已打卡 0/14 天')

    await click(byLabelPrefix(scope, '2月2日'))
    await click(byText(scope, '补卡'))
    expect(savedPlan(id).dayDone['2027-02-02']).toBe(true)
    expect(scope.textContent).toContain('本月已打卡 1/14 天')

    await click(byText(scope, '撤销打卡'))
    expect(savedPlan(id).dayDone['2027-02-02']).toBeUndefined()

    await click(byText(scope, '补卡'))
    expect(savedPlan(id).dayDone['2027-02-02']).toBe(true)
    expect(byText(scope, '撤销打卡')).toBeTruthy()
  })

  it('计划页的按阶段跳转分组可以按计划折叠、展开', async () => {
    const { scope } = await mountApp()
    await click(byText(scope, '计划'))
    expect(scope.textContent).toContain('按阶段跳转')

    const toggle = buttons(scope).find(
      (b) =>
        b.textContent?.includes('14 天 Python 数据分析入门') &&
        b.textContent?.includes('2 个阶段'),
    )
    expect(toggle).toBeTruthy()
    expect(toggle!.getAttribute('aria-expanded')).toBe('true')
    // 默认展开：阶段跳转按钮可见
    expect(scope.textContent).toContain('第一周 · 语法与工具')
    expect(scope.textContent).toContain('02-01 ~ 02-07 · 7 天')

    await click(toggle!)
    expect(toggle!.getAttribute('aria-expanded')).toBe('false')
    expect(scope.textContent).not.toContain('02-01 ~ 02-07 · 7 天')
    expect(scope.textContent).not.toContain('第二周 · pandas 实战')

    await click(toggle!)
    expect(toggle!.getAttribute('aria-expanded')).toBe('true')
    expect(scope.textContent).toContain('02-01 ~ 02-07 · 7 天')
    expect(scope.textContent).toContain('第二周 · pandas 实战')
  })

  it('题单页可搜索、按题单筛选并手动改状态', async () => {
    const { scope, planId } = await mountApp()
    const id = planId!
    await click(byText(scope, '题单'))
    expect(scope.textContent).toContain('练习 1')
    expect(scope.textContent).toContain('温度换算器')
    expect(scope.textContent).toContain('AC 0/13')

    await type(scope.querySelector('input[aria-label="搜索题目"]') as HTMLInputElement, '温度')
    expect(scope.textContent).toContain('共 1 题')
    const row = scope.querySelector('article') as HTMLElement

    await click(byText(row, 'AC'))
    expect(savedPlan(id).problemStatus['py-01']).toBe('ac')
    expect(scope.textContent).toContain('AC 1/13')

    await click(byText(row, '未做'))
    expect(savedPlan(id).problemStatus['py-01']).toBeUndefined()
    expect(scope.textContent).toContain('AC 0/13')

    await type(scope.querySelector('input[aria-label="搜索题目"]') as HTMLInputElement, '')
    expect(scope.textContent).toContain('共 13 题')
    await click(byText(scope, '语法'))
    expect(scope.textContent).toContain('共 8 题')
    await click(byText(scope, 'pandas'))
    expect(scope.textContent).toContain('共 5 题')
    expect(scope.textContent).toContain('实战 1')
  })

  it('模板页标记学会后进入后续复习队列，撤销学会回到待学会', async () => {
    const { scope, planId } = await mountApp()
    const id = planId!
    await click(byText(scope, '模板'))
    expect(scope.textContent).toContain('今日待复习 0')
    expect(scope.textContent).toContain('待学会 4')

    const markButtons = buttons(scope).filter((b) => b.textContent?.trim() === '标记学会')
    expect(markButtons.length).toBe(4)
    await click(markButtons[0])

    expect(savedPlan(id).templates['1'].learnedDate).toBe(TODAY)
    expect(scope.textContent).toContain('后续复习')
    expect(scope.textContent).toContain('第 1 轮')
    expect(scope.textContent).toContain('待学会 3')

    // 后续复习卡片上可以撤销学会，模板回到待学会
    const undo = buttons(scope).find((b) => b.textContent?.trim() === '撤销学会')
    expect(undo).toBeTruthy()
    await click(undo!)
    expect(savedPlan(id).templates['1']).toBeUndefined()
    expect(scope.textContent).toContain('待学会 4')
    expect(scope.textContent).not.toContain('后续复习')
  })

  it('今日页列出今天到期的模板复习', async () => {
    // 先学会「列表推导式」（+2 天后到期，正好是钉住的今天）
    const { scope } = await mountApp({
      beforeMount: ({ useProgress, planId }) => {
        useProgress.getState().markTemplateLearned(planId!, 1, '2027-02-03')
      },
    })
    expect(scope.textContent).toContain('今天到期的模板复习')
    expect(scope.textContent).toContain('列表推导式')
    expect(scope.textContent).toContain('第 1 轮')
  })

  it('进度页错题本可新增、填写考点并标记解决', async () => {
    const { scope, planId } = await mountApp()
    const id = planId!
    await click(byText(scope, '进度'))
    await click(byText(scope, '错题本'))
    expect(scope.textContent).toContain('未解决 0')

    await type(scope.querySelector('input[aria-label="新增错题题号"]') as HTMLInputElement, '练习 3')
    await click(byLabel(scope, '添加错题'))
    expect(scope.textContent).toContain('未解决 1')
    expect(scope.querySelector('input[aria-label="题号"]')).toBeTruthy()

    await type(scope.querySelector('input[aria-label="考点"]') as HTMLInputElement, '字典计数')
    expect(savedPlan(id).wrongBook[0].point).toBe('字典计数')

    await click(byLabel(scope, '标记已解决'))
    expect(scope.textContent).toContain('没有未解决的错题')

    await click(byText(scope, '只看未解决'))
    expect(scope.querySelector('input[aria-label="题号"]')).toBeTruthy()
  })

  it('进度页可切到计划详情与设置，并切换浅色主题', async () => {
    const { scope } = await mountApp()
    await click(byText(scope, '进度'))
    await click(byText(scope, '计划详情'))
    expect(scope.textContent).toContain('阶段目标与验收')
    expect(scope.textContent).toContain('2027-02-14')
    expect(scope.textContent).toContain('第一周 · 语法与工具')
    expect(scope.textContent).toContain('计划区间 2027-02-01 ~ 2027-02-14')

    await click(byText(scope, '设置'))
    expect(scope.textContent).toContain('学习计划')
    expect(scope.textContent).toContain('导出备份')
    expect(scope.textContent).toContain('每日提醒')

    await click(byText(scope, '浅色'))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(saved().state.theme).toBe('light')

    await click(byText(scope, '深色'))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(saved().state.theme).toBe('dark')
  })

  it('可以换打卡动画，选择会落盘', async () => {
    const { scope } = await mountApp()
    await click(byText(scope, '进度'))
    await click(byText(scope, '设置'))
    const pick = async (key: string) => {
      const button = scope.querySelector(`button[aria-label="打卡动画：${key}"]`) as HTMLElement
      expect(button).toBeTruthy()
      await click(button)
      expect(saved().state.celebration).toBe(
        key === '烟花' ? 'fireworks' : key === '奖杯' ? 'trophy' : 'mascot',
      )
    }
    await pick('烟花')
    await pick('奖杯')
    await pick('小步')
  })

  it('导入计划文件会作为新计划并存，原计划还在，多计划出现下拉选择器', async () => {
    const { scope, planId, usePlansStore } = await mountApp()
    await click(byText(scope, '进度'))
    await click(byText(scope, '设置'))
    expect(usePlansStore.getState().plans).toHaveLength(1)

    await pickFile(
      '选择计划文件',
      JSON.stringify({
        app: 'kuibu-plan',
        version: 1,
        meta: { title: '7 天阅读计划' },
        days: [
          { date: '2027-03-02', topic: '第二章', items: [{ title: '读 30 页' }] },
          { date: '2027-03-01', topic: '第一章', items: [{ title: '读 30 页' }] },
        ],
      }),
      'plan.json',
    )

    expect(scope.textContent).toContain('导入为新计划')
    expect(scope.textContent).toContain('7 天阅读计划')
    expect(scope.textContent).toContain('2 天 · 2027-03-01 ~ 2027-03-02')
    expect(scope.textContent).toContain('并存')

    await click(byText(scope, '确认导入'))

    const plans = usePlansStore.getState().plans
    expect(plans).toHaveLength(2)
    expect(plans[0].id).toBe(planId)
    expect(plans[0].plan.meta.title).toBe('14 天 Python 数据分析入门')
    expect(plans[1].plan.meta.title).toBe('7 天阅读计划')
    expect(scope.textContent).toContain('已导入「7 天阅读计划」，和其他计划并存')

    // 两个计划都显示时，进度页顶部出现自绘的计划选择器
    // （题单/模板页只列有题目/复习项的计划，这里的新计划两者都没有）
    await click(byText(scope, '进度'))
    const toggle = scope.querySelector('button[aria-label="选择计划"]') as HTMLButtonElement
    expect(toggle).toBeTruthy()
    expect(toggle.textContent).toContain('14 天 Python 数据分析入门')
    await click(toggle)
    const optionTexts = [...scope.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim())
    expect(optionTexts).toEqual(['14 天 Python 数据分析入门', '7 天阅读计划'])
  })

  it('导入备份先给覆盖确认，确认后计划与进度都被恢复', async () => {
    const { scope, usePlansStore } = await mountApp()
    const { serializeBackup } = await import('../src/lib/backup')
    const { normalizedSample } = await import('./helpers')
    await click(byText(scope, '进度'))
    await click(byText(scope, '设置'))

    const fixture = {
      'p-fix': {
        itemDone: {},
        dayDone: { '2027-02-02': true },
        problemStatus: {},
        dayNotes: {},
        templates: {},
        wrongBook: [],
      },
    }
    await pickFile(
      '选择备份文件',
      serializeBackup(fixture, '2027-02-04T09:00:00.000Z', [
        { id: 'p-fix', enabled: true, plan: normalizedSample() },
      ]),
      'kuibu-backup.json',
    )

    expect(scope.textContent).toContain('导入会恢复备份中的计划，并覆盖当前进度')
    expect(scope.textContent).toContain('1 个计划')
    expect(scope.textContent).toContain('打卡 1 天')

    await click(byText(scope, '确认导入'))
    expect(saved().state.byPlan).toEqual(fixture)
    expect(usePlansStore.getState().plans.map((entry) => entry.id)).toContain('p-fix')
    expect(scope.textContent).toContain('已导入')
  })

  it('欠账清单点去补卡会跳到月历', async () => {
    const { scope } = await mountApp()
    await click(byText(scope, '进度'))
    expect(scope.textContent).toContain('欠账清单 4 天')
    const debt = buttons(scope).find((b) => b.textContent?.includes('去补卡'))
    expect(debt).toBeTruthy()
    await click(debt as HTMLElement)
    expect(scope.textContent).toContain('计划月历')
  })

  it('底部导航始终有五个页签，哪怕计划没有题目和复习项', async () => {
    const plain = planFrom({
      app: 'kuibu-plan',
      version: 1,
      meta: { title: '纯任务计划' },
      days: [{ date: '2027-02-05', items: [{ title: '散步 30 分钟' }] }],
    })
    const { scope } = await mountApp({ plan: plain })

    const nav = scope.querySelector('nav') as HTMLElement
    expect(nav).toBeTruthy()
    const labels = [...nav.querySelectorAll('button')].map((b) => b.textContent?.trim())
    expect(labels).toEqual(['今日', '计划', '题单', '模板', '进度'])

    await click(byText(scope, '题单'))
    expect(scope.textContent).toContain('显示中的计划都没有题目')
    await click(byText(scope, '模板'))
    expect(scope.textContent).toContain('显示中的计划都没有复习项')
  })

  it('首次启动走完整教程：欢迎页 → 去导入 → 功能导览 → 开始使用', async () => {
    const { scope, useProgress, usePlansStore } = await mountApp({
      dismissTutorial: false,
      plan: null,
    })

    // 欢迎弹窗盖在页面上，第一张幻灯片
    expect(scope.textContent).toContain('欢迎来到跬步')
    expect(scope.querySelector('[aria-label="跳过教程"]')).toBeTruthy()

    await click(byText(scope, '下一步'))
    expect(scope.textContent).toContain('与众不同的计划体验')
    await click(byText(scope, '下一步'))
    expect(scope.textContent).toContain('用任何 AI 定制你的计划')

    // 最后一张的 CTA：跳到 进度→设置，并显示导入引导卡片
    await click(byText(scope, '去导入我的计划'))
    expect(scope.textContent).toContain('导入你的学习计划')
    expect(scope.textContent).toContain('导入计划')
    expect(scope.textContent).toContain('格式说明')

    // 导入一个计划后自动进入功能导览（样例计划有题目和模板 → 5 步）
    await act(async () => {
      usePlansStore.getState().addPlan(normalizedSample())
    })
    expect(scope.textContent).toContain('1/5')
    expect(scope.textContent).toContain('所有显示中计划的当天任务都汇总在这里')

    await click(byText(scope, '下一步'))
    expect(scope.textContent).toContain('2/5')
    expect(scope.textContent).toContain('计划月历')

    await click(byText(scope, '下一步'))
    expect(scope.textContent).toContain('3/5')
    expect(scope.textContent).toContain('按题单和状态筛选')

    await click(byText(scope, '下一步'))
    expect(scope.textContent).toContain('4/5')
    expect(scope.textContent).toContain('随时可以撤销学会')

    await click(byText(scope, '下一步'))
    expect(scope.textContent).toContain('5/5')
    expect(byText(scope, '开始使用')).toBeTruthy()

    await click(byText(scope, '开始使用'))
    // 教程结束并落盘，欢迎页不再出现
    expect(scope.textContent).not.toContain('欢迎来到跬步')
    expect(scope.textContent).not.toContain('开始使用')
    expect(useProgress.getState().onboardingDone).toBe(true)
    expect(saved().state.onboardingDone).toBe(true)
  })
})
