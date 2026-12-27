import { afterAll, beforeAll, expect, it } from 'vitest'

import { forProject } from '@/lib/forProject'
import { api, PASSWORD, payload, signIn } from './api'

let admin: string
let editor: string
let a: number

beforeAll(async () => {
  for (const collection of ['submissions', 'conversations', 'entries'] as const) await payload.delete({ collection, where: {}, trash: true })
  for (const collection of ['actions', 'users', 'projects'] as const) await payload.delete({ collection, where: {} })
  a = (await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a' } as never })).id
  const b = (await payload.create({ collection: 'projects', data: { name: 'B', slug: 'b' } as never })).id
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a }] } })
  admin = await signIn('admin@example.com')
  editor = await signIn('e@example.com')
  for (const [project, name] of [[a, 'Ann'], [b, 'Ann'], [a, 'Bob']] as const) {
    const mine = forProject(payload, project)
    const email = `${name.toLowerCase()}@example.net`
    const conversation = (await mine.create('conversations', { visitorToken: name, lastMessageAt: new Date().toISOString(), state: { email } })).id
    // Twice, and still one conversation.
    for (const id of ['1', '2']) await mine.create('messages', { conversation, clientMessageId: id, role: 'visitor', text: `I am ${name}, ${email}` })
    await mine.create('submissions', { actionName: 'Book a call', fieldLabels: [], data: { name: `${name} Lee`, email, phone: '+965 5551234' }, conversation })
  }
})
afterAll(() => payload.destroy())

/** As the search box asks it. */
const search = async (collection: string, field: string, text: string, token: string, more = '') => {
  const { status, body } = await api('GET', `/${collection}?where[or][0][${field}][like]=${encodeURIComponent(text)}${more}`, { token })
  expect(status).toBe(200)
  expect(body.docs).toHaveLength(body.totalDocs)
  return body.docs as { id: number; project: { id: number } }[]
}

it('finds a person in requests and conversations, and only in the projects of the user', async () => {
  for (const text of ['ANN@example.net', 'lee ann', 'ann']) expect(await search('submissions', 'searchText', text, admin), text).toHaveLength(2)
  expect(await search('submissions', 'searchText', '5551234', admin)).toHaveLength(3)
  expect(await search('conversations', 'messages.text', 'ann@example.net', admin)).toHaveLength(2)
  for (const [collection, field] of [['submissions', 'searchText'], ['conversations', 'messages.text']]) {
    const found = await search(collection, field, 'ann@example.net', editor)
    expect(found.map(({ project }) => project.id)).toEqual([a])
    expect(await search(collection, field, 'nobody@example.net', admin)).toEqual([])
  }
})

it('finds archived ones, and nothing after deleting for good', async () => {
  for (const [collection, field] of [['submissions', 'searchText'], ['conversations', 'messages.text']]) {
    const [{ id }] = await search(collection, field, 'bob@example.net', admin)
    await api('PATCH', `/${collection}/${id}`, { token: admin, body: { deletedAt: new Date().toISOString() } })
    expect(await search(collection, field, 'bob@example.net', admin)).toEqual([])
    expect(await search(collection, field, 'bob@example.net', admin, '&trash=true')).toHaveLength(1)
    expect((await api('DELETE', `/${collection}/${id}?trash=true`, { token: admin })).status).toBe(200)
    expect(await search(collection, field, 'bob@example.net', admin, '&trash=true')).toEqual([])
  }
  const left = JSON.stringify([await forProject(payload, a).find('messages'), await forProject(payload, a).find('conversations', { trash: true }), await forProject(payload, a).find('submissions', { trash: true })])
  expect(left).not.toMatch(/bob/i)
})
