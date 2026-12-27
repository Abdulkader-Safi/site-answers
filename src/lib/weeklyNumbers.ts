import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

export type Week = { start: string; conversations: number; answered: number; choices: number; missed: number; requests: number }

const WEEKS = 8

/**
 * What happened in a project in each of the last weeks, the newest first. A week starts on Monday, in UTC.
 * Counted from the messages and requests themselves, archived ones too.
 */
export async function weeklyNumbers(payload: Payload, projectId: number): Promise<Week[]> {
  const { drizzle } = payload.db as unknown as PostgresAdapter
  const { rows } = await drizzle.execute(sql`
    with weeks as (
      select generate_series(date_trunc('week', now() at time zone 'UTC') - make_interval(weeks => ${WEEKS - 1}), now() at time zone 'UTC', interval '1 week') as start
    ), said as (
      select date_trunc('week', created_at at time zone 'UTC') as start,
        count(distinct conversation_id) as conversations,
        count(*) filter (where outcome = 'answered') as answered,
        count(*) filter (where outcome = 'choices') as choices,
        count(*) filter (where outcome = 'unknown') as missed
      from messages where project_id = ${projectId} group by 1
    ), sent as (
      select date_trunc('week', created_at at time zone 'UTC') as start, count(*) as requests
      from submissions where project_id = ${projectId} group by 1
    )
    select to_char(start, 'YYYY-MM-DD') as start,
      coalesce(conversations, 0)::int as conversations, coalesce(answered, 0)::int as answered,
      coalesce(choices, 0)::int as choices, coalesce(missed, 0)::int as missed, coalesce(requests, 0)::int as requests
    from weeks left join said using (start) left join sent using (start) order by start desc`)
  return rows as Week[]
}
