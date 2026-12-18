import { useState, type FormEvent } from 'react'
import Button from '../common/Button'
import Input from '../common/Input'
import Modal from '../common/Modal'
import { useAuth } from '../../hooks/useAuth'
import { authService } from '../../services/authService'
// Profile picture + name at the top of the sidebar; clicking opens a modal with personal info.
export default function ProfileMenu() {
  const { user, setUser, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState({ firstName: '', lastName: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  if (!user) return null
  // Two-letter initials shown inside the avatar circle.
  const initials = (user.firstName[0] + (user.lastName[0] ?? '')).toUpperCase()
  // Copies the current user into the form and opens the modal.
  const openProfile = () => {
    setValues({ firstName: user.firstName, lastName: user.lastName })
    setMessage('')
    setError('')
    setOpen(true)
  }
  // Validates and saves the edited profile, then shows a confirmation.
  const saveProfile = (e: FormEvent) => {
    e.preventDefault()
    setMessage('')
    if (!values.firstName.trim() || !values.lastName.trim())
      return setError('First and last name are required.')
    try {
      setUser(authService.updateProfile(user.id, values))
      setError('')
      setMessage('Profile saved.')
    } catch (x) {
      setError((x as Error).message)
    }
  }
  return (
    <div className="pm">
      <button
        className="avatar pm-btn"
        aria-haspopup="dialog"
        aria-label="Open profile"
        onClick={openProfile}
      >
        {initials}
      </button>
      {open && (
        <Modal title="Your profile" onClose={() => setOpen(false)}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="avatar big">{initials}</div>
            <div>
              <strong>
                {user.firstName} {user.lastName}
              </strong>
              <br />
              <span className="tag">Student</span>
            </div>
          </div>
          <form onSubmit={saveProfile} noValidate>
            {error && (
              <div className="alert" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="alert info" role="status">
                {message}
              </div>
            )}
            <div className="row two">
              <Input
                label="First name"
                value={values.firstName}
                onChange={(e) => setValues({ ...values, firstName: e.target.value })}
              />
              <Input
                label="Last name"
                value={values.lastName}
                onChange={(e) => setValues({ ...values, lastName: e.target.value })}
              />
            </div>
            <Input label="Email" value={user.email} readOnly disabled />
            <div className="row sb">
              <Button variant="danger" onClick={logout}>
                Log out
              </Button>
              <div className="row">
                <Button onClick={() => setOpen(false)}>Close</Button>
                <Button type="submit" variant="primary">
                  Save
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
