import type { Client } from '@modelcontextprotocol/client'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import { compare } from '@/jobs/importSource'
import { ask } from '@/lib/ask'
import { forProject } from '@/lib/forProject'
import { hashOf, type Item } from '@/lib/readPage'
import { recordMissed } from '@/lib/missed'
import { inTransaction } from '@/lib/transaction'
import { tools } from '@/mcp/tools'
import { PASSWORD, payload } from './api'
import { closeAll, connect, tokensFor, run } from './mcpClient'

const SECRET = 'zanzibar'
let a: number
let b: number
let writer: Client
let publisher: Client
let bread: number
const inA = () => forProject(payload, a)
const inB = () => forProject(payload, b)
const visitor = async (text: string, project = a) => (await ask(payload, project, { text, state: {} })).text
const miss = (project: number, text: string) => inTransaction(payload, 'miss', (req) => recordMissed(req, project, 'unknown', text))
const missed = (project = a) => forProject(payload, project).find('missed-questions')

beforeAll(async () => {
  for (const collection of ['missed-questions', 'submissions', 'messages', 'conversations', 'entries', 'sources', 'users', 'oauth-clients', 'projects'] as const) await payload.delete({ collection, where: {}, trash: true })
  const project = async (name: string) => (await payload.create({ collection: 'projects', data: { name, slug: name.toLowerCase() } as never })).id
  a = await project('Bakery')
  b = await project('Garage')
  const user = async (name: string, role: 'admin' | 'editor') =>
    (await payload.create({ collection: 'users', data: { name, email: `${name}@example.com`, password: PASSWORD, role, projects: role === 'editor' ? [{ project: a }] : [] } })).id
  // The first account of an install is always an admin, so the editor comes second.
  await user('admin', 'admin')
  const editor = await user('editor', 'editor')
  writer = await connect((await tokensFor(editor)).access_token)
  publisher = await connect((await tokensFor(editor, true)).access_token)
})
beforeEach(async () => {
  for (const collection of ['missed-questions', 'entries', 'sources'] as const) await payload.delete({ collection, where: {}, trash: true })
  bread = (await inA().create('entries', { title: 'What bread do you bake?', answer: 'Rye bread.', questions: ['what bread do you bake'], _status: 'published' })).id
})
afterAll(async () => {
  await closeAll()
  await payload.destroy()
})

it('writes drafts that visitors do not see, until a connection with the right publishes them', async () => {
  const made = await run(writer, 'create_entries', {
    project: 'bakery',
    entries: [{ title: 'Do you make wedding cakes?', answer: 'Yes, order two weeks before.', questions: ['do you make wedding cakes', 'what bread do you bake'], key_groups: [['cake', 'cakes']], link_url: 'https://example.com/cakes' }],
  })
  const [{ id }] = made.created
  expect(made.clashes).toMatchObject([{ entry: id, question: 'what bread do you bake', also_in: bread }])
  expect(await inA().get('entries', id)).toMatchObject({ origin: 'claude', _status: 'draft', linkUrl: 'https://example.com/cakes' })
  expect(await visitor('can you make wedding cakes')).not.toContain('two weeks')
  expect(await run(writer, 'test_question', { project: 'bakery', question: 'can you make wedding cakes' })).toMatchObject({ outcome: 'answered', reply: 'Yes, order two weeks before.' })
  expect((await run(writer, 'test_question', { project: 'bakery', question: 'can you make wedding cakes', include_drafts: false })).outcome).not.toBe('answered')

  expect((await run(writer, 'publish_entries', { project: 'bakery', ids: [id] })).error).toContain('may not publish')
  expect((await inA().get('entries', id))?._status).toBe('draft')
  // All or none.
  expect((await run(publisher, 'publish_entries', { project: 'bakery', ids: [id, 999999] })).error).toContain('999999 not found')
  expect((await inA().get('entries', id))?._status).toBe('draft')
  expect(await run(publisher, 'publish_entries', { project: 'bakery', ids: [id] })).toEqual({ published: [id] })
  expect(await visitor('can you make wedding cakes')).toContain('two weeks')
})

