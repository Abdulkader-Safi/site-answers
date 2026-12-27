import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { buildConfig } from 'payload'

import { Entries } from './collections/Entries'
import { Projects } from './collections/Projects'
import { Users } from './collections/Users'
import { isAdmin } from './lib/access'
import { email } from './lib/email'
import { PROJECT_COLLECTIONS } from './lib/forProject'
import { notFound } from './lib/notFound'
import type { Config } from './payload-types'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  admin: { user: Users.slug, importMap: { baseDir: dirname } },
  collections: [Projects, Entries, Users],
  email: email(),
  // Also the only address the session cookie is accepted from.
  serverURL: process.env.PUBLIC_URL || '',
  hooks: { afterError: [notFound] },
  plugins: [
    multiTenantPlugin<Config>({
      tenantsSlug: 'projects',
      tenantField: { name: 'project' },
      tenantsArrayField: { includeDefaultField: false, arrayFieldName: 'projects', arrayTenantFieldName: 'project' },
      collections: Object.fromEntries(PROJECT_COLLECTIONS.map((slug) => [slug, {}])),
      userHasAccessToAllTenants: isAdmin,
      // Lists of projects and users stay whole when an admin picks a project in the menu.
      useTenantsListFilter: false,
      useUsersTenantFilter: false,
      i18n: {
        translations: {
          en: {
            'nav-tenantSelector-label': 'Project',
            'field-assignedTenant-label': 'Project',
            'assign-tenant-button-label': 'Move to another project',
            'assign-tenant-modal-title': 'Move "{{title}}"',
          },
        },
      },
    }),
  ],
  // Nothing uses it, and REST under /api is enough for the dashboard.
  graphQL: { disable: true },
  telemetry: false,
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '' },
    // The schema changes only through committed migrations, in development too.
    push: false,
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
})
