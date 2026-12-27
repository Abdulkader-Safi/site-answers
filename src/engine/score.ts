import { parts, readLine, type IndexedAction, type IndexedEntry, type Key, type Line, type ProjectIndex } from './project-index'
import { isStop } from './understand'

/** PyBot's weights: two signals are needed, so one passing word never answers a line. */
const PHRASE = 3
const WORD = 2
const MIN_KEYED = 4

/** Share of an action's score that comes from its groups. The rest is how much of the line was covered. */
const GROUP_SHARE = 0.55
const PRIORITY_BONUS = 0.02
/** Added when an entry's keyword groups match the line, in full when every group does. */
const KEY_BONUS = 0.2

/** Small words ("how", "my") count this much, and word pairs this much. */
const SMALL = 0.5
const PAIR = 0.3
/** Below 1, common words lose less against rare ones. */
const RARITY = 0.8
/** A word that is only in the title. */
const TITLE = 0.4
/** Entries a project needs before a word it never used is a sign of an off-topic line. */
const ENOUGH = 200
/** From this many example questions, a word in only one of them counts half. */
const MANY = 6
/** Share of the match that comes from the whole entry. The rest is its closest example question. */
const ENTRY_SHARE = 0.6
/** A line of small words only ("what do you do") has to be this close to an example question. */
const SAME_WORDING = 0.75

/**
 * How sure the engine is that the site can answer at all, fitted on practice questions:
 * how well the entry matches, how many of its words were said, and how much of the line the site knows.
 * `keyed` is added when every keyword group of the entry was matched.
 */
const SURE = { match: 6.5, words: 2.3, known: 5.8, keyed: 1, base: -9.8 }

/** Added to the match of a line that is an example question word for word. */
export const EXACT = 2

export type Scored = {
  item: IndexedEntry
  /** How well the entry fits. It decides the order. */
  match: number
  /** How sure the engine is, 0 to 1. */
  score: number
  /** Every keyword group was matched. */
  keyed: boolean
  matched: string[]
}

/** How much an unknown word means: little until a project has enough entries to have met most words. */
const trust = (index: ProjectIndex): number => Math.min(1, index.entries.size / ENOUGH)

/** How much a word or pair says. Rare ones count more, and in a large project a word it never used counts most. */
export function weight(word: string, index: ProjectIndex): number {
  const pair = word.includes(' ')
  const used = index.mentions.get(word)?.length
  if (!used && pair) return 0
  const n = index.entries.size
  const rare = !used ? trust(index) : (Math.log(1 + n / used) / Math.log(1 + n)) ** RARITY
  return rare * (pair ? PAIR : isStop(word) ? SMALL : 1)
}

const total = (list: Iterable<string>, index: ProjectIndex): number => {
  let sum = 0
  for (const w of list) sum += weight(w, index)
  return sum
}

/** Where a key sits in the line, or -1. */
function find(key: Key, stems: string[]): number {
  for (let i = 0; i + key.length <= stems.length; i++) if (key.every((w, k) => stems[i + k] === w)) return i
  return -1
}

export const blocked = (avoid: Key[], line: Line): boolean => avoid.some((k) => find(k, line.stems) >= 0)

/** Matches keyword groups. Each group takes its best key, and one word cannot fill two groups. */
function matchGroups(groups: Key[][], line: Line): { hit: number; points: number; matched: string[] } {
  const used = new Set<number>()
  const matched: string[] = []
  let points = 0
  for (const [g, group] of groups.entries()) {
    const best = group
      .map((key) => ({ key, at: find(key, line.stems) }))
      .filter(({ key, at }) => at >= 0 && !key.some((_, k) => used.has(at + k)))
      .sort((a, b) => b.key.length - a.key.length)[0]
    if (!best) {
      if (g === 0) return { hit: 0, points: 0, matched: [] }
      continue
    }
    best.key.forEach((_, k) => used.add(best.at + k))
    points += best.key.length > 1 ? PHRASE : WORD
    matched.push(best.key.join(' '))
  }
  return { hit: matched.length, points, matched }
}

const covered = (line: Line, all: Set<string>, index: ProjectIndex): number => {
  const whole = total(line.content, index)
  return whole ? total(line.content.filter((w) => all.has(w)), index) / whole : 1
}

type Weighed = { word: string; w: number; number: number | undefined }[]

const weigh = (line: Line, index: ProjectIndex): Weighed =>
  [...parts(line.stems)].map((word) => ({ word, w: weight(word, index), number: index.numbers.get(word) })).filter(({ w }) => w > 0)

const lengthOf = (said: Weighed): number => Math.sqrt(said.reduce((sum, { w }) => sum + w * w, 0))

