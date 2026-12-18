import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'danger' | 'ghost' | 'default' // colour style
  size?: 'sm' | 'md'
}

/** A button with the app's styles. Defaults to type="button" so it never submits a form by accident. */
export default function Button({
  variant = 'default',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: Props) {
  const variantClass = variant === 'default' ? '' : variant
  const sizeClass = size === 'sm' ? 'sm' : ''
  return (
    <button type={type} className={`btn ${variantClass} ${sizeClass} ${className}`} {...rest} />
  )
}
