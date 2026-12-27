import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { Transcript } from '@/admin/Transcript'
import { OPTIONS, POST } from '@/app/v1/chat/route'
import { GET } from '@/app/v1/config/route'
import { PER_PROJECT, PER_VISITOR, visitorAddress } from '@/lib/limits'
import { forProject } from '@/lib/forProject'
import type { Project } from '@/payload-types'
import { api, PASSWORD, payload, signIn } from './api'

const A = 'https://a.example.com'
const B = 'https://b.example.com'
// Its styles cannot be read outside the app.
vi.mock('@payloadcms/ui', () => ({ Pill: () => null }))

let a: Project
let b: Project
let servicesA: number
// Each call comes from another address, so that the limits do not get in the way.
let calls = 0
const log = vi.spyOn(console, 'log').mockImplementation(() => {})

const config = async (key: string, origin?: string) => {
  const response = await GET(new Request(`http://bot/v1/config?key=${key}`, { headers: origin ? { origin } : {} }))
  return { status: response.status, body: await response.json(), headers: response.headers }
}
const chat = async (project: Project, body: object, origin: string | null = project === a ? A : B, forwarded = `10.0.${++calls >> 8}.${calls & 255}`) => {
  const response = await POST(
    new Request('http://bot/v1/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': forwarded, ...(origin ? { origin } : {}) },
      body: JSON.stringify({ key: project.publicKey, conversationToken: randomUUID(), clientMessageId: randomUUID(), ...body }),
    }),
  )
  return { status: response.status, body: await response.json(), headers: response.headers }
}
const say = async (project: Project, text: string, conversationToken: string = randomUUID()) =>
  (await chat(project, { text, conversationToken })).body.messages[0]

beforeAll(async () => {
  for (const collection of ['messages', 'conversations'] as const) await payload.db.deleteMany({ collection, where: {} })
  await payload.delete({ collection: 'entries', where: {}, trash: true })
  await payload.delete({ collection: 'users', where: {} })
  await payload.delete({ collection: 'projects', where: {} })
  const project = (name: string, origin: string) =>
    payload.create({ collection: 'projects', data: { name, slug: name.toLowerCase(), botName: `Bot ${name}`, allowedOrigins: [{ origin }] } as never })
  a = await project('A', A)
  b = await project('B', B)
  for (const [p, what] of [[a, 'websites'], [b, 'bread']] as const) {
    const mine = forProject(payload, p.id)
    const add = (title: string, answer: string, questions: string[], more = {}) =>
      mine.create('entries', { title, answer, questions, _status: 'published', ...more })
    const services = await add('Services', `We offer ${what}.`, ['what services do you offer'], { topic: 'main', linkUrl: 'https://example.com/s', linkLabel: 'Services' })
    await add(`Delivery of ${what}`, `We deliver ${what}.`, [`do you deliver ${what}`], { topic: 'main' })
    const draft = await mine.create('entries', { title: 'Secret draft', answer: 'secret draft', questions: ['what is the secret'] })
    await payload.update({ collection: 'projects', id: p.id, data: { suggestedEntries: [services.id, draft.id] } })
    if (p === a) servicesA = services.id
  }
})
afterAll(() => payload.destroy())

it('gives each website its own bot and its own answers', async () => {
  for (const [p, origin, what, other] of [[a, A, 'websites', 'bread'], [b, B, 'bread', 'websites']] as const) {
    const { status, body, headers } = await config(p.publicKey!, origin)
    expect(status).toBe(200)
    expect(headers.get('access-control-allow-origin')).toBe(origin)
    expect(body).toMatchObject({ name: p.botName, suggestions: [{ label: 'Services' }] })
    expect(body.suggestions).toHaveLength(1)
    expect(JSON.stringify(body)).not.toMatch(/pk_|contentVersion|notifyEmails|allowedOrigins/)
    const reply = await say(p, 'what services do you offer')
    expect(reply).toMatchObject({ text: `We offer ${what}.`, outcome: 'answered', link: { label: 'Services' }, suggestions: [{ label: `Delivery of ${what}` }] })
    expect(JSON.stringify([body, reply])).not.toContain(other)
  }
})

it('refuses other websites, unknown keys and paused projects', async () => {
  for (const origin of [B, `${A}.evil.com`, 'null', undefined]) {
    const refused = await config(a.publicKey!, origin)
    expect(refused.status, String(origin)).toBe(403)
    expect(refused.headers.get('access-control-allow-origin')).toBeNull()
    expect((await chat(a, { text: 'hi' }, origin ?? null)).status).toBe(403)
  }
  expect((await config('pk_nothing', A)).status).toBe(404)
  expect((await config('', A)).status).toBe(404)
  await payload.update({ collection: 'projects', id: a.id, data: { status: 'paused' } })
  expect((await config(a.publicKey!, A)).status).toBe(404)
  expect((await chat(a, { text: 'what services do you offer' })).status).toBe(404)
  await payload.update({ collection: 'projects', id: a.id, data: { status: 'active' } })
  expect(OPTIONS(new Request('http://bot/v1/chat', { method: 'OPTIONS', headers: { origin: A } })).status).toBe(204)
})

