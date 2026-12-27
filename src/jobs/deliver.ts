import type { Payload } from 'payload'

import { idOf } from '../lib/contentVersion'
import { forProject } from '../lib/forProject'
import { DeliveryError, sendResult, type Request, type SentResult } from '../lib/sendResult'
import { inTransaction } from '../lib/transaction'
import type { Submission } from '../payload-types'
import { queueDelivery, startJobs, type DeliveryInput } from './queue'

/** Minutes until the next try. Five tries in about an hour. */
export const WAITS = [1, 4, 15, 40]

export const submissionLock = (id: number) => `submission:${id}`

async function find(payload: Payload, { project, submission, delivery }: DeliveryInput) {
  const mine = forProject(payload, project)
  // An archived request is still sent. A deleted one is not.
  const [found] = await mine.find('submissions', { where: { id: { equals: submission } }, limit: 1, trash: true })
  return { mine, found, waiting: found?.deliveries?.find(({ id, status }) => id === delivery && status === 'pending') }
}

async function attempt(payload: Payload, input: DeliveryInput): Promise<DeliveryError | null | undefined> {
  const { mine, found, waiting } = await find(payload, input)
  if (!found || !waiting) return undefined
  try {
    const action = found.action ? await mine.get('actions', idOf(found.action)) : null
    const result = action?.results.find(({ id }) => id === waiting.result) as SentResult | undefined
    if (!action || !result) throw new DeliveryError('This result was removed from the action.', true)
    const project = await payload.findByID({ collection: 'projects', id: input.project, depth: 0 })
    await sendResult(payload, project, action, result, { ...(found as Submission & Request), key: waiting.id! })
    return null
  } catch (error) {
    return error instanceof DeliveryError ? error : new DeliveryError('It could not be sent.')
  }
}

/** Sends one result of one request, and plans the next try when that fails. What was sent is never sent again. */
export async function deliver(payload: Payload, input: DeliveryInput) {
  const error = await attempt(payload, input)
  if (error === undefined) return
  await inTransaction(payload, submissionLock(input.submission), async (req) => {
    const mine = forProject(payload, input.project, req)
    const [found] = await mine.find('submissions', { where: { id: { equals: input.submission } }, limit: 1, trash: true })
    const tries = (found?.deliveries?.find(({ id }) => id === input.delivery)?.tries ?? 0) + 1
    if (!found) return
    const wait = error && !error.final ? WAITS[tries - 1] : undefined
    const status = !error ? ('sent' as const) : wait ? ('pending' as const) : ('failed' as const)
    await mine.update('submissions', found.id, {
      deliveries: found.deliveries?.map((one) => (one.id === input.delivery ? { ...one, status, tries, lastError: error?.message ?? null } : one)),
    })
    if (wait) await queueDelivery(req, input, new Date(Date.now() + wait * 60_000))
  })
}

/** Starts again with the results that failed. */
export async function resend(payload: Payload, project: number, submission: number) {
  const jobs = await inTransaction(payload, submissionLock(submission), async (req) => {
    const mine = forProject(payload, project, req)
    const [found] = await mine.find('submissions', { where: { id: { equals: submission } }, limit: 1, trash: true })
    const failed = found?.deliveries?.filter(({ status }) => status === 'failed') ?? []
    if (!failed.length) return []
    await mine.update('submissions', submission, {
      deliveries: found.deliveries!.map((one) => (failed.includes(one) ? { ...one, status: 'pending' as const, tries: 0 } : one)),
    })
    return Promise.all(failed.map(({ id }) => queueDelivery(req, { project, submission, delivery: id! })))
  })
  startJobs(payload, jobs)
  return jobs.length
}
