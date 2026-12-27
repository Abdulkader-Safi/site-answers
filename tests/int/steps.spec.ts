import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'

import { POST } from '@/app/v1/chat/route'
import { forProject } from '@/lib/forProject'
import { SUBMISSIONS_PER_VISITOR } from '@/lib/limits'
import type { Project } from '@/payload-types'
import { payload } from './api'

const SITE = 'https://a.example.com'
let project: Project
let mine: ReturnType<typeof forProject>
let calls = 0
const log = vi.spyOn(console, 'log').mockImplementation(() => {})
// The sending has its own tests.
vi.spyOn(payload.jobs, 'runByID').mockResolvedValue({} as never)

type Turn = { text?: string; choiceId?: string; command?: string; website?: string; clientMessageId?: string }
/** One visitor, with an address of their own. */
function visitor(address = `10.9.0.${++calls}`) {
  const conversationToken = randomUUID()
  return async (turn: Turn | string) => {
    const response = await POST(new Request('http://bot/v1/chat', {
      method: 'POST',
      headers: { origin: SITE, 'x-forwarded-for': address },
      body: JSON.stringify({
        key: project.publicKey, conversationToken, clientMessageId: randomUUID(), pageUrl: `${SITE}/contact?name=Sam`,
        ...(typeof turn === 'string' ? { text: turn } : turn),
      }),
    }))
    const body = await response.json()
    return { status: response.status, headers: response.headers, error: body.error, ...body.messages?.[0] }
  }
}

const field = (name: string, type: string, more = {}) => ({ name, label: `Label ${name}`, prompt: `${name}?`, type, required: true, ...more })
const make = (more = {}) => mine.create('actions', {
  name: 'Book a meeting', phrases: ['book a meeting'], successText: 'Sent.',
  fields: [
    field('name', 'text'), field('email', 'email'), field('phone', 'phone', { required: false }),
    field('size', 'choice', { options: ['Small', 'Big'] }), field('when', 'datetime'), field('notes', 'longtext', { required: false }),
  ],
  results: [{ blockType: 'email', subject: 'Hi' }, { blockType: 'link', label: 'Calendar', url: 'https://cal.com/me' }],
  ...more,
} as never)

beforeEach(async () => {
  for (const collection of ['submissions', 'messages', 'conversations'] as const) await payload.db.deleteMany({ collection, where: {} })
  await payload.delete({ collection: 'entries', where: {}, trash: true })
  await payload.delete({ collection: 'payload-jobs', where: {} })
  for (const collection of ['actions', 'users', 'projects'] as const) await payload.delete({ collection, where: {} })
  project = await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a', allowedOrigins: [{ origin: SITE }] } as never })
  mine = forProject(payload, project.id)
  await mine.create('entries', { title: 'Prices', answer: 'It costs $5.', questions: ['how much does it cost'], _status: 'published' })
})
afterAll(() => payload.destroy())

it('collects details one at a time, and saves them only after a yes', async () => {
  const { id } = await make()
  const say = visitor()
  expect(await say("hi, i'm Sam")).toMatchObject({ outcome: 'smalltalk' })
  expect((await say('book a meeting')).action).toEqual({ status: 'asking', first: true, suggested: 'Sam', field: { type: 'text', prompt: 'name?', required: true } })
  expect((await say('Sam Smith')).action).toMatchObject({ first: false, field: { type: 'email' } })
  expect((await say('sam@')).action.error).toMatch(/full email address/)
  await say('sam@example.com')
  // A question in the middle.
  expect(await say('how much does it cost?')).toMatchObject({ outcome: 'answered', text: 'It costs $5.', action: { status: 'asking', field: { prompt: 'phone?' } } })
  expect((await say({ command: 'back' })).action).toMatchObject({ field: { prompt: 'email?' }, suggested: 'sam@example.com' })
  await say('sam@example.com')
  await say('skip')
  await say('Big')
  await say('2026-12-30 14:00 (Asia/Beirut)')
  const clientMessageId = randomUUID()
  const summary = await say({ text: 'the blue door\nsecond line', clientMessageId })
  expect(summary.action).toEqual({
    status: 'summary',
    details: [
      { label: 'Label name', value: 'Sam Smith' }, { label: 'Label email', value: 'sam@example.com' }, { label: 'Label phone', value: '' },
      { label: 'Label size', value: 'Big' }, { label: 'Label when', value: '2026-12-30 14:00 (Asia/Beirut)' }, { label: 'Label notes', value: 'the blue door\nsecond line' },
    ],
  })
  // The answer got lost on the way, and the widget sends the message again.
  expect(await say({ text: 'the blue door\nsecond line', clientMessageId })).toEqual(summary)
  expect(await mine.find('submissions')).toEqual([])

  const confirm = { command: 'confirm', clientMessageId: randomUUID() }
  expect(await say(confirm)).toMatchObject({ text: 'Sent.', action: { status: 'confirmed' } })
  expect(await say(confirm)).toMatchObject({ text: 'Sent.' })
  const saved = await mine.find('submissions')
  expect(saved).toHaveLength(1)
  expect(saved[0]).toMatchObject({
    action: id, actionName: 'Book a meeting', status: 'new', pageUrl: `${SITE}/contact`,
    data: { name: 'Sam Smith', email: 'sam@example.com', phone: '', size: 'Big', notes: 'the blue door\nsecond line' },
    deliveries: [{ kind: 'email', status: 'pending', tries: 0 }],
  })
  expect((saved[0].fieldLabels as { name: string }[]).map(({ name }) => name)).toEqual(['name', 'email', 'phone', 'size', 'when', 'notes'])
})

