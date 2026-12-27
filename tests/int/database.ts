import { execFileSync } from 'node:child_process'
import { Client } from 'pg'

/** Empties the test database and runs the migrations, once per run. */
export default async function setup() {
  const url = process.env.DATABASE_URL ?? ''
  // This wipes the database, so it must never be a real one.
  if (!new URL(url).pathname.endsWith('_test')) throw new Error('The test database name must end in _test')
  const client = new Client({ connectionString: url })
  await client.connect()
  await client.query('drop schema public cascade; create schema public')
  await client.end()
  execFileSync('pnpm', ['migrate'], { stdio: 'pipe' })
}
