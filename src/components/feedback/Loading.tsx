/** A spinner to show while something loads (used once data comes from the online database). */
export default function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" aria-label={label}>
      <div className="spinner" />
    </div>
  )
}
