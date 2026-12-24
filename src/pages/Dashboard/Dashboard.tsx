import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import Card from '../../components/common/Card'
import Calendar from '../../components/common/Calendar'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import Icon from '../../components/common/Icon'
import EmptyState from '../../components/feedback/EmptyState'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import StudyNowCard from '../../components/study/StudyNowCard'
import AddEventModal from './AddEventModal'
import WeekGrid from '../../components/common/WeekGrid'
import mascot from '../../assets/images/mascot.png'
import uploadIcon from '../../assets/icons/upload.svg'
import plusIcon from '../../assets/icons/plus.svg'
import { useAuth } from '../../hooks/useAuth'
import { taskService } from '../../services/taskService'
import { subjectService } from '../../services/subjectService'
import { resourceService } from '../../services/resourceService'
import { examService } from '../../services/classworkService'
import ExamChecklist from '../../components/study/ExamChecklist'
import { countdown } from '../ClassUpdates/ClassUpdates'
import { eventService } from '../../services/eventService'
import { parseICS } from '../../utils/ics'
import type { Task } from '../../types/task'
import type { CalendarEvent } from '../../types/event'

// ---- date helpers ----
/** Date -> "YYYY-MM-DD" in local time (the format used for task and event dates). */
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** A new date moved forward (or back, with a negative number) by some days. */
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** The Sunday that starts the week containing the given date (the week view starts on Sunday). */
const sunday = (d: Date) => addDays(d, -d.getDay())
/** The label shown for a library item's type. */
const kind = (t: string) => (t === 'link' ? 'Link' : t === 'note' ? 'Note' : 'File')
/** Text for when an event happens: "All day", or "09:00–10:30". */
const when = (e: CalendarEvent) =>
  e.allDay ? 'All day' : e.startTime + (e.endTime ? '–' + e.endTime : '')

/**
 * Dashboard: welcome banner with the mascot, month calendar (with event import), pending tasks,
 * a Sunday-to-Saturday week view, and recently added library materials.
 */
