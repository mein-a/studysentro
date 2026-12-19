/**
 * The study pet. Coins come from study XP (see topicProgress.ts) and are spent on food. Hunger,
 * cleanliness and happiness slowly go down with real time; they are worked out from the time of the
 * last change, so nothing has to run in the background. The pet never dies: low stats only make it sleepy.
 */
import { createCollection } from '../services/store'
import { totalXp } from './topicProgress'

export interface PetRecord {
  id: string
  userId: string
  name: string
  spent: number // coins spent on food
  hunger: number // 0-100 at `updatedAt`
  clean: number
  happy: number
  fedCount: number
  updatedAt: string
}

export interface PetStats {
  hunger: number
  clean: number
  happy: number
}

export interface Food {
  id: string
  name: string
  emoji: string
  price: number
  hunger: number // how much hunger it restores
  happy: number // bonus happiness
}

export const FOODS: Food[] = [
  { id: 'grass', name: 'Fresh grass', emoji: '🌿', price: 5, hunger: 12, happy: 0 },
  { id: 'rice', name: 'Rice', emoji: '🍚', price: 10, hunger: 22, happy: 2 },
  { id: 'banana', name: 'Banana', emoji: '🍌', price: 15, hunger: 26, happy: 6 },
  { id: 'mango', name: 'Mango', emoji: '🥭', price: 25, hunger: 36, happy: 10 },
  { id: 'halo', name: 'Halo-halo', emoji: '🍧', price: 40, hunger: 40, happy: 20 },
]

/** Points lost per hour. */
const DECAY = { hunger: 6, clean: 4, happy: 3 }
const START = 70

const store = createCollection<PetRecord>('pet')
const clamp = (n: number) => Math.max(0, Math.min(100, n))

const blank = (userId: string): PetRecord => ({
  id: '',
  userId,
  name: 'Kalabaw',
  spent: 0,
  hunger: START,
  clean: START,
  happy: START,
  fedCount: 0,
  updatedAt: new Date().toISOString(),
})

export const getPet = (userId: string): PetRecord => store.list(userId)[0] ?? blank(userId)

/** The stats right now, after the time that has passed. */
export function currentStats(p: PetRecord, now = Date.now()): PetStats {
  const hours = Math.max(0, (now - Date.parse(p.updatedAt)) / 3_600_000)
  return {
    hunger: clamp(p.hunger - DECAY.hunger * hours),
    clean: clamp(p.clean - DECAY.clean * hours),
    happy: clamp(p.happy - DECAY.happy * hours),
  }
}

/** Coins left to spend. */
export const coinsOf = (userId: string) => Math.max(0, totalXp(userId) - getPet(userId).spent)

/** Saves a change: the stats are first brought up to date, then `change` is applied. */
function save(userId: string, change: (s: PetStats, p: PetRecord) => Partial<PetRecord>) {
  const p = getPet(userId)
  const s = currentStats(p)
  const next = {
    hunger: s.hunger,
    clean: s.clean,
    happy: s.happy,
    ...change(s, p),
    updatedAt: new Date().toISOString(),
  }
  if (p.id) store.update(userId, p.id, next)
  else store.add(userId, { name: p.name, spent: p.spent, fedCount: p.fedCount, ...next })
}

/** Buys and feeds one food. Returns a message for the student. */
export function feed(userId: string, foodId: string): { ok: boolean; message: string } {
  const food = FOODS.find((f) => f.id === foodId)
  if (!food) return { ok: false, message: 'Unknown food.' }
  if (coinsOf(userId) < food.price)
    return { ok: false, message: `You need ${food.price} coins. Finish topics to earn XP.` }
  const stats = currentStats(getPet(userId))
  if (stats.hunger >= 97) return { ok: false, message: 'Not hungry right now.' }
  save(userId, (s, p) => ({
    hunger: clamp(s.hunger + food.hunger),
    happy: clamp(s.happy + food.happy),
    spent: p.spent + food.price,
    fedCount: p.fedCount + 1,
  }))
  return { ok: true, message: `Yum! ${food.name} eaten.` }
}

/** The pet has been washed. */
export const wash = (userId: string) =>
  save(userId, (s) => ({ clean: 100, happy: clamp(s.happy + 5) }))

/** After a mini-game: the score turns into happiness (at most 40 points). */
export const playedGame = (userId: string, score: number) =>
  save(userId, (s) => ({ happy: clamp(s.happy + Math.min(40, score * 3)) }))

export const renamePet = (userId: string, name: string) =>
  save(userId, () => ({ name: name.trim().slice(0, 20) || 'Kalabaw' }))

/** One word for how the pet feels. */
export function mood(s: PetStats): { label: string; sleepy: boolean } {
  const avg = (s.hunger + s.clean + s.happy) / 3
  if (avg < 30) return { label: 'Sleepy… needs some care', sleepy: true }
  if (s.hunger < 30) return { label: 'Hungry', sleepy: false }
  if (s.clean < 30) return { label: 'Needs a bath', sleepy: false }
  if (s.happy < 30) return { label: 'Bored', sleepy: false }
  return { label: avg > 75 ? 'Very happy' : 'Doing fine', sleepy: false }
}
