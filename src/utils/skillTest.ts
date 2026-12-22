import type { Figure, MatrixCell, TestItem } from '../types/assessment'
import { shuffle } from '../services/studyService'

/**
 * Thinking-skills check: short puzzles generated fresh each time. The item TYPES follow the International
 * Cognitive Ability Resource (ICAR; Condon & Revelle, 2014): letter and number series, verbal reasoning,
 * matrix reasoning and (mental) rotation. Working memory (digit span) and numeracy are added. No ICAR
 * item is copied (the ICAR item pool is licensed for scientific use only): every puzzle here is generated
 * by our own code. The puzzles are not validated or normed, so this is a practice check that reports
 * scores per skill. It is NOT an IQ test and never gives an IQ number.
 */
export const SKILL_AREAS = [
  { id: 'series', name: 'Letter & number series' },
  { id: 'verbal', name: 'Verbal reasoning' },
  { id: 'matrix', name: 'Matrix reasoning' },
  { id: 'rotation', name: 'Mental rotation' },
  { id: 'memory', name: 'Working memory' },
  { id: 'number', name: 'Numeracy' },
] as const

export const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))
export const pick = <T>(xs: T[]): T => xs[rnd(0, xs.length - 1)]
let counter = 0

/** Four distinct options: the answer plus three near misses (never negative, never equal). */
export function numOptions(answer: number, spread = 3): string[] {
  const set = new Set<number>([answer])
  let guard = 0
  while (set.size < 4 && guard++ < 50) {
    const d = rnd(1, spread + 2) * (Math.random() < 0.5 ? -1 : 1)
    if (answer + d >= 0) set.add(answer + d)
  }
  let k = 1
  while (set.size < 4) set.add(answer + k++)
  return shuffle([...set].map(String))
}

function item(
  area: (typeof SKILL_AREAS)[number],
  prompt: string,
  options: string[],
  answer: string,
  explanation: string,
  extra: Partial<TestItem> = {},
): TestItem {
  return {
    id: `skill-${Date.now()}-${counter++}`,
    groupId: area.id,
    group: area.name,
    topic: '',
    prompt,
    options,
    answer,
    explanation,
    ...extra,
  }
}

const [SERIES, VERBAL, MATRIX, ROTATION, MEMORY, NUMBER] = SKILL_AREAS
const PATTERN = SERIES
const WORDS = VERBAL
const LOGIC = VERBAL

function sequence(): TestItem {
  const kind = rnd(0, 4)
  let terms: number[] = []
  let why = ''
  if (kind === 0) {
    const a = rnd(2, 20),
      d = rnd(2, 9)
    terms = Array.from({ length: 6 }, (_, i) => a + d * i)
    why = `Each number goes up by ${d}.`
  } else if (kind === 1) {
    const a = rnd(1, 4),
      r = rnd(2, 3)
    terms = Array.from({ length: 6 }, (_, i) => a * r ** i)
    why = `Each number is ${r} times the one before.`
  } else if (kind === 2) {
    const a = rnd(10, 30),
      x = rnd(3, 8),
      y = rnd(1, 2)
    terms = [a]
    for (let i = 1; i < 6; i++) terms.push(terms[i - 1] + (i % 2 ? x : -y))
    why = `The pattern alternates: +${x}, then -${y}.`
  } else if (kind === 3) {
    const s = rnd(1, 5)
    terms = Array.from({ length: 6 }, (_, i) => (i + s) ** 2)
    why = 'These are square numbers in order.'
  } else {
    const a = rnd(1, 9)
    terms = [a]
    for (let i = 1; i < 6; i++) terms.push(terms[i - 1] + i)
    why = 'The jump grows by 1 each time (+1, +2, +3, …).'
  }
  const answer = terms[5]
  return item(
    PATTERN,
    `What number comes next?  ${terms.slice(0, 5).join(', ')}, ?`,
    numOptions(answer, Math.max(3, Math.round(answer / 8))),
    String(answer),
    why,
  )
}

const OPPOSITES: [string, string][] = [
  ['hot', 'cold'],
  ['up', 'down'],
  ['light', 'dark'],
  ['early', 'late'],
  ['happy', 'sad'],
  ['fast', 'slow'],
  ['full', 'empty'],
  ['strong', 'weak'],
]
const PART_WHOLE: [string, string][] = [
  ['finger', 'hand'],
  ['page', 'book'],
  ['wheel', 'car'],
  ['button', 'remote'],
  ['petal', 'flower'],
  ['room', 'house'],
  ['wing', 'bird'],
  ['chapter', 'book'],
]
const TOOL_USE: [string, string][] = [
  ['pen', 'write'],
  ['knife', 'cut'],
  ['broom', 'sweep'],
  ['key', 'unlock'],
  ['oven', 'bake'],
  ['needle', 'sew'],
  ['spoon', 'stir'],
  ['hammer', 'pound'],
]
const CATEGORIES: Record<string, string[]> = {
  fruits: ['mango', 'banana', 'apple', 'papaya', 'grape'],
  animals: ['carabao', 'eagle', 'shark', 'cat', 'frog'],
  tools: ['hammer', 'saw', 'wrench', 'drill', 'pliers'],
  planets: ['Mars', 'Venus', 'Jupiter', 'Saturn', 'Earth'],
  colors: ['red', 'green', 'blue', 'yellow', 'purple'],
}

