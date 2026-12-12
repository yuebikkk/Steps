import { BarChart3, BookOpen, CalendarCheck, CalendarDays, ListChecks } from 'lucide-react'

export type TabKey = 'today' | 'calendar' | 'problems' | 'templates' | 'progress'

const TABS: { key: TabKey; label: string; Icon: typeof CalendarCheck }[] = [
  { key: 'today', label: '今日', Icon: CalendarCheck },
  { key: 'calendar', label: '计划', Icon: CalendarDays },
  { key: 'problems', label: '题单', Icon: ListChecks },
  { key: 'templates', label: '模板', Icon: BookOpen },
  { key: 'progress', label: '进度', Icon: BarChart3 },
]

export function TabBar({
  tab,
  available,
  onChange,
}: {
  tab: TabKey
  available: TabKey[]
  onChange: (tab: TabKey) => void
}) {
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-md">
        {TABS.filter(({ key }) => available.includes(key)).map(({ key, label, Icon }) => {
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={active}
              className={`flex flex-1 flex-col items-center gap-1 pt-2.5 pb-1 text-xs transition ${
                active ? 'text-sky-300' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
              <span>{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