/** The example question of an entry that is closest to a line, as a cosine. Counts how many of them hold each word. */
function closestQuestion(said: Weighed, length: number, item: IndexedEntry, counts?: number[]): { value: number; at: number } {
  let best = { value: 0, at: -1 }
  item.questions.forEach((question, at) => {
    let shared = 0
    said.forEach(({ number, w }, n) => {
      if (number === undefined || !question.includes(number)) return
      shared += w * w
      if (counts) counts[n]++
    })
    const value = shared / (length * item.lengths[at] || 1)
    if (value > best.value) best = { value, at }
  })
  return best
}

/** From this closeness, two example questions ask the same thing. On Safi's site it flags 1 question in 25. */
const SAME_QUESTION = 0.8

/** The example questions of an entry that another entry already has, or nearly. */
export function findClashes(id: string, index: ProjectIndex): { question: string; id: string; title: string; match: string }[] {
  const others = [...index.entries.values()].filter((item) => item.entry.id !== id)
  return (index.entries.get(id)?.entry.questions ?? []).flatMap((question) => {
    const said = weigh(readLine(question, index), index)
    const length = lengthOf(said)
    let best = { value: 0, at: -1, entry: undefined as IndexedEntry['entry'] | undefined }
    for (const item of others) {
      const found = closestQuestion(said, length, item)
      if (found.value > best.value) best = { ...found, entry: item.entry }
    }
    if (!best.entry || best.value < SAME_QUESTION) return []
    return [{ question, id: best.entry.id, title: best.entry.title, match: best.entry.questions[best.at] }]
  })
}

/** Entries that fit the line, best first. */
export function rankEntries(line: Line, index: ProjectIndex): Scored[] {
  const said = weigh(line, index)
  const whole = said.reduce((sum, { w }) => sum + w, 0)
  if (!whole) return []
  const length = lengthOf(said)
  const strange = total(line.content.filter((w) => !index.mentions.has(w)), index)
  const known = strange ? 1 - strange / total(line.content, index) : 1

  const pool = new Set<IndexedEntry>()
  for (const { word } of said) {
    if (line.content.length && (isStop(word) || word.includes(' '))) continue
    for (const item of index.mentions.get(word) ?? []) pool.add(item)
  }

  const content = line.content.map((word) => ({ word, number: index.numbers.get(word) }))
  const scored: Scored[] = []
  for (const item of pool) {
    // One mention says more in an entry with few example questions than in one with many.
    const few = Math.min(1, item.questions.length / MANY)
    const counts = said.map(() => 0)
    const closest = closestQuestion(said, length, item, counts).value
    let entry = 0
    said.forEach(({ word, w }, at) => {
      const n = counts[at]
      entry += w * Math.max(n && n / (n + few), item.title.includes(word) ? TITLE : 0)
    })
    const { hit, points, matched: keys } = matchGroups(item.groups, line)
    const share = points >= MIN_KEYED ? hit / item.groups.length : 0
    const keyed = share === 1
    const match =
      ENTRY_SHARE * (entry / whole) + (1 - ENTRY_SHARE) * closest +
      KEY_BONUS * share + PRIORITY_BONUS * (item.entry.priority ?? 0)
    const words = content.filter(({ number }) => number !== undefined && item.all.includes(number)).map(({ word }) => word)
    const matched = [...new Set([...words, ...keys])]
    // An example question typed word for word is always the answer.
    if (closest > 0.9999) scored.push({ item, match: EXACT + match, score: 1, keyed, matched: line.stems })
    else if (blocked(item.avoid, line)) continue
    else if (!line.content.length) {
      if (closest >= SAME_WORDING) scored.push({ item, match: 1 + match, score: closest, keyed, matched: line.stems })
    } else if (words.length) {
      const z = SURE.match * match + SURE.words * Math.log(1 + words.length) + SURE.known * known +
        (keyed ? SURE.keyed : 0) + SURE.base
      scored.push({ item, match, keyed, score: 1 / (1 + Math.exp(-z)), matched })
    }
  }
  return scored.sort((a, b) => b.match - a.match || (a.item.entry.id < b.item.entry.id ? -1 : 1))
}

/** An action fits when a phrase is said, or one word from every group. */
export function scoreAction(item: IndexedAction, line: Line, index: ProjectIndex): { score: number; matched: string[] } {
  const none = { score: 0, matched: [] }
  if (blocked(item.avoid, line)) return none
  const phrase = item.phrases.find((p) => find(p, line.stems) >= 0)
  if (phrase) return { score: 1, matched: [phrase.join(' ')] }
  const { hit, points, matched } = matchGroups(item.groups, line)
  if (points < MIN_KEYED || hit < item.groups.length) return none
  return { score: GROUP_SHARE + (1 - GROUP_SHARE) * covered(line, item.all, index), matched }
}
