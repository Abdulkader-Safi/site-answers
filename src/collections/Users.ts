import type { CollectionConfig } from 'payload'

import { adminField, adminOnly, isAdmin } from '../lib/access'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'email', defaultColumns: ['email', 'name', 'role'] },
  auth: true,
  // Payload lets every signed-in user read and remove the locks of all projects.
  lockDocuments: false,
  access: {
    create: adminOnly,
    delete: adminOnly,
    unlock: adminOnly,
    read: ({ req }) => isAdmin(req.user) || (req.user ? { id: { equals: req.user.id } } : false),
    update: ({ req }) => isAdmin(req.user) || (req.user ? { id: { equals: req.user.id } } : false),
  },
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        for (const collection of ['oauth-codes', 'connections'] as const) await req.payload.delete({ collection, where: { user: { equals: id } }, req })
      },
    ],
    beforeChange: [
      // The first account is made on the setup screen, and somebody has to be able to add the rest.
      async ({ data, operation, req }) => {
        if (operation !== 'create') return data
        const { totalDocs } = await req.payload.count({ collection: 'users', req })
        return totalDocs === 0 ? { ...data, role: 'admin' } : data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      saveToJWT: true,
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Editor', value: 'editor' },
      ],
      access: { create: adminField, update: adminField },
      admin: { description: 'Admins see every project. Editors see only the projects listed here.' },
    },
    {
      // Rows, not a plain list, because that is the shape the multi-tenant plugin reads.
      name: 'projects',
      type: 'array',
      saveToJWT: true,
      access: { create: adminField, update: adminField },
      admin: { condition: (data) => data.role !== 'admin' },
      fields: [{ name: 'project', type: 'relationship', relationTo: 'projects', required: true, index: true }],
    },
  ],
}
