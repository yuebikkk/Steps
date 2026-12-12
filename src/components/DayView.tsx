import { useMemo, useState } from 'react'
import { dayProgress } from '../lib/progress'
import type { PlanIndex } from '../store/usePlan'
import { reviewBuckets } from '../lib/review'
import { progressOf, useProgress } from '../store/useProgress'
import { ItemRow } from './ItemRow'
import { Mascot } from './Mascot'
import { Trophy } from './Trophy'
import { Fireworks } from './Fireworks'
import { CelebrationBurst } from './CelebrationBurst'

interface Props {
  index: PlanIndex
  date: string
  today: string
}

export function DayView({ index, date, today }: Props) {
  const planId = index.id
  const plan = index.plan
  const problemById = index.problemById
  const byPlan = useProgress((s) => s.byPlan)
  const toggleItem = useProgress((s) => s.toggleItem)
  const checkIn = useProgress((s) => s.checkIn)
  const undoCheckIn = useProgress((s) => s.undoCheckIn)
  const setDayNote = useProgress((s) => s.setDayNote)
  const addWrong = useProgress((s) => s.addWrong)
  const celebration = useProgress((s) => s.celebration)
  const [burst, setBurst] = useState(0)

  const prog = progressOf(byPlan, planId)
  const state = useMemo(
    () => ({ itemDone: prog.itemDone, dayDone: prog.dayDone }),
    [prog.itemDone, prog.dayDone],
  )
  const dueToday = useMemo(
    () => (date === today ? reviewBuckets(plan, prog.templates, today).due : []),
    [plan, prog.templates, date, today],
  )
  const progress = dayProgress(index.dayByDate.get(date) ?? plan.days[0], state)
  const checked = prog.dayDone[date] === true
  const isToday = date === today

  const mood = checked ? 'happy' : isToday ? 'idle' : 'sleepy'
  const statusText = checked
    ? `已打卡 · 必做 ${progress.requiredDone}/${progress.required}`
    : progress.allRequiredDone
      ? '必做都勾完了，打个卡吧'
      : `还剩 ${progress.required - progress.requiredDone} 项必做`

  const onCheckIn = () => {
    checkIn(planId, date, progress.requiredIndexes)
    if (celebration !== 'mascot') setBurst((n) => n + 1)
  }

  return (
    <>
      {burst ? <CelebrationBurst kind={celebration} playKey={burst} /> : null}
      <section className="mt-4 flex items-center gap-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
        {mood === 'happy' && celebration === 'trophy' ? (
          <Trophy />
        ) : mood === 'happy' && celebration === 'fireworks' ? (
          <Fireworks />
        ) : (
          <Mascot mood={mood} />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-200">{statusText}</p>
          {progress.optional ? (
            <p className="mt-1 text-xs text-slate-500">
              选做 {progress.optionalDone}/{progress.optional}
            </p>
          ) : null}
          {checked ? (
            <button
              type="button"
              onClick={() => undoCheckIn(planId, date)}
              className="mt-3 rounded-2xl bg-slate-800 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-700"
            >
              撤销打卡
            </button>
          ) : (
            <button
              type="button"
              onClick={onCheckIn}
              className="mt-3 rounded-2xl bg-sky-500 px-4 py-2 text-sm font-medium text-[#0b1220] transition hover:bg-sky-400"
            >
              {date < today ? '补卡' : '完成打卡'}
            </button>
          )}
        </div>
      </section>

      {index.dayByDate.get(date)?.goal ? (
        <p className="mt-4 rounded-2xl bg-slate-900/50 px-3.5 py-2.5 text-xs leading-5 text-slate-400 ring-1 ring-white/5">
          {index.dayByDate.get(date)?.goal}
        </p>
      ) : null}

      <section className="mt-4 space-y-2">
        {(index.dayByDate.get(date)?.items ?? []).map((item, itemIndex) => (
          <ItemRow
            key={`${date}#${itemIndex}`}
            item={item}
            problem={item.problemId == null ? null : (problemById.get(item.problemId) ?? null)}
            done={state.itemDone[`${date}#${itemIndex}`] === true}
            onToggle={() => toggleItem(planId, date, itemIndex)}
            onAddWrong={
              item.problemId == null ? undefined : () => addWrong(planId, item.code ?? String(item.problemId))
            }
          />
        ))}
      </section>

      {dueToday.length ? (
        <section className="mt-4 rounded-2xl bg-violet-500/10 px-3.5 py-3 ring-1 ring-violet-500/20">
          <p className="text-xs font-medium text-violet-300">今天到期的模板复习</p>
          <ul className="mt-1.5 space-y-1">
            {dueToday.map((item) => (
              <li
                key={item.templateId}
                className="flex items-center justify-between gap-2 text-sm leading-5 text-slate-200"
              >
                <span className="min-w-0 truncate">{item.name}</span>
                <span className="shrink-0 text-[11px] text-violet-300/80">
                  第 {item.round + 1} 轮{item.overdue ? ' · 逾期' : ''}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[11px] text-slate-500">去「模板」页打勾</p>
        </section>
      ) : null}

      {index.dayByDate.get(date)?.templateReview ? (
        <section className="mt-4 rounded-2xl bg-violet-500/10 px-3.5 py-3 ring-1 ring-violet-500/20">
          <p className="text-xs font-medium text-violet-300">模板复习</p>
          <p className="mt-1 text-sm leading-5 text-slate-200">
            {index.dayByDate.get(date)?.templateReview}
          </p>
        </section>
      ) : null}

      <section className="mt-4">
        <label className="text-xs text-slate-500" htmlFor={`note-${planId}-${date}`}>
          今日复盘
        </label>
        <textarea
          id={`note-${planId}-${date}`}
          value={prog.dayNotes[date] ?? ''}
          onChange={(event) => setDayNote(planId, date, event.target.value)}
          rows={2}
          placeholder="写点卡住的地方、明天的打算…"
          className="mt-1.5 w-full resize-none rounded-2xl bg-slate-900/80 px-3.5 py-2.5 text-sm leading-5 text-slate-200 ring-1 ring-white/5 placeholder:text-slate-600 focus:outline-none focus:ring-sky-500/40"
        />
      </section>

      {index.dayByDate.get(date)?.note ? (
        <p className="mt-3 px-1 text-xs leading-5 text-slate-500">{index.dayByDate.get(date)?.note}</p>
      ) : null}
    </>
  )
}
