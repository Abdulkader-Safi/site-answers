import type { Payload } from 'payload'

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
  if (!job) return
  payload.jobs.runByID({ id: job.id }).catch((err) => payload.logger.error({ err, msg: 'An import did not start' }))
}
