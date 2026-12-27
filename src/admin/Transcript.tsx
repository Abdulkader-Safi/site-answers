import { Pill } from '@payloadcms/ui'
import type { UIFieldServerComponent } from 'payload'
import { type ComponentProps, Fragment } from 'react'

import { forProject } from '../lib/forProject'
import { idOf } from '../lib/contentVersion'
import type { Message } from '../payload-types'
import { LocalTime, MessageText } from './MessageText'
import './panels.css'

const OUTCOMES: Record<NonNullable<Message['outcome']>, [string, ComponentProps<typeof Pill>['pillStyle']]> = {
  answered: ['Answered', 'success'],
  choices: ['Did you mean', 'warning'],
  unknown: ['No answer', 'error'],
  action: ['Action', 'light'],
  smalltalk: ['Small talk', 'light'],
}

/** The conversation as it was, with a link to the entry behind each answer. */
export const Transcript: UIFieldServerComponent = async ({ id, req }) => {
  // The ID can come from the browser, so this looks with the user's own access.
  const conversation = id
    ? await req.payload
        .findByID({ collection: 'conversations', id: Number(id), depth: 0, trash: true, overrideAccess: false, user: req.user })
        .catch(() => null)
    : null
  if (!conversation?.project) return null
  const mine = forProject(req.payload, idOf(conversation.project))
  const messages = await mine.find('messages', { where: { conversation: { equals: conversation.id } }, sort: 'id' })
  const used = [...new Set(messages.flatMap(({ entry }) => (entry ? [idOf(entry)] : [])))]
  const entries = used.length ? await mine.find('entries', { where: { id: { in: used } }, trash: true, draft: true }) : []
  const titles = new Map(entries.map((entry) => [entry.id, entry.title]))
  const from = (entry: (typeof messages)[number]['entry'], source?: string | null) => {
    if (entry) return <a href={`/admin/collections/entries/${idOf(entry)}`}>{titles.get(idOf(entry)) ?? 'an entry'}</a>
    if (source?.startsWith('action:')) return <a href={`/admin/collections/actions/${source.slice(7)}`}>an action</a>
    return source?.startsWith('settings:') ? "the project's settings" : 'an entry that was deleted'
  }
  return (
    <ol aria-label="Messages" className="sa-chat">
      {messages.map(({ id: key, role, text, entry, source, outcome, helpful, createdAt }, i) => (
        <Fragment key={key}>
          {createdAt.slice(0, 10) !== messages[i - 1]?.createdAt.slice(0, 10) && (
            <li className="sa-chat__day sa-chat__who">
              <LocalTime at={createdAt} show="day" />
            </li>
          )}
          <li className={`sa-chat__message sa-chat__message--${role}`}>
            <div className="sa-chat__who">
              <strong>{role === 'bot' ? 'Bot' : 'Visitor'}</strong> <LocalTime at={createdAt} show="time" />
            </div>
            {role === 'bot' ? <MessageText text={text ?? ''} /> : <div className="sa-chat__text">{text}</div>}
            {role === 'bot' && (
              <div className="sa-chat__source">
                {outcome && (
                  <Pill size="small" pillStyle={OUTCOMES[outcome][1]}>
                    {OUTCOMES[outcome][0]}
                  </Pill>
                )}
                {helpful && (
                  <Pill size="small" pillStyle={helpful === 'yes' ? 'success' : 'error'}>
                    {helpful === 'yes' ? 'It helped' : 'It did not help'}
                  </Pill>
                )}
                <span>From {from(entry, source)}</span>
              </div>
            )}
          </li>
        </Fragment>
      ))}
    </ol>
  )
}
