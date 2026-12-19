import { useState } from 'react'
import { ANNOUNCEMENTS } from '../../data/announcements'
import Button from './Button'

const key = (userId: string) => `ss.announcements.${userId}`

const seenList = (userId: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(key(userId)) ?? '[]')
  } catch {
    return []
  }
}

/** Shows the newest announcement the user has not dismissed yet, as a bar under the header. */
export default function AnnouncementBanner({ userId }: { userId: string }) {
  const [seen, setSeen] = useState(() => seenList(userId))
  const [open, setOpen] = useState(false)
  const next = ANNOUNCEMENTS.find((a) => !seen.includes(a.id))
  if (!next) return null

  const dismiss = () => {
    const updated = [...seen, next.id]
    setSeen(updated)
    try {
      localStorage.setItem(key(userId), JSON.stringify(updated))
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="announce" role="status">
      <div className="row sb">
        <strong>📢 {next.title}</strong>
        <div className="row">
          <Button size="sm" onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'See what’s new'}
          </Button>
          <Button size="sm" variant="accent" onClick={dismiss}>
            Got it
          </Button>
        </div>
      </div>
      {open && (
        <ul className="small">
          {next.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
