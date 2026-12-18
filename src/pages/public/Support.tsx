import { useState, type FormEvent } from 'react'
import Input from '../../components/common/Input'
import Button from '../../components/common/Button'
import { validEmail } from '../../services/authService'
// Help topics shown as cards at the top of the page.
const topics = [
  { i: '🚀', t: 'Getting started', d: 'Create an account and add your first subject.' },
  { i: '👤', t: 'Account', d: 'Profile, password and appearance settings.' },
  { i: '🗓', t: 'Planner & tools', d: 'Tasks, flashcards and quizzes.' },
]
// Frequently asked questions (question + answer).
const faqs = [
  [
    'How do I reset my password?',
    'While logged in, open Settings and use the password-change form. An email-based reset arrives with the online (Supabase) version.',
  ],
  ['Is StudySentro free to use?', 'Yes. V1.0 is a personal learning project.'],
  [
    'Where is my data saved?',
    'During development it is saved in this browser only. Once the database is connected, it will be saved to your account.',
  ],
  ['Can I use it on mobile?', 'Yes. The layout adapts to desktop, tablet and phone screens.'],
]
// Support page: topics, FAQ and a contact form. The form only validates; nothing is sent yet.
export default function Support() {
  const [values, setValues] = useState({
    first: '',
    last: '',
    email: '',
    topic: 'Getting started',
    msg: '',
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState(false)
  // Returns an onChange handler that updates one field of the contact form.
  const update = (k: string) => (e: { target: { value: string } }) =>
    setValues({ ...values, [k]: e.target.value })
  // Validates the contact form and shows a confirmation message.
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const x: Record<string, string> = {}
    if (!values.first.trim()) x.first = 'Required.'
    if (!validEmail(values.email)) x.email = 'Enter a valid email address.'
    if (values.msg.trim().length < 10)
      x.msg = 'Please describe your question (at least 10 characters).'
    setFieldErrors(x)
    setDone(Object.keys(x).length === 0)
  }
  return (
    <>
      <section className="hero">
        <span className="tag">Support</span>
        <h1 style={{ marginTop: 12 }}>
          How can we <span className="hl">help you?</span>
        </h1>
        <p>Browse the topics and questions below.</p>
      </section>
      <section className="section alt">
        <div className="in center">
          <h2>Browse by topic</h2>
          <div className="grid g3" style={{ textAlign: 'left' }}>
            {topics.map((t) => (
              <div className="card" key={t.t}>
                <div style={{ fontSize: 26 }} aria-hidden>
                  {t.i}
                </div>
                <h3>{t.t}</h3>
                <p className="muted">{t.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="in" style={{ maxWidth: 560 }}>
          <h2 className="center">Send us a message</h2>
          {done ? (
            <div className="alert info" role="status">
              Thanks. Messages can't be sent yet because the support inbox isn't connected in this
              version.
            </div>
          ) : (
            <form className="card" onSubmit={submit} noValidate>
              <div className="row two">
                <Input
                  label="First name"
                  value={values.first}
                  onChange={update('first')}
                  error={fieldErrors.first}
                />
                <Input label="Last name" value={values.last} onChange={update('last')} />
              </div>
              <Input
                label="Email"
                type="email"
                value={values.email}
                onChange={update('email')}
                error={fieldErrors.email}
              />
              <label className="field">
                <span>Topic</span>
                <select className="input" value={values.topic} onChange={update('topic')}>
                  {topics.map((t) => (
                    <option key={t.t}>{t.t}</option>
                  ))}
                </select>
              </label>
              <Input
                label="Message"
                multiline
                value={values.msg}
                onChange={update('msg')}
                error={fieldErrors.msg}
              />
              <Button type="submit" variant="accent" style={{ width: '100%' }}>
                Send message
              </Button>
            </form>
          )}
        </div>
      </section>
      <section className="section alt">
        <div className="in" style={{ maxWidth: 640 }}>
          <h2 className="center">Frequently asked questions</h2>
          {faqs.map(([q, a]) => (
            <details className="faq" key={q}>
              <summary>{q}</summary>
              <p className="muted" style={{ marginTop: 8 }}>
                {a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}
