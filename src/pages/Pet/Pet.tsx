import { useEffect, useRef, useState } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import mascot from '../../assets/images/mascot.png'
import { useAuth } from '../../hooks/useAuth'
import {
  FOODS,
  coinsOf,
  currentStats,
  feed,
  getPet,
  mood,
  playedGame,
  renamePet,
  wash,
} from '../../utils/pet'
import CatchGame from './CatchGame'

type Anim = '' | 'eat' | 'bath' | 'joy'

/** One progress bar of the pet's needs. */
function Bar({ label, value, icon }: { label: string; value: number; icon: string }) {
  const v = Math.round(value)
  return (
    <div className="pet-bar">
      <span>
        {icon} {label}
      </span>
      <div
        className="tp-bar"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${v}%`, background: v < 30 ? '#e5484d' : undefined }} />
      </div>
      <span className="small muted">{v}</span>
    </div>
  )
}

/**
 * The study pet page: your carabao has hunger, cleanliness and happiness. Study XP is the coin you
 * spend on food; washing is free (scrub the pet); a mini-game gives happiness.
 */
export default function Pet() {
  const { user } = useAuth()
  const userId = user!.id
  const [pet, setPet] = useState(() => getPet(userId))
  const [now, setNow] = useState(() => Date.now())
  const [anim, setAnim] = useState<Anim>('')
  const [food, setFood] = useState('')
  const [msg, setMsg] = useState('')
  const [scrub, setScrub] = useState(-1) // 0-100 while washing, -1 when not washing
  const [bubbles, setBubbles] = useState<{ id: number; x: number; y: number }[]>([])
  const [playing, setPlaying] = useState(false)
  const [name, setName] = useState(pet.name)
  const stage = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const nextBubble = useRef(0)

  // Stats go down with time, so refresh the display every 20 seconds.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000)
    return () => clearInterval(t)
  }, [])

  const refresh = () => {
    setPet(getPet(userId))
    setNow(Date.now())
  }
  const play = (a: Anim, ms = 1700) => {
    setAnim(a)
    setTimeout(() => setAnim(''), ms)
  }

  const stats = currentStats(pet, now)
  const feeling = mood(stats)
  const coins = coinsOf(userId)
  const washing = scrub >= 0

  const buy = (id: string, emoji: string) => {
    const r = feed(userId, id)
    setMsg(r.message)
    if (!r.ok) return
    setFood(emoji)
    play('eat')
    refresh()
  }

  /** Adds scrubbing progress; at 100 the pet is clean. */
  const addScrub = (amount: number) => {
    setScrub((s) => {
      if (s < 0) return s
      const n = Math.min(100, s + amount)
      if (n >= 100) {
        wash(userId)
        setMsg('Squeaky clean!')
        play('joy')
        refresh()
        return -1
      }
      return n
    })
  }

  const onScrub = (e: React.PointerEvent) => {
    if (!washing || e.buttons === 0 || !stage.current) return
    const r = stage.current.getBoundingClientRect()
    const p = { x: e.clientX - r.left, y: e.clientY - r.top }
    const prev = last.current
    last.current = p
    if (!prev) return
    const dist = Math.hypot(p.x - prev.x, p.y - prev.y)
    addScrub(dist / 9)
    if (Math.random() < 0.35)
      setBubbles((b) => [...b.slice(-9), { id: nextBubble.current++, ...p }])
  }

  const dirt = (100 - stats.clean) / 100
  const petStyle = {
    filter: `sepia(${dirt * 0.8}) brightness(${1 - dirt * 0.18})`,
  }
  const cls = `pet-img ${anim ? 'a-' + anim : feeling.sleepy ? 'a-sleepy' : 'a-idle'}`

  return (
    <div className="grid pet-page">
      <Card
        title={`${pet.name}, your study pet`}
        action={
          <span className="pet-coins" title="Earn coins by finishing topics">
            🪙 {coins}
          </span>
        }
      >
        <div
          ref={stage}
          className={`pet-stage ${washing ? 'washing' : ''}`}
          onPointerMove={onScrub}
          onPointerUp={() => (last.current = null)}
          onPointerLeave={() => (last.current = null)}
        >
          <div className="pet-ground" />
          <img
            src={mascot}
            alt={`${pet.name} the carabao. ${feeling.label}`}
            className={cls}
            style={petStyle}
            draggable={false}
          />
          {anim === 'eat' && <span className="pet-food">{food}</span>}
          {feeling.sleepy && !anim && <span className="pet-zzz">💤</span>}
          {anim === 'joy' && <span className="pet-hearts">💖✨</span>}
          {bubbles.map((b) => (
            <span key={b.id} className="pet-bubble" style={{ left: b.x, top: b.y }}>
              🫧
            </span>
          ))}
        </div>
        <p className="center" style={{ margin: '8px 0' }}>
          <strong>{feeling.label}</strong>
          {msg && <span className="muted"> · {msg}</span>}
        </p>
        <Bar label="Hunger" icon="🍽️" value={stats.hunger} />
        <Bar label="Clean" icon="🫧" value={stats.clean} />
        <Bar label="Happy" icon="😊" value={stats.happy} />
        <div className="row" style={{ marginTop: 10 }}>
          <input
            className="input"
            style={{ maxWidth: 180 }}
            value={name}
            maxLength={20}
            aria-label="Pet name"
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            size="sm"
            onClick={() => {
              renamePet(userId, name)
              refresh()
            }}
          >
            Rename
          </Button>
        </div>
      </Card>

      <Card title="Feed">
        <p className="small muted">
          Food costs coins. You earn coins from the XP you get for finishing topics and Teach-Back.
        </p>
        <div className="shop">
          {FOODS.map((f) => (
            <button
              key={f.id}
              className="shop-item"
              disabled={coins < f.price}
              onClick={() => buy(f.id, f.emoji)}
              aria-label={`${f.name}, ${f.price} coins`}
            >
              <span className="shop-emoji">{f.emoji}</span>
              <strong>{f.name}</strong>
              <span className="small muted">
                +{f.hunger} hunger{f.happy ? `, +${f.happy} happy` : ''}
              </span>
              <span className="small">🪙 {f.price}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Clean">
        {washing ? (
          <>
            <p className="small">
              Rub the pet with your mouse or finger to scrub it, or press the button.
            </p>
            <div
              className="tp-bar"
              role="progressbar"
              aria-valuenow={Math.round(scrub)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${scrub}%` }} />
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <Button size="sm" variant="primary" onClick={() => addScrub(20)}>
                Scrub 🧽
              </Button>
              <Button size="sm" onClick={() => setScrub(-1)}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="small muted">Washing is free. A clean pet is a happier pet.</p>
            <Button
              variant="accent"
              onClick={() => {
                setScrub(0)
                setMsg('')
              }}
            >
              Give a bath 🛁
            </Button>
          </>
        )}
      </Card>

      <Card title="Play">
        {playing ? (
          <CatchGame
            onDone={(score) => {
              playedGame(userId, score)
              setPlaying(false)
              setMsg(`Played! Score ${score}.`)
              play('joy')
              refresh()
            }}
          />
        ) : (
          <>
            <p className="small muted">
              A relaxing 30-second game. Your score turns into happiness (up to +40).
            </p>
            <Button variant="primary" onClick={() => setPlaying(true)}>
              Play “Catch the treats”
            </Button>
          </>
        )}
      </Card>
    </div>
  )
}
