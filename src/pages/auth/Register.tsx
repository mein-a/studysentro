import mascot from '../../assets/images/mascot.png'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Input from '../../components/common/Input'
import Button from '../../components/common/Button'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import { authService, validEmail, validatePassword } from '../../services/authService'
import { useAuth } from '../../hooks/useAuth'
// Sign-up page: collects details, validates them, creates the account and opens the app.
export default function Register() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirm: '',
    agree: false,
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to="/app" replace />
  // Returns an onChange handler that updates one field of the form.
  const update = (k: string) => (e: { target: { value: string } }) =>
    setValues({ ...values, [k]: e.target.value })
  // Rough password-strength label shown under the password field.
  const strength = values.password
    ? [
        values.password.length >= 8,
        /\d/.test(values.password),
        /[a-z]/i.test(values.password),
        /[^a-z0-9]/i.test(values.password),
      ].filter(Boolean).length
    : 0
  // Validates every field, registers the account, then goes to the dashboard.
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    const x: Record<string, string> = {}
    if (!values.firstName.trim()) x.firstName = 'Required.'
    if (!values.lastName.trim()) x.lastName = 'Required.'
    if (!validEmail(values.email)) x.email = 'Enter a valid email address.'
    const pe = validatePassword(values.password)
    if (pe) x.password = pe
    if (values.confirm !== values.password) x.confirm = 'Passwords do not match.'
    if (!values.agree) x.agree = 'You must accept the terms to continue.'
    setFieldErrors(x)
    if (Object.keys(x).length) return
    setBusy(true)
    try {
      setUser(await authService.register(values))
      navigate('/app')
    } catch (er) {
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
          <h1>Create your account</h1>
          <p className="muted small">Start organising your studies</p>
        </div>
        <div className="row" style={{ marginBottom: 12 }}>
          <Button disabled style={{ flex: 1 }} title="Available when online sign-in is connected">
            Google
          </Button>
          <Button disabled style={{ flex: 1 }} title="Available when online sign-in is connected">
            Facebook
          </Button>
        </div>
        <p className="center muted small">or sign up with email</p>
        <ErrorMessage message={formError} />
        <div className="row two">
          <Input
            label="First name"
            value={values.firstName}
            onChange={update('firstName')}
            error={fieldErrors.firstName}
            autoComplete="given-name"
          />
          <Input
            label="Last name"
            value={values.lastName}
            onChange={update('lastName')}
            error={fieldErrors.lastName}
            autoComplete="family-name"
          />
        </div>
        <Input
          label="Email address"
          type="email"
          value={values.email}
          onChange={update('email')}
          error={fieldErrors.email}
          autoComplete="email"
        />
        <Input
          label="Password"
          type="password"
          placeholder="Min. 8 characters, with a number"
          value={values.password}
          onChange={update('password')}
          error={fieldErrors.password}
          autoComplete="new-password"
        />
        <div className="bar" aria-hidden style={{ marginTop: -6, marginBottom: 14 }}>
          <i
            style={{
              width: strength * 25 + '%',
              background:
                strength < 3 ? 'var(--danger)' : strength === 3 ? 'var(--accent)' : 'var(--ok)',
            }}
          />
        </div>
        <Input
          label="Confirm password"
          type="password"
          value={values.confirm}
          onChange={update('confirm')}
          error={fieldErrors.confirm}
          autoComplete="new-password"
        />
        <label className="small" style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={values.agree}
            onChange={(e) => setValues({ ...values, agree: e.target.checked })}
          />
          I agree to the Terms of Service and Privacy Policy
        </label>
        {fieldErrors.agree && (
          <div className="alert" role="alert">
            {fieldErrors.agree}
          </div>
        )}
        <Button
          type="submit"
          variant="accent"
          disabled={busy}
          style={{ width: '100%', marginTop: 8 }}
        >
          {busy ? 'Creating…' : 'Create account'}
        </Button>
        <p className="center small muted" style={{ marginTop: 14 }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  )
}