it('keeps the old answer for visitors while a published entry has changes', async () => {
  const changed = await run(publisher, 'update_entry', { project: 'bakery', id: bread, answer: 'Rye and spelt.', add_questions: ['which loaves are there', 'What bread do u bake?'] })
  expect(changed).toEqual({ id: bread, state: 'published, with changes that are not', clashes: [] })
  expect(await visitor('what bread do you bake')).toBe('Rye bread.')
  expect(await run(writer, 'get_entry', { project: 'bakery', id: bread })).toMatchObject({
    answer: 'Rye and spelt.', published_answer: 'Rye bread.', questions: ['what bread do you bake', 'which loaves are there'], title: 'What bread do you bake?',
  })
  // A second change builds on the first, also at the same moment.
  await Promise.all(['one two', 'three four', 'five six'].map((question) => run(writer, 'update_entry', { project: 'bakery', id: bread, add_questions: [question] })))
  expect((await run(writer, 'get_entry', { project: 'bakery', id: bread })).questions).toHaveLength(5)
  expect((await run(writer, 'search_entries', { project: 'bakery', status: 'draft' })).entries).toMatchObject([{ id: bread, state: 'published, with changes that are not' }])
  await run(publisher, 'publish_entries', { project: 'bakery', ids: [bread] })
  expect(await visitor('what bread do you bake')).toBe('Rye and spelt.')
  expect((await run(writer, 'search_entries', { project: 'bakery', query: 'SPELT bread' })).entries).toMatchObject([{ id: bread, state: 'published', example_questions: 5 }])
  expect(await run(writer, 'search_entries', { project: 'bakery', query: 'spelt zebra' })).toEqual({ total: 0, entries: [] })
  expect((await run(writer, 'update_entry', { project: 'bakery', id: bread })).error).toContain('Say what should change')
})

it('archives its drafts, and a published entry only with the right', async () => {
  const draft = (await inA().create('entries', { title: 'T', answer: 'x' })).id
  expect(await run(writer, 'archive_entry', { project: 'bakery', id: draft })).toEqual({ id: draft, state: 'archived' })
  // Changes that wait do not make it a draft.
  await run(writer, 'update_entry', { project: 'bakery', id: bread, answer: 'New.' })
  expect((await run(writer, 'archive_entry', { project: 'bakery', id: bread })).error).toContain('may not publish')
  expect(await visitor('what bread do you bake')).toBe('Rye bread.')
  await run(publisher, 'archive_entry', { project: 'bakery', id: bread })
  expect(await visitor('what bread do you bake')).not.toBe('Rye bread.')
  expect((await run(writer, 'get_entry', { project: 'bakery', id: bread })).error).toContain('not found')
})

it('keeps the import away from what Claude changed, and lets it go on after new example questions', async () => {
  const item = (answer: string): Item => ({ key: 'k', title: 'Page', answer, topic: 'x', linkUrl: 'https://example.com/p', linkLabel: 'Page', questions: [] }) as never
  const old = item('Old.')
  const source = (await payload.db.create({ collection: 'sources', data: { project: a, sitemapUrl: 'https://example.com/sitemap.xml' } })).id as number
  const make = async () =>
    (await inA().create('entries', { title: old.title, answer: old.answer, topic: old.topic, linkUrl: old.linkUrl, linkLabel: old.linkLabel, origin: 'import', source, sourceKey: 'k', sourceHash: hashOf(old), _status: 'published' })).id
  const planned = async () => compare(new Map([['k', item('New.')]]), await inA().find('entries', { where: { sourceKey: { exists: true } }, draft: true, trash: true }), source, []).change.length

  const id = await make()
  expect(await planned()).toBe(1)
  await run(publisher, 'update_entry', { project: 'bakery', id, add_questions: ['another way to ask'] })
  // It would throw the draft away.
  expect(await planned()).toBe(0)
  await run(publisher, 'publish_entries', { project: 'bakery', ids: [id] })
  expect(await planned()).toBe(1)
  await run(publisher, 'update_entry', { project: 'bakery', id, answer: 'Better.' })
  await run(publisher, 'publish_entries', { project: 'bakery', ids: [id] })
  expect(await inA().get('entries', id)).toMatchObject({ edited: true, answer: 'Better.' })
  expect(await planned()).toBe(0)
  await payload.delete({ collection: 'entries', where: { id: { equals: id } } })
  const other = await make()
  await run(publisher, 'archive_entry', { project: 'bakery', id: other })
  expect(await planned()).toBe(0)
})

