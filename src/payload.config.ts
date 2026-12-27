import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { Projects } from './collections/Projects'
import { Users } from './collections/Users'
import { email } from './lib/email'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  admin: { user: Users.slug, importMap: { baseDir: dirname } },
  collections: [Projects, Users],
  email: email(),
  // Also the only address the session cookie is accepted from.
  serverURL: process.env.PUBLIC_URL || '',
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
