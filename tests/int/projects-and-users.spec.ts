import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { api, PASSWORD, payload, signIn } from './api'

let admin: string
let editor: string
let editorId: number
let a: { id: number; publicKey: string }
let b: { id: number; publicKey: string }

beforeAll(async () => {
  await payload.delete({ collection: 'users', where: {} })
  await payload.delete({ collection: 'projects', where: {} })
  // The setup screen asks for no role. The first account becomes the admin.
  const first = await api('POST', '/users/first-register', {
    body: { name: 'Admin', email: 'admin@example.com', password: PASSWORD, role: 'editor' },
  })
  expect(first.body.user.role).toBe('admin')
  admin = first.body.token
  a = (await api('POST', '/projects', { token: admin, body: { name: 'A', slug: 'a' } })).body.doc
  b = (await api('POST', '/projects', { token: admin, body: { name: 'B', slug: 'b' } })).body.doc
  const made = await api('POST', '/users', {
    token: admin,
    body: { name: 'Editor', email: 'editor@example.com', password: PASSWORD, role: 'editor', projects: [{ project: a.id }] },
  })
  editorId = made.body.doc.id
  editor = await signIn('editor@example.com')
})
afterAll(() => payload.destroy())

describe('projects', () => {
  it('get their own key, whatever was sent', async () => {
    expect(a.publicKey).toMatch(/^pk_[\w-]{24}$/)
    expect(a.publicKey).not.toBe(b.publicKey)
    const { body } = await api('PATCH', `/projects/${a.id}`, { token: admin, body: { publicKey: 'pk_mine' } })
    expect(body.doc.publicKey).toBe(a.publicKey)
  })

  it('keep the time of the last save, so the dashboard does not say that somebody else changed them', async () => {
    const { body } = await api('PATCH', `/projects/${a.id}`, { token: editor, body: { subtitle: 'Hello' } })
    const stored = async () => (await payload.findByID({ collection: 'projects', id: a.id })).updatedAt
    expect(await stored()).toBe(body.doc.updatedAt)
    const entry = { project: a.id, title: 'Prices', questions: [{ question: 'What does it cost?' }], answer: 'Ask us.', _status: 'published' }
    expect((await api('POST', '/entries', { token: editor, body: entry })).status).toBe(201)
    expect(await stored()).toBe(body.doc.updatedAt)
  })

  it('can have the key replaced, by their own people only', async () => {
    const replaced = await api('POST', `/projects/${a.id}/replace-key`, { token: editor })
    expect(replaced.body.publicKey).toMatch(/^pk_[\w-]{24}$/)
    expect(replaced.body.publicKey).not.toBe(a.publicKey)
    expect((await api('POST', `/projects/${b.id}/replace-key`, { token: editor })).status).toBe(404)
    expect((await api('POST', `/projects/${b.id}/replace-key`)).status).toBe(401)
    expect((await payload.findByID({ collection: 'projects', id: b.id })).publicKey).toBe(b.publicKey)
  })

  it('can be paused', async () => {
    const { body } = await api('PATCH', `/projects/${a.id}`, { token: editor, body: { status: 'paused' } })
    expect(body.doc.status).toBe('paused')
  })

  it.each([
    [{ allowedOrigins: [{ origin: 'https://example.com/' }] }],
    [{ allowedOrigins: [{ origin: 'javascript:alert(1)' }] }],
    [{ timezone: 'Mars/Base' }],
    [{ theme: { accent: 'red; } body { display: none' } }],
    [{ theme: { radius: 33 } }],
    [{ avatarUrl: 'javascript:alert(1)' }],
    [{ avatarUrl: 'data:text/html;base64,PHNjcmlwdD4=' }],
    [{ theme: { buttonImage: 'data:image/svg+xml,<svg onload="alert(1)"/>' } }],
    [{ theme: { buttonShows: 'text', buttonText: 'x'.repeat(41) } }],
    [{ slug: 'b' }],
  ])('refuse %j', async (body) => {
    expect((await api('PATCH', `/projects/${a.id}`, { token: admin, body })).status).toBe(400)
  })

  it('refuse a picture that would slow down the website', async () => {
    const save = async (letters: number) =>
      (await api('PATCH', `/projects/${a.id}`, { token: admin, body: { avatarUrl: `data:image/png;base64,${'A'.repeat(letters)}` } })).status
    expect([await save(100_000), await save(1_000)]).toEqual([400, 200])
  })

  it('are made and deleted by admins only', async () => {
    expect((await api('POST', '/projects', { token: editor, body: { name: 'C', slug: 'c' } })).status).toBe(403)
    expect((await api('DELETE', `/projects/${a.id}`, { token: editor })).status).toBe(403)
  })
})

describe('users', () => {
  it('cannot sign themselves up', async () => {
    const body = { name: 'X', email: 'x@example.com', password: PASSWORD, role: 'admin' }
    for (const token of [undefined, editor]) {
      expect((await api('POST', '/users', { token, body })).status).toBe(403)
      expect((await api('POST', '/users/first-register', { token, body })).status).toBe(403)
    }
  })

  it('cannot raise their own role or add projects to themselves', async () => {
    await api('PATCH', `/users/${editorId}`, {
      token: editor,
      body: { name: 'New name', role: 'admin', projects: [{ project: a.id }, { project: b.id }] },
    })
    const user = await payload.findByID({ collection: 'users', id: editorId, depth: 0 })
    expect(user).toMatchObject({ name: 'New name', role: 'editor' })
    expect(user.projects?.map((row) => row.project)).toEqual([a.id])
  })

  it('see only themselves, unless they are an admin', async () => {
    expect((await api('GET', '/users', { token: editor })).body.docs.map((u: { id: number }) => u.id)).toEqual([editorId])
    expect((await api('GET', '/users', { token: admin })).body.totalDocs).toBe(2)
  })

  it('can reset their password by email', async () => {
    const send = vi.spyOn(payload.email, 'sendEmail').mockResolvedValue(undefined)
    await api('POST', '/users/forgot-password', { body: { email: 'editor@example.com' } })
    const message = send.mock.calls[0][0] as { to: string; html: string }
    expect(message.to).toBe('editor@example.com')
    const token = message.html.match(/http:\/\/localhost:3000\/admin\/reset\/(\w+)/)?.[1]
    const reset = await api('POST', '/users/reset-password', { body: { token, password: 'another good one' } })
    expect(reset.status).toBe(200)
    expect((await api('POST', '/users/login', { body: { email: 'editor@example.com', password: PASSWORD } })).status).toBe(401)
  })
})
