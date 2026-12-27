import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { answer, buildIndex } from '@/engine'
import { forProject } from '@/lib/forProject'
import { loadProject, projectIndex } from '@/lib/projectIndex'
import { loadContent, loadSet, measure } from '../../scripts/report'
import { payload } from './api'

let a: number
let b: number

const project = async (name: string, data: object = {}) =>
  (await payload.create({ collection: 'projects', data: { name, slug: name.toLowerCase(), ...data } as never })).id
const ask = async (id: number, text: string) => answer({ text, state: {}, index: await projectIndex(payload, id) })

beforeAll(async () => {
  await payload.delete({ collection: 'entries', where: {}, trash: true })
  await payload.delete({ collection: 'projects', where: {} })
  a = await project('A', { allowedOrigins: [{ origin: 'https://a.example.com' }] })
  b = await project('B')
})
afterAll(() => payload.destroy())

it('answers with a change straight away, and never with a draft or an archived entry', async () => {
  const inA = forProject(payload, a)
  const { id } = await inA.create('entries', { title: 'Delivery', answer: 'one', questions: ['do you deliver bread'] })
  expect((await ask(a, 'do you deliver bread')).outcome).toBe('unknown')
  await inA.update('entries', id, { _status: 'published' })
  expect(await ask(a, 'do you deliver bread')).toMatchObject({ text: 'one', sourceId: `entry:${id}` })
  await inA.update('entries', id, { answer: 'two' })
  expect((await ask(a, 'do you deliver bread')).text).toBe('two')
  await payload.update({ collection: 'entries', id, data: { answer: 'a draft', _status: 'draft' }, draft: true })
  expect((await ask(a, 'do you deliver bread')).text).toBe('two')
  expect((await loadProject(payload, a, { drafts: true })).entries[0].answer).toBe('a draft')
  await payload.update({ collection: 'entries', id, data: { deletedAt: new Date().toISOString() } })
  expect((await ask(a, 'do you deliver bread')).outcome).toBe('unknown')
  expect((await loadProject(payload, a, { drafts: true })).entries).toEqual([])
})

it('follows a change in settings, and leaves the rest of the project alone', async () => {
  const before = await payload.findByID({ collection: 'projects', id: a })
  await payload.update({ collection: 'projects', id: a, data: { smallTalk: { ...before.smallTalk, thanks: 'Any time.' } } })
  expect((await ask(a, 'thanks')).text).toBe('Any time.')
  const after = await payload.findByID({ collection: 'projects', id: a })
  expect(after.contentVersion).not.toBe(before.contentVersion)
  expect(after).toMatchObject({ allowedOrigins: before.allowedOrigins, publicKey: before.publicKey, theme: before.theme })
})

it('misses nothing when several entries are published at once', async () => {
  const inA = forProject(payload, a)
  const topics = ['bicycle repair', 'garden design', 'piano lessons', 'window cleaning', 'dog walking']
  await Promise.all([
    ...topics.map((t) => inA.create('entries', { title: t, answer: t, questions: [`do you offer ${t}`], _status: 'published' })),
    ...topics.map((t) => ask(a, `do you offer ${t}`)),
  ])
  for (const topic of topics) expect((await ask(a, `do you offer ${topic}`)).text).toBe(topic)
  expect((await ask(b, 'do you offer piano lessons')).outcome).toBe('unknown')
})

it('gives the same report through the database as from the files', { timeout: 60_000 }, async () => {
  const content = loadContent()
  const ids = new Map<string, string>()
  // One at a time, because the order settles ties.
  for (const { id, link, keyGroups, ...entry } of content.entries) {
    const row = await payload.db.create({
      collection: 'entries',
      data: {
        ...entry, project: b, _status: 'published', origin: 'import', suggestions: [], action: undefined, avoid: entry.avoid ?? [],
        keyGroups: keyGroups?.map((words) => ({ id: randomUUID(), words })), linkUrl: link?.url, linkLabel: link?.label, priority: entry.priority ?? 0,
      },
    })
    ids.set(id, String(row.id))
  }
  const loaded = await loadProject(payload, b)
  expect(loaded.entries).toHaveLength(content.entries.length)
  const { botName, synonyms } = content.settings
  // Actions are not in the database until M5.
  const stored = buildIndex({ entries: loaded.entries, actions: content.actions, settings: { ...loaded.settings, botName, synonyms } })
  const files = buildIndex(content)
  for (const name of ['development', 'suggested', 'held-out']) {
    const set = loadSet(name)
    const rename = <T extends { want: string[] }>(list: T[] = []) => list.map((x) => ({ ...x, want: x.want.map((w) => ids.get(w) ?? w) }))
    const counts = ({ misses, ...rest }: ReturnType<typeof measure>) => ({ ...rest, misses: misses.length })
    expect(counts(measure({ ...set, inScope: rename(set.inScope), otherWordings: rename(set.otherWordings) }, stored)), name).toEqual(
      counts(measure(set, files)),
    )
  }
})
