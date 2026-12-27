import { Table } from '@payloadcms/ui'
import type { Column, UIFieldServerComponent } from 'payload'

import { visibleProject } from '../lib/visibleProject'
import { type Week, weeklyNumbers } from '../lib/weeklyNumbers'
import { Panel } from './Panel'

const COLUMNS = { conversations: 'Conversations', answered: 'Answered', choices: 'Did you mean', missed: 'Missed', requests: 'Requests sent' } as const
const NAMES = Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]

/** What the bot did in the last weeks. */
export const WeeklyNumbers: UIFieldServerComponent = async ({ id, payload, req }) => {
  // The ID can come from the browser, so check that this user may see the project.
  if (!id || !(await visibleProject(req, Number(id)).catch(() => null))) return null
  const weeks = await weeklyNumbers(payload, Number(id))
  const used = weeks.map((week) => week.conversations + week.requests > 0).lastIndexOf(true)
  if (used < 0) return null
  const [now, ...earlier] = weeks.slice(0, used + 1)
  const column = (accessor: keyof Week, Heading: string) =>
    ({ accessor, active: true, field: { name: accessor, type: 'text' }, Heading, renderedCells: earlier.map((week) => week[accessor]) }) as Column
  return (
    <Panel title="Numbers per week">
      <p>This week, from Monday {now.start}</p>
      <dl className="sa-tiles">
        {NAMES.map((name) => (
          <div key={name}>
            <dt>{COLUMNS[name]}</dt>
            <dd>{now[name].toLocaleString('en')}</dd>
          </div>
        ))}
      </dl>
      {earlier.length > 0 && (
        <>
          <h4>Earlier weeks</h4>
          <Table
            appearance="condensed"
            columns={[column('start', 'Week from Monday'), ...NAMES.map((name) => column(name, COLUMNS[name]))]}
            data={earlier}
          />
        </>
      )}
    </Panel>
  )
}
