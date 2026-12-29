import { createHash } from 'node:crypto'
import type { Payload, PayloadRequest } from 'payload'

import type { Connection, User } from '../../payload-types'
import { idOf } from '../contentVersion'
import { inTransaction } from '../transaction'
import { hash, secret } from './authorize'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const ACCESS = HOUR
const REFRESH = 30 * DAY
/** Some apps send the same refresh token twice at almost the same moment. Both get an answer. */
const GRACE = 30_000

const from = (ms: number) => new Date(Date.now() + ms).toISOString()
const past = (date: string) => Date.parse(date) <= Date.now()
const refused = { error: 'invalid_grant' }

const findToken = async (payload: Payload, token: string, type?: 'access' | 'refresh', req?: PayloadRequest) => {
  const where = { tokenHash: { equals: hash(token) }, ...(type && { type: { equals: type } }) }
  return (await payload.find({ collection: 'oauth-tokens', where, depth: 0, limit: 1, req })).docs[0]
}
const findConnection = (payload: Payload, id: number, req?: PayloadRequest): Promise<Connection | null> =>
  payload.findByID({ collection: 'connections', id, depth: 0, showHiddenFields: true, disableErrors: true, req })

/** Signs the app out. Its tokens go with it. */
const disconnect = (req: PayloadRequest, id: number) => req.payload.delete({ collection: 'connections', where: { id: { equals: id } }, req })

const clientId = async (payload: Payload, id: number) => (await payload.findByID({ collection: 'oauth-clients', id, disableErrors: true }))?.clientId

async function issue(req: PayloadRequest, connection: number) {
  const [access, refresh] = [secret(), secret()]
  for (const [type, token, life] of [['access', access, ACCESS], ['refresh', refresh, REFRESH]] as const) {
    await req.payload.create({ collection: 'oauth-tokens', data: { tokenHash: hash(token), type, connection, expiresAt: from(life) }, req })
  }
  await req.payload.update({ collection: 'connections', id: connection, data: { lastUsedAt: from(0) }, req })
  return { access_token: access, token_type: 'Bearer', expires_in: ACCESS / 1000, refresh_token: refresh }
}

async function exchangeCode(payload: Payload, form: URLSearchParams) {
  const codeHash = hash(form.get('code')!)
  return inTransaction(payload, `code:${codeHash}`, async (req) => {
    const code = (await payload.find({ collection: 'oauth-codes', where: { codeHash: { equals: codeHash } }, depth: 0, limit: 1, req })).docs[0]
    if (!code) return refused
    const client = await payload.findByID({ collection: 'oauth-clients', id: idOf(code.client), req })
    const challenge = createHash('sha256').update(form.get('code_verifier')!).digest('base64url')
    if (client.clientId !== form.get('client_id') || code.redirectUri !== form.get('redirect_uri') || challenge !== code.codeChallenge) return refused
    if (code.connection) {
      // Someone has a copy of the code. Whatever it gave out stops working.
      await disconnect(req, idOf(code.connection))
      return refused
    }
    if (past(code.expiresAt)) return refused
    const data = { app: client.name, user: idOf(code.user), client: client.id, canPublish: code.canPublish, fullAccess: code.fullAccess }
    const { id } = await payload.create({ collection: 'connections', data, req })
    await payload.update({ collection: 'oauth-codes', id: code.id, data: { connection: id }, req })
    return issue(req, id)
  })
}

async function refresh(payload: Payload, form: URLSearchParams) {
  const given = form.get('refresh_token')!
  const first = await findToken(payload, given, 'refresh')
  if (!first) return refused
  return inTransaction(payload, `connection:${idOf(first.connection)}`, async (req) => {
    // Again, because someone else may have used it while this one waited.
    const token = await findToken(payload, given, 'refresh', req)
    const connection = token && (await findConnection(payload, idOf(token.connection), req))
    if (!connection || past(token.expiresAt) || (await clientId(payload, idOf(connection.client))) !== form.get('client_id')) return refused
    if (token.usedAt && Date.now() - Date.parse(token.usedAt) > GRACE) {
      // Someone has a copy of the token.
      await disconnect(req, connection.id)
      return refused
    }
    if (!token.usedAt) await payload.update({ collection: 'oauth-tokens', id: token.id, data: { usedAt: from(0) }, req })
    return issue(req, connection.id)
  })
}

const NEEDS = {
  authorization_code: ['client_id', 'code', 'code_verifier', 'redirect_uri'],
  refresh_token: ['client_id', 'refresh_token'],
}

/** New tokens, or an error in the words of RFC 6749. */
export async function answerToken(payload: Payload, form: URLSearchParams) {
  const type = form.get('grant_type')
  if (!type) return { error: 'invalid_request' }
  if (type !== 'authorization_code' && type !== 'refresh_token') return { error: 'unsupported_grant_type' }
  if (!NEEDS[type].every((name) => form.get(name) && form.getAll(name).length === 1)) return { error: 'invalid_request' }
  return type === 'authorization_code' ? exchangeCode(payload, form) : refresh(payload, form)
}

/** An app signs itself out with one of its tokens. Says nothing when the token means nothing. */
export async function revokeToken(payload: Payload, form: URLSearchParams) {
  const token = await findToken(payload, form.get('token') ?? '')
  const connection = token && (await findConnection(payload, idOf(token.connection)))
  if (!connection || (await clientId(payload, idOf(connection.client))) !== form.get('client_id')) return
  await inTransaction(payload, `connection:${connection.id}`, (req) => disconnect(req, connection.id))
}

export type Caller = { user: User & { collection: 'users' }; connection: Connection; expiresAt: Date }

/**
 * Who is asking, or null when the token is no good. Read again for every call, so taking a project
 * or a right away counts from the next one.
 */
export async function callerOf(payload: Payload, given: string): Promise<Caller | null> {
  const token = await findToken(payload, given, 'access')
  if (!token || past(token.expiresAt)) return null
  const connection = await findConnection(payload, idOf(token.connection))
  const user = connection && (await payload.findByID({ collection: 'users', id: idOf(connection.user), depth: 0, disableErrors: true }))
  return user ? { user: { ...user, collection: 'users' }, connection, expiresAt: new Date(token.expiresAt) } : null
}

/** Removes what no longer works: old codes and tokens, connections nobody used for a month, and apps that never signed in. */
export async function forgetOld(payload: Payload) {
  const now = from(0)
  for (const collection of ['oauth-codes', 'oauth-tokens'] as const) await payload.delete({ collection, where: { expiresAt: { less_than: now } } })
  await payload.delete({ collection: 'connections', where: { lastUsedAt: { less_than: from(-REFRESH) } } })
  await payload.delete({ collection: 'oauth-clients', where: { and: [{ lastUsedAt: { exists: false } }, { createdAt: { less_than: from(-DAY) } }] } })
}
