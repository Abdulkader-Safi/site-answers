import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'

import type { OauthClient } from '../../payload-types'
import { limitConnecting } from '../limits'
import { checkAddress, download } from '../safeFetch'

const DAY = 86_400_000

const loopback = (url: URL) => url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)

function redirectAllowed(uri: unknown): uri is string {
  if (typeof uri !== 'string' || uri.length > 2000 || !URL.canParse(uri)) return false
  const url = new URL(uri)
  if (uri.includes('#') || url.username || url.password) return false
  return url.protocol === 'https:' || loopback(url)
}

/**
 * An exact match. An app on the user's own computer listens on a port that changes, so there the
 * port may differ and nothing else (RFC 8252).
 */
export function redirectMatches(registered: unknown, asked: string) {
  if (!Array.isArray(registered) || !redirectAllowed(asked)) return false
  if (registered.includes(asked)) return true
  const portless = (uri: string) => Object.assign(new URL(uri), { port: '' }).href
  return loopback(new URL(asked)) && registered.some((uri) => loopback(new URL(uri)) && portless(uri) === portless(asked))
}

/** On the user's own computer, where any program can say that it is the app. */
export const onThisComputer = (uri: string) => loopback(new URL(uri))

/** Without control characters and those that turn text around, which could disguise a name on the connect page. */
const cleanName = (name: unknown) => (typeof name === 'string' ? name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 100) : '')

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const redirectsOk = (uris: unknown): uris is string[] => Array.isArray(uris) && uris.length > 0 && uris.length <= 20 && uris.every(redirectAllowed)

/** An app introduces itself (RFC 7591). It gets no secret. */
export async function registerClient(payload: Payload, body: unknown) {
  if (!isObject(body)) return { error: 'invalid_client_metadata' as const }
  if (!redirectsOk(body.redirect_uris)) return { error: 'invalid_redirect_uri' as const }
  const data = { clientId: randomBytes(32).toString('base64url'), name: cleanName(body.client_name) || 'An app', redirectUris: body.redirect_uris }
  return { client: await payload.create({ collection: 'oauth-clients', data }) }
}

/** Some apps have no number, but a web address whose document describes them. */
function isDocument(id: string) {
  if (id.length > 2000 || !URL.canParse(id)) return false
  const url = new URL(id)
  // The last part refuses "..", odd escapes and capitals in the host.
  return url.protocol === 'https:' && url.pathname !== '/' && !url.username && !url.password && !id.includes('#') && url.href === id
}

async function readDocument(id: string): Promise<unknown> {
  const url = new URL(id)
  checkAddress(url)
  const { status, body } = await download(url, { timeout: 5_000 })
  return status === 200 ? JSON.parse(body) : null
}

/** The app, or null when it is unknown or its document is no good. A document is read once a day. */
export async function findClient(payload: Payload, id: string, headers: Headers, read = readDocument): Promise<OauthClient | null> {
  const load = async () => (await payload.find({ collection: 'oauth-clients', where: { clientId: { equals: id } }, limit: 1 })).docs[0] ?? null
  const saved = id ? await load() : null
  if (saved && (!saved.fetchedAt || Date.now() - Date.parse(saved.fetchedAt) < DAY)) return saved
  if (!isDocument(id)) return null
  let document: unknown
  try {
    limitConnecting(headers)
    document = await read(id)
  } catch {
    return null
  }
  if (!isObject(document) || document.client_id !== id || !redirectsOk(document.redirect_uris) || 'client_secret' in document) return null
  const data = {
    clientId: id,
    name: cleanName(document.client_name) || new URL(id).hostname,
    redirectUris: document.redirect_uris,
    fetchedAt: new Date().toISOString(),
  }
  if (saved) return payload.update({ collection: 'oauth-clients', id: saved.id, data })
  try {
    return await payload.create({ collection: 'oauth-clients', data })
  } catch (error) {
    // Two people connect the same new app at once, and the other one was first.
    const other = await load()
    if (other) return other
    throw error
  }
}
