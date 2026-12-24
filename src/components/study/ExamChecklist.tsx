import { useState } from 'react'

const ITEMS = [
  'Check the time and the room',
  'Pack ID, pens, pencils and anything allowed (calculator, ruler)',
  'Light review of your weak topics only, no new material',
  'Charge your phone and set two alarms',
  'Prepare water and a snack',
  'Sleep early',
]

/** The exam-day checklist, shown the day before and the day of an exam. Ticks are remembered per exam. */
export default function ExamChecklist({ userId, examId }: { userId: string; examId: string }) {
  const key = `ss.examcheck.${userId}.${examId}`
  const [done, setDone] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]')
    } catch {
      return []
    }
  })
  const toggle = (item: string) => {
    const next = done.includes(item) ? done.filter((d) => d !== item) : [...done, item]
    setDone(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="small" style={{ marginTop: 6 }}>
      <strong>Exam checklist</strong> ({done.length}/{ITEMS.length})
      {ITEMS.map((i) => (
        <label key={i} style={{ display: 'flex', gap: 8, margin: '2px 0' }}>
          <input type="checkbox" checked={done.includes(i)} onChange={() => toggle(i)} />
          <span style={done.includes(i) ? { textDecoration: 'line-through' } : undefined}>{i}</span>
        </label>
      ))}
    </div>
  )
}
