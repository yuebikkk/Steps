import { useEffect, useState } from 'react'
import { formatMonthDay, todayIso } from '../lib/date'
import { usePlans } from '../store/usePlan'
import { Backup } from '../components/Backup'
import { PlanPicker } from '../components/PlanPicker'
import { ProgressOverview } from '../components/ProgressOverview'
import { Strategy } from '../components/Strategy'
import { WrongBook } from '../components/WrongBook'

type SubTab = 'overview' | 'wrong' | 'strategy' | 'backup'

const SUBS: { key: SubTab; label: string }[] = [
  { key: 'overview', label: '概览' },
  { key: 'wrong', label: '错题本' },
  { key: 'strategy', label: '计划详情' },
  { key: 'backup', label: '设置' },
]

export function Progress({
  onOpenDay,
  settingsSignal,
}: {
  onOpenDay: (date: string) => void
  settingsSignal?: number
}) {
  const [sub, setSub] = useState<SubTab>('overview')
  const today = todayIso()
  const { enabled } = usePlans()
  const [planId, setPlanId] = useState<string | null>(null)
  const active = enabled.find((index) => index.id === planId) ?? enabled[0]

  // 新手教程「去导入计划」会跳到这里并直接展开「设置」子页
  useEffect(() => {
    if (settingsSignal) setSub('backup')
  }, [settingsSignal])

  const target = active
    ? active.plan.meta.examWindow
      ? `${active.plan.meta.examDate} 开考 ${active.plan.meta.examWindow}`
      : `目标日 ${active.plan.meta.examDate}`
    : ''

  return (
    <div className="safe-top mx-auto max-w-md px-4 pb-6">
      <header>
        <p className="text-xs text-slate-500">
          {formatMonthDay(today)}
          {target ? ` · ${target}` : ''}
        </p>
        <h1 className="mt-0.5 text-lg font-semibold text-slate-100">进度</h1>
      </header>

      <PlanPicker options={enabled} value={active?.id ?? ''} onChange={setPlanId} />

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SUBS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setSub(key)}
            aria-pressed={sub === key}
            className={`rounded-full px-3 py-1 text-xs transition ${
              sub === key
                ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                : 'bg-slate-900 text-slate-400 ring-1 ring-white/5 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'overview' ? <ProgressOverview index={active} onOpenDay={onOpenDay} /> : null}
      {sub === 'wrong' ? <WrongBook planId={active?.id ?? ''} /> : null}
      {sub === 'strategy' ? <Strategy index={active} /> : null}
      {sub === 'backup' ? <Backup /> : null}
    </div>
  )
}
