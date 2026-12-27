import type { UIFieldServerComponent } from 'payload'

import { forProject } from '../lib/forProject'
import { idOf } from '../lib/contentVersion'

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
  return (
    <ol aria-label="Messages" style={{ listStyle: 'none', padding: 0, maxWidth: '640px' }}>
      {messages.map(({ id: key, role, text, entry, source, createdAt }) => (
        <li key={key} style={{ marginBottom: '20px' }}>
          <strong>{role === 'bot' ? 'Bot' : 'Visitor'}</strong> <time dateTime={createdAt}>{createdAt.slice(0, 16).replace('T', ' ')} UTC</time>
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{text}</div>
          {role === 'bot' &&
            (entry ? (
              <small>
                From <a href={`/admin/collections/entries/${idOf(entry)}`}>{titles.get(idOf(entry)) ?? 'an entry'}</a>
              </small>
            ) : (
              <small>
                {source?.startsWith('action:') ? (
                  <>
                    From <a href={`/admin/collections/actions/${source.slice(7)}`}>an action</a>
                  </>
                ) : source?.startsWith('settings:') ? "From the project's settings" : 'From an entry that was deleted'}
              </small>
            ))}
        </li>
      ))}
    </ol>
  )
}
