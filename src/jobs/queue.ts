import type { Payload, PayloadRequest } from 'payload'

/** Two imports of one project never run at once. */
export const importKey = (project: number) => `import:${project}`

export type ImportInput = { project: number; source: number; approved: number }

/** Waiting or running. */
export const isImporting = async (payload: Payload, project: number, source: number) => {
  const { docs } = await payload.find({
    collection: 'payload-jobs',
    where: { concurrencyKey: { equals: importKey(project) }, completedAt: { exists: false }, hasError: { not_equals: true } },
    pagination: false,
    depth: 0,
  })
  return docs.some(({ input }) => (input as ImportInput).source === source)
}

export const queueImport = async (payload: Payload, input: ImportInput) =>
  (await isImporting(payload, input.project, input.source)) ? null : payload.jobs.queue({ task: 'import', input })

/** Starts at once and does not wait for the end. When another import of the project is running, the timer starts it later. */
export const startImport = async (payload: Payload, project: number, source: number, approved: number) => {
  const job = await queueImport(payload, { project, source, approved })
  if (job) startJobs(payload, [job.id])
}

/** Which result of which request. Never the details themselves, because a job may end up in the log. */
export type DeliveryInput = { project: number; submission: number; delivery: string }

/** In the transaction of the request, so that both are saved or neither is. */
export const queueDelivery = async (req: PayloadRequest, input: DeliveryInput, waitUntil?: Date) =>
  (await req.payload.jobs.queue({ task: 'deliver', input, waitUntil, req })).id

/** Does not wait for the end. A job that does not start here is started by the timer. */
export const startJobs = (payload: Payload, ids: (number | string)[]) => {
  for (const id of ids) payload.jobs.runByID({ id }).catch((err) => payload.logger.error({ err, msg: 'A job did not start' }))
}
