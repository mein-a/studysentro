import { useState } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import {
  activeProvider,
  getAiSource,
  providerLabel,
  setAiSource,
  type AiSource,
} from '../../services/aiService'
import {
  LOCAL_MODELS,
  getLocalModel,
  loadLocalModel,
  localReady,
  localSupported,
  setLocalModel,
} from '../../services/localAi'

const SOURCES: { id: AiSource; label: string }[] = [
  {
    id: 'auto',
    label: 'Automatic (cloud AI if connected, otherwise the browser model once downloaded)',
  },
  {
    id: 'browser',
    label: 'AI inside this browser (private, free, works offline after the download)',
  },
  { id: 'cloud', label: 'Cloud AI (Gemini through your Supabase project)' },
  { id: 'off', label: 'No AI (rule-based tools only)' },
]

/**
 * Settings › AI source: choose where the AI work is done, and download the browser model.
 * The browser model needs WebGPU (recent Chrome or Edge on a computer).
 */
export default function AiSourceCard() {
  const [source, setSource] = useState<AiSource>(getAiSource)
  const [model, setModel] = useState(getLocalModel)
  const [ready, setReady] = useState(localReady)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ fraction: 0, text: '' })
  const [error, setError] = useState('')
  const supported = localSupported()

  const download = async () => {
    setBusy(true)
    setError('')
    try {
      await loadLocalModel((fraction, text) => setProgress({ fraction, text }))
      setReady(true)
    } catch (e) {
      setError((e as Error).message || 'The model could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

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

      <h3 style={{ marginTop: 16 }}>Browser model</h3>
      {!supported ? (
        <p className="small" role="status">
          This browser cannot run the model: it has no WebGPU. Use a recent Chrome or Edge on a
          computer (most phones are not supported). The cloud AI and the rule-based tools still
          work.
        </p>
      ) : (
        <>
          <label className="field">
            <span>Model</span>
            <select
              className="input"
              value={model}
              disabled={busy}
              onChange={(e) => {
                setModel(e.target.value)
                setLocalModel(e.target.value)
                setReady(localReady())
              }}
            >
              {LOCAL_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <div className="row" style={{ alignItems: 'center' }}>
            <Button variant="accent" disabled={busy} onClick={download}>
              {busy ? 'Downloading…' : ready ? 'Load the model again' : 'Download the model'}
            </Button>
            {ready && !busy && <span className="small">✓ Downloaded on this browser</span>}
          </div>
          {busy && (
            <div style={{ marginTop: 8 }}>
              <div
                className="tp-bar"
                role="progressbar"
                aria-valuenow={Math.round(progress.fraction * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${Math.round(progress.fraction * 100)}%` }} />
              </div>
              <p className="small muted">{progress.text}</p>
            </div>
          )}
          {error && (
            <p className="small" role="alert" style={{ color: 'var(--danger, #c62828)' }}>
              {error}
            </p>
          )}
          <p className="small muted">
            The model is downloaded once (several hundred MB to about 1 GB) and kept in this
            browser. Small models make more mistakes than the cloud AI, and long documents are read
            in pieces, so always read the results through before saving.
          </p>
        </>
      )}
      {activeProvider() === null && source !== 'off' && (
        <p className="small muted">
          No AI is active at the moment, so the rule-based tools are used.
        </p>
      )}
    </Card>
  )
}
