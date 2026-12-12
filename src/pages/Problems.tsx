import { useMemo, useState, type ReactNode } from 'react'
import { Browser } from '@capacitor/browser'
import { ExternalLink, Plus, Search } from 'lucide-react'
import type { ProblemStatus } from '../types'
import { usePlans } from '../store/usePlan'
import { difficultyColor, tint } from '../lib/color'
import { checkedProblemIds, problemStatusOf } from '../lib/progress'
import { progressOf, useProgress } from '../store/useProgress'
import { PlanPicker } from '../components/PlanPicker'

const STATUS_FILTERS: { key: 'all' | ProblemStatus; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'todo', label: '未做' },
  { key: 'ac', label: 'AC' },
  { key: 'skip', label: '跳过' },
]
const STATUS_LABEL: Record<ProblemStatus, string> = { todo: '未做', ac: 'AC', skip: '跳过' }
const STATUS_ACTIVE: Record<ProblemStatus, string> = {
  todo: 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40',
  ac: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40',
  skip: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40',
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3 py-1 text-xs transition ${
        active
          ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
          : 'bg-slate-900 text-slate-400 ring-1 ring-white/5 hover:text-slate-200'
      }`}
    >
      {children}
    </button>
  )
}

export function Problems() {
  const { enabled } = usePlans()
  const problemPlans = enabled.filter((index) => index.plan.problems.length > 0)
  const [planId, setPlanId] = useState<string | null>(null)
  const active = problemPlans.find((index) => index.id === planId) ?? problemPlans[0]

  const byPlan = useProgress((s) => s.byPlan)
  const setProblemStatus = useProgress((s) => s.setProblemStatus)
  const addWrong = useProgress((s) => s.addWrong)

  const [list, setList] = useState('全部')
  const [statusFilter, setStatusFilter] = useState<'all' | ProblemStatus>('all')
  const [optionalOnly, setOptionalOnly] = useState(false)
  const [query, setQuery] = useState('')

  const plan = active?.plan
  const lists = active?.lists ?? []
  const prog = active ? progressOf(byPlan, active.id) : null

  const activeList = list === '全部' || lists.includes(list) ? list : '全部'
  const state = useMemo(
    () => ({ itemDone: prog?.itemDone ?? {}, dayDone: {}, problemStatus: prog?.problemStatus ?? {} }),
    [prog?.itemDone, prog?.problemStatus],
  )
  const checked = useMemo(
    () => (plan ? checkedProblemIds(plan, state) : new Set<string | number>()),
    [plan, state],
  )

  const all = useMemo(
    () =>
      plan
        ? plan.problems.map((problem) => ({
            problem,
            status: problemStatusOf(state, checked, problem.id),
          }))
        : [],
    [plan, state, checked],
  )

  const keyword = query.trim().toLowerCase()
  const rows = all.filter(({ problem, status }) => {
    if (activeList !== '全部' && problem.list !== activeList) return false
    if (statusFilter !== 'all' && status !== statusFilter) return false
    if (optionalOnly && !problem.optional) return false
    if (
      keyword &&
      !problem.code.toLowerCase().includes(keyword) &&
      !problem.title.toLowerCase().includes(keyword)
    ) {
      return false
    }
    return true
  })

  const acCount = all.filter((row) => row.status === 'ac').length
  const skipCount = all.filter((row) => row.status === 'skip').length

  return (
    <div className="safe-top mx-auto max-w-md px-4 pb-6">
      <header>
        <p className="text-xs text-slate-500">题单</p>
        <h1 className="mt-0.5 text-lg font-semibold text-slate-100">
          AC {acCount}/{plan?.problems.length ?? 0}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          跳过 {skipCount}
          {lists.map((name) => ` · ${name} ${all.filter((r) => r.problem.list === name).length}`)}
        </p>
      </header>

      <PlanPicker options={problemPlans} value={active?.id ?? ''} onChange={setPlanId} />

      {plan ? (
        <>
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-slate-900/80 px-3 py-2 ring-1 ring-white/5">
            <Search className="h-4 w-4 shrink-0 text-slate-500" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索题号或标题"
              aria-label="搜索题目"
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {['全部', ...lists].map((name) => (
              <Chip key={name} active={activeList === name} onClick={() => setList(name)}>
                {name}
              </Chip>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map(({ key, label }) => (
              <Chip key={key} active={statusFilter === key} onClick={() => setStatusFilter(key)}>
                {label}
              </Chip>
            ))}
            <Chip active={optionalOnly} onClick={() => setOptionalOnly(!optionalOnly)}>
              只看选做
            </Chip>
          </div>

          <p className="mt-3 px-1 text-xs text-slate-500">共 {rows.length} 题</p>

          <section className="mt-2 space-y-2">
            {rows.map(({ problem, status }) => (
              <article
                key={String(problem.id)}
                className="rounded-2xl bg-slate-900/80 px-3.5 py-3 ring-1 ring-white/5"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: difficultyColor(problem.difficulty, problem.list) }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-5 text-slate-100">
                      <span className="mr-1.5 font-mono text-xs text-slate-400">{problem.code}</span>
                      {problem.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <span className="rounded-md bg-slate-800 px-1.5 py-0.5">{problem.list}</span>
                      {problem.difficulty ? (
                        <span
                          className="rounded-md px-1.5 py-0.5"
                          style={{
                            color: difficultyColor(problem.difficulty, problem.list),
                            backgroundColor: tint(difficultyColor(problem.difficulty, problem.list)),
                          }}
                        >
                          难度 {problem.difficulty}
                        </span>
                      ) : null}
                      {problem.optional ? (
                        <span className="rounded-md bg-slate-800 px-1.5 py-0.5">选做</span>
                      ) : null}
                      {problem.plannedDates.map((date) => (
                        <span key={date} className="rounded-md bg-slate-800/60 px-1.5 py-0.5">
                          {date.slice(5)}
                        </span>
                      ))}
                    </div>
                    {problem.note ? (
                      <p className="mt-1 text-[11px] leading-4 text-slate-600">{problem.note}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    {problem.url ? (
                      <button
                        type="button"
                        onClick={() => void Browser.open({ url: problem.url })}
                        aria-label="打开题目页面"
                        className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => addWrong(active!.id, problem.code)}
                      aria-label="加入错题本"
                      className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-amber-300"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex gap-1.5">
                  {(['todo', 'ac', 'skip'] as ProblemStatus[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setProblemStatus(active!.id, problem.id, value)}
                      aria-pressed={status === value}
                      className={`rounded-xl px-3 py-1 text-xs transition ${
                        status === value
                          ? STATUS_ACTIVE[value]
                          : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {STATUS_LABEL[value]}
                    </button>
                  ))}
                </div>
              </article>
            ))}
            {rows.length === 0 ? (
              <p className="rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
                没有符合条件的题目
              </p>
            ) : null}
          </section>
        </>
      ) : (
        <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
          显示中的计划都没有题目
        </p>
      )}
    </div>
  )
}
