import { useEffect, useState, type FormEvent } from 'react'
import Button from '../../components/common/Button'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import mascot from '../../assets/images/mascot.png'
import { emailVerification } from '../../services/authService'
import type { User } from '../../types/user'

/**
 * Asks for the 6-digit code that was emailed to a new account. Used by Register (right after sign-up)
 * and Login (an account that was never verified). "Resend" waits 60 seconds between emails.
 */
export default function VerifyEmail({
  email,
  onVerified,
  onBack,
}: {
  email: string
  onVerified: (user: User) => void
  onBack: () => void
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(60) // seconds until "Resend" works (a code was just sent)

  useEffect(() => {
    if (wait <= 0) return
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(t)
  }, [wait])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code.replace(/\s/g, '')))
      return setError('Enter the 6 digits from the email.')
    setBusy(true)
    try {
      onVerified(await emailVerification.verify(email, code))
    } catch (er) {
      setError((er as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError('')
    setInfo('')
    try {
      await emailVerification.resend(email)
      setInfo('A new code was sent. The old one no longer works.')
      setWait(60)
    } catch (er) {
      setError((er as Error).message)
    }
  }

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="center">
          <img src={mascot} alt="" width="72" height="72" />
          <h1>Check your email</h1>
          <p className="muted small">
            We sent a 6-digit code to <strong>{email}</strong>. It can take a minute; look in spam
            too.
          </p>
        </div>
        <ErrorMessage message={error} />
        {info && (
          <p className="small" role="status">
            {info}
          </p>
        )}
        <label className="field">
          <span>Verification code</span>
          <input
            className="input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
            style={{ fontSize: 24, letterSpacing: 6, textAlign: 'center' }}
            aria-label="6-digit verification code"
            autoFocus
          />
        </label>
        <Button type="submit" variant="accent" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Checking…' : 'Verify and continue'}
        </Button>
        <p className="center small muted" style={{ marginTop: 14 }}>
          {wait > 0 ? (
            `Resend code in ${wait}s`
          ) : (
            <button type="button" className="link-btn" onClick={resend}>
              Resend code
            </button>
          )}
          {' · '}
          <button type="button" className="link-btn" onClick={onBack}>
            Use a different email
          </button>
        </p>
      </form>
    </div>
  )
}
