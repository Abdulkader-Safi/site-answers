import config from '@payload-config'
import { handleEndpoints } from 'payload'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import { GET as serverInfo } from '@/app/.well-known/oauth-authorization-server/route'
import { GET as resourceInfo } from '@/app/.well-known/oauth-protected-resource/[[...path]]/route'
import { POST as REGISTER } from '@/app/oauth/register/route'
import { POST as REVOKE } from '@/app/oauth/revoke/route'
import { POST as TOKEN } from '@/app/oauth/token/route'
import { forProject } from '@/lib/forProject'
import { checkRequest } from '@/lib/oauth/authorize'
import { findClient, redirectMatches } from '@/lib/oauth/clients'
import { callerOf, forgetOld } from '@/lib/oauth/tokens'
import { mcp } from '@/mcp/server'
import { api, PASSWORD, payload, signIn } from './api'
import { closeAll, connect, post, REDIRECT, run, tokensFor, withCode } from './mcpClient'

const headers = new Headers()
let admin: number
let editor: number
let a: number

beforeAll(async () => {
  for (const collection of ['entries', 'users', 'oauth-clients', 'projects'] as const) await payload.delete({ collection, where: {} })
  a = (await payload.create({ collection: 'projects', data: { name: 'A', slug: 'a' } as never })).id
  await payload.create({ collection: 'projects', data: { name: 'B', slug: 'b' } as never })
  await forProject(payload, a).create('entries', { title: 'Price', answer: '10' })
  const user = async (name: string, role: 'admin' | 'editor', projects: { project: number }[]) =>
    (await payload.create({ collection: 'users', data: { name, email: `${name}@example.com`, password: PASSWORD, role, projects } })).id
  admin = await user('admin', 'admin', [])
  editor = await user('editor', 'editor', [{ project: a }])
})
beforeEach(async () => {
  vi.useRealTimers()
  await closeAll()
  await payload.delete({ collection: 'oauth-codes', where: {} })
  await payload.delete({ collection: 'connections', where: {} })
})
afterAll(() => payload.destroy())

const works = async (token: string) => Boolean(await callerOf(payload, token))
const later = (ms: number) => vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + ms })

it('says where to sign in, and lets an app introduce itself', async () => {
  expect(await serverInfo().json()).toMatchObject({ issuer: 'http://localhost:3000', authorization_endpoint: 'http://localhost:3000/oauth/authorize' })
  const resource = (path?: string[]) => resourceInfo(new Request('http://bot/'), { params: Promise.resolve({ path }) })
  for (const path of [undefined, ['mcp']]) expect(await (await resource(path)).json()).toMatchObject({ resource: 'http://localhost:3000/mcp' })
  expect((await resource(['other'])).status).toBe(404)

  const good = await post(REGISTER, JSON.stringify({ client_name: 'Good \u202eapp\n', redirect_uris: [REDIRECT, 'http://localhost:9000/cb'] }))
  expect(good).toMatchObject({ status: 201, body: { client_name: 'Good app', token_endpoint_auth_method: 'none' } })
  for (const uris of [[], undefined, REDIRECT, ['http://app.example.com/cb'], [`${REDIRECT}#x`], ['javascript:alert(1)'], [REDIRECT, 5], Array(21).fill(REDIRECT)]) {
    expect((await post(REGISTER, JSON.stringify({ redirect_uris: uris }))).status, JSON.stringify(uris)).toBe(400)
  }
  for (const body of ['', 'nope', '[]', 'null', JSON.stringify({ redirect_uris: [REDIRECT], x: 'a'.repeat(70_000) })]) expect((await post(REGISTER, body)).status).toBe(400)
})

it('sends someone back only to an address the app gave before', async () => {
  const { client_id } = await withCode(editor)
  const good = { client_id, redirect_uri: REDIRECT, response_type: 'code', code_challenge_method: 'S256', code_challenge: 'x'.repeat(43) }
  const check = (changes: Record<string, string>) => checkRequest(payload, new URLSearchParams({ ...good, ...changes }), headers)
  expect(await check({})).toBeTruthy()
  expect(await check({ resource: 'http://localhost:3000/mcp/' })).toBeTruthy()
  for (const bad of <Record<string, string>[]>[
    { client_id: 'other' }, { client_id: '' }, { redirect_uri: 'https://app.example.com/callback' }, { redirect_uri: 'https://evil.example.com/' }, { response_type: 'token' },
    { code_challenge: 'short' }, { code_challenge_method: 'plain' }, { resource: 'https://other.example.com/mcp' }, { resource: '' },
  ]) expect(await check(bad), JSON.stringify(bad)).toBeNull()
  const twice = new URLSearchParams(good)
  twice.append('redirect_uri', REDIRECT)
  expect(await checkRequest(payload, twice, headers)).toBeNull()
  // Only on someone's own computer may the port differ.
  expect(redirectMatches(['http://localhost/cb'], 'http://localhost:5123/cb')).toBe(true)
  expect(redirectMatches(['http://localhost/cb'], 'http://localhost:5123/other')).toBe(false)
  expect(redirectMatches(['https://app.example.com/cb'], 'https://app.example.com:444/cb')).toBe(false)
})

