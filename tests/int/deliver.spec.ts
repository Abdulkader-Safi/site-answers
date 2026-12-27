import { randomUUID } from 'node:crypto'
import type { LookupFunction } from 'node:net'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

// Before the config is read, because the mail settings are read then.
const { SMTP, target } = vi.hoisted(() => {
  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: '54026', EMAIL_FROM: 'bot@example.com' })
  return { SMTP: 54026, target: { port: 0 } }
})
// The real sending, with the public address led to a server in this test.
vi.mock('@/lib/safeFetch', async (original) => {
  const real = await original<typeof import('@/lib/safeFetch')>()
  const lookup: LookupFunction = (_, options, done) => (options.all ? done(null, [{ address: '127.0.0.1', family: 4 }]) : done(null, '127.0.0.1', 4))
  const send: typeof real.send = (url, request) => {
    if (url.hostname === 'localhost') return real.send(url, request)
    return real.send(new URL(`http://${url.hostname}:${target.port}${url.pathname}${url.search}`), request, { lookup, timeout: 2000 })
  }
  return { ...real, send }
})

import { POST } from '@/app/v1/chat/route'
import { WAITS } from '@/jobs/deliver'
import { forProject } from '@/lib/forProject'
import type { Project } from '@/payload-types'
import { api, PASSWORD, payload, signIn } from './api'
import { apiServer, mailServer } from './standins'

const SITE = 'https://a.example.com'
let project: Project
let mine: ReturnType<typeof forProject>
let admin: string
let editor: string
let mail: Awaited<ReturnType<typeof mailServer>>
let form: Awaited<ReturnType<typeof apiServer>>
let calls = 0
const log = vi.spyOn(console, 'log').mockImplementation(() => {})
const errors = vi.spyOn(payload.logger, 'error')

const email = { blockType: 'email', subject: 'New request', replyTo: 'email' }
const contact = {
  blockType: 'api', url: 'https://forms.example.com/api/contact', headers: [{ name: 'X-Key', value: 'top-secret', secret: true }, { name: 'X-Plain', value: 'yes', secret: false }],
}
const make = async (results: object[], more = {}) => {
  const { status, body } = await api('POST', '/actions', { token: admin, body: {
    project: project.id, name: 'Start a project', phrases: ['start a project'], successText: 'Sent.', results,
    fields: [
      { name: 'name', label: 'Name', prompt: 'Name?', type: 'text' }, { name: 'email', label: 'Email', prompt: 'Email?', type: 'email' },
      { name: 'notes', label: 'Notes', prompt: 'Notes?', type: 'longtext', required: false },
    ],
    ...more,
  } })
  expect(status, JSON.stringify(body)).toBe(201)
  return body.doc.id as number
}
/** A visitor who goes through the whole action. */
const request = async (...details: string[]) => {
  const conversationToken = randomUUID()
  const address = `10.7.0.${++calls}`
  const say = async (turn: object) => {
    const response = await POST(new Request('http://bot/v1/chat', {
      method: 'POST', headers: { origin: SITE, 'x-forwarded-for': address },
      body: JSON.stringify({ key: project.publicKey, conversationToken, clientMessageId: randomUUID(), pageUrl: `${SITE}/contact`, ...turn }),
    }))
    return response.json()
  }
  for (const text of ['start a project', ...details]) await say({ text })
  const body = await say({ command: 'confirm' })
  expect(Object.keys(body)).toEqual(['conversationToken', 'messages'])
  return body.messages[0]
}
const deliveries = async () => (await mine.find('submissions', { trash: true })).flatMap((one) => one.deliveries ?? [])
const settled = (statuses: string[], tries?: number) => vi.waitFor(async () => {
  const found = await deliveries()
  expect(found.map(({ status }) => status)).toEqual(statuses)
  if (!tries) return
  expect(Math.max(...found.map((one) => one.tries))).toBe(tries)
  // They do not finish at the same time, and one that was not tried yet is "pending" too.
  for (const one of found) if (one.status !== 'sent') expect(one.tries).toBe(tries)
}, 5000)
/** The clock moves on, and the timer finds what is due. */
const later = async (minutes: number) => {
  const { docs } = await payload.find({ collection: 'payload-jobs', pagination: false, depth: 0 })
  for (const { id, waitUntil } of docs) {
    if (waitUntil && new Date(waitUntil).getTime() <= Date.now() + minutes * 60_000 + 1000) await payload.db.updateOne({ collection: 'payload-jobs', id, data: { waitUntil: new Date(0).toISOString() } })
  }
  await payload.jobs.run()
}

