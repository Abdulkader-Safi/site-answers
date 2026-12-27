import type { Client } from '@modelcontextprotocol/client'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import { compare } from '@/jobs/importSource'
import { ask } from '@/lib/ask'
import { forProject } from '@/lib/forProject'
import { hashOf, type Item } from '@/lib/readPage'
import { recordMissed } from '@/lib/missed'
import { inTransaction } from '@/lib/transaction'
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

const entry = (data: object) => ({ project: a, priority: 2, origin: 'claude', ...data })
const cakes = { title: 'Do you make wedding cakes?', answer: 'Yes, order two weeks before.', questions: ['do you make wedding cakes'], keyGroups: [{ words: ['cake', 'cakes'] }], linkUrl: 'https://example.com/cakes' }
const latest = async (id: number) => (await inA().find('entries', { where: { id: { equals: id } }, draft: true }))[0]

it('writes drafts that visitors do not see, until a connection with the right publishes them', async () => {
  // Whatever it asks for, and whatever it may do.
  for (const asked of [{}, { draft: false, _status: 'published' }]) {
    const { id } = await run(publisher, 'createEntries', entry({ ...cakes, ...asked, origin: 'manual', sourceKey: 'mine' }))
    expect(await inA().get('entries', id)).toMatchObject({ ...cakes, keyGroups: [{ words: ['cake', 'cakes'] }], origin: 'claude', sourceKey: null, _status: 'draft' })
    await payload.delete({ collection: 'entries', where: { id: { equals: id } } })
  }
  const { id } = await run(writer, 'createEntries', entry(cakes))
  expect(await visitor('can you make wedding cakes')).not.toContain('two weeks')
  expect(await run(writer, 'testQuestion', { project: a, question: 'can you make wedding cakes' })).toMatchObject({ outcome: 'answered', reply: 'Yes, order two weeks before.' })
  expect((await run(writer, 'testQuestion', { project: a, question: 'can you make wedding cakes', drafts: false })).outcome).not.toBe('answered')

  for (const draft of [undefined, false, true]) expect((await run(writer, 'updateEntries', { id, _status: 'published', draft })).error).toContain('may not publish')
  expect((await inA().get('entries', id))?._status).toBe('draft')
  expect((await run(publisher, 'updateEntries', { id, _status: 'published' }))._status).toBe('published')
  expect(await visitor('can you make wedding cakes')).toContain('two weeks')
})

it('keeps the old answer for visitors while a published entry has changes', async () => {
  for (const [client, draft] of [[writer, false], [publisher, undefined]] as const) {
    await run(client, 'updateEntries', { id: bread, answer: 'Rye and spelt.', draft })
    expect(await visitor('what bread do you bake')).toBe('Rye bread.')
  }
  // A second change builds on the first, also at the same moment.
  await Promise.all([
    run(writer, 'updateEntries', { id: bread, topic: 'bread' }),
    run(writer, 'updateEntries', { id: bread, questions: ['what bread do you bake', 'which loaves are there'] }),
    run(writer, 'updateEntries', { id: bread, linkUrl: 'https://example.com/bread' }),
  ])
  const all = { title: 'What bread do you bake?', answer: 'Rye and spelt.', topic: 'bread', linkUrl: 'https://example.com/bread', questions: ['what bread do you bake', 'which loaves are there'] }
  expect((await run(writer, 'findEntries', { id: bread, draft: true })).docs).toMatchObject([{ ...all, _status: 'draft' }])
  expect((await run(writer, 'findEntries', { id: bread })).docs).toMatchObject([{ answer: 'Rye bread.', _status: 'published' }])
  await run(publisher, 'updateEntries', { id: bread, _status: 'published' })
  expect(await inA().get('entries', bread)).toMatchObject({ ...all, _status: 'published' })
  expect(await visitor('what bread do you bake')).toBe('Rye and spelt.')
})

it('archives its drafts, and a published entry only with the right', async () => {
  const deletedAt = new Date().toISOString()
  const draft = (await inA().create('entries', { title: 'T', answer: 'x' })).id
  expect((await run(writer, 'updateEntries', { id: draft, deletedAt })).error).toBeUndefined()
  expect(await inA().find('entries', { where: { id: { equals: draft } } })).toEqual([])
  // Changes that wait do not make it a draft.
  await run(writer, 'updateEntries', { id: bread, answer: 'New.' })
  expect((await run(writer, 'updateEntries', { id: bread, deletedAt })).error).toContain('may not publish')
  expect(await visitor('what bread do you bake')).toBe('Rye bread.')
  await run(publisher, 'updateEntries', { id: bread, deletedAt })
  expect(await visitor('what bread do you bake')).not.toBe('Rye bread.')
})

