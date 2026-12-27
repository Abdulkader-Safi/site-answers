/** Where the widget tests run. Every website has its own port, and so its own origin. */
export const BOT = 'http://localhost:4100'
export const SITE_A = 'http://localhost:4101'
export const SITE_B = 'http://localhost:4102'
export const NOT_ALLOWED = 'http://localhost:4103'
/** Belongs to the test that changes a project in the dashboard. */
export const SITE_C = 'http://localhost:4104'
/** The Next.js sample, a website of project A. */
export const NEXT_SITE = 'http://localhost:4105'
export const KEY_A = 'pk_test_a'
export const KEY_B = 'pk_test_b'
export const KEY_C = 'pk_test_c'
export const ADMIN = { email: 'admin@example.com', password: 'only-for-widget-tests' }

const base = process.env.TEST_DATABASE_URL ?? 'postgres://dev:dev@127.0.0.1:54339/site_answers_test'
export const env = {
  DATABASE_URL: base.replace(/\/[^/]*$/, '/site_answers_widget_test'),
  PAYLOAD_SECRET: 'only-for-tests',
  PUBLIC_URL: BOT,
  SMTP_HOST: '',
  ENCRYPTION_KEY: '0'.repeat(64),
}
