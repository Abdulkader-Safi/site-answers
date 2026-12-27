'use client'
import { Button, useDocumentInfo, useFormModified } from '@payloadcms/ui'
import { useState } from 'react'

type Tested = { kind: 'email' | 'api'; error: string | null }

/** Sends made-up details to each result of the action, as it was saved. */
export function SendTest() {
  const { id } = useDocumentInfo()
  const modified = useFormModified()
  const [busy, setBusy] = useState(false)
  const [tested, setTested] = useState<Tested[] | 'failed' | null>(null)

  if (!id) return null
  const start = async () => {
    setBusy(true)
    setTested(null)
    const response = await fetch(`/api/actions/${id}/test`, { method: 'POST' }).catch(() => null)
    setTested(response?.ok ? (await response.json()).results : 'failed')
    setBusy(false)
  }
  return (
    <section aria-labelledby="test-heading" style={{ marginBottom: 'var(--base)' }}>
      <h3 id="test-heading">Try it</h3>
      <p>Sends an email or a request with made-up details, to the real addresses.</p>
      <Button buttonStyle="secondary" size="small" disabled={busy || modified} onClick={start}>
        Send a test
      </Button>
      {modified && <p>Save your changes first.</p>}
      <div role="status">
        {busy && <p>Sending.</p>}
        {tested === 'failed' && <p>The test did not start. Try again.</p>}
        {Array.isArray(tested) && !tested.length && <p>This action only shows a link, so there is nothing to send.</p>}
        {Array.isArray(tested) && tested.length > 0 && (
          <ul>
            {tested.map(({ kind, error }, i) => (
              <li key={i}>
                {kind === 'email' ? 'Email' : 'API'}: {error ?? 'sent.'}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
