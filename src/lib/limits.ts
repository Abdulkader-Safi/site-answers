import { isIP } from 'node:net'

import { PublicError } from './publicError'

export const PER_VISITOR = 20
export const PER_PROJECT = 300

/** An hour, for requests that are sent to the owner. */
export const SUBMISSIONS_PER_VISITOR = 5
export const SUBMISSIONS_PER_PROJECT = 100

// ponytail: one process, and whole clock minutes and hours, so a visitor can send twice the limit around the turn of one.
// Move this to Postgres if the app ever runs as more than one process.
const windows = new Map<number, { at: number; counts: Map<string, number> }>()

/** Counts one more, and refuses when it is over the limit for this minute or hour. Only in memory. */
function count(key: string, limit: number, seconds: number, message: string) {
  const at = Math.floor(Date.now() / 1000 / seconds)
  let window = windows.get(seconds)
  if (window?.at !== at) windows.set(seconds, (window = { at, counts: new Map() }))
  const used = (window.counts.get(key) ?? 0) + 1
  window.counts.set(key, used)
  if (used > limit) throw new PublicError(429, 'too_many', message, seconds)
}

/**
 * Who is asking. The last forwarded address is the one that Caddy saw. Anything before it came from
 * the visitor and can be made up. The app's port is open to this machine only, so nobody gets past Caddy.
 */
export function visitorAddress(headers: Headers): string {
  const last = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, '') ?? ''
  if (isIP(last) !== 6) return isIP(last) ? last : 'unknown'
  // One home or phone has a whole /64 of IPv6 addresses.
  const [head, tail] = last.split('::')
  const start = head ? head.split(':') : []
  const end = tail ? tail.split(':') : []
  const zeros = tail === undefined ? [] : Array<string>(8 - start.length - end.length).fill('0')
  return [...start, ...zeros, ...end].slice(0, 4).join(':')
}

const MESSAGES = 'That was a lot of messages. Wait a minute and try again.'
const REQUESTS = 'That was a lot of requests. Nothing was sent. Try again in an hour.'

export const limitVisitor = (request: Request) => count(`visitor ${visitorAddress(request.headers)}`, PER_VISITOR, 60, MESSAGES)
export const limitProject = (projectId: number) => count(`project ${projectId}`, PER_PROJECT, 60, MESSAGES)
/** For apps that connect. Generous, because an office shares one address. */
export const limitConnecting = (headers: Headers) => count(`connect ${visitorAddress(headers)}`, 100, 3600, 'Too many tries. Try again in an hour.')
export function limitSubmissions(request: Request, projectId: number) {
  count(`visitor ${visitorAddress(request.headers)}`, SUBMISSIONS_PER_VISITOR, 3600, REQUESTS)
  count(`project ${projectId}`, SUBMISSIONS_PER_PROJECT, 3600, REQUESTS)
}
