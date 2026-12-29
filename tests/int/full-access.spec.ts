import type { Client } from '@modelcontextprotocol/client'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { forProject } from '@/lib/forProject'
import { PASSWORD, payload } from './api'
import { closeAll, connect, run, tokensFor } from './mcpClient'

const SECRET = 'zanzibar'
let a: number
let b: number
let editor: number
let full: Client
let boss: Client
const inA = () => forProject(payload, a)
const inB = () => forProject(payload, b)
const link = { blockType: 'link', label: 'Pick a time', url: 'https://cal.example.com/call' }
const book = { name: 'Book a call', priority: 0, phrases: ['book a call'], results: [link], successText: 'Pick a time.' }
const now = () => new Date().toISOString()

/** A chat with one message, and a request that came from it. */
async function visit(project: number, word: string) {
  const mine = forProject(payload, project)
  const conversation = (await mine.create('conversations', { visitorToken: word, lastMessageAt: now() })).id
  const message = (await mine.create('messages', { conversation, clientMessageId: 'x', role: 'visitor', text: `hello ${word}` })).id
  const submission = (await mine.create('submissions', { actionName: word, conversation, fieldLabels: [{ name: 'email', label: 'Email' }], data: { email: `${word}@example.com` } })).id
  return { conversation, message, submission }
}

beforeAll(async () => {
  for (const collection of ['missed-questions', 'submissions', 'messages', 'conversations', 'entries', 'actions', 'sources', 'users', 'oauth-clients', 'projects'] as const) await payload.delete({ collection, where: {}, trash: true })
  const project = async (name: string) => (await payload.create({ collection: 'projects', data: { name, slug: name.toLowerCase(), allowedOrigins: [{ origin: `https://${name.toLowerCase()}.example.com` }] } as never })).id
  a = await project('Bakery')
  b = await project('Garage')
  const user = async (name: string, role: 'admin' | 'editor') =>
    (await payload.create({ collection: 'users', data: { name, email: `${name}@example.com`, password: PASSWORD, role, projects: role === 'editor' ? [{ project: a }] : [] } })).id
  const admin = await user('admin', 'admin')
  editor = await user('editor', 'editor')
  full = await connect((await tokensFor(editor, false, true)).access_token)
  boss = await connect((await tokensFor(admin, false, true)).access_token)
})
afterAll(async () => {
  await closeAll()
  await payload.destroy()
})

it('lists the extra tools only with the right, and from the next call when it is given or taken', async () => {
  const names = async (client: Client) => (await client.listTools()).tools.map(({ name }) => name).sort()
  const more = ['updateProjects', 'findActions', 'createActions', 'updateActions', 'createSources', 'updateSources', 'findConversations', 'updateConversations', 'findMessages', 'findSubmissions', 'updateSubmissions', 'testAction', 'resendRequest', 'weeklyNumbers']
  const usual = ['findProjects', 'findEntries', 'createEntries', 'updateEntries', 'findMissedQuestions', 'updateMissedQuestions', 'findSources', 'testQuestion', 'runImport']
  expect(await names(full)).toEqual([...usual, ...more].sort())
  expect(await names(boss)).toEqual([...usual, ...more, 'createProject'].sort())

  const plain = await connect((await tokensFor(editor, true)).access_token)
  expect(await names(plain)).toEqual([...usual].sort())
  const { docs } = await payload.find({ collection: 'connections', where: { canPublish: { equals: true } } })
  await payload.update({ collection: 'connections', id: docs[0].id, data: { fullAccess: true } })
  expect(await names(plain)).toContain('findSubmissions')
  await payload.update({ collection: 'connections', id: docs[0].id, data: { fullAccess: false } })
  expect((await plain.callTool({ name: 'findSubmissions', arguments: {} }).then(({ isError }) => isError, () => true))).toBe(true)
})

it('makes an action that visitors can use at once, and changes it', async () => {
  const { id, error } = await run(full, 'createActions', { project: a, ...book })
  expect(error).toBeUndefined()
  expect(await run(full, 'testQuestion', { project: a, question: 'can i book a call', drafts: false })).toMatchObject({ outcome: 'action', startsAction: 'Book a call' })
  expect((await run(full, 'findActions', { id })).docs).toMatchObject([{ ...book, results: [link] }])
  await run(full, 'updateActions', { id, enabled: false })
  expect(await inA().get('actions', id)).toMatchObject({ ...book, results: [link], enabled: false })
  expect((await run(full, 'createActions', { project: a, ...book, results: [{ ...link, url: 'javascript:alert(1)' }] })).error).toBeTruthy()
  // An entry offers it as a button, and shows it whole.
  const entry = (await inA().create('entries', { title: 'T', answer: 'x', action: id })).id
  expect((await run(full, 'findEntries', { id: entry, draft: true, depth: 1 })).docs).toMatchObject([{ action: { name: 'Book a call' } }])
})

