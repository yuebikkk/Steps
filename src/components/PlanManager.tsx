import { useRef, useState, type ChangeEvent } from 'react'
import { Capacitor } from '@capacitor/core'
import { ChevronDown, ChevronUp, Download, Trash2, Upload } from 'lucide-react'
import type { Plan } from '../types'
import { PLAN_SPEC, parsePlan, planSummary } from '../lib/planFormat'
import samplePlan from '../../docs/plan-sample.json'
import { usePlans, usePlansStore } from '../store/usePlan'
import { useProgress } from '../store/useProgress'

interface Pending {
  plan: Plan
  summary: string
}

const PROMPT_TEMPLATE = `你是我的学习计划助手。请先读完下面的「跬步计划格式说明」和完整样例，再为我生成一份可以直接导入跬步 App 的 JSON 学习计划。

我的情况：
- 目标：（例：备战 2027 年 4 月蓝桥杯 C++ 大学 B 组省赛）
- 现有基础：（例：会基本语法，刷过约 50 道题）
- 每天可投入：（例：工作日 1 小时，周末 3 小时）
- 计划起止：（例：2026-12-10 到 2027-04-10）

要求：
1. 只输出一个符合格式说明的 JSON 对象（app 为 kuibu-plan、version 为 1），不要任何额外解释或 Markdown 代码块以外的文字；
2. 用 phases 把全程拆成几个阶段，每个阶段写清 start/end/content，并给出可检验的 acceptance；
3. days 里每天一个 date/topic/goal/items，必做项不要标 optional，选做才标 optional:true；
4. 需要刷的题目放进 problems，并在当天 items 里用 problemId 关联；需要反复记忆的套路放进 templates 并安排 firstLearn；
5. 最后给 strategy（至少包含 节奏 / 卡住时 / 复习 三类）。

下面是格式说明与完整样例：`

// 直接发给任意 AI 的示例提示词，尖括号里替换成自己的情况即可
export const EXAMPLE_PROMPT = `帮我生成一个学习计划

我的目标：<写清楚你要准备什么，比如 2027 年 3 月的某某考试 / 两个月学会吉他>
截止时间：<到哪天结束，比如 2027 年 4 月 10 日>
每天能投入：<比如工作日 1 小时、周末 3 小时>
基础：<你现在什么水平>
其他要求：<比如前期打基础后期刷真题、每周留一天复盘、必须包含哪些内容>`

const SPEC_TEXT = `${PLAN_SPEC}

---

完整样例（可直接保存为 .json 导入）：

${JSON.stringify(samplePlan, null, 2)}

---

把下面这段提示词连同本文件一起发给任意 AI，就能生成你自己的计划：

${PROMPT_TEMPLATE}
`

