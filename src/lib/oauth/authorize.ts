import { createHash, randomBytes } from 'node:crypto'
import type { Payload } from 'payload'

import type { OauthClient } from '../../payload-types'
import { findClient, redirectMatches } from './clients'
import { issuer, mcpUrl } from './metadata'

/** 256 random bits, for codes and tokens. */
export const secret = () => randomBytes(32).toString('base64url')
/** How codes and tokens are stored. They are random, so a plain hash is enough. */
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')

export type AuthorizeRequest = { client: OauthClient; redirectUri: string; codeChallenge: string; state: string | null }

/** What an app asks for, or null when anything in it is wrong. */
export async function checkRequest(payload: Payload, query: URLSearchParams, headers: Headers): Promise<AuthorizeRequest | null> {
  // A value sent twice could mean one thing here and another in the app.
  if (new Set(query.keys()).size !== query.size) return null
  const get = (name: string) => query.get(name) ?? ''
  if (get('response_type') !== 'code' || get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(get('code_challenge'))) return null
  // Older apps leave this out. There is only one thing here to ask for.
  if ((query.get('resource') ?? mcpUrl()).replace(/\/$/, '') !== mcpUrl()) return null
  const client = await findClient(payload, get('client_id'), headers)
  if (!client || !redirectMatches(client.redirectUris, get('redirect_uri'))) return null
  return { client, redirectUri: get('redirect_uri'), codeChallenge: get('code_challenge'), state: query.get('state') }
}

/** Back to the app, with a code or with an error. */
export function returnTo({ redirectUri, state }: AuthorizeRequest, answer: { code: string } | { error: string }) {
  const url = new URL(redirectUri)
  for (const [name, value] of Object.entries({ ...answer, iss: issuer() })) url.searchParams.set(name, value)
  if (state !== null) url.searchParams.set('state', state)
  return url.href
}

/** Saves a code that works for one minute, and gives the address that hands it to the app. */
export async function grant(payload: Payload, request: AuthorizeRequest, user: number, rights: { canPublish: boolean; fullAccess: boolean }) {
  const { client, redirectUri, codeChallenge } = request
  const code = secret()
  const expiresAt = new Date(Date.now() + 60_000).toISOString()
  await payload.create({ collection: 'oauth-codes', data: { codeHash: hash(code), client: client.id, user, ...rights, redirectUri, codeChallenge, expiresAt } })
  await payload.update({ collection: 'oauth-clients', id: client.id, data: { lastUsedAt: new Date().toISOString() } })
  return returnTo(request, { code })
}
