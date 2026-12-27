/** Measures the engine on a question set: `pnpm report` or `pnpm report held-out`. */
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { answer, buildIndex, type Action, type Entry, type ProjectIndex, type Settings } from '../src/engine'

const ROOT = new URL('../', import.meta.url)
const read = (path: string) => JSON.parse(readFileSync(new URL(path, ROOT), 'utf8'))

type Content = { settings: Settings; actions: Action[]; entries: Entry[] }
type QuestionSet = {
  inScope: { q: string; want: string[] }[]
  offTopic: string[]
  /** More ways of asking the in-scope questions. */
  otherWordings?: { q: string; want: string[] }[]
  misspelt?: { clean: string; typed: string }[]
}

/** The hand-written entries beside what an import of the website gives: every FAQ and every page. */
export function loadContent(): Content {
  const content: Content = read('tests/questions/abdulkadersafi.entries.json')
  const imported: Entry[] = read('tests/questions/abdulkadersafi.import.json')
  return { ...content, entries: [...content.entries, ...imported] }
}

export const loadSet = (name: string): QuestionSet => read(`tests/questions/abdulkadersafi.${name}.json`)

const pick = (q: string, index: ProjectIndex) => {
  const reply = answer({ text: q, state: {}, index })
  const first = reply.outcome === 'choices' ? undefined : reply.sourceId.replace(/^\w+:/, '')
  return { reply, first, choices: reply.choices?.map((c) => c.id) ?? [] }
}

export function measure(set: QuestionSet, index: ProjectIndex) {
  const counts = { first: 0, choices: 0, wrong: 0, wrongChoices: 0, refused: 0, offRefused: 0, misspeltSame: 0 }
  const misses: string[] = []
  const inScope = [...set.inScope, ...(set.otherWordings ?? [])]
  let confident = 0
  for (const { q, want } of inScope) {
    const { reply, first, choices } = pick(q, index)
    if (first && reply.outcome !== 'unknown') confident++
    if (first && want.includes(first)) counts.first++
    else if (choices.some((c) => want.includes(c))) counts.choices++
    else {
      const kind = reply.outcome === 'unknown' ? 'refused' : reply.outcome === 'choices' ? 'wrongChoices' : 'wrong'
      counts[kind]++
      misses.push(`${kind}: "${q}" gave ${first ?? choices.join(', ')} (${reply.score.toFixed(2)}), wanted ${want[0]}`)
    }
  }
  for (const q of set.offTopic) {
    const { reply, first, choices } = pick(q, index)
    if (reply.outcome === 'unknown') counts.offRefused++
    else {
      if (first) confident++
      if (first) counts.wrong++
      misses.push(`off-topic: "${q}" gave ${first ?? choices.join(', ')} (${reply.score.toFixed(2)})`)
    }
  }
  for (const { clean, typed } of set.misspelt ?? []) {
    const [a, b] = [pick(clean, index), pick(typed, index)]
    if (a.first && a.first === b.first) counts.misspeltSame++
    else misses.push(`misspelt: "${typed}" gave ${b.first ?? b.choices.join(', ')}, clean gave ${a.first ?? a.choices.join(', ')}`)
  }
  return {
    ...counts, confident, misses,
    found: (counts.first + counts.choices) / inScope.length,
    wrongShare: confident ? counts.wrong / confident : 0,
    asked: inScope.length,
    offTopicRefused: set.offTopic.length ? counts.offRefused / set.offTopic.length : 1,
  }
}

/** Many entries: the real ones, then copies with their words shuffled between them. */
export function manyEntries(content: Content, count = 3000) {
  const pool = content.entries.flatMap((e) => e.questions).join(' ').split(' ')
  const entries = [...content.entries]
  for (let i = 0; entries.length < count; i++) {
    // Six example questions each, as imported entries have.
    const questions = Array.from({ length: 6 }, (_, n) =>
      Array.from({ length: 9 }, (_, k) => pool[((i * 6 + n) * 7919 + k * 104729) % pool.length]).join(' '))
    entries.push({ id: `extra-${i}`, title: questions[0], answer: '', questions, priority: 0 })
  }
  return entries
}

/** Milliseconds per reply with 3,000 entries. */
export function timing(content: Content, questions: string[]) {
  const index = buildIndex({ ...content, entries: manyEntries(content) })
  questions.forEach((q) => pick(q, index))
  const times = questions.map((q) => {
    const start = performance.now()
    pick(q, index)
    return performance.now() - start
  }).sort((a, b) => a - b)
  return { p95: times[Math.floor(times.length * 0.95)], max: times[times.length - 1] }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const name = process.argv[2] ?? 'development'
  if (!existsSync(new URL(`tests/questions/abdulkadersafi.${name}.json`, ROOT))) {
    console.error(`No ${name} set yet.`)
    process.exit(1)
  }
  const content = loadContent()
  const set = loadSet(name)
  const r = measure(set, buildIndex(content))
  const time = timing(content, [...set.inScope.map((x) => x.q), ...set.offTopic])
  const pct = (n: number) => `${Math.round(n * 100)}%`
  console.log(`${name} set, ${content.entries.length} entries`)
  console.log(`  in scope (${r.asked}): right first ${r.first}, right in the choices ${r.choices}, found ${pct(r.found)} (target 75%)`)
  console.log(`  not found: refused ${r.refused}, wrong choices ${r.wrongChoices}`)
  console.log(`  confident answers (${r.confident}): wrong ${r.wrong}, ${pct(r.wrongShare)} (target at most 10%)`)
  console.log(`  off-topic (${set.offTopic.length}): refused ${r.offRefused}, ${pct(r.offTopicRefused)} (target 90%)`)
  if (set.misspelt) console.log(`  misspelt (${set.misspelt.length}): same entry ${r.misspeltSame} (target 17)`)
  console.log(`  time with 3,000 entries: p95 ${time.p95.toFixed(1)} ms, slowest ${time.max.toFixed(1)} ms (target 50 ms)`)
  if (process.argv.includes('--misses') || ['development', 'suggested'].includes(name)) r.misses.forEach((m) => console.log('   ', m))
}