export function PlanManager() {
  const { all } = usePlans()
  const setEnabled = usePlansStore((s) => s.setEnabled)
  const addPlan = usePlansStore((s) => s.addPlan)
  const removePlan = usePlansStore((s) => s.removePlan)
  const removePlanProgress = useProgress((s) => s.removePlanProgress)

  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [showSpec, setShowSpec] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportSpec = async () => {
    const name = 'kuibu-plan-spec.md'
    try {
      if (Capacitor.isNativePlatform()) {
        const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
        const { Share } = await import('@capacitor/share')
        await Filesystem.writeFile({
          path: name,
          data: SPEC_TEXT,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        })
        const { uri } = await Filesystem.getUri({ path: name, directory: Directory.Cache })
        await Share.share({ title: '跬步计划格式说明', url: uri, dialogTitle: '把格式说明存到…' })
        setMessage('已导出，发给 AI 就能生成你自己的计划')
      } else {
        const url = URL.createObjectURL(new Blob([SPEC_TEXT], { type: 'text/markdown' }))
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = name
        anchor.click()
        URL.revokeObjectURL(url)
        setMessage('已下载格式说明')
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
    const result = parsePlan(await file.text())
    if (!result.ok) {
      setPending(null)
      setMessage(result.error)
      return
    }
    setPending({ plan: result.plan, summary: result.summary })
    setMessage('')
  }

  const confirmImport = () => {
    if (!pending) return
    addPlan(pending.plan)
    setPending(null)
    setMessage(`已导入「${pending.plan.meta.title}」，和其他计划并存`)
  }

  const doRemove = (id: string, title: string) => {
    if (!window.confirm(`删除「${title}」？它的打卡进度也会一起删掉。`)) return
    removePlan(id)
    removePlanProgress(id)
    setMessage(`已删除「${title}」`)
  }

  return (
    <section className="mt-4 rounded-3xl bg-slate-900/80 p-4 ring-1 ring-white/5">
      <p className="text-xs font-medium text-slate-400">学习计划</p>
      <p className="mt-1.5 text-[11px] leading-4 text-slate-500">
        多个计划可以同时存在、各自打卡。「显示」决定它是否出现在今日 / 月历 / 题单 / 模板里。
      </p>

      {all.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-slate-950/40 px-3.5 py-4 text-center text-xs leading-5 text-slate-500 ring-1 ring-white/5">
          还没有学习计划。点「格式说明」把内容发给任意 AI，让它生成一份 JSON 计划，再点「导入计划」选进来即可。
        </p>
      ) : null}

      <div className="mt-3 space-y-2">
        {all.map((index) => (
          <div
            key={index.id}
            className="flex items-center gap-2.5 rounded-2xl bg-slate-950/50 px-3 py-2.5 ring-1 ring-white/5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-slate-100">{index.plan.meta.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{planSummary(index.plan)}</p>
            </div>
            <button
              type="button"
              onClick={() => setEnabled(index.id, !index.enabled)}
              aria-pressed={index.enabled}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] transition ${
                index.enabled
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                  : 'bg-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              {index.enabled ? '显示' : '隐藏'}
            </button>
            <button
              type="button"
              onClick={() => doRemove(index.id, index.plan.meta.title)}
              aria-label={`删除 ${index.plan.meta.title}`}
              className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2" data-tour="import-actions">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-sky-500 px-3 py-2.5 text-sm font-medium text-[#0b1220] transition hover:bg-sky-400"
        >
          <Upload className="h-4 w-4" />
          导入计划
        </button>
        <button
          type="button"
          onClick={() => void exportSpec()}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-slate-800 px-3 py-2.5 text-sm text-slate-200 transition hover:bg-slate-700"
        >
          <Download className="h-4 w-4" />
          格式说明
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="选择计划文件"
          data-tour="import-input"
          onChange={(event) => void onFile(event)}
          className="hidden"
        />
      </div>

      <button
        type="button"
        onClick={() => setShowSpec(!showSpec)}
        aria-expanded={showSpec}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-800/70 px-3 py-2 text-xs text-slate-300 transition hover:bg-slate-700"
      >
        {showSpec ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        {showSpec ? '收起格式说明' : '在这里看格式说明'}
      </button>

      {showSpec ? (
        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl bg-slate-950/60 px-3 py-2.5 text-[11px] leading-5 text-slate-400 ring-1 ring-white/5">
          {PLAN_SPEC}
        </pre>
      ) : null}

      {pending ? (
        <div className="mt-3 rounded-2xl bg-amber-500/10 px-3.5 py-3 ring-1 ring-amber-500/25">
          <p className="text-sm text-amber-200">导入为新计划</p>
          <p className="mt-1 text-sm text-amber-200">{pending.plan.meta.title}</p>
          <p className="mt-0.5 text-[11px] leading-4 text-amber-200/80">{pending.summary}</p>
          <p className="mt-1 text-[11px] leading-4 text-amber-200/60">
            它会和现有计划并存、各自打卡，不影响别的计划进度。
          </p>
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
  )
}
