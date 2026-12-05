import type { CSSProperties, ReactNode } from 'react'
import { GEOGUESS_MAX_ROUND_SCORE } from '../../lib/geoguessrMath'

const CONFETTI_PIECES = 14

type SgGuessRevealScoreProps = {
  score: number
  label?: string
  children?: ReactNode
}

export function SgGuessRevealScore({ score, label, children }: SgGuessRevealScoreProps) {
  const perfect = score >= GEOGUESS_MAX_ROUND_SCORE

  return (
    <div className={`sg-guess__score-burst${perfect ? ' is-perfect' : ''}`}>
      {perfect ? (
        <div className="sg-guess__score-fx" aria-hidden>
          <span className="sg-guess__score-ring" />
          <span className="sg-guess__score-ring sg-guess__score-ring--delay" />
          {Array.from({ length: CONFETTI_PIECES }, (_, index) => {
            const angle = (index / CONFETTI_PIECES) * Math.PI * 2
            const dist = 76
            return (
              <span
                key={index}
                className="sg-guess__confetti-piece"
                style={
                  {
                    '--piece': index,
                    '--tx': `${Math.cos(angle) * dist}px`,
                    '--ty': `${Math.sin(angle) * dist}px`,
                  } as CSSProperties
                }
              />
            )
          })}
        </div>
      ) : null}
      <p className="sg-guess__reveal-points">{score.toLocaleString()} pts</p>
      {perfect ? <p className="sg-guess__perfect-flair">Bullseye!</p> : null}
      {label ? <p className="sg-guess__reveal-label">{label}</p> : null}
      {children}
    </div>
  )
}