it('changes one entry at a time', async () => {
  for (const client of [writer, publisher]) {
    expect((await run(client, 'updateEntries', { where: '{"title":{"exists":true}}', answer: 'x' })).error).toContain('one entry at a time')
    expect((await run(client, 'updateEntries', { where: '{"title":{"exists":true}}', _status: 'published' })).error).toContain('one entry at a time')
  }
  expect(await visitor('what bread do you bake')).toBe('Rye bread.')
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
  await run(publisher, 'updateEntries', { id, questions: ['another way to ask'] })
  // It would throw the draft away.
  expect(await planned()).toBe(0)
  await run(publisher, 'updateEntries', { id, _status: 'published' })
  expect(await planned()).toBe(1)
  await run(publisher, 'updateEntries', { id, answer: 'Better.' })
  await run(publisher, 'updateEntries', { id, _status: 'published' })
  expect(await inA().get('entries', id)).toMatchObject({ edited: true, answer: 'Better.' })
  expect(await planned()).toBe(0)
  await payload.delete({ collection: 'entries', where: { id: { equals: id } } })
  const other = await make()
  await run(publisher, 'updateEntries', { id: other, deletedAt: new Date().toISOString() })
  expect(await planned()).toBe(0)
})

it('turns a missed question into a draft that answers it', async () => {
  await miss(a, 'do you deliver to my house, mail me at ann@example.com')
  await miss(a, 'do you sell zebras')
  await miss(a, 'do you sell zebras')
  const open = { where: JSON.stringify({ project: { equals: a }, status: { equals: 'open' }, lastAskedAt: { greater_than: new Date(Date.now() - 7 * 86_400_000).toISOString() } }), sort: '-count' }
  const { docs } = await run(writer, 'findMissedQuestions', open)
  expect(docs).toMatchObject([{ text: 'do you sell zebras', count: 2 }, { text: 'do you deliver to my house, mail me at [email]' }])

  const { id } = await run(writer, 'createEntries', entry({ title: 'Do you deliver?', answer: 'Yes, in town.', questions: ['do you deliver'], keyGroups: [{ words: ['deliver', 'delivery'] }] }))
  // Only the entry and the status change.
  expect(await run(writer, 'updateMissedQuestions', { id: docs[1].id, resolvedEntry: id, text: 'planted', count: 900 })).toMatchObject({ status: 'resolved', text: docs[1].text, count: 1 })
  expect(await latest(id)).toMatchObject({ _status: 'draft', questions: ['do you deliver', 'do you deliver to my house, mail me at'] })
  expect((await run(writer, 'testQuestion', { project: a, question: 'do you deliver to my house' })).reply).toBe('Yes, in town.')
  expect((await run(writer, 'updateMissedQuestions', { id: docs[0].id, status: 'dismissed' })).status).toBe('dismissed')
  expect((await run(writer, 'findMissedQuestions', open)).docs).toEqual([])
})

it('links a missed question to a published entry without changing what visitors get', async () => {
  await miss(a, 'any sourdough loaves')
  const [row] = await missed()
  await run(writer, 'updateEntries', { id: bread, answer: 'Rye and spelt.' })
  expect(await run(publisher, 'updateMissedQuestions', { id: row.id, resolvedEntry: bread })).toMatchObject({ status: 'resolved' })
  expect(await inA().get('entries', bread)).toMatchObject({ answer: 'Rye bread.', questions: ['what bread do you bake'], _status: 'published' })
  expect(await latest(bread)).toMatchObject({ answer: 'Rye and spelt.', questions: ['what bread do you bake', 'any sourdough loaves'], _status: 'draft' })
  expect((await missed())[0]).toMatchObject({ status: 'resolved', resolvedEntry: bread })
})