it('reads the document of an app once a day', async () => {
  const id = 'https://app.example.com/client.json'
  const good = { client_id: id, client_name: 'App', redirect_uris: [REDIRECT] }
  const read = vi.fn(async (): Promise<unknown> => good)
  for (const bad of [{ ...good, client_id: 'https://other.example.com/x' }, { ...good, redirect_uris: [] }, { ...good, client_secret: 'x' }, [good], null]) {
    expect(await findClient(payload, id, headers, async () => bad)).toBeNull()
  }
  const [one, two] = await Promise.all([findClient(payload, id, headers, read), findClient(payload, id, headers, read)])
  expect(one!.id).toBe(two!.id)
  read.mockClear()
  expect(await findClient(payload, id, headers, read)).toMatchObject({ name: 'App' })
  expect(read).not.toHaveBeenCalled()
  later(25 * 3_600_000)
  expect(await findClient(payload, id, headers, () => Promise.reject(new Error('gone')))).toBeNull()
  for (const bad of ['http://app.example.com/c.json', 'https://app.example.com/', 'https://app.example.com/a/../c.json', 'https://u:p@app.example.com/c.json']) {
    expect(await findClient(payload, bad, headers, read), bad).toBeNull()
  }
  // The real reader never looks inside the server's own network.
  for (const inside of ['https://127.0.0.1/c.json', 'https://localhost/c.json', 'https://app.example.com:8443/c.json']) expect(await findClient(payload, inside, headers), inside).toBeNull()
  expect(read).not.toHaveBeenCalled()
})

it('swaps a code for tokens once, and stores neither', async () => {
  const { back, form } = await withCode(editor)
  expect(back.searchParams.get('state')).toBe('a&b')
  expect(back.searchParams.get('iss')).toBe('http://localhost:3000')
  for (const wrong of [{ code_verifier: 'x' }, { client_id: 'x' }, { redirect_uri: 'https://x.example.com/' }, { code: 'x' }]) {
    expect(await post(TOKEN, { ...form, ...wrong }), JSON.stringify(wrong)).toEqual({ status: 400, body: { error: 'invalid_grant' } })
  }
  const { status, body } = await post(TOKEN, form)
  expect(status).toBe(200)
  expect(await works(body.access_token)).toBe(true)
  expect(await works(body.refresh_token)).toBe(false)
  const stored = JSON.stringify([
    await payload.find({ collection: 'oauth-codes', showHiddenFields: true }), await payload.find({ collection: 'oauth-tokens', showHiddenFields: true }),
  ])
  for (const value of [form.code, body.access_token, body.refresh_token]) expect(stored).not.toContain(value)
  // The code again: someone has a copy, so the app is signed out.
  expect((await post(TOKEN, form)).status).toBe(400)
  expect(await works(body.access_token)).toBe(false)

  const old = await withCode(editor)
  later(61_000)
  expect((await post(TOKEN, old.form)).status).toBe(400)
  for (const [bad, error] of [[{}, 'invalid_request'], [{ grant_type: 'password' }, 'unsupported_grant_type'], [{ grant_type: 'refresh_token' }, 'invalid_request']] as const) {
    expect((await post(TOKEN, bad as Record<string, string>)).body).toEqual({ error })
  }
})

it('refreshes once, forgives a double request, and ends the connection when an old token comes back', async () => {
  const first = await tokensFor(editor)
  const again = (refresh_token: string, client_id = first.client_id) => post(TOKEN, { grant_type: 'refresh_token', client_id, refresh_token })
  expect((await again(first.refresh_token, 'other')).status).toBe(400)
  const both = await Promise.all([again(first.refresh_token), again(first.refresh_token)])
  expect(both.map(({ status }) => status)).toEqual([200, 200])
  later(3_600_001)
  expect(await works(both[0].body.access_token)).toBe(false)
  const next = await again(both[0].body.refresh_token)
  expect(await works(next.body.access_token)).toBe(true)
  expect((await again(first.refresh_token)).status).toBe(400)
  expect(await works(next.body.access_token)).toBe(false)
  expect((await again(next.body.refresh_token)).status).toBe(400)
})

it('stops at once when the app signs out, the connection is deleted or the user is gone', async () => {
  const one = await tokensFor(editor)
  await post(REVOKE, { token: one.refresh_token, client_id: 'other' })
  expect(await works(one.access_token)).toBe(true)
  await post(REVOKE, { token: one.refresh_token, client_id: one.client_id })
  expect(await works(one.access_token)).toBe(false)

  const two = await tokensFor(editor)
  const mine = await signIn('editor@example.com')
  const { docs } = (await api('GET', '/connections', { token: mine })).body
  expect(docs).toMatchObject([{ app: 'Test app', canPublish: false }])
  expect((await api('DELETE', `/connections/${docs[0].id}`, { token: mine })).status).toBe(200)
  expect(await works(two.access_token)).toBe(false)

  const { id } = await payload.create({ collection: 'users', data: { name: 'x', email: 'x@example.com', password: PASSWORD, role: 'editor' } })
  const three = await tokensFor(id)
  await withCode(id)
  await payload.delete({ collection: 'users', id })
  expect(await works(three.access_token)).toBe(false)
})

