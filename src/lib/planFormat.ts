import type {
  ItemKind,
  Plan,
  PlanDay,
  PlanItem,
  PlanPhase,
  PlanProblem,
  PlanStrategy,
  PlanTemplate,
} from '../types'
import { isIsoDate, weekdayOf } from './date'

export const PLAN_APP = 'kuibu-plan'
export const PLAN_VERSION = 1

const MAX_TEXT = 2_000_000
const MAX_DAYS = 1000
const MAX_ITEMS_PER_DAY = 100
const MAX_PROBLEMS = 5000
const MAX_TEMPLATES = 500

const KINDS = new Set<string>(['problem', 'template', 'task', 'exam'])

export const PLAN_SPEC = `跬步学习计划格式（kuibu-plan v1）

请生成一个 JSON 文件，只输出 JSON 本身，不要加 markdown 代码块或解释。
顶层结构：
{
  "app": "kuibu-plan",
  "version": 1,
  "meta": {
    "title": "计划名称",
    "intro": "一句话说明这份计划的目标和思路",
    "examDate": "2027-04-10",
    "examWindow": "09:00-13:00"
  },
  "phases": [
    { "name": "P1 打基础", "start": "2027-01-01", "end": "2027-01-20",
      "content": "这个阶段做什么", "acceptance": "怎么算过关" }
  ],
  "days": [
    {
      "date": "2027-01-01",
      "topic": "当天主题（显示为标题）",
      "goal": "当天目标",
      "note": "备注，可省略",
      "items": [
        { "title": "要做的第一件事", "kind": "task" },
        { "title": "第二件事", "kind": "problem", "problemId": 1001, "optional": true }
      ]
    }
  ],
  "problems": [
    { "id": 1001, "code": "P1001", "title": "题目或任务名", "list": "基础",
      "difficulty": 3, "url": "https://…", "note": "提示", "optional": false }
  ],
  "templates": [
    { "id": 1, "name": "需要反复复习的知识点", "firstLearn": "2027-01-03",
      "requirement": "掌握到什么程度" }
  ],
  "strategy": [
    { "category": "策略分类", "point": "要点", "action": "具体怎么做" }
  ]
}

规则：
1. 必填只有 meta.title 和 days。phases / problems / templates / strategy 都可以整个省略或留空数组。
2. 日期一律 YYYY-MM-DD。days 必须按日期递增、不能重复，每天至少一条 items（休息日可以给一条「休息」）。
3. items[].title 必填。kind 只能是 task / problem / template / exam，省略时按 task 处理；
   带 problemId 的条目省略 kind 时按 problem 处理。optional 为 true 表示选做，不影响打卡。
4. items[].problemId 可以是数字或字符串，指向 problems[].id；没写 problems 时会自动补一条。
   items[].url 可以直接给链接，只支持 http / https。
5. problems[].difficulty 用 0-10 的整数，0 表示不标难度。list 是自定义分组名（如「基础」「真题」）。
6. templates 是需要间隔复习的内容，学会后按 +2 / +7 / +14 / +28 天各复习一轮，id 用不重复的正整数。
7. meta.examDate 是目标日（考试日），省略时取计划最后一天；examWindow 填了才显示「开考」字样。
8. 计划的起止日期、星期、每天所属阶段都由 App 自动算，不用写。
9. 规模上限：1000 天、每天 100 条、5000 道题、500 个复习项。
10. 内容用中文，不要使用 emoji。`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function optionalText(source: Record<string, unknown>, key: string): string {
  const value = source[key]
  return typeof value === 'string' ? value : ''
}

function safeUrl(value: unknown): boolean {
  if (typeof value !== 'string' || value === '') return true
  return /^https?:\/\/\S+$/.test(value)
}

export type PlanParseResult =
  | { ok: true; plan: Plan; summary: string }
  | { ok: false; error: string }

export function planSummary(plan: Plan): string {
  const parts = [`${plan.days.length} 天`, `${plan.meta.startDate} ~ ${plan.meta.endDate}`]
  if (plan.problems.length) parts.push(`题目 ${plan.problems.length}`)
  if (plan.templates.length) parts.push(`复习项 ${plan.templates.length}`)
  if (plan.phases.length) parts.push(`阶段 ${plan.phases.length}`)
  return parts.join(' · ')
}

