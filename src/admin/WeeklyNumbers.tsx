import type { UIFieldServerComponent } from 'payload'

import { visibleProject } from '../lib/visibleProject'
import { weeklyNumbers } from '../lib/weeklyNumbers'

const COLUMNS = { conversations: 'Conversations', answered: 'Answered', choices: 'Did you mean', missed: 'Missed', requests: 'Requests sent' } as const

/** What the bot did in the last weeks. */
export const WeeklyNumbers: UIFieldServerComponent = async ({ id, payload, req }) => {
  // The ID can come from the browser, so check that this user may see the project.
  if (!id || !(await visibleProject(req, Number(id)).catch(() => null))) return null
  const weeks = await weeklyNumbers(payload, Number(id))
  const used = weeks.map((week) => week.conversations + week.requests > 0).lastIndexOf(true)
  if (used < 0) return null
  const cell = { padding: '6px 24px 6px 0', textAlign: 'end' } as const
  return (
    <section style={{ marginBottom: 'var(--base)', overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse' }}>
        <caption style={{ textAlign: 'start', fontWeight: 600, paddingBottom: '6px' }}>Numbers per week</caption>
        <thead>
          <tr>
            <th scope="col" style={{ ...cell, textAlign: 'start' }}>
              Week from Monday
            </th>
            {Object.values(COLUMNS).map((label) => (
              <th key={label} scope="col" style={cell}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.slice(0, used + 1).map((week) => (
            <tr key={week.start} style={{ borderTop: '1px solid var(--theme-elevation-150)' }}>
              <th scope="row" style={{ ...cell, textAlign: 'start', fontWeight: 400 }}>
                {week.start}
              </th>
              {(Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]).map((name) => (
                <td key={name} style={cell}>
                  {week[name]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
