import { useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { formatMonthDay } from '../lib/date'
import { progressOf, useProgress } from '../store/useProgress'

export function WrongBook({ planId }: { planId: string }) {
  const byPlan = useProgress((s) => s.byPlan)
  const addWrong = useProgress((s) => s.addWrong)
  const updateWrong = useProgress((s) => s.updateWrong)
  const toggleResolved = useProgress((s) => s.toggleWrongResolved)
  const removeWrong = useProgress((s) => s.removeWrong)

  const [code, setCode] = useState('')
  const [showResolved, setShowResolved] = useState(false)

  const wrongBook = planId ? progressOf(byPlan, planId).wrongBook : []
  const open = wrongBook.filter((entry) => !entry.resolved).length
  const entries = showResolved ? wrongBook : wrongBook.filter((entry) => !entry.resolved)

  const submit = () => {
    const value = code.trim()
    if (!value || !planId) return
    addWrong(planId, value)
    setCode('')
  }

  return (
    <section className="mt-5 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-400">错题本</p>
        <button
          type="button"
          onClick={() => setShowResolved(!showResolved)}
          aria-pressed={showResolved}
          className={`rounded-full px-2.5 py-1 text-[11px] transition ${
            showResolved
              ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          {showResolved ? '含已解决' : '只看未解决'}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        未解决 {open} · 共 {wrongBook.length} 条
      </p>

      <div className="mt-3 flex items-center gap-2">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submit()
          }}
          placeholder="题号，如 P1102"
          aria-label="新增错题题号"
          className="min-w-0 flex-1 rounded-xl bg-slate-950/60 px-3 py-2 font-mono text-xs text-slate-200 ring-1 ring-white/5 placeholder:font-sans placeholder:text-slate-600 focus:outline-none focus:ring-sky-500/40"
        />
        <button
          type="button"
          onClick={submit}
          aria-label="添加错题"
          className="rounded-xl bg-amber-500/20 p-2 text-amber-300 ring-1 ring-amber-400/40 transition hover:bg-amber-500/30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {entries.map((entry) => (
          <article
            key={entry.id}
            className={`rounded-2xl bg-slate-950/50 px-3 py-2.5 ring-1 ring-white/5 ${
              entry.resolved ? 'opacity-60' : ''
            }`}
          >
            <div className="flex items-center gap-2">
              <input
                value={entry.code}
                onChange={(event) => updateWrong(planId, entry.id, { code: event.target.value })}
                aria-label="题号"
                className="w-28 shrink-0 rounded-lg bg-slate-900 px-2 py-1 font-mono text-xs text-slate-200 ring-1 ring-white/5 focus:outline-none focus:ring-sky-500/40"
              />
              <span className="text-[11px] text-slate-600">{formatMonthDay(entry.createdAt)}</span>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleResolved(planId, entry.id)}
                  aria-pressed={entry.resolved}
                  aria-label={entry.resolved ? '标记未解决' : '标记已解决'}
                  className={`rounded-lg p-1.5 transition ${
                    entry.resolved
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-500 hover:bg-slate-800 hover:text-emerald-300'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </button>
                <button
                  type="button"
                  onClick={() => removeWrong(planId, entry.id)}
                  aria-label="删除这条错题"
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <input
              value={entry.point}
              onChange={(event) => updateWrong(planId, entry.id, { point: event.target.value })}
              placeholder="考点"
              aria-label="考点"
              className="mt-2 w-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 ring-1 ring-white/5 placeholder:text-slate-600 focus:outline-none focus:ring-sky-500/40"
            />
            <input
              value={entry.stuck}
              onChange={(event) => updateWrong(planId, entry.id, { stuck: event.target.value })}
              placeholder="卡在哪"
              aria-label="卡在哪"
              className="mt-1.5 w-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 ring-1 ring-white/5 placeholder:text-slate-600 focus:outline-none focus:ring-sky-500/40"
            />
          </article>
        ))}
        {entries.length === 0 ? (
          <p className="rounded-2xl bg-slate-950/40 px-3 py-4 text-center text-xs text-slate-500 ring-1 ring-white/5">
            {wrongBook.length === 0 ? '还没有错题，保持住' : '没有未解决的错题'}
          </p>
        ) : null}
      </div>
    </section>
  )
}
