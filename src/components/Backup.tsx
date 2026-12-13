import { useRef, useState, type ChangeEvent } from 'react'
import { Capacitor } from '@capacitor/core'
import { Download, Upload } from 'lucide-react'
import { todayIso } from '../lib/date'
import { backupSummary, parseBackup, serializeBackup, type BackupPlan, type BackupState } from '../lib/backup'
import { applyReminder, formatTime, remindersSupported, type ReminderSettings } from '../lib/reminder'
import { useProgress, type Celebration } from '../store/useProgress'
import { allPlanEntries, usePlansStore } from '../store/usePlan'
import { PlanManager } from './PlanManager'
import { Fireworks } from './Fireworks'
import { Trophy } from './Trophy'
import { Mascot } from './Mascot'

const CELEBRATIONS: { key: Celebration; label: string; hint: string }[] = [
  { key: 'mascot', label: '小步', hint: '吉祥物跳一下' },
  { key: 'trophy', label: '奖杯', hint: '金奖杯升起 + 彩纸' },
  { key: 'fireworks', label: '烟花', hint: '满屏炸开' },
]

interface Pending {
  byPlan: Record<string, BackupState>
  plans: BackupPlan[]
  exportedAt: string
  summary: string
}

export function Backup() {
  const byPlan = useProgress((s) => s.byPlan)
  const lastBackupAt = useProgress((s) => s.lastBackupAt)
  const theme = useProgress((s) => s.theme)
  const celebration = useProgress((s) => s.celebration)
  const reminder = useProgress((s) => s.reminder)
  const replaceByPlan = useProgress((s) => s.replaceByPlan)
  const markBackedUp = useProgress((s) => s.markBackedUp)
  const setTheme = useProgress((s) => s.setTheme)
  const setCelebration = useProgress((s) => s.setCelebration)
  const setReminder = useProgress((s) => s.setReminder)
  const restorePlans = usePlansStore((s) => s.restorePlans)

  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportBackup = async () => {
    const exportedAt = new Date().toISOString()
    const text = serializeBackup(byPlan, exportedAt, allPlanEntries())
    const name = `kuibu-backup-${todayIso()}.json`
    try {
      if (Capacitor.isNativePlatform()) {
        const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
        const { Share } = await import('@capacitor/share')
        await Filesystem.writeFile({
          path: name,
          data: text,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        })
        const { uri } = await Filesystem.getUri({ path: name, directory: Directory.Cache })
        await Share.share({ title: '跬步进度备份', url: uri, dialogTitle: '把备份存到…' })
        markBackedUp(exportedAt)
        setMessage('已导出，建议存到微信收藏或网盘')
      } else {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = name
        anchor.click()
        URL.revokeObjectURL(url)
        markBackedUp(exportedAt)
        setMessage('已下载备份文件')
      }
    } catch (error) {
      const text = String(error)
      setMessage(text.includes('canceled') ? '已取消导出' : `导出失败：${text}`)
    }
  }

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const result = parseBackup(await file.text())
    if (!result.ok) {
      setPending(null)
      setMessage(result.error)
      return
    }
    setPending({
      byPlan: result.byPlan,
      plans: result.plans,
      exportedAt: result.exportedAt,
      summary: backupSummary(
        result.byPlan,
        result.plans.length > 0 ? result.plans.length : Object.keys(result.byPlan).length,
      ),
    })
    setMessage('')
  }

  const confirmImport = () => {
    if (!pending) return
    const added = restorePlans(pending.plans)
    replaceByPlan(pending.byPlan)
    setPending(null)
    setMessage(
      added > 0
        ? `已导入：恢复 ${added} 个计划，进度已覆盖为备份内容`
        : '已导入，进度已覆盖为备份内容',
    )
  }

  const updateReminder = async (patch: Partial<ReminderSettings>) => {
    const next = { ...reminder, ...patch }
    setReminder(patch)
    const result = await applyReminder(next)
    setMessage(result.message)
  }

  return (
    <>
      <PlanManager />

      <section className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
        <p className="text-xs font-medium text-slate-400">备份与恢复</p>
        <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
          计划和进度都存在本机 WebView 里，卸载或清数据会丢。导出的备份同时包含学习计划与打卡进度，存到微信收藏/网盘，换机或重装后导入即可一并恢复。
        </p>
        <p className="mt-2 text-xs text-slate-400">
          上次备份：{lastBackupAt ? lastBackupAt.slice(0, 16).replace('T', ' ') : '还没有备份过'}
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => void exportBackup()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-sky-500 px-3 py-2.5 text-sm font-medium text-[#0b1220] transition hover:bg-sky-400"
          >
            <Download className="h-4 w-4" />
            导出备份
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-slate-800 px-3 py-2.5 text-sm text-slate-200 transition hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            导入备份
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="选择备份文件"
            onChange={(event) => void onFile(event)}
            className="hidden"
          />
        </div>

        {pending ? (
          <div className="mt-3 rounded-2xl bg-amber-500/10 px-3.5 py-3 ring-1 ring-amber-500/25">
            <p className="text-sm text-amber-200">导入会恢复备份中的计划，并覆盖当前进度</p>
            <p className="mt-1 text-[11px] leading-4 text-amber-200/80">{pending.summary}</p>
            {pending.exportedAt ? (
              <p className="mt-0.5 text-[11px] text-amber-200/60">
                备份于 {pending.exportedAt.slice(0, 16).replace('T', ' ')}
              </p>
            ) : null}
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={confirmImport}
                className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-medium text-[#0b1220] transition hover:bg-amber-400"
              >
                确认导入
              </button>
              <button
                type="button"
                onClick={() => setPending(null)}
                className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-slate-700"
              >
                取消
              </button>
            </div>
          </div>
        ) : null}

        {message ? <p className="mt-2.5 text-xs text-slate-400">{message}</p> : null}
      </section>

      <section className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
        <p className="text-xs font-medium text-slate-400">外观</p>
        <div className="mt-2.5 flex gap-2">
          {(['dark', 'light'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
              className={`flex-1 rounded-2xl px-3 py-2 text-sm transition ${
                theme === value
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                  : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {value === 'dark' ? '深色' : '浅色'}
            </button>
          ))}
        </div>

        <p className="mt-4 text-xs font-medium text-slate-400">打卡动画</p>
        <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
          打卡成功时播哪一种。待机和欠账状态始终是小步。
        </p>
        <div className="mt-2.5 flex gap-2">
          {CELEBRATIONS.map(({ key, label, hint }) => (
            <button
              key={key}
              type="button"
              onClick={() => setCelebration(key)}
              aria-pressed={celebration === key}
              aria-label={`打卡动画：${label}`}
              className={`flex flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-2.5 transition ${
                celebration === key
                  ? 'bg-sky-500/20 ring-1 ring-sky-400/40'
                  : 'bg-slate-800/70 ring-1 ring-transparent hover:bg-slate-800'
              }`}
            >
              <span className="flex h-11 items-center">
                {key === 'trophy' ? (
                  <Trophy size={44} />
                ) : key === 'fireworks' ? (
                  <Fireworks size={44} />
                ) : (
                  <Mascot mood="happy" size={44} />
                )}
              </span>
              <span
                className={`text-xs ${celebration === key ? 'text-sky-200' : 'text-slate-300'}`}
              >
                {label}
              </span>
              <span className="text-[10px] leading-3 text-slate-500">{hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-400">每日提醒</p>
          <button
            type="button"
            onClick={() => void updateReminder({ enabled: !reminder.enabled })}
            aria-pressed={reminder.enabled}
            className={`rounded-full px-3 py-1 text-xs transition ${
              reminder.enabled
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {reminder.enabled ? '已开启' : '已关闭'}
          </button>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <label className="text-xs text-slate-500" htmlFor="reminder-time">
            提醒时间
          </label>
          <input
            id="reminder-time"
            type="time"
            value={formatTime(reminder.hour, reminder.minute)}
            onChange={(event) => {
              const [hour, minute] = event.target.value.split(':').map(Number)
              if (Number.isFinite(hour) && Number.isFinite(minute)) {
                void updateReminder({ hour, minute })
              }
            }}
            className="rounded-xl bg-slate-950/60 px-3 py-1.5 text-sm text-slate-200 ring-1 ring-white/5 focus:outline-none focus:ring-sky-500/40"
          />
        </div>
        <p className="mt-2 text-[11px] leading-4 text-slate-500">
          {remindersSupported()
            ? '每天到点发一条通知，点开就是跬步。首次开启会请求通知权限。'
            : '每日提醒只在手机 App 内生效，浏览器预览里不会发通知。'}
        </p>
      </section>
    </>
  )
}
