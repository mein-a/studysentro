import { useEffect, useRef, useState } from 'react'
import type { CalendarEvent } from '../../types/event'
import type { Task } from '../../types/task'

const HOUR = 48 // pixels per hour
const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
const pad = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const hourLabel = (h: number) =>
  h === 0 ? '' : `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`

interface Props {
  days: Date[] // the seven days shown
  selected: string | null
  events: CalendarEvent[]
  tasks: Task[] // tasks due this week
  onEvent: (e: CalendarEvent) => void
}

/** Lays timed events side by side when they overlap. Returns each event with its lane and lane count. */
function layout(list: CalendarEvent[]) {
  const items = list
    .map((e) => {
      const start = toMinutes(e.startTime)
      const end = e.endTime && toMinutes(e.endTime) > start ? toMinutes(e.endTime) : start + 60
      return { e, start, end, lane: 0, lanes: 1 }
    })
    .sort((a, b) => a.start - b.start)
  let cluster: typeof items = []
  let clusterEnd = -1
  const close = () =>
    cluster.forEach((c) => (c.lanes = Math.max(...cluster.map((x) => x.lane)) + 1))
  for (const it of items) {
    if (it.start >= clusterEnd) {
      close()
      cluster = []
      clusterEnd = -1
    }
    const used = cluster.filter((c) => c.end > it.start).map((c) => c.lane)
    while (used.includes(it.lane)) it.lane++
    cluster.push(it)
    clusterEnd = Math.max(clusterEnd, it.end)
  }
  close()
  return items
}

/**
 * Week view with an hour-by-hour time grid, like a Teams or Outlook calendar. Timed events sit at their
 * time; all-day events and tasks are shown in a strip above. A highlighted line shows the current time
 * in today's column and moves every minute.
 */
export default function WeekGrid({ days, selected, events, tasks, onEvent }: Props) {
  const [now, setNow] = useState(() => new Date())
  const scroller = useRef<HTMLDivElement>(null)
  const outer = useRef<HTMLDivElement>(null)
  const todayKey = key(now)
  const weekHasToday = days.some((d) => key(d) === todayKey)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const firstDay = key(days[0])

  // Move the line every minute.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  // Scroll so the current time (or 7 AM on other weeks) is near the top when the week changes.
  useEffect(() => {
    const target = weekHasToday ? (nowMinutes / 60 - 1.5) * HOUR : 7 * HOUR
    scroller.current?.scrollTo({ top: Math.max(0, target) })
    // On narrow screens the week scrolls sideways: start at today (or the first day).
    const box = outer.current
    if (
      box &&
      window.matchMedia('(max-width: 760px)').matches &&
      box.scrollWidth > box.clientWidth
    ) {
      const index = days.findIndex((d) => key(d) === todayKey)
      const column = (box.scrollWidth - 52) / 7
      box.scrollTo({ left: index > 0 ? Math.max(0, (index - 1) * column) : 0 })
    }
    // Only when the shown week changes, not every minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDay])

  return (
    <div className="tg-x">
      <div className="tg" ref={outer}>
        <div className="tg-inner">
          <div className="tg-row tg-head">
            <div />
            {days.map((d) => {
              const k = key(d)
              return (
                <div
                  key={k}
                  className={`tg-dh ${k === todayKey ? 'today' : ''} ${k === selected ? 'sel' : ''}`}
                >
                  <span>{d.toLocaleDateString('en', { weekday: 'short' })}</span>
                  <b>{d.getDate()}</b>
                </div>
              )
            })}
          </div>
          <div className="tg-row tg-allday">
            <div className="tg-gutter small muted">All day</div>
            {days.map((d) => {
              const k = key(d)
              return (
                <div key={k} className={`tg-ad ${k === todayKey ? 'today' : ''}`}>
                  {events
                    .filter((e) => e.date === k && (e.allDay || !e.startTime))
                    .map((e) => (
                      <button key={e.id} className="we" title={e.title} onClick={() => onEvent(e)}>
                        {e.title}
                      </button>
                    ))}
                  {tasks
                    .filter((t) => t.dueDate === k)
                    .map((t) => (
                      <div
                        key={t.id}
                        className={`wt ${t.priority} ${t.status === 'completed' ? 'done' : ''}`}
                        title={t.title}
                      >
                        {t.title}
                      </div>
                    ))}
                </div>
              )
            })}
          </div>
          <div className="tg-scroll" ref={scroller}>
            <div className="tg-row tg-body" style={{ height: 24 * HOUR }}>
              <div className="tg-gutter">
                {Array.from({ length: 24 }, (_, h) => (
                  <span key={h} className="tg-hour" style={{ top: h * HOUR - 8 }}>
                    {hourLabel(h)}
                  </span>
                ))}
                {weekHasToday && (
                  <span className="tg-now-label" style={{ top: (nowMinutes / 60) * HOUR - 9 }}>
                    {pad(now.getHours())}:{pad(now.getMinutes())}
                  </span>
                )}
              </div>
              {days.map((d) => {
                const k = key(d)
                const timed = layout(events.filter((e) => e.date === k && !e.allDay && e.startTime))
                return (
                  <div
                    key={k}
                    className={`tg-col ${k === todayKey ? 'today' : ''} ${k === selected ? 'sel' : ''}`}
                  >
                    {timed.map(({ e, start, end, lane, lanes }) => (
                      <button
                        key={e.id}
                        className="tg-ev"
                        title={`${e.title} (${e.startTime}${e.endTime ? '–' + e.endTime : ''})`}
                        style={{
                          top: (start / 60) * HOUR,
                          height: Math.max(22, ((end - start) / 60) * HOUR - 2),
                          left: `${(lane / lanes) * 100}%`,
                          width: `calc(${100 / lanes}% - 2px)`,
                        }}
                        onClick={() => onEvent(e)}
                      >
                        <b>{e.startTime}</b> {e.title}
                      </button>
                    ))}
                    {k === todayKey && (
                      <div
                        className="tg-now"
                        style={{ top: (nowMinutes / 60) * HOUR }}
                        aria-label={`Now ${pad(now.getHours())}:${pad(now.getMinutes())}`}
                      >
                        <i />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
