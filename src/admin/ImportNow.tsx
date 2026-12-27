'use client'
import { Button, toast, useDocumentInfo, useFormModified } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import type { ImportResult } from '../jobs/importSource'

type State = { running: boolean; lastRunAt?: string | null; lastResult?: ImportResult | null }

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

/** Starts an import, and shows what the last one did. */
export function ImportNow() {
  const { id } = useDocumentInfo()
  const modified = useFormModified()
  const [state, setState] = useState<State | null>(null)
  const address = `/api/sources/${id}/import`

  const running = state?.running ?? false

  // Once at the start, and every two seconds while an import runs.
  useEffect(() => {
    if (!id) return
    const look = () =>
      fetch(address)
        .then((response) => (response.ok ? response.json() : null))
        .then((found) => found && setState(found))
        .catch(() => {})
    if (!running) return void look()
    const timer = setInterval(look, 2000)
    return () => clearInterval(timer)
  }, [id, address, running])

  if (!id) return <p>Save the address first. Then you can import.</p>
  if (!state) return null

  const start = async (approved = 0) => {
    const response = await fetch(address, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved }),
    }).catch(() => null)
    if (response?.ok) setState({ ...state, running: true })
    else toast.error('The import did not start. Try again.')
  }

  const { lastRunAt, lastResult: result } = state
  const archived = result ? count(result.archived, 'entry', 'entries') : ''
  return (
    <section aria-labelledby="import-heading" style={{ marginBottom: 'var(--base)', maxWidth: '640px' }}>
      <h3 id="import-heading">Import</h3>
      <Button buttonStyle="primary" size="small" disabled={running || modified} onClick={() => start()}>
        Import now
      </Button>
      {modified && <p>Save your changes first.</p>}
      <div role="status">
        {running && <p>Importing. This can take a few minutes, and you can leave this page.</p>}
        {!running && !result && <p>Nothing has been imported yet.</p>}
        {!running && result?.status === 'done' && (
          <p>
            {count(result.added, 'entry', 'entries')} added, {result.changed.toLocaleString('en')} changed,{' '}
            {result.archived.toLocaleString('en')} archived, {count(result.failed.length, 'page', 'pages')} failed.
          </p>
        )}
        {!running && result?.status === 'failed' && (
          <p>
            <strong>The import failed.</strong> {result.error}
          </p>
        )}
        {!running && result?.status === 'ask' && (
          <p>
            <strong>Nothing was changed yet.</strong> This import would archive {archived}, which is more than 30% of those that came
            from this website. Check that the website and the paths below are right.
          </p>
        )}
      </div>
      {!running && lastRunAt && result && (
        <p>
          Last import: <time dateTime={lastRunAt}>{new Date(lastRunAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</time>
        </p>
      )}
      {!running && result?.status === 'ask' && (
        <Button buttonStyle="secondary" size="small" disabled={modified} onClick={() => start(result.archived)}>
          Archive {archived} and finish the import
        </Button>
      )}
      {!running && result && result.examples.length > 0 && (
        <details>
          <summary>{result.status === 'ask' ? 'Some of the entries it would archive' : 'Some of the archived entries'}</summary>
          <ul>
            {result.examples.map((title, i) => (
              <li key={i}>{title}</li>
            ))}
          </ul>
        </details>
      )}
      {!running && result && result.failed.length > 0 && (
        <details open={result.failed.length <= 10}>
          <summary>Pages that failed. Their entries were left as they are.</summary>
          <ul>
            {result.failed.map(({ url, reason }) => (
              <li key={url} style={{ overflowWrap: 'anywhere' }}>
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
                <br />
                {reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
