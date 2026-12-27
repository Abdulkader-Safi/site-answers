import type { PayloadRequest } from 'payload'

import { stem, words } from '../engine'
import type { MissedQuestion } from '../payload-types'
import { forProject } from './forProject'
import { lock } from './transaction'

const MASKS = /\[(?:email|phone)\]/g
/** Words that make no difference to a question. */
const EXTRA = new Set(['a', 'an', 'the', 'please', 'hi', 'hello', 'hey', 'ok', 'okay', 'so', 'and'])

/** Hides emails, and anything with seven digits or more. Rather too much than too little. */
export const mask = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/\S+\s?@\s?\S+\.\S+|\S+@\S+/g, '[email]')
    .replace(/[+(]*\p{Nd}(?:[\s().\-/]{0,3}\p{Nd}){6,}/gu, '[phone]')

export const unmask = (text: string) => text.replace(MASKS, ' ').replace(/\s+/g, ' ').trim()

/** The same for questions that differ only in case, punctuation, chat spelling, endings or politeness. */
export function normalize(text: string): string {
  const plain = unmask(text).toLowerCase()
  // The engine's reading keeps only a to z, so a question in another script would lose its words.
  const read = /[^\P{L}a-z]/u.test(plain)
    ? (plain.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    : words(plain).filter((word) => !EXTRA.has(word)).map(stem)
  return read.join(' ').slice(0, 500)
}

/** Everyone who changes this row waits for each other, also when it does not exist yet. */
export const missedLock = (project: number, { reason, normalized }: Pick<MissedQuestion, 'reason' | 'normalized'>) =>
  `missed:${project}:${reason}:${normalized}`

/** Adds a question to the list, or counts it once more. Needs a transaction. */
export async function recordMissed(req: PayloadRequest, project: number, reason: MissedQuestion['reason'], question: string, answeredBy?: number) {
  const text = mask(question).slice(0, 500)
  const normalized = normalize(text)
  // Only an email address, a number or signs. Nobody can answer that.
  if (!/\p{L}/u.test(normalized)) return
  const mine = forProject(req.payload, project, req)
  await lock(req, missedLock(project, { reason, normalized }))
  const [known] = await mine.find('missed-questions', { where: { normalized: { equals: normalized }, reason: { equals: reason } }, limit: 1 })
  const lastAskedAt = new Date().toISOString()
  if (!known) return void (await mine.create('missed-questions', { text, normalized, reason, lastAskedAt, answeredBy }))
  // The entry that closed it did not help after all. What someone dismissed stays away.
  const status = known.status === 'dismissed' ? 'dismissed' : 'open'
  await mine.update('missed-questions', known.id, { count: known.count + 1, lastAskedAt, status, ...(answeredBy && { answeredBy }) })
}
