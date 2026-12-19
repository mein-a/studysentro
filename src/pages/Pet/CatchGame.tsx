import { useCallback, useEffect, useRef, useState } from 'react'
import Button from '../../components/common/Button'

const W = 320
const H = 380
const SECONDS = 30
const GOOD = ['🍎', '🌿', '⭐', '🍌']
const BAD = '🪨'

interface Drop {
  x: number
  y: number
  v: number
  emoji: string
}

/**
 * "Catch the treats": move the basket (mouse, finger or the arrow keys) to catch falling treats for 30
 * seconds. Treats give a point, rocks take two away. `onDone` gets the final score.
 */
export default function CatchGame({ onDone }: { onDone: (score: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<'idle' | 'play' | 'done'>('idle')
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(SECONDS)
  const state = useRef({ x: W / 2, drops: [] as Drop[], score: 0, keys: { l: false, r: false } })

  const start = () => {
    state.current = { x: W / 2, drops: [], score: 0, keys: { l: false, r: false } }
    setScore(0)
    setLeft(SECONDS)
    setPhase('play')
  }

  const moveTo = useCallback((clientX: number) => {
    const c = canvas.current
    if (!c) return
    const r = c.getBoundingClientRect()
    state.current.x = Math.max(24, Math.min(W - 24, ((clientX - r.left) / r.width) * W))
  }, [])

  useEffect(() => {
    if (phase !== 'play') return
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    const s = state.current
    let raf = 0
    let last = performance.now()
    let spawn = 0
    const began = last
    let lastShown = SECONDS

    const key = (down: boolean) => (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') s.keys.l = down
      if (e.key === 'ArrowRight') s.keys.r = down
    }
    const kd = key(true)
    const ku = key(false)
    addEventListener('keydown', kd)
    addEventListener('keyup', ku)

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const elapsed = (now - began) / 1000
      if (s.keys.l) s.x = Math.max(24, s.x - 280 * dt)
      if (s.keys.r) s.x = Math.min(W - 24, s.x + 280 * dt)

      spawn -= dt
      if (spawn <= 0) {
        spawn = 0.55 + Math.random() * 0.4
        const bad = Math.random() < 0.22
        s.drops.push({
          x: 20 + Math.random() * (W - 40),
          y: -20,
          v: 110 + Math.random() * 90 + elapsed * 2,
          emoji: bad ? BAD : GOOD[Math.floor(Math.random() * GOOD.length)],
        })
      }
      for (const d of s.drops) d.y += d.v * dt
      // Catch: a drop touching the basket.
      s.drops = s.drops.filter((d) => {
        if (d.y > H - 54 && d.y < H - 14 && Math.abs(d.x - s.x) < 34) {
          s.score = Math.max(0, s.score + (d.emoji === BAD ? -2 : 1))
          setScore(s.score)
          return false
        }
        return d.y < H + 20
      })

      ctx.clearRect(0, 0, W, H)
      ctx.font = '28px serif'
      ctx.textAlign = 'center'
      for (const d of s.drops) ctx.fillText(d.emoji, d.x, d.y)
      ctx.font = '40px serif'
      ctx.fillText('🧺', s.x, H - 14)

      const remaining = Math.max(0, Math.ceil(SECONDS - elapsed))
      if (remaining !== lastShown) {
        lastShown = remaining
        setLeft(remaining)
      }
      if (elapsed >= SECONDS) {
        setPhase('done')
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('keydown', kd)
      removeEventListener('keyup', ku)
    }
  }, [phase])

  return (
    <div className="catch">
      <div className="row sb small">
        <strong>Score: {score}</strong>
        <span>⏱ {left}s</span>
      </div>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        className="catch-canvas"
        aria-label="Catch the treats game"
        onPointerMove={(e) => moveTo(e.clientX)}
        onPointerDown={(e) => moveTo(e.clientX)}
      />
      {phase === 'idle' && (
        <div className="catch-over">
          <p>
            Catch 🍎🌿⭐🍌 and dodge 🪨.
            <br />
            <span className="small muted">Move the mouse or finger, or use the ← → keys.</span>
          </p>
          <Button variant="primary" onClick={start}>
            Start
          </Button>
        </div>
      )}
      {phase === 'done' && (
        <div className="catch-over">
          <p>
            <strong>Time’s up! Score: {score}</strong>
          </p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Button variant="accent" onClick={() => onDone(score)}>
              Give happiness to the pet
            </Button>
            <Button onClick={start}>Play again</Button>
          </div>
        </div>
      )}
    </div>
  )
}
