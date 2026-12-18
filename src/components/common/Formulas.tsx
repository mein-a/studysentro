import { splitFormulas } from '../../utils/formulas'

/** Shows text with its formulas (O(n log n), f(n), g(n) = O(f(n))...) highlighted. The text itself is unchanged. */
export default function Formulas({ text }: { text: string }) {
  return (
    <>
      {splitFormulas(text).map((p, i) =>
        p.formula ? (
          <span className="formula" key={i}>
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}
