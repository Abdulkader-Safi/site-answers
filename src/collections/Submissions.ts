import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { idOf } from '../lib/contentVersion'

/** A request that a visitor sent. Saved before anything is delivered, and kept until someone deletes it. */
export const Submissions: CollectionConfig = {
  slug: 'submissions',
  labels: { singular: 'Request', plural: 'Requests' },
  admin: {
    useAsTitle: 'actionName',
    defaultColumns: ['actionName', 'status', 'createdAt'],
    description: 'What visitors sent through an action.',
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
    beforeValidate: [
      // From the dashboard only the status changes, and the archive.
      ({ data, originalDoc, req }) =>
        req.payloadAPI === 'local' || !originalDoc
          ? data
          : { ...originalDoc, status: data?.status ?? originalDoc.status, deletedAt: data && 'deletedAt' in data ? data.deletedAt : originalDoc.deletedAt },
    ],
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
