import { useId } from 'react'

const SPARK = 'M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z'

export function Trophy({ size = 88 }: { size?: number }) {
  const uid = useId().replace(/:/g, '')
  const gold = `trophy-gold-${uid}`
  const clip = `trophy-clip-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="trophy"
      role="img"
      aria-label="奖杯"
    >
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <clipPath id={clip}>
          <path d="M28 20 H72 V34 C72 50 62 61 50 61 C38 61 28 50 28 34 Z" />
        </clipPath>
      </defs>

      <ellipse className="trophy-glow" cx="50" cy="46" rx="34" ry="34" fill="#f59e0b" opacity="0.14" />
      <ellipse
        className="trophy-shadow"
        cx="50"
        cy="92"
        rx="22"
        ry="4"
        fill="var(--mascot-shadow, #020617)"
        opacity="0.5"
      />

      <g className="trophy-lift">
        <path
          d="M28 25 C15 25 13 40 27 44"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M72 25 C85 25 87 40 73 44"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <rect x="45" y="58" width="10" height="14" rx="2" fill="#d97706" />
        <rect x="36" y="70" width="28" height="8" rx="2.5" fill="#b45309" />
        <rect x="29" y="77" width="42" height="9" rx="3.5" fill="#92400e" />
        <rect x="33" y="79.5" width="34" height="2.5" rx="1.25" fill="#fbbf24" opacity="0.55" />

        <path d="M28 20 H72 V34 C72 50 62 61 50 61 C38 61 28 50 28 34 Z" fill={`url(#${gold})`} />
        <g clipPath={`url(#${clip})`}>
          <g transform="rotate(18 50 40)">
            <rect
              className="trophy-shine"
              x="-14"
              y="6"
              width="12"
              height="68"
              fill="#fffbeb"
              opacity="0.5"
            />
          </g>
        </g>
        <rect x="25" y="16" width="50" height="7" rx="3.5" fill="#fcd34d" />
        <g transform="translate(50 36) scale(2.1)">
          <path className="trophy-star" d={SPARK} fill="#fffbeb" opacity="0.9" />
        </g>
      </g>

      <g transform="translate(18 26)">
        <path className="trophy-spark trophy-spark-1" d={SPARK} fill="#fbbf24" />
      </g>
      <g transform="translate(84 22)">
        <path className="trophy-spark trophy-spark-2" d={SPARK} fill="#fde68a" />
      </g>
      <g transform="translate(80 66)">
        <path className="trophy-spark trophy-spark-3" d={SPARK} fill="#f59e0b" />
      </g>
    </svg>
  )
}