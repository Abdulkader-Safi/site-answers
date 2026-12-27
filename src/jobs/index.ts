import type { JobsConfig, Payload, TaskConfig } from 'payload'

import { idOf } from '../lib/contentVersion'
import { importSource } from './importSource'
import { importKey, queueImport, type ImportInput } from './queue'

const importTask: TaskConfig<{ input: ImportInput; output: object }> = {
  slug: 'import',
  inputSchema: (['project', 'source', 'approved'] as const).map((name) => ({ name, type: 'number', required: true })),
  concurrency: ({ input }) => importKey(input.project),
  handler: async ({ input: { project, source, approved }, req }) => {
    await importSource(req.payload, project, source, { approved })
    return { output: {} }
  },
}

/** Only lists what to import. Each import then works inside its own project. */
export async function queueNightlyImports(payload: Payload) {
  const { docs } = await payload.find({ collection: 'sources', where: { enabled: { equals: true } }, pagination: false, depth: 0 })
  for (const { id, project } of docs) if (project) await queueImport(payload, { project: idOf(project), source: id, approved: 0 })
}

const nightlyTask: TaskConfig<{ input: object; output: object }> = {
  slug: 'nightlyImports',
  schedule: [{ cron: '0 3 * * *', queue: 'default' }],
  handler: async ({ req }) => {
    await queueNightlyImports(req.payload)
    return { output: {} }
  },
}

export const jobs: JobsConfig = {
  // Payload would let every signed-in user start any job. Ours start from the code.
  access: { run: () => false, queue: () => false, cancel: () => false },
  enableConcurrencyControl: true,
  deleteJobOnComplete: true,
  autoRun: [{ cron: '* * * * *', queue: 'default' }],
  tasks: [importTask, nightlyTask],
}

/**
 * Lets jobs that a restart cut off run again. Otherwise they count as running for ever, and hold back the next ones.
 * Right for one server per install, as in our Docker setup. A second one would restart the jobs of the first.
 */
export const releaseJobs = async (payload: Payload) => {
  // Not from scripts, which may run beside the server.
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return
  await payload
    .update({ collection: 'payload-jobs', where: { processing: { equals: true } }, data: { processing: false } })
    .catch((err) => payload.logger.error({ err, msg: 'Jobs that were cut off could not be started again' }))
}