function analogy(): TestItem {
  const bank = pick([OPPOSITES, PART_WHOLE, TOOL_USE])
  const [p1, p2] = shuffle(bank).slice(0, 2)
  // Distinct wrong words, never one that would also be right for this relationship.
  const others = shuffle(
    [...new Set([...OPPOSITES, ...PART_WHOLE, ...TOOL_USE].map((p) => p[1]))].filter(
      (w) => w !== p2[1] && !bank.some((b) => b[1] === w),
    ),
  ).slice(0, 3)
  return item(
    WORDS,
    `${p1[0]} is to ${p1[1]} as ${p2[0]} is to …?`,
    shuffle([p2[1], ...others]),
    p2[1],
    `${p1[0]} → ${p1[1]} and ${p2[0]} → ${p2[1]} follow the same relationship.`,
  )
}

function oddOneOut(): TestItem {
  const [c1, c2] = shuffle(Object.keys(CATEGORIES)).slice(0, 2)
  const same = shuffle(CATEGORIES[c1]).slice(0, 3)
  const odd = pick(CATEGORIES[c2])
  return item(
    WORDS,
    'Which one does not belong with the others?',
    shuffle([...same, odd]),
    odd,
    `Three are ${c1}; ${odd} is ${c2}.`,
  )
}

const NAMES = ['Ana', 'Ben', 'Carlo', 'Dina', 'Eli', 'Faye', 'Gio', 'Hana']
function ordering(): TestItem {
  const n = rnd(3, 4)
  const people = shuffle(NAMES).slice(0, n)
  const clues = people.slice(0, -1).map((p, i) => `${p} is taller than ${people[i + 1]}.`)
  const askTallest = Math.random() < 0.5
  const answer = askTallest ? people[0] : people[n - 1]
  return item(
    LOGIC,
    `${shuffle(clues).join(' ')} Who is the ${askTallest ? 'tallest' : 'shortest'}?`,
    shuffle(
      people.length === 3 ? [...people, pick(NAMES.filter((x) => !people.includes(x)))] : people,
    ),
    answer,
    `Line them up from tallest to shortest: ${people.join(' > ')}.`,
  )
}

function conditional(): TestItem {
  const sets: [string, string, string, string, string[]][] = [
    [
      'it rains',
      'the match is cancelled',
      'The match was not cancelled.',
      'It did not rain.',
      ['It rained.', 'The match was played late.', 'We cannot tell.'],
    ],
    [
      'the battery is empty',
      'the phone shuts down',
      'The phone did not shut down.',
      'The battery is not empty.',
      ['The battery is empty.', 'The phone is broken.', 'We cannot tell.'],
    ],
    [
      'you study',
      'you pass',
      'You studied.',
      'You pass.',
      ['You do not pass.', 'You studied hard for nothing.', 'We cannot tell.'],
    ],
    [
      'the light is on',
      'the switch is up',
      'The switch is not up.',
      'The light is not on.',
      ['The light is on.', 'The bulb is new.', 'We cannot tell.'],
    ],
  ]
  const [a, b, given, ans, wrong] = pick(sets)
  return item(
    LOGIC,
    `If ${a}, then ${b}. ${given} What must be true?`,
    shuffle([ans, ...wrong]),
    ans,
    `From "if ${a}, then ${b}" and "${given.toLowerCase()}" only this follows.`,
  )
}

