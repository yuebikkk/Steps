import { diffDays, todayIso } from '../lib/date'
import { phaseColor } from '../lib/color'
import type { PlanIndex } from '../store/usePlan'
import type { PlanStrategy } from '../types'

export function Strategy({ index }: { index?: PlanIndex }) {
  const today = todayIso()
  const plan = index?.plan

  if (!plan) {
    return (
      <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
        没有显示中的计划
      </p>
    )
  }

  const daysToExam = diffDays(today, plan.meta.examDate)

  const groups = new Map<string, PlanStrategy[]>()
  for (const row of plan.strategy) {
    const list = groups.get(row.category) ?? []
    list.push(row)
    groups.set(row.category, list)
  }

  return (
    <>
      <section className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
        <p className="text-xs font-medium text-slate-400">{plan.meta.title}</p>
        <p className="mt-2 text-sm text-slate-100">
          {plan.meta.examWindow
            ? `${plan.meta.examDate} · ${plan.meta.examWindow}`
            : `目标日 ${plan.meta.examDate}`}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {daysToExam >= 0 ? `还有 ${daysToExam} 天` : `已结束 ${-daysToExam} 天`} · 计划区间{' '}
          {plan.meta.startDate} ~ {plan.meta.endDate}
        </p>
        {plan.meta.intro ? (
          <p className="mt-2 text-xs leading-5 text-slate-400">{plan.meta.intro}</p>
        ) : null}
      </section>

      {[...groups.entries()].map(([category, rows]) => (
        <section
          key={category}
          className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5"
        >
          <p className="text-xs font-medium text-sky-300">{category}</p>
          <div className="mt-3 space-y-3">
            {rows.map((row, index) => (
              <div key={`${row.point}-${index}`}>
                <p className="text-sm leading-5 text-slate-200">{row.point}</p>
                {row.action ? (
                  <p className="mt-1 text-xs leading-5 text-slate-500">{row.action}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}

      {plan.phases.length ? (
        <section className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
          <p className="text-xs font-medium text-slate-400">阶段目标与验收</p>
          <div className="mt-3 space-y-3">
            {plan.phases.map((phase, phaseIndex) => (
              <div key={phase.name} className="flex gap-3">
                <i
                  className="mt-1 h-auto w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: phaseColor(phase.name, phaseIndex) }}
                />
                <div className="min-w-0">
                  <p className="text-sm text-slate-200">{phase.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {phase.start} ~ {phase.end} · {phase.days} 天
                  </p>
                  {phase.content ? (
                    <p className="mt-1 text-xs leading-5 text-slate-400">{phase.content}</p>
                  ) : null}
                  {phase.acceptance ? (
                    <p className="mt-1 text-xs leading-5 text-emerald-300/80">
                      验收：{phase.acceptance}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  )
}
