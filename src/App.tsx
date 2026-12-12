import { useEffect, useState } from 'react'
import { TabBar, type TabKey } from './components/TabBar'
import { Calendar } from './pages/Calendar'
import { Problems } from './pages/Problems'
import { Progress } from './pages/Progress'
import { Templates } from './pages/Templates'
import { Today } from './pages/Today'
import { Tutorial } from './components/Tutorial'
import { useProgress } from './store/useProgress'

const TABS: TabKey[] = ['today', 'calendar', 'problems', 'templates', 'progress']

export default function App() {
  const [tab, setTab] = useState<TabKey>('today')
  const [focusDate, setFocusDate] = useState<string | null>(null)
  const [settingsSignal, setSettingsSignal] = useState(0)
  const theme = useProgress((s) => s.theme)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.style.colorScheme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#020617' : '#f1f5f9')
  }, [theme])

  const openDay = (date: string) => {
    setFocusDate(date)
    setTab('calendar')
  }

  const goToSettings = () => {
    setTab('progress')
    setSettingsSignal((n) => n + 1)
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      <main className="pb-24" data-tour="page">
        {tab === 'today' ? <Today /> : null}
        {tab === 'calendar' ? <Calendar focusDate={focusDate} /> : null}
        {tab === 'problems' ? <Problems /> : null}
        {tab === 'templates' ? <Templates /> : null}
        {tab === 'progress' ? (
          <Progress onOpenDay={openDay} settingsSignal={settingsSignal} />
        ) : null}
      </main>
      <TabBar tab={tab} available={TABS} onChange={setTab} />
      <Tutorial onNavigate={setTab} onGoToSettings={goToSettings} />
    </div>
  )
}
