import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'

type Props = {
  label: string
  error?: string // shown under the field and marks it as invalid
  multiline?: boolean // true = a multi-line textarea instead of a single-line input
} & InputHTMLAttributes<HTMLInputElement> &
  TextareaHTMLAttributes<HTMLTextAreaElement>

/** A labelled text field with an optional error message. Works for inputs and textareas. */
export default function Input({ label, error, multiline, ...rest }: Props) {
  const id = useId() // links the label to the field
  const errorId = id + 'e' // links the error message to the field for screen readers

  const shared = {
    id,
    className: 'input',
    'aria-invalid': !!error,
    'aria-describedby': error ? errorId : undefined,
  }

  return (
    <div className="field">
      <label htmlFor={id}>
        <span>{label}</span>
      </label>
      {multiline ? (
        <textarea rows={3} {...shared} {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)} />
      ) : (
        <input {...shared} {...rest} />
      )}
      {error && (
        <div className="err" id={errorId} role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
