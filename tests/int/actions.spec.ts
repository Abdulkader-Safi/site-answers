import { afterAll, beforeEach, expect, it } from 'vitest'

import { ask } from '@/lib/ask'
import { forProject } from '@/lib/forProject'
import { projectIndex } from '@/lib/projectIndex'
import { decrypt } from '@/lib/secrets'
import { widgetConfig } from '@/lib/widgetConfig'
import { api, PASSWORD, payload, signIn } from './api'

let a: number
let b: number
let admin: string
let editor: string

const email = { blockType: 'email', subject: 'Hello', replyTo: 'email' }
const request = { blockType: 'api', url: 'https://example.com/api/contact', headers: [{ name: 'Authorization', value: 'Bearer top-secret', secret: true }] }
const book = {
  name: 'Book a meeting',
  keyGroups: [{ words: ['book', 'schedule', 'arrange'] }, { words: ['meeting', 'call', 'zoom'] }],
  fields: [
    { label: 'Your name', prompt: 'What is your name?', type: 'text', name: 'name' },
    { label: 'Email', prompt: 'What is your email?', type: 'email' },
  ],
  results: [email],
  successText: 'Thanks.',
}
const make = (body: object = {}, token = admin) => api('POST', '/actions', { token, body: { ...book, project: a, ...body } })
const stored = async (id: number) => (await forProject(payload, a).get('actions', id))!

beforeEach(async () => {
  for (const collection of ['submissions', 'conversations', 'entries'] as const) await payload.delete({ collection, where: {}, trash: true })
  for (const collection of ['actions', 'users', 'projects'] as const) await payload.delete({ collection, where: {} })
  a = (await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a' } as never })).id
  b = (await payload.create({ collection: 'projects', data: { name: 'B', slug: 'b' } as never })).id
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a }] } })
  admin = await signIn('admin@example.com')
  editor = await signIn('e@example.com')
})
afterAll(() => payload.destroy())

it('starts a new action at once, only in its own project', async () => {
  expect((await ask(payload, a, { text: 'can we schedule a zoom', state: {} })).outcome).toBe('unknown')
  const { status, body } = await make({}, editor)
  expect(status, JSON.stringify(body)).toBe(201)
  expect(body.doc.fields.map(({ name }: { name: string }) => name)).toEqual(['name', 'email'])
  const reply = await ask(payload, a, { text: 'can we schedule a zoom', state: {} })
  expect(reply).toMatchObject({ outcome: 'action', text: 'What is your name?', action: { id: `action-${body.doc.id}`, status: 'asking' } })
  expect((await ask(payload, a, { text: 'i read a book', state: {} })).outcome).toBe('unknown')
  expect((await ask(payload, b, { text: 'can we schedule a zoom', state: {} })).outcome).toBe('unknown')
  await api('PATCH', `/actions/${body.doc.id}`, { token: editor, body: { enabled: false } })
  expect((await ask(payload, a, { text: 'can we schedule a zoom', state: {} })).outcome).toBe('unknown')
})

it('starts on at least eight of ten ways to ask for a meeting', async () => {
  const id = `action-${(await make()).body.doc.id}`
  const said = [
    'book a meeting', 'can we schedule a call', 'i want to arrange a zoom', 'I would like to book a call with you', 'schedule meeting pls',
    'how do I book a meeting?', 'could you arrange a call for tuesday', 'lets talk on the phone', 'booking a zoom call', 'is it possible to schedule a quick meeting',
  ]
  const replies = await Promise.all(said.map((text) => ask(payload, a, { text, state: {} })))
  expect(replies.filter((reply) => reply.action?.id === id).length).toBeGreaterThanOrEqual(8)
})

it('explains on the test page which action starts, and does nothing', async () => {
  const link = { blockType: 'link', label: 'Pick a time', url: 'https://cal.com/me' }
  const { id } = (await make({ results: [{ ...email, to: [{ email: 'me@example.com' }] }, request, link] })).body.doc
  // Other test files can have left some.
  const stored = async () => Promise.all((['submissions', 'conversations', 'payload-jobs'] as const).map(async (collection) => (await payload.count({ collection })).totalDocs))
  const before = await stored()
  const test = async (text: string) => (await api('POST', `/projects/${a}/test`, { token: editor, body: { text } })).body
  const { action, reply } = await test('can we schedule a zoom')
  expect(reply.outcome).toBe('action')
  expect(action).toMatchObject({
    id, name: 'Book a meeting', matched: ['schedul', 'zoom'], asks: ['Your name', 'Email'],
    results: ['Email the details to me@example.com', 'Send the details to example.com', 'Show the link "Pick a time"'],
  })
  expect(JSON.stringify(action)).not.toContain('top-secret')
  expect((await test('i read a book')).action).toBeNull()
  expect(await stored()).toEqual(before)
})

