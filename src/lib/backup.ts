import type { Plan, ProblemStatus, TemplateState, WrongEntry } from '../types'
import { isIsoDate } from './date'
import { parsePlan, planToRaw } from './planFormat'

// 单个计划的进度（多计划模型下，备份是「计划 id → 进度」的映射）
export interface BackupState {
  itemDone: Record<string, boolean>
  dayDone: Record<string, boolean>
  problemStatus: Record<string, ProblemStatus>
  dayNotes: Record<string, string>
  templates: Record<string, TemplateState>
  wrongBook: WrongEntry[]
}

export const BACKUP_APP = 'kuibu'
export const BACKUP_VERSION = 4

// 备份里随进度一起保存的计划（计划体以归一化后的 Plan 形式持有，写盘时转成 raw）
export interface BackupPlan {
  id: string
  enabled: boolean
  plan: Plan
}

export function serializeBackup(
  byPlan: Record<string, BackupState>,
  exportedAt: string,
  plans: BackupPlan[] = [],
): string {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt,
      byPlan,
      plans: plans.map((entry) => ({
        id: entry.id,
        enabled: entry.enabled,
        plan: planToRaw(entry.plan),
      })),
    },
    null,
    2,
  )
}

const ITEM_KEY = /^\d{4}-\d{2}-\d{2}#\d+$/
const TEMPLATE_KEY = /^\d+$/
const PLAN_ID = /^[A-Za-z0-9_-]{1,64}$/
const STATUSES = new Set(['todo', 'ac', 'skip'])
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

// 自定义计划的题目 id 可以是任意短字符串，只挡掉污染键
function isProblemKey(key: string): boolean {
  return key.length > 0 && key.length <= 64 && !BAD_KEYS.has(key)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function pick<T>(
  source: unknown,
  keyOk: (key: string) => boolean,
  valueOk: (value: unknown) => boolean,
  map: (value: unknown) => T,
): Record<string, T> {
  const out: Record<string, T> = {}
  if (!isRecord(source)) return out
  for (const [key, value] of Object.entries(source)) {
    // 键名先过正则，顺带挡掉 __proto__ 这类污染键
    if (keyOk(key) && valueOk(value)) out[key] = map(value)
  }
  return out
}

function parseProgressState(source: unknown): BackupState {
  if (!isRecord(source)) {
    return { itemDone: {}, dayDone: {}, problemStatus: {}, dayNotes: {}, templates: {}, wrongBook: [] }
  }
  const templates = pick<TemplateState>(
    source.templates,
    (key) => TEMPLATE_KEY.test(key),
    (value) =>
      isRecord(value) &&
      typeof value.learnedDate === 'string' &&
      isIsoDate(value.learnedDate) &&
      Array.isArray(value.reviews),
    (value) => {
      const record = value as Record<string, unknown>
      const reviews = record.reviews as unknown[]
      return {
        learnedDate: record.learnedDate as string,
        reviews: [0, 1, 2, 3].map((i) => reviews[i] === true),
      }
    },
  )

  const wrongBook: WrongEntry[] = []
  if (Array.isArray(source.wrongBook)) {
    for (const entry of source.wrongBook) {
      if (!isRecord(entry)) continue
      if (
        typeof entry.id !== 'string' ||
        typeof entry.code !== 'string' ||
        typeof entry.point !== 'string' ||
        typeof entry.stuck !== 'string' ||
        typeof entry.createdAt !== 'string' ||
        typeof entry.resolved !== 'boolean'
      ) {
        continue
      }
      wrongBook.push({
        id: entry.id,
        code: entry.code,
        point: entry.point,
        stuck: entry.stuck,
        createdAt: entry.createdAt,
        resolved: entry.resolved,
      })
    }
  }

  return {
    itemDone: pick(
      source.itemDone,
      (k) => ITEM_KEY.test(k) && isIsoDate(k.slice(0, 10)),
      (v) => v === true,
      () => true,
    ),
    dayDone: pick(source.dayDone, isIsoDate, (v) => v === true, () => true),
    problemStatus: pick<ProblemStatus>(
      source.problemStatus,
      (k) => isProblemKey(k),
      (v) => typeof v === 'string' && STATUSES.has(v),
      (v) => v as ProblemStatus,
    ),
    dayNotes: pick(source.dayNotes, isIsoDate, (v) => typeof v === 'string', (v) => v as string),
    templates,
    wrongBook,
  }
}

export type ParseResult =
  | { ok: true; byPlan: Record<string, BackupState>; plans: BackupPlan[]; exportedAt: string }
  | { ok: false; error: string }

export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: '文件不是有效的 JSON' }
  }
  if (!isRecord(raw)) return { ok: false, error: '备份格式不对' }
  if (raw.app !== BACKUP_APP) return { ok: false, error: '这不是跬步导出的备份' }
  const version = Number(raw.version)
  if (!Number.isInteger(version) || version < 1 || version > BACKUP_VERSION) {
    return { ok: false, error: `备份版本 ${raw.version} 不支持` }
  }
  if (!isRecord(raw.byPlan)) return { ok: false, error: '备份里没有进度数据' }

  const byPlan: Record<string, BackupState> = {}
  for (const [planId, value] of Object.entries(raw.byPlan)) {
    if (!PLAN_ID.test(planId) || BAD_KEYS.has(planId)) continue
    byPlan[planId] = parseProgressState(value)
  }

  // 计划体随备份一起恢复（v3 及更早的备份没有 plans 字段，按空数组处理）
  const plans: BackupPlan[] = []
  if (Array.isArray(raw.plans)) {
    for (const entry of raw.plans) {
      if (!isRecord(entry)) continue
      const id = typeof entry.id === 'string' ? entry.id : ''
      if (!PLAN_ID.test(id) || BAD_KEYS.has(id)) continue
      const parsed = parsePlan(JSON.stringify(entry.plan))
      if (!parsed.ok) continue
      plans.push({ id, enabled: entry.enabled !== false, plan: parsed.plan })
    }
  }

  return {
    ok: true,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    byPlan,
    plans,
  }
}

export function backupSummary(
  byPlan: Record<string, BackupState>,
  planCount = Object.keys(byPlan).length,
): string {
  let days = 0
  let items = 0
  let learned = 0
  let wrong = 0
  for (const state of Object.values(byPlan)) {
    days += Object.keys(state.dayDone).length
    items += Object.keys(state.itemDone).length
    learned += Object.keys(state.templates).length
    wrong += state.wrongBook.length
  }
  return `${planCount} 个计划 · 打卡 ${days} 天 · 勾选 ${items} 项 · 模板 ${learned} 个 · 错题 ${wrong} 条`
}