function percent(): TestItem {
  const base = pick([40, 60, 80, 120, 150, 200, 240]),
    p = pick([10, 20, 25, 50])
  const ans = (base * p) / 100
  return item(
    NUMBER,
    `What is ${p}% of ${base}?`,
    numOptions(ans, 6),
    String(ans),
    `${p}% of ${base} = ${base} × ${p / 100} = ${ans}.`,
  )
}
function rate(): TestItem {
  const n = rnd(3, 6),
    price = rnd(4, 12) * n,
    m = n + rnd(1, 4)
  const ans = (price / n) * m
  return item(
    NUMBER,
    `${n} notebooks cost ₱${price}. How much do ${m} notebooks cost?`,
    numOptions(ans, 8),
    String(ans),
    `One notebook costs ₱${price / n}; ${m} notebooks cost ₱${ans}.`,
  )
}
function fraction(): TestItem {
  const d = pick([3, 4, 5, 8]),
    nu = rnd(1, d - 1),
    whole = d * rnd(3, 9)
  const ans = (whole / d) * nu
  return item(
    NUMBER,
    `What is ${nu}/${d} of ${whole}?`,
    numOptions(ans, 4),
    String(ans),
    `${whole} ÷ ${d} = ${whole / d}, times ${nu} = ${ans}.`,
  )
}
function speed(): TestItem {
  const v = pick([40, 50, 60, 80]),
    t = rnd(2, 5)
  const ans = v * t
  return item(
    NUMBER,
    `A jeepney travels at ${v} km/h for ${t} hours. How far does it go (km)?`,
    numOptions(ans, 20),
    String(ans),
    `Distance = speed × time = ${v} × ${t} = ${ans} km.`,
  )
}
function average(): TestItem {
  const a = rnd(5, 20),
    d = rnd(1, 4)
  const xs = [a, a + d, a + 2 * d, a + 3 * d, a + 4 * d]
  const ans = a + 2 * d
  return item(
    NUMBER,
    `What is the average of ${shuffle(xs).join(', ')}?`,
    numOptions(ans, 3),
    String(ans),
    `The numbers are evenly spaced, so the average is the middle one: ${ans}.`,
  )
}

