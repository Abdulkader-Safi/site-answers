import type { CollectionConfig } from 'payload'

/** Read through the conversation they belong to. Only the chat writes them. */
export const Messages: CollectionConfig = {
  slug: 'messages',
  admin: { hidden: true },
  lockDocuments: false,
  access: { create: () => false, update: () => false, delete: () => false },
  // A message that is sent again finds the first one, and its reply.
  indexes: [{ fields: ['conversation', 'clientMessageId', 'role'], unique: true }],
  fields: [
    { name: 'conversation', type: 'relationship', relationTo: 'conversations', required: true, index: true },
    { name: 'clientMessageId', type: 'text', required: true },
    { name: 'role', type: 'select', required: true, options: ['visitor', 'bot'] },
    { name: 'text', type: 'textarea' },
    { name: 'outcome', type: 'select', index: true, options: ['answered', 'choices', 'unknown', 'action', 'smalltalk'] },
    // Where the text came from: entry:12, action:3 or settings:unknown.
    { name: 'source', type: 'text' },
    { name: 'entry', type: 'relationship', relationTo: 'entries' },
    { name: 'score', type: 'number' },
    { name: 'helpful', type: 'select', options: ['yes', 'no'] },
    // The links and buttons that went with the text, to send the same reply again.
    { name: 'extras', type: 'json', hidden: true },
  ],
}
