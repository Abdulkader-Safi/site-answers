import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { buildConfig } from 'payload'

import { Actions } from './collections/Actions'
import { Connections, OAuthClients, OAuthCodes, OAuthTokens } from './collections/connections'
import { Conversations } from './collections/Conversations'
import { Entries } from './collections/Entries'
import { Messages } from './collections/Messages'
import { MissedQuestions } from './collections/MissedQuestions'
import { Projects } from './collections/Projects'
import { Sources } from './collections/Sources'
import { Submissions } from './collections/Submissions'
import { Users } from './collections/Users'
import { jobs, releaseJobs } from './jobs'
import { isAdmin } from './lib/access'
import { email } from './lib/email'
import { PROJECT_COLLECTIONS } from './lib/forProject'
import { sentenceLabels } from './lib/labels'
import { notFound } from './lib/notFound'
import { migrations } from './migrations'
import { archiveWords } from './lib/words'
import { claude } from './mcp/plugin'
import type { Config } from './payload-types'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  admin: {
    user: Users.slug,
    // The colours in app/(payload)/custom.scss are made for this one.
    theme: 'dark',
    importMap: { baseDir: dirname },
    // The usual picture sends a hash of each user's email to Gravatar.
    avatar: 'default',
    components: {
      graphics: { Logo: '/admin/Brand#Logo', Icon: '/admin/Brand#Icon' },
      afterNavLinks: ['/admin/TestLink#TestLink'],
      views: { test: { Component: '/admin/TestPage#TestPage', path: '/test', meta: { title: 'Test the bot' } } },
    },
    meta: { titleSuffix: ' - Site Answers', icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/favicon.svg' }] },
  },
  collections: [Projects, Entries, Actions, Sources, Submissions, MissedQuestions, Conversations, Messages, Users, Connections, OAuthClients, OAuthCodes, OAuthTokens].map(sentenceLabels),
  jobs,
  onInit: releaseJobs,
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
      // Projects do this themselves, before the delete. The plugin does it after, when the link is gone.
      cleanupAfterTenantDelete: false,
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
    claude,
  ],
  i18n: { translations: { en: archiveWords } },
  // Nothing uses it, and REST under /api is enough for the dashboard.
  graphQL: { disable: true },
  telemetry: false,
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '', connectionTimeoutMillis: 5000 },
    // The schema changes only through committed migrations, in development too.
    push: false,
    beforeSchemaInit: [
      ({ schema, adapter }) => {
        // Payload's index on lists of text starts with their order. Without this one, loading 3,000 entries reads
        // the whole table again and again, and takes seconds.
        for (const [name, table] of Object.entries(adapter.rawTables)) {
          if (name.endsWith('_texts')) table.indexes = { ...table.indexes, parentIdx: { name: `${name}_parent_idx`, on: 'parent' } }
        }
        return schema
      },
    ],
    migrationDir: path.resolve(dirname, 'migrations'),
    // In production they run at the start, see instrumentation.ts.
    prodMigrations: migrations,
  }),
})
