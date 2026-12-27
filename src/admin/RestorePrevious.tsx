'use client'
import { Button, toast } from '@payloadcms/ui'
import { useState } from 'react'

/** Two clicks: open it to read the earlier answer, then restore. */
export function RestorePrevious({ id, answer }: { id: number; answer: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const restore = async () => {
    setBusy(true)
    const response = await fetch(`/api/entries/${id}/restore-previous`, { method: 'POST' }).catch(() => null)
    // The form holds the old text, so the page is loaded afresh.
    if (response?.ok) return window.location.reload()
    toast.error('The earlier version was not restored. Try again.')
    setBusy(false)
  }

  if (!open) {
    return (
      <div>
        <Button buttonStyle="secondary" size="small" margin={false} onClick={() => setOpen(true)}>
          Previous version
        </Button>
      </div>
    )
  }
  return (
    <div role="group" aria-label="Previous version">
      <p style={{ margin: '12px 0' }}>The answer was:</p>
      <blockquote style={{ margin: '0 0 12px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{answer}</blockquote>
      <Button buttonStyle="primary" size="small" disabled={busy} onClick={restore}>
        Restore and publish
      </Button>{' '}
      <Button buttonStyle="secondary" size="small" disabled={busy} onClick={() => setOpen(false)}>
        Keep the current one
      </Button>
    </div>
  )
}
