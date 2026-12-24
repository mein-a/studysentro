import { useEffect, useState } from 'react'
import Button from '../common/Button'

type Phase = 'work' | 'break' | 'long'
const LENGTH: Record<Phase, number> = { work: 25, break: 5, long: 15 }
const LABEL: Record<Phase, string> = { work: 'Focus', break: 'Short break', long: 'Long break' }

/**
 * Pomodoro timer: 25 minutes of focus, 5 minutes of rest, and a 15-minute rest after every fourth round.
 * It is a simple timer (it does not lock the app; use a Focused session for that). The end time is kept,
 * so the timer stays right when the tab is in the background.
 */
export default function Pomodoro() {
  const [phase, setPhase] = useState<Phase>('work')
  const [round, setRound] = useState(0) // finished focus rounds
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (endsAt === null) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [endsAt])

  // When the time is up, move to the next phase and wait for the person to press Start.
  useEffect(() => {
    if (endsAt === null || now < endsAt) return
    navigator.vibrate?.(200)
    setEndsAt(null)
    if (phase === 'work') {
      const next = round + 1
      setRound(next)
      setPhase(next % 4 === 0 ? 'long' : 'break')
    } else setPhase('work')
  }, [now, endsAt, phase, round])

  const left = endsAt === null ? LENGTH[phase] * 60_000 : Math.max(0, endsAt - now)
  const mm = String(Math.floor(left / 60_000)).padStart(2, '0')
  const ss = String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
      <strong aria-live="off" style={{ fontSize: 22, fontVariantNumeric: 'tabular-nums' }}>
        {mm}:{ss}
      </strong>
      <span className="tag">{LABEL[phase]}</span>
      <span className="small muted">Round {round + (phase === 'work' ? 1 : 0)} of 4</span>
      {endsAt === null ? (
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            setNow(Date.now())
            setEndsAt(Date.now() + LENGTH[phase] * 60_000)
          }}
        >
          Start
        </Button>
      ) : (
        <Button size="sm" onClick={() => setEndsAt(null)}>
          Stop
        </Button>
      )}
    </div>
  )
}
