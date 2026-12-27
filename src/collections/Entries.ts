import { APIError, type CollectionConfig } from 'payload'

import { clashes } from '../lib/ask'
import { idOf, newContentVersion } from '../lib/contentVersion'
import { previousVersion } from '../lib/previousVersion'
import { isWebAddress } from '../lib/validate'
import { claudeRules } from '../mcp/rules'

/** Set by the server, for the import and for Claude. */
const SERVER_FIELDS = ['origin', 'source', 'sourceUrl', 'sourceKey', 'sourceHash', 'edited'] as const
/** What the import writes again when the website changes. */
const IMPORTED_FIELDS = ['title', 'answer', 'topic', 'linkUrl', 'linkLabel', '_status', 'deletedAt'] as const

/** The multi-tenant plugin adds the project and limits each user to their own projects. */
export const Entries: CollectionConfig = {
  slug: 'entries',
  labels: { singular: 'Entry', plural: 'Entries' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'topic', '_status', 'origin', 'updatedAt'],
    listSearchableFields: ['title', 'topic', 'answer'],
  },
  lockDocuments: false,
  versions: { drafts: true, maxPerDoc: 50 },
  // Shown as the archive. Archived entries are left out of lists and answers, and can be restored.
  trash: true,
  // The import finds its own entries by this key.
  indexes: [{ fields: ['project', 'sourceKey'], unique: true }],
  // The hooks below need the project, even when a request asks for other fields only.
  forceSelect: { project: true },
  hooks: {
    beforeOperation: [claudeRules],
    beforeValidate: [
      // Not field access: Payload would then drop these fields when a version is restored.
      ({ data, originalDoc, req }) => {
        if (!data || req.payloadAPI === 'local') return data
        const kept = Object.fromEntries(SERVER_FIELDS.map((name) => [name, originalDoc?.[name]]))
        const changed = IMPORTED_FIELDS.some((name) => name in data && (data[name] || null) !== (originalDoc?.[name] || null))
        const edited = (req.context.edited as boolean | undefined) ?? Boolean(kept.edited || (kept.origin === 'import' && changed))
        // In another project the entry has no source, and the import of this one makes it again.
        const moved = originalDoc?.project && data.project && idOf(data.project) !== idOf(originalDoc.project)
        return { ...data, ...kept, origin: kept.origin ?? (req.payloadAPI === 'MCP' ? 'claude' : 'manual'), edited, ...(moved ? { source: null, sourceKey: null, sourceHash: null } : {}) }
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req, context }) => {
        // The import does this once, at its end.
        if (context.import) return
        // Both projects, when an entry moves from one to another.
        const projects = [doc.project, previousDoc?.project ?? doc.project].map(idOf)
        for (const project of new Set(projects)) await newContentVersion(project, req)
      },
    ],
    afterDelete: [({ doc, req }) => newContentVersion(idOf(doc.project), req)],
  },
  endpoints: [
    {
      path: '/:id/clashes',
      method: 'get',
      handler: async (req) => {
        if (!req.user) throw new APIError('Sign in first.', 401, null, true)
        const id = Number(req.routeParams?.id)
        const { payload, user } = req
        // Throws "not found" unless this user may see the entry.
        const entry = await payload.findByID({
          collection: 'entries', id, draft: true, trash: true, depth: 0, overrideAccess: false, user, req,
        })
        return Response.json(await clashes(payload, idOf(entry.project as number), id))
      },
    },
    {
      path: '/:id/previous',
      method: 'get',
      handler: async (req) => {
        if (!req.user) throw new APIError('Sign in first.', 401, null, true)
        const previous = await previousVersion(req, Number(req.routeParams?.id))
        return Response.json({ answer: previous?.version.answer ?? null })
      },
    },
    {
      path: '/:id/restore-previous',
      method: 'post',
      handler: async (req) => {
        if (!req.user) throw new APIError('Sign in first.', 401, null, true)
        const id = Number(req.routeParams?.id)
        const { payload, user } = req
        // Throws "not found" unless this user may see the entry.
        const previous = await previousVersion(req, id)
        if (!previous) throw new APIError('There is no earlier version.', 400, null, true)
        await payload.restoreVersion({ collection: 'entries', id: previous.id, overrideAccess: false, user, req })
        return Response.json({ restored: true })
      },
    },
  ],
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'answer',
      type: 'textarea',
      required: true,
      maxLength: 1200,
      admin: { rows: 6, description: 'Up to 1,200 characters. You can use **bold**, lists and [links](https://example.com).' },
    },
    {
      name: 'questions',
      type: 'text',
      hasMany: true,
      label: 'Example questions',
      admin: { description: 'Ways a visitor might ask this. Press Enter after each one. More is better.' },
    },
    { name: 'clashes', type: 'ui', admin: { components: { Field: '/admin/Clashes#Clashes' } } },
    {
      type: 'collapsible',
      label: 'Matching',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'keyGroups',
          type: 'array',
          label: 'Keyword groups',
          labels: { singular: 'group', plural: 'groups' },
          admin: { description: 'One word from each group should be in the question. Put the subject in the first group.' },
          fields: [{ name: 'words', type: 'text', hasMany: true, required: true }],
        },
        {
          name: 'avoid',
          type: 'text',
          hasMany: true,
          label: 'Words that rule it out',
        },
        {
          name: 'priority',
          type: 'number',
          required: true,
          defaultValue: 2,
          min: 0,
          max: 10,
          admin: { description: 'Helps in a near tie. Written by hand: 2. Imported: 0.' },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'After the answer',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'linkUrl', type: 'text', label: 'Link', validate: isWebAddress },
            { name: 'linkLabel', type: 'text', label: 'Link text' },
          ],
        },
        {
          name: 'suggestions',
          type: 'relationship',
          relationTo: 'entries',
          hasMany: true,
          maxRows: 3,
          label: 'Suggested next questions',
        },
      ],
    },
    { name: 'action', type: 'relationship', relationTo: 'actions', admin: { position: 'sidebar', description: 'Offered as a button after the answer.' } },
    { name: 'topic', type: 'text', index: true, admin: { position: 'sidebar', description: 'Such as services, projects or pricing.' } },
    {
      name: 'previous',
      type: 'ui',
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data.id),
        components: { Field: '/admin/RestorePrevious#RestorePrevious' },
      },
    },
    {
      name: 'origin',
      type: 'select',
      required: true,
      defaultValue: 'manual',
      options: [
        { label: 'Written by hand', value: 'manual' },
        { label: 'Written by Claude', value: 'claude' },
        { label: 'Imported', value: 'import' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    // For the import. Only the server sets them.
    { name: 'source', type: 'relationship', relationTo: 'sources', index: true, admin: { hidden: true } },
    ...(['sourceUrl', 'sourceKey', 'sourceHash'] as const).map((name) => ({
      name,
      type: 'text' as const,
      admin: { hidden: true },
    })),
    {
      name: 'edited',
      type: 'checkbox',
      defaultValue: false,
      label: 'Changed by hand',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data.origin === 'import',
        description: 'The import leaves an entry alone once someone changes its text, topic, link or status.',
      },
    },
  ],
}
