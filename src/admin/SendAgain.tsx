'use client'
import { Button, toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function SendAgain({ id }: { id: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const start = async () => {
    setBusy(true)
    const response = await fetch(`/api/submissions/${id}/resend`, { method: 'POST' }).catch(() => null)
    if (response?.ok) toast.success('Sending it again. Reload this page in a moment to see the result.')
    else toast.error('It was not sent. Try again.')
    setBusy(false)
    router.refresh()
  }
  return (
    <Button buttonStyle="secondary" size="small" disabled={busy} onClick={start}>
      Send again
    </Button>
  )
}
