import mascot from '../../assets/images/mascot.png'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
// Feature cards on the landing page.
const features = [
  {
    icon: '🗓',
    t: 'Study Planner',
    d: 'Create tasks with deadlines, subjects and priorities, then see them on a calendar.',
  },
  {
    icon: '📚',
    t: 'My Library',
    d: 'Keep your subjects and learning resources (links, notes, files) organised in one place.',
  },
  {
    icon: '🧠',
    t: 'Study Tools',
    d: 'Practise with flashcards and multiple-choice quizzes you write yourself.',
  },
]
// "How it works" steps.
const steps = [
  'Create an account',
  'Add your subjects and resources',
  'Plan tasks, then practise with flashcards and quizzes',
]
// Public home page: hero, features, how it works and call to action.
export default function Landing() {
  const { user } = useAuth()
  return (
    <>
      <section className="hero">
        <div className="mascot" aria-hidden>
          <img src={mascot} alt="" width="160" height="160" />
          <span className="shadow" />
        </div>
        <h1>
          <span className="hl">Study Smarter,</span> <span className="hl2">Stay</span> Organized
        </h1>
        <p>
          Manage your time, keep your learning resources together, and practise with flashcards and
          quizzes, all in one place.
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link className="btn accent" to={user ? '/app' : '/register'}>
            Get started
          </Link>
          <a className="btn ghost" href="#features">
            Learn more
          </a>
        </div>
      </section>
      <section className="section alt center">
        <div className="in">
          <h2>What is StudySentro?</h2>
          <p className="muted" style={{ maxWidth: 640, margin: '0 auto' }}>
            A student productivity app for individual study management. Version 1.0 covers the
            essentials; adaptive learning and collaboration come in later versions.
          </p>
        </div>
      </section>
      <section className="section" id="features">
        <div className="in center">
          <h2>Features</h2>
          <p className="muted">Everything you need to study with less friction</p>
          <div className="grid g3" style={{ textAlign: 'left' }}>
            {features.map((f) => (
              <div className="card" key={f.t}>
                <div style={{ fontSize: 28 }} aria-hidden>
                  {f.icon}
                </div>
                <h3>{f.t}</h3>
                <p className="muted">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="in center">
          <h2>How it works</h2>
          <div className="grid g3" style={{ textAlign: 'left' }}>
            {steps.map((s, i) => (
              <div className="card" key={s}>
                <div className="stat">
                  <div className="value" style={{ color: 'var(--accent-text)' }}>
                    0{i + 1}
                  </div>
                </div>
                <p>{s}</p>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 24 }}>
            <Link className="btn primary" to={user ? '/app' : '/register'}>
              Get started
            </Link>
          </p>
        </div>
      </section>
    </>
  )
}
