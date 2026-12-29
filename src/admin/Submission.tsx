import { Button, Pill } from '@payloadcms/ui'
import type { UIFieldServerComponent } from 'payload'
import type { ComponentProps } from 'react'

import { idOf } from '../lib/contentVersion'
import type { Submission as Request } from '../payload-types'
import { LocalTime } from './MessageText'
import { Panel } from './Panel'
import { SendAgain } from './SendAgain'

const STATUS: Record<NonNullable<Request['deliveries']>[number]['status'], [string, ComponentProps<typeof Pill>['pillStyle']]> = {
  pending: ['Waiting to be sent', 'warning'],
  sent: ['Sent', 'success'],
  failed: ['Failed', 'error'],
}

/** A visitor typed it, so only a plain address becomes a link. */
const isEmail = (value: string) => /^[^\s@<>?&]+@[^\s@<>?&]+\.[^\s@<>?&]+$/.test(value)

/** What the visitor sent, and where it went. */
export const Submission: UIFieldServerComponent = async ({ id, req }) => {
  // The ID can come from the browser, so this looks with the user's own access.
  const found = id
    ? await req.payload.findByID({ collection: 'submissions', id: Number(id), depth: 0, trash: true, overrideAccess: false, user: req.user }).catch(() => null)
    : null
  if (!found) return null
  const labels = found.fieldLabels as { name: string; label: string }[]
  const data = found.data as Record<string, string>
  return (
    <>
      <Panel title="What the visitor sent">
        <dl className="sa-details">
          {labels.map(({ name, label }) => (
            <div key={name}>
              <dt>{label}</dt>
              <dd>{isEmail(data[name] ?? '') ? <a href={`mailto:${encodeURIComponent(data[name])}`}>{data[name]}</a> : data[name] || '-'}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      {Boolean(found.deliveries?.length) && (
        <Panel title="Where it was sent">
          <ul className="sa-deliveries">
            {found.deliveries!.map(({ id: key, kind, status, tries, lastError }) => (
              <li key={key}>
                <strong>{kind === 'email' ? 'Email' : 'API'}</strong>
                <Pill size="small" pillStyle={STATUS[status][1]}>
                  {STATUS[status][0]}
                </Pill>
                {tries > 0 && <span className="sa-quiet">{`${tries} ${tries === 1 ? 'try' : 'tries'}`}</span>}
                {lastError && <p>{lastError}</p>}
              </li>
            ))}
          </ul>
          {found.deliveries!.some(({ status }) => status === 'failed') && <SendAgain id={found.id} />}
        </Panel>
      )}
      <Panel title="Where it came from">
        <dl className="sa-details">
          <div>
            <dt>Sent</dt>
            <dd>
              <LocalTime at={found.createdAt} show="both" />
            </dd>
          </div>
          {found.pageUrl && (
            <div>
              <dt>Page</dt>
              <dd>{found.pageUrl}</dd>
            </div>
          )}
        </dl>
        {found.conversation && (
          <Button el="link" to={`/admin/collections/conversations/${idOf(found.conversation)}`} buttonStyle="secondary" size="small" margin={false}>
            Read the conversation
          </Button>
        )}
      </Panel>
    </>
  )
}
