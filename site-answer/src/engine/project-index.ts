import type { Action, Entry, Settings } from './types'
import { isStop, oneEdit, stem, words } from './understand'

/** A key word or phrase, as stems in order. */
export type Key = string[]

type Keyed = { groups: Key[][]; avoid: Key[]; phrases: Key[] }

export type IndexedEntry = Keyed & {
  entry: Entry
  /** Content stems of each example question. */
  questions: Set<string>[]
  /** Every stem of each example question, small words included. */
  wording: Set<string>[]
  title: Set<string>
  /** Every content stem the entry mentions outside its answer. */
  all: Set<string>
}

export type IndexedAction = Keyed & { action: Action; all: Set<string> }

export type ProjectIndex = {
  entries: Map<string, IndexedEntry>
  actions: Map<string, IndexedAction>
  settings: Settings
  /** Content stem to the entries that mention it. */
  mentions: Map<string, IndexedEntry[]>
  /** Entries with keyword groups, by each first-group stem. */
  keyed: IndexedEntry[]
  /** Known words by first letter, for reading slips. */
  vocabulary: Map<string, Set<string>>
  known: Set<string>
  synonyms: { from: Key; to: string }[]
}

export type Line = {
  /** Every word as a stem, in order. */
  stems: string[]
  /** Content stems, each once. */
  content: string[]
}

function applySynonyms(stems: string[], synonyms: ProjectIndex['synonyms']): string[] {
  if (!synonyms.length) return stems
  const out: string[] = []
  for (let i = 0; i < stems.length; ) {
    const hit = synonyms.find((s) => s.from.every((w, k) => stems[i + k] === w))
    out.push(hit ? hit.to : stems[i])
    i += hit ? hit.from.length : 1
  }
  return out
}

function read(raw: string[], synonyms: ProjectIndex['synonyms']): Line {
  const stops = new Set(raw.filter(isStop).map(stem))
  const stems = applySynonyms(raw.map(stem), synonyms)
  return { stems, content: [...new Set(stems.filter((s) => !stops.has(s) && !isStop(s)))] }
}

/** Reads a visitor's line, correcting a word only when one known word is a single letter away. */
export function readLine(text: string, index: ProjectIndex): Line {
  const raw = words(text).map((word) => {
    if (word.length < 4 || isStop(word) || index.known.has(word) || index.known.has(stem(word))) return word
    const close = [...(index.vocabulary.get(word[0]) ?? [])].filter((known) => oneEdit(word, known))
    return new Set(close.map(stem)).size === 1 ? close[0] : word
  })
  return read(raw, index.synonyms)
}

export function buildIndex(input: { entries: Entry[]; actions?: Action[]; settings: Settings }): ProjectIndex {
  const synonyms = (input.settings.synonyms ?? [])
    .flatMap(({ word, alternatives }) =>
      alternatives.map((alt) => ({ from: words(alt).map(stem), to: stem(words(word)[0] ?? word) })),
    )
    .filter((s) => s.from.length > 0)
    .sort((a, b) => b.from.length - a.from.length)

  const known = new Set<string>()
  const vocabulary = new Map<string, Set<string>>()
  const learn = (text: string) => {
    const raw = words(text)
    for (const word of raw) {
      known.add(word).add(stem(word))
      if (word.length < 4) continue
      const bucket = vocabulary.get(word[0])
      if (bucket) bucket.add(word)
      else vocabulary.set(word[0], new Set([word]))
    }
    return read(raw, synonyms)
  }
  const keys = (list: string[] = []): Key[] => list.map((k) => learn(k).stems).filter((k) => k.length > 0)
  const keyWords = (groups: Key[][]) => groups.flat(2).filter((w) => !isStop(w))
  for (const s of input.settings.synonyms ?? []) [s.word, ...s.alternatives].forEach(learn)

  const entries = new Map<string, IndexedEntry>()
  const mentions = new Map<string, IndexedEntry[]>()
  for (const entry of input.entries) {
    const groups = (entry.keyGroups ?? []).map(keys)
    const lines = entry.questions.map(learn)
    const questions = lines.map((l) => new Set(l.content))
    const wording = lines.map((l) => new Set(l.stems))
    const title = new Set(learn(entry.title).content)
    const all = new Set([...title, ...questions.flatMap((q) => [...q]), ...keyWords(groups)])
    const item = { entry, groups, avoid: keys(entry.avoid), phrases: [], questions, wording, title, all }
    entries.set(entry.id, item)
    for (const word of all) {
      const list = mentions.get(word)
      if (list) list.push(item)
      else mentions.set(word, [item])
    }
  }

  const actions = new Map<string, IndexedAction>()
  for (const action of input.actions ?? []) {
    if (action.enabled === false) continue
    const groups = (action.keyGroups ?? []).map(keys)
    const phrases = keys(action.phrases)
    actions.set(action.id, {
      action, groups, phrases, avoid: keys(action.avoid), all: new Set(keyWords([...groups, phrases])),
    })
  }

  return {
    entries, actions, settings: input.settings, mentions, vocabulary, known, synonyms,
    keyed: [...entries.values()].filter((e) => e.groups.length > 0),
  }
}
