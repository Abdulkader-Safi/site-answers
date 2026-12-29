import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { oneAtATime } from '../mcp/rules'

/** What a visitor asked and what the bot said. Kept until someone archives or deletes it. */
export const Conversations: CollectionConfig = {
  slug: 'conversations',
  admin: {
    useAsTitle: 'startedOn',
    defaultColumns: ['startedOn', 'lastMessageAt', 'createdAt'],
    description: 'What visitors asked, and which entry gave each answer. Search for words from the chat.',
    listSearchableFields: ['startedOn', 'messages.text'],
  },
  defaultSort: '-lastMessageAt',
  lockDocuments: false,
  trash: true,
  access: {
    create: () => false,
    // Payload asks this for archiving too, and then passes the date. Deleting for good is for admins.
    delete: ({ req, data }) => isAdmin(req.user) || Boolean(req.user && data?.deletedAt),
  },
  indexes: [{ fields: ['project', 'visitorToken'], unique: true }],
  hooks: {
    beforeOperation: [oneAtATime],
    beforeValidate: [
      // From the dashboard a conversation can be archived and restored, and nothing else.
      ({ data, originalDoc, req }) =>
        req.payloadAPI === 'local' || !originalDoc ? data : { ...originalDoc, deletedAt: data?.deletedAt },
    ],
    beforeDelete: [
      ({ id, req }) => req.payload.db.deleteMany({ collection: 'messages', where: { conversation: { equals: id } }, req }),
    ],
  },
  fields: [
    {
      name: 'transcript',
      type: 'ui',
      admin: { components: { Field: '/admin/Transcript#Transcript' } },
    },
    // Only for the search box.
    { name: 'messages', type: 'join', collection: 'messages', on: 'conversation', defaultLimit: 1, admin: { hidden: true } },
    { name: 'startedOn', type: 'text', label: 'Started on', admin: { readOnly: true, position: 'sidebar' } },
    {
      name: 'lastMessageAt',
      type: 'date',
      required: true,
      index: true,
      label: 'Last message',
      admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    // A SHA-256 hash. The token itself stays in the visitor's browser.
    { name: 'visitorToken', type: 'text', required: true, hidden: true },
    // What the engine remembers: the last entry, a name or email, and an action in progress.
    { name: 'state', type: 'json', required: true, defaultValue: {}, hidden: true },
  ],
}
