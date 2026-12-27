import { afterAll, beforeAll, expect, it } from 'vitest'

import { forProject } from '@/lib/forProject'
import { api, PASSWORD, payload, signIn } from './api'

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

it('deletes archived entries with their project', async () => {
  const c = (await payload.create({ collection: 'projects', data: { name: 'C', slug: 'c' } as never })).id
  const { id } = await forProject(payload, c).create('entries', { title: 'T', answer: 'x' })
  await payload.update({ collection: 'entries', id, data: { deletedAt: new Date().toISOString() } })
  await payload.delete({ collection: 'projects', id: c })
  expect(await payload.findByID({ collection: 'entries', id, trash: true, disableErrors: true })).toBeNull()
})