it('refuses what the widget would never send', async () => {
  for (const body of [{}, { text: ' ' }, { text: 'x'.repeat(501) }, { text: 5 }, { text: 'hi', conversationToken: 'short' }, { text: 'hi', clientMessageId: null }, { choiceId: { a: 1 } }, { command: 'drop' }]) {
    const { status, body: reply } = await chat(a, body)
    expect(status, JSON.stringify(body).slice(0, 40)).toBe(400)
    expect(reply.error.message).toBeTruthy()
  }
  expect((await chat(a, { text: 'hi', pageUrl: 'x'.repeat(9000) })).status).toBe(413)
  const raw = await POST(new Request('http://bot/v1/chat', { method: 'POST', headers: { origin: A, 'x-forwarded-for': '10.1.1.1' }, body: 'null' }))
  expect(raw.status).toBe(400)
  expect((await chat(a, { text: 'hello \0 \ud83d' })).status).toBe(200)
})

it('answers a message once, however often and however fast it is sent', async () => {
  const same = { text: 'what services do you offer', conversationToken: randomUUID(), clientMessageId: randomUUID() }
  const replies = await Promise.all(Array.from({ length: 15 }, () => chat(a, same)))
  expect(replies.map(({ status }) => status)).toEqual(Array(15).fill(200))
  expect(new Set(replies.map(({ body }) => JSON.stringify(body))).size).toBe(1)
  const { id } = replies[0].body.messages[0]
  const { conversation } = await payload.findByID({ collection: 'messages', id, depth: 0 })
  expect((await payload.count({ collection: 'messages', where: { conversation: { equals: conversation } } })).totalDocs).toBe(2)
})

it('remembers the last subject and the name within a conversation only', async () => {
  await forProject(payload, a.id).create('entries', {
    title: 'Website prices', answer: 'From 500.', questions: ['how much is a website', 'website price'], keyGroups: [{ words: ['website'] }, { words: ['price', 'much'] }], _status: 'published',
  })
  await forProject(payload, a.id).create('entries', {
    title: 'Website work', answer: 'We build them.', questions: ['do you build websites'], keyGroups: [{ words: ['website'] }, { words: ['build'] }], _status: 'published',
  })
  const token = randomUUID()
  await say(a, "hi, i'm Sam", token)
  expect((await say(a, 'do you build websites', token)).text).toBe('We build them.')
  expect((await say(a, 'how much', token)).text).toBe('From 500.')
  const all = await forProject(payload, a.id).find('conversations')
  expect(all.filter(({ state }) => (state as { name?: string }).name === 'Sam')).toHaveLength(1)
  // The same token on another website is another conversation.
  await say(b, 'hello', token)
  const [ofB] = await forProject(payload, b.id).find('conversations', { sort: '-id', limit: 1 })
  expect(ofB.state).toEqual({})
})

it('fills the name of the business into the set replies', async () => {
  for (const [project, name] of [[a, 'A'], [b, 'B']] as const) {
    expect((await say(project, 'are you human')).text).toBe(`I am a bot, created to help you with your questions about ${name}.`)
    expect((await say(project, 'how do i roast a chicken')).text).toBe(`Sorry, I don't understand. I am here to help you with your questions about ${name}.`)
  }
})

it('answers a tapped choice, and never one of another project or a draft', async () => {
  expect((await chat(a, { choiceId: String(servicesA) })).body.messages[0].text).toBe('We offer websites.')
  const drafts = await forProject(payload, a.id).find('entries', { where: { title: { equals: 'Secret draft' } } })
  for (const [project, id] of [[b, servicesA], [a, drafts[0].id]] as const) {
    expect((await chat(project, { choiceId: String(id) })).body.messages[0].outcome).toBe('unknown')
  }
})

it('stores a hash of the token, the page without its query, and the source of every reply', async () => {
  const conversationToken = randomUUID()
  await chat(a, { text: 'what services do you offer', conversationToken, pageUrl: `${A}/pricing?email=sam@example.com#x` })
  await say(a, 'how do i roast a chicken', conversationToken)
  const [conversation] = await forProject(payload, a.id).find('conversations', { sort: '-id', limit: 1 })
  expect(conversation.startedOn).toBe(`${A}/pricing`)
  expect(JSON.stringify(conversation)).not.toContain(conversationToken)
  const messages = await forProject(payload, a.id).find('messages', { where: { role: { equals: 'bot' }, conversation: { equals: conversation.id } }, sort: 'id' })
  expect(messages.map(({ source, entry }) => [source, entry ?? null])).toEqual([[`entry:${servicesA}`, servicesA], ['settings:unknown', null]])
  const logged = JSON.stringify(log.mock.calls)
  expect(logged).toContain('answered')
  expect(logged).not.toMatch(/chicken|services do|sam@|Sam/)
  expect(logged).not.toContain(conversationToken)
})

