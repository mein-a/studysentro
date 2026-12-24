import { useEffect } from 'react'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import { APP_VERSION, LOGBOOK, type ChangeKind } from '../../data/logbook'
import { markLogbookSeen } from '../../utils/logbookSeen'

const LABEL: Record<ChangeKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' }

/** The Log book: every version of the app and what changed, newest first. */
export default function Logbook() {
  const { user } = useAuth()
  useEffect(() => markLogbookSeen(user!.id), [user])
  return (
    <div className="grid">
      <Card title="Log book">
        <p className="small muted">
          Every update to StudySentro, newest first. You are using version{' '}
          <strong>{APP_VERSION}</strong>.
        </p>
      </Card>
      {LOGBOOK.map((r, i) => (
        <Card
          key={r.version}
          title={`v${r.version} · ${r.title}`}
          action={
            <span className="small muted">
              {i === 0 ? 'Latest · ' : ''}
              {r.date || 'Earlier'}
            </span>
          }
        >
          <ul className="log-list">
            {r.changes.map((c) => (
              <li key={c.text}>
                <span className={`log-tag ${c.kind}`}>{LABEL[c.kind]}</span> {c.text}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}
