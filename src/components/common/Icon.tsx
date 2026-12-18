/**
 * Draws one of the SVG files from src/assets/icons.
 * The SVG is used as a mask, so the icon takes the current text colour (and follows light/dark mode).
 * Usage: <Icon src={sunIcon} size={18} />
 */
export default function Icon({ src, size = 20 }: { src: string; size?: number }) {
  const mask = `url("${src}")`
  return (
    <span
      className="icon"
      aria-hidden
      style={{ width: size, height: size, WebkitMaskImage: mask, maskImage: mask }}
    />
  )
}
