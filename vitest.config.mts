import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

// Set here, so that .env can never point the tests at a real database.
const env = {
  DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://dev:dev@127.0.0.1:54339/site_answers_test',
  PAYLOAD_SECRET: 'only-for-tests',
  PUBLIC_URL: 'http://localhost:3000',
  SMTP_HOST: '',
  ENCRYPTION_KEY: '0'.repeat(64),
}
Object.assign(process.env, env)

export default defineConfig({
  test: {
    projects: [
      { plugins: [tsconfigPaths()], test: { name: 'engine', include: ['tests/engine/**/*.spec.ts'] } },
      {
        plugins: [tsconfigPaths()],
        test: {
          name: 'int',
          env,
          include: ['tests/int/**/*.spec.ts'],
          globalSetup: './tests/int/database.ts',
          // One database, so one file at a time.
          fileParallelism: false,
          hookTimeout: 30_000,
        },
      },
    ],
  },
})
