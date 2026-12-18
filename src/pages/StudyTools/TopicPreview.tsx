import { useMemo, useState } from 'react'
import Button from '../../components/common/Button'
import RichText from '../../components/common/RichText'
import { cleanBullets, readMinutes, splitIntoTopics } from '../../utils/topics'

interface Props {
  title: string
  text: string
}

/**
 * A read-only preview of a note, divided into topics: a row of topic buttons, then one topic at a
 * time on a book-style page with Previous/Next. Used in the Notes tab instead of a plain text box.
 */
export default function TopicPreview({ title, text }: Props) {
  const clean = useMemo(() => cleanBullets(text), [text])
  const topics = useMemo(() => splitIntoTopics(clean, title.trim() || 'Notes'), [clean, title])
  const [picked, setPicked] = useState(0)
  const index = Math.min(picked, topics.length - 1)
  const topic = topics[index]
  const total = topics.reduce((sum, t) => sum + t.words, 0)

  if (!clean.trim())
    return <p className="small muted">Nothing to preview yet. Generate a note or switch to Edit.</p>

  return (
    <div className="read-page" style={{ padding: 0 }}>
      <div className="chips" role="tablist" aria-label="Topics">
        {topics.map((t, n) => (
          <button
            key={t.id}
            className="chip"
            role="tab"
            aria-selected={n === index}
            aria-pressed={n === index}
            onClick={() => setPicked(n)}
          >
            {n + 1}. {t.title}
          </button>
        ))}
      </div>
      <div className="read-kicker" style={{ marginTop: 16 }}>
        Topic {index + 1} of {topics.length}
      </div>
      <h3 className="read-title">
        <span className="hl-title">{topic.title}</span>
      </h3>
      <div className="read-meta small muted">
        {readMinutes(topic.words)} min read · {readMinutes(total)} min in total
      </div>
      <RichText text={clean.slice(topic.start, topic.end)} />
      <div className="read-nav">
        <Button size="sm" disabled={index === 0} onClick={() => setPicked(index - 1)}>
          ← Previous topic
        </Button>
        <Button
          size="sm"
          variant="primary"
          disabled={index === topics.length - 1}
          onClick={() => setPicked(index + 1)}
        >
          Next topic →
        </Button>
      </div>
    </div>
  )
}
