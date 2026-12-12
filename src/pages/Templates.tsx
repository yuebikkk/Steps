import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { TemplateState } from '../types'
import { usePlans } from '../store/usePlan'
import { formatMonthDay, todayIso } from '../lib/date'
import { REVIEW_OFFSETS, reviewBuckets } from '../lib/review'
import { progressOf, useProgress } from '../store/useProgress'
import { PlanPicker } from '../components/PlanPicker'

function RoundDots({
  state,
  current,
  onToggle,
}: {
  state: TemplateState | undefined
  current: number | null
  onToggle: (round: number) => void
}) {
  return (
    <div className="flex items-center gap-1.5">
      {REVIEW_OFFSETS.map((offset, round) => {
        const done = state?.reviews[round] === true
        return (
          <button
            key={offset}
            type="button"
            onClick={() => onToggle(round)}
            aria-pressed={done}
            aria-label={`第 ${round + 1} 轮复习（+${offset} 天）`}
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ring-1 transition ${
              done
                ? 'bg-emerald-500 text-[#0b1220] ring-emerald-400'
                : round === current
                  ? 'bg-violet-500/20 text-violet-200 ring-violet-400/50'
                  : 'bg-slate-950/60 text-slate-500 ring-slate-600 hover:ring-slate-400'
            }`}
          >
            {done ? <Check className="h-3 w-3" strokeWidth={3} /> : round + 1}
          </button>
        )
      })}
    </div>
  )
}

export function Templates() {
  const today = todayIso()
  const { enabled } = usePlans()
  const templatePlans = enabled.filter((index) => index.plan.templates.length > 0)
  const [planId, setPlanId] = useState<string | null>(null)
  const active = templatePlans.find((index) => index.id === planId) ?? templatePlans[0]

  const byPlan = useProgress((s) => s.byPlan)
  const markLearned = useProgress((s) => s.markTemplateLearned)
  const toggleReview = useProgress((s) => s.toggleTemplateReview)
  const resetTemplate = useProgress((s) => s.resetTemplate)

  const plan = active?.plan
  const templates = active ? progressOf(byPlan, active.id).templates : {}
  const buckets = useMemo(
    () => (plan ? reviewBuckets(plan, templates, today) : null),
    [plan, templates, today],
  )

  return (
    <div className="safe-top mx-auto max-w-md px-4 pb-6">
      <header>
        <p className="text-xs text-slate-500">模板复习</p>
        <h1 className="mt-0.5 text-lg font-semibold text-slate-100">
          今日待复习 {buckets?.due.length ?? 0}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          已掌握 {buckets?.mastered.length ?? 0}/{plan?.templates.length ?? 0} · 学会后 +2 / +7 / +14 / +28 天各复习一轮
        </p>
      </header>

      <PlanPicker options={templatePlans} value={active?.id ?? ''} onChange={setPlanId} />

      {!plan ? (
        <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
          显示中的计划都没有复习项
        </p>
      ) : plan.templates.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-slate-900/60 px-3.5 py-6 text-center text-sm text-slate-500 ring-1 ring-white/5">
          这份计划没有安排复习项
        </p>
      ) : (
        <>
          <section className="mt-4 space-y-2">
            <h2 className="px-1 text-xs font-medium text-violet-300">今日待复习</h2>
            {buckets!.due.map((item) => (
              <article
                key={item.templateId}
                className="rounded-2xl bg-slate-900/80 px-3.5 py-3 ring-1 ring-violet-500/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm leading-5 text-slate-100">{item.name}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      第 {item.round + 1} 轮 · 到期 {formatMonthDay(item.dueDate)}
                      {item.overdue ? <span className="ml-1.5 text-amber-300">已逾期</span> : null}
                    </p>
                  </div>
                  <RoundDots
                    state={templates[String(item.templateId)]}
                    current={item.round}
                    onToggle={(round) => toggleReview(active!.id, item.templateId, round)}
                  />
                </div>
                <p className="mt-1.5 text-[11px] leading-4 text-slate-500">{item.requirement}</p>
                <button
                  type="button"
                  onClick={() => resetTemplate(active!.id, item.templateId)}
                  className="mt-2 rounded-lg px-2 py-1 text-[11px] text-slate-500 ring-1 ring-white/5 transition hover:text-rose-300"
                >
                  撤销学会
                </button>
              </article>
            ))}
            {buckets!.due.length === 0 ? (
              <p className="rounded-2xl bg-slate-900/60 px-3.5 py-4 text-center text-sm text-slate-500 ring-1 ring-white/5">
                今天没有到期的复习
              </p>
            ) : null}
          </section>

          {buckets!.upcoming.length ? (
            <section className="mt-5 space-y-2">
              <h2 className="px-1 text-xs font-medium text-slate-400">后续复习</h2>
              {buckets!.upcoming.map((item) => (
                <article
                  key={item.templateId}
                  className="rounded-2xl bg-slate-900/60 px-3.5 py-3 ring-1 ring-white/5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm leading-5 text-slate-200">{item.name}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        第 {item.round + 1} 轮 · {formatMonthDay(item.dueDate)}
                      </p>
                    </div>
                    <RoundDots
                      state={templates[String(item.templateId)]}
                      current={item.round}
                      onToggle={(round) => toggleReview(active!.id, item.templateId, round)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => resetTemplate(active!.id, item.templateId)}
                    className="mt-2 rounded-lg px-2 py-1 text-[11px] text-slate-500 ring-1 ring-white/5 transition hover:text-rose-300"
                  >
                    撤销学会
                  </button>
                </article>
              ))}
            </section>
          ) : null}

          <section className="mt-5 space-y-2">
            <h2 className="px-1 text-xs font-medium text-slate-400">
              待学会 {buckets!.unlearned.length}
            </h2>
            {buckets!.unlearned.map((item) => (
              <article
                key={item.templateId}
                className="rounded-2xl bg-slate-900/60 px-3.5 py-3 ring-1 ring-white/5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm leading-5 text-slate-200">{item.name}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      计划首学 {item.firstLearn ? formatMonthDay(item.firstLearn) : '未安排'} ·{' '}
                      {item.requirement}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markLearned(active!.id, item.templateId, today)}
                    className="shrink-0 rounded-xl bg-violet-500/20 px-3 py-1.5 text-xs text-violet-200 ring-1 ring-violet-400/40 transition hover:bg-violet-500/30"
                  >
                    标记学会
                  </button>
                </div>
              </article>
            ))}
            {buckets!.unlearned.length === 0 ? (
              <p className="rounded-2xl bg-slate-900/60 px-3.5 py-4 text-center text-sm text-slate-500 ring-1 ring-white/5">
                全部模板都已标记学会
              </p>
            ) : null}
          </section>

          {buckets!.mastered.length ? (
            <section className="mt-5 space-y-2">
              <h2 className="px-1 text-xs font-medium text-emerald-300">
                已掌握 {buckets!.mastered.length}
              </h2>
              {buckets!.mastered.map((item) => (
                <article
                  key={item.templateId}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900/40 px-3.5 py-2.5 ring-1 ring-white/5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm text-slate-400">{item.name}</p>
                    <p className="text-[11px] text-slate-600">
                      学会于 {formatMonthDay(item.learnedDate)} · 四轮完成
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetTemplate(active!.id, item.templateId)}
                    className="shrink-0 rounded-xl px-2.5 py-1 text-[11px] text-slate-500 ring-1 ring-white/5 transition hover:text-slate-300"
                  >
                    重置
                  </button>
                </article>
              ))}
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}
