import type { UIFieldServerComponent } from 'payload'

import { idOf } from '../lib/contentVersion'

const cell = { padding: '6px 24px 6px 0', textAlign: 'left', verticalAlign: 'top' } as const

/** What the visitor sent, and where it went. */
export const Submission: UIFieldServerComponent = async ({ id, req }) => {
  // The ID can come from the browser, so this looks with the user's own access.
  const found = id
    ? await req.payload.findByID({ collection: 'submissions', id: Number(id), depth: 0, trash: true, overrideAccess: false, user: req.user }).catch(() => null)
    : null
  if (!found) return null
  const labels = found.fieldLabels as Record<string, string>
  const data = found.data as Record<string, string>
  return (
    <section aria-labelledby="request" style={{ maxWidth: '640px' }}>
      <h3 id="request">{found.actionName}</h3>
      <table>
        <tbody>
          {Object.entries(labels).map(([name, label]) => (
            <tr key={name}>
              <th scope="row" style={cell}>
                {label}
              </th>
              <td style={{ ...cell, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{data[name] || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Sent {found.createdAt.slice(0, 16).replace('T', ' ')} UTC{found.pageUrl ? ` from ${found.pageUrl}` : ''}.{' '}
        {found.conversation && <a href={`/admin/collections/conversations/${idOf(found.conversation)}`}>Read the conversation</a>}
      </p>
    </section>
  )
}