beforeAll(async () => {
  form = await apiServer()
  target.port = form.port
  mail = await mailServer(SMTP)
})
beforeEach(async () => {
  for (const collection of ['submissions', 'messages', 'conversations'] as const) await payload.db.deleteMany({ collection, where: {} })
  await payload.delete({ collection: 'payload-jobs', where: {} })
  for (const collection of ['actions', 'users', 'projects'] as const) await payload.delete({ collection, where: {} })
  project = await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a', allowedOrigins: [{ origin: SITE }], notifyEmails: [{ email: 'owner@example.com' }] } as never })
  mine = forProject(payload, project.id)
  await payload.create({ collection: 'users', data: { name: 'First', email: 'admin@example.com', password: PASSWORD, role: 'admin' } })
  await payload.create({ collection: 'users', data: { name: 'E', email: 'e@example.com', password: PASSWORD, role: 'editor', projects: [{ project: project.id }] } })
  admin = await signIn('admin@example.com')
  editor = await signIn('e@example.com')
  mail.mails.length = form.calls.length = 0
  form.state.status = 201
  mail.state.refuse = false
  errors.mockClear()
})
afterAll(async () => {
  await mail.close()
  await form.close()
  await payload.destroy()
})

it('sends an email that can be answered, and that nobody can add a header to', async () => {
  await make([{ ...email, subject: 'New request' }])
  await request('Sam', 'sam@example.com', 'hello\r\nBcc: everyone@example.com\r\n.\r\nMAIL FROM:<x@example.com>')
  await settled(['sent'])
  expect(mail.mails).toHaveLength(1)
  const [{ to, raw }] = mail.mails
  expect(to).toEqual(['owner@example.com'])
  const [head, text] = raw.split('\n\n', 2)
  expect(head).toMatch(/^Reply-To: sam@example\.com$/m)
  expect(head).toMatch(/^Subject: New request$/m)
  expect(head).not.toMatch(/bcc|everyone/i)
  expect(raw).toContain('Name: Sam')
  expect(raw).toContain('/admin/collections/submissions/')
  expect(text).toContain('Start a project, A')
})

it('fills a request for any API, a form and the form builder of Payload', async () => {
  const typed = '"},"admin":true,"x":{"'
  await make([
    { ...contact, mapping: [{ field: 'name', target: 'full_name' }] },
    { ...contact, method: 'PUT', bodyType: 'form', url: 'https://forms.example.com/laravel?x=1' },
    { ...contact, preset: 'payload', formId: '7', url: 'https://forms.example.com/api/form-submissions' },
  ])
  await request(typed, 'sam@example.com', 'skip')
  await settled(['sent', 'sent', 'sent'])
  const by = (path: string) => form.calls.find((call) => call.path === path)!
  expect(JSON.parse(by('/api/contact').body)).toEqual({ full_name: typed, email: 'sam@example.com' })
  expect(by('/api/contact').headers).toMatchObject({ 'x-key': 'top-secret', 'x-plain': 'yes', accept: 'application/json', 'content-type': 'application/json' })
  const laravel = by('/laravel?x=1')
  expect(laravel.method).toBe('PUT')
  expect(laravel.headers['content-type']).toBe('application/x-www-form-urlencoded')
  expect(Object.fromEntries(new URLSearchParams(laravel.body))).toEqual({ name: typed, email: 'sam@example.com' })
  expect(JSON.parse(by('/api/form-submissions').body)).toEqual({ form: 7, submissionData: [{ field: 'name', value: typed }, { field: 'email', value: 'sam@example.com' }] })
  expect(new Set(form.calls.map(({ headers }) => headers['idempotency-key'])).size).toBe(3)
})

it('loses nothing while the mail server and the API are down, and repeats only what failed', async () => {
  await make([email, contact])
  await mail.close()
  form.state.status = 503
  expect(await request('Sam', 'sam@example.com', 'skip')).toMatchObject({ text: 'Sent.' })
  await settled(['pending', 'pending'], 1)
  expect(await deliveries()).toMatchObject([{ lastError: 'The mail server could not be reached.' }, { lastError: 'The API answered with 503.' }])
  // Not before its time.
  await later(0)
  expect(form.calls).toHaveLength(1)
  form.state.status = 200
  await later(WAITS[0])
  await settled(['pending', 'sent'], 2)
  mail = await mailServer(SMTP)
  await later(WAITS[1])
  await settled(['sent', 'sent'], 3)
  expect(mail.mails).toHaveLength(1)
  expect(form.calls).toHaveLength(2)
  expect(form.calls[0].headers['idempotency-key']).toBe(form.calls[1].headers['idempotency-key'])
  await later(1000)
  expect([mail.mails.length, form.calls.length]).toEqual([1, 2])
  expect((await payload.count({ collection: 'payload-jobs' })).totalDocs).toBe(0)
})