it('turns a missed question into a draft that answers it', async () => {
  await miss(a, 'do you deliver to my house, mail me at ann@example.com')
  await miss(a, 'do you sell zebras')
  await miss(a, 'do you sell zebras')
  const { total, questions } = await run(writer, 'list_missed_questions', { project: 'bakery', days: 7 })
  expect(total).toBe(2)
  expect(questions).toMatchObject([{ text: 'do you sell zebras', times_asked: 2 }, { text: 'do you deliver to my house, mail me at [email]' }])

  const { created: [{ id }] } = await run(writer, 'create_entries', { project: 'bakery', entries: [{ title: 'Do you deliver?', answer: 'Yes, in town.', questions: ['do you deliver'], key_groups: [['deliver', 'delivery']] }] })
  expect(await run(writer, 'resolve_missed_question', { project: 'bakery', id: questions[1].id, entry_id: id })).toEqual({ id: questions[1].id, status: 'resolved', entry: { id, state: 'draft' } })
  expect((await run(writer, 'test_question', { project: 'bakery', question: 'do you deliver to my house' })).reply).toBe('Yes, in town.')
  expect((await run(writer, 'resolve_missed_question', { project: 'bakery', id: questions[0].id, dismiss: true })).status).toBe('dismissed')
  expect((await run(writer, 'list_missed_questions', { project: 'bakery' })).total).toBe(0)
  for (const args of [{}, { entry_id: id, dismiss: true }]) expect((await run(writer, 'resolve_missed_question', { project: 'bakery', id: questions[0].id, ...args })).error).toContain('Give either')
})

it('links a missed question to a published entry without changing what visitors get', async () => {
  await miss(a, 'any sourdough loaves')
  const [row] = await missed()
  expect(await run(publisher, 'resolve_missed_question', { project: 'bakery', id: row.id, entry_id: bread })).toMatchObject({ entry: { state: 'published, with changes that are not' } })
  expect((await inA().get('entries', bread))?.questions).toEqual(['what bread do you bake'])
  expect((await run(writer, 'get_entry', { project: 'bakery', id: bread })).questions).toContain('any sourdough loaves')
  expect((await missed())[0]).toMatchObject({ status: 'resolved', resolvedEntry: bread })
})

it('starts an import, and never agrees to archive a lot', async () => {
  expect((await run(writer, 'run_import', { project: 'bakery' })).error).toContain('no source')
  const add = async () => (await payload.db.create({ collection: 'sources', data: { project: a, sitemapUrl: 'https://example.com/sitemap.xml' } })).id as number
  const source = await add()
  const queue = vi.spyOn(payload.jobs, 'queue').mockResolvedValue({ id: 1 } as never)
  const start = vi.spyOn(payload.jobs, 'runByID').mockResolvedValue({} as never)
  expect(await run(writer, 'run_import', { project: 'bakery' })).toEqual({ source, running: true })
  expect(queue).toHaveBeenCalledWith({ task: 'import', input: { project: a, source, approved: 0 } })
  await add()
  expect((await run(writer, 'run_import', { project: 'bakery' })).error).toContain('more than one')
  const lastResult = { status: 'ask', added: 0, changed: 0, archived: 40, failed: Array(30).fill({ url: 'x', reason: 'y' }), examples: [] }
  await payload.db.updateOne({ collection: 'sources', id: source, data: { lastRunAt: new Date().toISOString(), lastResult } })
  const { sources } = await run(writer, 'get_import_status', { project: 'bakery' })
  expect(sources[0]).toMatchObject({ source, running: false, result: { failed_pages: 30 }, note: expect.stringContaining('a person has to agree') })
  expect(sources[0].result.failed).toHaveLength(20)
  queue.mockRestore()
  start.mockRestore()
})

