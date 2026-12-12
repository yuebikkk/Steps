import { diffDays, formatMonthDay, todayIso, weekdayOf } from '../lib/date'
import { usePlans } from '../store/usePlan'
import { DayView } from '../components/DayView'
import { PhaseBadge } from '../components/PhaseBadge'

export function Today() {
  const today = todayIso()
  const { enabled } = usePlans()

  return (
    <div className="safe-top mx-auto max-w-md px-4 pb-6">
      <header>
        <p className="text-xs text-slate-500">
          {formatMonthDay(today)} {weekdayOf(today)} · 今天
        </p>
        <h1 className="mt-0.5 text-lg font-semibold text-slate-100">今日</h1>
      </header>

      {enabled.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
          没有显示中的计划。去「进度 → 设置」开启或导入一个。
        </p>
      ) : null}

      {enabled.map((index) => {
        const plan = index.plan
        const coversToday = today >= plan.meta.startDate && today <= plan.meta.endDate
        const daysToExam = diffDays(today, plan.meta.examDate)
        const examLabel = plan.meta.examWindow ? '距考试' : '距目标'
        const day = index.dayByDate.get(today)
        const phaseIndex = day ? plan.phases.findIndex((p) => p.name === day.phase) : -1

        return (
          <section key={index.id} className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-200">{plan.meta.title}</p>
                <p className="text-[11px] text-slate-500">
                  {coversToday
                    ? day?.topic ?? '今天没有安排'
                    : today < plan.meta.startDate
                      ? `未开始 · ${plan.meta.startDate} 起`
                      : `已结束 · ${plan.meta.endDate} 止`}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <PhaseBadge name={day?.phase ?? ''} index={phaseIndex} />
                <span className="text-[11px] text-slate-500">
                  {daysToExam >= 0 ? `${examLabel} ${daysToExam} 天` : `已完成 ${-daysToExam} 天`}
                </span>
              </div>
            </div>

            {coversToday && day ? <DayView index={index} date={today} today={today} /> : null}
          </section>
        )
      })}
    </div>
  )
}
