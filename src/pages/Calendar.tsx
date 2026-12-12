import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { clampDate, formatMonthDay, todayIso, weekdayOf } from '../lib/date'
import { usePlans } from '../store/usePlan'
import { phaseColor } from '../lib/color'
import { progressOf, useProgress } from '../store/useProgress'
import { DayView } from '../components/DayView'
import { PhaseBadge } from '../components/PhaseBadge'
import { PlanPicker } from '../components/PlanPicker'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

function monthCells(month: string): (string | null)[] {
  const [year, mon] = month.split('-').map(Number)
  const lead = (new Date(Date.UTC(year, mon - 1, 1)).getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  const cells: (string | null)[] = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`)
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export function Calendar({ focusDate }: { focusDate?: string | null }) {
  const today = todayIso()
  const { enabled } = usePlans()
  const [planId, setPlanId] = useState<string | null>(null)
  const active = enabled.find((index) => index.id === planId) ?? enabled[0]
  const plan = active?.plan
  const home = plan ? clampDate(today, plan.meta.startDate, plan.meta.endDate) : today

  const [rawMonth, setMonth] = useState(() => home.slice(0, 7))
  const [selected, setSelected] = useState(() => home)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  // 从进度页「去补卡」跳来时，定位到拥有该日期的计划；
  // 切换计划时不强制重置，月份/选中日靠下面的回退逻辑自动对齐
  useEffect(() => {
    if (!focusDate) return
    const owner = enabled.find((index) => index.dayByDate.has(focusDate))
    if (owner) {
      setPlanId(owner.id)
      setSelected(focusDate)
      setMonth(focusDate.slice(0, 7))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDate])

  const byPlan = useProgress((s) => s.byPlan)
  const dayDone = active ? progressOf(byPlan, active.id).dayDone : {}

  const months = active?.months ?? []
  const month = months.includes(rawMonth)
    ? rawMonth
    : months.includes(home.slice(0, 7))
      ? home.slice(0, 7)
      : (months[0] ?? home.slice(0, 7))
  const cells = useMemo(() => monthCells(month), [month])
  const monthIndex = months.indexOf(month)
  const dayByDate = active?.dayByDate
  const selectedDay = dayByDate?.get(selected) ?? dayByDate?.get(home) ?? plan?.days[0]
  const selectedDate = selectedDay?.date ?? home

  const monthDays = plan ? plan.days.filter((day) => day.date.startsWith(month)) : []
  const monthDone = monthDays.filter((day) => dayDone[day.date]).length
  const monthPast = monthDays.filter((day) => day.date < today)
  const monthDebt = monthPast.filter((day) => !dayDone[day.date]).length

  const jumpTo = (id: string, date: string) => {
    setPlanId(id)
    setSelected(date)
    setMonth(date.slice(0, 7))
  }

  return (
    <div className="safe-top mx-auto max-w-md px-4 pb-6">
      <header className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs text-slate-500">计划月历</p>
          <h1 className="mt-0.5 text-lg font-semibold text-slate-100">
            {month.slice(0, 4)}年{Number(month.slice(5))}月
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth(months[monthIndex - 1])}
            disabled={monthIndex <= 0}
            aria-label="上个月"
            className="rounded-xl bg-slate-900 p-2 text-slate-400 ring-1 ring-white/5 transition enabled:hover:text-slate-100 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMonth(months[monthIndex + 1])}
            disabled={monthIndex >= months.length - 1}
            aria-label="下个月"
            className="rounded-xl bg-slate-900 p-2 text-slate-400 ring-1 ring-white/5 transition enabled:hover:text-slate-100 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      <PlanPicker options={enabled} value={active?.id ?? ''} onChange={setPlanId} />

      {plan ? (
        <>
          <p className="mt-2 text-xs text-slate-500">
            本月已打卡 {monthDone}/{monthDays.length} 天
            {monthDebt > 0 ? ` · 欠 ${monthDebt} 天` : ''}
          </p>

          <section className="mt-3 rounded-3xl bg-slate-900/60 p-3 ring-1 ring-white/5">
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-slate-500">
              {WEEKDAYS.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-7 gap-1.5">
              {cells.map((date, index) => {
                if (!date) return <span key={`blank-${index}`} />
                const inPlan = dayByDate?.has(date) ?? false
                const done = dayDone[date] === true
                const isToday = date === today
                const overdue = inPlan && date < today && !done
                const tone = !inPlan
                  ? 'text-slate-700'
                  : done
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30'
                    : isToday
                      ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                      : overdue
                        ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/25'
                        : 'bg-slate-950/60 text-slate-400 ring-1 ring-white/5'
                return (
                  <button
                    key={date}
                    type="button"
                    disabled={!inPlan}
                    onClick={() => setSelected(date)}
                    aria-label={`${formatMonthDay(date)}${done ? ' 已打卡' : overdue ? ' 欠账' : ''}`}
                    aria-pressed={selectedDate === date}
                    className={`flex aspect-square items-center justify-center rounded-xl text-xs transition ${tone} ${
                      selectedDate === date ? 'ring-2 ring-sky-400' : ''
                    } ${inPlan ? 'hover:brightness-125' : 'cursor-default'}`}
                  >
                    {Number(date.slice(8))}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-emerald-500/60" />已打卡
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-sky-500/60" />今天
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-amber-500/60" />欠账
              </span>
            </div>
          </section>

          {enabled.some((index) => index.plan.phases.length) ? (
            <section className="mt-4 space-y-2">
              <p className="px-1 text-xs text-slate-500">按阶段跳转</p>
              {enabled.map((index) => {
                if (!index.plan.phases.length) return null
                const isCollapsed = collapsed[index.id] === true
                const phaseDayDone = progressOf(byPlan, index.id).dayDone
                return (
                  <div
                    key={index.id}
                    className="overflow-hidden rounded-2xl bg-slate-900/40 ring-1 ring-white/5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsed((prev) => ({ ...prev, [index.id]: !isCollapsed }))
                      }
                      aria-expanded={!isCollapsed}
                      className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-900/70"
                    >
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-400">
                        {index.plan.meta.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-500">
                        {index.plan.phases.length} 个阶段
                      </span>
                    </button>
                    {isCollapsed ? null : (
                      <div className="space-y-1.5 px-2 pb-2">
                        {index.plan.phases.map((phase, phaseIndex) => {
                          const days = index.plan.days.filter(
                            (d) => d.date >= phase.start && d.date <= phase.end,
                          )
                          const done = days.filter((d) => phaseDayDone[d.date]).length
                          const due = days.filter((d) => d.date < today).length
                          const color = phaseColor(phase.name, phaseIndex)
                          return (
                            <button
                              key={phase.name}
                              type="button"
                              onClick={() => jumpTo(index.id, phase.start)}
                              className="flex w-full items-center gap-3 rounded-2xl bg-slate-900/60 px-3.5 py-2.5 text-left ring-1 ring-white/5 transition hover:bg-slate-900"
                            >
                              <i
                                className="h-8 w-1 shrink-0 rounded-full"
                                style={{ backgroundColor: color }}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm text-slate-200">
                                  {phase.name}
                                </span>
                                <span className="block text-[11px] text-slate-500">
                                  {phase.start.slice(5)} ~ {phase.end.slice(5)} · {days.length} 天
                                </span>
                              </span>
                              <span className="shrink-0 text-xs text-slate-400">
                                {done}/{due}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </section>
          ) : null}

          {selectedDay ? (
            <section className="mt-5 border-t border-white/5 pt-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500">
                    {formatMonthDay(selectedDate)} {weekdayOf(selectedDate)}
                    {selectedDate === today ? ' · 今天' : ''}
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-slate-100">
                    {selectedDay.topic}
                  </h2>
                </div>
                <PhaseBadge
                  name={selectedDay.phase}
                  index={plan.phases.findIndex((p) => p.name === selectedDay.phase)}
                />
              </header>
              {selectedDate !== today ? (
                <button
                  type="button"
                  onClick={() => jumpTo(active!.id, home)}
                  className="mt-2 rounded-xl px-3 py-1.5 text-xs text-sky-300 ring-1 ring-sky-500/30 transition hover:bg-sky-500/10"
                >
                  回到今天
                </button>
              ) : null}
              <DayView index={active!} date={selectedDate} today={today} />
            </section>
          ) : null}
        </>
      ) : (
        <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
          没有显示中的计划
        </p>
      )}
    </div>
  )
}
