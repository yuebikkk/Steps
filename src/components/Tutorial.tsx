import { useEffect, useMemo, useState } from 'react'
import { Check, Sparkles, X } from 'lucide-react'
import type { TabKey } from './TabBar'
import { Mascot } from './Mascot'
import { EXAMPLE_PROMPT } from './PlanManager'
import { usePlans } from '../store/usePlan'
import { useProgress } from '../store/useProgress'

const WELCOME = [
  {
    title: '欢迎来到跬步',
    body: '更现代的计划软件，把大目标拆成每天能打卡的一小步。',
  },
  {
    title: '与众不同的计划体验',
    body: '多个计划同时存在、各自打卡；今日汇总、月历追踪、阶段验收，进度一目了然。',
  },
  {
    title: '用任何 AI 定制你的计划',
    body: '把「格式说明」发给任意 AI，生成专属的 JSON 计划，导入即可获得每日打卡与进度追踪。',
  },
]

// 卡片浮在底部导航栏上方
const COACH_BOTTOM = { bottom: 'calc(3.75rem + env(safe-area-inset-bottom, 0px))' }

export function Tutorial({
  onNavigate,
  onGoToSettings,
}: {
  onNavigate: (tab: TabKey) => void
  onGoToSettings: () => void
}) {
  const done = useProgress((s) => s.onboardingDone)
  const setDone = useProgress((s) => s.setOnboardingDone)
  const { enabled, all } = usePlans()

  const [phase, setPhase] = useState<'welcome' | 'import' | 'tour'>('welcome')
  const [slide, setSlide] = useState(0)
  const [step, setStep] = useState(0)
  const [copied, setCopied] = useState(false)

  const hasProblems = enabled.some((index) => index.plan.problems.length > 0)
  const hasTemplates = enabled.some((index) => index.plan.templates.length > 0)

  const tourSteps = useMemo(() => {
    const steps: { tab: TabKey; title: string; body: string }[] = [
      { tab: 'today', title: '今日', body: '所有显示中计划的当天任务都汇总在这里，勾完必做项就能打卡。' },
      { tab: 'calendar', title: '计划', body: '月历看每天安排，阶段可折叠、点击跳转，欠账的日子点进去补卡。' },
    ]
    if (hasProblems) {
      steps.push({ tab: 'problems', title: '题单', body: '按题单和状态筛选，手动标 AC 或跳过，不会的题一键加进错题本。' })
    }
    if (hasTemplates) {
      steps.push({ tab: 'templates', title: '模板', body: '标记学会后按 +2 / +7 / +14 / +28 天复习，随时可以撤销学会。' })
    }
    steps.push({ tab: 'progress', title: '进度', body: '统计、阶段进度、错题本都在这里；备份、外观与计划管理在「设置」。' })
    return steps
  }, [hasProblems, hasTemplates])

  // 导入阶段：一旦有计划进来，自动进入功能导览
  useEffect(() => {
    if (phase === 'import' && all.length > 0) setPhase('tour')
  }, [phase, all.length])

  // 导览阶段：每步切到对应页签，让真实页面显示在卡片上方
  useEffect(() => {
    if (phase === 'tour' && !done) onNavigate(tourSteps[step]?.tab ?? 'today')
  }, [phase, step, tourSteps, onNavigate, done])

  if (done) return null

  const finish = () => setDone()
  const lastSlide = slide === WELCOME.length - 1

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(EXAMPLE_PROMPT)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // 剪贴板不可用时，提示词文本本身仍可长按选择复制
    }
  }

  if (phase === 'welcome') {
    return (
      <div className="kb-fade fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        <div className="flex justify-end p-4">
          <button
            type="button"
            onClick={finish}
            aria-label="跳过教程"
            className="rounded-lg p-1.5 text-slate-500 transition hover:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          key={slide}
          className="flex flex-1 flex-col items-center justify-center px-8 text-center"
        >
          <div className="flex h-40 items-center justify-center">
            {slide === 0 ? (
              <Mascot mood="happy" size={124} />
            ) : slide === 1 ? (
              <div className="kb-float flex items-end gap-2.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="kb-pop flex h-16 w-12 flex-col items-center justify-center gap-1.5 rounded-xl bg-slate-800/80 ring-1 ring-white/10"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  >
                    <Check className="h-4 w-4 text-emerald-400" strokeWidth={3} />
                    <span className="h-1 w-6 rounded-full bg-slate-600" />
                    <span className="h-1 w-4 rounded-full bg-slate-700" />
                  </span>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <Sparkles className="kb-twinkle h-12 w-12 text-sky-300" />
                <div className="flex items-center gap-1.5 rounded-2xl bg-slate-800/80 px-4 py-2.5 ring-1 ring-white/10">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="kb-dot h-1.5 w-1.5 rounded-full bg-slate-400"
                      style={{ animationDelay: `${i * 0.18}s` }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
          <h2
            className="kb-slide-up mt-6 text-2xl font-semibold text-slate-50"
            style={{ animationDelay: '0.05s' }}
          >
            {WELCOME[slide].title}
          </h2>
          <p
            className="kb-slide-up mt-3 max-w-xs text-sm leading-6 text-slate-400"
            style={{ animationDelay: '0.12s' }}
          >
            {WELCOME[slide].body}
          </p>
        </div>

        <div className="safe-bottom p-6">
          <div className="mb-5 flex justify-center gap-1.5">
            {WELCOME.map((item, index) => (
              <span
                key={item.title}
                className={`h-1.5 rounded-full transition-all ${
                  index === slide ? 'w-6 bg-sky-400' : 'w-1.5 bg-slate-700'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (lastSlide) {
                onGoToSettings()
                setPhase('import')
              } else {
                setSlide(slide + 1)
              }
            }}
            className="w-full rounded-2xl bg-sky-500 px-4 py-3 text-sm font-medium text-[#0b1220] transition hover:bg-sky-400"
          >
            {lastSlide ? '去导入我的计划' : '下一步'}
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'import') {
    return (
      <div className="kb-rise fixed inset-x-0 z-40 px-4" style={COACH_BOTTOM}>
        <div className="mx-auto max-h-[70vh] max-w-md overflow-y-auto rounded-3xl bg-slate-900 p-4 shadow-xl ring-1 ring-sky-500/30">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium text-sky-200">导入你的学习计划</p>
            <button
              type="button"
              onClick={finish}
              aria-label="跳过教程"
              className="rounded-lg p-0.5 text-slate-500 transition hover:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-5 text-slate-400">
            <li>点「格式说明」，把内容发给任意 AI</li>
            <li>照下面的提示词告诉它你的目标，让它生成一份 JSON 计划</li>
            <li>点「导入计划」选中那个文件</li>
          </ol>

          <div className="mt-3 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-300">可以这样和 AI 说</span>
              <button
                type="button"
                onClick={copyPrompt}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 ring-1 ring-white/10 transition hover:bg-slate-700"
              >
                {copied ? '已复制' : '复制提示词'}
              </button>
            </div>
            <p className="mt-2 select-text whitespace-pre-line text-[11px] leading-5 text-slate-400">
              {EXAMPLE_PROMPT}
            </p>
            <p className="mt-2 text-[10px] text-slate-500">尖括号里换成你自己的情况。</p>
          </div>

          <p className="mt-2 text-[11px] text-slate-500">导入成功后会自动继续介绍其它功能。</p>
        </div>
      </div>
    )
  }

  const current = tourSteps[step] ?? tourSteps[0]
  const lastStep = step === tourSteps.length - 1
  return (
    <div className="kb-rise fixed inset-x-0 z-40 px-4" style={COACH_BOTTOM}>
      <div className="mx-auto max-w-md rounded-3xl bg-slate-900 p-4 shadow-xl ring-1 ring-white/10">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-slate-100">{current.title}</p>
          <span className="text-[11px] text-slate-500">
            {step + 1}/{tourSteps.length}
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-5 text-slate-400">{current.body}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="rounded-xl px-3 py-1.5 text-xs text-slate-500 transition hover:text-slate-300"
          >
            跳过
          </button>
          <button
            type="button"
            onClick={() => (lastStep ? finish() : setStep(step + 1))}
            className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-medium text-[#0b1220] transition hover:bg-sky-400"
          >
            {lastStep ? '开始使用' : '下一步'}
          </button>
        </div>
      </div>
    </div>
  )
}
