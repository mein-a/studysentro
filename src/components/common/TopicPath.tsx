import type { Topic } from '../../utils/topics'
import { readMinutes } from '../../utils/topics'

interface Props {
  topics: Topic[]
  done: string[] // titles of finished topics
  currentIndex: number
  xp: number
  onPick: (index: number) => void
}

/**
 * Duolingo-style learning path: a progress bar and a winding trail of round nodes, one per topic.
 * Green = finished, pulsing = the topic being read, grey = still to do. Every node can be opened.
 */
export default function TopicPath({ topics, done, currentIndex, xp, onPick }: Props) {
  const finished = topics.filter((t) => done.includes(t.title)).length
  const pct = Math.round((finished / Math.max(1, topics.length)) * 100)
  return (
    <div className="topic-path">
      <div className="tp-head">
        <strong>
          {finished}/{topics.length} topics
        </strong>
        <span className="tp-xp" title="Experience points">
          ⚡ {xp} XP
        </span>
      </div>
      <div
        className="tp-bar"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <ol className="tp-trail">
        {topics.map((t, i) => {
          const isDone = done.includes(t.title)
          const state = isDone ? 'done' : i === currentIndex ? 'current' : 'todo'
          return (
            <li
              key={t.id}
              className={`tp-step s-${state}`}
              style={{ marginLeft: [0, 22, 34, 22][i % 4] }}
            >
              <button
                className="tp-node"
                onClick={() => onPick(i)}
                aria-current={i === currentIndex ? 'true' : undefined}
                aria-label={`Topic ${i + 1}: ${t.title}${isDone ? ', finished' : ''}`}
              >
                {isDone ? '✓' : i + 1}
              </button>
              <span className="tp-label">
                {t.title}
                <small> · {readMinutes(t.words)} min</small>
              </span>
            </li>
          )
        })}
      </ol>
      {pct === 100 && <div className="tp-done">🎉 Material complete!</div>}
    </div>
  )
}
