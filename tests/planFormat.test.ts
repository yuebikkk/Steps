import { describe, expect, it } from 'vitest'
import sample from '../docs/plan-sample.json'
import { parsePlan, planSummary } from '../src/lib/planFormat'

const minimal = {
  app: 'kuibu-plan',
  version: 1,
  meta: { title: '21 天晨跑' },
  days: [
    { date: '2027-01-02', items: [{ title: '慢跑 3 公里' }] },
    { date: '2027-01-01', items: [{ title: '慢跑 2 公里' }] },
  ],
}

// 断言解析失败并返回错误文案
const fail = (text: string): string => {
  const result = parsePlan(text)
  expect(result.ok).toBe(false)
  return result.ok ? '' : result.error
}

describe('parsePlan', () => {
  it('解析仓库里的样例计划', () => {
    const result = parsePlan(JSON.stringify(sample))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const { plan } = result
    expect(plan.meta.title).toBe('14 天 Python 数据分析入门')
    expect(plan.meta.startDate).toBe('2027-02-01')
    expect(plan.meta.endDate).toBe('2027-02-14')
    expect(plan.days).toHaveLength(14)
    expect(plan.problems).toHaveLength(13)
    expect(plan.templates).toHaveLength(4)
    expect(plan.phases).toHaveLength(2)
    // 星期、所属阶段、题目被安排在哪几天都是自动补的
    expect(plan.days[0].weekday).toBe('周一')
    expect(plan.days[0].phase).toBe('第一周 · 语法与工具')
    expect(plan.days[8].phase).toBe('第二周 · pandas 实战')
    expect(plan.problems[0].plannedDates).toEqual(['2027-02-02'])
    expect(planSummary(plan)).toContain('14 天')
  })

  it('只有 meta 和 days 时把其余字段都推导出来', () => {
    const result = parsePlan(JSON.stringify(minimal))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const { plan } = result
    // days 会按日期排序
    expect(plan.days.map((d) => d.date)).toEqual(['2027-01-01', '2027-01-02'])
    expect(plan.meta.startDate).toBe('2027-01-01')
    expect(plan.meta.endDate).toBe('2027-01-02')
    expect(plan.meta.examDate).toBe('2027-01-02')
    expect(plan.meta.examWindow).toBe('')
    expect(plan.days[0].topic).toBe('第 1 天')
    expect(plan.days[0].items[0].kind).toBe('task')
    expect(plan.phases).toEqual([])
    expect(plan.templates).toEqual([])
    expect(plan.strategy).toEqual([])
  })

  it('没写 problems 时按条目里的 problemId 自动补一条', () => {
    const result = parsePlan(
      JSON.stringify({
        ...minimal,
        days: [
          {
            date: '2027-01-01',
            items: [{ title: '练习一', problemId: 'a1', code: 'A-1', url: 'https://example.com/a' }],
          },
        ],
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.problems).toHaveLength(1)
    const problem = result.plan.problems[0]
    expect(problem.id).toBe('a1')
    expect(problem.code).toBe('A-1')
    expect(problem.title).toBe('练习一')
    expect(problem.list).toBe('默认')
    expect(problem.url).toBe('https://example.com/a')
    expect(problem.plannedDates).toEqual(['2027-01-01'])
  })

  it('拒绝不是 JSON 或不是跬步计划的文件', () => {
    expect(fail('不是 json')).toBe('文件不是有效的 JSON')
    expect(fail('[]')).toBe('计划格式不对，顶层应该是一个对象')
    expect(fail(JSON.stringify({ app: 'kuibu', version: 1 }))).toContain('app 应为 kuibu-plan')
    expect(fail(JSON.stringify({ ...minimal, version: 9 }))).toContain('版本 9 不支持')
  })

  it('错误信息指出具体是第几天第几项', () => {
    const expectError = (patch: Record<string, unknown>, message: string) => {
      expect(fail(JSON.stringify({ ...minimal, ...patch }))).toContain(message)
    }
    expectError({ meta: { title: '  ' } }, 'meta.title 不能为空')
    expectError({ days: [] }, 'days 必须是非空数组')
    expectError(
      { days: [{ date: '2027-01-01', items: [] }, { date: '2027-01-01', items: [] }] },
      '日期 2027-01-01 重复了',
    )
    expectError({ days: [{ date: '2027-1-1', items: [] }] }, '第 1 天 的 date 不是合法日期')
    expectError(
      { days: [{ date: '2027-01-01', items: [{ kind: 'reading' }] }] },
      '第 1 天（2027-01-01）第 1 项 缺少 title',
    )
    expectError(
      { days: [{ date: '2027-01-01', items: [{ title: '读书', kind: 'reading' }] }] },
      'kind「reading」无效',
    )
    expectError(
      { days: [{ date: '2027-01-01', items: [{ title: '读书', url: 'javascript:alert(1)' }] }] },
      'url 只支持 http/https',
    )
    expectError({ problems: [{ id: 'a', title: '题', difficulty: 11 }] }, 'difficulty 应为 0-10')
    expectError(
      { problems: [{ id: 'a', title: '题' }, { id: 'a', title: '另一题' }] },
      '题目 id a 重复了',
    )
    expectError({ templates: [{ id: 0, name: 'x' }] }, 'id 应为正整数')
    expectError({ templates: [{ id: 1, name: '  ' }] }, '缺少 name')
    expectError(
      { phases: [{ name: '第一阶段', start: '2027-02-01', end: '2027-01-01' }] },
      'start 晚于 end',
    )
    expectError({ strategy: [{ category: 'x' }] }, '第 1 条策略缺少 point')
  })
})