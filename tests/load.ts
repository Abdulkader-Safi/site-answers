/**
 * Sends 10 messages a second for 30 seconds to the chat API at PUBLIC_URL, which must use the same
 * database. That is two projects with 3,000 entries each, because one project may get 300 messages a minute.
 * Run it on an empty, migrated database: `pnpm payload run tests/load.ts`.
 */
import { randomUUID } from 'node:crypto'
import config from '@payload-config'
import { getPayload } from 'payload'

import { loadContent, loadSet, manyEntries } from '../scripts/report'

const BOT = process.env.PUBLIC_URL
if (!new URL(process.env.DATABASE_URL ?? '').pathname.endsWith('_test')) throw new Error('The test database name must end in _test')

const payload = await getPayload({ config })
const entries = manyEntries(loadContent())
const sites: { key: string; origin: string }[] = []
for (const name of ['Site A', 'Site B']) {
  const origin = `https://${name.at(-1)!.toLowerCase()}.example.com`
  const project = await payload.create({
    collection: 'projects',
    data: { name, slug: name.toLowerCase().replace(' ', '-'), botName: name, allowedOrigins: [{ origin }] } as never,
  })
  const todo = entries.map(({ title, answer, questions, keyGroups, priority }) => ({
    project: project.id, title, questions, priority, _status: 'published',
    // Says whose answer it is.
    answer: `${name}: ${answer || title}`,
    keyGroups: keyGroups?.map((words) => ({ id: randomUUID(), words })),
  }))
  // Straight to the database. The hooks of 3,000 saves would take minutes.
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let data = todo.pop(); data; data = todo.pop()) await payload.db.create({ collection: 'entries', data })
  }))
  sites.push({ key: project.publicKey!, origin })
}
console.log(`stored ${entries.length} entries in each of 2 projects`)

const { inScope, offTopic } = loadSet('development')
const questions = [...inScope.map(({ q }) => q), ...offTopic]
let tokens: string[] = []
const counts: Record<string, number> = {}

async function send(n: number) {
  const side = n % 2
  // Three messages in each conversation, and every conversation from another address.
  const talk = Math.floor(n / 6)
  tokens[talk * 2 + side] ??= randomUUID()
  const start = performance.now()
  const response = await fetch(`${BOT}/v1/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: sites[side].origin, 'X-Forwarded-For': `10.${side}.${talk >> 8}.${talk & 255}` },
    body: JSON.stringify({ key: sites[side].key, conversationToken: tokens[talk * 2 + side], clientMessageId: randomUUID(), text: questions[(n * 7) % questions.length] }),
  })
  const text = await response.text()
  const time = performance.now() - start
  const outcome = response.ok ? JSON.parse(text).messages[0].outcome : `error ${response.status}`
  counts[outcome] = (counts[outcome] ?? 0) + 1
  if (text.includes(side ? 'Site A: ' : 'Site B: ')) counts['WRONG PROJECT'] = (counts['WRONG PROJECT'] ?? 0) + 1
  return time
}

const first = [await send(0), await send(1)]
tokens = []
const started = performance.now()
const times = await Promise.all(Array.from({ length: 298 }, async (_, n) => {
  await new Promise((done) => setTimeout(done, n * 100))
  return send(n)
}))
const seconds = (performance.now() - started) / 1000
times.sort((a, b) => a - b)
const at = (share: number) => `${times[Math.ceil(times.length * share) - 1].toFixed(0)} ms`
console.log(`first reply of each project, which loads its entries: ${first.map((time) => `${time.toFixed(0)} ms`).join(', ')}`)
console.log(`${times.length} messages in ${seconds.toFixed(0)} s: half under ${at(0.5)}, 95% under ${at(0.95)}, slowest ${at(1)} (target: 95% under 300 ms)`)
console.log(counts)
const failed = times[Math.ceil(times.length * 0.95) - 1] >= 300 || Object.keys(counts).some((name) => /error|WRONG/.test(name))
process.exit(failed ? 1 : 0)
