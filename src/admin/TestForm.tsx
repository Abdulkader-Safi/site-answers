'use client'
import { useTenantSelection } from '@payloadcms/plugin-multi-tenant/client'
import { Button } from '@payloadcms/ui'
import { useState, type FormEvent } from 'react'

import type { Outcome } from '../engine'
import type { Explained } from '../lib/ask'

const OUTCOMES: Record<Outcome, string> = {
  answered: 'It answers',
  choices: 'It is not sure, so it offers choices',
  unknown: 'It has no answer',
  action: 'It starts an action',
  smalltalk: 'It makes small talk',
}

const percent = (value: number) => `${Math.round(Math.min(1, value) * 100)}%`
const field = { width: '100%', padding: '10px', font: 'inherit' }
const cell = { padding: '8px 16px 8px 0', textAlign: 'left', verticalAlign: 'top' } as const

export function TestForm() {
  const { options, selectedTenantID } = useTenantSelection()
  // With one project there is nothing to choose, and the menu may be empty.
  const project = selectedTenantID ?? (options.length === 1 ? options[0].value : undefined)
  const [text, setText] = useState('')
  const [drafts, setDrafts] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<(Explained & { project: unknown }) | null>(null)

  const ask = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const response = await fetch(`/api/projects/${project}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, drafts }),
    }).catch(() => null)
    if (response?.ok) setResult({ ...(await response.json()), project })
    else {
      setResult(null)
      setError('The question could not be tested. Try again.')
    }
    setBusy(false)
  }

  if (!project) return <p>Choose a project in the menu first.</p>
  return (
    <>
      <form onSubmit={ask} style={{ margin: '24px 0', maxWidth: '640px' }}>
        <label className="field-label" htmlFor="question">
          Ask {String(options.find(({ value }) => value === project)?.label ?? 'the bot')} a question, as a visitor would
        </label>
        <input id="question" required maxLength={500} value={text} onChange={(e) => setText(e.target.value)} style={field} />
        <p style={{ margin: '12px 0' }}>
          <label>
            <input type="checkbox" checked={drafts} onChange={(e) => setDrafts(e.target.checked)} /> Include drafts, which
            visitors do not see yet
          </label>
        </p>
        <Button type="submit" disabled={busy || !text.trim()}>
          Ask
        </Button>
      </form>
      <div aria-live="polite">
        {error && <p role="alert">{error}</p>}
        {/* An answer of the project that was open before would mislead. */}
        {result?.project === project && result && <Result {...result} />}
      </div>
    </>
  )
}

function Result({ reply, action, entries }: Explained) {
  const more = reply.choices ?? reply.suggestions ?? []
  return (
    <>
      <h2>{OUTCOMES[reply.outcome]}</h2>
      <blockquote style={{ margin: '12px 0', maxWidth: '640px', whiteSpace: 'pre-wrap' }}>{reply.text}</blockquote>
      {reply.link && (
        <p>
          Link: <a href={reply.link.url}>{reply.link.label ?? reply.link.url}</a>
        </p>
      )}
      {action && (
        <section aria-labelledby="action" style={{ maxWidth: '640px' }}>
          <h3 id="action">
            <a href={`/admin/collections/actions/${action.id}`}>{action.name}</a>
          </h3>
          <p>
            Matched words: {action.matched.join(', ')}. How sure: {percent(action.score)}.
          </p>
          {action.asks.length > 0 && <p>It asks for: {action.asks.join(', ')}</p>}
          <p>At the end it would do this. Nothing is sent from here.</p>
          <ul>
            {action.results.map((result, i) => (
              <li key={i}>{result}</li>
            ))}
          </ul>
        </section>
      )}
      {reply.offerAction && <p>Offers the action: {reply.offerAction.label}</p>}
      {more.length > 0 && <p>Buttons: {more.map(({ label }) => label).join(', ')}</p>}
      {entries.length > 0 && (
        <table style={{ marginTop: '24px', borderCollapse: 'collapse' }}>
          <caption style={{ textAlign: 'left', paddingBottom: '8px' }}>The closest entries, best first</caption>
          <thead>
            <tr>
              {['Entry', 'How sure', 'How well it fits', 'Matched words'].map((name) => (
                <th key={name} scope="col" style={cell}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map(({ id, title, score, match, matched }) => (
              <tr key={id}>
                <td style={cell}>
                  <a href={`/admin/collections/entries/${id}`}>{title}</a>
                </td>
                <td style={cell}>{percent(score)}</td>
                <td style={cell}>{percent(match)}</td>
                <td style={cell}>{matched.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
