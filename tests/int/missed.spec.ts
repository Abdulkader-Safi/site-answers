import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'

import { POST } from '@/app/v1/chat/route'
import { POST as FEEDBACK } from '@/app/v1/feedback/route'
import { forProject } from '@/lib/forProject'
import { mask, normalize } from '@/lib/missed'
import { weeklyNumbers } from '@/lib/weeklyNumbers'
import type { Project } from '@/payload-types'
import { api, PASSWORD, payload, signIn } from './api'

const SITE = 'https://a.example.com'
let a: Project
let b: Project
let mine: ReturnType<typeof forProject>
let editor: string
let entry: number
let calls = 0
vi.spyOn(console, 'log').mockImplementation(() => {})

const say = async (text: string, conversationToken: string = randomUUID(), project = a) => {
  const response = await POST(new Request('http://bot/v1/chat', {
    method: 'POST', headers: { origin: SITE, 'x-forwarded-for': `10.9.${++calls >> 8}.${calls & 255}` },
    body: JSON.stringify({ key: project.publicKey, conversationToken, clientMessageId: randomUUID(), text }),
  }))
  return (await response.json()).messages[0]
}
const rate = async (body: object, project = a, origin = SITE) => {
  const response = await FEEDBACK(new Request('http://bot/v1/feedback', {
    method: 'POST', headers: { origin, 'x-forwarded-for': `10.9.${++calls >> 8}.${calls & 255}` }, body: JSON.stringify({ key: project.publicKey, ...body }),
  }))
  return response.status
}
const rows = () => mine.find('missed-questions', { sort: 'id' })
const change = (id: number, body: object) => api('PATCH', `/missed-questions/${id}`, { token: editor, body })

beforeEach(async () => {
  for (const collection of ['missed-questions', 'submissions', 'messages', 'conversations'] as const) await payload.db.deleteMany({ collection, where: {} })
  await payload.delete({ collection: 'entries', where: {}, trash: true })
  for (const collection of ['actions', 'users', 'projects'] as const) await payload.delete({ collection, where: {} })
  const project = (name: string) => payload.create({ collection: 'projects', data: { name, slug: name.toLowerCase(), allowedOrigins: [{ origin: SITE }] } as never })
  a = await project('A')
  b = await project('B')
  mine = forProject(payload, a.id)
  entry = (await mine.create('entries', { title: 'Bread', answer: 'We bake bread.', questions: ['what bread do you bake'], _status: 'published' })).id
  // The first account is always an admin.
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a.id }] } })
  editor = await signIn('e@example.com')
})
afterAll(() => payload.destroy())

it('counts nearly the same question once, and keeps projects apart', async () => {
  for (const text of ['do you do seo', 'do u do SEO?', 'Hi, do you do SEO please!']) expect((await say(text)).outcome).toBe('unknown')
  await say('do you do seo', undefined, b)
  await say('what bread do you bake')
  expect(await rows()).toMatchObject([{ text: 'do you do seo', count: 3, reason: 'unknown', status: 'open' }])
  expect(await forProject(payload, b.id).find('missed-questions')).toMatchObject([{ count: 1 }])
})

it('loses none when many ask at once', async () => {
  await Promise.all(Array.from({ length: 8 }, () => say('do you do seo')))
  expect((await rows()).map(({ count }) => count)).toEqual([8])
})

it('hides emails and phone numbers, and leaves out lines with nothing else', async () => {
  for (const [text, hidden] of [
    ['mail me at sam.x+1@mail.example.com ok', 'mail me at [email] ok'], ['sam @ example.com', '[email]'],
    ['call +965 (22) 123-456 now', 'call [phone] now'], ['call 00961.3.123456', 'call [phone]'], ['اتصل ٠١٢٣٤٥٦٧٨', 'اتصل [phone]'],
    ['do you ship to 90210', 'do you ship to 90210'], ['is it 1500 or 2000', 'is it 1500 or 2000'],
  ]) expect(mask(text), text).toBe(hidden)
  await say('can you fax sam@example.com or +965 2212 3456 about zebras')
  await say('sam@example.com')
  await say('????')
  const found = await rows()
  expect(found.map(({ text }) => text)).toEqual(['can you fax [email] or [phone] about zebras'])
  expect(JSON.stringify(found)).not.toMatch(/sam@|2212/)
})

