'use client'
import { Button, toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import './panels.css'

type Props = { id: number; name: string; contents: string }

export function ConfirmDelete({ id, name, contents }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    setBusy(true)
    const response = await fetch(`/api/projects/${id}/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: typed }),
    }).catch(() => null)
    if (response?.ok) {
      toast.success(`${name} is deleted.`)
      router.push('/admin/collections/projects')
      router.refresh()
    } else {
      toast.error('The project was not deleted. Try again.')
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div style={{ marginBottom: '12px' }}>
        <Button buttonStyle="secondary" className="sa-danger" size="small" margin={false} onClick={() => setOpen(true)}>
          Delete project
        </Button>
      </div>
    )
  }
  // Not a <form>: this sits inside the project's own form, and Enter must not save or delete.
  return (
    <div role="group" aria-label="Delete project">
      <p style={{ margin: '12px 0' }}>This also deletes everything in it: {contents}. It cannot be undone, and the bot stops working on the website.</p>
      <label className="field-label" htmlFor="typed-name">
        Type {name} to delete it
      </label>
      <input
        id="typed-name"
        value={typed}
        autoComplete="off"
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        style={{ width: '100%', padding: '8px' }}
      />
      <Button buttonStyle="secondary" className="sa-danger" size="small" disabled={busy || typed !== name} onClick={remove}>
        Delete for good
      </Button>{' '}
      <Button buttonStyle="secondary" size="small" disabled={busy} onClick={() => setOpen(false)}>
        Keep it
      </Button>
    </div>
  )
}
