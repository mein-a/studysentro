// Core values shown as cards.
const values = [
  {
    t: 'Accessible',
    h: 'Open to everyone',
    d: 'Study tools should be simple enough to use on any device, without a learning curve.',
  },
  {
    t: 'Focused',
    h: 'Built for students',
    d: 'Every feature exists to help you plan, review and practise.',
  },
  {
    t: 'Private',
    h: 'Your records are yours',
    d: 'Each account only sees its own subjects, tasks and study material.',
  },
  {
    t: 'Growing',
    h: 'Always improving',
    d: 'V1.0 is the foundation. Smarter recall and adaptive scheduling are planned for later versions.',
  },
]
// Public About page: mission, values and the team.
export default function About() {
  return (
    <>
      <section className="hero">
        <span className="tag">About us</span>
        <h1 style={{ marginTop: 12 }}>
          We're building the future of <span className="hl">studying</span>
        </h1>
        <p>
          StudySentro is a student-built project to make organising and practising your studies
          easier.
        </p>
      </section>
      <section className="section alt">
        <div className="in grid g2">
          <div>
            <h2>Our mission</h2>
            <p className="muted">
              Give students one simple place to organise subjects, keep resources, plan study time
              and practise what they learn.
            </p>
            <ul>
              <li>Keep learning resources organised by subject</li>
              <li>Make planning and deadlines visible</li>
              <li>Make practice quick: flashcards and quizzes</li>
            </ul>
          </div>
          <div>
            <h2>Our vision</h2>
            <p className="muted">
              A study companion that grows from an organiser into a smarter learning assistant, one
              carefully tested version at a time.
            </p>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="in center">
          <h2>Our values</h2>
          <div className="grid g2" style={{ textAlign: 'left' }}>
            {values.map((v) => (
              <div className="card" key={v.t}>
                <span className="tag">{v.t}</span>
                <h3 style={{ marginTop: 8 }}>{v.h}</h3>
                <p className="muted">{v.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
