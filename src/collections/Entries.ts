import type { CollectionConfig } from 'payload'

/** The multi-tenant plugin adds the project and limits each user to their own projects. */
export const Entries: CollectionConfig = {
  slug: 'entries',
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'updatedAt'] },
  lockDocuments: false,
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'answer', type: 'textarea', required: true, maxLength: 1200 },
    {
      name: 'questions',
      type: 'text',
      hasMany: true,
      admin: { description: 'Ways a visitor might ask this. Press Enter after each one. More is better.' },
    },
  ],
}
