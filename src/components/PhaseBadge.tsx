import { phaseColor, tint } from '../lib/color'

export function PhaseBadge({ name, index = -1 }: { name: string; index?: number }) {
  if (!name) return null
  const color = phaseColor(name, index)
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ color, backgroundColor: tint(color) }}
    >
      {name}
    </span>
  )
}