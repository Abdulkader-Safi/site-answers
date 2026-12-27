import { execFileSync } from 'node:child_process'
import { Client } from 'pg'

import { BOT, env, KEY_A } from './env'

// Its own database, so that it can run beside the other tests. Made new each time.
const name = new URL(env.DATABASE_URL).pathname.slice(1)
if (!name.endsWith('_test')) throw new Error('The test database name must end in _test')
const client = new Client({ connectionString: env.DATABASE_URL.replace(`/${name}`, '/postgres') })
await client.connect()
await client.query(`drop database if exists "${name}" with (force)`)
await client.query(`create database "${name}"`)
await client.end()

const run = (...args: string[]) => execFileSync('pnpm', args, { stdio: 'inherit', env: { ...process.env, ...env } })
run('migrate')
run('payload', 'run', 'tests/widget/seed.ts')

// The Next.js sample, as its owner would build it.
execFileSync('pnpm', ['exec', 'next', 'build', 'widget/samples/next'], {
  stdio: 'inherit',
  env: { ...process.env, NEXT_PUBLIC_BOT: BOT, NEXT_PUBLIC_KEY: KEY_A },
})
