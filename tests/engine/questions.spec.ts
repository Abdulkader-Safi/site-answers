// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { answer, buildIndex } from '@/engine'
import { loadContent, loadSet, measure, timing } from '../../scripts/report'

const content = loadContent()
const index = buildIndex(content)
const heldOut = existsSync(new URL('../questions/abdulkadersafi.held-out.json', import.meta.url))

describe.each(heldOut ? ['development', 'held-out'] : ['development'])('%s questions', (name) => {
  const set = loadSet(name)
  const result = measure(set, index)
  it('finds at least 75% of in-scope questions', () => expect(result.found).toBeGreaterThanOrEqual(0.75))
  it('gets at most 10% of confident answers wrong', () => expect(result.wrongShare).toBeLessThanOrEqual(0.1))
  it('refuses at least 90% of off-topic questions', () => expect(result.offTopicRefused).toBeGreaterThanOrEqual(0.9))
  it.runIf(set.misspelt)('reads at least 17 of 20 misspelt questions the same', () =>
    expect(result.misspeltSame).toBeGreaterThanOrEqual(17))
  it('replies in under 50 ms with 3,000 entries', () => {
    expect(timing(content, set.inScope.map((x) => x.q)).p95).toBeLessThan(50)
  })
})

it('starts the booking action for at least 8 of 10 phrasings', () => {
  const phrasings = loadSet('development').inScope.filter((x) => x.want[0] === 'book-meeting').slice(0, 10)
  expect(phrasings).toHaveLength(10)
  const started = phrasings.filter(({ q }) => answer({ text: q, state: {}, index }).action?.id === 'book-meeting')
  expect(started.length).toBeGreaterThanOrEqual(8)
})

it('answers every hand-written example question with its own entry', () => {
  const wrong = content.entries
    .filter((e) => e.priority === 2)
    .flatMap((e) => e.questions.map((q) => ({ q, id: e.id, got: answer({ text: q, state: {}, index }).sourceId })))
    .filter(({ id, got }) => got !== `entry:${id}`)
  expect(wrong).toEqual([])
  // Over a thousand questions in one test. Speed is checked above, one reply at a time.
}, 30_000)
