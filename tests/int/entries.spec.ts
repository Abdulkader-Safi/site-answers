import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { DeleteProject } from '@/admin/DeleteProject'
import { ProjectSetup } from '@/admin/ProjectSetup'
import { ask } from '@/lib/ask'
import { newContentVersion } from '@/lib/contentVersion'
import { forProject } from '@/lib/forProject'
import { api, PASSWORD, payload, signIn } from './api'

// The buttons load Payload's stylesheets, which Node cannot read. Only what is around them is tested.
vi.mock('@payloadcms/ui', () => ({ Pill: () => null, Table: () => null }))
vi.mock('@/admin/ScriptTag', () => ({ ScriptTag: () => null }))
vi.mock('@/admin/CreateLink', () => ({ CreateLink: () => null }))
vi.mock('@/admin/ConfirmDelete', () => ({ ConfirmDelete: () => null }))

let editor: string
let a: number
let b: number
let ofB: number

const make = async (data: object) => (await api('POST', '/entries', { token: editor, body: { title: 'T', answer: 'one', project: a, ...data } })).body.doc
const change = (id: number, body: object, query = '') => api('PATCH', `/entries/${id}${query}`, { token: editor, body })
const live = async (id: number) => (await forProject(payload, a).find('entries', { where: { and: [{ id: { equals: id } }, { _status: { equals: 'published' } }] } }))[0]

beforeAll(async () => {
  await payload.delete({ collection: 'entries', where: {}, trash: true })
  await payload.delete({ collection: 'users', where: {} })
  await payload.delete({ collection: 'projects', where: {} })
  a = (await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a' } as never })).id
  b = (await payload.create({ collection: 'projects', data: { name: 'B', slug: 'b' } as never })).id
  ofB = (await forProject(payload, b).create('entries', { title: 'Of B', answer: 'secret of B', _status: 'published' })).id
  await payload.update({ collection: 'entries', id: ofB, data: { answer: 'second secret of B' } })
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a }] } })
  editor = await signIn('e@example.com')
})
afterAll(() => payload.destroy())

it('keeps every field an editor fills in', async () => {
  const other = await make({ title: 'Other' })
  const filled = {
    topic: 'pricing', questions: ['how much', 'what does it cost'], keyGroups: [{ words: ['price', 'cost'] }], avoid: ['free'],
    priority: 3, linkUrl: 'https://example.com/prices', linkLabel: 'Prices', suggestions: [other.id],
  }
  const { id } = await make(filled)
  const saved = await payload.findByID({ collection: 'entries', id, draft: true, depth: 0 })
  expect(saved).toMatchObject({ ...filled, keyGroups: [{ words: ['price', 'cost'] }], origin: 'manual' })
})

it('refuses a bad link, too long an answer and a suggestion from another project', async () => {
  for (const body of [{ linkUrl: 'javascript:alert(1)' }, { answer: 'x'.repeat(1201) }, { suggestions: [ofB] }]) {
    const { status } = await api('POST', '/entries', { token: editor, body: { title: 'T', answer: 'a', project: a, _status: 'published', ...body } })
    expect(status, JSON.stringify(body).slice(0, 60)).toBe(400)
  }
  expect((await api('PATCH', `/projects/${a}`, { token: editor, body: { suggestedEntries: [ofB] } })).status).toBe(400)
})

it('does not let anyone set what the import owns', async () => {
  const { id } = await make({ origin: 'import', sourceKey: 'x', edited: true })
  expect(await payload.findByID({ collection: 'entries', id, draft: true })).toMatchObject({ origin: 'manual', edited: false })
})

it('keeps a draft out until it is published', async () => {
  const { id } = await make({})
  expect(await live(id)).toBeUndefined()
  await change(id, { _status: 'published' })
  expect((await live(id)).answer).toBe('one')
  await change(id, { answer: 'two', _status: 'draft' }, '?draft=true')
  expect((await live(id)).answer).toBe('one')
  await change(id, { answer: 'two', _status: 'published' })
  expect((await live(id)).answer).toBe('two')
})