export function parsePlan(text: string): PlanParseResult {
  if (text.length > MAX_TEXT) return { ok: false, error: '文件太大，计划最多 1000 天' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: '文件不是有效的 JSON' }
  }
  if (!isRecord(raw)) return { ok: false, error: '计划格式不对，顶层应该是一个对象' }
  if (raw.app !== PLAN_APP) return { ok: false, error: '这不是跬步的计划文件（app 应为 kuibu-plan）' }
  const version = Number(raw.version)
  if (!Number.isInteger(version) || version < 1 || version > PLAN_VERSION) {
    return { ok: false, error: `计划版本 ${String(raw.version)} 不支持，当前只支持 1` }
  }
  if (!isRecord(raw.meta)) return { ok: false, error: '缺少 meta 对象' }
  const title = optionalText(raw.meta, 'title').trim()
  if (!title) return { ok: false, error: 'meta.title 不能为空' }
  const examWindow = optionalText(raw.meta, 'examWindow').trim()
  const examDateRaw = optionalText(raw.meta, 'examDate').trim()
  if (examDateRaw && !isIsoDate(examDateRaw)) {
    return { ok: false, error: 'meta.examDate 不是合法日期，应为 YYYY-MM-DD' }
  }

  if (!Array.isArray(raw.days) || raw.days.length === 0) {
    return { ok: false, error: 'days 必须是非空数组' }
  }
  if (raw.days.length > MAX_DAYS) return { ok: false, error: `天数超过上限 ${MAX_DAYS}` }

  const days: PlanDay[] = []
  const seenDates = new Set<string>()
  for (let i = 0; i < raw.days.length; i += 1) {
    const entry = raw.days[i]
    const at = `第 ${i + 1} 天`
    if (!isRecord(entry)) return { ok: false, error: `${at} 不是对象` }
    const date = optionalText(entry, 'date')
    if (!isIsoDate(date)) return { ok: false, error: `${at} 的 date 不是合法日期（YYYY-MM-DD）` }
    if (seenDates.has(date)) return { ok: false, error: `日期 ${date} 重复了` }
    seenDates.add(date)

    const rawItems = entry.items ?? []
    if (!Array.isArray(rawItems)) return { ok: false, error: `${at}（${date}）的 items 不是数组` }
    if (rawItems.length > MAX_ITEMS_PER_DAY) {
      return { ok: false, error: `${at}（${date}）的条目超过 ${MAX_ITEMS_PER_DAY} 条` }
    }
    const items: PlanItem[] = []
    for (let j = 0; j < rawItems.length; j += 1) {
      const item = rawItems[j]
      const itemAt = `${at}（${date}）第 ${j + 1} 项`
      if (!isRecord(item)) return { ok: false, error: `${itemAt} 不是对象` }
      const itemTitle = optionalText(item, 'title').trim()
      if (!itemTitle) return { ok: false, error: `${itemAt} 缺少 title` }
      const kindRaw = optionalText(item, 'kind')
      if (kindRaw && !KINDS.has(kindRaw)) {
        return { ok: false, error: `${itemAt} 的 kind「${kindRaw}」无效，只能是 task/problem/template/exam` }
      }
      let problemId: number | string | null = null
      if (item.problemId != null) {
        if (typeof item.problemId === 'number' && Number.isFinite(item.problemId)) {
          problemId = item.problemId
        } else if (typeof item.problemId === 'string' && item.problemId.trim()) {
          problemId = item.problemId.trim()
        } else {
          return { ok: false, error: `${itemAt} 的 problemId 只能是数字或非空字符串` }
        }
      }
      const url = optionalText(item, 'url').trim()
      if (!safeUrl(url)) return { ok: false, error: `${itemAt} 的 url 只支持 http/https 链接` }
      items.push({
        kind: (kindRaw || (problemId != null ? 'problem' : 'task')) as ItemKind,
        problemId,
        code: optionalText(item, 'code').trim() || undefined,
        title: itemTitle,
        raw: itemTitle,
        url: url || undefined,
        optional: item.optional === true,
        review: item.review === true,
      })
    }

    const templateIds = Array.isArray(entry.templateIds)
      ? entry.templateIds.filter((id): id is number => typeof id === 'number' && Number.isInteger(id))
      : []

    days.push({
      date,
      weekday: weekdayOf(date),
      phase: '',
      topic: optionalText(entry, 'topic').trim(),
      goal: optionalText(entry, 'goal').trim(),
      templateReview: optionalText(entry, 'templateReview').trim(),
      templateIds,
      note: optionalText(entry, 'note').trim(),
      items,
    })
  }
  days.sort((a, b) => a.date.localeCompare(b.date))
  days.forEach((day, index) => {
    if (!day.topic) day.topic = `第 ${index + 1} 天`
  })

  const phases: PlanPhase[] = []
  if (raw.phases != null) {
    if (!Array.isArray(raw.phases)) return { ok: false, error: 'phases 不是数组' }
    for (let i = 0; i < raw.phases.length; i += 1) {
      const phase = raw.phases[i]
      const at = `第 ${i + 1} 个阶段`
      if (!isRecord(phase)) return { ok: false, error: `${at} 不是对象` }
      const name = optionalText(phase, 'name').trim()
      const start = optionalText(phase, 'start')
      const end = optionalText(phase, 'end')
      if (!name) return { ok: false, error: `${at} 缺少 name` }
      if (!isIsoDate(start) || !isIsoDate(end)) {
        return { ok: false, error: `${at}「${name}」的 start/end 不是合法日期` }
      }
      if (start > end) return { ok: false, error: `${at}「${name}」的 start 晚于 end` }
      phases.push({
        name,
        start,
        end,
        days: days.filter((day) => day.date >= start && day.date <= end).length,
        content: optionalText(phase, 'content').trim(),
        acceptance: optionalText(phase, 'acceptance').trim(),
      })
    }
    phases.sort((a, b) => a.start.localeCompare(b.start))
  }
  for (const day of days) {
    day.phase = phases.find((phase) => day.date >= phase.start && day.date <= phase.end)?.name ?? ''
  }

  const problems: PlanProblem[] = []
  const problemIds = new Set<string>()
  if (raw.problems != null) {
    if (!Array.isArray(raw.problems)) return { ok: false, error: 'problems 不是数组' }
    if (raw.problems.length > MAX_PROBLEMS) {
      return { ok: false, error: `题目超过上限 ${MAX_PROBLEMS}` }
    }
    for (let i = 0; i < raw.problems.length; i += 1) {
      const problem = raw.problems[i]
      const at = `第 ${i + 1} 道题`
      if (!isRecord(problem)) return { ok: false, error: `${at} 不是对象` }
      const id = problem.id
      if (typeof id !== 'number' && !(typeof id === 'string' && id.trim())) {
        return { ok: false, error: `${at} 缺少 id（数字或非空字符串）` }
      }
      const key = String(id)
      if (problemIds.has(key)) return { ok: false, error: `题目 id ${key} 重复了` }
      problemIds.add(key)
      const problemTitle = optionalText(problem, 'title').trim()
      if (!problemTitle) return { ok: false, error: `${at}（${key}）缺少 title` }
      const difficulty = problem.difficulty == null ? 0 : Number(problem.difficulty)
      if (!Number.isInteger(difficulty) || difficulty < 0 || difficulty > 10) {
        return { ok: false, error: `${at}（${key}）的 difficulty 应为 0-10 的整数` }
      }
      const url = optionalText(problem, 'url').trim()
      const altUrl = optionalText(problem, 'altUrl').trim()
      if (!safeUrl(url) || !safeUrl(altUrl)) {
        return { ok: false, error: `${at}（${key}）的 url 只支持 http/https 链接` }
      }
      problems.push({
        id: typeof id === 'string' ? id.trim() : id,
        seq: typeof id === 'number' ? id : null,
        list: optionalText(problem, 'list').trim() || '默认',
        code: optionalText(problem, 'code').trim() || key,
        title: problemTitle,
        difficulty,
        plannedDates: [],
        optional: problem.optional === true,
        note: optionalText(problem, 'note').trim(),
        url,
        altUrl,
      })
    }
  }

  const byId = new Map(problems.map((problem) => [String(problem.id), problem]))
  for (const day of days) {
    for (const item of day.items) {
      if (item.problemId == null) continue
      const key = String(item.problemId)
      let problem = byId.get(key)
      if (!problem) {
        problem = {
          id: item.problemId,
          seq: typeof item.problemId === 'number' ? item.problemId : null,
          list: '默认',
          code: item.code ?? key,
          title: item.title,
          difficulty: 0,
          plannedDates: [],
          optional: false,
          note: '',
          url: item.url ?? '',
          altUrl: '',
        }
        problems.push(problem)
        byId.set(key, problem)
      }
      if (!problem.plannedDates.includes(day.date)) problem.plannedDates.push(day.date)
      if (!item.code && problem.code) item.code = problem.code
      if (!item.url && problem.url) item.url = problem.url
    }
  }

  const templates: PlanTemplate[] = []
  if (raw.templates != null) {
    if (!Array.isArray(raw.templates)) return { ok: false, error: 'templates 不是数组' }
    if (raw.templates.length > MAX_TEMPLATES) {
      return { ok: false, error: `复习项超过上限 ${MAX_TEMPLATES}` }
    }
    const templateIds = new Set<number>()
    for (let i = 0; i < raw.templates.length; i += 1) {
      const template = raw.templates[i]
      const at = `第 ${i + 1} 个复习项`
      if (!isRecord(template)) return { ok: false, error: `${at} 不是对象` }
      const id = Number(template.id)
      if (!Number.isInteger(id) || id < 1) {
        return { ok: false, error: `${at} 的 id 应为正整数` }
      }
      if (templateIds.has(id)) return { ok: false, error: `复习项 id ${id} 重复了` }
      templateIds.add(id)
      const name = optionalText(template, 'name').trim()
      if (!name) return { ok: false, error: `${at}（${id}）缺少 name` }
      const firstLearn = optionalText(template, 'firstLearn').trim()
      if (firstLearn && !isIsoDate(firstLearn)) {
        return { ok: false, error: `${at}（${id}）的 firstLearn 不是合法日期` }
      }
      templates.push({
        id,
        name,
        firstLearn,
        requirement: optionalText(template, 'requirement').trim(),
      })
    }
    templates.sort((a, b) => a.id - b.id)
  }

  const strategy: PlanStrategy[] = []
  if (raw.strategy != null) {
    if (!Array.isArray(raw.strategy)) return { ok: false, error: 'strategy 不是数组' }
    for (let i = 0; i < raw.strategy.length; i += 1) {
      const row = raw.strategy[i]
      if (!isRecord(row)) return { ok: false, error: `第 ${i + 1} 条策略不是对象` }
      const point = optionalText(row, 'point').trim()
      if (!point) return { ok: false, error: `第 ${i + 1} 条策略缺少 point` }
      strategy.push({
        category: optionalText(row, 'category').trim() || '要点',
        point,
        action: optionalText(row, 'action').trim(),
      })
    }
  }

  const plan: Plan = {
    meta: {
      title,
      intro: optionalText(raw.meta, 'intro').trim(),
      startDate: days[0].date,
      endDate: days[days.length - 1].date,
      examDate: examDateRaw || days[days.length - 1].date,
      examWindow,
      generatedFrom: optionalText(raw.meta, 'generatedFrom').trim() || '用户导入',
    },
    phases,
    days,
    problems,
    templates,
    strategy,
  }
  return { ok: true, plan, summary: planSummary(plan) }
}