it('never shows a secret header, or sends it to a new address', async () => {
  const api = (url: string, headers: object[]) => ({ blockType: 'api', url, method: 'POST', bodyType: 'json', preset: 'generic', headers })
  const fields = [{ label: 'Name', type: 'text', prompt: 'Your name?' }]
  // As in the dashboard, only an admin can add this.
  expect((await run(full, 'createActions', { project: a, ...book, fields, results: [api('https://api.example.com/x', [])] })).error).toContain('Only an admin')
  const made = await run(boss, 'createActions', { project: a, ...book, enabled: false, fields, results: [api('https://api.example.com/x', [{ name: 'X-Key', value: SECRET, secret: true }])] })
  expect(made.error).toBeUndefined()
  const [{ results }] = (await run(boss, 'findActions', { id: made.id })).docs
  expect(JSON.stringify([made, results])).not.toContain(SECRET)
  const { id: _, ...row } = results[0]
  for (const moved of [{ ...results[0], url: 'https://evil.example.com/x' }, { ...row, url: 'https://evil.example.com/x' }]) {
    expect((await run(boss, 'updateActions', { id: made.id, results: [moved] })).error).toContain('saved secret')
  }
  expect((await run(boss, 'updateActions', { id: made.id, results: [{ ...results[0], bodyType: 'form' }] })).error).toBeUndefined()
  expect((await inA().get('actions', made.id))?.secrets).toMatchObject({ [results[0].headers[0].id]: expect.any(String) })
})

it('changes settings of a project, and leaves the rest as it was', async () => {
  const before = await payload.findByID({ collection: 'projects', id: a, depth: 0 })
  expect((await run(full, 'updateProjects', { id: a, subtitle: 'Ask me', notifyEmails: [{ email: 'to@example.com' }], publicKey: 'pk_mine' })).error).toBeUndefined()
  const after = await payload.findByID({ collection: 'projects', id: a, depth: 0 })
  expect(after).toMatchObject({ subtitle: 'Ask me', notifyEmails: [{ email: 'to@example.com' }], name: before.name, publicKey: before.publicKey, theme: before.theme, smallTalk: before.smallTalk, allowedOrigins: before.allowedOrigins })
  expect((await run(full, 'findProjects', { id: a })).docs).toMatchObject([{ notifyEmails: [{ email: 'to@example.com' }] }])
  expect((await run(full, 'updateProjects', { id: a, theme: { ...before.theme, accent: 'red;}' } })).error).toBeTruthy()

  const made = await run(boss, 'createProject', { name: 'Shop', slug: 'shop' })
  expect(await payload.findByID({ collection: 'projects', id: made.id })).toMatchObject({ name: 'Shop', status: 'active', publicKey: expect.stringMatching(/^pk_/) })
  expect((await run(boss, 'createProject', { name: 'Shop', slug: 'shop' })).error).toBeTruthy()
  await payload.delete({ collection: 'projects', id: made.id })
})

it('adds and changes a source', async () => {
  const { id, error } = await run(full, 'createSources', { project: a, sitemapUrl: 'https://bakery.example.com/sitemap.xml', enabled: false })
  expect(error).toBeUndefined()
  await run(full, 'updateSources', { id, includePaths: ['/blog'], lastResult: { status: 'made up' } })
  expect(await inA().get('sources', id)).toMatchObject({ includePaths: ['/blog'], lastResult: null, enabled: false })
  expect((await run(full, 'createSources', { project: a, sitemapUrl: 'https://other.example.com/sitemap.xml' })).error).toBeTruthy()
})

it('reads chats and requests, and changes only their status and archive', async () => {
  const { conversation, submission } = await visit(a, 'ann')
  expect((await run(full, 'findConversations', { where: JSON.stringify({ project: { equals: a } }) })).docs).toMatchObject([{ id: conversation }])
  expect(JSON.stringify(await run(full, 'findConversations', { id: conversation }))).not.toMatch(/visitorToken|"state"/)
  expect((await run(full, 'findMessages', { where: JSON.stringify({ conversation: { equals: conversation } }), sort: 'createdAt' })).docs).toMatchObject([{ role: 'visitor', text: 'hello ann' }])
  expect((await run(full, 'findSubmissions', { where: JSON.stringify({ status: { equals: 'new' } }) })).docs).toMatchObject([{ id: submission, data: { email: 'ann@example.com' } }])

  await run(full, 'updateSubmissions', { id: submission, status: 'replied', data: { email: 'planted@example.com' } })
  expect(await inA().get('submissions', submission)).toMatchObject({ status: 'replied', data: { email: 'ann@example.com' } })
  expect(await run(full, 'resendRequest', { request: submission })).toEqual({ sending: 0 })
  expect((await run(full, 'weeklyNumbers', { project: a })).weeks[0]).toMatchObject({ conversations: 1, requests: 1 })

  await run(full, 'updateConversations', { id: conversation, deletedAt: now() })
  await run(full, 'updateSubmissions', { id: submission, deletedAt: now() })
  // Archived, so a person can bring it back.
  expect(await inA().find('conversations')).toEqual([])
  expect(await inA().find('conversations', { trash: true })).toHaveLength(1)
  expect(await inA().find('submissions', { trash: true })).toHaveLength(1)
})