it('restores the previous answer', async () => {
  const { id } = await make({ _status: 'published' })
  expect((await api('POST', `/entries/${id}/restore-previous`, { token: editor })).status).toBe(400)
  await change(id, { answer: 'two', _status: 'published' })
  await change(id, { answer: 'two', _status: 'published' })
  expect((await api('GET', `/entries/${id}/previous`, { token: editor })).body).toEqual({ answer: 'one' })
  expect((await api('GET', `/entries/${id}/previous`)).status).toBe(401)
  expect((await api('POST', `/entries/${id}/restore-previous`, { token: editor }))).toMatchObject({ status: 200 })
  expect((await live(id)).answer).toBe('one')
})

it('keeps what the import set, through an edit and both kinds of restore', async () => {
  const { id } = await forProject(payload, a).create('entries', {
    title: 'T', answer: 'one', origin: 'import', sourceKey: 'faq-1', sourceHash: 'h', _status: 'published',
  })
  const imported = { origin: 'import', sourceKey: 'faq-1', sourceHash: 'h' }
  await change(id, { answer: 'two', sourceKey: 'mine', origin: 'manual', _status: 'published' })
  expect(await live(id)).toMatchObject({ answer: 'two', ...imported })
  await api('POST', `/entries/${id}/restore-previous`, { token: editor })
  expect(await live(id)).toMatchObject({ answer: 'one', ...imported })
  const { docs } = await payload.findVersions({ collection: 'entries', where: { parent: { equals: id }, 'version.answer': { equals: 'two' } } })
  expect((await api('POST', `/entries/versions/${docs[0].id}`, { token: editor })).status).toBe(200)
  expect(await live(id)).toMatchObject({ answer: 'two', ...imported })
  await expect(
    forProject(payload, a).create('entries', { title: 'Same key', answer: 'x', sourceKey: 'faq-1', _status: 'published' }),
  ).rejects.toThrow()
  expect(await forProject(payload, b).create('entries', { title: 'Other project', answer: 'x', sourceKey: 'faq-1' })).toBeTruthy()
})

it('archives and restores', async () => {
  const { id } = await make({ _status: 'published' })
  expect((await change(id, { deletedAt: new Date().toISOString() })).status).toBe(200)
  expect(await live(id)).toBeUndefined()
  expect((await api('GET', '/entries?limit=0', { token: editor })).body.docs.map((d: { id: number }) => d.id)).not.toContain(id)
  expect((await change(id, { deletedAt: null, _status: 'published' }, '?trash=true')).status).toBe(200)
  expect((await live(id)).answer).toBe('one')
})

it('says "not found" for the versions and archive of another project', async () => {
  const { docs } = await payload.findVersions({ collection: 'entries', where: { parent: { equals: ofB } } })
  const version = docs[0].id
  const list = await api('GET', `/entries/versions?where[parent][equals]=${ofB}`, { token: editor })
  expect(list.body.docs ?? []).toEqual([])
  for (const [method, path] of [
    ['GET', `/entries/versions/${version}`],
    ['POST', `/entries/versions/${version}`],
    ['POST', `/entries/${ofB}/restore-previous`],
    ['GET', `/entries/${ofB}/previous`],
    ['PATCH', `/entries/${ofB}?trash=true`],
    ['DELETE', `/entries/${ofB}?trash=true`],
    ['GET', `/entries/${ofB}?draft=true&trash=true`],
  ]) {
    const { status, body } = await api(method, path, { token: editor, body: method === 'PATCH' ? { deletedAt: null } : undefined })
    expect(status, `${method} ${path}`).toBe(404)
    expect(JSON.stringify(body)).not.toContain('secret')
  }
  expect((await payload.findByID({ collection: 'entries', id: ofB })).answer).toBe('second secret of B')
})

it('shows nothing of another project in the panels of the dashboard, whatever ID is sent', async () => {
  const { docs } = await payload.find({ collection: 'users', where: { email: { equals: 'e@example.com' } }, depth: 0 })
  const panel = (component: unknown, id: number, user: unknown) =>
    (component as (props: object) => Promise<unknown>)({ id, payload, data: {}, req: { payload, user } })
  const user = { ...docs[0], collection: 'users' }
  expect(await panel(ProjectSetup, a, user)).not.toBeNull()
  for (const who of [user, null]) {
    expect(await panel(ProjectSetup, b, who)).toBeNull()
    expect(await panel(DeleteProject, b, who)).toBeNull()
  }
})