it('lets an editor read and archive their conversations, and nothing more', async () => {
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  const editor = await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a.id }] } })
  const [token, admin] = await Promise.all([signIn('e@example.com'), signIn('admin@example.com')])
  const conversationToken = randomUUID()
  await say(a, 'what services do you offer', conversationToken)
  await say(b, 'what services do you offer')
  const [mine] = await forProject(payload, a.id).find('conversations', { sort: '-id', limit: 1 })
  const [theirs] = await forProject(payload, b.id).find('conversations', { sort: '-id', limit: 1 })

  const list = await api('GET', '/conversations?limit=100', { token })
  expect(list.body.docs.map((d: { project: { id: number } }) => d.project.id)).toEqual(expect.arrayContaining([a.id]))
  expect(JSON.stringify(list.body)).not.toMatch(/visitorToken|"state"/)
  for (const method of ['GET', 'PATCH']) {
    expect((await api(method, `/conversations/${theirs.id}`, { token, body: method === 'PATCH' ? {} : undefined })).status).toBe(404)
  }
  const user = { ...editor, collection: 'users', projects: [{ project: a.id }] }
  const transcript = async (id: number) => JSON.stringify(await (Transcript as never as (p: object) => Promise<unknown>)({ id, req: { payload, user } }))
  expect(await transcript(mine.id)).toContain(`/admin/collections/entries/${servicesA}`)
  expect(await transcript(theirs.id)).toBe('null')

  const archived = await api('PATCH', `/conversations/${mine.id}`, { token, body: { deletedAt: new Date().toISOString(), startedOn: 'changed', visitorToken: 'x' } })
  expect(archived.status).toBe(200)
  const stored = await payload.findByID({ collection: 'conversations', id: mine.id, trash: true, depth: 0, showHiddenFields: true })
  expect(stored).toMatchObject({ startedOn: mine.startedOn, visitorToken: mine.visitorToken })
  expect(stored.deletedAt).toBeTruthy()
  // A visitor who writes again brings it back.
  await say(a, 'hello', conversationToken)
  expect((await payload.findByID({ collection: 'conversations', id: mine.id })).deletedAt).toBeFalsy()

  const remove = [`/conversations/${mine.id}`, `/conversations/${mine.id}?deletedAt=2026-01-01`, `/conversations?where[id][equals]=${mine.id}`]
  for (const path of remove) {
    expect((await api('DELETE', path, { token, body: { deletedAt: '2026-01-01', data: { deletedAt: '2026-01-01' } } })).status, path).toBe(403)
  }
  expect((await api('DELETE', `/conversations/${mine.id}`, { token: admin })).status).toBe(200)
  expect((await payload.count({ collection: 'messages', where: { conversation: { equals: mine.id } } })).totalDocs).toBe(0)
})

it('limits each visitor and each project, whatever address the visitor claims to have', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 120_000 })
  const statuses = []
  for (let i = 0; i <= PER_VISITOR; i++) statuses.push((await chat(a, { text: '' }, A, `1.2.3.${i}, 203.0.113.7`)).status)
  expect(statuses).toEqual([...Array(PER_VISITOR).fill(400), 429])
  const refused = await chat(a, { text: 'hi' }, A, '203.0.113.7')
  expect(refused.headers.get('retry-after')).toBe('60')
  expect(refused.headers.get('access-control-allow-origin')).toBe(A)
  expect((await chat(a, { text: 'hi' }, A, '203.0.113.8')).status).toBe(200)
  vi.setSystemTime(Date.now() + 60_000)
  expect((await chat(a, { text: 'hi' }, A, '203.0.113.7')).status).toBe(200)

  // The project total is one now. Tapping an unknown choice is the cheapest message.
  const send = (project: Project) => chat(project, { choiceId: '0' })
  for (let i = 1; i < PER_PROJECT; i += 23) {
    const batch = await Promise.all(Array.from({ length: Math.min(23, PER_PROJECT - i) }, () => send(a)))
    expect(batch.every(({ status }) => status === 200)).toBe(true)
  }
  expect((await send(a)).status).toBe(429)
  expect((await send(b)).status).toBe(200)
  vi.useRealTimers()
}, 30_000)

it('reads the address that Caddy saw', () => {
  const of = (value?: string) => visitorAddress(new Headers(value ? { 'x-forwarded-for': value } : {}))
  expect(of('9.9.9.9, 203.0.113.7')).toBe('203.0.113.7')
  expect(of('::ffff:203.0.113.7')).toBe('203.0.113.7')
  expect(of('2001:db8:1:2:aaaa::1')).toBe(of('2001:DB8:1:2:bbbb:1:2:3'))
  expect(of('2001:db8::1')).toBe('2001:db8:0:0')
  expect([of(), of('nonsense')]).toEqual(['unknown', 'unknown'])
})

it('deletes conversations with their project', async () => {
  await payload.delete({ collection: 'projects', id: b.id })
  expect((await payload.count({ collection: 'conversations', where: { project: { equals: b.id } } })).totalDocs).toBe(0)
  expect((await payload.count({ collection: 'messages' })).totalDocs).toBeGreaterThan(0)
})