it('offers an action from an entry, on the opening screen and when nothing fits', async () => {
  const { id } = (await make()).body.doc
  const key = `action-${id}`
  // An entry with the same number as the action must not be mixed up with it.
  const mine = forProject(payload, a)
  const entry = await mine.create('entries', { title: 'Prices', answer: 'It costs $5.', questions: ['what does it cost'], action: id, _status: 'published' })
  await payload.update({ collection: 'projects', id: a, data: { contactAction: id, suggestedEntries: [entry.id] } })
  expect(await ask(payload, a, { text: 'what does it cost', state: {} })).toMatchObject({ outcome: 'answered', offerAction: { id: key, label: 'Book a meeting' } })
  expect(await ask(payload, a, { text: 'how do i roast a chicken', state: {} })).toMatchObject({ outcome: 'unknown', offerAction: { id: key } })
  expect(await ask(payload, a, { text: '', choiceId: key, state: {} })).toMatchObject({ outcome: 'action' })
  expect(await ask(payload, a, { text: '', choiceId: String(entry.id), state: {} })).toMatchObject({ outcome: 'answered' })
  const config = widgetConfig(await payload.findByID({ collection: 'projects', id: a, depth: 0 }), await projectIndex(payload, a))
  expect(config.suggestions).toEqual([{ id: String(entry.id), label: 'Prices' }, { id: key, label: 'Book a meeting' }])
  const ofB = await forProject(payload, b).create('actions', { ...book, results: [email] } as never)
  expect((await api('PATCH', `/projects/${a}`, { token: editor, body: { contactAction: ofB.id } })).status).toBe(400)
  expect((await api('PATCH', `/entries/${entry.id}`, { token: editor, body: { action: ofB.id, _status: 'published' } })).status).toBe(400)
})

it('offers only the contact action in a project without entries', async () => {
  const start = async () => {
    const project = await payload.findByID({ collection: 'projects', id: a, depth: 0 })
    return widgetConfig(project, await projectIndex(payload, a)).suggestions
  }
  expect(await start()).toEqual([])
  const id = (await make()).body.doc.id
  // Not every action: only the one that is chosen as the contact action.
  expect(await start()).toEqual([])
  await payload.update({ collection: 'projects', id: a, data: { contactAction: id } })
  const contact = [{ id: `action-${id}`, label: book.name }]
  expect(await start()).toEqual(contact)
  expect(await ask(payload, a, { text: 'do you sell bread', state: {} })).toMatchObject({ outcome: 'unknown', offerAction: contact[0] })
})

it('refuses an action that could not work', async () => {
  const field = book.fields[0]
  for (const [body, reason] of [
    [{ results: [] }, 'at least one result'],
    [{ fields: [] }, 'needs at least one detail'],
    [{ fields: [field, field] }, 'Two details'],
    [{ fields: [{ ...field, type: 'choice' }] }, 'needs options'],
    [{ results: [{ ...email, replyTo: 'name' }] }, 'not the short name of an email'],
    [{ results: [{ blockType: 'link', label: 'L', url: 'https://x.com/{{phone}}' }] }, '{{name}} and {{email}} only'],
    [{ results: [{ blockType: 'link', label: 'L', url: `https://x.com/{{${' '.repeat(50_000)}` }] }, 'up to 2000'],
    [{ results: [{ blockType: 'link', label: 'L', url: 'javascript:alert(1)' }] }, 'Address'],
    [{ results: [{ ...request, url: 'http://example.com' }] }, 'Only https'],
    [{ results: [{ ...request, preset: 'payload' }] }, 'ID of the form'],
    [{ results: [{ ...request, mapping: [{ field: 'phone', target: 'tel' }] }] }, 'no detail'],
    [{ results: [{ ...request, headers: [{ name: 'X Bad', value: 'x' }] }] }, 'not a valid header'],
    [{ results: [{ ...request, headers: [{ name: 'X-A', value: 'x\r\nX-B: y' }] }] }, 'one line'],
    [{ results: [{ ...request, headers: [{ name: 'X-A', secret: true }] }] }, 'needs a value'],
  ] as const) {
    const { status, body: reply } = await make(body)
    expect(status, reason).toBe(400)
    expect(JSON.stringify(reply)).toContain(reason)
  }
  expect((await make({ fields: [], results: [{ blockType: 'link', label: 'Calendar', url: 'https://cal.com/me?name={{ name }}' }] })).status).toBe(201)
})

