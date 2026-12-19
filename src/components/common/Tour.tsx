import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { TOUR_STEPS, type TourStep } from '../../data/tourSteps'
import Button from './Button'

interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** Finds the element a step points at (the first match, or the first whose text contains `text`). */
function findTarget(step: TourStep): HTMLElement | null {
  if (!step.target) return null
  const all = [...document.querySelectorAll<HTMLElement>(step.target.css)]
  const wanted = step.target.text?.toLowerCase()
  const found = wanted
    ? all.find((e) => (e.textContent ?? '').toLowerCase().includes(wanted))
    : all[0]
  if (!found) return null
  const r = found.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? found : null // hidden elements (e.g. the sidebar on a phone)
}

/**
 * The first-time tutorial. It opens the right page, dims everything except one button or section, and
 * shows a small card next to it that explains what it does. Next/Back (or the arrow keys) move on;
 * Escape or Skip ends it. If something to point at is not on screen, the card is shown in the middle.
 */
export default function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const targetRef = useRef<HTMLElement | null>(null)
  const navigate = useNavigate()
  const step = TOUR_STEPS[i]
  const last = i === TOUR_STEPS.length - 1

  /** Measures the target and remembers where it is. */
  const measure = useCallback(() => {
    const el = targetRef.current
    if (!el || !el.isConnected) return setBox(null)
    const r = el.getBoundingClientRect()
    setBox(r.width > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null)
  }, [])

  // On every step: open its page, wait for the target to appear, scroll to it, measure it.
  useEffect(() => {
    let cancelled = false
    targetRef.current = null
    setBox(null)
    if (step.route) navigate(step.route)
    let tries = 0
    const look = () => {
      if (cancelled) return
      const el = findTarget(step)
      if (el) {
        targetRef.current = el
        el.scrollIntoView({ block: 'center', behavior: 'auto' })
        requestAnimationFrame(() => !cancelled && measure())
      } else if (step.target && tries++ < 15) setTimeout(look, 100)
    }
    setTimeout(look, step.route ? 120 : 0)
    return () => {
      cancelled = true
    }
    // The step object only changes with `i`; navigate and measure are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i])

  // Keep the highlight on the target when the window is resized or the page scrolls.
  useEffect(() => {
    addEventListener('resize', measure)
    addEventListener('scroll', measure, true)
    return () => {
      removeEventListener('resize', measure)
      removeEventListener('scroll', measure, true)
    }
  }, [measure])

  // Place the card: beside a tall target, otherwise below it, otherwise above it; centred with no target.
  useLayoutEffect(() => {
    const c = cardRef.current
    if (!c) return
    const w = c.offsetWidth
    const h = c.offsetHeight
    const vw = innerWidth
    const vh = innerHeight
    const m = 12
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
    if (!box) return setPos({ top: Math.max(m, (vh - h) / 2), left: Math.max(m, (vw - w) / 2) })
    if (
      (box.height > vh * 0.5 || box.left + box.width < vw * 0.22) &&
      box.left + box.width + w + 2 * m < vw
    )
      return setPos({ top: clamp(box.top, m, vh - h - m), left: box.left + box.width + m + 4 })
    const left = clamp(box.left, m, vw - w - m)
    if (box.top + box.height + h + 2 * m < vh)
      return setPos({ top: box.top + box.height + m + 4, left })
    if (box.top - h - 2 * m > 0) return setPos({ top: box.top - h - m - 4, left })
    setPos({ top: clamp(vh - h - m, m, vh), left })
  }, [box, i])

  // Keyboard: arrows move, Escape closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((n) => Math.min(TOUR_STEPS.length - 1, n + 1))
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  const pad = 6
  return createPortal(
    <div className="tour-layer" role="dialog" aria-modal="true" aria-label="Tutorial">
      {box ? (
        <div
          className="tour-spot"
          style={{
            top: box.top - pad,
            left: box.left - pad,
            width: box.width + pad * 2,
            height: box.height + pad * 2,
          }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div
        ref={cardRef}
        className="tour-card"
        style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}
      >
        <div className="small muted">
          Step {i + 1} of {TOUR_STEPS.length}
        </div>
        <h3 style={{ margin: '2px 0 6px' }}>{step.title}</h3>
        <p style={{ margin: '0 0 10px' }}>{step.text}</p>
        <div className="tour-dots" aria-hidden="true">
          {TOUR_STEPS.map((_, n) => (
            <span key={n} className={n === i ? 'on' : n < i ? 'past' : ''} />
          ))}
        </div>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <Button size="sm" onClick={onClose}>
            {last ? 'Close' : 'Skip tour'}
          </Button>
          <div className="row">
            <Button size="sm" disabled={i === 0} onClick={() => setI(i - 1)}>
              Back
            </Button>
            <Button size="sm" variant="primary" onClick={() => (last ? onClose() : setI(i + 1))}>
              {last ? 'Finish' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
