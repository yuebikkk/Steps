import { useEffect, useState } from 'react'
import { Trophy } from './Trophy'
import { Fireworks } from './Fireworks'
import type { Celebration } from '../store/useProgress'

const CONFETTI = ['#fbbf24', '#38bdf8', '#f472b6', '#4ade80', '#a78bfa', '#fb923c']

const SHELL_SPOTS = [
  { left: '8%', top: '18%', size: 150, delay: '0s' },
  { left: '58%', top: '10%', size: 170, delay: '0.22s' },
  { left: '30%', top: '46%', size: 130, delay: '0.44s' },
  { left: '66%', top: '54%', size: 150, delay: '0.66s' },
  { left: '18%', top: '70%', size: 120, delay: '0.88s' },
]

export function CelebrationBurst({ kind, playKey }: { kind: Celebration; playKey: number }) {
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    setPlaying(true)
    const timer = window.setTimeout(() => setPlaying(false), 1900)
    return () => window.clearTimeout(timer)
  }, [playKey])

  if (!playing) return null

  return (
    <div key={playKey} className="burst-overlay" aria-hidden="true">
      {kind === 'fireworks'
        ? SHELL_SPOTS.map((spot) => (
            <div
              key={`${spot.left}-${spot.top}`}
              className="burst-spot"
              style={{
                left: spot.left,
                top: spot.top,
                animationDelay: spot.delay,
              }}
            >
              <Fireworks size={spot.size} />
            </div>
          ))
        : null}

      {kind === 'trophy' ? (
        <>
          <div className="burst-ring" />
          <div className="burst-trophy">
            <Trophy size={176} />
          </div>
        </>
      ) : null}

      <div className="burst-confetti">
        {Array.from({ length: 22 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              backgroundColor: CONFETTI[i % CONFETTI.length],
              animationDelay: `${(i % 7) * 0.1}s`,
              width: i % 3 === 0 ? 6 : 4,
              height: i % 3 === 0 ? 10 : 8,
            }}
          />
        ))}
      </div>
    </div>
  )
}