import type { CollectionConfig } from 'payload'

import { idOf } from '../lib/contentVersion'
import { isSitemap } from '../lib/validate'
import { websiteHosts } from '../lib/websiteHosts'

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
    beforeValidate: [
      // The result is the server's own. The project stays, because the entries that came from here stay in it.
      ({ data, originalDoc, req }) =>
        !data || req.payloadAPI === 'local'
          ? data
          : { ...data, lastRunAt: originalDoc?.lastRunAt, lastResult: originalDoc?.lastResult, ...(originalDoc?.project ? { project: originalDoc.project } : {}) },
    ],
  },
  fields: [
    {
      name: 'sitemapUrl',
      type: 'text',
      required: true,
      label: 'Sitemap',
      validate: async (value: string | null | undefined, { data, req }: { data: { project?: number | { id: number } }; req: Parameters<typeof websiteHosts>[1] }) => {
        const good = isSitemap(value)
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
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'lastResult', type: 'json', admin: { hidden: true } },
  ],
}
