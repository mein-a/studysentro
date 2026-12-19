import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TOUR_STEPS } from '../../data/tourSteps'
import Button from './Button'
import Modal from './Modal'

/**
 * The first-time tutorial: a pop-up with one step per part of the app, explaining its buttons.
 * Next / Back move through the steps; "Skip" or Escape closes it. `onClose` is told when it ends.
 */
export default function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const navigate = useNavigate()
  const step = TOUR_STEPS[i]
  const last = i === TOUR_STEPS.length - 1

  return (
    <Modal title={step.title} onClose={onClose}>
      <p className="small muted" style={{ marginTop: -8 }}>
        Step {i + 1} of {TOUR_STEPS.length}
      </p>
      <p>{step.text}</p>
      {step.items && (
        <ul className="tour-items">
          {step.items.map(([name, what]) => (
            <li key={name}>
              <strong>{name}</strong>
              <span className="small muted"> — {what}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="tour-dots" aria-hidden="true">
        {TOUR_STEPS.map((_, n) => (
          <span key={n} className={n === i ? 'on' : n < i ? 'past' : ''} />
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
        <Button size="sm" onClick={onClose}>
          {last ? 'Close' : 'Skip tour'}
        </Button>
        <div className="row">
          {step.go && (
            <Button
              size="sm"
              onClick={() => {
                onClose()
                navigate(step.go!.to)
              }}
            >
              {step.go.label}
            </Button>
          )}
          <Button size="sm" disabled={i === 0} onClick={() => setI(i - 1)}>
            Back
          </Button>
          {!last && (
            <Button size="sm" variant="primary" onClick={() => setI(i + 1)}>
              Next
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