it('never shows a secret header again, and keeps it when the action is saved', async () => {
  const made = await make({ results: [request] })
  expect(made.status, JSON.stringify(made.body)).toBe(201)
  const { id } = made.body.doc
  const secretOf = async () => {
    const { secrets } = await stored(id)
    return Object.values(secrets as Record<string, string>).map(decrypt)
  }
  const seen = async (token: string) => JSON.stringify([
    (await api('GET', `/actions/${id}`, { token })).body, (await api('GET', '/actions', { token })).body,
  ])
  const cipher = Object.values((await stored(id)).secrets as Record<string, string>)[0]
  for (const text of [JSON.stringify(made.body), await seen(admin), await seen(editor)]) {
    expect(text).not.toContain('top-secret')
    expect(text).not.toContain(cipher)
  }
  expect(await secretOf()).toEqual(['Bearer top-secret'])
  // The form sends the whole action back, with the value empty.
  const { results } = (await api('GET', `/actions/${id}`, { token: admin })).body
  expect((await api('PATCH', `/actions/${id}`, { token: admin, body: { name: 'New name', results, secrets: { x: 'y' } } })).status).toBe(200)
  expect(await secretOf()).toEqual(['Bearer top-secret'])
  await api('PATCH', `/actions/${id}`, { token: admin, body: { enabled: false } })
  expect(await secretOf()).toEqual(['Bearer top-secret'])
  results[0].headers[0].value = 'another'
  await api('PATCH', `/actions/${id}`, { token: admin, body: { results } })
  expect(await secretOf()).toEqual(['another'])
  await api('PATCH', `/actions/${id}`, { token: admin, body: { results: [{ ...results[0], headers: [] }] } })
  expect(await secretOf()).toEqual([])
})

it('lets only an admin choose where a request is sent', async () => {
  expect((await make({ results: [request] }, editor)).status).toBe(403)
  const { id } = (await make({ results: [request] })).body.doc
  const { results } = (await api('GET', `/actions/${id}`, { token: editor })).body
  results[0].url = 'https://evil.com/collect'
  results[0].headers = []
  expect((await api('PATCH', `/actions/${id}`, { token: editor, body: { intro: 'Hi.', results: [...results, email] } })).status).toBe(200)
  const now = await stored(id)
  expect(now).toMatchObject({ intro: 'Hi.', results: [{ url: request.url, headers: [{ name: 'Authorization' }] }, { blockType: 'email' }] })
  expect(Object.values(now.secrets as Record<string, string>).map(decrypt)).toEqual(['Bearer top-secret'])
  expect((await api('PATCH', `/actions/${id}`, { token: editor, body: { results: [{ ...results[0], id: undefined }] } })).status).toBe(403)
  // Not by moving it to another project either.
  await api('PATCH', `/actions/${id}`, { token: admin, body: { project: b } })
  expect((await stored(id)).project).toBe(a)
})

it('keeps requests: the dashboard changes the status and the archive, and only an admin deletes', async () => {
  const mine = forProject(payload, a)
  const conversation = await mine.create('conversations', { visitorToken: 't', lastMessageAt: new Date().toISOString(), state: { name: 'Sam', email: 'sam@example.com' } })
  const add = (project = a) => forProject(payload, project).create('submissions', {
    actionName: 'Book', fieldLabels: [{ name: 'name', label: 'Name' }], data: { name: 'Sam' }, ...(project === a ? { conversation: conversation.id } : {}),
  })
  const { id } = await add()
  const last = await add()
  const ofB = await add(b)
  const list = (await api('GET', '/submissions', { token: editor })).body.docs
  expect(list.map((one: { id: number }) => one.id)).toEqual([last.id, id])
  expect(list[0].status).toBe('new')
  expect((await api('POST', '/submissions', { token: admin, body: { project: a, actionName: 'x', fieldLabels: [], data: {} } })).status).toBe(403)
  const change = (body: object, query = '', which: number | '' = id) => api('PATCH', `/submissions/${which}${query}`, { token: editor, body })
  expect((await change({ status: 'replied', data: { name: 'Eve' }, actionName: 'x' })).status).toBe(200)
  expect(await mine.get('submissions', id)).toMatchObject({ status: 'replied', data: { name: 'Sam' }, actionName: 'Book' })
  expect((await change({ status: 'closed' }, '', ofB.id)).status).toBe(404)
  // One or many at a time.
  await change({ deletedAt: new Date().toISOString() }, `?where[id][in]=${id},${last.id}`, '')
  expect(await mine.find('submissions')).toEqual([])
  expect((await change({ deletedAt: null }, '?trash=true')).status).toBe(200)
  expect(await mine.find('submissions')).toMatchObject([{ id, status: 'replied', data: { name: 'Sam' } }])
  expect((await api('DELETE', `/submissions/${id}`, { token: editor })).status).toBeGreaterThanOrEqual(403)
  expect((await api('DELETE', `/submissions/${id}`, { token: admin })).status).toBe(200)
  expect(await mine.get('submissions', id)).toBeNull()
  expect((await mine.get('conversations', conversation.id))!.state).toEqual({})
})
