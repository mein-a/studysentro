import { useState, useSyncExternalStore, type FormEvent } from 'react'
import Card from '../../components/common/Card'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import { useAuth } from '../../hooks/useAuth'
import { flush, getSyncStatus, subscribeSync } from '../../services/sync'
import AiSourceCard from './AiSourceCard'
import Onboarding from '../Onboarding/Onboarding'
import { profileService } from '../../services/profileService'
import { LEVELS, ROLES } from '../../data/onboarding'
import { authService, validatePassword } from '../../services/authService'
// Settings page: edit profile name, change password, pick theme, and log out.
export default function Settings() {
  const sync = useSyncExternalStore(subscribeSync, getSyncStatus)
  const { user, setUser, logout, theme, setTheme } = useAuth()
  // Form state: name fields, status messages, and the password fields.
  const [profile, setProfile] = useState({ firstName: user!.firstName, lastName: user!.lastName })
  const [profileMessage, setProfileMessage] = useState('')
  // The welcome setup can be repeated from here.
  const [redo, setRedo] = useState(0) // 0 = closed; changes also refresh the summary
  const learner = profileService.get(user!.id)
  const [passwords, setPasswords] = useState({ cur: '', next: '', conf: '' })
  const [passwordError, setPasswordError] = useState('')
  const [passwordSaved, setPasswordSaved] = useState('')
  // Validates and saves the first/last name, then refreshes the signed-in user.
  const saveProfile = (e: FormEvent) => {
    e.preventDefault()
    if (!profile.firstName.trim() || !profile.lastName.trim())
      return setProfileMessage('First and last name are required.')
    setUser(authService.updateProfile(user!.id, profile))
    setProfileMessage('Profile saved.')
  }
  // Checks the new password and asks authService to change it.
  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPasswordSaved('')
    const v = validatePassword(passwords.next)
    if (v) return setPasswordError(v)
    if (passwords.next !== passwords.conf) return setPasswordError('New passwords do not match.')
    try {
      await authService.changePassword(user!.id, passwords.cur, passwords.next)
      setPasswordError('')
      setPasswordSaved('Password changed.')
      setPasswords({ cur: '', next: '', conf: '' })
    } catch (er) {
      setPasswordError((er as Error).message)
    }
  }
  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <Card title="Profile">
        <form onSubmit={saveProfile}>
          <Input
            label="First name"
            value={profile.firstName}
            onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
          />
          <Input
            label="Last name"
            value={profile.lastName}
            onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
          />
          <Input label="Email" value={user!.email} disabled readOnly />
          {profileMessage && (
            <p className="small" role="status">
              {profileMessage}
            </p>
          )}
          <Button type="submit" variant="primary">
            Save profile
          </Button>
        </form>
      </Card>
      <Card title="Change password">
        <form onSubmit={savePassword}>
          <ErrorMessage message={passwordError} />
          {passwordSaved && (
            <div className="alert info" role="status">
              {passwordSaved}
            </div>
          )}
          <Input
            label="Current password"
            type="password"
            value={passwords.cur}
            onChange={(e) => setPasswords({ ...passwords, cur: e.target.value })}
            autoComplete="current-password"
          />
          <Input
            label="New password"
            type="password"
            value={passwords.next}
            onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
            autoComplete="new-password"
          />
          <Input
            label="Confirm new password"
            type="password"
            value={passwords.conf}
            onChange={(e) => setPasswords({ ...passwords, conf: e.target.value })}
            autoComplete="new-password"
          />
          <Button type="submit" variant="primary">
            Update password
          </Button>
        </form>
      </Card>
      <Card title="Welcome setup">
        <p className="small muted">
          {learner && !learner.skipped
            ? `${ROLES.find((r) => r.id === learner.role)?.label ?? 'Learner'} · ${LEVELS.find((l) => l.id === learner.level)?.label ?? ''}${learner.grade ? ` · ${learner.grade}` : ''}`
            : 'Tell StudySentro who you are and what you study.'}
        </p>
        <Button size="sm" onClick={() => setRedo(-1)}>
          {learner && !learner.skipped ? 'Change my answers' : 'Do the welcome setup'}
        </Button>
      </Card>
      {redo === -1 && <Onboarding onDone={() => setRedo(redo - 1)} />}
      <Card title="Appearance">
        <div className="chips" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map((t) => (
            <button key={t} className="chip" aria-pressed={theme === t} onClick={() => setTheme(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <p className="small muted">Your choice is saved on this device.</p>
      </Card>
      <AiSourceCard />
      <Card title="Tutorial">
        <p className="small muted">Replay the tour that explains each page and button.</p>
        <Button size="sm" onClick={() => window.dispatchEvent(new Event('ss:tour'))}>
          Show the tutorial
        </Button>
      </Card>
      <Card title="Cloud sync">
        {!sync.enabled ? (
          <p className="small muted">
            Cloud sync is off. Your data is saved only in this browser. See the README to connect
            it.
          </p>
        ) : (
          <>
            <p>
              {sync.state === 'syncing' && 'Syncing…'}
              {sync.state === 'idle' &&
                (sync.pending
                  ? `${sync.pending} change(s) waiting to be sent.`
                  : 'All changes are saved to the cloud.')}
              {sync.state === 'error' && `Sync problem: ${sync.error || 'unknown error'}`}
            </p>
            <p className="small muted">
              {sync.lastSync
                ? `Last synced ${new Date(sync.lastSync).toLocaleString()}.`
                : 'Not synced yet in this session.'}{' '}
              Changes made offline are sent when you are back online.
            </p>
            <Button disabled={sync.state === 'syncing'} onClick={() => void flush(user!.id)}>
              Sync now
            </Button>
          </>
        )}
      </Card>
      <Card title="Account">
        <Button variant="danger" onClick={logout}>
          Log out
        </Button>
      </Card>
    </div>
  )
}
