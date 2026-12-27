import { isIP } from 'node:net'

import { PublicError } from './publicApi'

export const PER_VISITOR = 20
export const PER_PROJECT = 300

// ponytail: one process, and whole clock minutes, so a visitor can send twice the limit around the turn of a minute.
// Move this to Postgres if the app ever runs as more than one process.
let minute = 0
const counts = new Map<string, number>()

/** Counts one more, and refuses when it is over the limit for this minute. Only in memory. */
function count(key: string, limit: number) {
  const now = Math.floor(Date.now() / 60_000)
  if (now !== minute) {
    counts.clear()
    minute = now
  }
  const used = (counts.get(key) ?? 0) + 1
  counts.set(key, used)
  if (used > limit) throw new PublicError(429, 'too_many', 'That was a lot of messages. Wait a minute and try again.')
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

export const limitVisitor = (request: Request) => count(`visitor ${visitorAddress(request.headers)}`, PER_VISITOR)
export const limitProject = (projectId: number) => count(`project ${projectId}`, PER_PROJECT)
