import { useState } from 'react'
import Card from '../../components/common/Card'
import {
  aiAvailable,
  getAiSource,
  providerLabel,
  setAiSource,
  type AiSource,
} from '../../services/aiService'

const SOURCES: { id: AiSource; label: string }[] = [
  { id: 'auto', label: 'Automatic (cloud AI when connected, rule-based tools otherwise)' },
  { id: 'off', label: 'No AI (rule-based tools only)' },
]

/**
 * Settings › AI source: the AI runs in the cloud (Gemini through your Supabase Edge Function; the key never
 * reaches the browser). Turn it off to use only the rule-based tools.
 */
export default function AiSourceCard() {
  const [source, setSource] = useState<AiSource>(getAiSource)
  return (
    <Card title="AI source">
      <p className="small muted">
        Used for questions, flashcards, notes and Teach-Back grading. Right now:{' '}
        <strong>{providerLabel()}</strong>.
      </p>
      <div className="grid" style={{ gap: 6 }}>
        {SOURCES.map((s) => (
          <label key={s.id} className="ai-opt">
            <input
              type="radio"
              name="ai-source"
              checked={source === s.id}
              onChange={() => {
                setSource(s.id)
                setAiSource(s.id)
              }}
            />
            <span className="small">{s.label}</span>
          </label>
        ))}
      </div>
      {!aiAvailable() && source === 'auto' && (
        <p className="small muted" role="status">
          The cloud connection is not set up in this build, so the rule-based tools are used.
        </p>
      )}
      <p className="small muted">
        When the AI is on, the text you import is sent to Google Gemini. Free usage is limited per
        day; when it runs out the rule-based tools take over.
      </p>
    </Card>
  )
}