it('tests an action, and says what failed', async () => {
  const { id } = await run(full, 'createActions', { project: a, ...book, enabled: false, fields: [{ label: 'Email', type: 'email', prompt: 'Your email?' }], results: [{ blockType: 'email', subject: 'Hi', to: [{ email: 'to@example.com' }] }] })
  // There is no mail server in the tests.
  expect(await run(full, 'testAction', { action: id })).toMatchObject({ results: [{ kind: 'email', error: expect.any(String) }] })
})

it('changes one at a time', async () => {
  const where = '{"id":{"exists":true}}'
  for (const [name, change] of [['updateActions', { enabled: false }], ['updateProjects', { status: 'paused' }], ['updateSources', { enabled: true }], ['updateSubmissions', { status: 'closed' }], ['updateConversations', { deletedAt: now() }]] as const) {
    expect((await run(boss, name, { where, ...change })).error, name).toContain('Change one at a time')
  }
})

it('reaches nothing of another project with full access', async () => {
  const theirs = await visit(b, SECRET)
  const action = (await inB().create('actions', { ...book, name: SECRET } as never)).id
  const source = (await payload.db.create({ collection: 'sources', data: { project: b, sitemapUrl: `https://${SECRET}.example.com/sitemap.xml` } })).id as number
  const all = async () => JSON.stringify([await payload.findByID({ collection: 'projects', id: b, depth: 0 }), ...(await Promise.all((['conversations', 'messages', 'submissions', 'actions', 'sources'] as const).map((slug) => inB().find(slug, { trash: true }))))])
  const before = await all()

  for (const [name, id] of [['findProjects', b], ['findConversations', theirs.conversation], ['findMessages', theirs.message], ['findSubmissions', theirs.submission], ['findActions', action], ['findSources', source]] as const) {
    for (const more of [{}, { where: '{"id":{"exists":true}}' }, { where: `{"or":[{"project":{"equals":${b}}},{"id":{"exists":true}}]}` }]) {
      expect(JSON.stringify(await run(full, name, { limit: 100, depth: 3, trash: true, ...more })), name).not.toMatch(new RegExp(`${SECRET}|garage`, 'i'))
    }
    const answer = JSON.stringify(await run(full, name, { id }))
    expect(answer.replaceAll(String(id), '#'), name).toBe(JSON.stringify(await run(full, name, { id: 999999 })).replaceAll('999999', '#'))
  }
  for (const [name, id, change] of [
    ['updateProjects', b, { subtitle: 'x' }], ['updateConversations', theirs.conversation, { deletedAt: now() }], ['updateSubmissions', theirs.submission, { status: 'closed' }],
    ['updateActions', action, { enabled: false }], ['updateSources', source, { enabled: false }],
  ] as const) expect((await run(full, name, { id, ...change })).error, name).toBeTruthy()
  for (const [name, args] of [['testAction', { action }], ['resendRequest', { request: theirs.submission }], ['weeklyNumbers', { project: b }]] as const) {
    const { error } = await run(full, name, args)
    expect(error, name).toBeTruthy()
    expect(error, name).toBe((await run(full, name, Object.fromEntries(Object.keys(args).map((key) => [key, 999999])))).error)
  }
  // Nothing of ours is put there, moved there, or tied to theirs.
  expect((await run(full, 'createActions', { project: b, ...book })).error).toBeTruthy()
  expect((await run(full, 'createSources', { project: b, sitemapUrl: 'https://garage.example.com/sitemap.xml' })).error).toBeTruthy()
  const ours = (await run(full, 'createActions', { project: a, ...book })).id
  await run(full, 'updateActions', { id: ours, project: b })
  expect((await inA().get('actions', ours))?.name).toBe('Book a call')
  expect((await run(full, 'updateProjects', { id: a, contactAction: action })).error).toBeTruthy()
  expect(await all()).toBe(before)
})

it('gives nothing of logins or connections, also with full access', async () => {
  await visit(a, 'ben')
  for (const name of ['findProjects', 'findEntries', 'findActions', 'findConversations', 'findMessages', 'findSubmissions', 'findSources']) {
    expect(JSON.stringify(await run(boss, name, { limit: 100, depth: 5, trash: true })), name).not.toMatch(/hash|salt|editor@|admin@|visitorToken|"secrets"/)
  }
})
