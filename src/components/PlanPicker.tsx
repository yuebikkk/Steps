import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { PlanIndex } from '../store/usePlan'

// 顶部计划选择器：题单 / 模板 / 计划月历 / 进度 共用。
// 自绘下拉，配色与圆角跟 App 一致；计划多时也只占一行，点开才展开列表。
export function PlanPicker({
  options,
  value,
  onChange,
}: {
  options: PlanIndex[]
  value: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const current = options.find((opt) => opt.id === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (options.length <= 1) return null

  return (
    <div ref={rootRef} className="relative mt-3">
      <button
        type="button"
        aria-label="选择计划"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-2xl bg-slate-900 py-2 pl-3.5 pr-3 text-sm text-slate-200 ring-1 ring-white/5 transition focus:outline-none focus:ring-sky-500/40"
      >
        <span className="min-w-0 flex-1 truncate text-left">{current?.plan.meta.title}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="计划列表"
          className="kb-rise absolute z-20 mt-1.5 max-h-64 w-full overflow-auto rounded-2xl bg-slate-900 p-1 shadow-xl ring-1 ring-white/10"
        >
          {options.map((opt) => {
            const selected = opt.id === value
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.id)
                  setOpen(false)
                }}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm transition ${
                  selected ? 'bg-sky-500/15 text-sky-200' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="min-w-0 flex-1 truncate text-left">{opt.plan.meta.title}</span>
                {selected ? <Check className="h-4 w-4 shrink-0 text-sky-300" /> : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
