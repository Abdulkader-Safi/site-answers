import type { IndexedAction, IndexedEntry, Key, Line, ProjectIndex } from './project-index'

/** PyBot's weights: two signals are needed, so one passing word never answers a line. */
const PHRASE = 3
const WORD = 2
const MIN_KEYED = 4

/** Share of a keyed score that comes from the groups. The rest is how much of the line was covered. */
const GROUP_SHARE = 0.55
const PRIORITY_BONUS = 0.03
/** Added in full when the line is an example question word for word. It separates entries that otherwise tie. */
const WORDING_BONUS = 0.15
/** A line of small words only ("what do you do") has to be this close to an example question. */
const SAME_WORDING = 0.75

/** A single shared word counts in full from this share of the highest possible weight. */
const COMMON = 0.8

export type Scored = { item: IndexedEntry; score: number; matched: string[] }

/** How much a word says. Rare words count more, and a word the project never used counts most. */
export function weight(word: string, index: ProjectIndex): number {
  const n = index.entries.size
  return Math.log(1 + n / (index.mentions.get(word)?.length || 1))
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

function keyedScore(item: IndexedEntry, line: Line, index: ProjectIndex): { score: number; matched: string[] } {
  const { hit, points, matched } = matchGroups(item.groups, line)
  if (points < MIN_KEYED) return { score: 0, matched: [] }
  const score = GROUP_SHARE * (hit / item.groups.length) + (1 - GROUP_SHARE) * covered(line, item.all, index)
  return { score, matched }
}

/** Words shared with the example questions and title, by how much of the line they cover. */
function wordScore(item: IndexedEntry, line: Line, index: ProjectIndex): { score: number; matched: string[] } {
  const whole = total(line.content, index)
  let best = { score: 0, matched: [] as string[] }
  for (const question of item.questions.length ? item.questions : [new Set<string>()]) {
    const hits = line.content.filter((w) => question.has(w))
    const titleHits = line.content.filter((w) => !question.has(w) && item.title.has(w))
    const count = hits.length + titleHits.length
    if (!count || count < Math.min(2, line.content.length)) continue
    const share = question.size ? total(hits, index) / total(question, index) : 0
    // One shared word is thin evidence, so more of the entry's own question has to be in it.
    // A common word on its own ("time") says less again.
    const alone = Math.min(1, weight([...hits, ...titleHits][0], index) / (COMMON * Math.log(1 + index.entries.size)))
    const fit = count > 1 ? 0.75 + 0.25 * share : (0.4 + 0.6 * share) * alone
    const score = ((total(hits, index) + 0.5 * total(titleHits, index)) / whole) * fit
    if (score > best.score) best = { score, matched: [...hits, ...titleHits] }
  }
  return best
}

/** How alike the line and the closest example question are, small words included. 0 to 1. */
function likeness(item: IndexedEntry, line: Line): number {
  const said = new Set(line.stems)
  let best = 0
  for (const question of item.wording) {
    let shared = 0
    for (const w of said) if (question.has(w)) shared++
    best = Math.max(best, shared / (said.size + question.size - shared || 1))
  }
  return best
}

/** Entries that fit the line, best first. */
export function rankEntries(line: Line, index: ProjectIndex): Scored[] {
  const pool = new Set(index.keyed)
  for (const word of line.content) for (const item of index.mentions.get(word) ?? []) pool.add(item)
  const scored: Scored[] = []
  for (const item of pool) {
    if (blocked(item.avoid, line)) continue
    const byKey = keyedScore(item, line, index)
    const byWord = line.content.length ? wordScore(item, line, index) : { score: 0, matched: [] }
    let best = byKey.score >= byWord.score ? byKey : byWord
    const alike = line.stems.length && (best.score > 0 || !line.content.length) ? likeness(item, line) : 0
    // An example question typed word for word is always a full match.
    if (alike === 1 || (!line.content.length && alike >= SAME_WORDING)) best = { score: Math.max(best.score, alike), matched: line.stems }
    if (best.score <= 0) continue
    const score = best.score * (1 + WORDING_BONUS * alike) + PRIORITY_BONUS * (item.entry.priority ?? 0)
    scored.push({ item, ...best, score })
  }
  return scored.sort((a, b) => b.score - a.score || (a.item.entry.id < b.item.entry.id ? -1 : 1))
}

/** An action fits when a phrase is said, or one word from every group. */
export function scoreAction(item: IndexedAction, line: Line, index: ProjectIndex): number {
  if (blocked(item.avoid, line)) return 0
  if (item.phrases.some((p) => find(p, line.stems) >= 0)) return 1
  const { hit, points } = matchGroups(item.groups, line)
  if (points < MIN_KEYED || hit < item.groups.length) return 0
  return GROUP_SHARE + (1 - GROUP_SHARE) * covered(line, item.all, index)
}
