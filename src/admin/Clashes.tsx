'use client'
import { useDocumentInfo } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import type { Clash } from '../lib/ask'

/** Looks again after each save. It only warns: two entries may share a question on purpose. */
export function Clashes() {
  const { id, lastUpdateTime } = useDocumentInfo()
  const [clashes, setClashes] = useState<Clash[]>([])

  useEffect(() => {
    if (!id) return
    const stop = new AbortController()
    fetch(`/api/entries/${id}/clashes`, { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then(setClashes)
      .catch(() => {})
    return () => stop.abort()
  }, [id, lastUpdateTime])

  return (
    <div role="status">
      {clashes.length > 0 && (
        <div style={{ marginBottom: '24px', padding: '12px 16px', borderLeft: '4px solid var(--theme-warning-500)' }}>
          <p style={{ margin: '0 0 8px' }}>Another entry already has these questions, so the bot may pick the wrong one:</p>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {clashes.map(({ question, id: other, title, match }) => (
              <li key={question}>
                &quot;{question}&quot; is close to &quot;{match}&quot; in <a href={`/admin/collections/entries/${other}`}>{title}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
