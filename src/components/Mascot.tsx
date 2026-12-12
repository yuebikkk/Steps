export type MascotMood = 'idle' | 'happy' | 'sleepy'

const SPARK = 'M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z'

export function Mascot({ mood, size = 88 }: { mood: MascotMood; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`mascot mascot-${mood}`}
      role="img"
      aria-label="小步"
    >
      <defs>
        <linearGradient id="mascot-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>

      <ellipse
        className="mascot-shadow"
        cx="50"
        cy="91"
        rx="24"
        ry="4"
        fill="var(--mascot-shadow, #020617)"
        opacity="0.5"
      />

      <g className="mascot-hop">
        <ellipse className="mascot-foot mascot-foot-l" cx="38" cy="83" rx="8" ry="5" fill="#0284c7" />
        <ellipse className="mascot-foot mascot-foot-r" cx="62" cy="83" rx="8" ry="5" fill="#0284c7" />

        <g className="mascot-squash">
          <g className="mascot-sprout">
            <path
              d="M50 25 C50 18 50 13 50 9"
              fill="none"
              stroke="#16a34a"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path d="M50 14 C44 13 40 9 40 4 C46 5 50 9 50 14 Z" fill="#4ade80" />
            <path d="M50 17 C56 16 60 12 60 7 C54 8 50 12 50 17 Z" fill="#22c55e" />
          </g>

          {mood === 'happy' ? (
            <g fill="none" stroke="#0284c7" strokeWidth="5.5" strokeLinecap="round">
              <path className="mascot-arm mascot-arm-l" d="M22 56 Q13 50 12 42" />
              <path className="mascot-arm mascot-arm-r" d="M78 56 Q87 50 88 42" />
            </g>
          ) : null}

          <rect x="18" y="22" width="64" height="58" rx="26" fill="url(#mascot-body)" />
          <ellipse cx="50" cy="32" rx="17" ry="6" fill="#e0f2fe" opacity="0.35" />

          {mood === 'happy' ? (
            <g fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round">
              <path d="M33 52 Q39 44 45 52" />
              <path d="M55 52 Q61 44 67 52" />
            </g>
          ) : mood === 'sleepy' ? (
            <g fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round">
              <path d="M33 50 Q39 54 45 50" />
              <path d="M55 50 Q61 54 67 50" />
            </g>
          ) : (
            <g className="mascot-eyes">
              <g className="mascot-look">
                <ellipse cx="39" cy="50" rx="5" ry="6" fill="#0f172a" />
                <ellipse cx="61" cy="50" rx="5" ry="6" fill="#0f172a" />
                <circle cx="40.8" cy="47.5" r="1.8" fill="#f8fafc" />
                <circle cx="62.8" cy="47.5" r="1.8" fill="#f8fafc" />
              </g>
            </g>
          )}

          <ellipse cx="29" cy="59" rx="5" ry="3" fill="#f472b6" opacity="0.45" />
          <ellipse cx="71" cy="59" rx="5" ry="3" fill="#f472b6" opacity="0.45" />

          {mood === 'happy' ? (
            <g>
              <path d="M42 60 Q50 71 58 60 Z" fill="#0f172a" />
              <ellipse cx="50" cy="63.8" rx="3" ry="1.6" fill="#fb7185" />
            </g>
          ) : mood === 'sleepy' ? (
            <ellipse cx="50" cy="63" rx="2.6" ry="3.2" fill="#0f172a" />
          ) : (
            <path
              d="M45 62 Q50 66 55 62"
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}
        </g>
      </g>

      {mood === 'happy' ? (
        <g fill="#fbbf24">
          <g transform="translate(17 28)">
            <path className="mascot-spark mascot-spark-1" d={SPARK} />
          </g>
          <g transform="translate(85 22)">
            <path className="mascot-spark mascot-spark-2" d={SPARK} />
          </g>
          <g transform="translate(81 72)">
            <path className="mascot-spark mascot-spark-3" d={SPARK} />
          </g>
        </g>
      ) : null}

      {mood === 'sleepy' ? (
        <g fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(70 30)">
            <path className="mascot-z mascot-z-1" d="M0 0 h7 l-7 7 h7" />
          </g>
          <g transform="translate(80 20)">
            <path className="mascot-z mascot-z-2" d="M0 0 h5 l-5 5 h5" />
          </g>
          <g transform="translate(88 12)">
            <path className="mascot-z mascot-z-3" d="M0 0 h4 l-4 4 h4" />
          </g>
        </g>
      ) : null}
    </svg>
  )
}