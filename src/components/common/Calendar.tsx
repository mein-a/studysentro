import { useState } from 'react'
import Button from './Button'

interface Props {
  marked: Set<string> // dates (YYYY-MM-DD) that get a small dot, e.g. days with tasks or events
  selected: string | null // the highlighted date, if any
  onSelect: (date: string | null) => void // called with the clicked date, or null if it was clicked again
}

/** Turns a Date into "YYYY-MM-DD" using the local time zone. */
const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** A month calendar with previous/next buttons. It only displays; the parent decides what a click does. */
export default function Calendar({ marked, selected, onSelect }: Props) {
  // The month being shown, stored as its first day.
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  const leadingBlanks = month.getDay() // empty cells before day 1 (the week starts on Sunday)
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const today = toISODate(new Date())

  /** Moves the shown month forward (1) or back (-1). */
  const shiftMonth = (by: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  return (
    <div>
      {/* Month name and previous/next buttons */}
      <div className="row sb" style={{ marginBottom: 8 }}>
        <strong>{month.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</strong>
        <div className="row">
          <Button size="sm" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
            ‹
          </Button>
          <Button size="sm" aria-label="Next month" onClick={() => shiftMonth(1)}>
            ›
          </Button>
        </div>
      </div>

      <div className="cal">
        {/* Weekday letters */}
        {'SMTWTFS'.split('').map((letter, i) => (
          <div className="dow" key={i}>
            {letter}
          </div>
        ))}

        {/* Empty cells so day 1 lands on the right weekday */}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <span key={'blank' + i} />
        ))}

        {/* One button per day */}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const date = toISODate(new Date(month.getFullYear(), month.getMonth(), i + 1))
          const classes = [
            date === today ? 'today' : '',
            selected === date ? 'sel' : '',
            marked.has(date) ? 'has' : '',
          ].join(' ')
          return (
            <button
              key={date}
              aria-label={date}
              aria-pressed={selected === date}
              className={classes}
              onClick={() => onSelect(selected === date ? null : date)}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