it('starts an import, and never agrees to archive a lot', async () => {
  const source = (await payload.db.create({ collection: 'sources', data: { project: a, sitemapUrl: 'https://example.com/sitemap.xml' } })).id as number
  const queue = vi.spyOn(payload.jobs, 'queue').mockResolvedValue({ id: 1 } as never)
  const start = vi.spyOn(payload.jobs, 'runByID').mockResolvedValue({} as never)
  expect((await run(writer, 'runImport', { project: a, source: 999999 })).error).toContain('Source not found')
  expect(queue).not.toHaveBeenCalled()
  expect(await run(writer, 'runImport', { project: a, source })).toEqual({ source, running: true })
  expect(queue).toHaveBeenCalledWith({ task: 'import', input: { project: a, source, approved: 0 } })
  await payload.db.updateOne({ collection: 'sources', id: source, data: { lastResult: { status: 'ask', archived: 40 } } })
  expect((await run(writer, 'findSources')).docs).toMatchObject([{ id: source, lastResult: { status: 'ask', archived: 40 } }])
  queue.mockRestore()
  start.mockRestore()
})

it('refuses what is not right, and says nothing about the inside', async () => {
  for (const bad of [{ title: '' }, { answer: '' }, { answer: 'x'.repeat(1201) }, { linkUrl: 'javascript:alert(1)' }]) {
    // A draft may be unfinished. It has to be right before visitors see it.
    const { id, error } = await run(publisher, 'createEntries', entry({ title: 'T', answer: 'x', ...bad }))
    if (!error) expect((await run(publisher, 'updateEntries', { id, _status: 'published' })).error, JSON.stringify(bad)).toBeTruthy()
  }
  expect(await inA().find('entries', { where: { _status: { equals: 'published' } } })).toHaveLength(1)
  const find = payload.find.bind(payload)
  const failing = vi.spyOn(payload, 'find').mockImplementation(((options: { collection: string }) => {
    if (options.collection === 'projects') throw new Error('Failed query: select secret')
    return find(options as never)
  }) as never)
  const { error } = await run(writer, 'testQuestion', { project: a, question: 'x' })
  failing.mockRestore()
  expect(error).toBe('Error: something went wrong in Site Answers. Try again later.')
})

it('has only the tools that are listed here', async () => {
  const names = ['findProjects', 'findEntries', 'createEntries', 'updateEntries', 'findMissedQuestions', 'updateMissedQuestions', 'findSources', 'testQuestion', 'runImport']
  for (const client of [writer, publisher]) expect((await client.listTools()).tools.map(({ name }) => name).sort()).toEqual([...names].sort())
})

it('reaches nothing of another project with any tool', async () => {
  const theirs = (await inB().create('entries', { title: `What ${SECRET} do you bake?`, answer: SECRET, questions: [`what ${SECRET} do you bake`], _status: 'published' })).id
  await miss(b, `${SECRET} question`)
  const theirQuestion = (await missed(b))[0].id
  await miss(a, 'ours')
  const ourQuestion = (await missed())[0].id
  const theirSource = (await payload.db.create({ collection: 'sources', data: { project: b, sitemapUrl: `https://${SECRET}.example.com/sitemap.xml` } })).id as number
  const before = JSON.stringify([await inB().find('entries', { draft: true, trash: true }), await inB().find('missed-questions')])
  const hidden = async (name: string, args: object, words = `${SECRET}|garage`) => {
    const answer = JSON.stringify(await run(publisher, name, args as never))
    expect(answer.replaceAll(`what ${SECRET} do you bake`, ''), `${name} ${JSON.stringify(args)}`).not.toMatch(new RegExp(words, 'i'))
    return answer
  }

  const all = { limit: 100, depth: 3, trash: true }
  for (const name of ['findProjects', 'findEntries', 'findMissedQuestions', 'findSources']) {
    for (const more of [{}, { draft: true }, { where: `{"id":{"exists":true}}` }, { where: `{"or":[{"project":{"equals":${b}}},{"id":{"exists":true}}]}` }]) await hidden(name, { ...all, ...more })
  }
  for (const [name, id] of [['findProjects', b], ['findEntries', theirs], ['findMissedQuestions', theirQuestion], ['findSources', theirSource]] as const) {
    expect((await hidden(name, { id })).replaceAll(String(id), '#')).toBe((await hidden(name, { id: 999999 })).replaceAll('999999', '#'))
  }
  for (const change of [{ answer: 'x' }, { _status: 'published' }, { deletedAt: new Date().toISOString() }]) {
    expect((await run(publisher, 'updateEntries', { id: theirs, ...change })).error).toContain(`Entry ${theirs} not found`)
    expect((await run(publisher, 'updateEntries', { id: 999999, ...change })).error).toContain('Entry 999999 not found')
  }
  expect((await run(publisher, 'updateMissedQuestions', { id: theirQuestion, status: 'dismissed' })).error).toBeTruthy()
  await run(publisher, 'updateMissedQuestions', { where: '{"id":{"exists":true}}', status: 'dismissed' })
  await payload.db.updateOne({ collection: 'missed-questions', id: ourQuestion, data: { status: 'open' } })
  for (const [name, more] of [['testQuestion', { question: `what ${SECRET} do you bake` }], ['runImport', { source: theirSource }]] as const) {
    const other = await run(publisher, name, { project: b, ...more })
    expect(other.error, name).toContain('Project not found')
    expect(other).toEqual(await run(publisher, name, { project: 999999, ...more }))
    await hidden(name, { project: a, ...more })
  }
  // Something of ours cannot be put there, or tied to something of theirs.
  expect((await run(publisher, 'createEntries', entry({ project: b, title: 'Planted', answer: 'x' }))).error).toBeTruthy()
  await run(publisher, 'updateEntries', { id: bread, project: b })
  expect((await latest(bread)).project).toBe(a)
  expect((await run(publisher, 'updateMissedQuestions', { id: ourQuestion, resolvedEntry: theirs })).error).toContain('not in this project')
  expect((await inA().get('missed-questions', ourQuestion))?.status).toBe('open')
  expect((await run(publisher, 'updateEntries', { id: bread, suggestions: [theirs], _status: 'published' })).error).toBeTruthy()
  expect(JSON.stringify([await inB().find('entries', { draft: true, trash: true }), await inB().find('missed-questions')])).toBe(before)
})

