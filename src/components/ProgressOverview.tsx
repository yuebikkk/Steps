import { useMemo } from 'react'
import { formatMonthDay, todayIso } from '../lib/date'
import { phaseColor } from '../lib/color'
import type { PlanIndex } from '../store/usePlan'
import { checkedProblemIds, problemStatusOf, summarize } from '../lib/progress'
import { reviewBuckets } from '../lib/review'
import { progressOf, useProgress } from '../store/useProgress'

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-slate-900/80 px-3.5 py-3 ring-1 ring-white/5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-100">{value}</p>
      {sub ? <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p> : null}
    </div>
  )
}

export function ProgressOverview({
  index,
  onOpenDay,
}: {
  index?: PlanIndex
  onOpenDay: (date: string) => void
}) {
  const today = todayIso()
  const byPlan = useProgress((s) => s.byPlan)
  const plan = index?.plan
  const prog = index ? progressOf(byPlan, index.id) : null

  const state = useMemo(
    () => ({
      itemDone: prog?.itemDone ?? {},
      dayDone: prog?.dayDone ?? {},
      problemStatus: prog?.problemStatus ?? {},
    }),
    [prog?.itemDone, prog?.dayDone, prog?.problemStatus],
  )
  const s = plan ? summarize(plan, state, today) : null
  const review = useMemo(
    () => (plan && prog ? reviewBuckets(plan, prog.templates, today) : null),
    [plan, prog?.templates, today],
  )
  const overdueReviews = review ? review.due.filter((item) => item.overdue).length : 0

  const problemCounts = useMemo(() => {
    if (!plan) return { todo: 0, ac: 0, skip: 0, extraAc: 0, extraTotal: 0 }
    const checked = checkedProblemIds(plan, state)
    const counts = { todo: 0, ac: 0, skip: 0 }
    let extraAc = 0
    let extraTotal = 0
    for (const problem of plan.problems) {
      const status = problemStatusOf(state, checked, problem.id)
      counts[status] += 1
      if (problem.list === '补充') {
        extraTotal += 1
        if (status === 'ac') extraAc += 1
      }
    }
    return { ...counts, extraAc, extraTotal }
  }, [plan, state])

  const debt = plan && prog ? plan.days.filter((day) => day.date < today && !prog.dayDone[day.date]) : []

  if (!plan || !s) {
    return (
      <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
        没有显示中的计划
      </p>
    )
  }

  return (
    <>
      <section className="mt-4 grid grid-cols-2 gap-2.5">
        <Stat
          label={plan.meta.examWindow ? '距考试' : '距目标'}
          value={s.daysToExam >= 0 ? `${s.daysToExam} 天` : '已结束'}
          sub={`共 ${s.totalDays} 天计划`}
        />
        <Stat label="已打卡" value={`${s.doneDays} 天`} sub={`计划已过 ${s.dueDays} 天`} />
        <Stat
          label="落后"
          value={`${s.behind} 天`}
          sub={s.behind > 0 ? '需要补卡' : '进度正常'}
        />
        {s.problemTotal ? (
          <Stat
            label="题目"
            value={`${s.problemDone}/${s.problemTotal}`}
            sub={`连续打卡 ${s.streak} 天`}
          />
        ) : (
          <Stat label="连续打卡" value={`${s.streak} 天`} sub={plan.meta.title} />
        )}
      </section>

      {s.behind > 0 ? (
        <section className="mt-3 rounded-2xl bg-amber-500/10 px-3.5 py-3 ring-1 ring-amber-500/25">
          <p className="text-sm text-amber-200">落后 {s.behind} 天，先补最近的，别一次全补</p>
          <p className="mt-1 text-[11px] leading-4 text-amber-200/70">
            欠账 {debt.length} 天
            {overdueReviews ? ` · 复习逾期 ${overdueReviews} 轮` : ''}
            {problemCounts.skip ? ` · 已跳过 ${problemCounts.skip} 题` : ''}
            。补卡时把当天必做勾完再打卡。
          </p>
        </section>
      ) : null}

      {plan.templates.length ? (
        <p className="mt-3 rounded-2xl bg-violet-500/10 px-3.5 py-2.5 text-xs text-violet-200 ring-1 ring-violet-500/20">
          复习：今日待复习 {review?.due.length ?? 0} · 已掌握 {review?.mastered.length ?? 0}/
          {plan.templates.length}
        </p>
      ) : null}

      {plan.problems.length ? (
        <section className="mt-3 rounded-2xl bg-slate-900/80 px-3.5 py-3 ring-1 ring-white/5">
          <p className="text-xs font-medium text-slate-400">题目状态</p>
          <p className="mt-1.5 text-sm text-slate-200">
            AC {problemCounts.ac} · 跳过 {problemCounts.skip} · 未做 {problemCounts.todo}
          </p>
          {problemCounts.extraTotal ? (
            <p className="mt-1 text-[11px] text-slate-500">
              题单外补充题 {problemCounts.extraAc}/{problemCounts.extraTotal}
            </p>
          ) : null}
        </section>
      ) : null}

      {s.phaseStats.length ? (
        <section className="mt-5 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
          <p className="text-xs font-medium text-slate-400">阶段进度</p>
          <div className="mt-3 space-y-3">
            {s.phaseStats.map((phase, phaseIndex) => {
              const color = phaseColor(phase.name, phaseIndex)
              const pct = phase.total ? Math.round((phase.done / phase.total) * 100) : 0
              return (
                <div key={phase.name}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-slate-200">{phase.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {phase.done}/{phase.total} 天
                      {phase.due > phase.done ? ` · 待补 ${phase.due - phase.done}` : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      <section className="mt-5 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
        <p className="text-xs font-medium text-slate-400">最近 {s.recent.length} 天</p>
        <div className="mt-3 grid grid-cols-7 gap-2">
          {s.recent.map((d) => (
            <div
              key={d.date}
              title={d.date}
              className={`flex aspect-square items-center justify-center rounded-xl text-xs ${
                d.done
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'bg-slate-800 text-slate-500'
              }`}
            >
              {Number(d.date.slice(8, 10))}
            </div>
          ))}
        </div>
      </section>

      {debt.length ? (
        <section className="mt-5 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
          <p className="text-xs font-medium text-slate-400">欠账清单 {debt.length} 天</p>
          <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {debt.map((day) => (
              <button
                key={day.date}
                type="button"
                onClick={() => onOpenDay(day.date)}
                className="flex w-full items-center gap-3 rounded-2xl bg-slate-950/50 px-3 py-2.5 text-left ring-1 ring-white/5 transition hover:bg-slate-950"
              >
                <i
                  className="h-7 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: phaseColor(day.phase) }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-slate-400">
                    {formatMonthDay(day.date)} {day.weekday}
                  </span>
                  <span className="block truncate text-sm text-slate-200">{day.topic}</span>
                </span>
                <span className="shrink-0 text-xs text-sky-300">去补卡</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </>
  )
}
