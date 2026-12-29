import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'

import { isImporting, startImport } from '../jobs/queue'
import { idOf } from '../lib/contentVersion'
import { isHttps } from '../lib/validate'
import { websiteHosts } from '../lib/websiteHosts'
import { oneAtATime } from '../mcp/rules'

/** The source in the address, if this user may see it. Throws "sign in first" or "not found" otherwise. */
const visibleSource = async (req: PayloadRequest) => {
  if (!req.user) throw new APIError('Sign in first.', 401, null, true)
  const id = Number(req.routeParams?.id)
  const { project, lastRunAt, lastResult } = await req.payload.findByID({
    collection: 'sources', id, depth: 0, overrideAccess: false, user: req.user, showHiddenFields: true, req,
  })
  return { id, project: idOf(project as number), lastRunAt, lastResult }
}

/** A website to import from, by its sitemap. */
export const Sources: CollectionConfig = {
  slug: 'sources',
  admin: {
    useAsTitle: 'sitemapUrl',
    defaultColumns: ['sitemapUrl', 'enabled', 'lastRunAt'],
    description: 'Reads the pages of a website and makes an entry from each page and each published question.',
  },
  lockDocuments: false,
  hooks: {
    beforeOperation: [oneAtATime],
    beforeValidate: [
      // The result is the server's own. The project stays, because the entries that came from here stay in it.
      ({ data, originalDoc, req }) =>
        !data || req.payloadAPI === 'local'
          ? data
          : { ...data, lastRunAt: originalDoc?.lastRunAt, lastResult: originalDoc?.lastResult, ...(originalDoc?.project ? { project: originalDoc.project } : {}) },
    ],
  },
  endpoints: [
    {
      path: '/:id/import',
      method: 'get',
      handler: async (req) => {
        const { id, project, lastRunAt, lastResult } = await visibleSource(req)
        return Response.json({ running: await isImporting(req.payload, project, id), lastRunAt, lastResult })
      },
    },
    {
      path: '/:id/import',
      method: 'post',
      handler: async (req) => {
        const { id, project } = await visibleSource(req)
        const body = await req.json?.().catch(() => null)
        await startImport(req.payload, project, id, Number.isSafeInteger(body?.approved) ? body.approved : 0)
        return Response.json({ running: true })
      },
    },
  ],
  fields: [
    { name: 'importNow', type: 'ui', admin: { components: { Field: '/admin/ImportNow#ImportNow' } } },
    {
      name: 'sitemapUrl',
      type: 'text',
      required: true,
      label: 'Sitemap',
      validate: async (value: string | null | undefined, { data, req }: { data: { project?: number | { id: number } }; req: Parameters<typeof websiteHosts>[1] }) => {
        const good = isHttps(value)
        if (good !== true || !data.project) return good
        const hosts = await websiteHosts(idOf(data.project), req)
        return hosts.includes(new URL(value!).hostname) || "Add this website to the project's allowed websites first."
      },
      admin: { description: 'Often the address of the website with /sitemap.xml after it, such as https://example.com/sitemap.xml' },
    },
    {
      name: 'includePaths',
      type: 'text',
      hasMany: true,
      label: 'Only these paths',
      admin: { description: 'Such as /blog. Everything under it is read too. Leave empty to read the whole website.' },
    },
    {
      name: 'excludePaths',
      type: 'text',
      hasMany: true,
      label: 'Leave out these paths',
      admin: { description: 'Such as /terms. Entries that came from these pages are archived at the next import.' },
    },
    { name: 'enabled', type: 'checkbox', defaultValue: true, label: 'Import every night' },
    {
      name: 'lastRunAt',
      type: 'date',
      label: 'Last import',
      // A column in the list. The page itself shows it beside the result.
      admin: { condition: () => false, date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'lastResult', type: 'json', admin: { hidden: true } },
  ],
}
