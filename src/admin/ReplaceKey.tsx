'use client'
import { Button, toast, useDocumentInfo, useField } from '@payloadcms/ui'
import { useState } from 'react'

/** Asks twice, because the old key stops working on the website straight away. */
export function ReplaceKey() {
  const { id } = useDocumentInfo()
  const { setValue } = useField<string>({ path: 'publicKey' })
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const replace = async () => {
    setBusy(true)
    const response = await fetch(`/api/projects/${id}/replace-key`, { method: 'POST' }).catch(() => null)
    if (response?.ok) {
      setValue((await response.json()).publicKey, true)
      setAsking(false)
      toast.success('New key saved. Update the script tag on the website.')
    } else {
      toast.error('The key was not replaced. Try again.')
    }
    setBusy(false)
  }

  if (!asking) {
    return (
      <div style={{ marginBottom: '12px' }}>
        <Button buttonStyle="secondary" size="small" margin={false} onClick={() => setAsking(true)}>
          Replace key
        </Button>
      </div>
    )
  }
  return (
    <div role="group" aria-label="Replace key" style={{ marginBottom: '12px' }}>
      <p style={{ margin: '12px 0' }}>The bot stops working on the website until its script tag has the new key.</p>
      <Button buttonStyle="primary" size="small" disabled={busy} onClick={replace}>
        Replace it now
      </Button>{' '}
      <Button buttonStyle="secondary" size="small" disabled={busy} onClick={() => setAsking(false)}>
        Keep the old key
      </Button>
    </div>
  )
}
