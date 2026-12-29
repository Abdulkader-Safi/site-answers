import { APIError, type CollectionBeforeOperationHook, type PayloadRequest } from 'payload'

import { idOf } from '../lib/contentVersion'
import { lock } from '../lib/transaction'
import type { Entry } from '../payload-types'

const refuse = (message: string, status = 400) => new APIError(message, status, null, true)

/** Claude's tools can change all that fits a search. One wrong search would then change everything. */
export const oneAtATime: CollectionBeforeOperationHook = ({ args, operation, overrideAccess, req }) => {
  if (req.payloadAPI === 'MCP' && !overrideAccess && operation === 'update' && !('id' in args && args.id)) throw refuse('Change one at a time, by its id.')
  return args
}

export const entryLock = (id: number) => `entry:${id}`

/** What visitors see now, and the newest version. */
export async function bothVersions(req: PayloadRequest, id: number, asUser = false) {
  const find = async (draft: boolean) =>
    (await req.payload.find({ collection: 'entries', where: { id: { equals: id } }, draft, depth: 0, limit: 1, showHiddenFields: true, overrideAccess: !asUser, user: req.user, req })).docs[0]
  const [live, latest] = [await find(false), await find(true)]
  if (!live || !latest) throw refuse(`Entry ${id} not found.`, 404)
  return { live, latest }
}

/** What the import would write over. */
const imported = ({ title, answer, topic, linkUrl, linkLabel }: Entry) => JSON.stringify([title, answer, topic, linkUrl, linkLabel].map((value) => value || null))

/**
 * The rules for Claude. Payload's own MCP tools save straight to what visitors see, unless they are asked for a draft.
 * They stand here, where every tool has to pass, and not in the tools. The rest of the app does not notice them.
 */
export const claudeRules: CollectionBeforeOperationHook = async ({ args, operation, overrideAccess, req }) => {
  if (req.payloadAPI !== 'MCP' || overrideAccess) return args
  if (operation === 'create') return { ...args, draft: true, data: { ...args.data, _status: 'draft' } }
  if (operation !== 'update') return args

  const { id: given, data: changes } = args as { id?: number | string; data: Partial<Entry> }
  const id = Number(given)
  if (!Number.isSafeInteger(id)) throw refuse('Change one entry at a time, by its id.')
  // Changes to one entry wait for each other, so that none is lost.
  await lock(req, entryLock(id))
  const { live, latest } = await bothVersions(req, id, true)
  // An entry stays in its project.
  const data: Partial<Entry> = { ...changes, project: idOf(live.project as number) }
  const mayPublish = req.context.mayPublish === true

  if (data.deletedAt) {
    if (live._status === 'published' && !mayPublish) throw refuse('This entry is published, and this connection may not publish. Ask the user to archive it in the dashboard.', 403)
    return { ...args, draft: false, data: { deletedAt: new Date().toISOString() } }
  }
  if (data._status !== 'published') return { ...args, draft: true, data: { ...data, _status: 'draft' } }

  if (!mayPublish) throw refuse('This connection may not publish. Ask the user to publish the draft in the dashboard, or to turn on "May publish" under Claude connections.', 403)
  // All of the draft, because Payload would start from the version that visitors see now.
  const { id: _, createdAt: _made, updatedAt: _changed, ...draft } = latest
  const next = { ...draft, ...data }
  // With only more example questions, the import can go on with its entry.
  req.context.edited = Boolean(live.edited || (live.origin === 'import' && imported(live) !== imported(next as Entry)))
  return { ...args, draft: false, data: next }
}