export default function Dashboard() {
  // Who is logged in. All data below belongs to this person (`id`).
  const { user } = useAuth()
  const userId = user!.id
  // Saved data, loaded once and refreshed after every change.
  const [tasks, setTasks] = useState(() => taskService.list(userId))
  const [events, setEvents] = useState(() => eventService.list(userId))
  // errorMessage: a red error message; note: a neutral message such as "Imported 8 events".
  const [errorMessage, setErrorMessage] = useState('')
  const [note, setNote] = useState('')
  // Subjects and library resources are only read here (they are edited in My Library).
  const subjects = subjectService.list(userId),
    resources = resourceService.list(userId)
  // selectedDate: the day clicked in the calendar (or null). weekStart: the Sunday that starts the week being shown.
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [weekStart, setWeekStart] = useState(() => sunday(new Date()))
  // adding: is the "New event" form open? viewing: the event whose details are open (or null).
  const [adding, setAdding] = useState(false)
  const [viewing, setViewing] = useState<CalendarEvent | null>(null)
  // A hidden file input that the Import button clicks for us.
  const fileRef = useRef<HTMLInputElement>(null)
  // Today's date, used to highlight today and flag overdue tasks.
  const today = iso(new Date())
  /** A calendar day was clicked: highlight it and jump the week view to its week. */
  const selectDay = (d: string | null) => {
    setSelectedDate(d)
    if (d) setWeekStart(sunday(new Date(d + 'T12:00')))
  }
  /** Runs a save action; if it fails (e.g. storage full) shows the error instead of crashing. */
  const runSafely = (fn: () => void) => {
    try {
      fn()
      setErrorMessage('')
    } catch (e) {
      setErrorMessage((e as Error).message)
    }
  }
  /** Ticks a pending task as completed (or un-ticks it) and reloads the task list. */
  const toggle = (t: Task) =>
    runSafely(() => {
      taskService.update(userId, t.id, {
        status: t.status === 'completed' ? 'pending' : 'completed',
      })
      setTasks(taskService.list(userId))
    })
  /** Looks up a subject's name from its id. */
  const subjectName = (sid: string) => subjects.find((s) => s.id === sid)?.name

  /**
   * Reads the chosen .ics calendar file(s) and saves their events.
   * Shows how many were added, or an error if a file is too big or has no events.
   */
  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    if (!files.length) return
    setNote('')
    let added = 0,
      skipped = 0
    try {
      for (const f of files) {
        if (f.size > 5 * 1024 * 1024) throw new Error(`${f.name} is too large (max 5 MB).`)
        const items = parseICS(await f.text())
        if (!items.length)
          throw new Error(`No events found in ${f.name}. Is it an .ics calendar export?`)
        const r = eventService.addMany(userId, items)
        added += r.added
        skipped += r.skipped
      }
      setEvents(eventService.list(userId))
      setErrorMessage('')
      setNote(
        `Imported ${added} event${added === 1 ? '' : 's'}${skipped ? ` (${skipped} already in your calendar)` : ''}.`,
      )
    } catch (x) {
      setEvents(eventService.list(userId))
      setErrorMessage((x as Error).message)
    }
  }

  // ---- values worked out from the saved data ----
  // Pending tasks, earliest due date first.
  const upcomingExams = examService
    .list(userId)
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
  const pending = tasks
    .filter((t) => t.status === 'pending')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  // The seven days of the week being shown.
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  // Tasks due this week, and how many of them are done.
  const weekTasks = tasks.filter((t) => t.dueDate >= iso(days[0]) && t.dueDate <= iso(days[6]))
  const done = weekTasks.filter((t) => t.status === 'completed').length
  // Dates that get a dot on the month calendar (days with pending tasks or events).
  const marked = new Set([...pending.map((t) => t.dueDate), ...events.map((e) => e.date)])
  // Text like "Dec 13 – Dec 19" for the week header.
  const range = `${days[0].toLocaleDateString('en', { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString('en', { month: 'short', day: 'numeric' })}`
  // How many events came from an imported file (for the "Clear imported" button).
  const imported = events.filter((e) => e.source === 'imported').length

  return (
    <div className="grid g12">
      {/* Welcome banner: greeting on the left, mascot with a speech bubble on the right */}
      <div className="s12 welcome">
        <div>
          <h2>Welcome, {user!.firstName}.</h2>
          <p className="muted">Here's your learning overview.</p>
        </div>
        <div className="welcome-m">
          <span className="bubble" aria-hidden>
            Hi, {user!.firstName}!
          </span>
          <img src={mascot} alt="StudySentro mascot" width="110" height="110" />
        </div>
      </div>
      <ErrorMessage message={errorMessage} />
      {subjects.length === 0 && (
        <div className="s12">
          <Card title="Get started">
            <ol className="small" style={{ paddingLeft: 18 }}>
              <li>Create a subject and import a document in Study Session.</li>
              <li>Study the cards it makes and take a quiz.</li>
              <li>Paste a teacher's message under the planner to add exams and scores.</li>
            </ol>
            <Link className="btn primary sm" to="/app/study-tools?tab=import">
              Import my first document
            </Link>
          </Card>
        </div>
      )}
      <div className="s12">
        <StudyNowCard />
      </div>
      {/* Upcoming exams from Class updates, with a reminder when one is close */}
      {upcomingExams.length > 0 && (
        <div className="s12">
          <Card title="Upcoming exams" action={<Link to="/app/plan">Class updates</Link>}>
            {upcomingExams.slice(0, 4).map((e) => {
              const left = Math.round(
                (new Date(e.date + 'T00:00').getTime() - new Date(today + 'T00:00').getTime()) /
                  86_400_000,
              )
              const todays = tasks.filter(
                (t) =>
                  t.status !== 'completed' &&
                  t.dueDate === today &&
                  t.title.startsWith(`${e.subjectName}: `),
              )
              return (
                <div key={e.id} className="list-item">
                  <div className="t">
                    <div>
                      {left <= 3 ? '⏰ ' : '📅 '}
                      <strong>{e.subjectName || 'Exam'}</strong>: {e.title}
                    </div>
                    <div className="small muted">
                      {e.date}
                      {e.time ? ` ${e.time}` : ''} · {countdown(e.date)}
                      {left <= 3 && todays.length > 0 ? ` · Today: ${todays[0].title}` : ''}
                    </div>
                  </div>
                  {left <= 1 && left >= 0 && <ExamChecklist userId={userId} examId={e.id} />}
                </div>
              )
            })}
          </Card>
        </div>
      )}
      {/* Shortcut to the new Focus Lock sessions */}
      <div className="s12">
        <Card
          title="Focused study session"
          action={
            <Link className="btn primary sm" to="/app/study-tools?tab=study">
              Start a session
            </Link>
          }
        >
          <p className="small muted">
            New: take a timed quiz or read your notes topic by topic in a distraction-free window.
            The other sections lock until the session ends.
          </p>
        </Card>
      </div>
      {/* Left column: calendar, then pending tasks */}
      <div className="s5 grid" style={{ alignContent: 'start' }}>
        {/* Month calendar with Import and + Event buttons */}
        <Card
          title="Calendar"
          action={
            <div className="row">
              <input
                ref={fileRef}
                type="file"
                hidden
                multiple
                accept=".ics,text/calendar"
                onChange={onImport}
                aria-label="Import calendar file"
              />
              <Button size="sm" onClick={() => fileRef.current?.click()}>
                <Icon src={uploadIcon} size={16} />
                Import
              </Button>
              <Button size="sm" variant="primary" onClick={() => setAdding(true)}>
                <Icon src={plusIcon} size={16} />
                Event
              </Button>
            </div>
          }
        >
          <Calendar marked={marked} selected={selectedDate} onSelect={selectDay} />
          {note && (
            <p className="small" role="status" style={{ marginTop: 10 }}>
              {note}
            </p>
          )}
          <p className="small muted" style={{ marginTop: 10 }}>
            Import an .ics file exported from Google Calendar, Outlook or Apple Calendar.
            {imported > 0 && (
              <>
                {' '}
                <button
                  className="chip"
                  onClick={() =>
                    confirm(`Remove ${imported} imported events?`) &&
                    runSafely(() => {
                      eventService.removeImported(userId)
                      setEvents(eventService.list(userId))
                      setNote('')
                    })
                  }
                >
                  Clear imported ({imported})
                </button>
              </>
            )}
          </p>
        </Card>
        {/* Pending tasks: tick the box to complete one */}
        <Card title="Tasks pending" action={<Link to="/app/plan">Open planner</Link>}>
          {pending.length ? (
            pending.slice(0, 6).map((t) => (
              <div key={t.id} className="list-item">
                <input
                  type="checkbox"
                  aria-label={`Mark "${t.title}" completed`}
                  checked={false}
                  onChange={() => toggle(t)}
                />
                <div className="t">
                  <div>{t.title}</div>
                  <div className="small muted">
                    {t.dueDate < today ? 'Overdue · ' : ''}
                    {t.dueDate}
                    {subjectName(t.subjectId) ? ` · ${subjectName(t.subjectId)}` : ''}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <EmptyState title="No pending tasks" text="Add tasks in the Study Planner." />
          )}
          {pending.length > 6 && (
            <p className="small muted">+ {pending.length - 6} more in the planner</p>
          )}
        </Card>
      </div>
      {/* Right column: week view (Sunday to Saturday), events first, then tasks */}
      <Card
        className="s7"
        title="Week"
        action={
          <div className="row">
            <span className="small muted">
              {range}
              {weekTasks.length ? ` · ${done}/${weekTasks.length} tasks done` : ''}
            </span>
            <Button
              size="sm"
              aria-label="Previous week"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
            >
              ‹
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setWeekStart(sunday(new Date()))
                setSelectedDate(null)
              }}
            >
              Today
            </Button>
            <Button
              size="sm"
              aria-label="Next week"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            >
              ›
            </Button>
          </div>
        }
      >
        <WeekGrid
          days={days}
          selected={selectedDate}
          events={events}
          tasks={weekTasks}
          onEvent={setViewing}
        />
      </Card>
      {/* Bottom: the latest library materials */}
      <Card
        className="s12"
        title="Recently Added Materials"
        action={<Link to="/app/library">Open library</Link>}
      >
        {resources.length ? (
          <div className="grid g3">
            {resources
              .slice(-6)
              .reverse()
              .map((r) => (
                <div className="card doc" key={r.id} style={{ boxShadow: 'none' }}>
                  <h3>{r.title}</h3>
                  <span className="small muted">
                    {kind(r.type)} · {subjectName(r.subjectId) ?? '—'}
                  </span>
                </div>
              ))}
          </div>
        ) : (
          <EmptyState
            title="No materials yet"
            text="Import a document or add a link in My Library."
          />
        )}
      </Card>
      {/* Pop-up form for adding an event */}
      {adding && (
        <AddEventModal
          date={selectedDate ?? today}
          onClose={() => setAdding(false)}
          onSave={(d) => {
            runSafely(() => {
              eventService.add(userId, d)
              setEvents(eventService.list(userId))
            })
            selectDay(d.date)
            setAdding(false)
          }}
        />
      )}
      {/* Pop-up showing one event's details, with a Delete button */}
      {viewing && (
        <Modal title={viewing.title} onClose={() => setViewing(null)}>
          <p>
            {viewing.date} · {when(viewing)}
          </p>
          {viewing.location && <p className="muted">📍 {viewing.location}</p>}
          <p className="small muted">
            {viewing.source === 'imported' ? 'Imported from a calendar file' : 'Added by you'}
          </p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button
              variant="danger"
              onClick={() => {
                runSafely(() => {
                  eventService.remove(userId, viewing.id)
                  setEvents(eventService.list(userId))
                })
                setViewing(null)
              }}
            >
              Delete
            </Button>
            <Button onClick={() => setViewing(null)}>Close</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
