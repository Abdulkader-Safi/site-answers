'use client'
import { useTenantSelection } from '@payloadcms/plugin-multi-tenant/client'
import { Button } from '@payloadcms/ui'

/** Picks this project in the menu first, so that the new item lands in it. */
export function CreateLink({ projectId, collection, label }: { projectId: number; collection: 'entries' | 'sources'; label: string }) {
  const { setTenant } = useTenantSelection()
  return (
    <Button
      el="link"
      to={`/admin/collections/${collection}/create`}
      buttonStyle="secondary"
      size="small"
      margin={false}
      onClick={() => setTenant({ id: projectId, refresh: false })}
    >
      {label}
    </Button>
  )
}
