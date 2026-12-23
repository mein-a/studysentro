import { useSearchParams } from 'react-router-dom'
import Planner from '../Planner/Planner'
import Progress from '../Progress/Progress'
import StartingTest from '../Assessment/StartingTest'
import ClassUpdates from '../ClassUpdates/ClassUpdates'

/** The two halves of the merged page. */
const TABS = [
  { id: 'plan', label: 'Calendar & tasks' },
  { id: 'progress', label: 'Progress' },
  { id: 'classes', label: 'Class updates' },
  { id: 'test', label: 'Starting test' },
] as const

/**
 * "Plan & Progress": the old Study Planner (calendar and tasks) and the Progress page (retention score,
 * today's plan, study method audit) in one place. The tab lives in the address (?tab=progress), so
 * links, the tutorial and the browser's back button all work.
 */
export default function PlanAndProgress() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const tab = asked === 'progress' || asked === 'test' || asked === 'classes' ? asked : 'plan'
  return (
    <div className="grid">
      <div className="chips" role="tablist" aria-label="Plan and progress">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            className="chip"
            aria-selected={tab === t.id}
            aria-pressed={tab === t.id}
            onClick={() => setParams(t.id === 'plan' ? {} : { tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'plan' ? (
        <Planner />
      ) : tab === 'progress' ? (
        <Progress />
      ) : tab === 'classes' ? (
        <ClassUpdates />
      ) : (
        <StartingTest />
      )}
    </div>
  )
}
