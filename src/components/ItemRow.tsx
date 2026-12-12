import { Check, ExternalLink, Plus } from 'lucide-react'
import { Browser } from '@capacitor/browser'
import type { PlanItem, PlanProblem } from '../types'
import { difficultyColor, tint } from '../lib/color'

interface Props {
  item: PlanItem
  problem: PlanProblem | null
  done: boolean
  onToggle: () => void
  onAddWrong?: () => void
}

const KIND_LABEL: Record<string, string> = {
  template: '模板',
  task: '任务',
  exam: '真题',
}

export function ItemRow({ item, problem, done, onToggle, onAddWrong }: Props) {
  const url = item.url ?? problem?.url ?? ''
  const difficulty = problem?.difficulty ?? 0

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-slate-900/80 px-3.5 py-3 ring-1 ring-white/5">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={done}
        aria-label={done ? '取消完成' : '标记完成'}
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 transition ${
          done
            ? 'bg-emerald-500 text-[#0b1220] ring-emerald-400'
            : 'bg-slate-950/60 text-transparent ring-slate-600 hover:ring-slate-400'
        }`}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-sm leading-5 ${done ? 'text-slate-500 line-through' : 'text-slate-100'}`}>
          {item.title}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {item.code ? (
            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-400">
              {item.code}
            </span>
          ) : null}
          {item.kind !== 'problem' ? (
            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-400">
              {KIND_LABEL[item.kind]}
            </span>
          ) : null}
          {difficulty ? (
            <span
              className="rounded-md px-1.5 py-0.5 text-[11px]"
              style={{
                color: difficultyColor(difficulty, problem?.list ?? ''),
                backgroundColor: tint(difficultyColor(difficulty, problem?.list ?? '')),
              }}
            >
              难度 {difficulty}
            </span>
          ) : null}
          {item.optional ? (
            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-400">选做</span>
          ) : null}
          {item.review ? (
            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-300">二刷</span>
          ) : null}
        </div>
      </div>

      <div className="mt-0.5 flex shrink-0 flex-col items-center gap-1">
        {url ? (
          <button
            type="button"
            onClick={() => void Browser.open({ url })}
            aria-label="打开题目页面"
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
          >
            <ExternalLink className="h-4 w-4" />
          </button>
        ) : null}
        {onAddWrong ? (
          <button
            type="button"
            onClick={onAddWrong}
            aria-label="加入错题本"
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-amber-300"
          >
            <Plus className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  )
}
