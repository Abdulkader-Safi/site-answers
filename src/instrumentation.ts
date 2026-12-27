/** Starts Payload with the server, so that migrations have run before the first request. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    try {
      const [{ getPayload }, { default: config }] = await Promise.all([import('payload'), import('@payload-config')])
      // With the timer for jobs, or nothing would run at night until someone opens the dashboard.
      await getPayload({ config, cron: true })
    } catch (error) {
      // Next would keep answering 500, even once the database is back. Docker starts us again instead.
      console.error('Could not start:', error instanceof Error ? error.message : 'unknown error')
      process.exit(1)
    }
  }
}
