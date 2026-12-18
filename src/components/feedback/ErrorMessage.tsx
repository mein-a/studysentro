/** A red message box. Shows nothing when there is no error message. */
export default function ErrorMessage({ message }: { message?: string }) {
  if (!message) return null
  return (
    <div className="alert" role="alert">
      {message}
    </div>
  )
}