it('tells questions apart that only look alike, in other scripts too', () => {
  expect(normalize('Do you build web sites?')).toBe(normalize('do u build websites'))
  expect(normalize('do you do seo')).not.toBe(normalize('why do you do seo'))
  expect(normalize('هل تقدمون خدمة SEO؟')).toBe(normalize('هل تقدمون خدمة seo'))
  expect(normalize('هل تقدمون خدمة SEO؟')).not.toBe(normalize('كم سعر SEO؟'))
  expect(Buffer.byteLength(normalize('\ufdfa'.repeat(500)))).toBeLessThan(2100)
})

it('saves nothing that is typed while an action asks for details', async () => {
  const fields = [{ name: 'email', label: 'Email', prompt: 'Email?', type: 'email', required: true }]
  await mine.create('actions', { name: 'Call', phrases: ['book a call'], successText: 'ok', results: [{ blockType: 'email', subject: 'x' }], fields } as never)
  const token = randomUUID()
  expect((await say('book a call', token)).outcome).toBe('action')
  for (const text of ['my secret zebra', 'what about zebras?']) await say(text, token)
  expect(await rows()).toEqual([])
})

it('adds the question to the chosen entry, closes the row, and then the bot answers it', async () => {
  await say('do you sell zebras')
  const [{ id }] = await rows()
  const { status, body } = await change(id, { resolvedEntry: entry })
  expect(status, JSON.stringify(body)).toBe(200)
  expect(await rows()).toMatchObject([{ status: 'resolved', resolvedEntry: entry }])
  expect((await mine.get('entries', entry))?.questions).toEqual(['what bread do you bake', 'do you sell zebras'])
  expect(await say('do u sell zebras?')).toMatchObject({ outcome: 'answered', text: 'We bake bread.' })

  // Archived later, so the bot misses it again.
  await mine.update('entries', entry, { deletedAt: new Date().toISOString() })
  expect((await say('do you sell zebras')).outcome).toBe('unknown')
  expect(await rows()).toMatchObject([{ status: 'open', count: 2, resolvedEntry: null }])
  expect((await change(id, { resolvedEntry: entry })).status).toBe(400)
})

it('stays dismissed, and counts on', async () => {
  await say('do you sell zebras')
  const [{ id }] = await rows()
  expect((await change(id, { status: 'dismissed' })).status).toBe(200)
  await say('do you sell zebras')
  expect(await rows()).toMatchObject([{ status: 'dismissed', count: 2 }])
})

it('refuses an entry of another project, and changes to what visitors asked', async () => {
  const theirs = (await forProject(payload, b.id).create('entries', { title: 'B', answer: 'x', _status: 'published' })).id
  await say('do you sell zebras')
  await say('do you sell yaks', undefined, b)
  const [row] = await rows()
  expect((await change(row.id, { resolvedEntry: theirs })).status).toBe(400)
  expect((await change(row.id, { status: 'resolved' })).status).toBe(400)
  await change(row.id, { text: 'changed', count: 99, normalized: 'x', project: b.id })
  expect(await rows()).toMatchObject([{ text: 'do you sell zebras', count: 1, normalized: row.normalized, status: 'open', project: a.id }])
  const [other] = await forProject(payload, b.id).find('missed-questions')
  expect((await change(other.id, { status: 'dismissed' })).status).toBe(404)
  expect((await api('DELETE', `/missed-questions/${row.id}`, { token: editor })).status).toBe(403)
  expect((await api('POST', '/missed-questions', { token: editor, body: { text: 'x', project: a.id } })).status).toBe(403)
})

it('does not publish changes of an entry that someone is still working on', async () => {
  await payload.update({ collection: 'entries', id: entry, draft: true, data: { answer: 'Not ready', _status: 'draft' } })
  await say('do you sell zebras')
  const [{ id }] = await rows()
  const { status, body } = await change(id, { resolvedEntry: entry })
  expect(status).toBe(400)
  expect(JSON.stringify(body)).toContain('not published')
  expect(await rows()).toMatchObject([{ status: 'open' }])
  expect((await mine.get('entries', entry))?.answer).toBe('We bake bread.')
})

