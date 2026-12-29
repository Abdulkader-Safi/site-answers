import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'

import { resend, submissionLock } from '../jobs/deliver'
import { isAdmin } from '../lib/access'
import { idOf } from '../lib/contentVersion'
import { forProject } from '../lib/forProject'
import { lock } from '../lib/transaction'
import { oneAtATime } from '../mcp/rules'

/** Sends what failed once more, if this user may see the request. Says how many. */
export async function sendAgain(req: PayloadRequest, id: number) {
  if (!req.user) throw new APIError('Sign in first.', 401, null, true)
  const { project } = await req.payload.findByID({ collection: 'submissions', id, depth: 0, trash: true, overrideAccess: false, user: req.user, req })
  return resend(req.payload, idOf(project!), id)
}

/** A request that a visitor sent. Saved before anything is delivered, and kept until someone deletes it. */
export const Submissions: CollectionConfig = {
  slug: 'submissions',
  labels: { singular: 'Request', plural: 'Requests' },
  admin: {
    useAsTitle: 'actionName',
    defaultColumns: ['actionName', 'status', 'createdAt'],
    description: 'What visitors sent through an action. Search by name, email or phone number to find a person.',
    listSearchableFields: ['actionName', 'searchText'],
  },
  defaultSort: '-createdAt',
  lockDocuments: false,
  trash: true,
  access: {
    create: () => false,
    // Payload asks this for archiving too, and then passes the date. Deleting for good is for admins.
    delete: ({ req, data }) => isAdmin(req.user) || Boolean(req.user && data?.deletedAt),
  },
  hooks: {
    beforeOperation: [oneAtATime],
    beforeValidate: [
      // From the dashboard only the status changes, and the archive.
      async ({ data, originalDoc, req }) => {
        if (req.payloadAPI === 'local' || !originalDoc?.id) return data
        // A result may be sent at this moment. Its new state must not be overwritten with the old one.
        await lock(req, submissionLock(originalDoc.id))
        const [now] = await forProject(req.payload, idOf(originalDoc.project), req).find('submissions', { where: { id: { equals: originalDoc.id } }, trash: true })
        return { ...originalDoc, deliveries: now?.deliveries, status: data?.status ?? originalDoc.status, deletedAt: data && 'deletedAt' in data ? data.deletedAt : originalDoc.deletedAt }
      },
    ],
    beforeChange: [({ data }) => (data.data ? { ...data, searchText: Object.values(data.data).join(' ') } : data)],
    beforeDelete: [
      // The conversation remembers the name and email. Deleting for good takes those too.
      async ({ id, req }) => {
        const submission = await req.payload.findByID({ collection: 'submissions', id, depth: 0, trash: true, req })
        if (!submission.conversation) return
        const conversation = idOf(submission.conversation)
        await req.payload.db.updateOne({ collection: 'conversations', id: conversation, data: { state: {} }, req })
      },
    ],
  },
  endpoints: [
    {
      path: '/:id/resend',
      method: 'post',
      handler: async (req) => Response.json({ sending: await sendAgain(req, Number(req.routeParams?.id)) }),
    },
  ],
  fields: [
    { name: 'details', type: 'ui', admin: { components: { Field: '/admin/Submission#Submission' } } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      options: [
        { label: 'New', value: 'new' },
        { label: 'Replied', value: 'replied' },
        { label: 'Closed', value: 'closed' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'actionName', type: 'text', required: true, label: 'Action', admin: { hidden: true, disableListColumn: false } },
    { name: 'action', type: 'relationship', relationTo: 'actions', admin: { hidden: true } },
    { name: 'conversation', type: 'relationship', relationTo: 'conversations', index: true, admin: { hidden: true } },
    { name: 'pageUrl', type: 'text', admin: { hidden: true } },
    // Copies, so that a later change of the action does not break an old request.
    { name: 'fieldLabels', type: 'json', required: true, admin: { hidden: true } },
    { name: 'data', type: 'json', required: true, admin: { hidden: true } },
    // The details once more, because Payload cannot search in JSON.
    { name: 'searchText', type: 'textarea', admin: { hidden: true } },
    {
      name: 'deliveries',
      type: 'array',
      admin: { hidden: true },
      fields: [
        { name: 'kind', type: 'select', required: true, options: ['email', 'api'] },
        // The result block of the action.
        { name: 'result', type: 'text', required: true },
        { name: 'status', type: 'select', required: true, defaultValue: 'pending', options: ['pending', 'sent', 'failed'] },
        { name: 'tries', type: 'number', required: true, defaultValue: 0 },
        { name: 'lastError', type: 'text' },
      ],
    },
  ],
}
