import { useState, type FormEvent } from 'react'
import Modal from '../../components/common/Modal'
import Input from '../../components/common/Input'
import Button from '../../components/common/Button'
import type { CalendarEvent } from '../../types/event'
// Form values for a new event (the fields the user fills in).
type Draft = Omit<CalendarEvent, 'id' | 'userId' | 'source'>
// Pop-up form for adding a calendar event by hand.
export default function AddEventModal({
  date,
  onSave,
  onClose,
}: {
  date: string
  onSave: (e: Draft) => void
  onClose: () => void
}) {
  const [values, setValues] = useState({
    title: '',
    date,
    allDay: false,
    startTime: '09:00',
    endTime: '10:00',
    location: '',
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // Validates title/date/times and passes the new event to the parent.
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const x: Record<string, string> = {}
    if (!values.title.trim()) x.title = 'Give the event a title.'
    if (!values.date) x.date = 'Choose a date.'
    if (!values.allDay && values.startTime && values.endTime && values.endTime <= values.startTime)
      x.endTime = 'End time must be after the start time.'
    setFieldErrors(x)
    if (Object.keys(x).length) return
    onSave({
      title: values.title.trim(),
      date: values.date,
      allDay: values.allDay,
      startTime: values.allDay ? '' : values.startTime,
      endTime: values.allDay ? '' : values.endTime,
      location: values.location.trim(),
    })
  }
  return (
    <Modal title="New event" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Input
          label="Title"
          value={values.title}
          onChange={(e) => setValues({ ...values, title: e.target.value })}
          error={fieldErrors.title}
          autoFocus
        />
        <Input
          label="Date"
          type="date"
          value={values.date}
          onChange={(e) => setValues({ ...values, date: e.target.value })}
          error={fieldErrors.date}
        />
        <label className="small" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            type="checkbox"
            checked={values.allDay}
            onChange={(e) => setValues({ ...values, allDay: e.target.checked })}
          />
          All day
        </label>
        {!values.allDay && (
          <div className="row two">
            <Input
              label="Start"
              type="time"
              value={values.startTime}
              onChange={(e) => setValues({ ...values, startTime: e.target.value })}
            />
            <Input
              label="End"
              type="time"
              value={values.endTime}
              onChange={(e) => setValues({ ...values, endTime: e.target.value })}
              error={fieldErrors.endTime}
            />
          </div>
        )}
        <Input
          label="Location (optional)"
          value={values.location}
          onChange={(e) => setValues({ ...values, location: e.target.value })}
        />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}