it('lists an answer that did not help, with the entry that gave it, and counts each visitor once', async () => {
  const conversationToken = randomUUID()
  const { id: messageId } = await say('what bread do you bake', conversationToken)
  expect(await rate({ conversationToken, messageId, helpful: false })).toBe(200)
  expect(await rate({ conversationToken, messageId, helpful: false })).toBe(200)
  expect(await rows()).toMatchObject([{ text: 'what bread do you bake', reason: 'notHelpful', answeredBy: entry, count: 1, status: 'open' }])
  const again = randomUUID()
  const second = await say('What bread do u bake?', again)
  // The entry may be archived before the visitor presses the button.
  await mine.update('entries', entry, { deletedAt: new Date().toISOString() })
  expect(await rate({ conversationToken: again, messageId: second.id, helpful: false })).toBe(200)
  expect(await rows()).toMatchObject([{ count: 2, answeredBy: entry }])
  const [row] = await rows()
  expect((await change(row.id, { status: 'dismissed' })).status).toBe(200)
})

it('takes a thumbs up without listing it, and refuses what is not an answer of this visitor', async () => {
  const conversationToken = randomUUID()
  const { id: messageId } = await say('what bread do you bake', conversationToken)
  const missed = await say('do you sell zebras', conversationToken)
  await payload.db.deleteMany({ collection: 'missed-questions', where: {} })
  for (const [body, status, project, origin] of [
    [{ conversationToken: randomUUID(), messageId, helpful: false }, 404], [{ conversationToken, messageId: missed.id, helpful: false }, 404],
    [{ conversationToken, messageId, helpful: 'no' }, 400], [{ conversationToken, messageId: '1; drop', helpful: true }, 400], [{ messageId, helpful: true }, 400],
    [{ conversationToken, messageId, helpful: false }, 404, b], [{ conversationToken, messageId, helpful: false }, 403, a, 'https://other.example.com'],
  ] as const) expect(await rate(body, project, origin), JSON.stringify(body)).toBe(status)
  expect(await rate({ conversationToken, messageId, helpful: true })).toBe(200)
  expect((await mine.get('messages', Number(messageId)))?.helpful).toBe('yes')
  expect(await rows()).toEqual([])
})

it('gives weekly numbers that match the conversations, for this project only', async () => {
  await mine.create('entries', { title: 'Bread price', answer: '1', questions: ['bread cost loaf'], _status: 'published' })
  await mine.create('entries', { title: 'Bread size', answer: '2', questions: ['bread size loaf'], _status: 'published' })
  const token = randomUUID()
  for (const text of ['what bread do you bake', 'do you sell zebras', 'bread loaf', 'hi']) await say(text, token)
  await say('what bread do you bake')
  await say('do you sell zebras', undefined, b)
  await mine.create('submissions', { actionName: 'x', fieldLabels: [], data: {}, deletedAt: new Date().toISOString() })
  const said = await mine.find('messages')
  const count = (outcome: string) => said.filter((message) => message.outcome === outcome).length
  const [now, before, ...older] = await weeklyNumbers(payload, a.id)
  expect(now).toMatchObject({ conversations: 2, answered: 2, choices: 1, missed: 1, requests: 1 })
  expect(now).toMatchObject({ answered: count('answered'), choices: count('choices'), missed: count('unknown') })
  expect(new Date(now.start).getUTCDay()).toBe(1)
  expect(older).toHaveLength(6)
  // One second before Monday belongs to the week before.
  await payload.db.updateOne({ collection: 'messages', id: said.find(({ outcome }) => outcome === 'unknown')!.id, data: { createdAt: new Date(Date.parse(now.start) - 1000).toISOString() } })
  const moved = await weeklyNumbers(payload, a.id)
  expect(moved[0].missed).toBe(0)
  expect(moved[1]).toMatchObject({ start: before.start, conversations: 1, missed: 1 })
})