function digitMemory(len: number): TestItem {
  const digits = Array.from({ length: len }, () => rnd(0, 9)).join('')
  const alt = (s: string) => {
    const i = rnd(0, s.length - 1)
    return s.slice(0, i) + String((Number(s[i]) + rnd(1, 8)) % 10) + s.slice(i + 1)
  }
  const wrong = new Set<string>()
  while (wrong.size < 3) {
    const w = alt(digits)
    if (w !== digits) wrong.add(w)
  }
  return item(
    MEMORY,
    'Which sequence did you just see?',
    shuffle([digits, ...wrong]),
    digits,
    `The sequence was ${digits}.`,
    { show: digits.split('').join(' '), showSeconds: 2 + Math.ceil(len * 0.6) },
  )
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const letterAt = (i: number) => ABC[((i % 26) + 26) % 26]

function letterSeries(): TestItem {
  const start = rnd(0, 25)
  const step = rnd(1, 4)
  const kind = rnd(0, 2)
  let seq: string[]
  let why: string
  if (kind === 0) {
    seq = Array.from({ length: 6 }, (_, i) => letterAt(start + step * i))
    why = `Each letter is ${step} step${step === 1 ? '' : 's'} after the one before.`
  } else if (kind === 1) {
    seq = Array.from({ length: 6 }, (_, i) => letterAt(start - step * i))
    why = `Each letter is ${step} step${step === 1 ? '' : 's'} before the one before it (going backwards).`
  } else {
    seq = Array.from({ length: 6 }, (_, i) =>
      letterAt(i % 2 ? start + step * Math.floor(i / 2) + 13 : start + step * Math.floor(i / 2)),
    )
    why = 'Two patterns alternate: every other letter moves forward by the same step.'
  }
  const answer = seq[5]
  const pool = shuffle(ABC.split('').filter((l) => l !== answer)).slice(0, 3)
  return item(
    SERIES,
    `Which letter comes next?  ${seq.slice(0, 5).join(', ')}, ?`,
    shuffle([answer, ...pool]),
    answer,
    why,
  )
}

const sameCell = (a: MatrixCell, b: MatrixCell) =>
  a.shape === b.shape && a.count === b.count && a.fill === b.fill

/** A 3x3 matrix: shape and count each appear once in every row and column; the fill is the same along a row. */
function matrixPuzzle(): TestItem {
  const sp = shuffle([0, 1, 2] as const)
  const cp = shuffle([1, 2, 3] as const)
  const fp = shuffle([0, 1, 2] as const)
  const cell = (r: number, c: number): MatrixCell => ({
    shape: sp[(r + c) % 3],
    count: cp[(r + 2 * c) % 3],
    fill: fp[r],
  })
  const grid = Array.from({ length: 9 }, (_, i) => cell(Math.floor(i / 3), i % 3))
  const answer = grid[8]
  const variants: MatrixCell[] = [
    { ...answer, shape: ((answer.shape + 1) % 3) as MatrixCell['shape'] },
    { ...answer, count: (answer.count === 3 ? 1 : answer.count + 1) as MatrixCell['count'] },
    { ...answer, fill: ((answer.fill + 1) % 3) as MatrixCell['fill'] },
  ].filter((v) => !sameCell(v, answer))
  const labels = shuffle(['A', 'B', 'C', 'D'])
  const all = shuffle([answer, ...variants])
  const optionFigures: Record<string, Figure> = {}
  all.forEach((c, i) => (optionFigures[labels[i]] = { kind: 'cell', cell: c }))
  const correct = labels[all.findIndex((c) => sameCell(c, answer))]
  return item(
    MATRIX,
    'Which picture completes the grid?',
    [...labels].sort(),
    correct,
    'Every shape and every number of shapes appears once in each row and column, and the fill stays the same along a row.',
    { figure: { kind: 'matrix', cells: [...grid.slice(0, 8), null] }, optionFigures },
  )
}

type Pt = [number, number]
const norm = (cells: Pt[]): string => {
  const mx = Math.min(...cells.map((c) => c[0])),
    my = Math.min(...cells.map((c) => c[1]))
  return cells
    .map(([x, y]) => `${x - mx},${y - my}`)
    .sort()
    .join(';')
}
const rot = (cells: Pt[]): Pt[] => cells.map(([x, y]) => [y, -x] as Pt) // 90 degrees
const mirror = (cells: Pt[]): Pt[] => cells.map(([x, y]) => [-x, y] as Pt)
const rotations = (cells: Pt[]): Pt[][] =>
  [0, 1, 2, 3].reduce<Pt[][]>((acc) => [...acc, rot(acc[acc.length - 1])], [cells]).slice(0, 4)

/** A random connected 6-block shape that is different from its own mirror image. */
function randomShape(): Pt[] {
  for (let tries = 0; tries < 200; tries++) {
    const cells: Pt[] = [[0, 0]]
    while (cells.length < 6) {
      const [x, y] = pick(cells)
      const [dx, dy] = pick([
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
      const n: Pt = [x + dx, y + dy]
      if (!cells.some((c) => c[0] === n[0] && c[1] === n[1])) cells.push(n)
    }
    const w = Math.max(...cells.map((c) => c[0])) - Math.min(...cells.map((c) => c[0])) + 1
    const h = Math.max(...cells.map((c) => c[1])) - Math.min(...cells.map((c) => c[1])) + 1
    if (w > 4 || h > 4) continue
    const set = new Set(rotations(cells).map(norm))
    if (set.size < 4) continue // too symmetric: rotations would look identical
    if (!set.has(norm(mirror(cells)))) return cells // mirror image is truly different
  }
  return [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ]
}

/** Which of these is the same shape turned around (not flipped over)? */
function rotationPuzzle(): TestItem {
  const base = randomShape()
  const turned = rotations(base)[rnd(1, 3)]
  const flips = shuffle(rotations(mirror(base))).slice(0, 3)
  const labels = shuffle(['A', 'B', 'C', 'D'])
  const all = shuffle([turned, ...flips])
  const optionFigures: Record<string, Figure> = {}
  all.forEach(
    (c, i) =>
      (optionFigures[labels[i]] = {
        kind: 'blocks',
        cells: c.map(
          ([x, y]) =>
            [x - Math.min(...c.map((p) => p[0])), y - Math.min(...c.map((p) => p[1]))] as Pt,
        ),
      }),
  )
  const correct = labels[all.indexOf(turned)]
  return item(
    ROTATION,
    'Which picture shows the shape on the left turned around (rotated, not flipped over)?',
    [...labels].sort(),
    correct,
    'Turn the shape in your mind: only one option can be reached by turning. The others are mirror images.',
    {
      figure: {
        kind: 'blocks',
        cells: base.map(
          ([x, y]) =>
            [x - Math.min(...base.map((p) => p[0])), y - Math.min(...base.map((p) => p[1]))] as Pt,
        ),
      },
      optionFigures,
    },
  )
}

/** 30 fresh puzzles: five in each of the six areas. */
export function makeSkillTest(): TestItem[] {
  const gens: (() => TestItem)[][] = [
    [sequence, sequence, sequence, letterSeries, letterSeries],
    [analogy, analogy, oddOneOut, ordering, conditional],
    [matrixPuzzle, matrixPuzzle, matrixPuzzle, matrixPuzzle, matrixPuzzle],
    [rotationPuzzle, rotationPuzzle, rotationPuzzle, rotationPuzzle, rotationPuzzle],
    [4, 5, 6, 6, 7].map((n) => () => digitMemory(n)),
    [percent, rate, fraction, speed, average],
  ]
  const seen = new Set<string>()
  return gens.flatMap((row) =>
    row.map((g) => {
      let it = g()
      for (let i = 0; i < 8 && seen.has(it.prompt + JSON.stringify(it.figure)); i++) it = g()
      seen.add(it.prompt + JSON.stringify(it.figure))
      return it
    }),
  )
}
