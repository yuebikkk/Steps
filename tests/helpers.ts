import sample from '../docs/plan-sample.json'
import { parsePlan } from '../src/lib/planFormat'
import type { Plan } from '../src/types'

// zustand persist 默认读全局 localStorage，Node 环境需要自己补一个
export function installStorage(): Map<string, string> {
  const store = new Map<string, string>()
  const mock = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size
    },
  } as Storage
  // zustand persist 默认取 window.localStorage，Node 环境要连 window 一起补
  ;(globalThis as { window?: { localStorage: Storage } }).window = { localStorage: mock }
  globalThis.localStorage = mock
  return store
}

// 把任意 kuibu-plan 导入格式的 JSON 规范化成 App 内部使用的 Plan
export function planFrom(raw: unknown): Plan {
  const parsed = parsePlan(JSON.stringify(raw))
  if (!parsed.ok) throw new Error(`计划解析失败：${parsed.error}`)
  return parsed.plan
}

// docs/plan-sample.json 里的样例计划（14 天 Python 数据分析入门），规范化后供各测试播种
export function normalizedSample(): Plan {
  return planFrom(sample)
}
