'use client'
import { Collapsible } from '@payloadcms/ui'
import { type ReactNode, useId } from 'react'

import './panels.css'

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="sa-panel">
      <Collapsible header={<h3 id={id}>{title}</h3>}>{children}</Collapsible>
    </section>
  )
}