it('shows an editor only their own connections, and lets them change one thing', async () => {
  await tokensFor(admin)
  await tokensFor(editor)
  const [ofAdmin, ofEditor] = (await payload.find({ collection: 'connections', sort: 'id', depth: 0 })).docs
  const token = await signIn('editor@example.com')
  const { body } = await api('GET', '/connections?depth=2', { token })
  expect(body.docs.map(({ id }: { id: number }) => id)).toEqual([ofEditor.id])
  expect(JSON.stringify(body)).not.toMatch(/redirectUris|clientId/)
  for (const method of ['GET', 'PATCH', 'DELETE']) expect((await api(method, `/connections/${ofAdmin.id}`, { token, body: method === 'PATCH' ? { canPublish: true } : undefined })).status, method).toBe(404)
  await api('PATCH', `/connections/${ofEditor.id}`, { token, body: { canPublish: true, user: admin } })
  expect(await payload.findByID({ collection: 'connections', id: ofEditor.id, depth: 0 })).toMatchObject({ canPublish: true, user: editor })
  expect((await api('POST', '/connections', { token, body: { app: 'x', user: editor } })).status).toBe(403)
  const boss = await signIn('admin@example.com')
  for (const slug of ['oauth-clients', 'oauth-codes', 'oauth-tokens']) expect((await api('GET', `/${slug}`, { token: boss })).status, slug).toBe(403)
})

it('forgets what no longer works, and keeps the rest', async () => {
  const kept = await tokensFor(editor)
  await post(REGISTER, JSON.stringify({ redirect_uris: [REDIRECT] }))
  await withCode(editor)
  await forgetOld(payload)
  expect(await works(kept.access_token)).toBe(true)
  later(2 * 24 * 3_600_000)
  await forgetOld(payload)
  const { docs } = await payload.find({ collection: 'oauth-clients', where: { lastUsedAt: { exists: false } } })
  expect(docs).toEqual([])
  expect((await payload.count({ collection: 'oauth-codes' })).totalDocs).toBe(0)
  expect((await post(TOKEN, { grant_type: 'refresh_token', client_id: kept.client_id, refresh_token: kept.refresh_token })).status).toBe(200)
  later(40 * 24 * 3_600_000)
  await forgetOld(payload)
  expect((await payload.count({ collection: 'connections' })).totalDocs).toBe(0)
  expect((await payload.count({ collection: 'oauth-tokens' })).totalDocs).toBe(0)
})

it('asks for a sign-in without a good token', async () => {
  const { refresh_token } = await tokensFor(editor)
  for (const token of [undefined, 'made-up', refresh_token]) {
    const response = await mcp(new Request('http://localhost:3000/mcp', { method: 'POST', body: '{}', headers: token ? { authorization: `Bearer ${token}` } : {} }))
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toContain('resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"')
  }
})

it('has no other way in than its own sign-in', async () => {
  const { access_token } = await tokensFor(editor)
  const session = (await payload.login({ collection: 'users', data: { email: (await payload.findByID({ collection: 'users', id: editor })).email, password: PASSWORD } })).token
  const at = (headers: Record<string, string>) =>
    handleEndpoints({ config, request: new Request('http://localhost:3000/api/mcp', { method: 'POST', body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers } }) })
  for (const authorization of ['', `Bearer ${session}`, `JWT ${session}`, 'Bearer ', 'payload-mcp-api-keys API-Key x']) expect((await at({ authorization })).status, authorization).toBe(401)
  expect((await at({ authorization: `Bearer ${access_token}` })).status).toBe(200)
  for (const method of ['GET', 'POST'] as const) expect((await api(method, '/payload-mcp-api-keys', { token: session, body: method === 'POST' ? { label: 'x' } : undefined })).status).toBe(403)
})

it('lists the projects of the user who connected, as they are now', async () => {
  const app = await connect((await tokensFor(editor)).access_token)
  const names = async (client: typeof app) => (await run(client, 'findProjects', { sort: 'name' })).docs?.map(({ name }: { name: string }) => name) ?? []
  expect(await names(app)).toEqual(['A'])
  await payload.update({ collection: 'users', id: editor, data: { projects: [] } })
  expect(await names(app)).toEqual([])
  await payload.update({ collection: 'users', id: editor, data: { projects: [{ project: a }] } })
  const boss = await connect((await tokensFor(admin, true)).access_token)
  expect(await names(boss)).toEqual(['A', 'B'])
})