it('keeps details out of the messages and the log', async () => {
  await make({ fields: [field('name', 'text'), field('email', 'email')] })
  log.mockClear()
  const say = visitor()
  for (const text of ['book a meeting', 'Samantha', 'wrong@', 'how much does it cost?', 'secret@example.com', 'my number is wrong']) await say(text)
  await say({ command: 'confirm' })
  const messages = await mine.find('messages', { sort: 'id' })
  const typed = messages.filter(({ role }) => role === 'visitor').map(({ text }) => text)
  expect(typed).toEqual(['book a meeting', '[detail]', '[detail]', 'how much does it cost?', '[detail]', '[detail]', 'confirm'])
  for (const text of [JSON.stringify(messages), JSON.stringify(log.mock.calls)]) expect(text).not.toMatch(/Samantha|secret@|wrong@/)
  // What was typed is gone from the memory of the conversation, except the name and email it may offer again.
  const [{ state }] = await mine.find('conversations')
  expect(state).toMatchObject({ name: 'Samantha', email: 'secret@example.com' })
  expect(state).not.toHaveProperty('action')
})

it('stops on "cancel", keeps nothing, and goes on chatting', async () => {
  await make()
  for (const stop of ['cancel', { command: 'cancel' }]) {
    const say = visitor()
    await say('book a meeting')
    await say('Sam')
    expect(await say(stop)).toMatchObject({ action: { status: 'cancelled' }, text: 'Cancelled. Nothing was sent.' })
    expect(await say('how much does it cost')).toMatchObject({ outcome: 'answered' })
  }
  expect(await mine.find('submissions')).toEqual([])
})

it('goes straight to the end when an action asks for nothing', async () => {
  await make({ fields: [], results: [{ blockType: 'link', label: 'Calendar', url: 'https://cal.com/me' }] })
  expect(await visitor()('book a meeting')).toMatchObject({ text: 'Sent.', action: { status: 'confirmed' }, link: { url: 'https://cal.com/me', label: 'Calendar' } })
  expect(await mine.find('submissions')).toEqual([])
})

it('allows five requests an hour, and refuses a script that fills in the hidden field', async () => {
  await make({ fields: [field('name', 'text')] })
  const request = async (address: string) => {
    const say = visitor(address)
    await say('book a meeting')
    await say('Sam')
    return { say, sent: await say({ command: 'confirm' }) }
  }
  // Twenty messages a minute is another limit, so its clock moves on between requests.
  const now = Math.floor(Date.now() / 3_600_000) * 3_600_000
  const clock = vi.spyOn(Date, 'now')
  for (let i = 0; i < SUBMISSIONS_PER_VISITOR; i++) {
    clock.mockReturnValue(now + i * 60_000)
    expect((await request('10.8.0.1')).sent.status).toBe(200)
  }
  clock.mockReturnValue(now + 10 * 60_000)
  const { say, sent } = await request('10.8.0.1')
  expect(sent).toMatchObject({ status: 429, error: { message: expect.stringContaining('Nothing was sent') } })
  expect(sent.headers.get('retry-after')).toBe('3600')
  expect(await mine.find('submissions')).toHaveLength(SUBMISSIONS_PER_VISITOR)
  expect((await request('10.8.0.2')).sent.status).toBe(200)
  // Nothing is lost: the same visitor can send it an hour later.
  clock.mockReturnValue(now + 3_600_000)
  expect(await say({ command: 'confirm' })).toMatchObject({ status: 200, text: 'Sent.' })
  clock.mockRestore()

  const script = visitor()
  await script('book a meeting')
  await script('Sam')
  expect((await script({ command: 'confirm', website: 'https://spam.example' })).status).toBe(400)
  expect(await mine.find('submissions')).toHaveLength(SUBMISSIONS_PER_VISITOR + 2)
})