// 把归一化后的 Plan 还原成 raw kuibu-plan v1 对象，供备份写入。
// 只输出 parsePlan 会读取的字段，派生字段（weekday/phase/seq/plannedDates/startDate…）省略，
// 恢复时重新过一遍 parsePlan 即可再次校验并补全。
export function planToRaw(plan: Plan): Record<string, unknown> {
  const meta: Record<string, unknown> = {
    title: plan.meta.title,
    intro: plan.meta.intro,
    examDate: plan.meta.examDate,
    examWindow: plan.meta.examWindow,
    generatedFrom: plan.meta.generatedFrom,
  }
  return {
    app: PLAN_APP,
    version: PLAN_VERSION,
    meta,
    days: plan.days.map((day) => {
      const rawDay: Record<string, unknown> = {
        date: day.date,
        topic: day.topic,
        goal: day.goal,
        templateReview: day.templateReview,
        templateIds: day.templateIds,
        note: day.note,
        items: day.items.map((item) => {
          const rawItem: Record<string, unknown> = { title: item.title, kind: item.kind }
          if (item.problemId != null) rawItem.problemId = item.problemId
          if (item.code) rawItem.code = item.code
          if (item.url) rawItem.url = item.url
          if (item.optional) rawItem.optional = true
          if (item.review) rawItem.review = true
          return rawItem
        }),
      }
      return rawDay
    }),
    phases: plan.phases.map((phase) => ({
      name: phase.name,
      start: phase.start,
      end: phase.end,
      content: phase.content,
      acceptance: phase.acceptance,
    })),
    problems: plan.problems.map((problem) => ({
      id: problem.id,
      title: problem.title,
      list: problem.list,
      code: problem.code,
      difficulty: problem.difficulty,
      optional: problem.optional,
      note: problem.note,
      url: problem.url,
      altUrl: problem.altUrl,
    })),
    templates: plan.templates.map((template) => ({
      id: template.id,
      name: template.name,
      firstLearn: template.firstLearn,
      requirement: template.requirement,
    })),
    strategy: plan.strategy.map((row) => ({
      category: row.category,
      point: row.point,
      action: row.action,
    })),
  }
}