const ANGLES = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6)

const SHELLS = [
  { x: 30, y: 34, color: '#fbbf24', delay: '0s' },
  { x: 68, y: 26, color: '#38bdf8', delay: '0.8s' },
  { x: 50, y: 58, color: '#f472b6', delay: '1.6s' },
]

const EMBERS = [
  { x: -12, y: 6 },
  { x: -4, y: 12 },
  { x: 5, y: 10 },
  { x: 13, y: 4 },
]

export function Fireworks({ size = 88 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="fireworks"
      role="img"
      aria-label="烟花"
    >
      <ellipse
        cx="50"
        cy="92"
        rx="22"
        ry="4"
        fill="var(--mascot-shadow, #020617)"
        opacity="0.35"
      />
      {SHELLS.map((shell) => (
        <g key={shell.color} transform={`translate(${shell.x} ${shell.y})`}>
          <circle
            className="fw-flash"
            r="5"
            fill={shell.color}
            style={{ animationDelay: shell.delay }}
          />
          <g className="fw-ring" style={{ animationDelay: shell.delay }}>
            {ANGLES.map((angle) => (
              <line
                key={angle}
                x1={Math.cos(angle) * 5}
                y1={Math.sin(angle) * 5}
                x2={Math.cos(angle) * 14}
                y2={Math.sin(angle) * 14}
                stroke={shell.color}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ))}
          </g>
          <g className="fw-embers" style={{ animationDelay: shell.delay }}>
            {EMBERS.map((ember) => (
              <circle key={`${ember.x}-${ember.y}`} cx={ember.x} cy={ember.y} r="1.6" fill={shell.color} />
            ))}
          </g>
        </g>
      ))}
    </svg>
  )
}