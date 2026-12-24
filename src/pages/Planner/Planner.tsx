import { useMemo, useState, type FormEvent } from 'react'
import Card from '../../components/common/Card'
import Button from '../../components/common/Button'
import Calendar from '../../components/common/Calendar'
import Input from '../../components/common/Input'
import Modal from '../../components/common/Modal'
import SearchBar from '../../components/common/SearchBar'
import EmptyState from '../../components/feedback/EmptyState'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import { useAuth } from '../../hooks/useAuth'
import { taskService } from '../../services/taskService'
import { subjectService } from '../../services/subjectService'
import type { Priority, Task } from '../../types/task'

/** Date -> "YYYY-MM-DD" in local time (the format used for task due dates). */
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// The filter buttons above the task list.
type Filter = 'all' | 'pending' | 'completed' | 'high'
// An empty task form (due today, medium priority).
const blank = {
  title: '',
  description: '',
  dueDate: iso(new Date()),
  priority: 'medium' as Priority,
  subjectId: '',
}

/**
 * Study Planner: search and filter your tasks, pick a day on the calendar, and add, edit,
 * complete or delete tasks. Tasks are saved per account (see services/taskService).
 */
export default function Planner() {
  // Who is logged in; `uid` is the key all data is saved under.
  const { user } = useAuth()
  const uid = user!.id
  // All of this person's tasks.
  const [tasks, setTasks] = useState<Task[]>(() => taskService.list(uid))
  // Subjects, for the "Subject" drop-down and the subject name shown under each task.
  const subjects = useMemo(() => subjectService.list(uid), [uid])
  // The day picked in the calendar; when set, only that day's tasks are listed.
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  // Which filter button is active (all / pending / completed / high priority).
  const [filter, setFilter] = useState<Filter>('all')
  // Text typed in the search box.
  const [searchText, setSearchText] = useState('')
  // The task form pop-up: a Task being edited, 'new' for a new task, or null when closed.
  const [editing, setEditing] = useState<Task | 'new' | null>(null)
  // What is currently typed in the task form.
  const [form, setForm] = useState(blank)
  // Validation messages for the form fields (e.g. { title: 'Give the task a title.' }).
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // A message shown at the top of the page if saving fails.
  const [pageError, setPageError] = useState('')
  /** Re-reads the tasks after a change so the list updates. */
  const reloadTasks = () => setTasks(taskService.list(uid))
  /** Runs a save action, then reloads. If it fails, shows the error instead of crashing. */
  const runSafely = (fn: () => void) => {
    try {
      fn()
      reloadTasks()
      setPageError('')
    } catch (e) {
      setPageError((e as Error).message)
    }
  }

  /** Opens the task form: empty for a new task (using the picked day), or filled in to edit one. */
  const openForm = (t: Task | 'new') => {
    setFieldErrors({})
    setForm(
      t === 'new'
        ? { ...blank, dueDate: selectedDate ?? blank.dueDate }
        : {
            title: t.title,
            description: t.description,
            dueDate: t.dueDate,
            priority: t.priority,
            subjectId: t.subjectId,
          },
    )
    setEditing(t)
  }
  /** Form submitted: check the fields, then create or update the task and close the form. */
  const saveTask = (e: FormEvent) => {
    e.preventDefault()
    const problems: Record<string, string> = {}
    if (!form.title.trim()) problems.title = 'Give the task a title.'
    if (!form.dueDate) problems.dueDate = 'Choose a due date.'
    setFieldErrors(problems)
    if (Object.keys(problems).length) return
    runSafely(() =>
      editing === 'new'
        ? taskService.add(uid, { ...form, title: form.title.trim(), status: 'pending' })
        : taskService.update(uid, (editing as Task).id, { ...form, title: form.title.trim() }),
    )
    setEditing(null)
  }
  // The tasks to display: matching the filter, the picked day and the search text, earliest due first.
  const shown = tasks
    .filter(
      (t) =>
        (filter === 'all' || filter === t.status || (filter === 'high' && t.priority === 'high')) &&
        (!selectedDate || t.dueDate === selectedDate) &&
        t.title.toLowerCase().includes(searchText.toLowerCase()),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  // Days that get a dot on the calendar (days with pending tasks).
  // Overdue tasks can be spread over today and the next days, three a day, most important first.
  const todayIso = iso(new Date())
  const overdue = tasks
    .filter((t) => t.status === 'pending' && t.dueDate < todayIso)
    .sort(
      (a, b) =>
        ({ high: 0, medium: 1, low: 2 })[a.priority] - { high: 0, medium: 1, low: 2 }[b.priority],
    )
  const rescheduleOverdue = () =>
    runSafely(() =>
      overdue.forEach((t, i) => {
        const d = new Date()
        d.setDate(d.getDate() + Math.floor(i / 3))
        taskService.update(uid, t.id, { dueDate: iso(d) })
      }),
    )
  const dueDays = new Set(tasks.filter((t) => t.status === 'pending').map((t) => t.dueDate))
  /** Looks up a subject's name from its id. */
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
      <ErrorMessage message={pageError} />
      <div className="row sb">
        <div className="row">
          <SearchBar value={searchText} onChange={setSearchText} placeholder="Search tasks" />
          <div className="chips" style={{ margin: 0 }} role="group" aria-label="Filter tasks">
            {(['all', 'pending', 'completed', 'high'] as Filter[]).map((f) => (
              <button
                key={f}
                className="chip"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === 'high' ? 'High priority' : f[0].toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <Button variant="accent" onClick={() => openForm('new')}>
          + New task
        </Button>
      </div>
      <div
        className="grid g2"
        style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.4fr)', alignItems: 'start' }}
      >
        {/* Left: month calendar. Clicking a day shows only that day's tasks */}
        <Card title="Calendar">
          <Calendar marked={dueDays} selected={selectedDate} onSelect={setSelectedDate} />
          {selectedDate && (
            <p className="small muted" style={{ marginTop: 10 }}>
              Showing {selectedDate}.{' '}
              <button className="chip" onClick={() => setSelectedDate(null)}>
                Clear date
              </button>
            </p>
          )}
        </Card>
        {/* Right: the task list. The checkbox completes a task; Edit and ✕ change or delete it */}
        <Card
          title="Tasks"
          action={
            overdue.length > 0 ? (
              <Button size="sm" onClick={rescheduleOverdue}>
                Reschedule {overdue.length} overdue
              </Button>
            ) : undefined
          }
        >
          {shown.length === 0 ? (
            <EmptyState
              title={tasks.length ? 'No tasks match' : 'No tasks yet'}
              text={
                tasks.length
                  ? 'Try a different filter or date.'
                  : 'Add your first study task to get started.'
              }
              action={
                !tasks.length && (
                  <Button variant="primary" onClick={() => openForm('new')}>
                    Add a task
                  </Button>
                )
              }
            />
          ) : (
            shown.map((t) => (
              <div key={t.id} className={`list-item ${t.status === 'completed' ? 'done' : ''}`}>
                <input
                  type="checkbox"
                  aria-label={`Mark "${t.title}" ${t.status === 'completed' ? 'pending' : 'completed'}`}
                  checked={t.status === 'completed'}
                  onChange={() =>
                    runSafely(() =>
                      taskService.update(uid, t.id, {
                        status: t.status === 'completed' ? 'pending' : 'completed',
                      }),
                    )
                  }
                />
                <div className="t">
                  <div>{t.title}</div>
                  <div className="small muted">
                    Due {t.dueDate}
                    {subjectName(t.subjectId) ? ` · ${subjectName(t.subjectId)}` : ''}
                  </div>
                </div>
                <input
                  type="date"
                  className="input"
                  style={{ width: 150 }}
                  title="Move this task to another day"
                  aria-label={`Move "${t.title}" to another day`}
                  value={t.dueDate}
                  onChange={(e) =>
                    e.target.value &&
                    runSafely(() => taskService.update(uid, t.id, { dueDate: e.target.value }))
                  }
                />
                <span className={`tag ${t.priority}`}>{t.priority}</span>
                <Button size="sm" onClick={() => openForm(t)} aria-label={`Edit ${t.title}`}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    confirm(`Delete "${t.title}"?`) &&
                    runSafely(() => taskService.remove(uid, t.id))
                  }
                  aria-label={`Delete ${t.title}`}
                >
                  ✕
                </Button>
              </div>
            ))
          )}
        </Card>
      </div>
      {/* Pop-up form for adding or editing a task */}
      {editing && (
        <Modal
          title={editing === 'new' ? 'New task' : 'Edit task'}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={saveTask} noValidate>
            <Input
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              error={fieldErrors.title}
              autoFocus
            />
            <Input
              label="Details (optional)"
              multiline
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <div className="row two">
              <Input
                label="Due date"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                error={fieldErrors.dueDate}
              />
              <label className="field">
                <span>Priority</span>
                <select
                  className="input"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>Subject</span>
              <select
                className="input"
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
              >
                <option value="">None</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="primary">
                Save
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