it('shows nothing of an action but its id, and never where requests are sent', async () => {
  const to = { id: 'to', email: `${SECRET}@example.com` }
  const action = (await payload.db.create({ collection: 'actions', data: { project: a, name: SECRET, successText: 'x', results: [{ id: 'mail', blockType: 'email', subject: 's', to: [to] }] } as never })).id as number
  await payload.update({ collection: 'projects', id: a, data: { contactAction: action, notifyEmails: [{ email: to.email }] } })
  await inA().update('entries', bread, { action, _status: 'published' })
  for (const name of ['findProjects', 'findEntries', 'findMissedQuestions', 'findSources']) {
    for (const more of [{}, { draft: true }, { populate: { actions: { results: true } } }]) expect(JSON.stringify(await run(publisher, name, { depth: 5, ...more })), name).not.toContain(SECRET)
  }
  // Not by searching for it either.
  for (const [name, path] of [['findEntries', 'action.name'], ['findEntries', 'project.notifyEmails.email'], ['findProjects', 'notifyEmails.email'], ['findProjects', 'contactAction.name']]) {
    expect((await run(publisher, name, { where: JSON.stringify({ [path]: { like: SECRET } }) })).error, path).toContain('cannot be queried')
  }
  // The entry keeps its action.
  const changed = await run(publisher, 'updateEntries', { id: bread, answer: 'Rye.', _status: 'published', depth: 5 })
  expect(changed).toMatchObject({ action: { id: action }, answer: 'Rye.', _status: 'published' })
  expect(await inA().get('entries', bread)).toMatchObject({ action, answer: 'Rye.' })
  expect(JSON.stringify(changed)).not.toContain(SECRET)
  await payload.update({ collection: 'projects', id: a, data: { contactAction: null, notifyEmails: [] } })
})

it('gives nothing of requests, conversations or users', async () => {
  const conversation = (await inA().create('conversations', { visitorToken: 't', lastMessageAt: new Date().toISOString(), visitorName: SECRET } as never)).id
  await inA().create('messages', { conversation, clientMessageId: 'x', role: 'visitor', text: SECRET })
  await inA().create('submissions', { actionName: SECRET, fieldLabels: [], data: { email: SECRET } })
  await miss(a, 'ours')
  await payload.db.create({ collection: 'sources', data: { project: a, sitemapUrl: 'https://example.com/sitemap.xml' } })
  for (const name of ['findProjects', 'findEntries', 'findMissedQuestions', 'findSources']) {
    expect(JSON.stringify(await run(publisher, name, { limit: 100, depth: 5, trash: true, draft: true })), name).not.toMatch(new RegExp(`${SECRET}|hash|salt|editor@|admin@`))
  }
})
