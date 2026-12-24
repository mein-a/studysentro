import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import { deleteMyAccount, exportMyData } from '../../services/myData'

/** Settings card: download everything, or delete the account and all data (asks you to type DELETE). */
export default function MyDataCard() {
  const { user, setUser } = useAuth()
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const download = () => {
    const url = URL.createObjectURL(exportMyData(user!.id))
    const a = document.createElement('a')
    a.href = url
    a.download = 'studysentro-my-data.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await deleteMyAccount(user!.id)
      setUser(null)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Card title="Your data">
      <p className="small muted">
        Download a copy of everything in your account, or delete the account and all its data for
        good. Read the <Link to="/privacy">Privacy page</Link> to see what is stored.
      </p>
      <Button onClick={download}>Download my data</Button>
      <details className="fold" style={{ marginTop: 12 }}>
        <summary>Delete my account</summary>
        <p className="small">
          This removes your account, subjects, notes, cards, scores and everything else. It cannot
          be undone. Type <strong>DELETE</strong> to confirm.
        </p>
        <div className="row">
          <input
            className="input"
            aria-label="Type DELETE to confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <Button variant="danger" disabled={typed !== 'DELETE' || busy} onClick={remove}>
            {busy ? 'Deleting…' : 'Delete everything'}
          </Button>
        </div>
        {error && (
          <p className="small" role="alert">
            {error}
          </p>
        )}
      </details>
    </Card>
  )
}
