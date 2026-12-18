import { useEffect, useId, useState } from 'react'
import logo from '../../assets/images/logo.png'
import mascot from '../../assets/images/mascot-run.png'

/**
 * The carabao mascot running in place, for loading screens.
 *
 * The picture is one flat image, so it is "cut" into parts with SVG clip paths: the body (with the
 * head, ears and cap), the tail, and four legs. Each part is the same image shown through a different
 * window, and each window gets its own motion (SMIL <animateTransform>, rotating around the hip or the
 * tail root). The ground and the dust puffs scroll behind it. If the person asked their device to
 * reduce motion, the mascot stands still.
 *
 * To change the look, replace src/assets/images/mascot-run.png (600 x 600, transparent background,
 * same pose). The clip numbers below are pixel positions in that 600 x 600 picture.
 */

const HIP_Y = 462 // y where the legs start
// Leg windows (left edge, right edge) and the hip pivot x of each. Pairs 1+4 and 2+3 move together.
const LEGS = [
  { x1: 250, x2: 299, pivot: 278, phase: 0 },
  { x1: 299, x2: 348, pivot: 322, phase: 1 },
  { x1: 348, x2: 388, pivot: 368, phase: 1 },
  { x1: 388, x2: 435, pivot: 407, phase: 0 },
]

/** One looping animation: smooth back-and-forth between two values. */
function Swing({
  from,
  to,
  dur,
  cx,
  cy,
}: {
  from: number
  to: number
  dur: string
  cx: number
  cy: number
}) {
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      values={`${from} ${cx} ${cy};${to} ${cx} ${cy};${from} ${cx} ${cy}`}
      keyTimes="0;0.5;1"
      calcMode="spline"
      keySplines=".45 0 .55 1;.45 0 .55 1"
      dur={dur}
      repeatCount="indefinite"
    />
  )
}

export default function RunningMascot({ size = 220, label }: { size?: number; label?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [still, setStill] = useState(false)

  // Respect "reduce motion" in the device settings.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStill(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const step = '0.7s' // one full stride (both leg pairs)

  return (
    <div className="runner" role="img" aria-label={label ?? 'Loading'}>
      <svg viewBox="70 60 460 490" width={size} height={size * (490 / 460)} aria-hidden="true">
        <defs>
          <clipPath id={`${id}body`}>
            <rect x="0" y="0" width="600" height={HIP_Y + 8} />
          </clipPath>
          <clipPath id={`${id}tail`}>
            <rect x="436" y="380" width="60" height="62" />
          </clipPath>
          {LEGS.map((l, i) => (
            <clipPath id={`${id}leg${i}`} key={i}>
              <rect x={l.x1} y={HIP_Y - 14} width={l.x2 - l.x1} height="90" />
            </clipPath>
          ))}
        </defs>

        {/* The ground, sliding to the right while the mascot runs to the left */}
        <line
          x1="80"
          y1="528"
          x2="520"
          y2="528"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="34 26"
        >
          {!still && (
            <animate
              attributeName="stroke-dashoffset"
              from="60"
              to="0"
              dur="0.6s"
              repeatCount="indefinite"
            />
          )}
        </line>

        {/* Dust puffs behind the feet */}
        {!still &&
          [0, 0.3].map((delay) => (
            <circle key={delay} cx="440" cy="515" r="4" fill="currentColor" opacity="0">
              <animate
                attributeName="cx"
                values="440;500"
                dur="0.6s"
                begin={`${delay}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="cy"
                values="515;495"
                dur="0.6s"
                begin={`${delay}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="r"
                values="4;13"
                dur="0.6s"
                begin={`${delay}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                values="0.35;0"
                dur="0.6s"
                begin={`${delay}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}

        {/* The mascot: the whole figure bobs twice per stride */}
        <g>
          {!still && (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0;0 -10;0 0;0 -10;0 0"
              keyTimes="0;0.25;0.5;0.75;1"
              dur={step}
              repeatCount="indefinite"
            />
          )}
          {/* Legs are drawn first so that the body covers their tops */}
          {LEGS.map((l, i) => (
            <g key={i} clipPath={`url(#${id}leg${i})`}>
              <g>
                {!still && (
                  <Swing
                    from={l.phase ? 17 : -17}
                    to={l.phase ? -17 : 17}
                    dur={step}
                    cx={l.pivot}
                    cy={HIP_Y}
                  />
                )}
                <image href={mascot} x="0" y="0" width="600" height="600" />
              </g>
            </g>
          ))}
          <g clipPath={`url(#${id}tail)`}>
            <g>
              {!still && <Swing from={-16} to={18} dur="0.35s" cx={442} cy={418} />}
              <image href={mascot} x="0" y="0" width="600" height="600" />
            </g>
          </g>
          <g clipPath={`url(#${id}body)`}>
            <g>
              {!still && <Swing from={-2.2} to={2.2} dur={step} cx={340} cy={470} />}
              <image href={mascot} x="0" y="0" width="600" height="600" />
            </g>
          </g>
        </g>
      </svg>
      {label && <p className="runner-label">{label}</p>}
    </div>
  )
}

/** Short study tips that rotate on the loading screen. */
const TIPS = [
  'Testing yourself beats re-reading: close the notes and try to recall.',
  'Short sessions on several days beat one long session the night before.',
  'Mixing topics feels harder but helps you remember more.',
  'Sleep is part of studying: memories are stored while you rest.',
  'Explain an idea out loud in your own words to find what you missed.',
  'Aim for questions you get right about 70-90% of the time.',
]

/**
 * Full-screen loading page: logo, the running mascot, a moving progress bar and a study tip.
 * Used while the app starts and wherever a whole page is waiting for something.
 */
export function LoadingScreen({ text = 'Loading…' }: { text?: string }) {
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length))
  useEffect(() => {
    const timer = window.setInterval(() => setTip((t) => (t + 1) % TIPS.length), 3200)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <img className="loading-logo" src={logo} alt="StudySentro" />
      <RunningMascot size={240} />
      <p className="loading-text">{text}</p>
      <div className="loading-bar" aria-hidden="true">
        <span />
      </div>
      <p className="loading-tip" key={tip}>
        <strong>Study tip:</strong> {TIPS[tip]}
      </p>
    </div>
  )
}