it('refuses what is not right, and says nothing about the inside', async () => {
  const create = (entry: object) => run(writer, 'create_entries', { project: 'bakery', entries: [{ title: 'T', answer: 'x' }, { title: 'T', answer: 'x', ...entry }] })
  for (const bad of [{ title: ' ' }, { answer: '' }, { answer: 'x'.repeat(1201) }, { link_url: 'javascript:alert(1)' }]) expect((await create(bad)).error, JSON.stringify(bad)).toBeTruthy()
  expect((await run(writer, 'create_entries', { project: 'bakery', entries: Array(21).fill({ title: 'T', answer: 'x' }) })).error).toBeTruthy()
  expect(await inA().count('entries')).toBe(1)
  const failing = vi.spyOn(payload, 'count').mockRejectedValue(new Error('password=hunter2'))
  const { error } = await run(writer, 'list_projects')
  failing.mockRestore()
  expect(error).toMatch(/^Something went wrong/)
})

it('reaches nothing of another project with any tool', async () => {
  const theirs = (await inB().create('entries', { title: `What ${SECRET} do you bake?`, answer: SECRET, questions: [`what ${SECRET} do you bake`], _status: 'published' })).id
  await miss(b, `${SECRET} question`)
  const theirQuestion = (await missed(b))[0].id
  await miss(a, 'ours')
  const ourQuestion = (await missed())[0].id
  const theirSource = (await payload.db.create({ collection: 'sources', data: { project: b, sitemapUrl: `https://${SECRET}.example.com/sitemap.xml` } })).id as number
  const before = JSON.stringify([await inB().find('entries', { draft: true, trash: true }), await inB().find('missed-questions')])

  // A new tool has to be added here.
  const args: Record<string, object> = {
    list_projects: {}, search_entries: { query: SECRET }, get_entry: { id: theirs }, create_entries: { entries: [{ title: 'Planted', answer: 'x' }] },
    update_entry: { id: theirs, answer: 'x' }, archive_entry: { id: theirs }, publish_entries: { ids: [theirs] }, list_missed_questions: {},
    resolve_missed_question: { id: theirQuestion, dismiss: true }, test_question: { question: `what ${SECRET} do you bake` }, run_import: { source: theirSource }, get_import_status: {},
  }
  expect(Object.keys(args)).toEqual(tools.map(({ name }) => name))
  expect((await publisher.listTools()).tools.map(({ name }) => name)).toEqual(Object.keys(args))
  for (const [name, given] of Object.entries(args)) {
    if (name !== 'list_projects') {
      const other = await run(publisher, name, { project: 'garage', ...given })
      expect(other.error, name).toContain('Project not found')
      expect(other, name).toEqual(await run(publisher, name, { project: 'no-such-project', ...given }))
    }
    // Their IDs under our own project.
    const answer = JSON.stringify(await run(publisher, name, { project: 'bakery', ...given }))
    expect(answer.replaceAll(`what ${SECRET} do you bake`, ''), name).not.toMatch(new RegExp(`${SECRET}|garage`, 'i'))
  }
  expect((await run(publisher, 'resolve_missed_question', { project: 'bakery', id: ourQuestion, entry_id: theirs })).error).toContain('not found')
  expect((await inA().get('missed-questions', ourQuestion))?.status).toBe('open')
  expect(JSON.stringify([await inB().find('entries', { draft: true, trash: true }), await inB().find('missed-questions')])).toBe(before)
})

it('gives nothing of requests or conversations', async () => {
  const conversation = (await inA().create('conversations', { visitorToken: 't', lastMessageAt: new Date().toISOString(), visitorName: SECRET } as never)).id
  await inA().create('messages', { conversation, clientMessageId: 'x', role: 'visitor', text: SECRET })
  await inA().create('submissions', { actionName: SECRET, fieldLabels: [], data: { email: SECRET } })
  const args: Record<string, object> = { get_entry: { id: bread }, test_question: { question: 'who wrote to you' } }
  for (const { name, reads } of tools) if (reads) expect(JSON.stringify(await run(publisher, name, { project: 'bakery', ...args[name] })), name).not.toContain(SECRET)
})
