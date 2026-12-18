interface Props {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

/** A search box. The parent keeps the text and decides how to filter its list. */
export default function SearchBar({ value, onChange, placeholder = 'Search…' }: Props) {
  return (
    <input
      className="input"
      type="search"
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{ maxWidth: 320 }}
    />
  )
}