it('gives up after five tries, and sends again when someone asks', async () => {
  await make([email, contact])
  form.state.status = 500
  await request('Sam', 'sam@example.com', 'skip')
  await settled(['sent', 'pending'], 1)
  for (const wait of WAITS) await later(wait)
  await settled(['sent', 'failed'], 5)
  await later(1000)
  expect(form.calls).toHaveLength(5)
  const [{ id }] = await mine.find('submissions')
  form.state.status = 200
  expect((await api('POST', `/submissions/${id}/resend`)).status).toBe(401)
  expect((await api('POST', `/submissions/${id}/resend`, { token: editor })).body).toEqual({ sending: 1 })
  await settled(['sent', 'sent'])
  expect((await api('POST', `/submissions/${id}/resend`, { token: editor })).body).toEqual({ sending: 0 })
  expect([mail.mails.length, form.calls.length]).toEqual([1, 6])
  expect((await api('PATCH', `/submissions/${id}`, { token: editor, body: { status: 'replied' } })).status).toBe(200)
  await settled(['sent', 'sent'])
})

it('does not repeat a request that was refused, and keeps details out of errors and logs', async () => {
  await make([email, contact])
  mail.state.refuse = true
  form.state.status = 422
  log.mockClear()
  await request('Samantha', 'private@example.com', 'skip')
  await settled(['pending', 'failed'], 1)
  const found = await deliveries()
  expect(found).toMatchObject([{ lastError: 'The mail server refused the email (550).' }, { lastError: 'The API answered with 422.' }])
  const jobs = await payload.find({ collection: 'payload-jobs', pagination: false })
  expect(JSON.stringify([found, jobs.docs, log.mock.calls, errors.mock.calls])).not.toMatch(/Samantha|private@|owner@|top-secret/)
  for (const status of [302, 404]) {
    form.state.status = status
    await request('Sam', 'sam@example.com', 'skip')
    await vi.waitFor(async () => expect((await deliveries()).some(({ lastError }) => lastError === `The API answered with ${status}.`)).toBe(true))
  }
  expect(form.calls.map(({ path }) => path)).toEqual(['/api/contact', '/api/contact', '/api/contact'])
})

it('never sends to this machine, and says so when a result was removed', async () => {
  const id = await make([{ ...contact, url: 'https://localhost/x' }])
  await request('Sam', 'sam@example.com', 'skip')
  await settled(['pending'], 1)
  expect((await deliveries())[0].lastError).toBe('That address is not on the public internet.')
  await payload.delete({ collection: 'actions', id })
  await later(WAITS[0])
  await settled(['failed'], 2)
  expect((await deliveries())[0].lastError).toBe('This result was removed from the action.')
  for (const url of ['https://127.0.0.1/x', 'https://example.com:8080/x', 'https://me:pw@example.com/x']) {
    expect((await api('POST', '/actions', { token: admin, body: { project: project.id, name: 'x', successText: 'x', results: [{ ...contact, url }], fields: [{ label: 'Name', prompt: 'Name?' }] } })).status, url).toBe(400)
  }
})

it('opens a calendar link with the name and email filled in, and stores neither with the message', async () => {
  await make([email, { blockType: 'link', label: 'Pick a time', url: 'https://cal.com/me/call?name={{name}}&email={{ email }}' }])
  const reply = await request('Sam & Co', 'sam+x@example.com', 'skip')
  expect(reply.link).toEqual({ label: 'Pick a time', url: 'https://cal.com/me/call?name=Sam%20%26%20Co&email=sam%2Bx%40example.com' })
  await settled(['sent'])
  expect(JSON.stringify(await mine.find('messages'))).not.toMatch(/sam\+x|sam%2B|Sam/)
})

it('sends a test with made-up details, and saves nothing', async () => {
  const id = await make([email, contact, { blockType: 'link', label: 'L', url: 'https://cal.com/me' }])
  form.state.status = 403
  expect((await api('POST', `/actions/${id}/test`)).status).toBe(401)
  const { status, body } = await api('POST', `/actions/${id}/test`, { token: editor })
  expect(status).toBe(200)
  expect(body).toEqual({ results: [{ kind: 'email', error: null }, { kind: 'api', error: 'The API answered with 403.' }] })
  expect(mail.mails[0].raw).toMatch(/^Subject: Test: New request$/m)
  expect(form.calls[0].headers['x-key']).toBe('top-secret')
  expect(await mine.find('submissions')).toEqual([])
  const other = await payload.create({ collection: 'projects', data: { name: 'B', slug: 'b' } as never })
  const theirs = await forProject(payload, other.id).create('actions', { name: 'x', successText: 'x', results: [{ blockType: 'link', label: 'L', url: 'https://x.com' }] })
  expect((await api('POST', `/actions/${theirs.id}/test`, { token: editor })).status).toBe(404)
})
