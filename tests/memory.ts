/**
 * How much memory the index of a project with 5,000 entries takes, and how fast it answers.
 * `node --expose-gc --import tsx tests/memory.ts`. With a file name it also writes every answer there, to compare
 * two versions of the engine: they have to be the same when only the way of storing changed.
 */
import { writeFileSync } from 'node:fs'

import { answer, buildIndex } from '../src/engine'
import { loadContent, loadSet, manyEntries } from '../scripts/report'

const content = loadContent()
const lines = ['development', 'suggested'].flatMap((name) => {
  const { inScope, otherWordings = [], offTopic, misspelt = [] } = loadSet(name)
  return [...[...inScope, ...otherWordings].map(({ q }) => q), ...offTopic, ...misspelt.map((item) => JSON.stringify(item))]
})
const used = () => {
  gc!()
  return process.memoryUsage().heapUsed / 1e6
}

const entries = JSON.stringify(manyEntries(content, 5000))
const before = used()
const indexes = Array.from({ length: 3 }, () => buildIndex({ ...content, entries: JSON.parse(entries) }))
console.log(`${((used() - before) / 3).toFixed(0)} MB for each project of 5,000 entries`)

const answers: unknown[] = []
for (const index of [buildIndex(content), indexes[2]]) {
  const times: number[] = []
  for (const text of [...lines, ...lines]) {
    const start = performance.now()
    answers.push(answer({ text, state: {}, index }))
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  console.log(`${index.entries.size} entries: 95% of answers within ${times[Math.floor(times.length * 0.95)].toFixed(1)} ms, slowest ${times.at(-1)!.toFixed(1)} ms`)
}
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(answers, null, 1))
