import mascot from '../../assets/images/mascot.png'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Input from '../../components/common/Input'
import Button from '../../components/common/Button'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import { authService, NeedsVerification, validEmail } from '../../services/authService'
import VerifyEmail from './VerifyEmail'
import { useAuth } from '../../hooks/useAuth'
// Log-in page: checks email and password, then opens the app (restoring the saved theme).
export default function Login() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  // Set when the account needs its email verified: the code screen replaces the form.
  const [verifyFor, setVerifyFor] = useState('')
  if (user) return <Navigate to="/app" replace />
  if (verifyFor)
    return (
      <VerifyEmail
        email={verifyFor}
        onBack={() => setVerifyFor('')}
        onVerified={(u) => {
          setUser(u)
          navigate('/app')
        }}
      />
    )
  // Validates the form and signs the user in; shows an error if it fails.
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    const x: Record<string, string> = {}
    if (!validEmail(email)) x.email = 'Enter a valid email address.'
    if (!password) x.pw = 'Enter your password.'
    setFieldErrors(x)
    if (Object.keys(x).length) return
    setBusy(true)
    try {
      setUser(await authService.login(email, password))
      navigate('/app')
    } catch (er) {
      if (er instanceof NeedsVerification) return setVerifyFor(er.email)
      setFormError((er as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="center">
          <img src={mascot} alt="" width="72" height="72" />
          <h1>Welcome back</h1>
          <p className="muted small">Log in to continue</p>
        </div>
        <ErrorMessage message={formError} />
        <Input
          label="Email address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          autoComplete="email"
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.pw}
          autoComplete="current-password"
        />
        <Button type="submit" variant="accent" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Logging in…' : 'Log in'}
        </Button>
        <p className="center small muted" style={{ marginTop: 14 }}>
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  )
}
