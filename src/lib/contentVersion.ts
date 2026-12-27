import { randomInt } from 'node:crypto'
import type { PayloadRequest } from 'payload'

/**
 * Tells the engine that a project's entries or settings changed. A new value each time, not "plus
 * one": two people publishing at once would both write the same number, and one change would be missed.
 */
export const newContentVersion = async (projectId: number, req: PayloadRequest) => {
  // Better to fail the save than to keep giving an old answer.
  if (!Number.isSafeInteger(projectId)) throw new Error('No project to refresh')
  const contentVersion = Date.now() * 1000 + randomInt(1000)
  // Straight to the database, so that the project's own hooks do not run again.
  await req.payload.db.updateOne({ collection: 'projects', id: projectId, data: { contentVersion }, req })
}

export const idOf = (value: number | { id: number }) => (typeof value === 'object' ? value?.id : value)