it('deletes archived entries with their project', async () => {
  const c = (await payload.create({ collection: 'projects', data: { name: 'C', slug: 'c' } as never })).id
  const { id } = await forProject(payload, c).create('entries', { title: 'T', answer: 'x' })
  await payload.update({ collection: 'entries', id, data: { deletedAt: new Date().toISOString() } })
  await payload.delete({ collection: 'projects', id: c })
  expect(await payload.findByID({ collection: 'entries', id, trash: true, disableErrors: true })).toBeNull()
})

it('tests a question as the widget would answer it, with drafts only when asked', async () => {
  const { id } = await make({ title: 'Umbrella hire', answer: 'Yes, we lend umbrellas.', questions: ['do you lend umbrellas'] })
  const test = async (body: object, project = a) => api('POST', `/projects/${project}/test`, { token: editor, body })
  const text = 'do you lend umbrellas'
  expect((await test({ text })).body.reply.outcome).toBe('unknown')
  const draft = await test({ text, drafts: true })
  expect(draft.body.reply).toMatchObject({ outcome: 'answered', text: 'Yes, we lend umbrellas.', sourceId: `entry:${id}` })
  expect(draft.body.entries[0]).toMatchObject({ id: String(id), title: 'Umbrella hire' })
  expect(draft.body.entries[0].matched).toContain('umbrella')
  await change(id, { _status: 'published' })
  expect((await test({ text })).body.reply).toEqual(await ask(payload, a, { text, state: {} }))
  for (const bad of [{}, { text: ' ' }, { text: 'x'.repeat(501) }, { text: { a: 1 } }]) expect((await test(bad)).status).toBe(400)
  expect((await test({ text: 'secret' }, b)).status).toBe(404)
  expect((await api('POST', `/projects/${a}/test`, { body: { text } })).status).toBe(401)
})

it('refreshes the bot even when a request asks for other fields only', async () => {
  const question = 'do you sell lanterns'
  const { id } = await make({ title: 'Lanterns', answer: 'one', questions: [question], _status: 'published' })
  const reply = async (project = a) => (await ask(payload, project, { text: question, state: {} })).text
  expect(await reply()).toBe('one')
  await change(id, { answer: 'two', _status: 'published' }, '?select[title]=true')
  expect(await reply()).toBe('two')
  await payload.update({ collection: 'entries', id, data: { project: b }, select: { title: true } })
  expect(await reply()).not.toBe('two')
  expect(await reply(b)).toBe('two')
  await payload.delete({ collection: 'entries', id, select: { title: true } })
  expect(await reply(b)).not.toBe('two')
  await expect(newContentVersion(undefined as never, {} as never)).rejects.toThrow()
})

it('names the other entry that already has an example question, and still saves', async () => {
  const first = await make({ title: 'Website prices', questions: ['how much is a website'], _status: 'published' })
  const second = await make({ title: 'Second', questions: ['how much is a website?', 'do you paint fences'], _status: 'published' })
  expect(second.id).toBeTruthy()
  const get = (id: number, token?: string) => api('GET', `/entries/${id}/clashes`, { token })
  expect((await get(second.id, editor)).body).toEqual([
    { question: 'how much is a website?', id: String(first.id), title: 'Website prices', match: 'how much is a website' },
  ])
  // A question that the other project has is not a clash, and is not shown.
  await payload.update({ collection: 'entries', id: ofB, data: { questions: ['do you paint fences'] } })
  expect((await get(second.id, editor)).body).toHaveLength(1)
  await change(first.id, { deletedAt: new Date().toISOString() })
  expect((await get(second.id, editor)).body).toEqual([])
  expect((await get(ofB, editor)).status).toBe(404)
  expect((await get(second.id)).status).toBe(401)
})
