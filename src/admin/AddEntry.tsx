'use client'
import { useTenantSelection } from '@payloadcms/plugin-multi-tenant/client'
import { Button } from '@payloadcms/ui'

/** Picks this project in the menu first, so that the new entry lands in it. */
export function AddEntry({ projectId }: { projectId: number }) {
  const { setTenant } = useTenantSelection()
  return (
    <Button
      el="link"
      to="/admin/collections/entries/create"
      buttonStyle="secondary"
      size="small"
      margin={false}
      onClick={() => setTenant({ id: projectId, refresh: false })}
    >
      Add an entry
    </Button>
  )
}
